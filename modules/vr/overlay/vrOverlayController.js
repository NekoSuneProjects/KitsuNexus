'use strict'
// "Start VR overlay": connects to SteamVR and runs the panel overlay (wrist bar,
// Activity, Players, Now Playing, Lyrics, Heart Rate, Stats) plus VR join alerts.
// MAIN process. Replaces the old single mirror overlay (PNG written to disk and
// re-read by SteamVR twice a second).
//
// Pieces: openvrApi (SteamVR bindings) -> vrOverlayBackend (anchors, pixels) ->
// vrPanelManager (pages, layouts, frames). Live data comes from the desktop HUD's
// broadcast; alerts from joinAlertWindow, so desktop and VR show the same thing.

const ANCHOR_REFRESH_MS = 1000
const CARD_MS = 20000 // matches the alert card's own "closes after 20 seconds"
const STORE_KEY = 'vrOverlay.layouts'

function createVrOverlayController ({
  api, hud, joinAlerts, loadStore = () => null, saveStore = () => {},
  createManager = opts => require('./vrPanelManager').createVrPanelManager(opts),
  createBackend = a => require('./vrOverlayBackend').createOpenVrBackend(a),
  // Extra features that run while the overlay is on (the hand frame): (api, ctx) -> { start, stop }
  createServices = () => [],
  setTimeoutFn = setTimeout, clearTimeoutFn = clearTimeout,
  setIntervalFn = setInterval, clearIntervalFn = clearInterval
} = {}) {
  let onStatus = () => {}
  let manager = null
  let backend = null
  let timer = null
  let unsubscribe = []
  let starting = false
  let services = []
  let mainWindow = null
  let card = null // { timer, payload }

  // Music/lyrics are only collected while something shows them.
  function updateDemand (state) {
    const open = state?.panels || {}
    hud.setExternalDemand({ music: !!(open.music?.open || open.tiles?.open), lyrics: !!open.lyrics?.open })
  }

  function teardown () {
    if (timer) { clearIntervalFn(timer); timer = null }
    if (card) { clearTimeoutFn(card.timer); card = null }
    for (const svc of services) { try { svc.stop() } catch (_) {} }
    services = []
    for (const off of unsubscribe) { try { off() } catch (_) {} }
    unsubscribe = []
    if (manager) { try { manager.stop() } catch (_) {} }
    manager = null; backend = null
    try { hud.setExternalDemand({}) } catch (_) {}
    try { api.shutdown() } catch (_) {}
  }

  async function start () {
    if (manager || starting) return
    if (!api.isAvailable()) throw new Error('SteamVR does not appear to be installed.')
    starting = true
    try {
      api.init()
      backend = createBackend(api)
      manager = createManager({
        backend,
        loadStore,
        saveStore,
        onStatus: s => { updateDemand(manager?.getState()); onStatus({ running: s.running, layout: s.layout, open: s.open, error: s.error }) }
      })
      manager.start()
      unsubscribe.push(hud.onBroadcast(data => manager?.broadcast(data)))
      unsubscribe.push(joinAlerts.onAlert(alert => manager?.showAlert(alert)))
      updateDemand(manager.getState())
      services = createServices(api, { getMainWindow: () => mainWindow, showCard, onError: err => onStatus({ running: true, error: err.message }) })
      for (const svc of services) svc.start()
      timer = setIntervalFn(() => { try { backend?.refreshAnchors() } catch (err) { onStatus({ running: true, error: err.message }) } }, ANCHOR_REFRESH_MS)
      onStatus({ running: true })
    } catch (err) {
      teardown()
      throw err
    } finally {
      starting = false
    }
  }

  // A result card (hand frame) in front of you, using the alert pop-up.
  function showCard (payload) {
    if (!manager) return false
    if (card) clearTimeoutFn(card.timer)
    const shown = { kind: 'handsFrame', severity: '', ...payload }
    manager.showAlert(shown)
    card = { payload: shown, timer: setTimeoutFn(() => { if (card?.payload === shown) { manager?.showAlert(null); card = null } }, CARD_MS) }
    return true
  }

  function stop () {
    const was = !!manager
    teardown()
    if (was) onStatus({ running: false })
  }

  return {
    init (win, statusCb) { mainWindow = win || null; if (typeof statusCb === 'function') onStatus = statusCb },
    showCard,
    start,
    stop,
    isRunning: () => !!manager?.isRunning(),
    isAvailable: () => api.isAvailable(),
    // IPC from the VR pages (registered in main.js).
    handleWristAction: (sender, request) => manager ? manager.handleWristAction(sender, request) : { ok: false, error: 'VR overlay is not running' },
    handlePanelSize: (sender, size) => manager ? manager.handlePanelSize(sender, size) : false,
    getState: () => manager ? manager.getState() : null
  }
}

// Hand frame (modules/vr/handsFrame): pictures go to the main window's page, which runs
// the chosen mode and sends a result card back (main.js 'handsFrame:result').
function createHandsFrame (api, ctx, settings) {
  const { app, desktopCapturer, screen } = require('electron')
  const { createHandsFrameService, captureVrchatRegion } = require('../handsFrame/handsFrameService')
  const { normalizeFrameSettings } = require('../handsFrame/frameModes')
  let reader = null
  const readGameWindow = () => {
    if (process.platform !== 'win32') return null
    try { reader ||= require('./gameWindow').createReader(); return reader([], true) } catch (_) { return null }
  }
  return createHandsFrameService({
    api,
    getSettings: () => normalizeFrameSettings(settings.get('handsFrame', null)),
    capture: async rect => {
      const { image, foundVrchat } = await captureVrchatRegion(rect, { desktopCapturer, screen, readGameWindow })
      return { dataUrl: image.toDataURL(), foundVrchat }
    },
    sendShot: ({ mode, image }) => {
      const win = ctx.getMainWindow()
      if (!win || win.isDestroyed()) return
      win.webContents.send('handsFrame:shot', { mode, dataUrl: image.dataUrl, picturesDir: app.getPath('pictures'), source: 'vr' })
      ctx.showCard({ title: '📸 Framed', name: 'Working on it…', detail: '' })
    },
    onError: ctx.onError
  })
}

// The app's instance. Requires are lazy-safe: openvrApi loads koffi only on start.
function createDefault () {
  const settings = require('../../../settings')
  return createVrOverlayController({
    api: require('./openvrApi'),
    hud: require('./hudWindow'),
    joinAlerts: require('./joinAlertWindow'),
    loadStore: () => settings.get(STORE_KEY, null),
    saveStore: store => settings.set(STORE_KEY, store),
    createServices: (api, ctx) => [createHandsFrame(api, ctx, settings)]
  })
}

let instance = null
const get = () => instance || (instance = createDefault())

module.exports = {
  createVrOverlayController,
  init: (...a) => get().init(...a),
  start: (...a) => get().start(...a),
  stop: (...a) => get().stop(...a),
  isRunning: () => get().isRunning(),
  isAvailable: () => get().isAvailable(),
  handleWristAction: (...a) => get().handleWristAction(...a),
  handlePanelSize: (...a) => get().handlePanelSize(...a),
  showCard: card => get().showCard(card),
  getState: () => get().getState()
}
