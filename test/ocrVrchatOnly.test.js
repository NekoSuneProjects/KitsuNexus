'use strict'
// OCR translate reads only inside the VRChat window when "Only read inside the
// VRChat window" is on (the default).
const test = require('node:test')
const assert = require('node:assert/strict')
const { OcrTranslateController, regionRect } = require('../modules/integrations/osc/ocr/ocrTranslateModule')
const { rectInFrame } = require('../modules/vrchat/launcher/windowLayout')

test('the VRChat window is mapped into captured-frame pixels and clipped', () => {
  // Captured screen is 1920x1080 DIP at (0,0) and the frame is 3840x2160 (200% scale).
  assert.deepEqual(rectInFrame({ x: 100, y: 50, width: 800, height: 600 }, { x: 0, y: 0, width: 1920, height: 1080 }, 3840, 2160), { x: 200, y: 100, width: 1600, height: 1200 })
  // Window on a second monitor at x=1920: not on the captured screen.
  assert.equal(rectInFrame({ x: 1920, y: 0, width: 800, height: 600 }, { x: 0, y: 0, width: 1920, height: 1080 }, 1920, 1080), null)
  // Partly off-screen: clipped.
  assert.deepEqual(rectInFrame({ x: 1700, y: 0, width: 800, height: 600 }, { x: 0, y: 0, width: 1920, height: 1080 }, 1920, 1080), { x: 1700, y: 0, width: 220, height: 600 })
  // A region is taken inside the area, not the whole frame.
  assert.deepEqual(regionRect({ x: 200, y: 100, width: 1600, height: 1200 }, [0, 2 / 3, 1, 1 / 3]), { sx: 200, sy: 900, sw: 1600, sh: 400 })
})

function controller (gameRect) {
  const draws = []
  const c = new OcrTranslateController({ recognize: async () => ({ ok: true, lines: [] }), getGameRect: async () => gameRect })
  c.context = { drawImage: (...a) => draws.push(a.slice(1, 5)), getImageData: () => ({ data: new Uint8ClampedArray(4) }), putImageData () {} }
  c.canvas = { width: 0, height: 0, toDataURL: () => 'data:' }
  c.recognizeRemote = async () => ({ ok: true, lines: [] })
  c.configure({ region: 'full', textStyle: 'any' })
  return { c, draws }
}

test('nothing is read while VRChat is not visible; otherwise only its window is', async () => {
  const hidden = controller(null)
  await hidden.c.scanCurrentFrame(1920, 1080)
  assert.equal(hidden.draws.length, 0, 'no capture read')
  assert.match(hidden.c.status, /Waiting for the VRChat window/)

  const shown = controller({ x: 100, y: 50, width: 800, height: 600 })
  await shown.c.scanCurrentFrame(1920, 1080)
  assert.deepEqual(shown.draws, [[100, 50, 800, 600]])

  const off = controller(null)
  off.c.configure({ region: 'full', textStyle: 'any', vrchatOnly: false })
  await off.c.scanCurrentFrame(1920, 1080)
  assert.deepEqual(off.draws, [[0, 0, 1920, 1080]], 'switched off: whole capture as before')
})

test('windows on top of VRChat are clipped to the game area (what OCR then blanks out)', () => {
  const { intersect, windowsAboveVrchat } = require('../modules/vrchat/launcher/windowLayout')
  const game = { x: 0, y: 23, width: 1920, height: 1027 }
  assert.deepEqual(intersect({ x: 189, y: 92, width: 1186, height: 753 }, game), { x: 189, y: 92, width: 1186, height: 753 })
  assert.deepEqual(intersect({ x: 1800, y: 900, width: 600, height: 400 }, game), { x: 1800, y: 900, width: 120, height: 150 }, 'partly off the game: only the overlap')
  assert.equal(intersect({ x: 1920, y: 0, width: 800, height: 600 }, game), null, 'next to the game, not on it')
  if (process.platform !== 'win32') assert.deepEqual(windowsAboveVrchat(), [])
})
