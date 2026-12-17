'use strict'
// OpenVR bindings without SteamVR: build a fake C function table in memory whose
// entries are koffi callbacks (real C function pointers into JS), bind it exactly the
// way openvrApi binds SteamVR's table, and check each call reaches the right slot.

const { test } = require('node:test')
const assert = require('node:assert/strict')
const koffi = require('koffi')
const api = require('../modules/vr/overlay/openvrApi')
const { OVERLAY_FIELDS, SYSTEM_FIELDS } = require('../modules/vr/overlay/openvrFnTables')

test('struct sizes match the Windows C layout SteamVR writes into', () => {
  // HmdMatrix34_t float[3][4]; TrackedDevicePose_t 48+12+12+4+1+1 -> 80;
  // VRControllerState_t uint32 + pad + 2x uint64 + 5x {float,float} -> 64.
  const { HmdMatrix34, TrackedDevicePose, ControllerState } = api.structSizes()
  assert.deepEqual([HmdMatrix34, TrackedDevicePose, ControllerState], [48, 80, 64])
})

test('generated tables: the methods we call exist, in the header order', () => {
  assert.equal(OVERLAY_FIELDS.length, 84)
  assert.equal(SYSTEM_FIELDS.length, 51)
  for (const m of Object.keys(api.OVERLAY_SIGS)) assert.ok(OVERLAY_FIELDS.includes(m), m)
  for (const m of Object.keys(api.SYSTEM_SIGS)) assert.ok(SYSTEM_FIELDS.includes(m), m)
  assert.ok(OVERLAY_FIELDS.indexOf('ShowOverlay') < OVERLAY_FIELDS.indexOf('SetOverlayRaw'))
})

// koffi.register (JS callbacks as C function pointers) crashes in koffi 3.1.0 on Node 24,
// so the stand-ins are real kernel32 functions placed in the slots SteamVR's table uses.
test('a bound table calls the function in the right slot, with arguments and return values', () => {
  const k32 = koffi.load('kernel32.dll')
  const moduleHandle = k32.func('void * __stdcall GetModuleHandleA(const char *)')('kernel32.dll')
  const proc = k32.func('void * __stdcall GetProcAddress(void *, const char *)')
  const table = Buffer.alloc(8 * OVERLAY_FIELDS.length)
  const slot = (field, fnName) => koffi.encode(table, 8 * OVERLAY_FIELDS.indexOf(field), 'void *', proc(moduleHandle, fnName))
  slot('ShowOverlay', 'MulDiv')          // a late slot (index 43)
  slot('SetOverlayRaw', 'lstrlenA')       // a later one (index 63)
  slot('FindOverlay', 'GetTickCount')     // the first slot
  const bound = api.bindTable(table, OVERLAY_FIELDS, {
    ShowOverlay: 'int __stdcall MulDivT(int a, int b, int c)',
    SetOverlayRaw: 'int __stdcall LenT(const char *s)',
    FindOverlay: 'uint32_t __stdcall TickT()'
  }, 'StandIn')
  assert.equal(bound.ShowOverlay(6, 7, 2), 21, 'arguments in, result out')
  assert.equal(bound.SetOverlayRaw('KitsuNexus.alerts'), 17, 'strings passed through')
  assert.ok(bound.FindOverlay() > 0)
})

test('a missing method in the table is reported, not called', () => {
  api.structSizes()
  const table = Buffer.alloc(8 * OVERLAY_FIELDS.length)
  assert.throws(() => api.bindTable(table, OVERLAY_FIELDS, { ShowOverlay: api.OVERLAY_SIGS.ShowOverlay }, 'Empty'), /did not provide/)
})

test('binding the same table twice works (Stop then Start again)', () => {
  const k32 = koffi.load('kernel32.dll')
  const moduleHandle = k32.func('void * __stdcall GetModuleHandleA(const char *)')('kernel32.dll')
  const proc = k32.func('void * __stdcall GetProcAddress(void *, const char *)')
  const table = Buffer.alloc(8 * OVERLAY_FIELDS.length)
  koffi.encode(table, 8 * OVERLAY_FIELDS.indexOf('ShowOverlay'), 'void *', proc(moduleHandle, 'MulDiv'))
  for (let i = 0; i < 2; i++) {
    const bound = api.bindTable(table, OVERLAY_FIELDS, { ShowOverlay: api.OVERLAY_SIGS.ShowOverlay }, 'IVROverlay')
    assert.equal(typeof bound.ShowOverlay, 'function')
  }
})

test('device list: hands, batteries and names; missing values are null', () => {
  const gear = {
    0: { cls: 1, name: 'Vive Pro' }, // wired headset: no battery
    3: { cls: 2, name: 'Knuckles Left', battery: 0.75, charging: false },
    4: { cls: 2, name: 'Knuckles Right', battery: 0.4, charging: true },
    5: { cls: 3, battery: 1 },
    6: { cls: 4, name: 'Base' }
  }
  const prop = (pick, none) => (i, id, e) => { const v = pick(gear[i], id); if (v === undefined) { e[0] = 1; return none } return v }
  const s = {
    GetTrackedDeviceIndexForControllerRole: role => role === 1 ? 3 : 4,
    IsTrackedDeviceConnected: i => !!gear[i],
    GetTrackedDeviceClass: i => gear[i].cls,
    GetTrackedDeviceActivityLevel: i => i === 0 ? 1 : 0,
    GetDeviceToAbsoluteTrackingPose: () => {}, // leaves every pose zeroed: nothing tracked
    GetBoolTrackedDeviceProperty: prop((d, id) => id === 1026 ? d.battery !== undefined : d.charging, false),
    GetFloatTrackedDeviceProperty: prop(d => d.battery, 0),
    GetStringTrackedDeviceProperty: (i, id, buf, size, e) => { if (!gear[i].name) { e[0] = 1; return 0 } return buf.write(gear[i].name + '\0') }
  }
  assert.deepEqual(api.readDevices(s).map(d => [d.role, d.name, d.battery, d.charging]), [
    ['hmd', 'Vive Pro', null, null], ['left', 'Knuckles Left', 0.75, false], ['right', 'Knuckles Right', 0.4, true],
    ['tracker', '', 1, null], ['base-station', 'Base', null, null]
  ])
  const list = api.readDevices(s)
  assert.deepEqual(list.map(d => d.proximity), [true, null, null, null, null], 'only the headset knows if it is worn')
  assert.ok(list.every(d => d.tracked === false))
})
