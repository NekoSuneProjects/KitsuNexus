'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createStaffRecognition, hashOf } = require('../modules/ranks/staffRecognition')
const { computeScore } = require('../modules/ranks/rankEngine')

test('staff around you are reported once a day, and only as hashes', async () => {
  const sent = []; const points = []; let time = Date.UTC(2026, 11, 17, 12)
  const world = { inWorld: true, userId: 'usr_me', playersDetailed: [{ id: 'usr_me' }, { id: 'usr_staff1' }, { id: 'usr_x' }, { id: '' }] }
  const r = createStaffRecognition({
    now: () => time,
    getWorld: () => world,
    onPoints: (total, added) => points.push([total, added]),
    request: async met => { sent.push(met); return met ? { ok: true, added: met.length, points: 5 } : { ok: true, staff: ['usr_me', 'usr_staff1', 'usr_staff2'].map(hashOf), points: 4 } }
  })
  await r.tick(); await r.tick()
  assert.deepEqual(sent, [undefined, [hashOf('usr_staff1')]]); assert.deepEqual(points, [[4, 0], [5, 1]])
  world.playersDetailed.push({ id: 'usr_staff2' }); await r.tick() // two at once count twice
  assert.deepEqual(sent.at(-1), [hashOf('usr_staff2')])
  world.inWorld = false; await r.tick(); world.inWorld = true; await r.tick()
  assert.equal(sent.length, 3)
  time += 86400000; await r.tick()
  assert.equal(sent.at(-1).length, 2)
})

test('a server without staff recognition is asked only every half hour', async () => {
  let asked = 0; let time = 1e12
  const r = createStaffRecognition({ now: () => time, getWorld: () => ({ inWorld: true, playersDetailed: [{ id: 'usr_a' }] }), onPoints: () => assert.fail(), request: async () => { asked++; return { ok: false } } })
  for (let i = 0; i < 5; i++) { await r.tick(); time += 60000 }
  assert.equal(asked, 1)
})

test('meeting staff fills the recognition part of the score, up to its limit', () => {
  assert.equal(computeScore({ staffPoints: 7 }).breakdown.recognition, 7)
  assert.equal(computeScore({ recognitionTier: 1, staffPoints: 400 }).breakdown.recognition, 50)
})
