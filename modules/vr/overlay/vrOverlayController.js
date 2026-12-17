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
const SIM_KEY = 'vrOverlay.simulateControllers'
const CLICK_MS = 180
const CAPTURE_HOLD_MS = 450

const layoutLib = require('./vrLayout')
const { multiply, invertRigid, positionOf } = layoutLib
const IDENTITY = Object.freeze([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0])

function createVrOverlayController ({
  api, hud, joinAlerts, loadStore = () => null, saveStore = () => {},
  createManager = opts => require('./vrPanelManager').createVrPanelManager(opts),
  createBackend = a => require('./vrOverlayBackend').createOpenVrBackend(a),
  // Extra features that run while the overlay is on (the hand frame): (api, ctx) -> { start, stop }
  createServices = () => [],
  // SteamVR's own button bindings (vrBindings.js), when the user wants them.
  setUpInput = () => {},
  // Laser pointer (vrPointer.js): aim at a panel, pull the trigger to click it.
  createPointer = (a, opts) => require('./vrPointer').createVrPointer({ api: a, ...opts }),
  // Simulated controllers (vrSimulator.js) for testing without hardware.
  simulate = () => false,
  createSimulator = () => require('./vrSimulator').createControllerSimulator(),
  wrapApi = (a, sim) => require('./vrSimulator').withSimulatedControllers(a, sim),
  openSimWindow = null, // () -> { isSender(webContents), send(state), close() }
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
  let stopButton = null // extra Stop button on the wrist bar, for an add-on
  let vrApi = api   // api, or api with simulated controllers
  let pointer = null
  let sim = null
  let simWindow = null
  let lastPoint = null
  const simTimers = new Set()

  // Music/lyrics are only collected while something shows them.
  function updateDemand (state) {
    const open = state?.panels || {}
    hud.setExternalDemand({ music: !!(open.music?.open || open.tiles?.open), lyrics: !!open.lyrics?.open })
  }

  function teardown () {
    if (timer) { clearIntervalFn(timer); timer = null }
    for (const t of simTimers) clearTimeoutFn(t)
    simTimers.clear()
    if (pointer) { try { pointer.stop() } catch (_) {} pointer = null }
    if (simWindow) { try { simWindow.close() } catch (_) {} simWindow = null }
    sim = null; lastPoint = null
    if (card) { clearTimeoutFn(card.timer); card = null }
    for (const svc of services) { try { svc.stop() } catch (_) {} }
    services = []
    for (const off of unsubscribe) { try { off() } catch (_) {} }
    unsubscribe = []
    if (manager) { try { manager.stop() } catch (_) {} }
    manager = null; backend = null; vrApi = api
    try { hud.setExternalDemand({}) } catch (_) {}
    try { api.shutdown() } catch (_) {}
  }

  async function start () {
    if (manager || starting) return
    if (!api.isAvailable()) throw new Error('SteamVR does not appear to be installed.')
    starting = true
    try {
      api.init()
      vrApi = api
      let inputError = ''
      try { setUpInput(api) } catch (err) { inputError = `${err.message}. Using the standard buttons.` }
      if (simulate()) {
        sim = createSimulator()
        vrApi = wrapApi(api, sim)
        unsubscribe.push(sim.onChange(() => { try { vrApi.refresh?.() } catch (_) {} pushSimState() }))
      }
      const saved = layoutLib.normalizeStore(loadStore())
      if (saved.favorite && saved.favorite !== saved.current) saveStore(layoutLib.loadLayout(saved, saved.favorite))
      backend = createBackend(vrApi)
      manager = createManager({
        backend,
        loadStore,
        saveStore,
        getStopButton: () => stopButton,
        onStatus: s => { updateDemand(manager?.getState()); onStatus({ running: s.running, layout: s.layout, open: s.open, error: s.error }) }
      })
      manager.start()
      unsubscribe.push(hud.onBroadcast(data => manager?.broadcast(data)))
      unsubscribe.push(joinAlerts.onAlert(alert => manager?.showAlert(alert)))
      updateDemand(manager.getState())
      pointer = createPointer(vrApi, {
        getTargets: () => (manager ? manager.hitTargets() : []),
        onPoint: report => { lastPoint = report; pushSimState() },
        onMove: (id, matrix, done) => (manager ? manager.movePanel(id, matrix, done) : false),
        setIntervalFn,
        clearIntervalFn
      })
      pointer.start()
      services = createServices(vrApi, { getMainWindow: () => mainWindow, showCard, onError: err => onStatus({ running: true, error: err.message }) })
      for (const svc of services) svc.start()
      timer = setIntervalFn(() => { try { backend?.refreshAnchors() } catch (err) { onStatus({ running: true, error: err.message }) } }, ANCHOR_REFRESH_MS)
      if (sim && openSimWindow) simWindow = openSimWindow()
      onStatus({ running: true, simulated: !!sim, ...(inputError && { error: inputError }) })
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

  function headMatrix () {
    try {
      const p = vrApi.system.poses([vrApi.HMD_INDEX])[vrApi.HMD_INDEX]
      return p?.valid ? p.matrix : IDENTITY
    } catch (_) { return IDENTITY }
  }

  function simState () {
    return { hands: sim ? sim.snapshot() : null, pointer: lastPoint, panels: manager ? manager.hitTargets().map(t => t.id) : [] }
  }

  function pushSimState () {
    if (!simWindow || !sim) return
    try { simWindow.send(simState()) } catch (_) {}
  }

  function later (fn, ms) {
    const t = setTimeoutFn(() => { simTimers.delete(t); if (sim) fn() }, ms)
    simTimers.add(t)
  }

  // Centre of an open panel, in head space (for "aim at").
  function panelInHeadSpace (id) {
    const target = manager?.hitTargets().find(t => t.id === id)
    if (!target) return null
    let base = IDENTITY
    if (target.anchor === 'head') base = headMatrix()
    else if (target.anchor !== 'world') {
      const index = vrApi.system.controllerIndex(target.anchor)
      const pose = index != null ? vrApi.system.poses([index])[index] : null
      if (!pose?.valid) return null
      base = pose.matrix
    }
    return positionOf(multiply(invertRigid(headMatrix()), multiply(base, target.matrix)))
  }

  // Requests from the simulator window (main.js 'vr:sim'); only that window may send them.
  function handleSim (sender, request = {}) {
    if (!sim || !simWindow || !simWindow.isSender(sender)) return { ok: false, error: 'The controller simulator is not running.' }
    const hands = ['left', 'right']
    const hand = hands.includes(request.hand) ? request.hand : null
    switch (request.op) {
      case 'state': break
      case 'preset': if (!sim.preset(request.name)) return { ok: false, error: 'Unknown pose.' }; break
      case 'set': {
        if (!hand) return { ok: false, error: 'Pick a hand.' }
        const p = request.patch || {}
        const patch = {}
        if (p.trigger !== undefined) patch.trigger = p.trigger
        if (Array.isArray(p.position)) patch.position = p.position.slice(0, 3)
        if (Array.isArray(p.rotation)) patch.rotation = p.rotation.slice(0, 3)
        sim.set(hand, patch)
        break
      }
      case 'nudge':
        if (!hand) return { ok: false, error: 'Pick a hand.' }
        sim.nudge(hand, { move: Array.isArray(request.move) ? request.move.slice(0, 3) : undefined, turn: Array.isArray(request.turn) ? request.turn.slice(0, 3) : undefined })
        break
      case 'aim': {
        if (!hand) return { ok: false, error: 'Pick a hand.' }
        const at = panelInHeadSpace(String(request.panel || ''))
        if (!at) return { ok: false, error: 'That panel is not open.' }
        sim.aim(hand, at)
        break
      }
      case 'click':
        if (!hand) return { ok: false, error: 'Pick a hand.' }
        sim.set(hand, { trigger: 1 })
        later(() => sim.set(hand, { trigger: 0 }), CLICK_MS)
        break
      case 'capture':
        // Hold both triggers (the hand frame starts), then let go of one: capture.
        sim.set('left', { trigger: 1 }); sim.set('right', { trigger: 1 })
        later(() => sim.set('right', { trigger: 0 }), CAPTURE_HOLD_MS)
        later(() => sim.set('left', { trigger: 0 }), CAPTURE_HOLD_MS + 150)
        break
      case 'recenter':
        manager?.recenter(headMatrix())
        break
      default: return { ok: false, error: 'Unknown request.' }
    }
    return { ok: true, state: simState() }
  }

  // Layouts, edited from the app's window: the running overlay changes at once, otherwise the
  // saved layouts are changed for the next start.
  const LAYOUT_OPS = {
    open: (s, r) => layoutLib.setPanelOpen(s, r.id, r.on === true),
    width: (s, r) => layoutLib.setPanelWidth(s, r.id, r.width),
    saveAs: (s, r) => layoutLib.saveLayoutAs(s, r.name),
    load: (s, r) => layoutLib.loadLayout(s, r.name),
    delete: (s, r) => layoutLib.deleteLayout(s, r.name),
    favorite: (s, r) => layoutLib.setFavorite(s, r.name),
    reset: s => layoutLib.resetLayout(s)
  }
  const MANAGER_OPS = {
    open: (m, r) => m.setPanelOpen(r.id, r.on === true),
    width: (m, r) => m.setPanelWidth(r.id, r.width),
    saveAs: (m, r) => m.saveLayoutAs(r.name),
    load: (m, r) => m.loadLayout(r.name),
    delete: (m, r) => m.deleteLayout(r.name),
    favorite: (m, r) => m.setFavorite(r.name),
    reset: m => m.resetLayout(),
    recenter: m => m.recenter(headMatrix())
  }
  function layout (request = {}) {
    const op = String(request.op || 'get')
    try {
      if (op !== 'get') {
        const ops = manager ? MANAGER_OPS : LAYOUT_OPS
        if (!Object.hasOwn(ops, op)) return { ok: false, error: op === 'recenter' ? 'Start the VR overlay first.' : 'Unknown request.' }
        if (manager) ops[op](manager, request)
        else saveStore(ops[op](layoutLib.normalizeStore(loadStore()), request))
      }
      const store = layoutLib.normalizeStore(loadStore())
      const panels = layoutLib.currentLayout(store).panels
      return {
        ok: true,
        running: !!manager,
        current: store.current,
        favorite: store.favorite,
        layouts: Object.keys(store.layouts),
        widthRange: layoutLib.WIDTH_RANGE,
        panels: layoutLib.PANELS.filter(p => p.id !== 'wrist').map(p => ({ id: p.id, title: p.title, open: panels[p.id].open, width: panels[p.id].widthMeters }))
      }
    } catch (err) { return { ok: false, error: err.message } }
  }

  function stop () {
    const was = !!manager
    teardown()
    if (was) onStatus({ running: false })
  }

  return {
    init (win, statusCb) { mainWindow = win || null; if (typeof statusCb === 'function') onStatus = statusCb },
    showCard,
    setStopButton (callback) { stopButton = callback || null; manager?.sendWristState() },
    resetPlayspace () { for (const svc of services) svc.resetPlayspace?.() },
    layout,
    handleSim,
    isSimulated: () => !!sim,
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
  const { translate, fill } = require('../../i18n/pageText')
  const tl = (text, values) => fill(translate(require('../../i18n/i18n').getPhrases(settings.get('uiLanguage', 'en')), text), values)
  return createHandsFrameService({
    api,
    getSettings: () => normalizeFrameSettings(settings.get('handsFrame', null)),
    capture: async rect => {
      const { image, foundVrchat, fallback } = await captureVrchatRegion(rect, { desktopCapturer, screen, readGameWindow })
      return { dataUrl: image.toDataURL(), foundVrchat, fallback }
    },
    sendShot: ({ mode, image }) => {
      const win = ctx.getMainWindow()
      if (!win || win.isDestroyed()) return
      win.webContents.send('handsFrame:shot', { mode, dataUrl: image.dataUrl, picturesDir: app.getPath('pictures'), source: 'vr' })
      ctx.showCard({ title: tl('📸 Framed'), name: tl('Working on it…'), detail: image.fallback ? tl('Used your screen: {why}', { why: tl(image.fallback) }) : '' })
    },
    onError: ctx.onError,
    onShotFailed: err => ctx.showCard({ title: tl('⚠ No picture taken'), name: tl(err.message), detail: '' })
  })
}

function createPlayspace (api, ctx, settings) {
  const shift = require('../playspaceShift').createPlayspaceShift({
    api,
    getSettings: () => ({ enabled: settings.get('playspaceShift.enabled', false) === true, vertical: settings.get('playspaceShift.vertical', true) !== false }),
    onError: ctx.onError
  })
  return { start: () => shift.start(), stop: () => shift.stop(), resetPlayspace: () => shift.reset() }
}

// The desktop window for simulated controllers (vrSimulator.html).
function openSimWindow () {
  const path = require('path')
  const { BrowserWindow } = require('electron')
  const win = new BrowserWindow({
    width: 470,
    height: 560,
    title: 'KitsuNexus VR controller simulator',
    autoHideMenuBar: true,
    backgroundColor: '#0d1517',
    webPreferences: { preload: path.join(__dirname, 'vrSimulatorPreload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  })
  win.loadFile(path.join(__dirname, 'vrSimulator.html'))
  return {
    isSender: sender => !win.isDestroyed() && win.webContents === sender,
    send: state => { if (!win.isDestroyed()) win.webContents.send('vr:sim-state', state) },
    close: () => { if (!win.isDestroyed()) win.close() }
  }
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
    createServices: (api, ctx) => [createHandsFrame(api, ctx, settings), createPlayspace(api, ctx, settings)],
    setUpInput: api => {
      if (settings.get('vrOverlay.steamvrBindings', false) !== true) return
      const bindings = require('./vrBindings')
      api.useBindings(bindings.writeManifest(require('path').join(require('electron').app.getPath('userData'), 'steamvr-input')), bindings)
    },
    simulate: () => !!settings.get(SIM_KEY, false),
    openSimWindow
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
  setStopButton: callback => get().setStopButton(callback),
  layout: request => get().layout(request),
  resetPlayspace: () => get().resetPlayspace(),
  handleSim: (...a) => get().handleSim(...a),
  getState: () => get().getState()
}
