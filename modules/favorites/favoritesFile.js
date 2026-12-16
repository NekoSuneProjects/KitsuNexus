'use strict'
// Reading and writing favourites outside the database: CSV, plain lists of ids, and a check
// for broken or repeated entries.

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
const ID = new RegExp(`(?<![\\w-])(avtr|wrld|usr)_${UUID}(?![\\w-])`, 'gi')
const TYPES = { avtr: 'avatar', wrld: 'world', usr: 'friend' }
const MAX_IDS = 20000

// A leading = + - @ would run as a formula when the file is opened in a spreadsheet.
const cell = v => {
  const s = String(v == null ? '' : v)
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`
}
function toCsv (rows) {
  const lines = rows.map(r => [r.type, r.vrchat_id, r.display_name, r.collection, r.note, r.added_at ? new Date(r.added_at).toISOString() : ''].map(cell).join(','))
  return '\uFEFF' + ['type,id,name,collection,note,added', ...lines].join('\r\n') + '\r\n'
}

// Any text with VRChat ids in it: one per line, a CSV, or pasted links. Only ids are read.
function parseIds (text) {
  const out = new Map()
  for (const m of String(text).matchAll(ID)) {
    const vrchatId = m[0].toLowerCase()
    if (!out.has(vrchatId)) out.set(vrchatId, { type: TYPES[m[1].toLowerCase()], vrchatId })
    if (out.size >= MAX_IDS) break
  }
  return [...out.values()]
}

// Entries whose id can't exist, and later copies of an id already in the list (oldest wins).
// Very old VRChat accounts have short ids without "usr_", so those are fine for friends.
function check (rows) {
  const full = new RegExp(`^(avtr|wrld|usr)_${UUID}$`, 'i')
  const bad = []; const duplicates = []; const seen = new Set()
  for (const r of [...rows].sort((a, b) => (a.added_at || 0) - (b.added_at || 0))) {
    const id = String(r.vrchat_id || '')
    const m = full.exec(id)
    const valid = m ? TYPES[m[1].toLowerCase()] === r.type : r.type === 'friend' && /^[A-Za-z0-9]{8,10}$/.test(id)
    if (!valid) { bad.push(r); continue }
    const key = `${r.type}:${id.toLowerCase()}`
    if (seen.has(key)) duplicates.push(r); else seen.add(key)
  }
  return { bad, duplicates, total: rows.length }
}

module.exports = { toCsv, parseIds, check }
