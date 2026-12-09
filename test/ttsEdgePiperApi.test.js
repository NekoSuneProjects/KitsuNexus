'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { speakEdgeTts, listEdgeTtsVoices, speakPiperTtsApi, TTS_PROVIDERS } = require('../modules/ai/ttsProviders')

function fake (respond) {
  const calls = []
  const fn = async (url, init = {}) => {
    calls.push({ url, init, body: init.body ? JSON.parse(init.body) : null })
    const r = respond(url, init)
    return { ok: r.status < 300, status: r.status, headers: { get: k => (k.toLowerCase() === 'content-type' ? r.type || '' : null) }, arrayBuffer: async () => r.body || Buffer.alloc(0), text: async () => r.text || '', json: async () => r.json }
  }
  return { fn, calls }
}

test('Edge TTS via openai-edge-tts: any Edge voice, speed, default key', async () => {
  const f = fake(() => ({ status: 200, body: Buffer.from('ID3'), type: 'audio/mpeg' }))
  await speakEdgeTts({ text: 'Konnichiwa', voice: 'ja-JP-NanamiNeural', speed: '1.5' }, f.fn)
  assert.equal(f.calls[0].url, 'http://localhost:5050/v1/audio/speech')
  assert.equal(f.calls[0].init.headers.Authorization, 'Bearer your_api_key_here')
  assert.deepEqual(f.calls[0].body, { model: 'tts-1', input: 'Konnichiwa', voice: 'ja-JP-NanamiNeural', response_format: 'mp3', speed: 1.5 })
  const g = fake(() => ({ status: 200, body: Buffer.from('ID3') }))
  await speakEdgeTts({ text: 'Hi', endpoint: 'http://nas:5055/v1', apiKey: 'mykey' }, g.fn)
  assert.equal(g.calls[0].url, 'http://nas:5055/v1/audio/speech')
  assert.equal(g.calls[0].init.headers.Authorization, 'Bearer mykey')
  assert.equal(g.calls[0].body.voice, 'en-US-AvaNeural')
  await assert.rejects(speakEdgeTts({ text: 'Hi' }, fake(() => ({ status: 401, text: '{"error":"Invalid API key"}' })).fn), /API_KEY your server was started with/)
})

test('Edge voice list from /v1/voices/all', async () => {
  const f = fake(() => ({ status: 200, json: { voices: [{ name: 'en-GB-SoniaNeural', gender: 'Female', language: 'en-GB' }, { name: '' }] } }))
  assert.deepEqual(await listEdgeTtsVoices('', '', f.fn), [{ name: 'en-GB-SoniaNeural', gender: 'Female', language: 'en-GB' }])
  assert.equal(f.calls[0].url, 'http://localhost:5050/v1/voices/all')
})

test('piper-tts-api: POST /tts with voice key, speaker id and length scale', async () => {
  const f = fake(() => ({ status: 200, body: Buffer.from('RIFF'), type: 'audio/wav' }))
  const r = await speakPiperTtsApi({ text: 'Hello', voice: 'en_gb', speakerId: '1', lengthScale: '1.2' }, f.fn)
  assert.equal(f.calls[0].url, 'http://localhost:17100/tts')
  assert.deepEqual(f.calls[0].body, { engine: 'piper', text: 'Hello', voice: 'en_gb', format: 'wav', speaker_id: 1, length_scale: 1.2 })
  assert.equal(r.mime, 'audio/wav')
  const d = fake(() => ({ status: 200, body: Buffer.from('RIFF') }))
  await speakPiperTtsApi({ text: 'Hi' }, d.fn)
  assert.deepEqual(d.calls[0].body, { engine: 'piper', text: 'Hi', voice: 'en_us', format: 'wav' })
  await assert.rejects(speakPiperTtsApi({ text: 'Hi', voice: 'my_voice' }, fake(() => ({ status: 500, text: JSON.stringify({ error: "Internal server error: Invalid Piper voice. Available voices: ['en_us', 'en_gb']" }) })).fn), /Invalid Piper voice/)
  assert.ok(TTS_PROVIDERS.edgetts && TTS_PROVIDERS.pipertts_api)
})
