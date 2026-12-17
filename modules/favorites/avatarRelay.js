'use strict'

const AVATAR_ID = /^avtr_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
function relayUrl (baseUrl, path = '/api/relay/desktop') {
  const url = new URL(baseUrl)
  if (url.username || url.password || url.search || url.hash ||
    (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))) throw new Error('The server needs HTTPS (HTTP is allowed on localhost).')
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.pathname = url.pathname.replace(/\/+$/, '') + path
  return url.toString()
}
function createAvatarRelay ({ getConfig, api, onStatus = () => {}, now = Date.now, makeSocket = (url, options) => new (require('ws'))(url, options) }) {
  let socket = null; let connectionKey = ''; let timer = null; let stopped = true
  let reconnectAt = 0; let blockedKey = ''; let busy = false; let lastReady = null
  let state = { connected: false, message: 'Disabled' }
  const seen = new Map()
  function status (message, connected = false) { state = { connected, message }; onStatus(state) }
  function active (candidate, key) { const c = getConfig(); return !stopped && c.enabled && c.key === key && socket === candidate }
  function send (candidate, key, packet) {
    if (!active(candidate, key) || candidate.readyState !== 1) return
    try { candidate.send(JSON.stringify(packet)) } catch (_) {}
  }
  async function command (candidate, key, raw, binary) {
    let packet
    try { if (binary || raw.length > 4096) return; packet = JSON.parse(raw.toString()) } catch (_) { return }
    if (!active(candidate, key) || packet.type !== 'avatar-switch' || !/^[a-f0-9-]{36}$/i.test(packet.requestId || '')) return
    const respond = (ok, code) => send(candidate, key, { type: 'avatar-switch-result', requestId: packet.requestId, ok, ...(code ? { code } : {}) })
    if (!AVATAR_ID.test(packet.avatarId || '') || !Number.isFinite(packet.expiresAt) || packet.expiresAt > now() + 60000 || packet.expiresAt <= now()) { respond(false, 'expired'); return }
    for (const [id, expires] of seen) if (expires < now()) seen.delete(id)
    if (seen.has(packet.requestId)) return // Replayed commands must never select twice.
    if (seen.size >= 256 || busy) { respond(false, 'busy'); return }
    seen.set(packet.requestId, now() + 60000)
    if (!api.isLoggedIn()) { respond(false, 'signed_out'); return }
    busy = true
    try {
      const me = await api.fetchUser()
      if (!me.ok) { respond(false, 'signed_out'); return }
      const account = me.user.id
      const guard = () => active(candidate, key) && api.isLoggedIn() && api.currentUserId() === account && now() < packet.expiresAt
      if (!guard()) { respond(false, 'changed'); return }
      const result = await api.selectAvatar(packet.avatarId, guard)
      respond(result.ok && guard(), guard() ? (result.ok ? null : 'failed') : 'changed')
    } catch (_) { respond(false, 'failed') } // Only enum codes cross the wire.
    finally { busy = false }
  }
  function disconnect () {
    const old = socket; socket = null; lastReady = null
    if (old) { try { old.terminate() } catch (_) {} }
  }
  function reconcile () {
    if (stopped) return
    const c = getConfig()
    if (!c.enabled || !c.token || !c.deviceId || !c.baseUrl) {
      disconnect(); connectionKey = ''; blockedKey = ''; status(c.enabled ? 'Pair a desktop first' : 'Disabled'); return
    }
    if (connectionKey !== c.key) { disconnect(); connectionKey = c.key; blockedKey = ''; reconnectAt = 0; seen.clear() }
    if (socket) {
      const ready = api.isLoggedIn()
      if (socket.readyState === 1 && ready !== lastReady) {
        lastReady = ready; send(socket, c.key, { type: 'ready', vrchatReady: ready })
        status(ready ? 'Connected - ready for avatar switches' : 'Connected - sign into VRChat', true)
      }
      return
    }
    if (blockedKey === c.key || now() < reconnectAt) return
    try {
      const candidate = socket = makeSocket(relayUrl(c.baseUrl), { headers: { Authorization: `Bearer ${c.token}`, 'User-Agent': require('../diagnostics/userAgent').USER_AGENT }, handshakeTimeout: 10000, maxPayload: 4096, followRedirects: false, perMessageDeflate: false })
      status('Connecting…')
      candidate.on('open', () => {
        if (!active(candidate, c.key)) { candidate.terminate(); return }
        lastReady = null; reconcile()
      })
      candidate.on('message', (raw, binary) => { command(candidate, c.key, raw, binary) })
      candidate.on('error', () => { if (socket === candidate) status('Relay unavailable - retrying') })
      candidate.on('unexpected-response', (_req, response) => {
        response.resume?.()
        if (socket !== candidate) return
        if (response.statusCode === 401 || response.statusCode === 403) blockedKey = c.key
        status(response.statusCode === 401 ? 'Pairing was revoked - pair again' : 'Server relay unavailable')
        reconnectAt = now() + 30000; disconnect()
      })
      candidate.on('close', code => {
        if (socket !== candidate) return
        socket = null; lastReady = null; reconnectAt = now() + 5000
        if (code === 4001 || code === 4003) blockedKey = c.key
        status(code === 4003 ? 'Pairing was revoked - pair again' : 'Disconnected')
      })
    } catch (_) { status('Relay needs a valid HTTPS server URL'); reconnectAt = now() + 30000; disconnect() }
  }
  return {
    start () { if (!stopped) return; stopped = false; reconcile(); timer = setInterval(reconcile, 3000); timer.unref?.() },
    reconcile,
    stop () { stopped = true; clearInterval(timer); timer = null; disconnect(); status('Disabled') },
    status: () => ({ ...state })
  }
}
module.exports = { createAvatarRelay, relayUrl }
