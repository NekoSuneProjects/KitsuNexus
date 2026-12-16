// modules/ai/translateSigned.js
// Translators that need a key id AND a secret: Amazon Translate, Papago, Baidu, Lara.
// In the settings the id is "apiKey" and the secret is "apiSecret". Signing uses
// node:crypto, so none of them needs a vendor SDK.
// Request shapes checked against vendor docs / official SDKs on 2026-12-16 (Baidu's docs
// page could not be read, so its shape comes from an open-source client).

const crypto = require('crypto')
const axios = require('../diagnostics/lazyAxios')
const { toLocale } = require('./locales')

const sha256 = s => crypto.createHash('sha256').update(s, 'utf8').digest('hex')
const md5 = (s, enc) => crypto.createHash('md5').update(s, 'utf8').digest(enc)
const hmac = (key, s, enc) => crypto.createHmac('sha256', key).update(s, 'utf8').digest(enc)
const isAuto = l => !l || l === 'auto'
const base = l => String(l || '').toLowerCase().split(/[-_]/)[0]

function credentials (label, { apiKey, apiSecret }) {
  const id = String(apiKey || '').trim()
  const secret = String(apiSecret || '').trim()
  if (!id || !secret) throw new Error(`${label} needs both its ID and its secret`)
  return { id, secret }
}

// ---- Amazon Translate (AWS Signature Version 4) ----
function signAws ({ id, secret, region, service, host, headers, body, date = new Date() }) {
  const stamp = date.toISOString().replace(/[:-]|\.\d{3}/g, '')
  const day = stamp.slice(0, 8)
  const all = { ...headers, host, 'x-amz-date': stamp }
  const names = Object.keys(all).map(n => n.toLowerCase()).sort()
  const lower = Object.fromEntries(Object.entries(all).map(([k, v]) => [k.toLowerCase(), String(v).trim()]))
  const signed = names.join(';')
  const canonical = ['POST', '/', '', ...names.map(n => `${n}:${lower[n]}`), '', signed, sha256(body)].join('\n')
  const scope = `${day}/${region}/${service}/aws4_request`
  const key = [day, region, service, 'aws4_request'].reduce((k, part) => hmac(k, part), `AWS4${secret}`)
  const signature = hmac(key, ['AWS4-HMAC-SHA256', stamp, scope, sha256(canonical)].join('\n'), 'hex')
  return { ...headers, 'X-Amz-Date': stamp, Authorization: `AWS4-HMAC-SHA256 Credential=${id}/${scope}, SignedHeaders=${signed}, Signature=${signature}` }
}
async function translateAmazon ({ apiKey, apiSecret, region, source, target, text }) {
  const { id, secret } = credentials('Amazon Translate', { apiKey, apiSecret })
  const r = String(region || '').trim().toLowerCase() || 'us-east-1'
  if (!/^[a-z0-9-]+$/.test(r)) throw new Error('AWS region should look like eu-west-1')
  const host = `translate.${r}.amazonaws.com`
  const body = JSON.stringify({ SourceLanguageCode: isAuto(source) ? 'auto' : source, TargetLanguageCode: target, Text: text })
  const headers = signAws({
    id, secret, region: r, service: 'translate', host, body,
    headers: { 'Content-Type': 'application/x-amz-json-1.1', 'X-Amz-Target': 'AWSShineFrontendService_20170701.TranslateText' }
  })
  let res
  try { res = await axios.post(`https://${host}/`, body, { headers, timeout: 20000 }) } catch (err) {
    const d = err.response && err.response.data
    const message = d && (d.message || d.Message)
    if (!message) throw err
    const e = new Error(`Amazon Translate: ${message}`); e.response = err.response; throw e
  }
  if (typeof res.data?.TranslatedText !== 'string') throw new Error('Amazon Translate returned no translation')
  return { translatedText: res.data.TranslatedText, detectedSourceLang: res.data.SourceLanguageCode || (isAuto(source) ? '' : source) }
}

// ---- Papago (Naver Cloud) ----
const PAPAGO = new Set(['ko', 'en', 'ja', 'zh-CN', 'zh-TW', 'vi', 'th', 'id', 'fr', 'es', 'ru', 'de', 'it'])
const papagoCode = l => {
  if (/^zh/i.test(l)) return /tw|hk|hant/i.test(l) ? 'zh-TW' : 'zh-CN'
  const c = base(l)
  if (!PAPAGO.has(c)) throw new Error(`Papago doesn't cover "${l}"`)
  return c
}
async function translatePapago ({ apiKey, apiSecret, source, target, text }) {
  const { id, secret } = credentials('Papago', { apiKey, apiSecret })
  const res = await axios.post('https://papago.apigw.ntruss.com/nmt/v1/translation',
    { source: isAuto(source) ? 'auto' : papagoCode(source), target: papagoCode(target), text },
    { headers: { 'x-ncp-apigw-api-key-id': id, 'x-ncp-apigw-api-key': secret, 'Content-Type': 'application/json' }, timeout: 20000 })
  const r = res.data?.message?.result
  if (typeof r?.translatedText !== 'string') throw new Error(res.data?.errorMessage || 'Papago returned no translation')
  return { translatedText: r.translatedText, detectedSourceLang: r.srcLangType || (isAuto(source) ? '' : source) }
}

// ---- Baidu Translate ----
const BAIDU = { ja: 'jp', ko: 'kor', fr: 'fra', es: 'spa', vi: 'vie', ms: 'may', km: 'hkm', no: 'nob', nb: 'nob', nn: 'nno', fa: 'per', sv: 'swe', uk: 'ukr', he: 'heb', ar: 'ara', da: 'dan', fi: 'fin', ro: 'rom', bg: 'bul', et: 'est', sl: 'slo' }
const BAIDU_BACK = Object.fromEntries(Object.entries(BAIDU).map(([k, v]) => [v, k]))
const baiduCode = l => /^zh/i.test(l) ? (/tw|hk|hant/i.test(l) ? 'cht' : 'zh') : (BAIDU[base(l)] || base(l))
async function translateBaidu ({ apiKey, apiSecret, source, target, text }) {
  const { id, secret } = credentials('Baidu Translate', { apiKey, apiSecret })
  const salt = crypto.randomBytes(8).toString('hex')
  const form = new URLSearchParams({ q: text, from: isAuto(source) ? 'auto' : baiduCode(source), to: baiduCode(target), appid: id, salt, sign: md5(id + text + salt + secret, 'hex') })
  const res = await axios.post('https://fanyi-api.baidu.com/api/trans/vip/translate', form, { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 20000 })
  // Baidu answers 200 with an error_code when it refuses.
  if (!Array.isArray(res.data?.trans_result)) throw new Error(`Baidu Translate: ${res.data?.error_msg || 'no translation returned'}${res.data?.error_code ? ` (${res.data.error_code})` : ''}`)
  const from = res.data.from || ''
  return { translatedText: res.data.trans_result.map(t => t.dst).join('\n'), detectedSourceLang: BAIDU_BACK[from] || (from === 'cht' ? 'zh' : from) }
}

// ---- Lara Translate (by Translated, the replacement for ModernMT) ----
const LARA = 'https://api.laratranslate.com'
const laraTokens = new Map() // hash of the credentials -> { token, until }
async function laraToken (id, secret, refresh) {
  const key = sha256(`${id}\n${secret}`)
  const saved = laraTokens.get(key)
  if (!refresh && saved && saved.until > Date.now()) return saved.token
  const body = JSON.stringify({ id })
  const date = new Date().toUTCString()
  const type = 'application/json'
  const digest = md5(body, 'base64')
  const res = await axios.post(`${LARA}/v2/auth`, body, {
    headers: { 'Content-Type': type, 'X-Lara-Date': date, 'Content-MD5': digest, Authorization: `Lara:${hmac(secret, `POST\n/v2/auth\n${digest}\n${type}\n${date}`, 'base64')}` },
    timeout: 20000
  })
  const token = res.data?.token
  if (!token) throw new Error('Lara did not accept these credentials')
  let until = Date.now() + 5 * 60 * 1000
  try { const exp = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString()).exp; if (exp) until = exp * 1000 - 30000 } catch (_) {}
  laraTokens.set(key, { token, until })
  return token
}
// The reply is one JSON object per line; the last one holding a translation is the final text.
function parseLara (raw) {
  let found = null
  for (const line of String(raw || '').split(/\r?\n/)) {
    if (!line.trim()) continue
    let j
    try { j = JSON.parse(line) } catch (_) { continue }
    const d = j.data || j.content || j
    const error = j.error || d.error
    if (error) throw new Error(`Lara: ${error.message || error}`)
    if (typeof d.translation === 'string') found = d
  }
  if (!found) throw new Error('Lara returned no translation')
  return found
}
async function translateLara ({ apiKey, apiSecret, source, target, text }) {
  const { id, secret } = credentials('Lara Translate', { apiKey, apiSecret })
  const body = { q: text, target: toLocale(target) }
  if (!isAuto(source)) body.source = toLocale(source)
  const send = async refresh => axios.post(`${LARA}/v2/translate`, body, {
    headers: { Authorization: `Bearer ${await laraToken(id, secret, refresh)}`, 'X-Lara-Date': new Date().toUTCString(), 'Content-Type': 'application/json' },
    responseType: 'text', transformResponse: d => d, timeout: 20000
  })
  let res
  try { res = await send(false) } catch (err) {
    if (err.response?.status !== 401) throw err
    res = await send(true) // the saved token expired early
  }
  const r = parseLara(res.data)
  return { translatedText: r.translation, detectedSourceLang: r.source_language || (isAuto(source) ? '' : source) }
}

module.exports = { translateAmazon, translatePapago, translateBaidu, translateLara, signAws, parseLara, _resetLara: () => laraTokens.clear() }
