// modules/backup/settingsBackup.js
// Settings backup files. Passwords, API keys, tokens and webhook links are left out when
// exporting unless you ask for them, and restoring never wipes the ones already on this
// PC. Logins (VRChat, Twitch, the KitsuNexus website) are never exported at all.

const { isDeepStrictEqual } = require('node:util')

const FORMAT = 'kitsunexus-backup'
const VERSION = 2

// Logins and device pairings: never leave this PC, and are ignored in older backup files.
const NEVER = new Set([
  'vrchatCookies', 'vrchatSdkKeyv', 'vrchatSdkCookieShadow', 'vrchatSdkLoggedIn', 'vrchatAccounts',
  'oauth', 'twitch', 'discordSessionToken', 'cloudSync', 'friendSnapshot', 'friendSnapshotOwner'
])
const SECRET_NAME = /(api_?key|access_?key(_?id)?|secret|token|passw(or)?d|cookies?|credentials?|webhook(url)?|authorization|session|sign_?key)$/i
const KEY_SUFFIX = /(^key|Key)$/ // "ttsOpenaiKey", "key"; short values are keyboard keys, not API keys
const SECRET_VALUE = /discord(app)?\.com\/api\/webhooks\/|^(v1|plain):|^(sk|gsk|hf|ghp|xox[bp])[-_][\w-]{10,}|^eyJ[\w-]{8,}\.|:\/\/[^/\s:@]+:[^/\s@]+@/
const UNSAFE = new Set(['__proto__', 'prototype', 'constructor'])
const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v)
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k)

function isSecret (name, value) {
  if (typeof value === 'string') return value !== '' && (SECRET_NAME.test(name) || (KEY_SUFFIX.test(name) && value.length >= 12) || SECRET_VALUE.test(value))
  return isObject(value) && SECRET_NAME.test(name)
}

// Copy without secrets; the paths of what was left out go to `removed`.
function withoutSecrets (value, removed = [], path = '') {
  if (Array.isArray(value)) {
    const out = []
    value.forEach((v, i) => { const p = `${path}[${i}]`; if (typeof v === 'string' && SECRET_VALUE.test(v)) removed.push(p); else out.push(withoutSecrets(v, removed, p)) })
    return out
  }
  if (!isObject(value)) return value
  const out = {}
  for (const [k, v] of Object.entries(value)) {
    const p = path ? `${path}.${k}` : k
    if (isSecret(k, v)) removed.push(p)
    else out[k] = withoutSecrets(v, removed, p)
  }
  return out
}
function containsSecrets (value) { const removed = []; withoutSecrets(value, removed); return removed.length > 0 }

function createBackup (settings, history, { favorites = [], includeSecrets = false, appVersion = '', now = Date.now() } = {}) {
  const portable = Object.fromEntries(Object.entries(settings || {}).filter(([k]) => !NEVER.has(k)))
  const removed = []
  const clean = includeSecrets ? portable : withoutSecrets(portable, removed)
  return { file: { format: FORMAT, version: VERSION, appVersion, createdAt: new Date(now).toISOString(), includesSecrets: !!includeSecrets, settings: clean, history: history || [], favorites: favorites || [] }, removed }
}

// Only well-formed rows, and only the columns the favourites database has.
function readFavorites (rows) {
  const text = (v, max) => typeof v === 'string' ? v.slice(0, max) : ''
  const time = v => Number.isFinite(v) && v > 0 ? v : Date.now()
  return (Array.isArray(rows) ? rows : []).filter(r => isObject(r) && ['friend', 'world', 'avatar'].includes(r.type) && typeof r.vrchat_id === 'string' && r.vrchat_id).map(r => ({
    type: r.type, vrchat_id: r.vrchat_id.slice(0, 100), display_name: text(r.display_name, 300), image_url: text(r.image_url, 1000), note: text(r.note, 5000), collection: text(r.collection, 80) || 'default', added_at: time(r.added_at), updated_at: time(r.updated_at)
  }))
}

function readHistory (rows) {
  const text = v => typeof v === 'string' ? v.slice(0, 1000) : ''
  return (Array.isArray(rows) ? rows : []).filter(r => isObject(r) && Number.isFinite(r.ts) && r.ts > 0 && typeof r.type === 'string' && r.type).map(r => ({ ts: r.ts, type: r.type.slice(0, 40), name: text(r.name), detail: text(r.detail), world: text(r.world), world_id: text(r.world_id), group_id: text(r.group_id) }))
}

// Throws with a readable message when the file isn't a usable backup.
function readBackup (text) {
  let data
  try { data = JSON.parse(String(text).replace(/^\uFEFF/, '')) } catch (_) { throw new Error('This file is not valid JSON') }
  if (!isObject(data) || !isObject(data.settings) || (data.format !== undefined && data.format !== FORMAT)) throw new Error('This is not a KitsuNexus backup')
  // Files from before version 2 have no format or version.
  if (Number(data.version) > VERSION) throw new Error('This backup was made by a newer KitsuNexus. Update the app first.')
  const settings = Object.fromEntries(Object.entries(data.settings).filter(([k]) => !NEVER.has(k) && !UNSAFE.has(k)))
  return { settings, favorites: readFavorites(data.favorites), history: readHistory(data.history), createdAt: typeof data.createdAt === 'string' ? data.createdAt : '' }
}

// Backup values win, but a secret the backup doesn't have keeps its value from this PC.
function merge (current, incoming) {
  if (Array.isArray(current) && Array.isArray(incoming)) {
    if (!containsSecrets(current) || containsSecrets(incoming)) return incoming
    // Lists such as upload destinations: match entries by id to keep each one's key.
    if (incoming.length && incoming.every(x => isObject(x) && x.id)) return incoming.map(x => merge(current.find(c => isObject(c) && c.id === x.id), x))
    return current
  }
  if (!isObject(current) || !isObject(incoming)) return incoming
  const out = {}
  for (const [k, v] of Object.entries(incoming)) {
    if (UNSAFE.has(k)) continue
    out[k] = has(current, k) ? ((v === '' || v === null) && isSecret(k, current[k]) ? current[k] : merge(current[k], v)) : v
  }
  for (const [k, v] of Object.entries(current)) if (!has(out, k) && (isSecret(k, v) || containsSecrets(v))) out[k] = v
  return out
}

// What a restore would do, without doing it.
function planRestore (current, incoming) {
  const merged = merge(current, incoming)
  const next = {}
  for (const k of Object.keys(incoming)) if (has(merged, k) && !isDeepStrictEqual(merged[k], current[k])) next[k] = merged[k]
  return { next, changed: Object.keys(next) }
}

module.exports = { createBackup, readBackup, planRestore, withoutSecrets, VERSION }
