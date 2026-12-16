'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('crypto')
const axios = require('axios')
const { transcribeCloud } = require('../modules/ai/speechToText')
const tts = require('../modules/ai/ttsProviders')
const tp = require('../modules/ai/translateProviders')
const signed = require('../modules/ai/translateSigned')

// Answers each request with the next reply in the list.
function fake (...replies) {
  const calls = []
  const fn = async (url, init = {}) => {
    const fields = {}
    if (init.body instanceof FormData) for (const [k, v] of init.body.entries()) fields[k] = typeof v === 'string' ? v : { name: v.name, type: v.type }
    calls.push({ url: String(url), init, fields, json: typeof init.body === 'string' ? JSON.parse(init.body) : null })
    const r = replies[Math.min(calls.length, replies.length) - 1]
    return { ok: (r.status || 200) < 300, status: r.status || 200, headers: new Headers(r.headers), json: async () => r.json, text: async () => r.text ?? JSON.stringify(r.json), arrayBuffer: async () => r.body }
  }
  return { fn, calls }
}
const audioBase64 = Buffer.from('webm').toString('base64')
const deps = { sleep: async () => {}, toWav: async b => Buffer.concat([Buffer.from('WAV:'), b]) }
const stt = (provider, f, extra = {}) => transcribeCloud({ provider, apiKey: 'k', audioBase64, mimeType: 'audio/webm', language: 'auto', ...extra }, f.fn, deps)

test('AssemblyAI: upload, start, poll until completed', async () => {
  const f = fake({ json: { upload_url: 'https://cdn/x' } }, { json: { id: 'a1' } }, { json: { status: 'processing' } }, { json: { status: 'completed', text: ' hi ' } })
  assert.equal((await stt('assemblyai', f)).text, 'hi')
  assert.equal(f.calls.length, 4)
  assert.deepEqual(f.calls[1].json, { audio_url: 'https://cdn/x', language_detection: true })
  assert.equal(f.calls[3].url, 'https://api.assemblyai.com/v2/transcript/a1')
  assert.equal(f.calls[3].init.headers.Authorization, 'k')
  const bad = fake({ json: { upload_url: 'u' } }, { json: { id: 'a1' } }, { json: { status: 'error', error: 'boom' } })
  await assert.rejects(stt('assemblyai', bad), /boom/)
})

test('upload-then-poll providers stop waiting after a minute', async () => {
  let t = 0
  const f = fake({ json: { upload_url: 'u' } }, { json: { id: 'a1' } }, { json: { status: 'queued' } })
  await assert.rejects(transcribeCloud({ provider: 'assemblyai', apiKey: 'k', audioBase64 }, f.fn, { sleep: async () => { t += 10000 }, now: () => t }), /took longer than 60 seconds/)
})

test('Rev.ai: multipart job, then plain transcript without speaker and time columns', async () => {
  const f = fake({ json: { id: 'r1' } }, { json: { status: 'in_progress' } }, { json: { status: 'transcribed' } }, { text: 'Speaker 0    00:00:01    Hello there.\n\nSpeaker 1    00:00:03    Hey.\n' })
  assert.equal((await stt('revai', f, { language: 'zh' })).text, 'Hello there. Hey.')
  assert.equal(f.calls[0].fields.media.name, 'clip.webm')
  assert.deepEqual(JSON.parse(f.calls[0].fields.options), { skip_diarization: true, language: 'cmn' })
  assert.equal(f.calls[3].init.headers.Accept, 'text/plain')
})

test('Speechmatics: one call when done, otherwise polls and fetches', async () => {
  const f = fake({ json: { id: 's1', status: 'done', txt: 'quick' } })
  assert.equal((await stt('speechmatics', f)).text, 'quick')
  assert.equal(f.calls.length, 1)
  assert.deepEqual(JSON.parse(f.calls[0].fields.config).transcription_config, { language: 'auto', model: 'enhanced' })
  const g = fake({ json: { id: 's1', status: 'created' } }, { json: { job: { status: 'done' } } }, { text: 'slow' })
  assert.equal((await stt('speechmatics', g)).text, 'slow')
  await assert.rejects(stt('speechmatics', fake({ json: { id: 's1', status: 'rejected' } })), /rejected/)
})

test('Azure: needs the endpoint, and never sends the key anywhere else', async () => {
  const none = fake({ json: {} })
  await assert.rejects(stt('azure', none), /endpoint URL/)
  assert.equal(none.calls.length, 0)
  const f = fake({ json: { combinedPhrases: [{ text: 'azure text' }] } })
  assert.equal((await stt('azure', f, { baseUrl: 'https://me.cognitiveservices.azure.com/', language: 'ja' })).text, 'azure text')
  assert.equal(f.calls[0].url, 'https://me.cognitiveservices.azure.com/speechtotext/transcriptions:transcribe?api-version=2025-10-15')
  assert.deepEqual(JSON.parse(f.calls[0].fields.definition), { locales: ['ja-JP'] })
  assert.equal(f.calls[0].init.headers['Ocp-Apim-Subscription-Key'], 'k')
})

test('Google and whisper.cpp get WAV', async () => {
  const f = fake({ json: { results: [{ alternatives: [{ transcript: 'one' }] }, { alternatives: [{ transcript: 'two' }] }] } })
  assert.equal((await stt('google', f)).text, 'one two')
  assert.equal(Buffer.from(f.calls[0].json.audio.content, 'base64').toString(), 'WAV:webm')
  assert.equal(f.calls[0].json.config.alternativeLanguageCodes.length, 3)
  assert.ok(!f.calls[0].url.includes('key='))
  const w = fake({ json: { text: ' [BLANK_AUDIO]\n hello\n' } })
  assert.equal((await stt('whisper_cpp', w, { apiKey: '' })).text, 'hello')
  assert.equal(w.calls[0].url, 'http://127.0.0.1:8080/inference')
  assert.equal(w.calls[0].fields.file.type, 'audio/wav')
  assert.equal(w.calls[0].fields.language, 'auto')
})

test('new voices: request shape and audio decoding', async () => {
  const f = fake({ body: Buffer.from('mp3'), headers: { 'content-type': 'audio/mpeg' } })
  assert.equal(Buffer.from((await tts.speakRime({ text: 't', apiKey: 'k' }, f.fn)).audio, 'base64').toString(), 'mp3')
  assert.equal(f.calls[0].init.headers.Accept, 'audio/mpeg')
  const i = fake({ json: { audioContent: 'QUJD' } })
  assert.equal((await tts.speakInworld({ text: 't', apiKey: 'Basic abc=' }, i.fn)).audio, 'QUJD')
  assert.equal(i.calls[0].init.headers.Authorization, 'Basic abc=')
  const m = fake({ json: { data: { audio: '414243' }, base_resp: { status_code: 0 } } })
  assert.equal((await tts.speakMiniMax({ text: 't', apiKey: 'k' }, m.fn)).audio, 'QUJD')
  await assert.rejects(tts.speakMiniMax({ text: 't', apiKey: 'k' }, fake({ json: { base_resp: { status_code: 1004, status_msg: 'bad key' } } }).fn), /bad key/)
  const s = fake({ json: { audios: ['QUJD'] } })
  assert.deepEqual(await tts.speakSarvam({ text: 't', apiKey: 'k', language: 'hi-IN' }, s.fn), { audio: 'QUJD', mime: 'audio/wav' })
  assert.equal(s.calls[0].json.language_code, 'hi-IN')
  const fs = fake({ body: Buffer.from('x') })
  await tts.speakFishSpeech({ text: 't', endpoint: 'http://nas:8080/v1/', voice: 'me' }, fs.fn)
  assert.equal(fs.calls[0].url, 'http://nas:8080/v1/tts')
  assert.deepEqual(fs.calls[0].json, { text: 't', format: 'mp3', reference_id: 'me' })
})

test('AWS signature matches the official signer', async () => {
  let SignatureV4
  try { ({ SignatureV4 } = require('@smithy/signature-v4')) } catch (_) { return }
  class Sha { constructor (k) { this.h = k ? crypto.createHmac('sha256', Buffer.from(k)) : crypto.createHash('sha256') } update (d) { this.h.update(d) } async digest () { return new Uint8Array(this.h.digest()) } }
  const date = new Date('2026-12-16T10:11:12.345Z')
  const body = JSON.stringify({ Text: 'héllo' })
  const headers = { 'Content-Type': 'application/x-amz-json-1.1', 'X-Amz-Target': 'T.X' }
  const mine = signed.signAws({ id: 'AKID', secret: 'SECRET', region: 'eu-west-1', service: 'translate', host: 'translate.eu-west-1.amazonaws.com', headers, body, date })
  const official = await new SignatureV4({ credentials: { accessKeyId: 'AKID', secretAccessKey: 'SECRET' }, region: 'eu-west-1', service: 'translate', sha256: Sha, applyChecksum: false })
    .sign({ method: 'POST', protocol: 'https:', hostname: 'x', path: '/', query: {}, headers: { ...headers, host: 'translate.eu-west-1.amazonaws.com' }, body }, { signingDate: date })
  assert.equal(mine.Authorization, official.headers.authorization || official.headers.Authorization)
})

test('two-credential translators', async t => {
  const original = axios.post
  t.after(() => { axios.post = original; tp._resetCooldowns(); signed._resetLara() })
  const calls = []
  let replies = []
  axios.post = async (url, body, cfg) => { calls.push({ url, body, cfg }); const r = replies.shift(); if (r instanceof Error) throw r; return { data: r } }
  const run = (provider, extra = {}) => tp.translateText({ provider, apiKey: 'id', apiSecret: 'sec', text: 'hello my friend', source: 'en', target: 'ja', ...extra })

  await assert.rejects(run('amazon', { apiSecret: '' }), /both its ID and its secret/)
  assert.equal(calls.length, 0)

  replies = [{ TranslatedText: 'A', SourceLanguageCode: 'en' }]
  assert.equal((await run('amazon', { region: 'eu-west-1' })).translatedText, 'A')
  assert.equal(calls.at(-1).url, 'https://translate.eu-west-1.amazonaws.com/')
  await assert.rejects(run('amazon', { region: 'evil.com/', text: 'other' }), /region/)

  replies = [{ message: { result: { translatedText: 'P', srcLangType: 'en' } } }]
  assert.equal((await run('papago')).translatedText, 'P')
  assert.equal(calls.at(-1).cfg.headers['x-ncp-apigw-api-key'], 'sec')
  await assert.rejects(run('papago', { target: 'pl' }), /doesn't cover/)

  replies = [{ from: 'en', to: 'jp', trans_result: [{ dst: 'B1' }, { dst: 'B2' }] }, { error_code: '54001', error_msg: 'Invalid Sign' }]
  assert.equal((await run('baidu')).translatedText, 'B1\nB2')
  const q = calls.at(-1).body
  assert.equal(q.get('to'), 'jp')
  assert.equal(q.get('sign'), crypto.createHash('md5').update('idhello my friend' + q.get('salt') + 'sec').digest('hex'))
  await assert.rejects(run('baidu', { text: 'again' }), /Invalid Sign \(54001\)/)

  const expired = Object.assign(new Error('401'), { response: { status: 401 } })
  replies = [{ token: 'one' }, expired, { token: 'two' }, '{"status":200,"data":{"translation":"L","source_language":"en-US"}}\n']
  const n = calls.length
  assert.equal((await run('lara')).translatedText, 'L')
  assert.equal(calls.length, n + 4)
  assert.equal(calls.at(-1).body.target, 'ja-JP')
  assert.equal(calls.at(-1).cfg.headers.Authorization, 'Bearer two')
  assert.throws(() => signed.parseLara('{"status":400,"error":{"message":"nope"}}'), /nope/)
})
