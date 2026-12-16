'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { createPlayspaceShift, createDoubleHold } = require('../modules/vr/playspaceShift')
const { multiply, invertRigid, matrixFromPose } = require('../modules/vr/overlay/vrLayout')
const openvr = require('../modules/vr/overlay/openvrApi')
const tables = require('../modules/vr/overlay/openvrFnTables')
const bindings = require('../modules/vr/overlay/vrBindings')

const ZERO = matrixFromPose([1, 0.2, -2], [0, 35, 0]) // a room that isn't lined up with the tracking
const WALLS = [0, 0, 0, 0, 2.5, 0, 3, 2.5, 0, 3, 0, 0]
const near = (a, b, e = 1e-4) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < e, `${a} / ${b}`))
const at = (m, p) => [3, 7, 11].map(i => multiply(m, [1, 0, 0, p[0], 0, 1, 0, p[1], 0, 0, 1, p[2]])[i])

function setup (settings = { enabled: true, vertical: true }) {
  const s = { grip: false, hand: [0, 1, 0], valid: true, written: null, restored: 0, time: 0, settings }
  const api = {
    system: { controllerIndex: h => h === 'right' ? 4 : null, grip: () => s.grip, haptic () {}, rawPoses: () => ({ 4: { valid: s.valid, matrix: matrixFromPose(s.hand, [10, 20, 30]) } }) },
    playspace: { read: () => ({ zero: ZERO, walls: WALLS }), write: w => { s.written = w }, restore: () => { s.restored++; s.written = null } }
  }
  s.shift = createPlayspaceShift({ api, getSettings: () => s.settings, now: () => s.time })
  s.step = (grip, hand) => { s.grip = grip; if (hand) s.hand = hand; s.time += 100; s.shift.tick() }
  s.grab = () => { s.step(true); s.step(false); s.step(true) }
  return s
}
const inWorld = (zero, raw) => at(invertRigid(zero), raw)

test('the spot you grabbed stays in your hand, and the real walls stay where they are', () => {
  const s = setup(); s.grab()
  const grabbed = inWorld(ZERO, s.hand)
  s.step(true, [0.7, 1.4, -0.3])
  near(inWorld(s.written.zero, s.hand), grabbed)
  for (let i = 0; i < WALLS.length; i += 3) near(at(s.written.zero, s.written.walls.slice(i, i + 3)), at(ZERO, WALLS.slice(i, i + 3)))
  // a second pull carries on from there
  s.step(false); s.time += 1000
  s.grab(); const again = inWorld(s.written.zero, s.hand)
  s.step(true, [0.2, 1.1, 0.4])
  near(inWorld(s.written.zero, s.hand), again)
  s.shift.reset()
  assert.deepEqual([s.restored, s.written, s.shift.offset()], [1, null, [0, 0, 0]])
})

test('one press, a slow double press or lost tracking moves nothing', () => {
  const s = setup()
  s.step(true); s.step(true, [2, 1, 0]); s.step(false)
  s.time += 1000; s.step(true); s.step(true, [3, 1, 0]); s.step(false)
  assert.equal(s.written, null)
  s.time += 1000; s.grab(); s.valid = false; s.step(true, [9, 9, 9])
  assert.equal(s.written, null)
  const hold = createDoubleHold()
  assert.deepEqual([hold(true, 0), hold(false, 50), hold(true, 100), hold(true, 5000), hold(false, 5100)], [false, false, true, true, false])
})

test('height can be left alone, distance is limited, and switching off puts you back', () => {
  const s = setup({ enabled: true, vertical: false }); s.grab()
  s.step(true, [0.5, 3, 0])
  assert.equal(s.shift.offset()[1], 0)
  s.settings = { enabled: true, vertical: true }
  s.step(true, [500, 500, 500])
  assert.ok(s.shift.offset().every((v, i) => Math.abs(v) <= [20, 5, 20][i]))
  s.settings = { enabled: false }
  s.step(true)
  assert.equal(s.restored, 1)
})

test('new OpenVR tables and structs match the header', () => {
  assert.equal(tables.CHAPERONE_FIELDS.length, 21)
  assert.equal(tables.INPUT_FIELDS.length, 34)
  for (const m of Object.keys(openvr.CHAPERONE_SIGS)) assert.ok(tables.CHAPERONE_FIELDS.includes(m), m)
  for (const m of Object.keys(openvr.INPUT_SIGS)) assert.ok(tables.INPUT_FIELDS.includes(m), m)
  const { AnalogAction, DigitalAction, ActiveActionSet } = openvr.structSizes()
  assert.deepEqual([AnalogAction, DigitalAction, ActiveActionSet], [48, 24, 32])
  assert.ok(!Object.keys(openvr.CHAPERONE_SIGS).includes('CommitWorkingCopy'), 'must never save to disk')
})

test('the bindings only use actions from the manifest, and every file is written', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kn-vr-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const manifest = JSON.parse(fs.readFileSync(bindings.writeManifest(dir), 'utf8'))
  const names = manifest.actions.map(a => a.name)
  assert.deepEqual(names, Object.values(bindings.ACTIONS))
  for (const { controller_type: type, binding_url: url } of manifest.default_bindings) {
    const b = JSON.parse(fs.readFileSync(path.join(dir, url), 'utf8'))
    assert.equal(b.controller_type, type)
    const used = b.bindings[bindings.SET].sources.flatMap(s => Object.values(s.inputs).map(i => i.output))
    assert.deepEqual([...new Set(used)].sort(), [...names].sort())
  }
})

test('every new signature can be turned into a callable function', () => {
  const koffi = require('koffi')
  const k32 = koffi.load('kernel32.dll')
  const address = k32.func('void * __stdcall GetProcAddress(void *, const char *)')(k32.func('void * __stdcall GetModuleHandleA(const char *)')('kernel32.dll'), 'GetTickCount')
  for (const [fields, sigs] of [[tables.CHAPERONE_FIELDS, openvr.CHAPERONE_SIGS], [tables.INPUT_FIELDS, openvr.INPUT_SIGS]]) {
    const table = Buffer.alloc(8 * fields.length)
    fields.forEach((_, i) => koffi.encode(table, 8 * i, 'void *', address))
    const bound = openvr.bindTable(table, fields, sigs, 'StandIn')
    for (const m of Object.keys(sigs)) assert.equal(typeof bound[m], 'function', m)
  }
  const { ActiveActionSet } = openvr.structSizes()
  assert.equal(ActiveActionSet, 32)
})
