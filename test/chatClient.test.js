'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const EventEmitter = require('node:events')
const { createChatClient } = require('../modules/chat/chatClient')

function setup () {
  const c = { config: { enabled: true, baseUrl: 'https://x.example/', token: 't', key: 'k' }, sockets: [], events: [], states: [], timers: [] }
  c.chat = createChatClient({
    getConfig: () => c.config,
    onEvent: e => c.events.push(e),
    onStatus: s => c.states.push(s),
    makeSocket: (url, options) => { const s = Object.assign(new EventEmitter(), { url, options, sent: [], send: t => s.sent.push(JSON.parse(t)), terminate: () => { s.gone = true } }); c.sockets.push(s); return s },
    setTimer: (fn, ms) => { const t = { fn, ms }; c.timers.push(t); return t },
    clearTimer: t => { c.timers = c.timers.filter(x => x !== t) }
  })
  c.say = (packet, i = c.sockets.length - 1) => c.sockets[i].emit('message', Buffer.from(JSON.stringify(packet)), false)
  return c
}

test('connects over wss with the token in a header only, and answers requests', async () => {
  const c = setup(); c.chat.reconcile()
  assert.equal(c.sockets[0].url, 'wss://x.example/api/chat')
  assert.equal(c.sockets[0].options.headers.Authorization, 'Bearer t')
  assert.equal(c.sockets[0].options.headers['X-Chat-Version'], '2') // without it the server leaves channels and groups out
  assert.equal((await c.chat.request('send')).ok, false) // not before the server said hello
  c.say({ t: 'hello', me: { id: 'a' } })
  assert.equal(c.chat.status(), 'online')
  const answer = c.chat.request('send', { text: 'x', op: 'other', n: 99 })
  assert.deepEqual(c.sockets[0].sent, [{ text: 'x', op: 'send', n: 1 }])
  c.say({ n: 1, ok: true, id: 5 }); assert.equal((await answer).id, 5)
  c.say({ t: 'message' }); assert.equal(c.events.length, 2)
  c.chat.stop()
})

test('a lost connection fails open requests and is retried, later and later', async () => {
  const c = setup(); c.chat.reconcile(); c.say({ t: 'hello' })
  const answer = c.chat.request('history'); c.sockets[0].emit('close')
  assert.equal((await answer).ok, false)
  const waits = []
  for (let i = 0; i < 6; i++) { const t = c.timers.at(-1); waits.push(t.ms); t.fn(); c.sockets.at(-1).emit('close') }
  assert.deepEqual(waits, [2000, 5000, 15000, 30000, 60000, 60000])
  c.chat.stop()
})

test('leaving, another pairing and an old server', () => {
  const c = setup(); c.config.enabled = false; c.chat.reconcile()
  assert.equal(c.sockets.length, 0)
  c.config = { enabled: true, baseUrl: '', token: '', key: '' }; c.chat.reconcile(); assert.equal(c.chat.status(), 'unpaired')
  c.config = { enabled: true, baseUrl: 'https://x', token: 't', key: 'k' }; c.chat.reconcile()
  c.config = { ...c.config, key: 'k2' }; c.chat.reconcile()
  assert.equal(c.sockets[0].gone, true); assert.equal(c.sockets.length, 2)
  c.say({ t: 'hello' }, 0); assert.equal(c.events.length, 0) // the old one says nothing any more
  c.sockets[1].emit('unexpected-response', null, { statusCode: 403 }); assert.equal(c.chat.status(), 'outdated')
  c.chat.reconcile(); c.sockets[2].emit('unexpected-response', null, { statusCode: 401 }); assert.equal(c.chat.status(), 'account')
  c.config = { ...c.config, enabled: false }; c.chat.reconcile(); assert.equal(c.chat.status(), 'off')
  assert.equal(c.timers.length, 0)
})
