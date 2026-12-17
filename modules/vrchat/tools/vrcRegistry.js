'use strict'

// VRChat registry backup / restore. VRChat keeps its local settings (graphics,
// audio, mic, comfort, menu options, last-used account hints…) as values under
// HKCU\Software\VRChat\VRChat. This exports that one key to a .reg file with
// Windows' own reg.exe and imports it back later. Nothing outside that key is ever
// written: a backup whose contents touch any other key is refused.
//
// Restoring while VRChat runs is pointless (VRChat rewrites its values on exit),
// so restore refuses then. Before every restore the current values are backed up
// first, so a restore can always be undone. Runs in the MAIN process.

const fs = require('fs')
const path = require('path')
const { execFile } = require('child_process')

const KEY = 'HKCU\\Software\\VRChat\\VRChat'
const KEY_FULL = 'HKEY_CURRENT_USER\\Software\\VRChat\\VRChat'
const FILE_RE = /^VRChat-registry-[0-9A-Za-z_-]+\.reg$/

function run (cmd, args, opts = {}) {
  return new Promise(resolve => {
    execFile(cmd, args, { windowsHide: true, timeout: 30000, ...opts }, (err, stdout, stderr) => {
      resolve({ ok: !err, stdout: String(stdout || ''), stderr: String(stderr || ''), error: err })
    })
  })
}

// reg.exe export writes UTF-16LE with a BOM; accept UTF-8 too (hand-edited files).
function decodeRegFile (buf) {
  if (buf.length >= 2 && buf[0] === 0xFF && buf[1] === 0xFE) return buf.slice(2).toString('utf16le')
  let s = buf.toString('utf8')
  if (s.charCodeAt(0) === 0xFEFF) s = s.slice(1)
  return s
}

// A backup is only restorable if it is a registry export and every key section it
// contains is the VRChat key or one of its subkeys. Deletion sections ("[-…]")
// are refused outright.
function validateRegText (text) {
  const lines = String(text || '').split(/\r?\n/)
  if (!/^(Windows Registry Editor Version 5\.00|REGEDIT4)\s*$/.test((lines[0] || '').trim())) return { ok: false, error: 'Not a registry export file.' }
  let sections = 0
  for (const raw of lines) {
    const line = raw.trim()
    if (!line.startsWith('[')) continue
    const m = line.match(/^\[(-?)([^\]]+)\]$/)
    if (!m) return { ok: false, error: 'Unreadable key line in the backup.' }
    if (m[1] === '-') return { ok: false, error: 'The backup tries to delete a registry key; refusing.' }
    const key = m[2]
    if (key.toUpperCase() !== KEY_FULL.toUpperCase() && !key.toUpperCase().startsWith(KEY_FULL.toUpperCase() + '\\')) {
      return { ok: false, error: `The backup touches a key outside VRChat's settings (${key}); refusing.` }
    }
    sections++
  }
  if (!sections) return { ok: false, error: 'The backup contains no VRChat settings.' }
  return { ok: true, sections }
}

function stamp (d = new Date()) {
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`
}

function createVrcRegistry ({ dir, isVrchatRunning, platform = process.platform, runCmd = run } = {}) {
  if (!dir) throw new Error('backup folder required')
  const ensureDir = () => fs.mkdirSync(dir, { recursive: true })
  const supported = () => platform === 'win32'

  // Only plain backup names inside our own folder: no paths, no traversal.
  function resolveBackup (name) {
    const base = String(name || '')
    if (!FILE_RE.test(base) || path.basename(base) !== base) return null
    const file = path.join(dir, base)
    return fs.existsSync(file) ? file : null
  }

  function list () {
    if (!fs.existsSync(dir)) return []
    return fs.readdirSync(dir).filter(f => FILE_RE.test(f)).map(name => {
      const st = fs.statSync(path.join(dir, name))
      return { name, size: st.size, mtime: st.mtimeMs }
    }).sort((a, b) => b.mtime - a.mtime)
  }

  async function backup (label = '') {
    if (!supported()) return { ok: false, error: 'Registry tools are only available on Windows.' }
    ensureDir()
    const suffix = String(label || '').replace(/[^0-9A-Za-z-]/g, '').slice(0, 24)
    let name = `VRChat-registry-${stamp()}${suffix ? '_' + suffix : ''}.reg`
    for (let i = 2; fs.existsSync(path.join(dir, name)); i++) name = name.replace(/(_\d+)?\.reg$/, `_${i}.reg`)
    const file = path.join(dir, name)
    const r = await runCmd('reg', ['export', KEY, file, '/y'])
    if (!r.ok || !fs.existsSync(file)) {
      const missing = /unable to find|cannot find|was unable/i.test(r.stderr + r.stdout)
      return { ok: false, error: missing ? 'No VRChat settings found in the registry (has VRChat been run on this account?).' : `Backup failed: ${(r.stderr || r.error?.message || 'reg.exe error').trim()}` }
    }
    return { ok: true, name, size: fs.statSync(file).size }
  }

  async function restore (name) {
    if (!supported()) return { ok: false, error: 'Registry tools are only available on Windows.' }
    const file = resolveBackup(name)
    if (!file) return { ok: false, error: 'Backup not found.' }
    const check = validateRegText(decodeRegFile(fs.readFileSync(file)))
    if (!check.ok) return check
    if (isVrchatRunning && await isVrchatRunning()) return { ok: false, error: 'Close VRChat first - it rewrites its settings when it exits, which would undo the restore.' }
    // Safety net: keep the current values so this restore can be undone.
    const before = await backup('before-restore')
    const r = await runCmd('reg', ['import', file])
    if (!r.ok) return { ok: false, error: `Restore failed: ${(r.stderr || r.error?.message || 'reg.exe error').trim()}`, safetyBackup: before.ok ? before.name : null }
    return { ok: true, restored: name, safetyBackup: before.ok ? before.name : null }
  }

  function remove (name) {
    const file = resolveBackup(name)
    if (!file) return { ok: false, error: 'Backup not found.' }
    fs.unlinkSync(file)
    return { ok: true }
  }

  return { list, backup, restore, remove, dir, supported }
}

module.exports = { createVrcRegistry, validateRegText, decodeRegFile, KEY }
