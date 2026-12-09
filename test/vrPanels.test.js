'use strict'
// VR overlay phase 1: placement maths, saved layouts, and the panel manager with a
// fake SteamVR backend and fake off-screen pages (nothing native is loaded).

const { test } = require('node:test')
const assert = require('node:assert/strict')
const L = require('../modules/vr/overlay/vrLayout')
const { createVrPanelManager } = require('../modules/vr/overlay/vrPanelManager')

const near = (a, b, msg) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${msg}: [${a}] vs [${b}]`))
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]

test('pose matrix: identity, translation, and yaw turning the panel face (+Z)', () => {
  near(L.matrixFromPose(), IDENTITY, 'identity')
  near(L.positionOf(L.matrixFromPose([1, 2, 3])), [1, 2, 3], 'position')
  const m = L.matrixFromPose([0, 0, 0], [0, 90, 0])
  near([m[2], m[6], m[10]], [1, 0, 0], 'yaw 90 turns +Z to +X')
})

test('rigid inverse and multiply round-trip', () => {
  const m = L.matrixFromPose([0.3, 1.2, -0.7], [20, -35, 10])
  near(L.multiply(m, L.invertRigid(m)), IDENTITY, 'm * inv(m)')
})

test('grab-to-move keeps the panel at the same offset from the controller', () => {
  const panel = L.matrixFromPose([0, 1.2, -1], [0, 0, 0])
  const atGrab = L.matrixFromPose([0.2, 1, -0.3], [0, 10, 0])
  const offset = L.grabOffset(atGrab, panel)
  near(L.followGrab(atGrab, offset), panel, 'no movement, no change')
  const moved = L.matrixFromPose([0.7, 1, -0.3], [0, 10, 0]) // hand moved 0.5 m right
  near(L.positionOf(L.followGrab(moved, offset)), [0.5, 1.2, -1], 'panel moved with the hand')
})

test('default arc panels face the user', () => {
  for (const id of ['alerts', 'players', 'music']) {
    const m = L.defaultPlacement(id).matrix
    const pos = L.positionOf(m); const facing = [m[2], m[6], m[10]]
    const toUser = [-pos[0], 0, -pos[2]]; const len = Math.hypot(...toUser)
    near(facing, toUser.map(v => v / len), `${id} faces origin`)
  }
  assert.equal(L.defaultPlacement('wrist').anchor, 'left')
})

test('layout store: junk falls back to a Default layout with wrist + alerts open', () => {
  const s = L.normalizeStore({ layouts: { '': 5 }, current: 'nope' })
  assert.deepEqual(Object.keys(s.layouts), ['Default'])
  const panels = L.currentLayout(s).panels
  assert.equal(panels.wrist.open, true)
  assert.equal(panels.alerts.open, true)
  assert.equal(panels.players.open, false)
})

test('layout store: save as, load, favourite, delete, wrist cannot close', () => {
  let s = L.normalizeStore(null)
  s = L.setPanelOpen(s, 'music', true)
  s = L.saveLayoutAs(s, '  Music setup  ')
  assert.equal(s.current, 'Music setup')
  s = L.loadLayout(s, 'Default')
  s = L.setPanelOpen(s, 'music', false)
  assert.equal(L.currentLayout(L.loadLayout(s, 'Music setup')).panels.music.open, true, 'saved copy unchanged')
  s = L.setFavorite(s, 'Music setup')
  s = L.deleteLayout(s, 'Music setup')
  assert.equal(s.favorite, null)
  assert.throws(() => L.deleteLayout(s, 'Default'), /at least one/)
  assert.equal(L.currentLayout(L.setPanelOpen(s, 'wrist', false)).panels.wrist.open, true)
})

function fakes () {
  const calls = []
  let nextHandle = 1
  const backend = {
    createOverlay: (key) => { calls.push(['create', key]); return nextHandle++ },
    destroyOverlay: h => calls.push(['destroy', h]),
    setWidth: (h, m) => calls.push(['width', h, m]),
    setTransform: (h, anchor) => calls.push(['transform', h, anchor]),
    show: h => calls.push(['show', h]),
    hide: h => calls.push(['hide', h]),
    setFrame: (h, img) => calls.push(['frame', h, img])
  }
  const surfaces = []
  const createSurface = panel => {
    const handlers = {}; const sent = []
    let destroyed = false
    const s = { panel, sent, handlers, sizes: [], setContentSize (w, h) { this.sizes.push([w, h]) }, isDestroyed: () => destroyed, destroy: () => { destroyed = true }, webContents: { on: (ev, cb) => { (handlers[ev] ||= []).push(cb) }, send: (ch, d) => sent.push([ch, d]) } }
    s.emit = (ev, ...args) => (handlers[ev] || []).forEach(cb => cb(...args))
    surfaces.push(s)
    return s
  }
  let saved = null
  const manager = createVrPanelManager({ backend, createSurface, saveStore: s => { saved = s }, setIntervalFn: () => 1, clearIntervalFn: () => {} })
  return { manager, calls, surfaces, saved: () => saved }
}

test('manager opens the layout\'s panels, toggles, and pushes frames only after a repaint', () => {
  const { manager, calls, surfaces, saved } = fakes()
  manager.start()
  assert.deepEqual(surfaces.map(s => s.panel.id), ['wrist', 'alerts'])
  assert.ok(calls.some(c => c[0] === 'transform' && c[2] === 'left'), 'wrist anchored to the left hand')

  manager.pushFrames()
  assert.equal(calls.filter(c => c[0] === 'frame').length, 0, 'nothing painted yet')
  surfaces[1].emit('paint', {}, {}, 'IMG')
  manager.pushFrames(); manager.pushFrames()
  assert.equal(calls.filter(c => c[0] === 'frame').length, 1, 'one repaint, one push')

  manager.togglePanel('players')
  assert.equal(surfaces[2].panel.id, 'players')
  assert.equal(L.currentLayout(saved()).panels.players.open, true, 'persisted')
  manager.togglePanel('players')
  assert.equal(surfaces[2].isDestroyed(), true)

  manager.broadcast({ heart: '80 BPM' })
  assert.deepEqual(surfaces[1].sent.at(-1), ['kitsunexus:hud-data', { heart: '80 BPM' }])
  manager.stop()
  assert.ok(surfaces.every(s => s.isDestroyed()))
})

test('join alerts (staff, blocked player, safety) pop up in VR and hide with the desktop alert', () => {
  const { manager, calls, surfaces } = fakes()
  manager.showAlert({ kind: 'join-safety', title: 'Staff joined' })
  assert.equal(surfaces.length, 0, 'ignored while the VR overlay is off')
  manager.start()
  const alert = { kind: 'join-safety', title: 'Blocked player joined', name: 'Someone', detail: '', severity: '' }
  manager.showAlert(alert)
  const page = surfaces.at(-1)
  assert.equal(page.panel.id, 'joinAlert')
  page.emit('did-finish-load')
  assert.deepEqual(page.sent, [['join-alert:show', alert]])
  const handle = calls.filter(c => c[0] === 'create').length
  assert.ok(calls.some(c => c[0] === 'transform' && c[1] === handle && c[2] === 'head'), 'in front of your face')
  page.emit('paint', {}, {}, 'ALERT')
  manager.pushFrames()
  assert.ok(calls.some(c => c[0] === 'frame' && c[1] === handle))
  manager.showAlert(null)
  assert.equal(page.isDestroyed(), true)
  assert.ok(calls.some(c => c[0] === 'destroy' && c[1] === handle))
})

test('wrist bar: gets state on load, toggles panels, layout mode, cycles layouts; other pages are refused', () => {
  const { manager, surfaces } = fakes()
  manager.saveLayoutAs('Chill')
  manager.loadLayout('Default')
  manager.start()
  const wrist = surfaces.find(s => s.panel.id === 'wrist')
  const alerts = surfaces.find(s => s.panel.id === 'alerts')
  wrist.emit('did-finish-load')
  const first = wrist.sent.find(m => m[0] === 'vr:wrist-state')[1]
  assert.equal(first.layout, 'Default')
  assert.deepEqual(first.layouts, ['Default', 'Chill'])
  assert.equal(first.panels.find(p => p.id === 'alerts').open, true)

  assert.equal(manager.handleWristAction(alerts.webContents, { op: 'toggle', id: 'music' }).ok, false, 'only the wrist page may act')
  assert.equal(manager.handleWristAction({}, { op: 'toggle', id: 'music' }).ok, false)

  const r = manager.handleWristAction(wrist.webContents, { op: 'toggle', id: 'music' })
  assert.equal(r.ok, true)
  assert.ok(surfaces.some(s => s.panel.id === 'music' && !s.isDestroyed()), 'music panel opened')
  assert.equal(wrist.sent.at(-1)[1].panels.find(p => p.id === 'music').open, true, 'wrist told about it')

  assert.equal(manager.handleWristAction(wrist.webContents, { op: 'layoutMode', on: true }).state.layoutMode, true)
  assert.equal(manager.handleWristAction(wrist.webContents, { op: 'cycleLayout', step: 1 }).state.layout, 'Chill')
  assert.equal(manager.handleWristAction(wrist.webContents, { op: 'cycleLayout', step: 1 }).state.layout, 'Default', 'wraps around')
  assert.equal(manager.handleWristAction(wrist.webContents, { op: 'toggle', id: 'wrist' }).ok, false, 'wrist cannot close itself')
  manager.stop()
  assert.equal(manager.getState().layoutMode, false, 'layout mode ends with the overlay')
})

test('panels fit their content height within limits; the wrist bar keeps its size', () => {
  const { manager, surfaces } = fakes()
  manager.start()
  const alerts = surfaces.find(s => s.panel.id === 'alerts')
  const wrist = surfaces.find(s => s.panel.id === 'wrist')
  assert.equal(manager.handlePanelSize(alerts.webContents, { height: 300.4 }), true)
  assert.deepEqual(alerts.sizes.at(-1), [520, 300], 'width kept, height fitted')
  assert.equal(manager.handlePanelSize(alerts.webContents, { height: 300 }), false, 'no change, no resize')
  manager.handlePanelSize(alerts.webContents, { height: 5000 })
  assert.deepEqual(alerts.sizes.at(-1), [520, 460], 'capped at the manifest height')
  manager.handlePanelSize(alerts.webContents, { height: 3 })
  assert.deepEqual(alerts.sizes.at(-1), [520, 260], 'list panels keep their minimum height')
  assert.equal(manager.handlePanelSize(wrist.webContents, { height: 50 }), false)
  assert.equal(manager.handlePanelSize({}, { height: 200 }), false, 'unknown page ignored')
})
