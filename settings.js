// settings.js
// App settings, stored in <userData>/config.json — the same file, format and dot-notation keys
// ("cloudSync.baseUrl") that electron-store/conf used, so existing settings carry over as-is.
//
// Why not electron-store: loading it pulled in ajv + semver (~450–650 ms at every launch,
// for schema/migration features this app never used), and conf re-read and re-parsed the
// whole file on EVERY get() — config.json holds the friend snapshot, so each read was ~4 ms
// of blocking disk + JSON work, hundreds of times during startup and in every poller.
//
// Here the file is read once, kept in memory, and written back shortly after a change
// (atomically: temp file + rename), plus synchronously on exit. Values are copied in and out,
// exactly like the old serialize-on-write / parse-on-read behaviour, so callers that mutate
// an object they read can't silently change stored settings. MAIN process only — other
// windows go through IPC (getSetting/saveSetting).

const fs = require('fs')
const path = require('path')

const WRITE_DELAY_MS = 150
const DISALLOWED = new Set(['__proto__', 'prototype', 'constructor'])

let filePath = null // resolved on first use (after app.setName in main.js)
let data = null
let writeTimer = null
let dirty = false

function resolvePath () {
  if (filePath !== null) return filePath
  try {
    const { app } = require('electron')
    filePath = app && typeof app.getPath === 'function' ? path.join(app.getPath('userData'), 'config.json') : ''
  } catch (_) { filePath = '' }
  return filePath // '' = plain Node (tests): memory only
}

function load () {
  if (data) return data
  const file = resolvePath()
  data = {}
  if (!file) return data
  let raw
  try { raw = fs.readFileSync(file, 'utf8') } catch (err) {
    if (err.code !== 'ENOENT') console.warn('[settings] read failed:', err.message)
    return data
  }
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) data = parsed
  } catch (err) {
    // electron-store threw here on every access (the app could not start). Keep the damaged
    // file for recovery and start with defaults instead.
    const backup = `${file}.corrupt-${Date.now()}`
    try { fs.renameSync(file, backup) } catch (_) {}
    console.warn(`[settings] config.json was not valid JSON (${err.message}); kept a copy at ${backup} and started with defaults`)
  }
  return data
}

function clone (value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value))
}

// dot-prop compatible key paths: "a.b.c", with "\." for a literal dot.
function segments (key) {
  const parts = []
  let current = ''
  const s = String(key)
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && s[i + 1] === '.') { current += '.'; i++; continue }
    if (s[i] === '.') { parts.push(current); current = ''; continue }
    current += s[i]
  }
  parts.push(current)
  return parts.some(p => DISALLOWED.has(p)) ? null : parts
}
const isObject = v => v !== null && (typeof v === 'object' || typeof v === 'function')
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key)

function writeNow () {
  clearTimeout(writeTimer)
  writeTimer = null
  if (!dirty || !data) return
  const file = resolvePath()
  dirty = false
  if (!file) return
  const text = JSON.stringify(data, undefined, '\t')
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const tmp = `${file}.tmp-${process.pid}`
    fs.writeFileSync(tmp, text)
    try { fs.renameSync(tmp, file) } catch (err) {
      // Windows: antivirus/indexers can briefly lock the target; fall back to a direct write.
      fs.writeFileSync(file, text)
      try { fs.unlinkSync(tmp) } catch (_) {}
    }
  } catch (err) {
    dirty = true
    console.warn('[settings] save failed:', err.message)
  }
}
function scheduleWrite () {
  dirty = true
  if (!writeTimer) {
    writeTimer = setTimeout(writeNow, WRITE_DELAY_MS)
    writeTimer.unref?.()
  }
}
process.on('exit', writeNow)

function get (key, defaultValue) {
  const parts = segments(key)
  if (!parts) return defaultValue
  let node = load()
  for (const p of parts) {
    if (!isObject(node) || !has(node, p)) return defaultValue
    node = node[p]
  }
  return node === undefined ? defaultValue : clone(node)
}

function setOne (key, value) {
  if (typeof value === 'function' || typeof value === 'symbol') throw new TypeError(`Setting a value of type \`${typeof value}\` for key \`${key}\` is not allowed as it's not supported by JSON`)
  const parts = segments(key)
  if (!parts) return
  let node = load()
  for (let i = 0; i < parts.length - 1; i++) {
    if (!isObject(node[parts[i]])) node[parts[i]] = {}
    node = node[parts[i]]
  }
  node[parts[parts.length - 1]] = clone(value)
}

function set (key, value) {
  if (key && typeof key === 'object') {
    for (const [k, v] of Object.entries(key)) setOne(k, v)
  } else {
    if (typeof key !== 'string') throw new TypeError(`Expected \`key\` to be of type \`string\` or \`object\`, got ${typeof key}`)
    if (value === undefined) throw new TypeError('Use `delete()` to clear values')
    setOne(key, value)
  }
  scheduleWrite()
}

function del (key) {
  const parts = segments(key)
  if (!parts) return
  let node = load()
  for (let i = 0; i < parts.length - 1; i++) {
    if (!isObject(node[parts[i]])) return
    node = node[parts[i]]
  }
  if (isObject(node) && has(node, parts[parts.length - 1])) {
    delete node[parts[parts.length - 1]]
    scheduleWrite()
  }
}

module.exports = {
  get,
  set,
  delete: del,
  all () { return clone(load()) },
  importAll (obj) { if (obj && typeof obj === 'object') set(obj) },
  flush: writeNow,
  // tests: point the store at a file (or '' for memory only) and drop the cache
  _useFile (file) { writeNow(); filePath = file; data = null; dirty = false }
}
