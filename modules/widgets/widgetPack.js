'use strict'
// Custom widgets: reading and checking a widget folder. No Electron here.
//   <userData>/widgets/<id>/widget.json  { name, version, author, width, height, permissions }
//   <userData>/widgets/<id>/index.html   plus its own .js .css and pictures

const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

// What a widget can ask for, in the words the user sees.
const PERMISSIONS = Object.freeze({
  world: 'The world you are in and how many people are there',
  players: 'The names of the people in your instance',
  music: 'The song that is playing',
  heart: 'Your heart rate',
  fps: 'VRChat\'s frame rate'
})
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml' }
const ID = /^[a-z0-9][a-z0-9-]{0,39}$/
const MAX_FILES = 100
const MAX_BYTES = 10e6
const KEYS = ['name', 'version', 'author', 'description', 'width', 'height', 'permissions']
const text = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : ''
const size = (v, def, max) => Number.isFinite(v) ? Math.round(Math.min(max, Math.max(80, v))) : def

// [relative path, size] of every file; throws on links, odd file types or too much.
function filesOf (dir) {
  const out = []; let bytes = 0
  ;(function walk (sub) {
    for (const entry of fs.readdirSync(path.join(dir, sub), { withFileTypes: true })) {
      const rel = sub ? `${sub}/${entry.name}` : entry.name
      if (entry.isDirectory()) { walk(rel); continue }
      if (!entry.isFile()) throw new Error(`"${rel}" is a link, which is not allowed`)
      if (!TYPES[path.extname(entry.name).toLowerCase()]) throw new Error(`"${rel}" is a file type widgets can't use`)
      bytes += fs.statSync(path.join(dir, rel)).size
      out.push(rel)
      if (out.length > MAX_FILES || bytes > MAX_BYTES) throw new Error('The widget is too big')
    }
  })('')
  return out.sort()
}

// Everything the user agrees to: the files' content decides the hash, so an edited widget has
// to be allowed again.
function readWidget (root, id) {
  if (!ID.test(id)) throw new Error('The folder name may only have a-z, 0-9 and -')
  const dir = path.join(root, id)
  const files = filesOf(dir)
  for (const need of ['widget.json', 'index.html']) if (!files.includes(need)) throw new Error(`${need} is missing`)
  let m
  try { m = JSON.parse(fs.readFileSync(path.join(dir, 'widget.json'), 'utf8').replace(/^\uFEFF/, '')) } catch (_) { throw new Error('widget.json is not valid JSON') }
  if (!m || typeof m !== 'object' || Array.isArray(m)) throw new Error('widget.json is not valid')
  const odd = Object.keys(m).find(k => !KEYS.includes(k))
  if (odd) throw new Error(`widget.json has an unknown entry "${odd.slice(0, 40)}"`)
  const permissions = m.permissions === undefined ? [] : m.permissions
  if (!Array.isArray(permissions) || permissions.some(p => typeof p !== 'string' || !Object.prototype.hasOwnProperty.call(PERMISSIONS, p))) throw new Error('widget.json asks for something widgets can\'t have')
  if (!text(m.name, 60)) throw new Error('widget.json has no name')
  const hash = crypto.createHash('sha256')
  for (const f of files) { const data = fs.readFileSync(path.join(dir, f)); hash.update(`${f}\0${data.length}\0`).update(data) }
  return { id, dir, files, name: text(m.name, 60), version: text(m.version, 20), author: text(m.author, 60), description: text(m.description, 300), width: size(m.width, 320, 1600), height: size(m.height, 180, 1200), permissions: [...new Set(permissions)], hash: hash.digest('hex') }
}

function listWidgets (root) {
  let dirs = []
  try { dirs = fs.readdirSync(root, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).slice(0, 50) } catch (_) {}
  return dirs.map(id => { try { return readWidget(root, id) } catch (err) { return { id, name: id, error: err.message } } })
}

// HUD data -> only what this widget was allowed to see.
function dataFor (permissions, data) {
  const out = {}; const can = p => permissions.includes(p)
  const info = data.sessionInfo || {}
  if (can('world')) out.world = info.inWorld ? { inWorld: true, name: info.world || '', type: info.type || '', region: info.region || '', players: info.players || 0, joinedAt: info.joinedAt || 0 } : { inWorld: false }
  if (can('players')) out.players = Array.isArray(data.players) ? data.players.map(String) : []
  if (can('music')) out.music = data.track ? { title: data.track.title, artist: data.track.artist, album: data.track.album, status: data.track.status, durationMs: data.track.durationMs, progressMs: data.track.progressMs, fetchedAt: data.track.fetchedAt } : null
  if (can('heart')) out.heart = parseInt(data.heart, 10) || null
  if (can('fps')) out.fps = Number.isFinite(data.fps) ? data.fps : null
  return out
}

// The file for a widget's own address, or null. Only files found by readWidget() are served.
function fileFor (widget, url) {
  let rel
  try { const u = new URL(url); if (u.host !== widget.id) return null; rel = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html' } catch (_) { return null }
  return widget.files.includes(rel) ? { path: path.join(widget.dir, rel), type: TYPES[path.extname(rel).toLowerCase()] } : null
}

module.exports = { PERMISSIONS, readWidget, listWidgets, dataFor, fileFor }
