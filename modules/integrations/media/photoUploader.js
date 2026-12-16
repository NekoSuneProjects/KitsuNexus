'use strict'

// modules/integrations/media/photoUploader.js
// Auto-uploads new VRChat photos, with their world + player info, to one or more Discord
// destinations. Port of NekoSune's "VRCX Image Discord Uploader"
// (github.com/NekoSuneProjects/VRCHAT_AUTO_UPLOAD_DISCORD), replacing the old single-webhook
// Photo Relay. MAIN process.
//
// Destination kinds:
//   community - NekoSune Community Discord via Nekumi. Personal key from `/vrchatupload key` (nkvrm_…)
//   server    - your own Discord server via Nekumi (dashboard → Integrations → VRChat, nkvrc_…)
//   custom    - any compatible upload URL (old bot / self-hosted; {serverId}/{channelId} placeholders)
//   webhook   - a plain Discord webhook URL (what the old Photo Relay did)
// All Nekumi destinations share one upload URL; the key decides the server and channel.
//
// Behaviour carried over from the C# app:
//  - VRChat writes VRChat_…png, then VRCX rewrites it with metadata and renames it to
//    …_wrld_….png. Every event for one photo is grouped by its base name and handled once the
//    file has been quiet for `settleMs` (30 s cap); the final file name is looked up fresh and
//    read only once its size stops changing. Uploads run one at a time.
//  - Nekumi: multipart vrcjson + isEmbed=false + file, Bearer key; 409 {duplicate:true} means
//    "already in that channel" (counts as done). 3 attempts with backoff; 4xx (except 429) are
//    not retried. /info gives server › #channel, public/private and rules; a destination with
//    rules the user hasn't accepted (or that changed) is skipped until they accept them.
//  - Upload history (history file) stops a photo from being posted twice, even after a restart.
// Keys and webhook URLs are stored encrypted (Electron safeStorage) and never sent to windows.

const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const NEKUMI_UPLOAD_URL = 'https://nekumi.nekosunevr.co.uk/integration/vrchat/v1/upload'
const NEKUMI_DASHBOARD_URL = 'https://nekumi.nekosunevr.co.uk/dashboard'
const KINDS = ['community', 'server', 'custom', 'webhook']
const KIND_LABEL = { community: 'NekoSune Community', server: 'My server (Nekumi)', custom: 'Custom URL', webhook: 'Discord webhook' }
const HISTORY_LIMIT = 500
const INFO_REFRESH_MS = 6 * 60 * 60 * 1000
const MAX_PLAYER_FIELD = 1024

// ---- pure helpers (exported for tests) -------------------------------------------------

function baseNameOf (file) {
  const name = path.basename(String(file), path.extname(String(file)))
  const i = name.toLowerCase().indexOf('_wrld_')
  return i >= 0 ? name.slice(0, i) : name
}

// VRChat_2026-12-01_21-37-05.123_1920x1080.png -> local time of the photo
function takenAtFromName (file) {
  const m = /VRChat_(\d{4})-(\d{2})-(\d{2})_(\d{2})-(\d{2})-(\d{2})(?:\.(\d{1,3}))?/i.exec(path.basename(String(file)))
  if (!m) return 0
  const t = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6], m[7] ? +m[7].padEnd(3, '0') : 0).getTime()
  return Number.isFinite(t) ? t : 0
}

const escapeLink = s => String(s || '').replace(/\[/g, '(').replace(/\]/g, ')')

// The `vrcjson` field Nekumi (and the original bot) expect.
function buildPayload (meta, { includePlayers = true, takenAt = 0, now = Date.now() } = {}) {
  const world = (meta && meta.world) || {}
  const worldName = world.name || 'Unknown World'
  const worldText = world.id ? `[${escapeLink(worldName)}](<https://vrchat.com/home/world/${world.id}>)` : escapeLink(worldName)
  const players = includePlayers
    ? ((meta && meta.players) || []).map(p => (p.id ? `[${escapeLink(p.displayName)}](<https://vrchat.com/home/user/${p.id}>)` : escapeLink(p.displayName)))
    : []
  // Older photos (late/manual uploads) show when they were really taken.
  const message = takenAt && now - takenAt > 15 * 60 * 1000
    ? `📸 Taken ${new Date(takenAt).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`
    : ''
  return { world: worldText, worldId: world.id || '', instanceId: world.instanceId || '', players, message }
}

// The old Photo Relay's webhook embed (kept for the `webhook` kind).
function buildWebhookEmbed (meta, fileName, { includePlayers = true, takenAt = 0 } = {}) {
  const world = (meta && meta.world) || {}
  const worldLink = world.id ? `[${world.name || 'Unknown World'}](https://vrchat.com/home/world/${world.id})` : (world.name || 'Unknown World')
  const links = includePlayers ? ((meta && meta.players) || []).map(p => (p.id ? `[${p.displayName}](https://vrchat.com/home/user/${p.id})` : p.displayName)) : []
  const chunks = []
  let current = ''
  for (const l of links) {
    const next = current ? `${current} | ${l}` : l
    if (next.length > MAX_PLAYER_FIELD) { chunks.push(current); current = l } else current = next
  }
  if (current) chunks.push(current)
  return {
    title: 'VRChat Photo Log Entry',
    description: `**World:** ${worldLink}`,
    color: 0x5865f2,
    timestamp: new Date(takenAt || Date.now()).toISOString(),
    fields: includePlayers
      ? (chunks.length ? chunks.map((c, i) => ({ name: i === 0 ? 'Players' : `Players (${i + 1})`, value: c, inline: false })) : [{ name: 'Players', value: '_None detected_', inline: false }])
      : [],
    image: { url: `attachment://${fileName}` }
  }
}

function describeKey (key) {
  const k = String(key || '').trim()
  if (k.startsWith('nkvrm_')) return 'Community member key'
  if (k.startsWith('nkvrc_')) return 'Server integration key'
  return k ? 'Custom key' : 'No key'
}
function keyHint (key) {
  const k = String(key || '').trim()
  if (!k) return 'No key set'
  if (/^https:\/\/(?:\w+\.)?discord(?:app)?\.com\/api\/webhooks\//i.test(k)) return 'discord.com/api/webhooks/…' + k.slice(-4)
  return k.length <= 14 ? '•'.repeat(k.length) : `${k.slice(0, 10)}…${k.slice(-4)}`
}
function rulesHash (rules) {
  return Array.isArray(rules) && rules.length ? crypto.createHash('sha256').update(rules.join('\n')).digest('hex') : ''
}
function nekumiEndpoint (url, name) {
  let u
  try { u = new URL(url) } catch (_) { return null }
  const i = u.pathname.toLowerCase().indexOf('/integration/vrchat/')
  if (i < 0) return null
  u.pathname = u.pathname.slice(0, i) + (name === 'health' ? '/integration/vrchat/health' : `/integration/vrchat/v1/${name}`)
  u.search = ''
  return u.toString()
}
// Destinations from the standalone uploader (VRCHAT_AUTO_UPLOAD_DISCORD): its settings.json or a
// backup it exported. Only the URL and ids are taken. Its key is encrypted for that app (and is
// plain text in a backup), so it is never read here: the user pastes it again.
function parseStandaloneSettings (text) {
  let j
  try { j = JSON.parse(String(text).replace(/^\uFEFF/, '')) } catch (_) { throw new Error('That file is not a settings.json from the uploader') }
  if (!j || typeof j !== 'object' || Array.isArray(j) || typeof j.WebhookUrl !== 'string') throw new Error('That file is not a settings.json from the uploader')
  const url = j.WebhookUrl.trim()
  if (!url) throw new Error('The uploader has no upload URL set, so there is nothing to import')
  let u
  try { u = new URL(url) } catch (_) { throw new Error('The uploader’s upload URL is not valid') }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) throw new Error('The uploader’s upload URL is not valid')
  // A Discord webhook URL is itself the secret, and the uploader could not post to one anyway.
  if (/(^|\.)discord(app)?\.com$/i.test(u.hostname)) throw new Error('The uploader is set to a Discord webhook. Add it here as a “Discord webhook” destination instead')
  const id = v => (/^\d{5,25}$/.test(String(v || '').trim()) ? String(v).trim() : '')
  if (u.origin === new URL(NEKUMI_UPLOAD_URL).origin && u.pathname === new URL(NEKUMI_UPLOAD_URL).pathname) {
    return { kind: 'server', name: 'Imported (Nekumi)', url: '', serverId: '', channelId: '' }
  }
  return { kind: 'custom', name: `Imported (${u.hostname})`.slice(0, 60), url, serverId: id(j.ServerId), channelId: id(j.ChannelId) }
}
function errorText (body) {
  try { const j = JSON.parse(body); if (j && typeof j.error === 'string') return j.error.slice(0, 200) } catch (_) {}
  return String(body || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 200)
}
function isDuplicate (body) { try { return JSON.parse(body).duplicate === true } catch (_) { return false } }

// ---- uploader ---------------------------------------------------------------------------

function createPhotoUploader ({
  getConfig, // () => stored config (settings 'photoUpload')
  saveConfig, // cfg => void
  protect = s => `plain:${s}`, // encrypt a secret for storage
  unprotect = s => (String(s || '').startsWith('plain:') ? String(s).slice(6) : ''),
  getPhotosDir, // () => VRChat photos folder
  readMetadata = async () => null, // async file -> { world, players, ... } | null (may embed first)
  historyPath = '',
  onEvent = () => {},
  fetchImpl = (...a) => fetch(...a),
  watchImpl = (dir, opts, cb) => fs.watch(dir, opts, cb),
  now = () => Date.now(),
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
} = {}) {
  let watcher = null
  let pumpTimer = null
  let infoTimer = null
  let processing = false
  let activity = 'Off'
  const pending = new Map() // baseName -> { dir, firstSeen, lastEvent }
  const inFlight = new Set()
  const hashes = new Map() // file|size|mtime -> sha256
  let preexisting = new Set()
  let history = null

  // ---- config ----
  function cfg () {
    const c = (typeof getConfig === 'function' && getConfig()) || {}
    return {
      enabled: c.enabled === true,
      includeMetadata: c.includeMetadata !== false,
      includePlayers: c.includePlayers !== false,
      settleMs: Number.isFinite(c.settleMs) ? Math.min(10000, Math.max(500, c.settleMs)) : 2500,
      destinations: Array.isArray(c.destinations) ? c.destinations.filter(d => d && KINDS.includes(d.kind)) : []
    }
  }
  function save (c) { if (typeof saveConfig === 'function') saveConfig(c) }
  function keyOf (d) { try { return unprotect(d.keyProtected || '') || '' } catch (_) { return '' } }
  function urlOf (d) {
    if (d.kind === 'webhook') return keyOf(d) // the webhook URL is the secret
    if (d.kind === 'custom') return String(d.url || '').trim().replace(/\{serverId\}/gi, String(d.serverId || '').trim()).replace(/\{channelId\}/gi, String(d.channelId || '').trim())
    return NEKUMI_UPLOAD_URL
  }
  const needsRules = d => Array.isArray(d.rules) && d.rules.length > 0 && d.acceptedRulesHash !== rulesHash(d.rules)
  const ready = d => d.enabled !== false && !!keyOf(d) && !!urlOf(d) && !needsRules(d)

  // What windows may see: never the key or a webhook URL.
  function publicDestination (d) {
    const key = keyOf(d)
    const where = d.serverName ? d.serverName + (d.channelName ? ` › #${d.channelName}` : '') : ''
    return {
      id: d.id, name: d.name, kind: d.kind, kindLabel: KIND_LABEL[d.kind], enabled: d.enabled !== false,
      url: d.kind === 'custom' ? d.url : '', serverId: d.serverId || '', channelId: d.channelId || '',
      keyHint: keyHint(key), keyType: d.kind === 'webhook' ? 'Webhook URL' : describeKey(key), hasKey: !!key,
      where, visibility: d.visibility || '', rules: d.rules || [], needsRules: needsRules(d), ready: ready(d),
      lastInfoAt: d.lastInfoAt || 0, infoError: d.infoError || ''
    }
  }

  // ---- history ----
  function loadHistory () {
    if (history) return history
    history = []
    if (!historyPath) return history
    try {
      const raw = JSON.parse(fs.readFileSync(historyPath, 'utf8'))
      if (Array.isArray(raw)) history = raw.slice(0, HISTORY_LIMIT)
    } catch (err) {
      if (err.code !== 'ENOENT') {
        try { fs.renameSync(historyPath, `${historyPath}.corrupt-${now()}`) } catch (_) {}
        console.warn('[photo upload] history unreadable, starting a new one:', err.message)
      }
    }
    return history
  }
  function saveHistory () {
    if (!historyPath) return
    try {
      fs.mkdirSync(path.dirname(historyPath), { recursive: true })
      const tmp = `${historyPath}.tmp-${process.pid}`
      fs.writeFileSync(tmp, JSON.stringify(history.slice(0, HISTORY_LIMIT), null, 1))
      try { fs.renameSync(tmp, historyPath) } catch (_) { fs.writeFileSync(historyPath, JSON.stringify(history.slice(0, HISTORY_LIMIT), null, 1)); try { fs.unlinkSync(tmp) } catch (_) {} }
    } catch (err) { console.warn('[photo upload] history save:', err.message) }
  }
  const findHistory = base => loadHistory().find(h => h.baseName.toLowerCase() === base.toLowerCase())
  function recordHistory (entry) {
    const h = loadHistory()
    const i = h.findIndex(x => x.baseName.toLowerCase() === entry.baseName.toLowerCase())
    if (i >= 0) {
      // keep earlier successes for destinations not part of this attempt
      const kept = h[i].results.filter(r => r.success && !entry.results.some(n => n.destinationId === r.destinationId))
      entry.results = [...kept, ...entry.results]
      entry.success = entry.results.every(r => r.success)
      h.splice(i, 1)
    }
    h.unshift(entry)
    history = h.slice(0, HISTORY_LIMIT)
    saveHistory()
  }

  function setActivity (text) { activity = text; onEvent({ type: 'activity', activity }) }

  // ---- HTTP ----
  async function postNekumi (d, bytes, fileName, payload) {
    const fd = new FormData()
    fd.append('vrcjson', JSON.stringify(payload))
    fd.append('isEmbed', 'false')
    fd.append('file', new Blob([bytes], { type: 'application/octet-stream' }), fileName)
    const res = await fetchImpl(urlOf(d), { method: 'POST', headers: { Authorization: `Bearer ${keyOf(d).trim()}` }, body: fd, signal: AbortSignal.timeout(90000) })
    return { status: res.status, ok: res.ok, body: await res.text().catch(() => '') }
  }
  async function postWebhook (d, bytes, fileName, meta, opts) {
    const fd = new FormData()
    if (meta) {
      fd.append('payload_json', JSON.stringify({ embeds: [buildWebhookEmbed(meta, fileName, opts)] }))
      fd.append('files[0]', new Blob([bytes]), fileName)
    } else {
      fd.append('file', new Blob([bytes]), fileName)
    }
    const res = await fetchImpl(urlOf(d), { method: 'POST', body: fd, signal: AbortSignal.timeout(90000) })
    return { status: res.status, ok: res.ok, body: await res.text().catch(() => '') }
  }

  async function uploadTo (d, bytes, fileName, payload, meta, opts) {
    let last = 'Upload failed'
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const r = d.kind === 'webhook' ? await postWebhook(d, bytes, fileName, meta, opts) : await postNekumi(d, bytes, fileName, payload)
        if (r.ok) return { success: true, message: 'Uploaded' }
        if (r.status === 409 && isDuplicate(r.body)) return { success: true, duplicate: true, message: 'Already posted there' }
        last = `${r.status}${errorText(r.body) ? ' – ' + errorText(r.body) : ''}`
        if (r.status >= 400 && r.status < 500 && r.status !== 429) return { success: false, message: last }
      } catch (err) {
        last = 'Network error: ' + err.message
      }
      if (attempt < 3) await sleep(2000 * attempt)
    }
    return { success: false, message: last }
  }

  // ---- files ----
  function resolveFinalFile (dir, base) {
    let names
    try { names = fs.readdirSync(dir) } catch (_) { return null }
    const lower = base.toLowerCase()
    const candidates = names.filter(n => {
      if (!/\.png$/i.test(n)) return false
      const stem = n.slice(0, -4).toLowerCase()
      return stem === lower || stem.startsWith(lower + '_wrld_')
    })
    const best = candidates.find(n => /_wrld_/i.test(n)) || candidates[0]
    return best ? path.join(dir, best) : null
  }
  async function waitUntilStable (file, dir, base) {
    let lastLen = -1
    for (let i = 0; i < 40; i++) {
      if (!fs.existsSync(file)) {
        file = resolveFinalFile(dir, base)
        if (!file) throw new Error('Screenshot was moved or deleted.')
      }
      try {
        const len = fs.statSync(file).size
        if (len > 0 && len === lastLen) return file
        lastLen = len
      } catch (_) { /* still being written */ }
      await sleep(400)
    }
    throw new Error('Screenshot stayed locked for too long.')
  }

  // ---- one photo ----
  async function processPhoto (base, dir, { explicitPath = null, onlyIds = null } = {}) {
    if (inFlight.has(base)) return null
    inFlight.add(base)
    const c = cfg()
    try {
      if (!explicitPath && findHistory(base)) return null
      let file = explicitPath || resolveFinalFile(dir, base)
      if (!file) return null
      file = await waitUntilStable(file, dir, base)
      let meta = c.includeMetadata ? await readMetadata(file).catch(() => null) : null
      // VRCX may still be about to add world info + rename: give it a moment.
      if (!explicitPath && c.includeMetadata && !(meta && meta.world && meta.world.id) && !/_wrld_/i.test(file)) {
        for (let i = 0; i < 6; i++) {
          await sleep(500)
          const renamed = resolveFinalFile(dir, base)
          if (renamed && /_wrld_/i.test(renamed)) {
            file = await waitUntilStable(renamed, dir, base)
            meta = await readMetadata(file).catch(() => null)
            break
          }
        }
      }
      const bytes = fs.readFileSync(file)
      const fileName = path.basename(file)
      const takenAt = takenAtFromName(file) || (meta && meta.takenAt) || 0
      const already = new Set(((findHistory(base) || {}).results || []).filter(r => r.success).map(r => r.destinationId))
      const wanted = onlyIds
        ? c.destinations.filter(d => onlyIds.includes(d.id) && keyOf(d) && urlOf(d) && !needsRules(d))
        : c.destinations.filter(ready)
      const targets = wanted.filter(d => !already.has(d.id))
      if (!targets.length) {
        if (!wanted.length) setActivity(c.destinations.length ? 'No ready destination (check keys / rules)' : 'Add an upload destination')
        return findHistory(base) || null
      }
      setActivity('Uploading ' + fileName)
      const opts = { includePlayers: c.includePlayers, takenAt }
      const payload = buildPayload(meta || {}, { includePlayers: c.includePlayers, takenAt, now: now() })
      const results = []
      for (const d of targets) {
        const r = await uploadTo(d, bytes, fileName, payload, meta, opts)
        results.push({ destinationId: d.id, name: d.name, success: r.success, duplicate: !!r.duplicate, error: r.success ? '' : r.message })
      }
      const entry = {
        baseName: base, file, time: now(), takenAt,
        worldName: (meta && meta.world && meta.world.name) || '', worldId: (meta && meta.world && meta.world.id) || '',
        playerCount: (meta && meta.players && meta.players.length) || 0,
        results, success: results.every(r => r.success),
        error: results.filter(r => !r.success).map(r => `${r.name}: ${r.error}`).join('; ')
      }
      recordHistory(entry)
      const out = findHistory(base)
      onEvent({ type: 'uploaded', entry: out })
      setActivity(out.success ? 'Watching for new photos' : 'Last upload failed')
      return out
    } catch (err) {
      console.warn('[photo upload]', base, err.message)
      onEvent({ type: 'error', error: `${base}: ${err.message}` })
      setActivity('Error: ' + err.message)
      return null
    } finally { inFlight.delete(base) }
  }

  // ---- watching ----
  function onFileEvent (dir, rel) {
    if (!rel || !/\.png$/i.test(rel)) return
    const full = path.join(dir, String(rel))
    const base = baseNameOf(full)
    if (!/^VRChat_/i.test(base) || preexisting.has(base.toLowerCase()) || inFlight.has(base) || findHistory(base)) return
    const t = now()
    const p = pending.get(base)
    if (p) p.lastEvent = t
    else {
      pending.set(base, { dir: path.dirname(full), firstSeen: t, lastEvent: t })
      setActivity('New photo - waiting for VRCX / metadata…')
    }
  }
  async function pump () {
    if (processing) return
    processing = true
    try {
      const c = cfg()
      const t = now()
      const due = [...pending].filter(([, p]) => t - p.lastEvent >= c.settleMs || t - p.firstSeen >= 30000).sort((a, b) => a[1].firstSeen - b[1].firstSeen)
      for (const [base, p] of due) {
        pending.delete(base)
        await processPhoto(base, p.dir)
      }
    } finally { processing = false }
  }

  function start () {
    stop()
    const c = cfg()
    if (!c.enabled) { setActivity('Off'); return false }
    const dir = typeof getPhotosDir === 'function' ? getPhotosDir() : ''
    if (!dir || !fs.existsSync(dir)) { setActivity('VRChat photos folder not found'); return false }
    // Photos already on disk are never auto-uploaded (Windows can fire events for old files).
    preexisting = new Set()
    const scan = d => {
      let entries = []
      try { entries = fs.readdirSync(d, { withFileTypes: true }) } catch (_) { return }
      for (const e of entries) {
        if (e.isDirectory()) scan(path.join(d, e.name))
        else if (/\.png$/i.test(e.name)) preexisting.add(baseNameOf(e.name).toLowerCase())
      }
    }
    scan(dir)
    try {
      watcher = watchImpl(dir, { recursive: true }, (evt, rel) => onFileEvent(dir, rel))
      if (watcher && typeof watcher.on === 'function') watcher.on('error', err => { setActivity('Watcher error: ' + err.message); setTimeout(start, 1000) })
    } catch (err) { setActivity('Could not watch photos: ' + err.message); return false }
    pumpTimer = setInterval(() => { pump().catch(() => {}) }, 400)
    pumpTimer.unref?.()
    refreshAllInfo().catch(() => {})
    infoTimer = setInterval(() => { refreshAllInfo().catch(() => {}) }, INFO_REFRESH_MS)
    infoTimer.unref?.()
    setActivity('Watching for new photos')
    return true
  }
  function stop () {
    if (watcher) { try { watcher.close() } catch (_) {} watcher = null }
    clearInterval(pumpTimer); pumpTimer = null
    clearInterval(infoTimer); infoTimer = null
    pending.clear()
  }

  // ---- destinations ----
  function updateDest (id, fn) {
    const c = (typeof getConfig === 'function' && getConfig()) || {}
    const list = Array.isArray(c.destinations) ? c.destinations : []
    const d = list.find(x => x.id === id)
    if (!d) throw new Error('Destination not found')
    fn(d)
    save({ ...c, destinations: list })
    return d
  }

  async function refreshInfo (id) {
    const d = cfg().destinations.find(x => x.id === id)
    if (!d || d.kind === 'webhook') return d ? publicDestination(d) : null
    const url = nekumiEndpoint(urlOf(d), 'info')
    const key = keyOf(d).trim()
    if (!url || !key) return publicDestination(d)
    try {
      const res = await fetchImpl(url, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20000) })
      const body = await res.text().catch(() => '')
      if (res.status === 404) return publicDestination(updateDest(id, x => { x.lastInfoAt = now(); x.infoError = '' })) // server without /info
      if (!res.ok) return publicDestination(updateDest(id, x => { x.infoError = `${res.status} – ${errorText(body)}` }))
      const j = JSON.parse(body)
      const rules = Array.isArray(j.rules) ? j.rules.filter(r => typeof r === 'string' && r.trim()).map(r => r.trim()) : []
      return publicDestination(updateDest(id, x => {
        x.serverName = (j.guild && j.guild.name) || ''
        x.channelName = (j.channel && j.channel.name) || ''
        x.visibility = typeof j.visibility === 'string' ? j.visibility : ''
        x.rules = rules
        x.lastInfoAt = now()
        x.infoError = ''
      }))
    } catch (err) {
      return publicDestination(updateDest(id, x => { x.infoError = 'Could not reach server: ' + err.message }))
    }
  }
  async function refreshAllInfo () {
    for (const d of cfg().destinations) {
      if (d.kind !== 'webhook' && now() - (d.lastInfoAt || 0) > 60000) await refreshInfo(d.id)
    }
  }

  function addDestination ({ kind, name, key, url, serverId, channelId } = {}) {
    if (!KINDS.includes(kind)) throw new Error('Choose a destination type')
    const k = String(key || '').trim()
    if (!k) throw new Error(kind === 'webhook' ? 'Paste the Discord webhook URL' : 'Paste the upload key')
    if (kind === 'webhook' && !/^https:\/\/(?:\w+\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+/i.test(k)) throw new Error('That is not a Discord webhook URL')
    if (kind === 'custom') { try { if (!/^https?:$/.test(new URL(String(url || '')).protocol)) throw new Error() } catch (_) { throw new Error('Enter the upload URL (https://…)') } }
    const c = (typeof getConfig === 'function' && getConfig()) || {}
    const d = {
      id: crypto.randomBytes(6).toString('hex'),
      name: String(name || '').trim().slice(0, 60) || (kind === 'community' ? 'NEKOSUNECOMMUNITY' : KIND_LABEL[kind]),
      kind, enabled: true, keyProtected: protect(k),
      url: kind === 'custom' ? String(url).trim() : '', serverId: String(serverId || '').trim(), channelId: String(channelId || '').trim(),
      rules: [], acceptedRulesHash: '', serverName: '', channelName: '', visibility: '', lastInfoAt: 0, infoError: ''
    }
    save({ ...c, destinations: [...(Array.isArray(c.destinations) ? c.destinations : []), d] })
    refreshInfo(d.id).then(x => onEvent({ type: 'destinations' })).catch(() => {})
    return publicDestination(d)
  }
  // Adds a destination read from the standalone uploader. It has no key until the user pastes one.
  function importDestination (settingsText) {
    const found = parseStandaloneSettings(settingsText)
    const c = (typeof getConfig === 'function' && getConfig()) || {}
    const list = Array.isArray(c.destinations) ? c.destinations : []
    const same = list.find(d => d.kind === found.kind && d.kind === 'custom' && d.url === found.url && (d.serverId || '') === found.serverId && (d.channelId || '') === found.channelId) ||
      list.find(d => found.kind === 'server' && d.kind === 'server' && d.imported && !keyOf(d))
    if (same) return { added: false, destination: publicDestination(same) }
    const d = {
      id: crypto.randomBytes(6).toString('hex'), ...found, imported: true, enabled: true, keyProtected: '',
      rules: [], acceptedRulesHash: '', serverName: '', channelName: '', visibility: '', lastInfoAt: 0, infoError: ''
    }
    save({ ...c, destinations: [...list, d] })
    return { added: true, destination: publicDestination(d) }
  }
  function updateDestination (id, patch = {}) {
    return publicDestination(updateDest(id, d => {
      if (typeof patch.enabled === 'boolean') d.enabled = patch.enabled
      if (typeof patch.name === 'string' && patch.name.trim()) d.name = patch.name.trim().slice(0, 60)
      if (typeof patch.key === 'string' && patch.key.trim()) { d.keyProtected = protect(patch.key.trim()); d.lastInfoAt = 0 }
      if (d.kind === 'custom') {
        if (typeof patch.url === 'string') d.url = patch.url.trim()
        if (typeof patch.serverId === 'string') d.serverId = patch.serverId.trim()
        if (typeof patch.channelId === 'string') d.channelId = patch.channelId.trim()
      }
    }))
  }
  function removeDestination (id) {
    const c = (typeof getConfig === 'function' && getConfig()) || {}
    save({ ...c, destinations: (c.destinations || []).filter(d => d.id !== id) })
    return true
  }
  function acceptRules (id) { return publicDestination(updateDest(id, d => { d.acceptedRulesHash = rulesHash(d.rules) })) }

  // Checks a destination without posting anything.
  async function testDestination (id) {
    const d = cfg().destinations.find(x => x.id === id)
    if (!d) return { ok: false, message: 'Destination not found' }
    if (!keyOf(d)) return { ok: false, message: 'No key set' }
    try {
      if (d.kind === 'webhook') {
        const res = await fetchImpl(urlOf(d), { signal: AbortSignal.timeout(15000) }) // GET returns the webhook's info, posts nothing
        if (!res.ok) return { ok: false, message: `Discord answered ${res.status} - the webhook may have been deleted` }
        const j = await res.json().catch(() => ({}))
        return { ok: true, message: `Webhook OK${j.name ? ` (“${j.name}”)` : ''}` }
      }
      const health = nekumiEndpoint(urlOf(d), 'health')
      if (!health) return { ok: true, message: 'URL looks valid (not a Nekumi server, so it can’t be checked without posting).' }
      const res = await fetchImpl(health, { signal: AbortSignal.timeout(15000) })
      if (!res.ok) return { ok: false, message: `Server answered ${res.status}` }
      const info = await refreshInfo(id)
      if (info && info.infoError) return { ok: false, message: info.infoError }
      return { ok: true, message: info && info.where ? `Nekumi is reachable - posts to ${info.where}` : 'Nekumi is reachable.' }
    } catch (err) { return { ok: false, message: 'Can’t reach server: ' + err.message } }
  }

  // Upload a specific photo by hand (gallery), even if it was uploaded before (but never twice
  // to the same destination).
  async function uploadFile (file, onlyIds = null) {
    const dir = path.dirname(file)
    const base = baseNameOf(file)
    while (processing || inFlight.has(base)) await sleep(200)
    const c = cfg()
    const ids = onlyIds || c.destinations.filter(ready).map(d => d.id)
    if (!ids.length) throw new Error('No ready upload destination - add one and accept its rules first')
    return processPhoto(base, dir, { explicitPath: file, onlyIds: ids })
  }

  async function hashFile (file) {
    const st = await fs.promises.stat(file)
    const key = `${file}|${st.size}|${st.mtimeMs}`
    if (hashes.has(key)) return hashes.get(key)
    const h = crypto.createHash('sha256')
    for await (const chunk of fs.createReadStream(file)) h.update(chunk)
    const hex = h.digest('hex')
    if (hashes.size > 5000) hashes.clear()
    hashes.set(key, hex)
    return hex
  }

  // Which destinations already have these photos: this PC's upload history plus Nekumi's own
  // record (POST /check with SHA-256 hashes; no photo or file name is sent, nothing is posted).
  // Nekumi compares exact bytes, so a photo changed since it was posted only shows from history.
  async function checkPosted (files) {
    const list = [...new Set(files)].slice(0, 500)
    const posted = {}
    const add = (file, name) => { const a = posted[file] || (posted[file] = []); if (!a.includes(name)) a.push(name) }
    for (const f of list) for (const name of uploadedTo(f)) add(f, name)
    const targets = cfg().destinations.filter(d => d.enabled !== false && d.kind !== 'webhook' && keyOf(d) && nekumiEndpoint(urlOf(d), 'check'))
    const errors = []
    if (!targets.length || !list.length) return { posted, checked: 0, errors }
    const byHash = new Map()
    for (const f of list) {
      try { const h = await hashFile(f); byHash.set(h, [...(byHash.get(h) || []), f]) } catch (_) { /* deleted or still being written */ }
    }
    let checked = 0
    for (const d of targets) {
      try {
        const res = await fetchImpl(nekumiEndpoint(urlOf(d), 'check'), {
          method: 'POST', headers: { Authorization: `Bearer ${keyOf(d).trim()}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ hashes: [...byHash.keys()] }), signal: AbortSignal.timeout(20000)
        })
        const body = await res.text().catch(() => '')
        if (res.status === 404) continue // an older server without /check
        if (!res.ok) { errors.push(`${d.name}: ${res.status}${errorText(body) ? ' – ' + errorText(body) : ''}`); continue }
        const found = JSON.parse(body).posted
        for (const h of Array.isArray(found) ? found : []) for (const f of byHash.get(String(h).toLowerCase()) || []) add(f, d.name)
        checked++
      } catch (err) { errors.push(`${d.name}: ${err.message}`) }
    }
    return { posted, checked, errors }
  }

  function state () {
    const c = cfg()
    return {
      enabled: c.enabled, includeMetadata: c.includeMetadata, includePlayers: c.includePlayers,
      watching: !!watcher, activity, queued: pending.size,
      destinations: c.destinations.map(publicDestination),
      history: loadHistory().slice(0, 20).map(h => ({ ...h, file: path.basename(h.file || '') })),
      nekumiDashboard: NEKUMI_DASHBOARD_URL
    }
  }
  function uploadedTo (file) {
    const h = findHistory(baseNameOf(file))
    return h ? h.results.filter(r => r.success).map(r => r.name) : []
  }

  return { start, stop, state, addDestination, updateDestination, removeDestination, importDestination, acceptRules, refreshInfo, testDestination, uploadFile, uploadedTo, checkPosted, _pump: pump, _onFileEvent: onFileEvent }
}

module.exports = {
  createPhotoUploader, parseStandaloneSettings, buildPayload, buildWebhookEmbed, baseNameOf, takenAtFromName, describeKey, keyHint, rulesHash, nekumiEndpoint,
  NEKUMI_UPLOAD_URL, NEKUMI_DASHBOARD_URL, KIND_LABEL
}
