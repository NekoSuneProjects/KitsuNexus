'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createOscParamMonitor } = require('../modules/vrchat/osc/oscParamMonitor')
const P = '/avatar/parameters/'

test('parameter viewer: config and received values in one list, writes checked by type', () => {
  const sent = []; let now = 1000
  const configs = { avtr_a: { id: 'avtr_a', name: 'Fox', parameters: [{ name: 'Tail', address: P + 'Tail', type: 'Float' }, { name: 'Hat', address: P + 'Hat', type: 'Bool' }, { name: 'Outfit', address: P + 'Outfit', type: 'Int' }] } }
  const m = createOscParamMonitor({ findAvatarConfig: id => configs[id] || null, sendParam: (...a) => sent.push(a), now: () => now })
  assert.deepEqual(m.list(), { avatar: null, rows: [] })
  m.onOsc('/avatar/change', ['avtr_a'])
  m.onOsc(P + 'Tail', [0.5]); m.onOsc(P + 'Tail', [0.5]); m.onOsc(P + 'VelocityZ', [1.25]); m.onOsc('/chatbox/input', ['x'])
  now = 1500
  const { avatar, rows } = m.list()
  assert.equal(avatar.name, 'Fox')
  assert.deepEqual(rows.map(r => [r.name, r.type, r.value, r.writable, r.changes, r.age]), [
    ['Hat', 'Bool', null, true, 0, null], ['Outfit', 'Int', null, true, 0, null], ['Tail', 'Float', 0.5, true, 1, 500], ['VelocityZ', 'Float', 1.25, false, 1, 500]
  ])
  assert.equal(m.write(P + 'Hat', 'on').ok, true)
  assert.equal(m.write(P + 'Outfit', '12').ok, true)
  assert.equal(m.write(P + 'Tail', '-0,5').ok, true)
  assert.deepEqual(sent, [[P + 'Hat', true, 'bool'], [P + 'Outfit', 12, 'int'], [P + 'Tail', -0.5, 'float']])
  for (const [a, v] of [['Hat', 'maybe'], ['Outfit', '256'], ['Outfit', '1.5'], ['Tail', '2'], ['Tail', ''], ['VelocityZ', '1'], ['Nope', '1']]) assert.equal(m.write(P + a, v).ok, false, `${a}=${v}`)
  assert.equal(sent.length, 3)
  m.onOsc('/avatar/change', ['avtr_unknown'])
  assert.deepEqual(m.list(), { avatar: { id: 'avtr_unknown', name: '' }, rows: [] }, 'old avatar is forgotten')
})
