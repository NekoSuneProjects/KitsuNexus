'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { speakVoiceStudio, listVoiceStudio, TTS_PROVIDERS } = require('../modules/ai/ttsProviders')

function fake (respond) {
  const calls = []
  const fn = async (url, init = {}) => {
    calls.push({ url, init, body: init.body ? JSON.parse(init.body) : null })
    const r = respond(url, init)
    return { ok: r.status < 300, status: r.status, headers: { get: k => (k.toLowerCase() === 'content-type' ? r.type || '' : null) }, arrayBuffer: async () => r.body || Buffer.alloc(0), text: async () => r.text || '', json: async () => r.json }
  }
  return { fn, calls }
}

test('speaks through VoiceStudio’s OpenAI-compatible endpoint with its extras', async () => {
  const f = fake(() => ({ status: 200, body: Buffer.from('RIFFwav'), type: 'audio/wav' }))
  const r = await speakVoiceStudio({ text: 'Hi', endpoint: 'http://gpu-box:3900/v1/', apiKey: ' secret ', model: 'voxcpm2', voice: 'vp_123', language: 'en', speed: '9' }, f.fn)
  assert.equal(f.calls[0].url, 'http://gpu-box:3900/v1/audio/speech')
  assert.equal(f.calls[0].init.headers.Authorization, 'Bearer secret')
  assert.deepEqual(f.calls[0].body, { model: 'voxcpm2', input: 'Hi', voice: 'vp_123', response_format: 'wav', speed: 4, language: 'en' })
  assert.equal(r.mime, 'audio/wav')
})

test('defaults: active engine, default voice, no key from this PC', async () => {
  const f = fake(() => ({ status: 200, body: Buffer.from('RIFF') }))
  await speakVoiceStudio({ text: 'Hi' }, f.fn)
  assert.equal(f.calls[0].url, 'http://localhost:3900/v1/audio/speech')
  assert.equal(f.calls[0].init.headers.Authorization, undefined)
  assert.deepEqual(f.calls[0].body, { model: 'tts-1', input: 'Hi', voice: 'alloy', response_format: 'wav' })
})

test('VoiceStudio’s error messages are shown, 401 explains the key', async () => {
  await assert.rejects(speakVoiceStudio({ text: 'Hi' }, fake(() => ({ status: 400, text: JSON.stringify({ error: { message: "2 voice profiles are named 'Kit'" } }) })).fn), /2 voice profiles are named 'Kit'/)
  await assert.rejects(speakVoiceStudio({ text: 'Hi', endpoint: 'http://gpu-box:3900' }, fake(() => ({ status: 401, text: '{"detail":"API key required"}' })).fn), /API key/)
})

test('lists voice profiles and installed engines (not the OpenAI aliases)', async () => {
  const f = fake(url => url.endsWith('/v1/audio/voices')
    ? { status: 200, json: { voices: [{ voice_id: 'alloy', id: 'alloy', name: 'Alloy' }, { voice_id: 'vp_1', id: 'vp_1', name: 'Kit', language: 'en' }], engines: [] } }
    : { status: 200, json: { object: 'list', data: [{ id: 'tts-1', voicestudio: { kind: 'tts', alias_for_active_engine: true } }, { id: 'whisper-1', voicestudio: { kind: 'stt', alias_for_active_engine: true } }, { id: 'omnivoice', voicestudio: { kind: 'tts', alias_for_active_engine: false } }, { id: 'voxcpm2', voicestudio: { kind: 'tts', alias_for_active_engine: false } }] } })
  const r = await listVoiceStudio('http://localhost:3900', '', f.fn)
  assert.deepEqual(r.engines, ['omnivoice', 'voxcpm2'])
  assert.deepEqual(r.voices.map(v => v.id), ['alloy', 'vp_1'])
  assert.equal(r.voices[1].name, 'Kit')
  assert.ok(TTS_PROVIDERS.voicestudio)
})
