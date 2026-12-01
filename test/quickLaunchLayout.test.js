'use strict'
// Quick Launch: per-profile MIDI device and window auto-layout grid.
const test = require('node:test')
const assert = require('node:assert/strict')
const { buildArgs } = require('../modules/vrchat/launcher/quickLaunch')
const { tileRects } = require('../modules/vrchat/launcher/windowLayout')

test('a profile MIDI device becomes one --midi argument', () => {
  assert.ok(buildArgs({ id: 1, midi: 'nanoKONTROL2 SLIDER/KNOB' }).includes('--midi=nanoKONTROL2 SLIDER/KNOB'))
  assert.ok(!buildArgs({ id: 1, midi: '  ' }).some(a => a.startsWith('--midi')))
  assert.ok(buildArgs({ id: 1, midi: 'a"b\nc' }).includes('--midi=abc'), 'quotes and newlines stripped')
})

test('windows tile into a near-square grid covering the work area', () => {
  const area = { x: 0, y: 40, width: 1920, height: 1040 }
  assert.deepEqual(tileRects(1, area), [{ x: 0, y: 40, width: 1920, height: 1040 }])
  const two = tileRects(2, area)
  assert.deepEqual(two.map(r => [r.x, r.y, r.width, r.height]), [[0, 40, 960, 1040], [960, 40, 960, 1040]])
  const three = tileRects(3, area)
  assert.deepEqual(three.map(r => [r.x, r.y]), [[0, 40], [960, 40], [0, 560]])
  assert.equal(tileRects(9, area).length, 9)
  assert.deepEqual(tileRects(0, area), [])
  assert.deepEqual(tileRects(2, { x: 0, y: 0, width: 0, height: 10 }), [])
})
