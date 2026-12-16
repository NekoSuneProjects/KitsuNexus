'use strict'

// modules/ai/rvcClient.js
// RVC (Retrieval-based Voice Conversion) for TTS: any TTS engine's speech is re-voiced with an
// RVC voice model before it plays. Talks to an rvc-python API server
// (github.com/daswer123/rvc-python — `python -m rvc_python api -p 5050`), which keeps its
// models in its `rvc_models` folder (one sub-folder per model: .pth + optional .index).
//
//   GET  /models               -> ["model1", …]
//   POST /models/{name}        -> load that model
//   POST /params {params}      -> f0method, f0up_key (pitch, semitones), index_rate, protect
//   POST /convert {audio_data} -> base64 audio in, WAV out
//
// The model and parameters are only sent when they change; if the server restarted meanwhile
// (its state is gone), the request is retried once after re-sending them. MAIN process.

const METHODS = ['rmvpe', 'harvest', 'crepe', 'pm']
const DEFAULT_URL = 'http://localhost:5050'

function baseUrl (endpoint) {
  const raw = String(endpoint || DEFAULT_URL).trim() || DEFAULT_URL
  const u = new URL(raw)
  if (!/^https?:$/.test(u.protocol)) throw new Error('RVC server URL must start with http:// or https://')
  return u.href.replace(/\/+$/, '')
}

const clamp = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d }
function rvcParams ({ pitch, method, indexRate, protect } = {}) {
  return {
    f0method: METHODS.includes(String(method || '').toLowerCase()) ? String(method).toLowerCase() : 'rmvpe',
    f0up_key: Math.round(clamp(pitch, -24, 24, 0)),
    index_rate: clamp(indexRate, 0, 1, 0.5),
    protect: clamp(protect, 0, 0.5, 0.33)
  }
}

function createRvcClient ({ fetchImpl = (...a) => fetch(...a), timeoutMs = 120000 } = {}) {
  let loadedModel = '' // `${base}|${model}` the server has loaded, as far as we know
  let sentParams = '' // `${base}|${JSON}` last parameters sent

  async function call (url, init = {}, label) {
    const res = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(init.timeout || 20000) })
    if (!res.ok) {
      const body = (await res.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200)
      const err = new Error(`${label} failed: ${res.status}${body ? ' – ' + body : ''}`)
      err.status = res.status
      throw err
    }
    return res
  }

  async function listModels (endpoint) {
    const base = baseUrl(endpoint)
    const res = await call(`${base}/models`, {}, 'Listing RVC models')
    const data = await res.json()
    const list = Array.isArray(data) ? data : (data && Array.isArray(data.models) ? data.models : [])
    return list.map(m => (typeof m === 'string' ? m : (m && m.name) || '')).filter(Boolean)
  }

  async function prepare (base, model, params) {
    const key = `${base}|${model}`
    if (loadedModel !== key) {
      await call(`${base}/models/${encodeURIComponent(model)}`, { method: 'POST', timeout: 120000 }, `Loading RVC model "${model}"`)
      loadedModel = key
      sentParams = '' // a fresh model starts from the server's defaults
    }
    const pkey = `${base}|${JSON.stringify(params)}`
    if (sentParams !== pkey) {
      await call(`${base}/params`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ params }) }, 'Setting RVC parameters')
      sentParams = pkey
    }
  }

  // audio: base64 WAV. Returns { audio: base64 WAV, mime }.
  async function convert ({ endpoint, model, audio, ...opts } = {}) {
    const name = String(model || '').trim()
    if (!name) throw new Error('Choose an RVC voice model first')
    if (!audio) throw new Error('No audio to convert')
    const base = baseUrl(endpoint)
    const params = rvcParams(opts)
    for (let attempt = 0; attempt < 2; attempt++) {
      await prepare(base, name, params)
      try {
        const res = await call(`${base}/convert`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ audio_data: audio }), timeout: timeoutMs }, 'RVC conversion')
        const buf = Buffer.from(await res.arrayBuffer())
        if (buf.length < 44) throw new Error('RVC returned no audio')
        return { audio: buf.toString('base64'), mime: 'audio/wav' }
      } catch (err) {
        // A restarted server forgets the loaded model: load it again once and retry.
        if (attempt === 0 && err.status && err.status >= 400) { loadedModel = ''; sentParams = ''; continue }
        throw err
      }
    }
  }

  return { listModels, convert, _reset () { loadedModel = ''; sentParams = '' } }
}

module.exports = { createRvcClient, rvcParams, METHODS, DEFAULT_URL }
