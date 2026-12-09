'use strict'
// Laser pointer maths, simulated controllers and "bring panels in front of me",
// all without SteamVR.

const { test } = require('node:test')
const assert = require('node:assert/strict')
const { hitPanel, pickTarget, rayFrom, createVrPointer, dotImage } = require('../modules/vr/overlay/vrPointer')
const { createControllerSimulator, withSimulatedControllers, aimRotation, SIM_INDEX } = require('../modules/vr/overlay/vrSimulator')
const layout = require('../modules/vr/overlay/vrLayout')
const { createVrOverlayController } = require('../modules/vr/overlay/vrOverlayController')

const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]
const at = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]
const close = (a, b, eps = 1e-6) => Math.abs(a - b) < eps

test('pointer: a ray straight at a panel hits its centre pixel; misses and backwards rays do not', () => {
  const panel = at(0, 1, -1) // 1 m ahead, facing you
  const ray = rayFrom(at(0, 1, 0)) // controller pointing along -Z
  const hit = hitPanel(ray, panel, 0.5, 500, 250)
  assert.ok(hit)
  assert.ok(close(hit.distance, 1))
  assert.deepEqual([hit.x, hit.y], [250, 125])
  // 0.2 m right and 0.05 m up of the centre: u = 0.9, v = 0.5 - 0.05/0.25 = 0.3
  const off = hitPanel(rayFrom(at(0.2, 1.05, 0)), panel, 0.5, 500, 250)
  assert.deepEqual([off.x, off.y], [450, 75])
  assert.equal(hitPanel(rayFrom(at(0.3, 1, 0)), panel, 0.5, 500, 250), null, 'past the right edge')
  assert.equal(hitPanel(rayFrom(at(0, 1, -2)), panel, 0.5, 500, 250), null, 'panel is behind the controller')
  assert.equal(hitPanel(rayFrom(at(0, 1, 9)), panel, 0.5, 500, 250), null, 'too far away')
})

test('pointer: turned panels and the nearest panel wins', () => {
  // Panel 1 m to the left, turned to face the origin (yaw +90: its front faces +X).
  const left = layout.matrixFromPose([-1, 1, 0], [0, 90, 0])
  const aimLeft = layout.matrixFromPose([0, 1, 0], [0, 90, 0]) // -Z turned to point at -X
  const hit = hitPanel(rayFrom(aimLeft), left, 0.4, 400, 200)
  assert.ok(hit); assert.deepEqual([hit.x, hit.y], [200, 100])
  const near = { id: 'near', world: at(0, 1, -0.5), widthMeters: 0.4, pxWidth: 400, pxHeight: 400 }
  const far = { id: 'far', world: at(0, 1, -1.5), widthMeters: 1, pxWidth: 400, pxHeight: 400 }
  assert.equal(pickTarget(rayFrom(at(0, 1, 0)), [far, near]).target.id, 'near')
  assert.equal(dotImage(8).length, 8 * 8 * 4)
})

function fakeApi () {
  const calls = []
  let next = 1
  const triggers = {}
  const poses = { 0: { valid: true, matrix: at(0, 1.6, 0) } }
  return {
    calls,
    triggers,
    poses,
    HMD_INDEX: 0,
    overlay: {
      create: key => { calls.push(['create', key]); return next++ },
      destroy: h => calls.push(['destroy', h]),
      show: h => calls.push(['show', h]),
      hide: h => calls.push(['hide', h]),
      setWidth: () => {},
      setSortOrder: () => {},
      setImage: () => {},
      setTransformAbsolute: (h, m) => calls.push(['abs', h, m]),
      setTransformDeviceRelative: (h, d, m) => calls.push(['rel', h, d, m])
    },
    system: {
      controllerIndex: hand => ({ left: 3, right: 4 })[hand],
      poses: indices => Object.fromEntries(indices.map(i => [i, poses[i] || { valid: false }])),
      trigger: i => triggers[i] || 0,
      haptic: i => calls.push(['haptic', i])
    }
  }
}

function fakeSurface () {
  const events = []
  return { events, isDestroyed: () => false, webContents: { sendInputEvent: e => events.push(e) } }
}

test('pointer service: move, then trigger down/up clicks the page under the ray, and the dot follows', () => {
  const api = fakeApi()
  api.poses[4] = { valid: true, matrix: at(0, 1.2, 0) } // right hand, pointing ahead
  const surface = fakeSurface()
  const targets = [{ id: 'music', anchor: 'world', matrix: at(0, 1.2, -1), widthMeters: 0.5, pxWidth: 500, pxHeight: 200, surface }]
  const reports = []
  const p = createVrPointer({ api, getTargets: () => targets, onPoint: r => reports.push(r), setIntervalFn: () => 1, clearIntervalFn: () => {} })
  p.tick()
  assert.deepEqual(surface.events.map(e => e.type), ['mouseMove'])
  assert.ok(api.calls.some(c => c[0] === 'show'), 'dot shown')
  api.triggers[4] = 1; p.tick()
  api.triggers[4] = 0; p.tick()
  assert.deepEqual(surface.events.map(e => e.type), ['mouseMove', 'mouseDown', 'mouseUp'])
  assert.deepEqual([surface.events[1].x, surface.events[1].y], [250, 100])
  assert.deepEqual(reports[0].right, { panel: 'music', x: 250, y: 100 })
  // Both triggers held is the hand-frame gesture: no click.
  api.triggers[3] = 1; api.triggers[4] = 1; p.tick()
  assert.equal(surface.events.filter(e => e.type === 'mouseDown').length, 1)
  // A hand can't click a panel strapped to itself.
  api.triggers[3] = 0; api.triggers[4] = 0; p.tick()
  targets[0].anchor = 'right'; targets[0].matrix = at(0, 0, -1)
  api.triggers[4] = 1; p.tick()
  assert.equal(surface.events.filter(e => e.type === 'mouseDown').length, 1)
  p.stop()
  assert.ok(api.calls.some(c => c[0] === 'destroy'), 'dot removed on stop')
})

test('simulator: presets, nudges with limits, aiming, triggers', () => {
  const sim = createControllerSimulator()
  assert.equal(sim.preset('nope'), false)
  assert.equal(sim.preset('constructor'), false, 'no prototype keys')
  assert.equal(sim.preset('frame'), true)
  const s = sim.snapshot()
  assert.ok(s.left.position[1] > s.right.position[1], 'left hand on top')
  sim.nudge('right', { move: [5, 0, 0] })
  assert.equal(sim.snapshot().right.position[0], 1.5, 'clamped to 1.5 m')
  sim.set('left', { trigger: 7 })
  assert.equal(sim.trigger('left'), 1)
  sim.set('left', { rotation: [200, 400, 0] })
  assert.deepEqual(sim.snapshot().left.rotation.map(Math.round), [89, 40, 0])
  // Aiming: the simulated hand's -Z ends up pointing at the target.
  sim.set('right', { position: [0.2, -0.2, -0.2] })
  sim.aim('right', [-0.3, 0.1, -1])
  const m = sim.local('right')
  const dir = [-m[2], -m[6], -m[10]]
  const want = [-0.5, 0.3, -0.8]; const len = Math.hypot(...want)
  want.forEach((v, i) => assert.ok(close(dir[i], v / len, 1e-9)))
  assert.deepEqual(aimRotation([0, 0, 0], [0, 0, -1]).map(v => Math.round(v) + 0), [0, 0, 0])
})

test('simulator: the wrist preset puts the wrist bar in front of your eyes, facing you', () => {
  const sim = createControllerSimulator()
  sim.preset('wrist')
  const wrist = layout.multiply(sim.local('left'), layout.defaultPlacement('wrist').matrix)
  const [x, y, z] = layout.positionOf(wrist)
  assert.ok(Math.abs(x) < 0.1 && y < 0 && y > -0.2 && z < -0.25 && z > -0.5, `wrist bar at ${[x, y, z]}`)
  assert.ok(wrist[10] > 0.99, 'facing the viewer (+Z)')
  // And the right hand's ray hits it.
  const hit = hitPanel(rayFrom(sim.local('right')), wrist, 0.22, 480, 160)
  assert.ok(hit, 'right hand points at the wrist bar')
})

test('simulated api: fake controllers, hand panels follow the hand, real calls pass through', () => {
  const api = fakeApi()
  const sim = createControllerSimulator()
  const v = withSimulatedControllers(api, sim)
  assert.equal(v.system.controllerIndex('left'), SIM_INDEX.left)
  const p = v.system.poses([0, SIM_INDEX.right])
  assert.equal(p[0].matrix[7], 1.6, 'real headset pose')
  assert.ok(p[SIM_INDEX.right].valid)
  assert.ok(close(p[SIM_INDEX.right].matrix[7], 1.6 + sim.snapshot().right.position[1]), 'hand is in head space')
  sim.set('right', { trigger: 1 })
  assert.equal(v.system.trigger(SIM_INDEX.right), 1)
  v.system.haptic(SIM_INDEX.left)
  assert.equal(sim.snapshot().left.buzzes, 1)
  assert.ok(!api.calls.some(c => c[0] === 'haptic'), 'no real haptic call')
  // Panel on the simulated left hand -> absolute transform, re-applied when the hand moves.
  v.overlay.setTransformDeviceRelative(9, SIM_INDEX.left, I)
  assert.deepEqual(api.calls.at(-1)[0], 'abs')
  const y0 = api.calls.at(-1)[2][7]
  sim.nudge('left', { move: [0, 0.1, 0] }); v.refresh()
  assert.ok(close(api.calls.at(-1)[2][7], y0 + 0.1))
  // The headset stays a real device.
  v.overlay.setTransformDeviceRelative(10, 0, I)
  assert.deepEqual(api.calls.at(-1).slice(0, 3), ['rel', 10, 0])
})

test('recenter: room panels move onto an arc around the headset; hand panels stay', () => {
  const store = layout.normalizeStore(null)
  const hmd = layout.matrixFromPose([2, 0.3, 1], [0, 90, 0]) // seated low, turned left
  const s = layout.recenterLayout(store, hmd)
  const panels = layout.currentLayout(s).panels
  const players = layout.positionOf(panels.players.placement.matrix)
  assert.ok(close(players[1], 0.15, 1e-9), 'a little below eye level')
  assert.ok(players[0] < 2 - 1, 'in the direction you look (-X)')
  assert.deepEqual(panels.wrist.placement, layout.currentLayout(store).panels.wrist.placement)
  assert.deepEqual(layout.recenterLayout(store, [1, 2]), store, 'bad matrix: unchanged')
})

test('controller: simulator only with the setting on; only its window may drive it', async () => {
  const api = fakeApi()
  api.isAvailable = () => true; api.init = () => {}; api.shutdown = () => {}
  const sent = []
  const win = { closed: false, isSender: s => s === 'sim-window', send: st => sent.push(st), close () { this.closed = true } }
  const recentered = []
  const manager = {
    started: false,
    start () { this.started = true }, stop () { this.started = false }, isRunning () { return this.started },
    getState: () => ({ panels: {} }), broadcast () {}, showAlert () {},
    recenter: m => recentered.push(m),
    hitTargets: () => [{ id: 'music', anchor: 'world', matrix: at(0, 1.6, -1), widthMeters: 0.5, pxWidth: 500, pxHeight: 200, surface: fakeSurface() }]
  }
  let backendApi = null
  const timeouts = []
  const make = simulate => createVrOverlayController({
    api,
    hud: { onBroadcast: () => () => {}, setExternalDemand () {} },
    joinAlerts: { onAlert: () => () => {} },
    createManager: () => manager,
    createBackend: a => { backendApi = a; return { refreshAnchors () {} } },
    simulate: () => simulate,
    openSimWindow: () => win,
    setIntervalFn: () => 1, clearIntervalFn () {},
    setTimeoutFn: (fn, ms) => { timeouts.push(fn); return timeouts.length }, clearTimeoutFn () {}
  })

  const off = make(false)
  await off.start()
  assert.equal(backendApi.simulated, undefined, 'real controllers')
  assert.equal(off.handleSim('sim-window', { op: 'state' }).ok, false)
  off.stop()

  const on = make(true)
  await on.start()
  assert.equal(backendApi.simulated, true)
  assert.equal(on.handleSim('someone-else', { op: 'preset', name: 'frame' }).ok, false, 'other pages refused')
  assert.equal(on.handleSim('sim-window', { op: 'preset', name: 'frame' }).ok, true)
  assert.ok(sent.length > 0, 'window gets state updates')
  const aimed = on.handleSim('sim-window', { op: 'aim', hand: 'right', panel: 'music' })
  assert.equal(aimed.ok, true)
  const r = aimed.state.hands.right
  const m = layout.matrixFromPose(r.position, r.rotation)
  assert.ok(hitPanel(rayFrom(m), at(0, 0, -1), 0.5, 500, 200), 'aimed at the music panel (head space)')
  assert.equal(on.handleSim('sim-window', { op: 'aim', hand: 'right', panel: 'lyrics' }).ok, false)
  on.handleSim('sim-window', { op: 'click', hand: 'left' })
  assert.equal(aimed.state.hands.left.trigger, 0)
  assert.equal(on.handleSim('sim-window', { op: 'state' }).state.hands.left.trigger, 1)
  timeouts.shift()()
  assert.equal(on.handleSim('sim-window', { op: 'state' }).state.hands.left.trigger, 0, 'released')
  on.handleSim('sim-window', { op: 'recenter' })
  assert.equal(recentered[0][7], 1.6, 'recentred on the headset')
  assert.equal(on.handleSim('sim-window', { op: 'set', hand: 'up', patch: {} }).ok, false)
  on.stop()
  assert.equal(win.closed, true, 'simulator window closed with the overlay')
})

test('panels: lists keep a readable minimum height; old default widths follow the new default', () => {
  const { getPanel } = require('../modules/vr/overlay/vrPanels')
  assert.ok(getPanel('alerts').minHeight >= 200)
  const s = layout.normalizeStore({ current: 'Default', layouts: { Default: { panels: { alerts: { open: true, placement: layout.defaultPlacement('alerts'), widthMeters: 0.42 }, players: { open: true, placement: layout.defaultPlacement('players'), widthMeters: 0.7 } } } } })
  const panels = layout.currentLayout(s).panels
  assert.equal(panels.alerts.widthMeters, getPanel('alerts').widthMeters, 'old default upgraded')
  assert.equal(panels.players.widthMeters, 0.7, 'a width you chose is kept')
})
