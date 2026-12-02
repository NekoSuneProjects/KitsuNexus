'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { speakGtts, speakXtts, listXttsSpeakers, TTS_PROVIDERS } = require('../modules/ai/ttsProviders')

function fakeFetch (respond = () => ({ status: 200, body: Buffer.from('ID3fake'), type: 'audio/mpeg' })) {
  const calls = []
  const fn = async (url, init = {}) => {
    calls.push({ url, init })
    const r = respond(url, init)
    return {
      ok: r.status >= 200 && r.status < 300, status: r.status,
      headers: { get: k => (k.toLowerCase() === 'content-type' ? r.type || '' : null) },
      arrayBuffer: async () => r.body || Buffer.alloc(0), text: async () => String(r.text || ''), json: async () => r.json
    }
  }
  return { fn, calls }
}

test('gTTS: accent picks the Google domain, slow sets ttsspeed, long text goes in ≤100-char pieces', async () => {
  const f = fakeFetch()
  const text = 'Hello there, this is a longer sentence for the gTTS engine. It should be split into pieces no longer than one hundred characters, just like the Python library does.'
  const r = await speakGtts({ text, languageCode: 'en', accent: 'co.uk', speed: 'slow' }, f.fn)
  assert.equal(r.mime, 'audio/mpeg')
  assert.ok(f.calls.length >= 2)
  for (const [i, c] of f.calls.entries()) {
    const u = new URL(c.url)
    assert.equal(u.hostname, 'translate.google.co.uk')
    assert.equal(u.searchParams.get('ttsspeed'), '0.24')
    assert.equal(u.searchParams.get('idx'), String(i))
    assert.equal(u.searchParams.get('total'), String(f.calls.length))
    assert.ok(u.searchParams.get('q').length <= 100)
    assert.equal(c.init.headers['User-Agent'], 'Mozilla/5.0')
  }
})

test('gTTS: unknown accents fall back to google.com; normal speed has no ttsspeed', async () => {
  const f = fakeFetch()
  await speakGtts({ text: 'hi', accent: 'evil.example' }, f.fn)
  const u = new URL(f.calls[0].url)
  assert.equal(u.hostname, 'translate.google.com')
  assert.equal(u.searchParams.get('ttsspeed'), null)
  await assert.rejects(speakGtts({ text: 'hi' }, fakeFetch(() => ({ status: 429 })).fn), /rate-limiting/)
})

test('XTTS: posts text, speaker WAV and language to xtts-api-server', async () => {
  const f = fakeFetch(() => ({ status: 200, body: Buffer.from('RIFFwav'), type: 'audio/wav' }))
  const r = await speakXtts({ text: 'Hallo', endpoint: 'http://192.168.1.50:8020/', voice: 'my_voice', language: 'DE' }, f.fn)
  assert.equal(f.calls[0].url, 'http://192.168.1.50:8020/tts_to_audio/')
  assert.deepEqual(JSON.parse(f.calls[0].init.body), { text: 'Hallo', speaker_wav: 'my_voice', language: 'de' })
  assert.equal(r.mime, 'audio/wav')
  const d = fakeFetch(() => ({ status: 200 }))
  await speakXtts({ text: 'hi' }, d.fn)
  assert.equal(d.calls[0].url, 'http://localhost:8020/tts_to_audio/')
  assert.deepEqual(JSON.parse(d.calls[0].init.body), { text: 'hi', speaker_wav: 'female', language: 'en' })
  await assert.rejects(speakXtts({ text: 'hi' }, fakeFetch(() => ({ status: 422, text: 'bad speaker' })).fn), /check the speaker name and language/)
})

test('XTTS speakers list accepts names or objects', async () => {
  const f = fakeFetch(() => ({ status: 200, json: ['female', { name: 'calm_female' }, { voice_id: 'male' }, ''] }))
  assert.deepEqual(await listXttsSpeakers('http://localhost:8020', f.fn), ['female', 'calm_female', 'male'])
  assert.equal(f.calls[0].url, 'http://localhost:8020/speakers_list')
  assert.ok(TTS_PROVIDERS.gtts && TTS_PROVIDERS.xtts)
})
