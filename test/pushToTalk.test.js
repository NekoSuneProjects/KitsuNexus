'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { PushToTalk, consentFor } = require('../modules/vrchat/chatbox/pushToTalk')

function rig (config = {}, hooks = {}) {
  const log = { opened: 0, closed: 0, sent: [], spoken: [], status: '', typing: [] }
  let clock = 0; let timer = null
  const ptt = new PushToTalk({
    getStream: hooks.getStream || (async () => { log.opened++; return { getTracks: () => [{ stop: () => { log.closed++ } }] } }),
    createRecorder: () => { const r = { state: 'inactive', mimeType: 'audio/webm', start () { r.state = 'recording' }, stop () { r.state = 'inactive'; r.ondataavailable({ data: { size: 5 } }); r.onstop() } }; return r },
    transcribe: hooks.transcribe || (async () => 'hello'),
    translate: hooks.translate || (async text => text + '-fr'),
    send: text => log.sent.push(text),
    speak: async text => { log.spoken.push(text) },
    setTyping: on => log.typing.push(on),
    onUpdate: s => { log.status = s.status },
    now: () => clock, setTimer: fn => { timer = fn; return 1 }, clearTimer: () => { timer = null }
  })
  ptt.configure({ enabled: true, consent: 'local', destination: 'local', toChatbox: true, ...config })
  return { ptt, log, tick: ms => { clock += ms }, timeout: () => timer(), say: async (ms = 1000) => { await ptt.down(); clock += ms; ptt.up(); await ptt.pending } }
}

test('hold, speak, let go: translated and sent, and the microphone is closed again', async () => {
  const { log, say } = rig({ speak: true })
  await say()
  assert.deepEqual([log.sent, log.spoken, log.opened, log.closed, log.typing], [['hello-fr'], ['hello-fr'], 1, 1, [true, false]])
})

test('the microphone never opens without consent for where the recording goes', async () => {
  for (const config of [{ enabled: false }, { consent: '' }, { consent: 'local', destination: 'cloud:openai:' }]) {
    const { log, say } = rig(config)
    await say()
    assert.equal(log.opened, 0)
  }
  assert.notEqual(consentFor({ engine: 'local' }), consentFor({ engine: 'cloud', cloudProvider: 'openai' }))
  assert.notEqual(consentFor({ engine: 'cloud', cloudProvider: 'selfhosted', cloudBaseUrl: 'http://a' }), consentFor({ engine: 'cloud', cloudProvider: 'selfhosted', cloudBaseUrl: 'http://b' }))
})

test('a quick tap sends nothing, and letting go while the microphone opens closes it', async () => {
  const a = rig(); await a.say(100)
  assert.deepEqual([a.log.sent, a.log.closed], [[], 1])
  let open; let closed = 0
  const b = rig({}, { getStream: () => new Promise(resolve => { open = () => resolve({ getTracks: () => [{ stop: () => { closed++ } }] }) }) })
  const down = b.ptt.down(); b.ptt.up(); open(); await down
  assert.equal(closed, 1)
  assert.equal(b.ptt.session, null)
})

test('turning it off while speaking throws the recording away', async () => {
  const { ptt, log, tick } = rig()
  await ptt.down(); tick(1000); ptt.configure({ enabled: false }); await ptt.pending
  assert.deepEqual([log.sent, log.closed], [[], 1])
})

test('stops by itself after 30 seconds and does not restart while the key stays down', async () => {
  const { ptt, log, tick, timeout } = rig()
  await ptt.down(); tick(30000); timeout(); await ptt.pending
  await ptt.down()
  assert.deepEqual([log.sent.length, log.opened, log.closed], [1, 1, 1])
})

test('an engine error is shown, and the same language is sent as it was said', async () => {
  const a = rig({}, { transcribe: async () => { throw new Error('no key') } }); await a.say()
  assert.deepEqual([a.log.sent, a.log.status, a.log.typing], [[], 'Failed: no key', [true, false]])
  const b = rig({}, { translate: async () => '' }); await b.say()
  assert.deepEqual(b.log.sent, ['hello'])
})
