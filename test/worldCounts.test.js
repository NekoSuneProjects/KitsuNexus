'use strict'
// Chatbox world counts: people in the instance, joins / leaves since you arrived, different
// people seen and the peak — from the VRChat log — plus the World line and tokens.
const test = require('node:test')
const assert = require('node:assert/strict')
const world = require('../modules/vrchat/world/vrchatWorld')
const { ChatboxComposer } = require('../modules/vrchat/chatbox/chatboxComposer')

const ME = 'usr_00000000-0000-4000-8000-000000000000'
const WID = 'wrld_4cf554b4-430c-4f8f-b53e-1f294eed230b'
const L = (time, text) => `2026.12.02 ${time} Debug      -  ${text}`
const join = (time, name, n) => L(time, `[Behaviour] OnPlayerJoined ${name} (usr_${String(n).padStart(8, '0')}-0000-4000-8000-000000000000)`)
const left = (time, name, n) => L(time, `[Behaviour] OnPlayerLeft ${name} (usr_${String(n).padStart(8, '0')}-0000-4000-8000-000000000000)`)

test('people already there are not joins; later joins/leaves, seen and peak are counted', () => {
  world._processLine(L('20:00:00', `[Authentication] Preforming post login checks for Me (${ME})`))
  world._processLine(L('20:00:01', `[Behaviour] Joining ${WID}:12345~region(eu)`))
  world._processLine(L('20:00:02', '[Behaviour] Joining or Creating Room: The Great Pug'))
  // arrival burst: everyone already here, and you
  world._processLine(join('20:00:04', 'Alice', 1))
  world._processLine(join('20:00:04', 'Bob', 2))
  world._processLine(L('20:00:05', `[Behaviour] OnPlayerJoined Me (${ME})`))
  let w = world.getVrcWorld()
  assert.equal(w.players.length, 3)
  assert.equal(w.instanceJoins, 0, 'people already in the instance are not joins')
  // later
  world._processLine(join('20:05:00', 'Carol', 3))
  world._processLine(join('20:06:00', 'Dave', 4))
  world._processLine(left('20:07:00', 'Alice', 1))
  world._processLine(left('20:08:00', 'Nobody', 99)) // never seen joining: not counted
  world._processLine(join('20:09:00', 'Alice', 1)) // rejoin counts again
  w = world.getVrcWorld()
  assert.equal(w.instanceJoins, 3)
  assert.equal(w.instanceLeaves, 1)
  assert.equal(w.instanceSeen, 5, 'Alice, Bob, Me, Carol, Dave')
  assert.equal(w.instancePeak, 5)
  assert.equal(w.players.length, 5)
})

test('a new instance starts the counts again; leaving the world clears them', () => {
  world._processLine(L('21:00:00', `[Behaviour] Joining ${WID}:999~region(us)`))
  let w = world.getVrcWorld()
  assert.deepEqual([w.instanceJoins, w.instanceLeaves, w.instanceSeen, w.instancePeak], [0, 0, 0, 0])
  world._processLine(join('21:00:03', 'Eve', 5))
  world._processLine(join('21:01:00', 'Frank', 6))
  assert.equal(world.getVrcWorld().instanceJoins, 1)
  world._processLine(L('21:02:00', '[Behaviour] OnLeftRoom'))
  w = world.getVrcWorld()
  assert.deepEqual([w.instanceJoins, w.instanceLeaves, w.instanceSeen, w.instancePeak], [0, 0, 0, 0])
})

test('chatbox World line and tokens', () => {
  const c = new ChatboxComposer({ sendChatboxMessage: () => {} })
  c.update({ world: 'The Great Pug', players: 5, capacity: 32, joins: 3, leaves: 1, seen: 6, peak: 5, worldTotal: 1234 })
  assert.equal(c.lineFor('world'), '🌍 The Great Pug | 👥 5/32 | ↗3 ↘1 | 🌐 1,234 in world')
  const t = c.tokenMap()
  assert.equal(`${t.players}/${t.capacity} +${t.joins} -${t.leaves} seen ${t.seen} peak ${t.peak} total ${t.worldtotal}`, '5/32 +3 -1 seen 6 peak 5 total 1,234')
  c.update({ joins: 0, leaves: 0, worldTotal: 0, capacity: 0 })
  assert.equal(c.lineFor('world'), '🌍 The Great Pug | 👥 5')
  c.update({ world: '' })
  assert.equal(c.lineFor('world'), '')
  assert.equal(c.tokenMap().players, '', 'tokens drop out when not in a world')
})
