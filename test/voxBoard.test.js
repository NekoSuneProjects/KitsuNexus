'use strict'
// VoxBoard trigger matching, silence detection and per-sound cooldown.
const test = require('node:test')
const assert = require('node:assert/strict')
const { VoxBoardController, matchTriggers, rms } = require('../modules/integrations/media/voxBoard')

const T = [{ phrase: 'air horn' }, { phrase: 'horn' }, { phrase: 'Bruh!' }, { phrase: 'off', enabled: false }, { phrase: '' }]

test('phrases match whole words, longest first, case and punctuation ignored', () => {
  assert.deepEqual(matchTriggers('Okay, AIR HORN please.', T), [0], 'air horn, not also horn')
  assert.deepEqual(matchTriggers('that horn and bruh', T).sort(), [1, 2])
  assert.deepEqual(matchTriggers('hornet', T), [], 'not inside another word')
  assert.deepEqual(matchTriggers('turn it off', T), [], 'disabled trigger')
  assert.deepEqual(matchTriggers('', T), [])
  assert.deepEqual(matchTriggers('café', [{ phrase: 'cafe' }]), [0], 'accents ignored')
})

test('silence level and cooldown', () => {
  assert.equal(rms(new Float32Array(100)), 0)
  assert.ok(Math.abs(rms(Float32Array.from([0.5, -0.5])) - 0.5) < 1e-9)
  let now = 0
  const played = []
  const vb = new VoxBoardController({ transcribeLocal: async () => ({}), playSound: t => played.push(t.phrase), now: () => now })
  vb.configure({ cooldownMs: 3000, triggers: [{ phrase: 'bruh' }] })
  assert.deepEqual(vb.handleText('bruh'), [0])
  now = 1000; assert.deepEqual(vb.handleText('bruh'), [], 'cooling down')
  now = 3500; assert.deepEqual(vb.handleText('bruh'), [0])
  assert.deepEqual(played, ['bruh', 'bruh'])
})
