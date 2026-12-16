'use strict'
// VR panels painted on the graphics card: frames are copied and released, and a failing
// copy (two graphics cards, old Windows) goes back to normal images.

const { test } = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const { createVrPanelManager } = require('../modules/vr/overlay/vrPanelManager')
const { createOpenVrBackend } = require('../modules/vr/overlay/vrOverlayBackend')

const tick = ms => new Promise(resolve => setTimeout(resolve, ms))

function setup ({ share = true, fail = false } = {}) {
  const calls = { shared: [], images: [], surfaces: [] }
  let next = 1
  const backend = {
    createOverlay: () => next++,
    destroyOverlay () {},
    setWidth () {},
    setTransform () {},
    show () {},
    hide () {},
    setFrame: (handle, image) => calls.images.push([handle, image]),
    setSharedFrame (handle, info) { if (fail) throw new Error('Could not open the shared texture'); calls.shared.push([handle, info]) }
  }
  const manager = createVrPanelManager({
    backend,
    shareTextures: () => share,
    setIntervalFn: () => 1,
    clearIntervalFn () {},
    createSurface (panel, shared) {
      const webContents = Object.assign(new EventEmitter(), { send () {} })
      const s = { panel, shared, webContents, gone: false, isDestroyed: () => s.gone, destroy () { s.gone = true }, setContentSize () {} }
      calls.surfaces.push(s)
      return s
    }
  })
  manager.start()
  const paint = (surface, widgetType = 'frame') => {
    const texture = { textureInfo: { widgetType }, released: 0, release () { this.released++ } }
    surface.webContents.emit('paint', { texture }, {}, null)
    return texture
  }
  return { manager, calls, paint }
}

test('a GPU frame is handed on at once and released after the copy', async () => {
  const { manager, calls, paint } = setup()
  assert.ok(calls.surfaces.every(s => s.shared))
  const texture = paint(calls.surfaces[0])
  assert.equal(calls.shared.length, 1)
  assert.equal(texture.released, 0, 'kept while the graphics card copies')
  await tick(90)
  assert.equal(texture.released, 1)
  manager.stop()
})

test('pop-ups and frames of closed panels are released, not shown', () => {
  const { manager, calls, paint } = setup()
  assert.equal(paint(calls.surfaces[0], 'popup').released, 1)
  manager.stop()
  assert.equal(paint(calls.surfaces[0]).released, 1)
  assert.equal(calls.shared.length, 0)
})

test('a failing copy reopens every panel with normal images', async () => {
  const { manager, calls, paint } = setup({ fail: true })
  const before = calls.surfaces.length
  const warn = console.warn; console.warn = () => {}
  try { assert.equal(paint(calls.surfaces[0]).released, 1) } finally { console.warn = warn }
  await tick(10)
  const reopened = calls.surfaces.slice(before)
  assert.equal(reopened.length, before)
  assert.ok(reopened.every(s => !s.shared) && calls.surfaces.slice(0, before).every(s => s.gone))
  reopened[0].webContents.emit('paint', {}, {}, 'picture')
  manager.pushFrames()
  assert.equal(calls.images[0][1], 'picture')
  manager.stop()
})

test('without graphics acceleration pages paint normal images', () => {
  const { manager, calls } = setup({ share: false })
  assert.ok(calls.surfaces.every(s => !s.shared))
  manager.stop()
})

test('the backend passes the whole frame and its handle to SteamVR', () => {
  const got = []
  const backend = createOpenVrBackend({ overlay: { setShared: (...a) => got.push(a) } })
  const ntHandle = Buffer.alloc(8)
  backend.setSharedFrame(7, { codedSize: { width: 400, height: 300 }, contentRect: { x: 5, y: 5, width: 1, height: 1 }, pixelFormat: 'bgra', handle: { ntHandle } })
  assert.deepEqual(got, [[7, ntHandle, 400, 300, 'bgra']])
})
