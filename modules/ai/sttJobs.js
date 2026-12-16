// modules/ai/sttJobs.js
// Cloud speech-to-text services that don't follow OpenAI's request shape:
// upload-then-poll (AssemblyAI, Rev.ai, Speechmatics), Azure fast transcription,
// Google Cloud, and a self-hosted whisper.cpp server. Used by speechToText.js.
// Request shapes checked against each vendor's docs / official SDK, 2026-12-16.

const { toLocale } = require('./locales')

const POLL_MS = 700
const JOB_TIMEOUT_MS = 60 * 1000
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const hasLanguage = l => !!l && l !== 'auto'
// Rev.ai and Speechmatics call Mandarin "cmn".
const cmn = l => /^zh/i.test(l) ? 'cmn' : l
const keyOf = apiKey => String(apiKey || '').trim()
const audioBlob = (bytes, mimeType) => new Blob([bytes], { type: mimeType || 'audio/webm' })

async function request (label, fetchImpl, url, init) {
  const res = await fetchImpl(url, init)
  if (!res.ok) throw new Error(`${label} failed: ${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}`.trim())
  return res
}

// Calls check() until it returns something other than undefined.
async function poll (label, check, { sleep = wait, now = Date.now } = {}) {
  const end = now() + JOB_TIMEOUT_MS
  for (;;) {
    const result = await check()
    if (result !== undefined) return result
    if (now() >= end) throw new Error(`${label} took longer than ${JOB_TIMEOUT_MS / 1000} seconds`)
    await sleep(POLL_MS)
  }
}

async function assemblyai ({ base, apiKey, model, bytes, language }, fetchImpl, deps) {
  const auth = { Authorization: keyOf(apiKey) }
  const upload = await (await request('AssemblyAI upload', fetchImpl, `${base}/upload`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/octet-stream' }, body: bytes })).json()
  const body = { audio_url: upload.upload_url }
  if (hasLanguage(language)) body.language_code = language; else body.language_detection = true
  if (model) body.speech_models = [model]
  const job = await (await request('AssemblyAI', fetchImpl, `${base}/transcript`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json()
  if (!job.id) throw new Error('AssemblyAI did not start a transcript')
  return poll('AssemblyAI', async () => {
    const t = await (await request('AssemblyAI', fetchImpl, `${base}/transcript/${encodeURIComponent(job.id)}`, { headers: auth })).json()
    if (t.status === 'completed') return t.text || ''
    if (t.status === 'error') {
      // Music or silence makes language detection fail; that is "nothing heard", not a fault.
      if (/no spoken audio|language_detection cannot be performed/i.test(t.error || '')) return ''
      throw new Error(`AssemblyAI failed: ${t.error || 'unknown error'}`)
    }
  }, deps)
}

async function revai ({ base, apiKey, model, bytes, mimeType, language }, fetchImpl, deps) {
  const auth = { Authorization: `Bearer ${keyOf(apiKey)}` }
  const options = { skip_diarization: true }
  if (hasLanguage(language)) options.language = cmn(language)
  if (model) options.transcriber = model
  const form = new FormData()
  form.append('media', audioBlob(bytes, mimeType), 'clip.webm')
  form.append('options', JSON.stringify(options))
  const job = await (await request('Rev.ai', fetchImpl, `${base}/jobs`, { method: 'POST', headers: auth, body: form })).json()
  if (!job.id) throw new Error('Rev.ai did not start a job')
  const url = `${base}/jobs/${encodeURIComponent(job.id)}`
  await poll('Rev.ai', async () => {
    const j = await (await request('Rev.ai', fetchImpl, url, { headers: auth })).json()
    if (j.status === 'transcribed') return true
    if (j.status === 'failed') throw new Error(`Rev.ai failed: ${j.failure_detail || j.failure || 'unknown error'}`)
  }, deps)
  const raw = await (await request('Rev.ai', fetchImpl, `${url}/transcript`, { headers: { ...auth, Accept: 'text/plain' } })).text()
  // Plain-text lines look like "Speaker 0    00:00:01    Hello there."
  return raw.split(/\r?\n/).map(l => l.replace(/^Speaker \S+\s+\d\d:\d\d:\d\d(?:[.,]\d+)?\s+/, '').trim()).filter(Boolean).join(' ')
}

// "wait" keeps the request open until the job is done, so a short clip usually needs one call.
async function speechmatics ({ base, apiKey, model, bytes, mimeType, language }, fetchImpl, deps) {
  const auth = { Authorization: `Bearer ${keyOf(apiKey)}` }
  const form = new FormData()
  form.append('data_file', audioBlob(bytes, mimeType), 'clip.webm')
  form.append('config', JSON.stringify({ type: 'transcription', transcription_config: { language: hasLanguage(language) ? cmn(language) : 'auto', ...(model ? { model } : {}) } }))
  const created = await (await request('Speechmatics', fetchImpl, `${base}/jobs?wait=20&format=txt`, { method: 'POST', headers: auth, body: form })).json()
  const failed = s => { if (s === 'rejected' || s === 'deleted' || s === 'expired') throw new Error(`Speechmatics could not transcribe this clip (${s})`) }
  failed(created.status)
  if (created.status === 'done' && typeof created.txt === 'string') return created.txt
  if (!created.id) throw new Error('Speechmatics did not start a job')
  const url = `${base}/jobs/${encodeURIComponent(created.id)}`
  if (created.status !== 'done') {
    await poll('Speechmatics', async () => {
      const { job } = await (await request('Speechmatics', fetchImpl, url, { headers: auth })).json()
      failed(job && job.status)
      if (job && job.status === 'done') return true
    }, deps)
  }
  return (await request('Speechmatics', fetchImpl, `${url}/transcript?format=txt`, { headers: auth })).text()
}

async function azure ({ base, apiKey, bytes, mimeType, language }, fetchImpl) {
  const form = new FormData()
  form.append('audio', audioBlob(bytes, mimeType), 'clip.webm')
  form.append('definition', JSON.stringify(hasLanguage(language) ? { locales: [toLocale(language)] } : {}))
  const url = `${base}/speechtotext/transcriptions:transcribe?api-version=2025-10-15`
  const data = await (await request('Azure Speech', fetchImpl, url, { method: 'POST', headers: { 'Ocp-Apim-Subscription-Key': keyOf(apiKey) }, body: form })).json()
  return (data.combinedPhrases || []).map(p => p.text).join(' ')
}

// Google has no real auto-detect: it wants one main language and takes up to three alternatives.
const GOOGLE_AUTO = ['en-US', 'ja-JP', 'es-ES', 'de-DE']
async function google ({ base, apiKey, model, bytes, language }, fetchImpl, { toWav }) {
  const wav = await toWav(bytes)
  const config = { enableAutomaticPunctuation: true }
  if (hasLanguage(language)) config.languageCode = toLocale(language)
  else { config.languageCode = GOOGLE_AUTO[0]; config.alternativeLanguageCodes = GOOGLE_AUTO.slice(1) }
  if (model) config.model = model
  const data = await (await request('Google Speech', fetchImpl, `${base}/speech:recognize`, {
    method: 'POST',
    headers: { 'x-goog-api-key': keyOf(apiKey), 'Content-Type': 'application/json' },
    body: JSON.stringify({ config, audio: { content: wav.toString('base64') } })
  })).json()
  return (data.results || []).map(r => r.alternatives?.[0]?.transcript || '').join(' ')
}

// whisper.cpp's example server reads WAV only, unless it was started with --convert.
async function whisperCpp ({ base, apiKey, bytes, language }, fetchImpl, { toWav }) {
  const form = new FormData()
  form.append('file', audioBlob(await toWav(bytes), 'audio/wav'), 'clip.wav')
  form.append('response_format', 'json')
  form.append('temperature', '0.0')
  form.append('language', hasLanguage(language) ? language : 'auto')
  const headers = keyOf(apiKey) ? { Authorization: `Bearer ${keyOf(apiKey)}` } : {}
  const data = await (await request('whisper.cpp server', fetchImpl, `${base}/inference`, { method: 'POST', headers, body: form })).json()
  if (data.error) throw new Error(`whisper.cpp server failed: ${data.error.message || data.error}`)
  return String(data.text || '').replace(/\[BLANK_AUDIO\]/g, ' ')
}

const HANDLERS = { assemblyai, revai, speechmatics, azure, google, whispercpp: whisperCpp }

async function transcribeJob (kind, args, fetchImpl, deps = {}) {
  const toWav = deps.toWav || (() => { throw new Error('This provider needs the clip converted to WAV, which is not available here') })
  const text = await HANDLERS[kind](args, fetchImpl, { ...deps, toWav })
  return { text: String(text || '').replace(/\s+/g, ' ').trim() }
}

module.exports = { transcribeJob, JOB_KINDS: new Set(Object.keys(HANDLERS)) }
