'use strict'
// "Start VR overlay" with SteamVR faked: the controller wires the panel manager to the
// OpenVR backend, the HUD's live data and the join alerts, and cleans up on stop/failure.

const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createVrOverlayController } = require('../modules/vr/overlay/vrOverlayController')
const { createOpenVrBackend, bgraToRgba } = require('../modules/vr/overlay/vrOverlayBackend')

function fakeApi ({ leftConnected = true, initError = null } = {}) {
  const calls = []
  let left = leftConnected
  let next = 1
  return {
    calls,
    setLeft (v) { left = v },
    HMD_INDEX: 0,
    isAvailable: () => true,
    init () { calls.push(['init']); if (initError) throw new Error(initError) },
    shutdown () { calls.push(['shutdown']) },
    overlay: {
      create: key => { calls.push(['create', key]); return BigInt(next++) },
      destroy: h => calls.push(['destroy', h]),
      show: h => calls.push(['show', h]),
      hide: h => calls.push(['hide', h]),
      setWidth: (h, m) => calls.push(['width', h, m]),
      setSortOrder: (h, o) => calls.push(['sort', h, o]),
      setTransformAbsolute: (h) => calls.push(['abs', h]),
      setTransformDeviceRelative: (h, d) => calls.push(['rel', h, d]),
      setImage: (h, buf, w, ht, format) => calls.push(['image', h, [...buf], w, ht, format])
    },
    system: { controllerIndex: hand => hand === 'left' ? (left ? 3 : null) : 4 }
  }
}

test('backend: room, head and hand anchors; a late controller is attached on refresh', () => {
  const api = fakeApi({ leftConnected: false })
  const b = createOpenVrBackend(api)
  const room = b.createOverlay('KitsuNexus.alerts', 'A')
  const wrist = b.createOverlay('KitsuNexus.wrist', 'W')
  const alert = b.createOverlay('KitsuNexus.joinAlert', 'J')
  b.setTransform(room, 'world', [1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1, -1])
  b.setTransform(alert, 'head', [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, -0.8])
  b.setTransform(wrist, 'left', [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0.1])
  assert.ok(api.calls.some(c => c[0] === 'abs' && c[1] === room))
  assert.ok(api.calls.some(c => c[0] === 'rel' && c[1] === alert && c[2] === 0), 'alert on the headset')
  assert.ok(api.calls.some(c => c[0] === 'sort' && c[1] === alert), 'alerts drawn on top')
  assert.ok(!api.calls.some(c => c[0] === 'rel' && c[1] === wrist), 'left controller off: not attached yet')
  assert.equal(b.refreshAnchors(), 0)
  api.setLeft(true)
  assert.equal(b.refreshAnchors(), 1)
  assert.ok(api.calls.some(c => c[0] === 'rel' && c[1] === wrist && c[2] === 3), 'attached to the left controller')
  assert.equal(b.refreshAnchors(), 0, 'only once')
})

test('backend: frames go to SteamVR as a BGRA texture, unconverted', () => {
  assert.deepEqual([...bgraToRgba(Buffer.from([1, 2, 3, 4, 10, 20, 30, 40]))], [3, 2, 1, 4, 30, 20, 10, 40])
  const api = fakeApi()
  const b = createOpenVrBackend(api)
  const h = b.createOverlay('KitsuNexus.heart', 'H')
  b.setFrame(h, { isEmpty: () => false, getSize: () => ({ width: 1, height: 1 }), toBitmap: () => Buffer.from([255, 0, 0, 255]) })
  assert.deepEqual(api.calls.at(-1), ['image', h, [255, 0, 0, 255], 1, 1, 'bgra'], 'Electron paint passed as BGRA')
  const before = api.calls.length
  b.setFrame(h, { isEmpty: () => true })
  assert.equal(api.calls.length, before, 'empty frames skipped')
})

function harness (apiOpts) {
  const api = fakeApi(apiOpts)
  const hudListeners = new Set(); const alertListeners = new Set()
  const demand = []
  const hud = { onBroadcast: cb => { hudListeners.add(cb); return () => hudListeners.delete(cb) }, setExternalDemand: d => demand.push(d) }
  const joinAlerts = { onAlert: cb => { alertListeners.add(cb); return () => alertListeners.delete(cb) } }
  const received = { data: [], alerts: [] }
  const state = { panels: { music: { open: true }, lyrics: { open: false } } }
  const manager = {
    started: false,
    start () { this.started = true },
    stop () { this.started = false },
    isRunning () { return this.started },
    getState: () => state,
    broadcast: d => received.data.push(d),
    showAlert: a => received.alerts.push(a)
  }
  const statuses = []
  const controller = createVrOverlayController({ api, hud, joinAlerts, createManager: () => manager, setIntervalFn: () => 7, clearIntervalFn: () => {} })
  controller.init(null, s => statuses.push(s))
  return { api, controller, received, demand, statuses, hudListeners, alertListeners }
}

test('controller: start wires data, alerts and music demand; stop undoes all of it', async () => {
  const h = harness()
  await h.controller.start()
  assert.equal(h.controller.isRunning(), true)
  assert.deepEqual(h.demand.at(-1), { music: true, lyrics: false })
  for (const cb of h.hudListeners) cb({ heart: '90 BPM' })
  for (const cb of h.alertListeners) cb({ kind: 'join-safety', title: 'Staff joined' })
  assert.deepEqual(h.received.data, [{ heart: '90 BPM' }])
  assert.deepEqual(h.received.alerts, [{ kind: 'join-safety', title: 'Staff joined' }])
  await h.controller.start() // a second click does nothing
  assert.equal(h.api.calls.filter(c => c[0] === 'init').length, 1)

  h.controller.stop()
  assert.equal(h.controller.isRunning(), false)
  assert.equal(h.hudListeners.size, 0); assert.equal(h.alertListeners.size, 0)
  assert.deepEqual(h.demand.at(-1), {}, 'music collection released')
  assert.ok(h.api.calls.some(c => c[0] === 'shutdown'))
  assert.deepEqual(h.statuses.at(-1), { running: false })
})

test('controller: a SteamVR connection error is reported and nothing is left running', async () => {
  const h = harness({ initError: 'Could not connect to SteamVR (Hmd Not Found)' })
  await assert.rejects(h.controller.start(), /Hmd Not Found/)
  assert.equal(h.controller.isRunning(), false)
  assert.equal(h.hudListeners.size, 0)
  assert.deepEqual(h.controller.handleWristAction({}, { op: 'toggle', id: 'music' }), { ok: false, error: 'VR overlay is not running' })
})
