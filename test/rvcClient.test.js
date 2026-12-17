'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { createRvcClient, rvcParams } = require('../modules/ai/rvcClient')

const WAV = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(60)])
function fakeServer ({ failConvertOnce = false } = {}) {
  const calls = []
  let failed = false
  const fetchImpl = async (url, init = {}) => {
    const path = new URL(url).pathname
    calls.push({ method: init.method || 'GET', path, body: init.body ? JSON.parse(init.body) : null })
    const reply = (status, body) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body || ''), arrayBuffer: async () => body })
    if (path === '/models' && !init.method) return reply(200, ['kitsune', 'neko'])
    if (path.startsWith('/models/')) return reply(200, { message: 'loaded' })
    if (path === '/params') return reply(200, { message: 'ok' })
    if (path === '/convert') {
      if (failConvertOnce && !failed) { failed = true; return reply(400, { detail: 'No model loaded' }) }
      return reply(200, WAV)
    }
    return reply(404, {})
  }
  return { calls, fetchImpl }
}
const paths = calls => calls.map(c => `${c.method} ${c.path}`)

test('loads the model and parameters once, converts, and only re-sends what changed', async () => {
  const s = fakeServer()
  const rvc = createRvcClient({ fetchImpl: s.fetchImpl })
  const r = await rvc.convert({ model: 'kitsune', pitch: 12, method: 'rmvpe', audio: 'UklGRg==' })
  assert.equal(r.mime, 'audio/wav')
  assert.equal(Buffer.from(r.audio, 'base64').slice(0, 4).toString(), 'RIFF')
  assert.deepEqual(paths(s.calls), ['POST /models/kitsune', 'POST /params', 'POST /convert'])
  assert.deepEqual(s.calls[1].body, { params: { f0method: 'rmvpe', f0up_key: 12, index_rate: 0.5, protect: 0.33 } })
  assert.deepEqual(s.calls[2].body, { audio_data: 'UklGRg==' })
  s.calls.length = 0
  await rvc.convert({ model: 'kitsune', pitch: 12, method: 'rmvpe', audio: 'x' })
  assert.deepEqual(paths(s.calls), ['POST /convert'], 'nothing re-sent')
  s.calls.length = 0
  await rvc.convert({ model: 'kitsune', pitch: 5, method: 'rmvpe', audio: 'x' })
  assert.deepEqual(paths(s.calls), ['POST /params', 'POST /convert'], 'only the parameters changed')
  s.calls.length = 0
  await rvc.convert({ model: 'neko', pitch: 5, method: 'rmvpe', audio: 'x' })
  assert.deepEqual(paths(s.calls), ['POST /models/neko', 'POST /params', 'POST /convert'])
})

test('a restarted server (model forgotten) is set up again and the conversion retried once', async () => {
  const s = fakeServer({ failConvertOnce: true })
  const rvc = createRvcClient({ fetchImpl: s.fetchImpl })
  const r = await rvc.convert({ model: 'kitsune', audio: 'x' })
  assert.ok(r.audio)
  assert.deepEqual(paths(s.calls), ['POST /models/kitsune', 'POST /params', 'POST /convert', 'POST /models/kitsune', 'POST /params', 'POST /convert'])
})

test('parameters are clamped, methods allow-listed, and bad input refused', async () => {
  assert.deepEqual(rvcParams({ pitch: 99, method: 'EVIL', indexRate: 7, protect: -1 }), { f0method: 'rmvpe', f0up_key: 24, index_rate: 1, protect: 0 })
  assert.equal(rvcParams({ method: 'Harvest' }).f0method, 'harvest')
  const rvc = createRvcClient({ fetchImpl: fakeServer().fetchImpl })
  await assert.rejects(rvc.convert({ model: '', audio: 'x' }), /Choose an RVC voice model/)
  await assert.rejects(rvc.convert({ model: 'm', audio: 'x', endpoint: 'file:///etc/passwd' }), /http:\/\/ or https:\/\//)
  assert.deepEqual(await rvc.listModels('http://localhost:5050'), ['kitsune', 'neko'])
})
