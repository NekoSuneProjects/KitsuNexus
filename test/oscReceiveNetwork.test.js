'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const dgram = require('node:dgram')
const os = require('node:os')
const osc = require('../modules/vrchat/osc/oscModule')

test('OSC is received from this PC only, unless another device is a target or the user allows it', () => {
  osc.setOscReceiveNetwork('auto'); osc.setExtraOscTargets([])
  assert.equal(osc.oscReceiveHost(), '127.0.0.1')
  osc.setExtraOscTargets([{ host: '127.0.0.1', port: 9002 }, { host: 'localhost', port: 9004 }])
  assert.equal(osc.oscReceiveHost(), '127.0.0.1')
  osc.setExtraOscTargets([{ host: '192.168.1.50', port: 9000 }])
  assert.equal(osc.oscReceiveHost(), '0.0.0.0')
  osc.setOscReceiveNetwork('local')
  assert.equal(osc.oscReceiveHost(), '127.0.0.1')
  osc.setExtraOscTargets([]); osc.setOscReceiveNetwork('lan')
  assert.equal(osc.oscReceiveHost(), '0.0.0.0')
  osc.setOscReceiveNetwork('junk')
  assert.equal(osc.oscReceiveHost(), '127.0.0.1')
})

test('changing it while listening moves the open socket and keeps receiving', async () => {
  const lan = Object.values(os.networkInterfaces()).flat().find(i => i.family === 'IPv4' && !i.internal)?.address
  const port = 39217
  const got = []
  osc.setOscReceiveNetwork('local')
  const off = osc.addOscListener(address => got.push(address), port)
  const { createOscMessage } = require('../modules/vrchat/osc/oscEncode')
  const socket = dgram.createSocket('udp4')
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
  const send = (address, host) => new Promise(resolve => socket.send(createOscMessage(address, [{ type: 'int', value: 1 }]), port, host, () => resolve()))
  try {
    await wait(100)
    await send('/local', '127.0.0.1')
    if (lan) await send('/blocked', lan)
    await wait(150)
    assert.deepEqual(got, ['/local'])
    osc.setOscReceiveNetwork('lan')
    await wait(100)
    await send('/again', '127.0.0.1')
    if (lan) await send('/lan', lan)
    await wait(150)
    assert.deepEqual(got, lan ? ['/local', '/again', '/lan'] : ['/local', '/again'])
  } finally { off(); socket.close(); osc.setOscReceiveNetwork('auto') }
})
