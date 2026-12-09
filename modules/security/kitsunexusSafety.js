'use strict'

// modules/security/kitsunexusSafety.js
// KitsuNexus safety alerts + Just B Club supporter tags. MAIN process.
//
// Talks ONLY to the official KitsuNexus server (OFFICIAL_URL). Its safety lists and Just B
// Club lookups need a paired-device token, so they switch on only when Cloud Sync is paired
// with that exact server; the token is never sent anywhere else. IP-grabber detection works
// without pairing (built-in domain list), and picks up the server's admin-managed list once
// paired.
//
//  - IP grabbers: every VRChat log line with a URL (video players, world String/Image
//    Downloads, anything else) is checked locally — URLs are never uploaded.
//  - Safety lists (child-safety risk / crasher): players in your instance (usr_), the
//    instance's group (grp_), and avatars (avtr_ ids seen in the log, or a listed avatar's
//    exact name when VRChat logs "Switching X to avatar <name>"), plus avatar ids from
//    VRChat's analytics queue (amplitude.cache — see amplitudeWatcher.js), which pairs an
//    avatarId with the targetUserId wearing it.
//  - Just B Club: rank tag (VIP / Executive / Elite / Legend / Mod / Group Supporter) for a
//    profile, by VRChat display name.

const fs = require('fs')
const scan = require('./ipGrabberScan')

const OFFICIAL_URL = 'https://kitsunexus.nekosunevr.co.uk'
const LIST_REFRESH_MS = 10 * 60 * 1000 // full list every time: the server's ?since= can't report removals
const DOMAIN_REFRESH_MS = 30 * 60 * 1000
const RETRY_MS = 2 * 60 * 1000
const JBC_TTL_MS = 10 * 60 * 1000
const REPLAY_WINDOW_MS = 10 * 60 * 1000 // startup replay of the log: only alert on recent lines

const ID_RE = /\b(usr|avtr|grp)_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi

function normaliseBase (u) {
  return String(u || '').trim().toLowerCase().replace(/\/+$/, '').replace(/^https:\/\/www\./, 'https://')
}
function isOfficial (baseUrl) { return normaliseBase(baseUrl) === OFFICIAL_URL }

// Just B Club rank shown as "JBC <rank>". Patreon tier wins; then the club's own lists; then
// owning or staffing a club group ("Group Supporter").
const LIST_RANKS = [['legends', 'Legend'], ['elites', 'Elite'], ['executives', 'Executive'], ['vips', 'VIP']]
function jbcRank (u) {
  if (!u || !u.found) return null
  if (u.patron && u.tier && u.tier !== 'None') return u.tier
  const lists = Array.isArray(u.lists) ? u.lists : []
  for (const [key, label] of LIST_RANKS) if (lists.includes(key)) return label
  if ((u.groupRoles || []).length || (u.ownedGroups || []).length) return 'Group Supporter'
  return null
}

const TYPE_NOUN = { user: 'Player', avatar: 'Avatar', group: 'Group' }

function createKitsuNexusSafety ({
  getPairing, // () => { baseUrl, token }
  getOptions, // () => { enabled, ipGrabber, lists, jbcTags }
  getAccountId = () => '',
  notify, // alert => void  { key, severity, title, name, detail }
  cachePath = '',
  fetchImpl = (...a) => fetch(...a),
  now = () => Date.now()
} = {}) {
  let entries = new Map() // targetId -> entry
  let avatarNames = new Map() // lowercased avatar name -> entry (avatar entries with a name)
  let serverDomains = []
  let domains = scan.domainSet()
  let listFetchedAt = 0
  let domainsFetchedAt = 0
  let retryAt = 0
  let refreshing = null
  let lastError = ''
  const jbcCache = new Map() // normalised name -> { at, user }
  let context = ''
  const alerted = new Set()
  let roster = new Map() // usr_ id -> display name, from the latest world update

  function opts () {
    const o = (typeof getOptions === 'function' && getOptions()) || {}
    return { enabled: o.enabled !== false, ipGrabber: o.ipGrabber !== false, lists: o.lists !== false, jbcTags: o.jbcTags !== false }
  }
  function auth () {
    const p = (typeof getPairing === 'function' && getPairing()) || {}
    return p.token && isOfficial(p.baseUrl) ? p.token : ''
  }

  function setEntries (list) {
    entries = new Map()
    avatarNames = new Map()
    for (const e of Array.isArray(list) ? list : []) {
      if (!e || !e.targetId) continue
      const entry = { ...e, targetId: String(e.targetId).toLowerCase() }
      entries.set(entry.targetId, entry)
      if (entry.targetType === 'avatar' && entry.displayName) avatarNames.set(String(entry.displayName).trim().toLowerCase(), entry)
    }
  }
  function setDomains (list) {
    serverDomains = (Array.isArray(list) ? list : []).map(d => (d && d.domain) || d).filter(d => typeof d === 'string')
    domains = scan.domainSet(serverDomains)
  }

  function loadCache () {
    if (!cachePath) return
    try {
      const c = JSON.parse(fs.readFileSync(cachePath, 'utf8'))
      setEntries(c.entries); setDomains(c.domains)
      listFetchedAt = 0; domainsFetchedAt = 0 // still refresh on first chance
    } catch (_) { /* no cache yet */ }
  }
  function saveCache () {
    if (!cachePath) return
    try { fs.writeFileSync(cachePath, JSON.stringify({ savedAt: now(), entries: [...entries.values()], domains: serverDomains })) } catch (err) { console.warn('[safety] cache save:', err.message) }
  }

  async function get (path, token, init = {}) {
    const res = await fetchImpl(`${OFFICIAL_URL}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...(init.headers || {}) },
      signal: AbortSignal.timeout(15000)
    })
    let data = null
    try { data = await res.json() } catch (_) {}
    if (!res.ok || !data || !data.ok) {
      const err = new Error((data && data.error) || `Server returned ${res.status}`)
      err.status = res.status
      throw err
    }
    return data
  }

  // Refresh the lists when due. Safe to call often (e.g. every world update).
  function refresh ({ force = false } = {}) {
    if (refreshing) return refreshing
    const o = opts()
    const token = auth()
    if (!o.enabled || !token) return Promise.resolve(false)
    const t = now()
    if (!force && t < retryAt) return Promise.resolve(false)
    const wantList = o.lists && (force || t - listFetchedAt >= LIST_REFRESH_MS)
    const wantDomains = o.ipGrabber && (force || t - domainsFetchedAt >= DOMAIN_REFRESH_MS)
    if (!wantList && !wantDomains) return Promise.resolve(false)
    refreshing = (async () => {
      try {
        if (wantList) { const d = await get('/api/safety/list', token); setEntries(d.entries); listFetchedAt = now() }
        if (wantDomains) { const d = await get('/api/safety/ipgrabbers', token); setDomains(d.domains); domainsFetchedAt = now() }
        lastError = ''
        saveCache()
        return true
      } catch (err) {
        lastError = err.message
        retryAt = now() + RETRY_MS
        console.warn('[safety] refresh failed:', err.message)
        return false
      } finally { refreshing = null }
    })()
    return refreshing
  }

  function fire (key, alert) {
    if (alerted.has(key)) return null
    alerted.add(key)
    const a = { key, at: now(), ...alert }
    if (typeof notify === 'function') { try { notify(a) } catch (err) { console.warn('[safety] notify:', err.message) } }
    return a
  }

  function entryAlert (entry, { name, where }) {
    const noun = TYPE_NOUN[entry.targetType] || 'Target'
    return fire(`list:${entry.targetId}`, {
      kind: 'safety-list',
      severity: entry.severity === 'critical' ? 'critical' : 'high',
      title: `⚠ ${entry.label || entry.category} - ${noun}`,
      name: name || entry.displayName || entry.targetId,
      detail: `${where}. ${entry.reason || ''}`.trim().slice(0, 200),
      targetId: entry.targetId
    })
  }

  // World state from vrchatWorld.js: resets per-instance dedupe and checks the roster/group.
  function updateWorld (world) {
    const o = opts()
    const next = world && world.inWorld && world.worldId && world.instanceId ? `${world.worldId}:${world.instanceId}` : ''
    if (next !== context) { context = next; alerted.clear() }
    if (!o.enabled || !context) return []
    refresh().catch(() => {})
    if (!o.lists || !entries.size) return []
    const out = []
    const me = String(getAccountId() || '').toLowerCase()
    roster = new Map((world.playersDetailed || []).filter(p => p.id).map(p => [String(p.id).toLowerCase(), p.displayName]))
    for (const p of world.playersDetailed || []) {
      const id = String(p.id || '').toLowerCase()
      if (!id || id === me) continue
      const e = entries.get(id)
      if (e) out.push(entryAlert(e, { name: p.displayName, where: 'In your instance' }))
    }
    const g = entries.get(String(world.groupId || '').toLowerCase())
    if (g) out.push(entryAlert(g, { name: g.displayName, where: 'This is a listed group\'s instance' }))
    return out.filter(Boolean)
  }

  // One raw VRChat log line. `at` = the line's own timestamp; replayed lines older than a few
  // minutes (startup read of an old log) never alert.
  function scanLine (line, { at = now(), replay = false } = {}) {
    // Cheap checks first: at startup the whole current log is replayed line by line.
    if (!line || (replay && now() - at > REPLAY_WINDOW_MS)) return []
    const o = opts()
    if (!o.enabled) return []
    const out = []
    const mediaContext = scan.isMediaLine(line)
    // Only lines that carry a URL (or load media) — most of VRChat's log is noise for this.
    if (o.ipGrabber && (mediaContext || line.includes('://'))) {
      const r = scan.scanText(line, domains, { mediaContext })
      for (const hit of r.results) {
        if (hit.verdict === 'ok') continue
        const source = scan.describeLine(line)
        const who = scan.requesterOf(line)
        const what = hit.verdict === 'ip_grabber' ? `${hit.unicodeHost} is a known IP grabber`
          : hit.verdict === 'lookalike' ? `${hit.unicodeHost} imitates ${hit.matched}`
            : `${hit.host} is a raw IP address`
        out.push(fire(`url:${hit.verdict}:${hit.host}`, {
          kind: 'ip-grabber',
          severity: hit.severity,
          title: hit.verdict === 'raw_ip' ? '⚠ Media from a raw IP address' : '⚠ IP grabber detected',
          name: source + (who ? ` · ${who}` : ''),
          detail: `${what}. Your IP may be logged if it loads${hit.verdict === 'raw_ip' ? ' - this can also be a normal stream' : ''}.`,
          host: hit.host
        }))
      }
    }
    if (o.lists && entries.size) {
      const me = String(getAccountId() || '').toLowerCase()
      for (const m of line.matchAll(ID_RE)) {
        const id = m[0].toLowerCase()
        if (id === me || m[1].toLowerCase() === 'usr') continue // players come from the roster
        const e = entries.get(id)
        if (e) out.push(entryAlert(e, { where: m[1].toLowerCase() === 'avtr' ? 'Avatar seen in your instance' : 'Group seen in your instance' }))
      }
      const sw = /\[Behaviour\] Switching (.+?) to avatar (.+?)\s*$/.exec(line)
      if (sw) {
        const e = avatarNames.get(sw[2].trim().toLowerCase())
        if (e) out.push(entryAlert(e, { name: `${sw[1]} → ${sw[2]}`, where: 'Wearing an avatar with a listed name (name match, not id)' }))
      }
    }
    return out.filter(Boolean)
  }

  // Events from VRChat's amplitude.cache. Only checked locally against the safety list —
  // nothing from the cache is uploaded anywhere.
  function scanAmplitudeEvents (events) {
    const o = opts()
    if (!o.enabled || !o.lists || !entries.size || !Array.isArray(events)) return []
    const me = String(getAccountId() || '').toLowerCase()
    const out = []
    for (const ev of events) {
      if (!ev || typeof ev !== 'object') continue
      const props = (ev.event_properties && typeof ev.event_properties === 'object') ? ev.event_properties : {}
      // Avatar ids can sit anywhere in an event (nested objects/arrays), so search all of it —
      // the same approach as VRC-LOG.
      const ids = new Set()
      for (const m of JSON.stringify(ev).matchAll(ID_RE)) if (m[1].toLowerCase() === 'avtr') ids.add(m[0].toLowerCase())
      if (!ids.size) continue
      const target = String(props.targetUserId || '').toLowerCase()
      if (target && target === me) continue
      const who = target ? (roster.get(target) || target) : ''
      for (const id of ids) {
        const e = entries.get(id)
        if (e) out.push(entryAlert(e, { name: who ? `${who} → ${e.displayName || 'avatar'}` : e.displayName, where: who ? `${who} is wearing a listed avatar` : 'Listed avatar seen in your instance' }))
      }
    }
    return out.filter(Boolean)
  }

  async function jbcLookup (names) {
    const o = opts()
    const token = auth()
    const list = [...new Set((names || []).map(n => String(n || '').trim()).filter(n => n && n.length <= 64))]
    const out = {}
    if (!o.enabled || !o.jbcTags || !token || !list.length) return out
    const key = n => n.normalize('NFKC').toLowerCase()
    const missing = []
    for (const n of list) {
      const c = jbcCache.get(key(n))
      if (c && now() - c.at < JBC_TTL_MS) out[n] = c.user
      else missing.push(n)
    }
    for (let i = 0; i < missing.length; i += 100) {
      const chunk = missing.slice(i, i + 100)
      const d = await get('/api/justbclub/users', token, { method: 'POST', body: JSON.stringify({ names: chunk }) })
      ;(d.users || []).forEach((u, idx) => {
        const n = chunk[idx]
        const user = { ...u, rank: jbcRank(u) }
        jbcCache.set(key(n), { at: now(), user })
        out[n] = user
      })
    }
    return out
  }

  // Profile tags for the user modal: safety listing (by usr_ id) + JBC rank (by display name).
  async function profile (userId, displayName) {
    const o = opts()
    const result = { safety: null, jbc: null }
    if (!o.enabled) return result
    refresh().catch(() => {})
    const e = o.lists ? entries.get(String(userId || '').toLowerCase()) : null
    if (e) result.safety = { label: e.label, severity: e.severity, reason: e.reason, category: e.category }
    if (displayName && o.jbcTags && auth()) {
      try {
        const u = (await jbcLookup([displayName]))[displayName]
        if (u && u.rank) result.jbc = { rank: u.rank, tier: u.tier, badge: u.badge, groups: (u.groupRoles || []).map(g => g.groupName).filter(Boolean).slice(0, 5) }
      } catch (err) { console.warn('[safety] JBC lookup:', err.message) }
    }
    return result
  }

  function status () {
    const p = (typeof getPairing === 'function' && getPairing()) || {}
    const official = isOfficial(p.baseUrl)
    return {
      server: OFFICIAL_URL,
      paired: !!(p.token && official),
      pairedElsewhere: !!(p.token && !official),
      listEntries: entries.size,
      grabberDomains: domains.size,
      listFetchedAt,
      lastError,
      options: opts()
    }
  }

  function reset () { context = ''; alerted.clear() }

  loadCache()
  return { refresh, updateWorld, scanLine, scanAmplitudeEvents, jbcLookup, profile, status, reset, _entries: () => entries }
}

module.exports = { createKitsuNexusSafety, jbcRank, isOfficial, OFFICIAL_URL }
