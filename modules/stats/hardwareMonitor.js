'use strict'

// modules/stats/hardwareMonitor.js
// Gets CPU temperatures working without running KitsuNexus as admin. MAIN process, Windows.
//
// Windows only gives CPU temperature to programs that load a kernel driver, which needs
// admin. So LibreHardwareMonitor (LHM, open source, MIT/MPL) does the admin part and
// KitsuNexus — still a normal app — reads LHM's local web server
// (hwSources.js → http://127.0.0.1:8085/data.json).
//
//  - install(): downloads LibreHardwareMonitor.zip from the official GitHub release, checks
//    its SHA-256 against the digest GitHub publishes for that file, unpacks it into userData.
//  - LHM's config is set so it starts minimised to the tray with its web server on, bound to
//    127.0.0.1 only (its default would listen on every network interface).
//  - start(): LHM needs admin to read the CPU sensors (through its PawnIO driver), but its
//    exe doesn't demand it — opened normally it runs as a plain user and every CPU sensor
//    reads "N/A". So it is always started elevated (Start-Process -Verb RunAs: one UAC prompt).
//    With "start without asking" a scheduled task (run with highest privileges, at logon)
//    is registered once — one UAC prompt — after which KitsuNexus and Windows start LHM with
//    no prompt at all.
// An LHM / OpenHardwareMonitor the user already runs is detected and left alone.

const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { execFile } = require('child_process')

const REPO = 'LibreHardwareMonitor/LibreHardwareMonitor'
const ASSET = 'LibreHardwareMonitor.zip' // .NET Framework 4.7.2 build: built into Windows 10/11
const TASK = 'KitsuNexus\\LibreHardwareMonitor'
const EXE = 'LibreHardwareMonitor.exe'
const ALLOWED_DOWNLOAD_HOSTS = /(^|\.)(github\.com|githubusercontent\.com)$/i

const run = (file, args, opts = {}) => new Promise(resolve => {
  execFile(file, args, { windowsHide: true, timeout: 60000, maxBuffer: 4 * 1024 * 1024, ...opts }, (err, stdout, stderr) =>
    resolve({ ok: !err, code: err ? err.code : 0, out: String(stdout || ''), err: String(stderr || (err && err.message) || '') }))
})
// PowerShell with every value passed as an environment variable — never pasted into the script.
const ps = (script, env = {}, timeout = 120000) => run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { env: { ...process.env, ...env }, timeout })

// LHM's settings file: <configuration><appSettings><add key value/>…  (PersistentSettings.cs)
const MANAGED_SETTINGS = {
  startMinMenuItem: 'true', // start minimised…
  minTrayMenuItem: 'true', // …to the tray
  minCloseMenuItem: 'true', // closing the window keeps it running in the tray
  runWebServerMenuItem: 'true', // KitsuNexus reads temps from the web server
  listenerIp: '127.0.0.1', // this PC only
  listenerPort: '8085'
}
const xmlEscape = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
function applySettings (xml) {
  let doc = String(xml || '')
  if (!/<appSettings[\s>]/i.test(doc)) doc = '<?xml version="1.0" encoding="utf-8"?>\n<configuration>\n  <appSettings>\n  </appSettings>\n</configuration>\n'
  for (const [key, value] of Object.entries(MANAGED_SETTINGS)) {
    const re = new RegExp(`<add\\s+key="${key}"\\s+value="[^"]*"\\s*/>`, 'i')
    const line = `<add key="${key}" value="${xmlEscape(value)}" />`
    doc = re.test(doc) ? doc.replace(re, line) : doc.replace(/<\/appSettings>/i, `    ${line}\n  </appSettings>`)
  }
  return doc
}

function createHardwareMonitor ({
  baseDir, // e.g. <userData>/LibreHardwareMonitor
  fetchImpl = (...a) => fetch(...a),
  readState = async () => ({ reachable: false }) // hwSources.lhmState
} = {}) {
  const exePath = path.join(baseDir, EXE)
  const configPath = path.join(baseDir, 'LibreHardwareMonitor.config')
  let busy = ''

  async function processRunning (name) {
    const r = await run('tasklist', ['/FI', `IMAGENAME eq ${name}`, '/NH', '/FO', 'CSV'], { timeout: 10000 })
    return r.ok && r.out.toLowerCase().includes(name.toLowerCase())
  }
  async function taskExists () {
    const r = await run('schtasks', ['/Query', '/TN', TASK], { timeout: 15000 })
    return r.ok
  }

  function writeConfig () {
    let current = ''
    try { current = fs.readFileSync(configPath, 'utf8') } catch (_) {}
    const next = applySettings(current)
    if (next !== current) fs.writeFileSync(configPath, next)
  }

  async function install () {
    if (process.platform !== 'win32') return { ok: false, error: 'LibreHardwareMonitor is Windows-only.' }
    if (busy) return { ok: false, error: `Already ${busy}…` }
    busy = 'downloading'
    try {
      const rel = await fetchImpl(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(20000) })
      if (!rel.ok) throw new Error(`GitHub answered ${rel.status}`)
      const release = await rel.json()
      const asset = (release.assets || []).find(a => a.name === ASSET)
      if (!asset) throw new Error(`${ASSET} not found in the latest release`)
      const digest = /^sha256:([0-9a-f]{64})$/i.exec(String(asset.digest || ''))
      if (!digest) throw new Error('GitHub has no SHA-256 for this download, so it cannot be verified - not installing')
      const url = new URL(asset.browser_download_url)
      if (url.protocol !== 'https:' || !ALLOWED_DOWNLOAD_HOSTS.test(url.hostname)) throw new Error('Unexpected download location')
      const res = await fetchImpl(url.href, { signal: AbortSignal.timeout(180000) })
      if (!res.ok) throw new Error(`Download failed (${res.status})`)
      if (res.url && !ALLOWED_DOWNLOAD_HOSTS.test(new URL(res.url).hostname)) throw new Error('Download was redirected somewhere unexpected')
      const bytes = Buffer.from(await res.arrayBuffer())
      if (bytes.length > 100 * 1024 * 1024) throw new Error('Download is unexpectedly large')
      const sha = crypto.createHash('sha256').update(bytes).digest('hex')
      if (sha.toLowerCase() !== digest[1].toLowerCase()) throw new Error('Download does not match GitHub’s SHA-256 - not installing')

      busy = 'installing'
      if (await processRunning(EXE)) throw new Error('LibreHardwareMonitor is running - close it first to update')
      fs.mkdirSync(baseDir, { recursive: true })
      const zip = path.join(baseDir, ASSET)
      fs.writeFileSync(zip, bytes)
      const r = await ps('Expand-Archive -LiteralPath $env:KN_ZIP -DestinationPath $env:KN_DEST -Force', { KN_ZIP: zip, KN_DEST: baseDir })
      try { fs.unlinkSync(zip) } catch (_) {}
      if (!r.ok || !fs.existsSync(exePath)) throw new Error('Could not unpack LibreHardwareMonitor: ' + (r.err || 'exe missing').trim().slice(0, 200))
      writeConfig()
      fs.writeFileSync(path.join(baseDir, 'kitsunexus-version.txt'), String(release.tag_name || ''))
      return { ok: true, version: release.tag_name || '' }
    } catch (err) {
      return { ok: false, error: err.message }
    } finally { busy = '' }
  }

  // Start LHM: through the scheduled task when registered (no prompt), otherwise via
  // ShellExecute, which shows Windows' UAC prompt because LHM requires admin.
  async function start () {
    if (process.platform !== 'win32') return { ok: false, error: 'Windows-only' }
    if (!fs.existsSync(exePath)) return { ok: false, error: 'Not installed - download it first' }
    if (await processRunning(EXE)) return { ok: true, already: true }
    try { writeConfig() } catch (err) { console.warn('[LHM] config:', err.message) }
    if (await taskExists()) {
      const r = await run('schtasks', ['/Run', '/TN', TASK], { timeout: 15000 })
      if (r.ok) return { ok: true, via: 'task' }
    }
    // Elevated on purpose (see the top of this file). Values go in as environment variables.
    const r = await ps('Start-Process -FilePath $env:KN_EXE -WorkingDirectory $env:KN_DIR -Verb RunAs', { KN_EXE: exePath, KN_DIR: baseDir }, 180000)
    if (!r.ok) return { ok: false, error: /cancel|1223/i.test(r.err) ? 'The admin prompt was cancelled - LibreHardwareMonitor needs admin to read the CPU sensors' : 'Could not start LibreHardwareMonitor: ' + r.err.trim().slice(0, 160) }
    return { ok: true, via: 'uac' }
  }

  // LHM started without admin can't read the CPU: close it and start it again elevated.
  async function restartElevated () {
    if (await processRunning(EXE)) {
      const r = await run('taskkill', ['/IM', EXE], { timeout: 15000 })
      if (!r.ok) await run('taskkill', ['/IM', EXE, '/F'], { timeout: 15000 })
      for (let i = 0; i < 20 && await processRunning(EXE); i++) await new Promise(resolve => setTimeout(resolve, 250))
    }
    return start()
  }

  async function stop () {
    // LHM runs elevated; a normal app can't end it. Ask it to close the normal way instead.
    const r = await run('taskkill', ['/IM', EXE], { timeout: 15000 })
    return r.ok ? { ok: true } : { ok: false, error: 'Close LibreHardwareMonitor from its tray icon (it runs as admin).' }
  }

  // Register / remove the "start without asking" task. Each shows one UAC prompt, because
  // only an admin can create a task that runs with highest privileges.
  async function setAutoStart (on) {
    if (process.platform !== 'win32') return { ok: false, error: 'Windows-only' }
    if (on && !fs.existsSync(exePath)) return { ok: false, error: 'Not installed - download it first' }
    const args = on
      ? `/Create /TN "${TASK}" /TR "\\"${exePath}\\"" /SC ONLOGON /RL HIGHEST /F`
      : `/Delete /TN "${TASK}" /F`
    const r = await ps("$p = Start-Process -FilePath 'schtasks.exe' -ArgumentList $env:KN_ARGS -Verb RunAs -WindowStyle Hidden -Wait -PassThru; exit $p.ExitCode", { KN_ARGS: args }, 180000)
    const exists = await taskExists()
    if (on ? exists : !exists) return { ok: true, autoStart: exists }
    return { ok: false, autoStart: exists, error: /canceled|cancelled|1223/i.test(r.err) ? 'The admin prompt was cancelled' : 'Windows did not create the task' + (r.err ? ': ' + r.err.trim().slice(0, 160) : '') }
  }

  async function status () {
    if (process.platform !== 'win32') return { supported: false }
    const [installed, running, ohm, autoStart, lhm] = [
      fs.existsSync(exePath), await processRunning(EXE), await processRunning('OpenHardwareMonitor.exe'), await taskExists(), await readState().catch(() => ({ reachable: false }))
    ]
    const temp = lhm && lhm.reachable ? lhm.temp : null
    // Running and answering, has CPU temperature sensors, but none readable = no admin.
    const needsAdmin = !!(running && lhm && lhm.reachable && lhm.sensors > 0 && lhm.readable === 0)
    let version = ''
    try { version = fs.readFileSync(path.join(baseDir, 'kitsunexus-version.txt'), 'utf8').trim() } catch (_) {}
    return { supported: true, installed, version, running, reachable: !!(lhm && lhm.reachable), needsAdmin, otherMonitor: ohm ? 'OpenHardwareMonitor' : '', autoStart, busy, cpuTemp: Number.isFinite(temp) ? temp : null, dir: baseDir }
  }

  // At app start: if the user set up the task and LHM isn't running yet, start it (no prompt).
  async function startIfAutomatic () {
    if (process.platform !== 'win32' || !fs.existsSync(exePath)) return
    if (await processRunning(EXE)) return
    if (await taskExists()) await run('schtasks', ['/Run', '/TN', TASK], { timeout: 15000 })
  }

  return { install, start, stop, restartElevated, setAutoStart, status, startIfAutomatic, exePath }
}

module.exports = { createHardwareMonitor, applySettings, MANAGED_SETTINGS, TASK, ASSET }
