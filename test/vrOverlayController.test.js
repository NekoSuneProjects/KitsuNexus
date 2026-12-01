'use strict'

// vrOverlayController: a stop() that lands while start() is still awaiting SteamVR must
// cancel that start instead of letting it finish as running. SteamVR and the HUD window
// are faked, so nothing native is loaded.

const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('path')
const Module = require('module')

function loadController () {
  const state = { resolveStart: null, overlayStops: 0, statuses: [] }
  const fakes = {
    './openvrOverlay': {
      isAvailable: () => true,
      start: () => new Promise(resolve => { state.resolveStart = resolve }),
      stop: () => { state.overlayStops++ },
      updateFrame () {}
    },
    './hudWindow': {
      getVrSurface: () => ({ webContents: { isLoading: () => false, capturePage: async () => ({ toPNG: () => Buffer.alloc(1) }) } }),
      closeVrSurface () {}
    }
  }
  const file = path.join(__dirname, '../modules/vr/overlay/vrOverlayController.js')
  const origRequire = Module.prototype.require
  Module.prototype.require = function (name) { return fakes[name] || origRequire.apply(this, arguments) }
  delete require.cache[file]
  let controller
  try { controller = require(file) } finally { Module.prototype.require = origRequire }
  controller.init(null, s => state.statuses.push(s))
  return { controller, state }
}

test('stop() during a pending start() cancels it', async () => {
  const { controller, state } = loadController()
  const pending = controller.start()
  controller.stop()
  state.resolveStart()
  await pending
  assert.equal(controller.isRunning(), false)
  assert.deepEqual(state.statuses, [{ running: false }], 'never reported running')
  assert.ok(state.overlayStops >= 2, 'the overlay that finished starting was torn down')
})

test('a normal start() still runs and stop() stops it', async () => {
  const { controller, state } = loadController()
  const pending = controller.start({ intervalMs: 60000 })
  state.resolveStart()
  await pending
  assert.equal(controller.isRunning(), true)
  controller.stop()
  assert.equal(controller.isRunning(), false)
})
