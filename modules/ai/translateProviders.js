// modules/ai/translateProviders.js
// Multi-provider text translation, grouped by cost (free / free tier / paid /
// self-hosted). Every provider returns { translatedText, detectedSourceLang },
// so callers (Translator card, OCR screen translate, desktop overlay) can
// auto-detect the language and skip text that's already in the target
// language. Runs in the MAIN process.

const axios = require('../diagnostics/lazyAxios')
const { chatOnce, explainError } = require('./aiProviders')
const { detectLanguageLocal } = require('./langDetect')
const { translateAmazon, translatePapago, translateBaidu, translateLara } = require('./translateSigned')

// needsSecret: takes two credentials, apiKey (the id) and apiSecret.
// tier: 'free' (no key) | 'free-key' (free tier with a free key) | 'paid' | 'selfhost'
const TRANSLATE_PROVIDERS = {
  google_free: { label: 'Google Translate (free, no key)', tier: 'free', needsEndpoint: false, needsKey: false },
  mymemory: { label: 'MyMemory (free, no key)', tier: 'free', needsEndpoint: false, needsKey: false },
  apertium: { label: 'Apertium (free, no key - Spanish, Catalan, Galician & other European pairs)', tier: 'free', needsEndpoint: false, needsKey: false, endpoint: 'https://apertium.org/apy' },
  deepl: { label: 'DeepL (free tier key, or Pro)', tier: 'free-key', needsEndpoint: false, needsKey: true },
  microsoft: { label: 'Microsoft Translator (Azure, free tier)', tier: 'free-key', needsEndpoint: false, needsKey: true, needsRegion: true },
  google: { label: 'Google Cloud Translation (free tier key)', tier: 'free-key', needsEndpoint: false, needsKey: true },
  ai: { label: 'AI translation (uses your AI provider: free OpenRouter, Gemini, Groq…)', tier: 'free-key', needsEndpoint: false, needsKey: false },
  amazon: { label: 'Amazon Translate (AWS key)', tier: 'paid', needsEndpoint: false, needsKey: true, needsSecret: true, needsRegion: true },
  lara: { label: 'Lara Translate (free monthly allowance)', tier: 'free-key', needsEndpoint: false, needsKey: true, needsSecret: true },
  baidu: { label: 'Baidu Translate (Chinese account, free allowance)', tier: 'free-key', needsEndpoint: false, needsKey: true, needsSecret: true },
  papago: { label: 'Papago (Naver Cloud, paid key)', tier: 'paid', needsEndpoint: false, needsKey: true, needsSecret: true },
  yandex: { label: 'Yandex Cloud Translate (paid key)', tier: 'paid', needsEndpoint: false, needsKey: true },
  libretranslate_com: { label: 'LibreTranslate.com (paid key)', tier: 'paid', needsEndpoint: false, needsKey: true, endpoint: 'https://libretranslate.com/translate' },
  libretranslate_custom: { label: 'LibreTranslate (self-hosted)', tier: 'selfhost', needsEndpoint: true, needsKey: false, endpoint: 'http://localhost:5000/translate' },
  lingva: { label: 'Lingva Translate (self-hosted)', tier: 'selfhost', needsEndpoint: true, needsKey: false, endpoint: 'http://localhost:3000' }
}

const TRANSLATE_TIER_LABELS = { free: 'Free - no key', 'free-key': 'Free tier - free account / key', paid: 'Paid', selfhost: 'Self-hosted - free, on your PC / server' }

// "zh-CN" / "pt_BR" / "EN-GB" -> "zh" / "pt" / "en", for comparing languages.
const baseLang = l => String(l || '').toLowerCase().replace('_', '-').split('-')[0]

// ---- Google Translate (free web endpoint, no key) ----------------------------
// The endpoint Google's own lightweight clients use. Unofficial but stable for
// years; it also returns the detected source language.
async function translateGoogleFree ({ source, target, text }) {
  const res = await axios.get('https://translate.googleapis.com/translate_a/single', {
    params: { client: 'gtx', sl: source && source !== 'auto' ? source : 'auto', tl: target || 'en', dt: 't', q: text },
    timeout: 20000
  })
  const d = res.data
  const translatedText = Array.isArray(d?.[0]) ? d[0].map(seg => (Array.isArray(seg) ? seg[0] : '')).join('') : ''
  return { translatedText: translatedText || text, detectedSourceLang: typeof d?.[2] === 'string' ? d[2] : '' }
}

// Language detection only (free): used where a provider can't auto-detect.
async function detectLanguage (text) {
  const local = detectLanguageLocal(text)
  if (local.lang && local.confidence >= 0.5) return local.lang
  try {
    const r = await translateGoogleFree({ source: 'auto', target: 'en', text: String(text).slice(0, 300) })
    return r.detectedSourceLang || ''
  } catch (_) { return '' }
}

// ---- MyMemory (free, no key) -------------------------------------------------
// MyMemory rejects source "auto" - and returns that error AS the translated
// text ("'AUTO' IS AN INVALID SOURCE LANGUAGE"), which the app used to show as
// the translation. Detect the language first instead.
async function translateMyMemory ({ source, target, text }) {
  let src = source && source !== 'auto' ? source : await detectLanguage(text)
  if (!src) throw new Error('MyMemory needs a source language and it could not be detected - pick one instead of Auto-detect')
  if (baseLang(src) === baseLang(target)) return { translatedText: text, detectedSourceLang: src }
  const res = await axios.get('https://api.mymemory.translated.net/get', { params: { q: text, langpair: `${src}|${target || 'en'}` }, timeout: 20000 })
  const out = res.data?.responseData?.translatedText || ''
  if (res.data?.responseStatus && Number(res.data.responseStatus) !== 200) throw new Error(out || `MyMemory error ${res.data.responseStatus}`)
  if (/INVALID (SOURCE|TARGET) LANGUAGE|QUERY LENGTH LIMIT|MYMEMORY WARNING/i.test(out)) throw new Error(out)
  return { translatedText: out || text, detectedSourceLang: src }
}

// ---- LibreTranslate (NekoSuneVR / self-hosted / libretranslate.com) ----------
async function translateLibreTranslate ({ endpoint, apiKey, source, target, text }) {
  const url = String(endpoint || '').trim()
  if (!url) throw new Error('LibreTranslate endpoint is required')
  const res = await axios.post(url, {
    q: text, source: source || 'auto', target, format: 'text', api_key: apiKey || ''
  }, { headers: { 'Content-Type': 'application/json' }, timeout: 20000 })
  const det = res.data?.detectedLanguage
  return {
    translatedText: res.data?.translatedText || text,
    detectedSourceLang: (det && (det.language || det[0]?.language)) || (source && source !== 'auto' ? source : ''),
    alternatives: res.data?.alternatives || []
  }
}

// ---- Lingva (self-hosted Google Translate front-end) -------------------------
async function translateLingva ({ endpoint, source, target, text }) {
  const base = String(endpoint || '').trim().replace(/\/+$/, '')
  if (!base) throw new Error('Lingva URL is required (e.g. http://localhost:3000)')
  const src = source && source !== 'auto' ? source : 'auto'
  const res = await axios.get(`${base}/api/v1/${encodeURIComponent(src)}/${encodeURIComponent(target || 'en')}/${encodeURIComponent(text)}`, { timeout: 20000 })
  if (res.data?.error) throw new Error(res.data.error)
  return { translatedText: res.data?.translation || text, detectedSourceLang: res.data?.info?.detectedSource || (src !== 'auto' ? src : '') }
}

// ---- DeepL (free "api-free" key or Pro) --------------------------------------
async function translateDeepl ({ apiKey, apiType, source, target, text }) {
  if (!apiKey) throw new Error('DeepL API key is required')
  // Free keys end in ":fx"; pick the right host even if the type was left on default.
  const pro = apiType === 'pro' || (apiType !== 'free' && !/:fx$/.test(String(apiKey).trim()))
  const base = pro ? 'https://api.deepl.com' : 'https://api-free.deepl.com'
  const params = new URLSearchParams()
  params.set('text', text)
  // DeepL wants EN-GB/EN-US and PT-PT/PT-BR for those targets.
  const t = String(target || 'EN').toUpperCase()
  params.set('target_lang', t === 'EN' ? 'EN-GB' : t === 'PT' ? 'PT-PT' : t === 'ZH' ? 'ZH-HANS' : t)
  if (source && source !== 'auto') params.set('source_lang', String(source).toUpperCase().split('-')[0])
  const res = await axios.post(`${base}/v2/translate`, params, {
    headers: { Authorization: `DeepL-Auth-Key ${apiKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    timeout: 20000
  })
  const translation = res.data?.translations?.[0]
  return { translatedText: translation?.text || text, detectedSourceLang: String(translation?.detected_source_language || '').toLowerCase() }
}

// ---- Google Cloud Translation (official, key) --------------------------------
async function translateGoogle ({ apiKey, source, target, text }) {
  if (!apiKey) throw new Error('Google Translate API key is required')
  const res = await axios.post(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`, {
    q: text, target, source: source && source !== 'auto' ? source : undefined, format: 'text'
  }, { headers: { 'Content-Type': 'application/json' }, timeout: 20000 })
  const translation = res.data?.data?.translations?.[0]
  return { translatedText: translation?.translatedText || text, detectedSourceLang: translation?.detectedSourceLanguage || '' }
}

// ---- Microsoft Translator (Azure; free F0 tier) -------------------------------
async function translateMicrosoft ({ apiKey, region, source, target, text }) {
  if (!apiKey) throw new Error('Microsoft Translator key is required (Azure portal → Translator resource → Keys)')
  const params = { 'api-version': '3.0', to: target || 'en' }
  if (source && source !== 'auto') params.from = source
  const headers = { 'Ocp-Apim-Subscription-Key': apiKey, 'Content-Type': 'application/json' }
  if (region && String(region).trim()) headers['Ocp-Apim-Subscription-Region'] = String(region).trim()
  const res = await axios.post('https://api.cognitive.microsofttranslator.com/translate', [{ Text: text }], { params, headers, timeout: 20000 })
  const r = res.data?.[0]
  return { translatedText: r?.translations?.[0]?.text || text, detectedSourceLang: r?.detectedLanguage?.language || (params.from || '') }
}

// ---- AI translation (any provider from the AI tab) ---------------------------
const AI_TRANSLATE_PROMPT = target => `You are a translator. Detect the language of the user's text and translate it into ${target}. Keep names, emojis and VRChat slang. Reply with ONLY a JSON object: {"detected":"<ISO 639-1 code of the original language>","text":"<the translation>"}. If the text is already in ${target}, return it unchanged.`
async function translateAi ({ aiSettings, target, text }) {
  const ai = aiSettings || {}
  if (!ai.baseUrl) throw new Error('Set up an AI provider in the AI tab first (free options: OpenRouter, Gemini, Groq, Pollinations…)')
  const raw = await chatOnce({
    baseUrl: ai.baseUrl, apiKey: ai.apiKey || ai.key, model: ai.model,
    messages: [{ role: 'system', content: AI_TRANSLATE_PROMPT(target || 'en') }, { role: 'user', content: text }],
    maxTokens: 400, temperature: 0.2, timeout: 30000
  })
  try {
    const j = JSON.parse((raw.match(/\{[\s\S]*\}/) || [raw])[0])
    return { translatedText: String(j.text || '').trim() || text, detectedSourceLang: String(j.detected || '').toLowerCase() }
  } catch (_) {
    return { translatedText: raw || text, detectedSourceLang: '' }
  }
}

// ---- Apertium (free public APy at apertium.org, or your own APy server) ----
// Rule-based, open source. Uses ISO 639-3 codes and needs the source language; covers 44
// languages but mostly European pairs (English <-> Spanish, Catalan, Galician, Esperanto,
// Basque, Welsh, Serbo-Croatian, Icelandic, Macedonian…).
const APERTIUM_CODES = {
  af: 'afr', ar: 'ara', an: 'arg', ast: 'ast', be: 'bel', br: 'bre', bg: 'bul', ca: 'cat', cy: 'cym', da: 'dan',
  en: 'eng', eo: 'epo', eu: 'eus', fr: 'fra', gl: 'glg', hi: 'hin', id: 'ind', is: 'isl', it: 'ita', kk: 'kaz',
  mk: 'mkd', mt: 'mlt', nl: 'nld', nn: 'nno', nb: 'nob', no: 'nob', oc: 'oci', pl: 'pol', pt: 'por', ro: 'ron',
  ru: 'rus', sl: 'slv', es: 'spa', sv: 'swe', tt: 'tat', tr: 'tur', uk: 'ukr', ur: 'urd', ms: 'zlm',
  hr: 'hbs', bs: 'hbs', sr: 'hbs', sh: 'hbs', se: 'sme', sc: 'srd'
}
async function translateApertium ({ endpoint, source, target, text }) {
  let src = source && source !== 'auto' ? source : ''
  if (!src) {
    const d = detectLanguageLocal(text)
    if (!d.lang) throw new Error('Apertium needs to know the source language - choose it instead of Auto')
    src = d.lang
  }
  const s = APERTIUM_CODES[baseLang(src)]
  const t = APERTIUM_CODES[baseLang(target)]
  if (!s || !t) throw new Error(`Apertium doesn't cover ${!s ? src : target} (it mainly does Spanish, Catalan, Galician and other European languages)`)
  const base = String(endpoint || 'https://apertium.org/apy').trim().replace(/\/+$/, '').replace(/\/translate$/, '')
  let r
  try {
    r = await axios.get(`${base}/translate`, { params: { langpair: `${s}|${t}`, q: text, markUnknown: 'no' }, timeout: 15000 })
  } catch (err) {
    if (err.response && err.response.status === 400) throw new Error(`Apertium has no ${s}→${t} pair (English pairs: Spanish, Catalan, Galician, Esperanto, Basque, Welsh, Serbo-Croatian, Icelandic, Macedonian)`)
    throw err
  }
  const out = r.data && r.data.responseData && r.data.responseData.translatedText
  if (typeof out !== 'string') throw new Error(`Apertium: ${(r.data && r.data.responseDetails) || 'no translation returned'}`)
  return { translatedText: out, detectedSourceLang: src }
}

// ---- Yandex Cloud Translate (paid; a service-account API key) ----
async function translateYandex ({ apiKey, source, target, text }) {
  const body = { targetLanguageCode: baseLang(target), texts: [text] }
  if (source && source !== 'auto') body.sourceLanguageCode = baseLang(source)
  const r = await axios.post('https://translate.api.cloud.yandex.net/translate/v2/translate', body, {
    headers: { Authorization: `Api-Key ${String(apiKey || '').trim()}` }, timeout: 15000
  })
  const t = r.data && Array.isArray(r.data.translations) ? r.data.translations[0] : null
  if (!t) throw new Error('Yandex returned no translation')
  return { translatedText: t.text, detectedSourceLang: t.detectedLanguageCode || (source !== 'auto' ? source : '') }
}

async function runProvider (provider, args) {
  switch (provider) {
    case 'google_free': return translateGoogleFree(args)
    case 'deepl': return translateDeepl(args)
    case 'google': return translateGoogle(args)
    case 'microsoft': return translateMicrosoft(args)
    case 'mymemory': return translateMyMemory(args)
    case 'libretranslate':
    case 'libretranslate_custom':
    case 'libretranslate_com': return translateLibreTranslate(args)
    case 'lingva': return translateLingva(args)
    case 'apertium': return translateApertium(args)
    case 'yandex': return translateYandex(args)
    case 'amazon': return translateAmazon(args)
    case 'papago': return translatePapago(args)
    case 'baidu': return translateBaidu(args)
    case 'lara': return translateLara(args)
    case 'ai': return translateAi(args)
    default: throw new Error(`Unknown translation provider: ${provider}`)
  }
}

// The free no-key services fall back to each other when one is rate-limited
// (Google's free endpoint 429s after bursts) or down (5xx / network).
const FREE_CHAIN = ['google_free', 'mymemory']
const isTransient = err => { const st = err?.response?.status; return !st || st === 408 || st === 429 || st >= 500 }

// Same text is translated once: OCR and speech-to-text see repeats constantly.
const cache = new Map()
const CACHE_MAX = 500

// A provider that answers 429 (rate limited / free quota used up) is left alone for a while
// instead of being asked again on every OCR frame: 30 s, doubling up to 10 min, or whatever
// its Retry-After says. The next free provider is used meanwhile; when every provider in the
// chain is paused, nothing is sent at all.
const COOLDOWN_MIN_MS = 30 * 1000
const COOLDOWN_MAX_MS = 10 * 60 * 1000
const cooldowns = new Map() // provider -> { until, delay }
let clock = () => Date.now()
function noteRateLimit (prov, err) {
  const prev = cooldowns.get(prov)
  const delay = Math.min(COOLDOWN_MAX_MS, prev ? prev.delay * 2 : COOLDOWN_MIN_MS)
  const retryAfter = Number(err?.response?.headers?.['retry-after'])
  const wait = Math.max(delay, Number.isFinite(retryAfter) ? Math.min(retryAfter * 1000, COOLDOWN_MAX_MS) : 0)
  cooldowns.set(prov, { until: clock() + wait, delay })
}
const coolingFor = prov => { const c = cooldowns.get(prov); return c && c.until > clock() ? c.until - clock() : 0 }

// The NekoSuneVR LibreTranslate server was taken down. Settings that still
// point at it (provider "libretranslate" with its URL or no URL) use Google's
// free endpoint instead; a "libretranslate" with someone's own URL keeps working.
function migrateTranslatorConfig (cfg) {
  if (!cfg || typeof cfg !== 'object') return { cfg, changed: false }
  const url = String(cfg.endpoint || '')
  if (cfg.provider === 'libretranslate' && (!url || /translator\.nekosunevr\.co\.uk/i.test(url))) return { cfg: { ...cfg, provider: 'google_free', endpoint: '' }, changed: true }
  if (cfg.provider === 'libretranslate') return { cfg: { ...cfg, provider: 'libretranslate_custom' }, changed: true }
  return { cfg, changed: false }
}

async function translateText (rawOpts = {}) {
  const opts = migrateTranslatorConfig(rawOpts).cfg
  const { provider, text } = opts
  const input = String(text || '').trim()
  if (!input) throw new Error('Nothing to translate')
  const target = opts.target || 'en'
  const key = `${provider}|${opts.source || 'auto'}|${target}|${input}`
  if (cache.has(key)) return { ...cache.get(key), cached: true }

  // Auto-detect: if it's clearly already in the target language, skip the
  // network entirely.
  if (!opts.source || opts.source === 'auto') {
    const local = detectLanguageLocal(input)
    if (local.lang && local.confidence >= 0.5 && baseLang(local.lang) === baseLang(target)) {
      return { translatedText: input, detectedSourceLang: local.lang, sameLanguage: true, provider: 'local' }
    }
  }

  const chain = [provider, ...(FREE_CHAIN.includes(provider) && opts.fallback !== false ? FREE_CHAIN.filter(p => p !== provider) : [])]
  let lastErr
  let paused = 0
  for (const prov of chain) {
    const wait = coolingFor(prov)
    if (wait) { paused = paused ? Math.min(paused, wait) : wait; continue }
    const p = TRANSLATE_PROVIDERS[prov]
    const args = { ...opts, provider: prov, text: input, target, endpoint: prov === provider ? (opts.endpoint || (p && p.endpoint) || '') : ((p && p.endpoint) || '') }
    try {
      const result = await runProvider(prov, args)
      const detected = result.detectedSourceLang || ''
      result.sameLanguage = !!detected && baseLang(detected) === baseLang(target)
      result.provider = prov
      cooldowns.delete(prov)
      if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value)
      cache.set(key, result)
      return result
    } catch (err) {
      lastErr = err
      if (err?.response?.status === 429) noteRateLimit(prov, err)
      if (!isTransient(err)) break
    }
  }
  if (!lastErr && paused) {
    const e = new Error(`Translation paused: free translation is rate-limited (too many requests). Trying again in ${Math.ceil(paused / 1000)} s.`)
    e.code = 'RATE_LIMITED'
    throw e
  }
  const err = lastErr
  const detail = err?.response?.data?.error?.message || (typeof err?.response?.data?.error === 'string' ? err.response.data.error : '') || (err?.response?.status ? explainError(err) : err?.message)
  throw new Error(`Translation failed: ${detail}`)
}

module.exports = {
  migrateTranslatorConfig, translateText, detectLanguage, detectLanguageLocal, TRANSLATE_PROVIDERS, TRANSLATE_TIER_LABELS, baseLang,
  _setClock: fn => { clock = fn }, _resetCooldowns: () => { cooldowns.clear(); cache.clear() }, _runProvider: fn => { runProvider = fn }
}
