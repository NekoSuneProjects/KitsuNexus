'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { tongueCrop, SIZE } = require('../modules/vrchat/tracking/tongueCrop')
const { MODELS, verify } = require('../modules/vrchat/tracking/models')
const UE = require('../modules/vrchat/tracking/unifiedExpressions')
const { createTrackingEngine } = require('../modules/vrchat/tracking/trackingEngine')

// A face turned by `deg`: eye corners plus the corners of its outline, in pixels of a 1000x500 image.
const W = 1000; const H = 500
function faceAt (deg) {
  const r = deg * Math.PI / 180
  const turn = (x, y) => ({ x: (500 + x * Math.cos(r) - y * Math.sin(r)) / W, y: (250 + x * Math.sin(r) + y * Math.cos(r)) / H })
  const lm = []
  lm[0] = turn(-100, -120); lm[1] = turn(100, -120); lm[2] = turn(-100, 120); lm[3] = turn(100, 120)
  for (let i = 4; i < 264; i++) lm[i] = turn(0, 0)
  lm[33] = turn(-50, -40); lm[263] = turn(50, -40)
  return lm
}
const at = (t, p) => ({ x: t.a * p.x * W + t.c * p.y * H + t.e, y: t.b * p.x * W + t.d * p.y * H + t.f })

test('the cut-out is the levelled face with a margin, at any head tilt', () => {
  for (const deg of [0, 25, -40]) {
    const lm = faceAt(deg); const t = tongueCrop(lm, W, H)
    const left = at(t, lm[33]); const right = at(t, lm[263])
    assert.ok(Math.abs(left.y - right.y) < 1e-6 && right.x > left.x, `level at ${deg}`)
    // 200 px wide face + 20 % on each side = 280 px across the picture
    const corner = at(t, lm[0]); const far = at(t, lm[3])
    assert.ok(Math.abs(corner.x - 40 / 280 * SIZE) < 1e-6)
    assert.ok(Math.abs(far.x - 240 / 280 * SIZE) < 1e-6)
    assert.ok(corner.y > 0 && far.y < SIZE)
  }
})

test('no face or no picture gives no cut-out', () => {
  assert.equal(tongueCrop(null, W, H), null)
  assert.equal(tongueCrop([], W, H), null)
  assert.equal(tongueCrop(faceAt(0), 0, 0), null)
})

test('the tongue value reaches the avatar, and stays away without the model', () => {
  const sent = []
  let t = 0
  const engine = createTrackingEngine({ send: m => sent.push(...m), now: () => t })
  engine.setAvatar({ id: 'avtr_x', name: 'x', parameters: [{ name: 'FT/v2/TongueOut', address: '/avatar/parameters/FT/v2/TongueOut', type: 'Float' }] })
  const frame = tongueOut => { t += 33; engine.onFrame({ t, face: { blendshapes: { jawOpen: 0.5 }, tongueOut } }) }
  frame(null)
  assert.ok(!engine.shapes().some(s => s.name === 'tongueOut'))
  const settled = v => { for (let i = 0; i < 60; i++) frame(v); return sent.filter(m => m.address.endsWith('/TongueOut')).pop()?.value }
  assert.ok(Math.abs(settled(0.4) - 0.75) < 0.05) // default range 0.1-0.5
  assert.equal(settled(0.8), 1)
  assert.equal(settled(0.06), 0) // a closed mouth
  engine.startCalibration(1); for (let i = 0; i < 60; i++) frame(0.02)
  assert.ok(Math.abs(settled(0.4) - 0.75) < 0.05) // resting face calibration keeps the range
  assert.ok(engine.shapes().some(s => s.name === 'tongueOut')) // can be calibrated like any other
  assert.equal(UE.rawFromMediaPipe({ tongueOut: 7 }).tongueOut, 1)
})

test('only the exact tongue model is accepted', () => {
  assert.match(MODELS.tongue.url, /\/[0-9a-f]{40}\//) // a fixed commit, not a branch
  const fake = Buffer.alloc(2_012_657)
  assert.match(verify('tongue', fake).error, /FoxyFace's published model/)
  assert.match(verify('tongue', Buffer.alloc(10)).error, /size/)
  assert.match(verify('face', Buffer.alloc(3_000_000)).error, /\.task bundle/)
})
