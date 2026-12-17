'use strict'
// Custom widgets: one small always-on-top window each, locked down. A widget is a stranger's
// code, so: no Node, its own process and empty in-memory storage, no internet at all (requests,
// WebRTC, pop-ups, downloads, links), no camera/microphone/clipboard, only its own files, and
// only the data the user allowed for exactly these files. MAIN process.

const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('url')
const { PERMISSIONS, readWidget, listWidgets, dataFor, fileFor } = require('./widgetPack')

const SCHEME = 'kn-widget'
const MAX_OPEN = 6
// `sandbox allow-scripts`: the page has no origin of its own, so it can't reach into a frame it makes.
const CSP = "sandbox allow-scripts; default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src data:; connect-src 'self'; frame-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"

function createWidgets ({ BrowserWindow, session, net, settings, hud, root, example, onChange = () => {} }) {
  const open = new Map() // id -> { window, widget, sent }
  const saved = () => settings.get('customWidgets', {})
  const save = (id, patch) => settings.set('customWidgets', { ...saved(), [id]: { ...saved()[id], ...patch } })
  const isAllowed = w => { const s = saved()[w.id]; return !!s && s.allowed === w.hash }

  const wants = permission => [...open.values()].some(o => o.widget.permissions.includes(permission))
  function demand () { hud.setExternalDemand({ music: wants('music') }, 'widgets') }
  function send (entry, data) {
    const mine = dataFor(entry.widget.permissions, data || {}); const key = JSON.stringify(mine)
    if (key === entry.sent || entry.window.isDestroyed()) return
    entry.sent = key
    entry.window.webContents.send('kitsunexus:widget-data', mine)
  }

  function lockDown (ses, widget) {
    ses.protocol.handle(SCHEME, async request => {
      const file = request.method === 'GET' && fileFor(widget, request.url)
      if (!file) return new Response('Not found', { status: 404 })
      const body = await net.fetch(pathToFileURL(file.path).href)
      return new Response(body.body, { headers: { 'content-type': file.type, 'content-security-policy': CSP, 'x-content-type-options': 'nosniff' } })
    })
    ses.webRequest.onBeforeRequest((details, done) => done({ cancel: !details.url.startsWith(`${SCHEME}://${widget.id}/`) && !details.url.startsWith('data:') }))
    // A proxy that isn't there: whatever gets past the filter above (WebRTC over TCP) ends here.
    ses.setProxy({ proxyRules: 'socks5://127.0.0.1:1', proxyBypassRules: '<-loopback>' })
    ses.setPermissionRequestHandler((_wc, _permission, done) => done(false))
    ses.setPermissionCheckHandler(() => false)
    ses.on('will-download', event => event.preventDefault())
  }

  function show (id) {
    if (open.has(id)) return { ok: true }
    if (open.size >= MAX_OPEN) return { ok: false, error: `At most ${MAX_OPEN} widgets at once` }
    let widget
    try { widget = readWidget(root, id) } catch (err) { return { ok: false, error: err.message } }
    if (!isAllowed(widget)) return { ok: false, error: 'Allow this widget first' }
    // No "persist:" = the storage lives in memory and is gone when the app closes.
    const ses = session.fromPartition(`kn-widget-${id}-${widget.hash.slice(0, 12)}-${Date.now()}`)
    lockDown(ses, widget)
    const at = saved()[id].bounds || {}
    const window = new BrowserWindow({
      width: at.width || widget.width,
      height: at.height || widget.height,
      ...(Number.isFinite(at.x) && Number.isFinite(at.y) ? { x: at.x, y: at.y } : {}),
      title: widget.name,
      frame: true,
      thickFrame: true,
      autoHideMenuBar: true,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      show: false,
      backgroundColor: '#151126',
      webPreferences: { session: ses, sandbox: true, nodeIntegrationInSubFrames: true, contextIsolation: true, nodeIntegration: false, webviewTag: false, devTools: false, spellcheck: false, preload: path.join(__dirname, 'widgetPreload.js') }
    })
    const entry = { window, widget, sent: '' }
    open.set(id, entry)
    const wc = window.webContents
    wc.setWindowOpenHandler(() => ({ action: 'deny' }))
    wc.setWebRTCIPHandlingPolicy('disable_non_proxied_udp')
    for (const name of ['will-navigate', 'will-redirect', 'will-attach-webview']) wc.on(name, event => event.preventDefault())
    window.on('page-title-updated', event => event.preventDefault()) // it can't pose as another program
    wc.on('did-finish-load', () => { entry.sent = ''; send(entry, hud.lastData()) })
    window.once('ready-to-show', () => { if (!window.isDestroyed()) window.showInactive() })
    let move = null
    const remember = () => { clearTimeout(move); move = setTimeout(() => { if (!window.isDestroyed()) save(id, { bounds: window.getBounds() }) }, 400) }
    window.on('moved', remember); window.on('resized', remember)
    window.on('unresponsive', () => window.destroy()) // stuck in a loop: close it, the app is fine
    wc.on('render-process-gone', () => { if (!window.isDestroyed()) window.destroy() })
    window.on('closed', () => { clearTimeout(move); if (open.get(id) === entry) open.delete(id); if (!quitting) save(id, { on: false }); demand(); onChange() })
    window.loadURL(`${SCHEME}://${id}/index.html`)
    demand()
    return { ok: true }
  }
  let quitting = false
  function hide (id) { const entry = open.get(id); if (entry && !entry.window.isDestroyed()) entry.window.destroy() }

  const list = () => listWidgets(root).map(w => w.error ? { id: w.id, name: w.name, error: w.error } : { id: w.id, name: w.name, version: w.version, author: w.author, description: w.description, hash: w.hash, permissions: w.permissions.map(p => PERMISSIONS[p]), allowed: isAllowed(w), changed: !!saved()[w.id]?.allowed && !isAllowed(w), open: open.has(w.id) })

  function set (id, { on, hash } = {}) {
    id = String(id || '')
    if (!on) { hide(id); if (saved()[id]) save(id, { on: false }); return { ok: true } }
    let widget
    try { widget = readWidget(root, id) } catch (err) { return { ok: false, error: err.message } }
    // `hash` is what the user was shown: files changed in between must not slip through.
    if (!isAllowed(widget)) { if (hash !== widget.hash) return { ok: false, error: 'The widget changed. Look at it again before allowing it.' }; save(id, { allowed: widget.hash }) }
    const r = show(id)
    if (r.ok) save(id, { on: true })
    return r
  }
  function addExample () {
    const to = path.join(root, 'example')
    if (fs.existsSync(to)) return { ok: false, error: 'The example is already in your widgets folder' }
    fs.mkdirSync(to, { recursive: true })
    // Read and write instead of copy: in the packed app the source is inside the .asar file.
    for (const f of fs.readdirSync(example)) fs.writeFileSync(path.join(to, f), fs.readFileSync(path.join(example, f)))
    return { ok: true }
  }
  const off = hud.onBroadcast(data => { for (const entry of open.values()) send(entry, data) })
  return {
    list,
    set,
    wants,
    addExample,
    root,
    startSaved: () => { for (const [id, s] of Object.entries(saved())) if (s && s.on) show(id) },
    closeAll: () => { quitting = true; off(); for (const id of [...open.keys()]) hide(id) }
  }
}

module.exports = { createWidgets, SCHEME }
