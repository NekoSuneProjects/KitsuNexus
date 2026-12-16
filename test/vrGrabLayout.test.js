'use strict'
// Moving VR panels with a controller, and saved layouts edited from the app window.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createVrPointer } = require('../modules/vr/overlay/vrPointer')
const { createVrPanelManager } = require('../modules/vr/overlay/vrPanelManager')
const { createVrOverlayController } = require('../modules/vr/overlay/vrOverlayController')
const layout = require('../modules/vr/overlay/vrLayout')

const at = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]
const close = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9)

function fakeApi () {
  const poses = { 0: { valid: true, matrix: at(0, 1.6, 0) } }; const triggers = {}; const buzz = []
  return {
    HMD_INDEX: 0, poses, triggers, buzz,
    overlay: { create: () => 1, destroy () {}, show () {}, hide () {}, setSortOrder () {}, setWidth () {}, setImage () {}, setTransformAbsolute () {}, setTransformDeviceRelative () {} },
    system: { controllerIndex: h => ({ left: 3, right: 4 })[h], poses: is => Object.fromEntries(is.map(i => [i, poses[i] || { valid: false }])), trigger: i => triggers[i] || 0, haptic: i => buzz.push(i) }
  }
}

test('in Move mode the trigger carries a panel with the hand and never clicks it', () => {
  const api = fakeApi(); const events = []; const moves = []
  api.poses[4] = { valid: true, matrix: at(0, 1.2, 0) }
  const target = { id: 'music', anchor: 'world', matrix: at(0, 1.2, -1), widthMeters: 0.5, pxWidth: 500, pxHeight: 200, grab: true, surface: { isDestroyed: () => false, webContents: { sendInputEvent: e => events.push(e.type) } } }
  const p = createVrPointer({ api, getTargets: () => [target], onMove: (id, m, done) => { moves.push([id, m, done]); return true }, setIntervalFn: () => 1, clearIntervalFn () {} })
  p.tick()
  api.triggers[4] = 1; p.tick()
  assert.deepEqual(api.buzz, [4], 'you feel the grab')
  api.poses[4] = { valid: true, matrix: at(0.3, 1.5, 0.1) }; p.tick()
  assert.ok(close(moves.at(-1)[1], at(0.3, 1.5, -0.9)), 'moved as far as the hand did')
  assert.equal(moves.at(-1)[2], false)
  api.poses[4] = { valid: false }; p.tick()
  assert.ok(close(moves.at(-1)[1], at(0.3, 1.5, -0.9)), 'tracking lost: stays put')
  api.triggers[4] = 0; p.tick()
  assert.equal(moves.at(-1)[2], true, 'let go')
  const n = moves.length; p.tick(); assert.equal(moves.length, n)
  assert.ok(!events.includes('mouseDown'))
})

test('a moved panel is saved when let go, and only in Move mode', () => {
  let store = null; let saves = 0; const placed = []
  let h = 0; const pages = []
  const backend = new Proxy({ createOverlay: () => ++h, setTransform: (handle, anchor, m) => placed.push([anchor, m]), isAvailable: () => true }, { get: (t, k) => k in t ? t[k] : () => true })
  const surface = panel => { const s = ({ isDestroyed: () => false, destroy () {}, close () {}, webContents: { on () {}, send () {}, setFrameRate () {}, invalidate () {}, isDestroyed: () => false, startPainting () {}, stopPainting () {} }, on () {}, once () {}, loadFile: () => Promise.resolve(), setSize () {}, setContentSize () {}, getContentSize: () => [500, 200] }); pages.push([panel, s]); return s }
  const m = createVrPanelManager({ backend, createSurface: surface, loadStore: () => store, saveStore: s => { store = s; saves++ }, setIntervalFn: () => 1, clearIntervalFn () {} })
  m.start()
  m.setPanelOpen('music', true)
  assert.equal(m.movePanel('music', at(1, 1, -1), false), false, 'not in Move mode')
  const wrist = pages.find(([p]) => p?.id === 'wrist')[1]
  assert.equal(m.handleWristAction(wrist.webContents, { op: 'layoutMode', on: true }).ok, true)
  assert.ok(m.hitTargets().find(t => t.id === 'music').grab)
  const before = saves
  assert.equal(m.movePanel('music', at(1, 1, -1), false), true)
  assert.equal(saves, before, 'not written to disk while moving')
  m.movePanel('music', at(1, 1.1, -1), true)
  assert.equal(saves, before + 1)
  assert.deepEqual(layout.currentLayout(store).panels.music.placement, { anchor: 'world', matrix: at(1, 1.1, -1) })
  m.stop()
})

test('layouts can be saved, switched, resized and deleted while the overlay is off', () => {
  let store = null
  const c = createVrOverlayController({ api: fakeApi(), loadStore: () => store, saveStore: s => { store = s } })
  assert.equal(c.layout().current, 'Default')
  assert.equal(c.layout({ op: 'saveAs', name: 'Dancing' }).current, 'Dancing')
  const r = c.layout({ op: 'width', id: 'music', width: 99 })
  assert.equal(r.panels.find(p => p.id === 'music').width, layout.WIDTH_RANGE[1], 'kept in range')
  c.layout({ op: 'open', id: 'lyrics', on: true })
  assert.notEqual(c.layout({ op: 'load', name: 'Default' }).panels.find(p => p.id === 'music').width, layout.WIDTH_RANGE[1])
  assert.equal(c.layout({ op: 'favorite', name: 'Dancing' }).favorite, 'Dancing')
  assert.deepEqual(c.layout({ op: 'delete', name: 'Dancing' }).layouts, ['Default'])
  for (const bad of [{ op: 'delete', name: 'Default' }, { op: 'load', name: 'nope' }, { op: 'constructor' }, { op: 'recenter' }]) assert.equal(c.layout(bad).ok, false, JSON.stringify(bad))
})
