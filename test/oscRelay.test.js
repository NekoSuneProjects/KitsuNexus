'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')
const osc = require('../modules/vrchat/osc/oscModule')

test('a process that gets OSC passed on never opens the port, and asks only while someone listens', () => {
  const sockets = () => process.getActiveResourcesInfo().filter(r => /UDP/i.test(r)).length
  const before = sockets() // the one for sending
  const asked = []
  osc.receiveThrough(on => asked.push(on))
  const got = []
  const off = osc.addOscListener((address, args) => got.push([address, args]))
  osc.setOscReceiverPort(9001)
  osc.setExtraOscReceiverPorts([9011])
  osc.deliverOsc('/avatar/parameters/X', [true])
  off()
  osc.deliverOsc('/avatar/parameters/X', [false])
  assert.deepEqual(got, [['/avatar/parameters/X', [true]]])
  assert.equal(asked[0], true); assert.equal(asked.at(-1), false)
  assert.equal(sockets(), before)
})
