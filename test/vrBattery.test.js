'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { sanitize, getVrBattery, startVrBattery, stopVrBattery } = require('../modules/vrchat/vr/vrBattery')

test('SteamVR helper response requires a devices array', () => {
  assert.throws(() => sanitize(null), /Invalid/)
  assert.throws(() => sanitize({ available: true }), /Invalid/)
})

test('SteamVR helper sanitizes roles, battery bounds and names', () => {
  const data = sanitize({ available: true, devices: [
    { role: 'tracker', name: 'A'.repeat(200), battery: 1.5, connected: true, charging: true },
    { role: 'malicious', battery: -2, connected: 'yes' },
    { role: 'hmd', battery: null, tracked: false }
  ] })
  assert.equal(data.available, true)
  assert.equal(data.devices.length, 3)
  assert.equal(data.devices[0].battery, 1)
  assert.equal(data.devices[0].name.length, 100)
  assert.equal(data.devices[1].role, 'other')
  assert.equal(data.devices[1].battery, 0)
  assert.equal(data.devices[1].connected, false)
  assert.equal(data.devices[2].battery, null)
  assert.equal(data.devices[2].tracked, false)
})

test('SteamVR helper limits output and provides safe unavailable reason', () => {
  const data = sanitize({ available: false, reason: 'x'.repeat(300), devices: Array(100).fill({ role: 'tracker', battery: 0.4 }) })
  assert.equal(data.devices.length, 64)
  assert.equal(data.reason.length, 160)
})

test('SteamVR monitor can stop and returns a defensive copy', () => {
  startVrBattery(() => {}, 5000)
  stopVrBattery()
  const first = getVrBattery()
  first.devices.push({ role: 'fake' })
  assert.equal(getVrBattery().devices.some(d => d.role === 'fake'), false)
})

test('devices come from SteamVR, and an error becomes a plain reason', () => {
  const { _test } = require('../modules/vrchat/vr/vrBattery')
  const seen = []
  _test.setReader(() => [{ role: 'left', name: 'Index', battery: 0.5, charging: true, connected: true }, { role: 'base-station', battery: null, connected: true }])
  startVrBattery(s => seen.push(s)); stopVrBattery()
  _test.setReader(() => { throw new Error('Could not connect to SteamVR') })
  startVrBattery(s => seen.push(s)); stopVrBattery()
  assert.equal(seen[0].available, true)
  assert.deepEqual(seen[0].devices.map(d => [d.role, d.battery, d.charging]), [['left', 0.5, true], ['base-station', null, null]])
  assert.equal(seen[1].available, false)
  assert.match(seen[1].reason, /Could not connect/)
})

test('low battery warns once per device, and again only after charging', () => {
  const { createLowBatteryWatch } = require('../modules/vrchat/vr/vrBattery')
  const w = createLowBatteryWatch()
  const dev = (battery, charging = false, index = 3) => ({ index, role: 'left', name: 'Knuckles', battery, charging })
  const low = (...d) => w.update(d, 0.2).length
  assert.equal(low(dev(0.5)), 0)
  assert.equal(low(dev(0.19), dev(0.1, false, 4)), 2, 'each device')
  assert.equal(low(dev(0.15)), 0, 'not repeated')
  assert.equal(low(dev(0.21)), 0); assert.equal(low(dev(0.19)), 0, 'hovering around the level')
  assert.equal(low(dev(0.19, true)), 0); assert.equal(low(dev(0.18)), 1, 'unplugged again while low')
  assert.equal(low({ ...dev(null), index: 8 }, dev(0, false, 9)), 0, 'no reading')
})
