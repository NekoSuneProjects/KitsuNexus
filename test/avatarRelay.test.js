'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const { randomUUID } = require('node:crypto')
const { createAvatarRelay, relayUrl } = require('../modules/favorites/avatarRelay')
const AVATAR = 'avtr_00000000-0000-0000-0000-000000000001'
function setup () {
  let config = { baseUrl: 'https://example.test', token: 'local-pair-token', deviceId: 'desktop', key: 'pair-1', enabled: true }
  let account = 'self'; let loggedIn = true; let switches = 0
  const sockets = [], statuses = []
  class Socket extends EventEmitter {
    constructor (url, options) { super(); this.url = url; this.options = options; this.readyState = 0; this.sent = [] }
    send (raw) { this.sent.push(JSON.parse(raw)) }
    terminate () { this.readyState = 3; this.emit('close', 1006) }
    open () { this.readyState = 1; this.emit('open') }
  }
  const api = { isLoggedIn: () => loggedIn, currentUserId: () => account, fetchUser: async () => ({ ok: true, user: { id: account } }), selectAvatar: async (_id, guard) => { if (guard()) { switches++; return { ok: true } } return { ok: false } } }
  const relay = createAvatarRelay({ getConfig: () => config, api, onStatus: state => statuses.push(state), makeSocket: (url, options) => { const s = new Socket(url, options); sockets.push(s); return s } })
  const packet = changes => ({ type: 'avatar-switch', avatarId: AVATAR, requestId: randomUUID(), expiresAt: Date.now() + 10000, ...changes })
  const send = async data => { sockets.at(-1).emit('message', Buffer.from(JSON.stringify(data)), false); await new Promise(r => setImmediate(r)) }
  return { relay, api, sockets, statuses, packet, send, switches: () => switches, config: value => { config = { ...config, ...value } }, account: value => { account = value }, login: value => { loggedIn = value } }
}
test('relay URL refuses insecure remote hosts and embedded credentials', () => {
  assert.equal(relayUrl('https://example.test'), 'wss://example.test/api/relay/desktop')
  assert.equal(relayUrl('http://127.0.0.1:9000'), 'ws://127.0.0.1:9000/api/relay/desktop')
  for (const value of ['http://example.test', 'https://user:secret@example.test', 'file:///test', 'https://example.test?token=secret']) assert.throws(() => relayUrl(value))
})
test('relay sends only pairing auth and sanitized acknowledgements, never VRChat credentials', async () => {
  const s = setup()
  try {
    s.relay.start(); const socket = s.sockets[0]; socket.open()
    assert.equal(socket.options.headers.Authorization, 'Bearer local-pair-token')
    assert.ok(!socket.url.includes('local-pair-token'))
    const packet = s.packet(); await s.send(packet); await s.send(packet)
    assert.equal(s.switches(), 1)
    assert.equal(socket.sent.at(-1).ok, true)
    s.api.selectAvatar = async () => ({ ok: false, error: 'authCookie=SECRET password=SECRET' })
    await s.send(s.packet())
    assert.equal(socket.sent.at(-1).code, 'failed')
    assert.ok(!JSON.stringify(socket.sent).includes('SECRET'))
  } finally { s.relay.stop() }
})
test('disabled, expired, malformed and logged-out commands never select an avatar', async () => {
  const s = setup()
  try {
    s.relay.start(); s.sockets[0].open()
    await s.send(s.packet({ expiresAt: Date.now() - 1 }))
    await s.send(s.packet({ avatarId: '../../users/self' }))
    s.login(false); await s.send(s.packet())
    s.config({ enabled: false }); await s.send(s.packet())
    s.relay.reconcile()
    assert.equal(s.switches(), 0); assert.equal(s.sockets[0].readyState, 3)
  } finally { s.relay.stop() }
})
test('pairing and account changes invalidate requests waiting for dispatch', async () => {
  for (const mode of ['pairing', 'account']) {
    const s = setup(); let dispatch
    try {
      s.api.selectAvatar = (_id, guard) => new Promise(resolve => { dispatch = () => resolve({ ok: guard() }) })
      s.relay.start(); s.sockets[0].open()
      await s.send(s.packet())
      if (mode === 'pairing') s.config({ key: 'pair-2' })
      else s.account('different-account')
      dispatch(); await new Promise(r => setImmediate(r))
      assert.ok(s.sockets[0].sent.every(message => message.type !== 'avatar-switch-result' || !message.ok))
    } finally { s.relay.stop() }
  }
})
