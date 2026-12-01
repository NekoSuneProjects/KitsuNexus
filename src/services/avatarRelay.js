'use strict'
const { WebSocketServer } = require('ws')
const { randomUUID } = require('crypto')
const { hashToken } = require('../auth/deviceToken')

const AVATAR_ID = /^avtr_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ERRORS = {
  offline: 'That desktop is offline or the relay is disabled.', busy: 'A switch is already running. Wait before trying again.',
  timeout: 'The desktop did not confirm the switch. Check VRChat before retrying.',
  signed_out: 'Sign into VRChat in the desktop app.', expired: 'The switch request expired.',
  changed: 'Desktop pairing or VRChat account changed.', failed: 'VRChat could not select that avatar. Check avatar access in the desktop app.'
}
function failure (code) { return { ok: false, code, error: ERRORS[code] || ERRORS.failed } }

function createAvatarRelay ({ authorize, timeoutMs = 15000, heartbeatMs = 20000 }) {
  const connections = new Map()
  const attempts = new Map()
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false })
  let closed = false
  async function valid (connection) {
    const device = await authorize(connection.tokenHash)
    return device && device.id === connection.deviceId && device.userId === connection.userId
  }
  function finish (connection, result) {
    if (!connection.pending) return
    const pending = connection.pending; connection.pending = null
    clearTimeout(pending.timer); pending.resolve(result)
  }
  function remove (connection) {
    if (connections.get(connection.deviceId) === connection) connections.delete(connection.deviceId)
    finish(connection, failure('offline'))
  }
  wss.on('connection', (socket, req, device) => {
    if (closed) { socket.terminate(); return }
    const prior = connections.get(device.id)
    if (prior) { remove(prior); prior.socket.close(4001, 'Connection replaced') }
    const connection = { socket, deviceId: device.id, userId: device.userId, name: device.name, tokenHash: device.tokenHash, ready: false, alive: true, pending: null, lastSwitch: 0 }
    connections.set(device.id, connection)
    socket.on('pong', () => { connection.alive = true })
    socket.on('error', () => remove(connection))
    socket.on('close', () => remove(connection))
    socket.on('message', async (data, binary) => {
      try {
        if (binary || data.length > 4096 || connections.get(connection.deviceId) !== connection) return
        const message = JSON.parse(data.toString())
        if (message.type === 'ready') { connection.ready = message.vrchatReady === true; return }
        if (message.type !== 'avatar-switch-result' || !connection.pending || message.requestId !== connection.pending.id) return
        const pending = connection.pending
        if (!await valid(connection)) { socket.close(4003, 'Device revoked'); remove(connection); return }
        if (connection.pending !== pending) return
        if (Date.now() > connection.pending?.expiresAt) { finish(connection, failure('timeout')); return }
        // Never forward desktop error strings: VRChat errors can contain session details.
        finish(connection, message.ok === true ? { ok: true } : failure(Object.hasOwn(ERRORS, message.code) ? message.code : 'failed'))
      } catch (_) { /* malformed messages have no authority and disclose no details */ }
    })
  })
  async function upgrade (req, socket, head) {
    const reject = code => { if (!socket.destroyed) { socket.write(`HTTP/1.1 ${code} Rejected\r\nConnection: close\r\n\r\n`); socket.destroy() } }
    try {
      if (closed || req.url !== '/api/relay/desktop' || req.method !== 'GET' || req.headers.origin) return reject(403)
      const ip = socket.remoteAddress || ''
      const bucket = attempts.get(ip)
      const current = bucket && bucket.until > Date.now() ? bucket : { count: 0, until: Date.now() + 60000 }
      if (++current.count > 20) return reject(429)
      attempts.set(ip, current)
      for (const [key, value] of attempts) if (value.until < Date.now()) attempts.delete(key)
      if (attempts.size > 5000) return reject(429)
      const token = /^Bearer ([a-f0-9]{64})$/i.exec(req.headers.authorization || '')?.[1]
      if (!token) return reject(401)
      const tokenHash = hashToken(token)
      const device = await authorize(tokenHash)
      if (!device || closed || socket.destroyed) return reject(401)
      if ([...connections.values()].filter(c => c.userId === device.userId).length >= 16 && !connections.has(device.id)) return reject(429)
      wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req, { ...device, tokenHash }))
    } catch (_) { reject(401) }
  }
  const heartbeat = setInterval(async () => {
    for (const connection of connections.values()) {
      try {
        if (!connection.alive || !await valid(connection)) { remove(connection); connection.socket.terminate(); continue }
        connection.alive = false; connection.socket.ping()
      } catch (_) { remove(connection); connection.socket.terminate() }
    }
  }, heartbeatMs)
  heartbeat.unref?.()
  return {
    attach (server) { server.on('upgrade', upgrade) },
    async list (userId) {
      const result = []
      for (const connection of connections.values()) if (connection.userId === userId && await valid(connection)) result.push({ id: connection.deviceId, name: connection.name, ready: connection.ready })
      return result
    },
    async request (userId, deviceId, avatarId) {
      if (!AVATAR_ID.test(avatarId || '')) return { ok: false, code: 'invalid', error: 'Enter a valid avtr_ avatar ID.' }
      const connection = connections.get(deviceId)
      if (!connection || connection.userId !== userId || !await valid(connection) || connections.get(deviceId) !== connection || connection.socket.readyState !== 1) return failure('offline')
      if (!connection.ready) return failure('signed_out')
      if (connection.pending || Date.now() - connection.lastSwitch < 3000) return failure('busy')
      connection.lastSwitch = Date.now()
      return new Promise(resolve => {
        const id = randomUUID(); const expiresAt = Date.now() + timeoutMs
        const timer = setTimeout(() => finish(connection, failure('timeout')), timeoutMs)
        connection.pending = { id, expiresAt, timer, resolve }
        connection.socket.send(JSON.stringify({ type: 'avatar-switch', requestId: id, avatarId, expiresAt }), error => { if (error) finish(connection, failure('offline')) })
      })
    },
    close () { closed = true; clearInterval(heartbeat); for (const connection of connections.values()) { remove(connection); connection.socket.terminate() } wss.close() }
  }
}
module.exports = { createAvatarRelay, AVATAR_ID }
