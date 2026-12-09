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
  assert.deepEqual(api.structSizes(), { HmdMatrix34: 48, TrackedDevicePose: 80, ControllerState: 64 })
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
