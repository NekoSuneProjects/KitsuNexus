'use strict'
// Runs the VR overlay's panels in the MAIN process: one off-screen page per open
// panel, one SteamVR overlay per panel, frames pushed only when a page repaints.
//
// SteamVR is reached through `backend` so this file never loads OpenVR itself:
//   createOverlay(key, name) -> handle      destroyOverlay(handle)
//   setWidth(handle, meters)                setTransform(handle, anchor, matrix12)
//   show(handle)                            hide(handle)
//   setFrame(handle, image)                 (image: Electron NativeImage from 'paint')
//   setSharedFrame(handle, textureInfo)     (optional; a GPU texture from 'paint')
// Off-screen pages come from `createSurface(panel, shared)`; the default makes an
// offscreen BrowserWindow. Tests pass fakes for both.

const path = require('path')
const { PANELS, ALERT_PANEL, getPanel } = require('./vrPanels')
const layoutLib = require('./vrLayout')

const FRAME_INTERVAL_MS = 100 // at most 10 frames/s per panel, and only when repainted
const SURFACE_FPS = 10
// Fit-to-content: a panel's page keeps its width, its height follows the content
// within these bounds (the manifest's resHeight is the maximum).
const MIN_PANEL_HEIGHT = 80
// How long a painted GPU texture is kept after the copy was started.
const SHARED_HOLD_MS = 50

// Pages can only be painted into GPU textures while Chromium itself draws with the graphics
// card ("Use graphics card for tracking", off by default).
function canShareTextures () {
  try { return process.platform === 'win32' && /^enabled/.test(require('electron').app.getGPUFeatureStatus().gpu_compositing) } catch (_) { return false }
}

function defaultCreateSurface (panel, shared) {
  const { BrowserWindow } = require('electron')
  const win = new BrowserWindow({
    width: panel.resWidth,
    height: panel.resHeight,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    webPreferences: {
      offscreen: shared ? { useSharedTexture: true } : true,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      backgroundThrottling: false,
      preload: path.join(__dirname, { wrist: 'vrWristPreload.js', joinAlert: 'joinAlertPreload.js' }[panel.page] || 'vrPanelPreload.js')
    }
  })
  win.webContents.setFrameRate(SURFACE_FPS)
  if (panel.page === 'joinAlert') {
    // The desktop alert window already plays the sound; don't play it twice.
    win.webContents.setAudioMuted(true)
    win.loadFile(path.join(__dirname, 'joinAlert.html'))
  } else if (panel.page === 'wrist') win.loadFile(path.join(__dirname, 'vrWrist.html'))
  else win.loadFile(path.join(__dirname, 'hud.html'), { query: { mode: 'vr', widget: panel.widget } })
  return win
}

function createVrPanelManager ({ backend, createSurface = defaultCreateSurface, shareTextures = canShareTextures, loadStore = () => null, saveStore = () => {}, onStatus = () => {}, getStopButton = () => null, setIntervalFn = setInterval, clearIntervalFn = clearInterval } = {}) {
  if (!backend) throw new Error('VR panel manager needs a backend.')
  let store = layoutLib.normalizeStore(loadStore())
  let running = false
  let shared = false // pages painted into GPU textures
  let timer = null
  let lastData = {}
  // id -> { panel, surface, handle, dirty, frame }
  const live = new Map()
  let alertEntry = null
  // Layout mode ("Move" on the wrist bar): the trigger grabs a panel instead of clicking it.
  let layoutMode = false

  const persist = () => { try { saveStore(store) } catch (_) {} }
  const status = extra => onStatus({ running, layout: store.current, open: [...live.keys()], ...extra })

  function applyPlacement (id) {
    const entry = live.get(id)
    if (!entry) return
    const cfg = layoutLib.currentLayout(store).panels[id]
    backend.setWidth(entry.handle, cfg.widthMeters)
    backend.setTransform(entry.handle, cfg.placement.anchor, cfg.placement.matrix)
  }

  function openLive (id) {
    if (live.has(id)) return
    const entry = makeEntry(getPanel(id))
    live.set(id, entry)
    const { surface } = entry
    const wc = surface.webContents
    wc.on('did-finish-load', () => {
      if (surface.isDestroyed()) return
      wc.send('kitsunexus:hud-data', lastData)
      if (id === 'wrist') wc.send('vr:wrist-state', wristState())
    })
    const { handle } = entry
    applyPlacement(id)
    backend.show(handle)
  }

  function destroyEntry (entry) {
    try { backend.hide(entry.handle) } catch (_) {}
    try { backend.destroyOverlay(entry.handle) } catch (_) {}
    try { if (!entry.surface.isDestroyed()) entry.surface.destroy() } catch (_) {}
  }

  function closeLive (id) {
    const entry = live.get(id)
    if (!entry) return
    live.delete(id)
    destroyEntry(entry)
  }

  function makeEntry (panel) {
    const handle = backend.createOverlay(`KitsuNexus.${panel.id}`, `KitsuNexus ${panel.title}`)
    let surface
    try { surface = createSurface(panel, shared) } catch (err) { backend.destroyOverlay(handle); throw err }
    const entry = { panel, surface, handle, dirty: false, frame: null, height: panel.resHeight }
    surface.webContents.on('paint', (event, _dirtyRect, image) => {
      if (event?.texture) return sharedFrame(entry, event.texture)
      entry.frame = image; entry.dirty = true
    })
    return entry
  }

  function sharedFrame (entry, texture) {
    const release = () => { try { texture.release() } catch (_) {} }
    // A page being closed or replaced may still paint once; pop-ups (select lists) are separate.
    const current = live.get(entry.panel.id) === entry || alertEntry === entry
    if (!shared || !current || texture.textureInfo.widgetType === 'popup') return release()
    try {
      backend.setSharedFrame(entry.handle, texture.textureInfo)
      setTimeout(release, SHARED_HOLD_MS)
    } catch (err) {
      release()
      // For example two graphics cards: go back to normal images for every panel.
      shared = false
      console.warn('[VR overlay] GPU frames are off:', err.message)
      setImmediate(reopen)
    }
  }

  function reopen () {
    if (!running) return
    for (const id of [...live.keys()]) closeLive(id)
    if (lastAlert && alertEntry) showAlert(lastAlert)
    try { sync() } catch (err) { status({ error: err.message }) }
  }

  // Mirror of the desktop join-alert window: payload shows it, null hides it.
  // One page per alert, like the desktop window (its preload listens once).
  let lastAlert = null
  function showAlert (alert) {
    lastAlert = alert
    if (alertEntry) { destroyEntry(alertEntry); alertEntry = null }
    if (!running || !alert) return
    const entry = alertEntry = makeEntry(ALERT_PANEL)
    const wc = entry.surface.webContents
    wc.on('did-finish-load', () => { if (alertEntry === entry && !entry.surface.isDestroyed()) wc.send('join-alert:show', alert) })
    backend.setWidth(entry.handle, ALERT_PANEL.widthMeters)
    backend.setTransform(entry.handle, layoutLib.ALERT_PLACEMENT.anchor, layoutLib.ALERT_PLACEMENT.matrix)
    backend.show(entry.handle)
  }

  // A panel held by a controller (vrPointer.js). `matrix` is relative to the panel's own anchor.
  // Saved only when it is let go. False: the panel can't be moved (any more).
  function movePanel (id, matrix, done) {
    const entry = live.get(id)
    if (!layoutMode || !entry || !entry.panel.grabbable) return false
    const { anchor } = layoutLib.currentLayout(store).panels[id].placement
    if (done) { store = layoutLib.setPanelPlacement(store, id, { anchor, matrix }); persist(); applyPlacement(id) } else backend.setTransform(entry.handle, anchor, matrix)
    return true
  }

  // Open/close live panels to match the current layout.
  function sync () {
    if (!running) return
    const panels = layoutLib.currentLayout(store).panels
    for (const panel of PANELS) {
      const want = panels[panel.id].open
      if (want && !live.has(panel.id)) openLive(panel.id)
      else if (!want && live.has(panel.id)) closeLive(panel.id)
      else if (want) applyPlacement(panel.id)
    }
    sendWristState()
    status()
  }

  function pushFrames () {
    for (const entry of [...live.values(), ...(alertEntry ? [alertEntry] : [])]) {
      if (!entry.dirty || !entry.frame) continue
      entry.dirty = false
      try { backend.setFrame(entry.handle, entry.frame) } catch (err) { status({ error: err.message }) }
    }
  }

  function start () {
    if (running) return
    running = true
    shared = !!backend.setSharedFrame && shareTextures()
    try { sync() } catch (err) { stop(); throw err }
    timer = setIntervalFn(pushFrames, FRAME_INTERVAL_MS)
  }

  function stop () {
    if (timer) { clearIntervalFn(timer); timer = null }
    for (const id of [...live.keys()]) closeLive(id)
    if (alertEntry) { destroyEntry(alertEntry); alertEntry = null }
    layoutMode = false
    running = false
    status()
  }

  function update (next) { store = next; persist(); sync(); return getState() }

  function wristState () {
    const panels = layoutLib.currentLayout(store).panels
    return {
      panels: PANELS.map(p => ({ id: p.id, title: p.title, open: !!panels[p.id].open })),
      layoutMode,
      stopButton: !!getStopButton(),
      layout: store.current,
      layouts: Object.keys(store.layouts),
      favorite: store.favorite
    }
  }

  function sendWristState () {
    const wrist = live.get('wrist')
    if (wrist && !wrist.surface.isDestroyed()) { try { wrist.surface.webContents.send('vr:wrist-state', wristState()) } catch (_) {} }
  }

  function entryForSender (sender) {
    for (const [id, entry] of live) if (entry.surface.webContents === sender) return { id, entry }
    return null
  }

  // Buttons on the wrist bar. Only the wrist page itself may call this.
  function handleWristAction (sender, request = {}) {
    if (entryForSender(sender)?.id !== 'wrist') return { ok: false, error: 'not the wrist bar' }
    const op = request.op
    if (op === 'stop' && getStopButton()) { getStopButton()(); return { ok: true } }
    if (op === 'toggle' && getPanel(request.id) && request.id !== 'wrist') {
      store = layoutLib.setPanelOpen(store, request.id, !layoutLib.currentLayout(store).panels[request.id].open)
    } else if (op === 'layoutMode') {
      layoutMode = !!request.on
    } else if (op === 'cycleLayout') {
      const names = Object.keys(store.layouts)
      const step = request.step < 0 ? -1 : 1
      store = layoutLib.loadLayout(store, names[(names.indexOf(store.current) + step + names.length) % names.length])
    } else {
      return { ok: false, error: 'unknown action' }
    }
    persist(); sync()
    return { ok: true, state: wristState() }
  }

  // A widget page reports its content height; resize its page to fit.
  function handlePanelSize (sender, size = {}) {
    const found = entryForSender(sender)
    if (!found || found.id === 'wrist') return false
    const { entry } = found
    const min = Math.max(MIN_PANEL_HEIGHT, entry.panel.minHeight || 0)
    const height = Math.round(Math.min(entry.panel.resHeight, Math.max(min, Number(size.height) || 0)))
    if (height === entry.height) return false
    entry.height = height
    try { entry.surface.setContentSize(entry.panel.resWidth, height) } catch (_) { return false }
    return true
  }

  function getState () {
    return { running, layoutMode, current: store.current, favorite: store.favorite, layouts: Object.keys(store.layouts), panels: layoutLib.currentLayout(store).panels }
  }

  return {
    start,
    stop,
    isRunning: () => running,
    showAlert,
    handleWristAction,
    sendWristState,
    handlePanelSize,
    wristState,
    getState,
    // Same data the desktop HUD gets; forwarded to every open panel page.
    broadcast (data) {
      if (!data || typeof data !== 'object') return
      lastData = { ...lastData, ...data }
      for (const entry of live.values()) {
        try { if (!entry.surface.isDestroyed()) entry.surface.webContents.send('kitsunexus:hud-data', data) } catch (_) {}
      }
    },
    setPanelOpen: (id, open) => update(layoutLib.setPanelOpen(store, id, open)),
    togglePanel: id => update(layoutLib.setPanelOpen(store, id, !layoutLib.currentLayout(store).panels[id]?.open)),
    setPanelPlacement: (id, placement) => update(layoutLib.setPanelPlacement(store, id, placement)),
    setPanelWidth: (id, width) => update(layoutLib.setPanelWidth(store, id, width)),
    movePanel,
    saveLayoutAs: name => update(layoutLib.saveLayoutAs(store, name)),
    loadLayout: name => update(layoutLib.loadLayout(store, name)),
    deleteLayout: name => update(layoutLib.deleteLayout(store, name)),
    setFavorite: name => update(layoutLib.setFavorite(store, name)),
    resetLayout: () => update(layoutLib.resetLayout(store)),
    // "Bring panels in front of me": room panels move to an arc around the headset.
    recenter: hmdMatrix => update(layoutLib.recenterLayout(store, hmdMatrix)),
    // Open panels the laser pointer can hit (vrPointer.js). The alert pop-up isn't clickable.
    hitTargets () {
      const panels = layoutLib.currentLayout(store).panels
      const out = []
      for (const [id, entry] of live) {
        const cfg = panels[id]
        if (!cfg || entry.surface.isDestroyed()) continue
        out.push({ id, anchor: cfg.placement.anchor, matrix: cfg.placement.matrix, widthMeters: cfg.widthMeters, pxWidth: entry.panel.resWidth, pxHeight: entry.height, surface: entry.surface, grab: layoutMode && !!entry.panel.grabbable })
      }
      return out
    },
    // Which overlay handle belongs to which panel.
    panelForHandle: handle => { for (const [id, e] of live) if (e.handle === handle) return id; return null },
    surfaceFor: id => live.get(id)?.surface || null,
    pushFrames
  }
}

module.exports = { createVrPanelManager, FRAME_INTERVAL_MS }
