'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
const { once } = require('node:events')
const WebSocket = require('ws')
const { createAvatarRelay } = require('../src/services/avatarRelay')
const { hashToken } = require('../src/auth/deviceToken')
const AVATAR = 'avtr_00000000-0000-0000-0000-000000000001'
const TOKEN = 'a'.repeat(64)
async function setup (options = {}) {
  let revoked = false
  const relay = createAvatarRelay({ authorize: async hash => !revoked && hash === hashToken(TOKEN) ? { id: 'desktop-a', userId: 'owner-a', name: '<Desktop>' } : null, timeoutMs: 150, heartbeatMs: 5000, ...options })
  const server = http.createServer((req, res) => res.end('test'))
  relay.attach(server); server.listen(0, '127.0.0.1'); await once(server, 'listening')
  const url = `ws://127.0.0.1:${server.address().port}/api/relay/desktop`
  const socket = new WebSocket(url, { headers: { Authorization: `Bearer ${TOKEN}` } })
  await once(socket, 'open')
  socket.send(JSON.stringify({ type: 'ready', vrchatReady: true }))
  for (let i = 0; i < 30 && !(await relay.list('owner-a'))[0]?.ready; i++) await new Promise(r => setTimeout(r, 5))
  return { relay, server, socket, url, revoke: () => { revoked = true }, async close () { relay.close(); await new Promise(resolve => server.close(resolve)) } }
}
test('WebSocket relay is scoped to the owner and acknowledges only the matching request', async () => {
  const s = await setup()
  try {
    assert.equal((await s.relay.list('someone-else')).length, 0)
    assert.equal((await s.relay.request('someone-else', 'desktop-a', AVATAR)).ok, false)
    assert.equal((await s.relay.request('owner-a', 'desktop-a', 'not-an-avatar')).code, 'invalid')
    const message = once(s.socket, 'message')
    const request = s.relay.request('owner-a', 'desktop-a', AVATAR)
    const packet = JSON.parse((await message)[0])
    assert.deepEqual(Object.keys(packet).sort(), ['avatarId', 'expiresAt', 'requestId', 'type'])
    s.socket.send(JSON.stringify({ type: 'avatar-switch-result', requestId: 'wrong-id', ok: true }))
    s.socket.send(JSON.stringify({ type: 'avatar-switch-result', requestId: packet.requestId, ok: true }))
    assert.deepEqual(await request, { ok: true })
  } finally { await s.close() }
})
test('timeouts and disconnected desktops do not claim success; desktop error details are redacted', async () => {
  for (const mode of ['timeout', 'disconnect', 'error']) {
    const s = await setup()
    try {
      const message = once(s.socket, 'message'); const request = s.relay.request('owner-a', 'desktop-a', AVATAR)
      const packet = JSON.parse((await message)[0])
      if (mode === 'disconnect') s.socket.close()
      if (mode === 'error') s.socket.send(JSON.stringify({ type: 'avatar-switch-result', requestId: packet.requestId, ok: false, code: 'unknown', error: 'VRChat cookie SECRET' }))
      const result = await request
      assert.equal(result.ok, false)
      assert.ok(!JSON.stringify(result).includes('SECRET'))
    } finally { await s.close() }
  }
})
test('revocation is rechecked before forwarding a switch', async () => {
  const s = await setup()
  try { s.revoke(); assert.equal((await s.relay.request('owner-a', 'desktop-a', AVATAR)).ok, false) }
  finally { await s.close() }
})
test('missing token and browser-Origin upgrade requests cannot open a desktop channel', async () => {
  const s = await setup()
  try {
    for (const headers of [{}, { Authorization: `Bearer ${TOKEN}`, Origin: 'https://attacker.test' }]) {
      const socket = new WebSocket(s.url, { headers })
      const response = await new Promise(resolve => { socket.once('unexpected-response', (_request, response) => { response.resume(); socket.terminate(); resolve(response.statusCode) }); socket.on('error', () => {}) })
      assert.ok([401, 403].includes(response))
    }
  } finally { await s.close() }
})
