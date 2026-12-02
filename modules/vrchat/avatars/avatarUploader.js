'use strict'

// modules/vrchat/avatars/avatarUploader.js
// Optional (OFF by default) avatar-ID contributor for public avatar search databases — the
// same providers and request formats as VRC-LOG (https://github.com/ShayBox/VRC-LOG, MIT).
// Avatar ids come from VRChat's log and its analytics queue (amplitude.cache); only the
// avatar id and the chosen attribution id are sent. Each provider supports blacklisting for
// creators who don't want their avatars searchable. MAIN process.
//
// Attribution ("who gets credit for the upload", sent as a Discord user id):
//   bot     - the KitsuNexus bot's id: anonymous for the user (default)
//   rpc     - the Discord account signed in to the desktop client (via Discord RPC)
//   manual  - a Discord user id typed in by the user
// Providers without an attribution field (PAW, avtr.zip, CuteDB) get the avatar id only.

const fs = require('fs')

const KITSUNEXUS_BOT_ID = '1536095795667795998'
const AVATAR_RE = /avtr_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi
const SNOWFLAKE = /^\d{17,20}$/
const BATCH_SIZE = 100
const BATCH_INTERVAL_MS = 2 * 60 * 1000
const BATCH_RETRY_LIMIT = 5
const SINGLE_GAP_MS = 300
const SENT_CAP = 100000
const QUEUE_CAP = 5000

// type 'single': one request per id. classify(status, text) -> 'new' | 'known' | 'down' | 'error'
// type 'batch': buffered; body(ids, attribution) -> JSON body.
const PROVIDERS = {
  nsvr: {
    name: 'NSVR - NekoSune Community', type: 'single', defaultOn: true,
    request: (id, attribution) => ({ method: 'POST', url: 'https://api-avatar.nekosunevr.co.uk/v1/vrchat/avatars/store/putavatarExternal', json: { id, userid: attribution } }),
    classify: s => (s === 404 ? 'new' : s === 200 ? 'known' : s === 503 ? 'down' : 'error'),
    rateLimitMs: 60000
  },
  avtrdb: {
    name: 'avtrDB - Avatar Search', type: 'batch', defaultOn: true,
    url: 'https://api.avtrdb.com/v3/avatar/ingest',
    body: (ids, attribution) => ({ avatar_ids: ids, attribution })
  },
  vrcdb: {
    name: 'VRCDB - Avatar Search', type: 'single', defaultOn: true,
    request: (id, attribution) => ({ method: 'PUT', url: 'https://search.bs002.de/api/Avatar/putavatar', json: { id, userid: attribution } }),
    // 500 = accepted into VRCDB's processing queue (can take up to a day).
    classify: s => (s === 404 || s === 500 ? 'new' : s === 200 ? 'known' : 'error'),
    rateLimitMs: 60000
  },
  vrcwb: {
    name: 'VRCWB - World Balancer', type: 'single', defaultOn: true,
    request: (id, attribution) => ({ method: 'POST', url: 'https://avatar.worldbalancer.com/v1/vrchat/avatars/store/putavatarExternal', json: { id, userid: attribution } }),
    classify: s => (s === 404 ? 'new' : s === 200 ? 'known' : 'error'),
    rateLimitMs: 60000
  },
  paw: {
    name: "PAW - Puppy's Avatar World", type: 'single', defaultOn: true,
    request: id => ({ method: 'POST', url: `https://paw-api.amelia.fun/update?avatarId=${encodeURIComponent(id)}` }),
    classify: (s, text) => {
      if (s !== 200) return 'error'
      try { const a = JSON.parse(text).avatar; return a == null || (Array.isArray(a) && !a.length) ? 'new' : 'known' } catch (_) { return 'known' }
    },
    rateLimitMs: 10000
  },
  avtrzip: {
    name: 'avtr.zip - Advanced Avatar Search', type: 'single', defaultOn: true,
    // VRC-LOG posts over plain http; try https first and fall back only if it can't connect.
    request: id => ({ method: 'POST', url: 'https://api.avtr.zip/v1/avatars/push', fallbackUrl: 'http://api.avtr.zip/v1/avatars/push', json: { avatarId: id } }),
    classify: (s, text) => {
      if (s !== 200) return 'error'
      try { const d = JSON.parse(text); return d.error ? 'error' : d.isNew ? 'new' : 'known' } catch (_) { return 'error' }
    },
    rateLimitMs: 10000
  },
  kitsunedb: {
    name: 'KitsuneDB - Avatar Database', type: 'batch', defaultOn: true,
    url: 'https://avtr.fumikoecho.net/api/integrations/vrc-log/ingest',
    body: (ids, attribution) => ({ avatar_ids: ids, attribution })
  },
  cutedb: {
    name: 'CuteDB - Cutest Avatar Search', type: 'batch', defaultOn: true,
    url: 'https://avtr.icu/upload-bulk',
    body: ids => ids.map(id => ({ id }))
  }
}

function extractAvatarIds (text) {
  return [...new Set((String(text || '').match(AVATAR_RE) || []).map(id => id.toLowerCase()))]
}

function createAvatarUploader ({
  getOptions, // () => { enabled, attribution: 'bot'|'rpc'|'manual', discordId, providers: { key: bool } }
  getRpcUserId = () => '',
  userAgent = require('../../diagnostics/userAgent').USER_AGENT,
  cachePath = '',
  fetchImpl = (...a) => fetch(...a),
  now = () => Date.now(),
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
} = {}) {
  const sent = new Set() // ids already handed to every enabled provider
  const queue = [] // ids waiting to be processed
  const queued = new Set()
  const batches = Object.fromEntries(Object.keys(PROVIDERS).filter(k => PROVIDERS[k].type === 'batch').map(k => [k, { ids: [], lastFlush: now(), tries: 0 }]))
  const stats = Object.fromEntries(Object.keys(PROVIDERS).map(k => [k, { sent: 0, new: 0, errors: 0, lastError: '', pausedUntil: 0 }]))
  let working = false
  let saveTimer = null
  let seenTotal = 0

  function opts () {
    const o = (typeof getOptions === 'function' && getOptions()) || {}
    const providers = {}
    for (const [k, p] of Object.entries(PROVIDERS)) providers[k] = o.providers && typeof o.providers[k] === 'boolean' ? o.providers[k] : p.defaultOn
    return { enabled: o.enabled === true, attribution: ['bot', 'rpc', 'manual'].includes(o.attribution) ? o.attribution : 'bot', discordId: String(o.discordId || '').trim(), providers }
  }

  // The Discord id actually sent, and where it came from (for the status line).
  function attribution () {
    const o = opts()
    if (o.attribution === 'manual' && SNOWFLAKE.test(o.discordId)) return { id: o.discordId, source: 'manual' }
    if (o.attribution === 'rpc') {
      const id = String(getRpcUserId() || '')
      if (SNOWFLAKE.test(id)) return { id, source: 'rpc' }
      return { id: KITSUNEXUS_BOT_ID, source: 'bot', note: 'Discord RPC not connected — using the anonymous KitsuNexus id' }
    }
    if (o.attribution === 'manual') return { id: KITSUNEXUS_BOT_ID, source: 'bot', note: 'No valid Discord id entered — using the anonymous KitsuNexus id' }
    return { id: KITSUNEXUS_BOT_ID, source: 'bot' }
  }

  function loadCache () {
    if (!cachePath) return
    try { for (const id of JSON.parse(fs.readFileSync(cachePath, 'utf8'))) if (typeof id === 'string') sent.add(id) } catch (_) {}
  }
  function saveCache () {
    if (!cachePath) return
    clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      try {
        const ids = [...sent].slice(-SENT_CAP)
        fs.writeFileSync(cachePath, JSON.stringify(ids))
      } catch (err) { console.warn('[avatar upload] cache save:', err.message) }
    }, 5000)
    saveTimer.unref?.()
  }

  async function http (req) {
    const init = {
      method: req.method,
      headers: { 'User-Agent': userAgent, ...(req.json ? { 'Content-Type': 'application/json' } : {}) },
      body: req.json ? JSON.stringify(req.json) : undefined,
      signal: AbortSignal.timeout(8000)
    }
    try {
      const res = await fetchImpl(req.url, init)
      return { status: res.status, text: await res.text().catch(() => '') }
    } catch (err) {
      if (!req.fallbackUrl) throw err
      const res = await fetchImpl(req.fallbackUrl, { ...init, signal: AbortSignal.timeout(8000) })
      return { status: res.status, text: await res.text().catch(() => '') }
    }
  }

  function fail (key, message) {
    const st = stats[key]
    st.errors++
    st.lastError = String(message).slice(0, 200)
  }

  async function sendSingle (key, id, attr, retried = false) {
    const p = PROVIDERS[key]
    const st = stats[key]
    if (now() < st.pausedUntil) await sleep(st.pausedUntil - now())
    try {
      const { status, text } = await http(p.request(id, attr))
      if (status === 429) {
        st.pausedUntil = now() + p.rateLimitMs
        fail(key, 'Rate limited — pausing')
        if (!retried) return sendSingle(key, id, attr, true)
        return
      }
      const verdict = p.classify(status, text)
      if (verdict === 'error') return fail(key, `${status} ${text.slice(0, 120)}`)
      if (verdict === 'down') return fail(key, 'Provider unavailable (503)')
      st.sent++
      if (verdict === 'new') st.new++
      st.lastError = ''
    } catch (err) { fail(key, err.message) }
  }

  async function flushBatch (key, { force = false } = {}) {
    const b = batches[key]
    if (!b.ids.length) return
    if (!force && b.ids.length < BATCH_SIZE && now() - b.lastFlush < BATCH_INTERVAL_MS) return
    const p = PROVIDERS[key]
    const ids = b.ids.slice(0, BATCH_SIZE)
    try {
      const res = await fetchImpl(p.url, {
        method: 'POST',
        headers: { 'User-Agent': userAgent, 'Content-Type': 'application/json' },
        body: JSON.stringify(p.body(ids, attribution().id)),
        signal: AbortSignal.timeout(10000)
      })
      const text = await res.text().catch(() => '')
      if (!res.ok) throw new Error(res.status === 429 ? 'Rate limited' : `${res.status} ${text.slice(0, 120)}`)
      let enqueued = ids.length
      try { const d = JSON.parse(text); if (Number.isFinite(d.avatars_enqueued)) enqueued = d.avatars_enqueued } catch (_) {}
      stats[key].sent += ids.length
      stats[key].new += enqueued
      stats[key].lastError = ''
      b.ids.splice(0, ids.length)
      b.tries = 0
      b.lastFlush = now()
    } catch (err) {
      fail(key, err.message)
      b.lastFlush = now() // try again next interval, not on every tick
      if (++b.tries >= BATCH_RETRY_LIMIT) { b.ids.splice(0, ids.length); b.tries = 0 } // give up on this batch
    }
  }

  async function work () {
    if (working) return
    working = true
    try {
      while (queue.length) {
        const o = opts()
        if (!o.enabled) break
        const id = queue.shift() // stays in `queued` until recorded as sent, so a repeat sighting mid-upload is ignored
        const attr = attribution().id
        for (const [key, p] of Object.entries(PROVIDERS)) {
          if (!o.providers[key]) continue
          if (p.type === 'batch') { batches[key].ids.push(id); continue }
          await sendSingle(key, id, attr)
          await sleep(SINGLE_GAP_MS)
        }
        sent.add(id)
        queued.delete(id)
        saveCache()
        for (const key of Object.keys(batches)) if (o.providers[key]) await flushBatch(key)
      }
    } finally { working = false }
  }

  // Feed avatar ids (or any text containing them). Returns how many were newly queued.
  function add (textOrIds) {
    const o = opts()
    if (!o.enabled) return 0
    const ids = Array.isArray(textOrIds) ? textOrIds.flatMap(extractAvatarIds) : extractAvatarIds(textOrIds)
    let added = 0
    for (const id of ids) {
      seenTotal++
      if (sent.has(id) || queued.has(id) || queue.length >= QUEUE_CAP) continue
      queue.push(id); queued.add(id); added++
    }
    if (added) work().catch(err => console.warn('[avatar upload]', err.message))
    return added
  }

  // Called periodically: flushes batch providers whose 2-minute window has passed.
  async function tick () {
    const o = opts()
    if (!o.enabled) return
    for (const key of Object.keys(batches)) if (o.providers[key]) await flushBatch(key)
  }
  async function flushAll () {
    for (const key of Object.keys(batches)) await flushBatch(key, { force: true })
  }

  function status () {
    const o = opts()
    const a = attribution()
    return {
      enabled: o.enabled,
      attribution: { mode: o.attribution, id: a.id, source: a.source, note: a.note || '' },
      queued: queue.length,
      uniqueSent: sent.size,
      seenTotal,
      providers: Object.entries(PROVIDERS).map(([key, p]) => ({
        key, name: p.name, enabled: o.providers[key], pending: batches[key] ? batches[key].ids.length : 0, ...stats[key]
      }))
    }
  }

  loadCache()
  return { add, tick, flushAll, status, _queue: queue }
}

module.exports = { createAvatarUploader, extractAvatarIds, PROVIDERS, KITSUNEXUS_BOT_ID }
