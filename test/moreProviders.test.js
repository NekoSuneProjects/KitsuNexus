'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { transcribeCloud, STT_CLOUD_PROVIDERS } = require('../modules/ai/speechToText')
const { speakVoiceRss } = require('../modules/ai/ttsProviders')

function fake (respond) {
  const calls = []
  const fn = async (url, init = {}) => {
    const fields = {}
    if (init.body instanceof FormData) for (const [k, v] of init.body.entries()) fields[k] = typeof v === 'string' ? v : { name: v.name, type: v.type }
    calls.push({ url, init, fields })
    const r = respond(url, init)
    return { ok: r.status < 300, status: r.status, json: async () => r.json, text: async () => r.text || JSON.stringify(r.json || ''), arrayBuffer: async () => r.body || Buffer.alloc(0) }
  }
  return { fn, calls }
}
const audio = Buffer.from('webm-bytes').toString('base64')

test('STT: OpenAI-compatible presets (Mistral Voxtral) post to /audio/transcriptions', async () => {
  const f = fake(() => ({ status: 200, json: { text: ' hello ' } }))
  const r = await transcribeCloud({ provider: 'mistral', apiKey: 'k', audioBase64: audio, mimeType: 'audio/webm', language: 'en' }, f.fn)
  assert.equal(r.text, 'hello')
  assert.equal(f.calls[0].url, 'https://api.mistral.ai/v1/audio/transcriptions')
  assert.equal(f.calls[0].fields.model, 'voxtral-mini-latest')
  assert.equal(f.calls[0].fields.language, 'en')
  assert.equal(f.calls[0].init.headers.Authorization, 'Bearer k')
})

test('STT: Deepgram sends raw audio with Token auth; auto language = detect_language', async () => {
  const f = fake(() => ({ status: 200, json: { results: { channels: [{ alternatives: [{ transcript: 'hi there' }] }] } } }))
  const r = await transcribeCloud({ provider: 'deepgram', apiKey: 'dg', audioBase64: audio, mimeType: 'audio/webm', language: 'auto' }, f.fn)
  assert.equal(r.text, 'hi there')
  const u = new URL(f.calls[0].url)
  assert.equal(u.origin + u.pathname, 'https://api.deepgram.com/v1/listen')
  assert.equal(u.searchParams.get('model'), 'nova-3')
  assert.equal(u.searchParams.get('detect_language'), 'true')
  assert.equal(f.calls[0].init.headers.Authorization, 'Token dg')
  assert.equal(f.calls[0].init.headers['Content-Type'], 'audio/webm')
})

test('STT: ElevenLabs Scribe uses multipart file + model_id and xi-api-key', async () => {
  const f = fake(() => ({ status: 200, json: { text: 'scribed' } }))
  await transcribeCloud({ provider: 'elevenlabs', apiKey: 'xi', audioBase64: audio, language: 'ja' }, f.fn)
  assert.equal(f.calls[0].url, 'https://api.elevenlabs.io/v1/speech-to-text')
  assert.equal(f.calls[0].fields.model_id, 'scribe_v2')
  assert.equal(f.calls[0].fields.language_code, 'ja')
  assert.equal(f.calls[0].init.headers['xi-api-key'], 'xi')
})

test('STT: self-hosted servers take the user URL, no key needed; ASR webservice uses /asr', async () => {
  const f = fake(() => ({ status: 200, json: { text: 'local' } }))
  await transcribeCloud({ provider: 'selfhosted', baseUrl: 'http://localhost:3900/v1/', audioBase64: audio }, f.fn)
  assert.equal(f.calls[0].url, 'http://localhost:3900/v1/audio/transcriptions')
  assert.equal(f.calls[0].init.headers.Authorization, undefined)
  const g = fake(() => ({ status: 200, json: { text: 'asr', language: 'en' } }))
  const r = await transcribeCloud({ provider: 'whisper_asr', baseUrl: 'http://nas:9000', audioBase64: audio, language: 'de' }, g.fn)
  assert.equal(r.text, 'asr')
  const u = new URL(g.calls[0].url)
  assert.equal(u.pathname, '/asr')
  assert.equal(u.searchParams.get('language'), 'de')
  assert.ok(g.calls[0].fields.audio_file)
  await assert.rejects(transcribeCloud({ provider: 'deepgram', audioBase64: audio }, f.fn), /needs an API key/)
  await assert.rejects(transcribeCloud({ provider: 'selfhosted', baseUrl: 'file:///x', audioBase64: audio }, f.fn), /http/)
  assert.ok(Object.keys(STT_CLOUD_PROVIDERS).length >= 9)
})

test('Translation: Yandex Cloud request shape', async () => {
  const axios = require('axios')
  const orig = axios.post
  let seen = null
  axios.post = async (url, body, cfg) => { seen = { url, body, cfg }; return { data: { translations: [{ text: 'Привет', detectedLanguageCode: 'en' }] } } }
  try {
    const tp = require('../modules/ai/translateProviders')
    tp._resetCooldowns()
    const r = await tp.translateText({ provider: 'yandex', apiKey: 'AQVN-key', source: 'en', target: 'ru', text: 'Hello' })
    assert.equal(r.translatedText, 'Привет')
    assert.equal(seen.url, 'https://translate.api.cloud.yandex.net/translate/v2/translate')
    assert.deepEqual(seen.body, { targetLanguageCode: 'ru', texts: ['Hello'], sourceLanguageCode: 'en' })
    assert.equal(seen.cfg.headers.Authorization, 'Api-Key AQVN-key')
  } finally { axios.post = orig }
})

test('TTS: VoiceRSS posts the form and turns its "ERROR:" replies into errors', async () => {
  const f = fake(() => ({ status: 200, body: Buffer.from('ID3audio') }))
  await speakVoiceRss({ text: 'Hi', apiKey: 'k', languageCode: 'EN-GB', voice: 'Amy', speed: '3' }, f.fn)
  const q = new URLSearchParams(f.calls[0].init.body)
  assert.equal(q.get('hl'), 'en-gb'); assert.equal(q.get('v'), 'Amy'); assert.equal(q.get('r'), '3'); assert.equal(q.get('c'), 'MP3')
  await assert.rejects(speakVoiceRss({ text: 'Hi', apiKey: 'k' }, fake(() => ({ status: 200, body: Buffer.from('ERROR: The API key is not available!') })).fn), /API key is not available/)
  await assert.rejects(speakVoiceRss({ text: 'Hi' }, f.fn), /free API key/)
})
