'use strict'
// Low-level SteamVR (OpenVR) bindings through koffi, for the VR overlay and the hand
// frame. MAIN process, Windows only. Signatures are transcribed from Valve's
// openvr_capi.h (SDK 2.18.4); the table field orders are generated into openvrFnTables.js.
//
// How the C API works: VR_GetGenericInterface("FnTable:<Interface>_<ver>") returns a
// pointer to a struct of function pointers. koffi decodes each field as an address, and
// koffi.decode(address, prototype) turns it into a callable function. (The old
// openvrOverlay.js asked for "IVROverlay_026" without the FnTable: prefix, which returns
// a C++ object, and called the fields directly; koffi 3 returns them as numbers, so
// that path could never have worked on a headset.)
//
// Verified here: header field order/signatures, struct sizes (see tests), and that
// koffi.decode(address, proto) produces a callable function. NOT verified: any call
// against a running SteamVR with a headset - none was available.

const fs = require('fs')
const path = require('path')
const { SYSTEM_VERSION, SYSTEM_FIELDS, OVERLAY_VERSION, OVERLAY_FIELDS } = require('./openvrFnTables')

const APP_TYPE_OVERLAY = 2
const APP_TYPE_BACKGROUND = 3 // only connects when SteamVR is already running; never starts it
const ORIGIN_STANDING = 1
const HMD_INDEX = 0
const INVALID_INDEX = 0xFFFFFFFF
const MAX_DEVICES = 64
const ROLE = { left: 1, right: 2 }
const EYE = { left: 0, right: 1 }
// ETrackedDeviceClass and the ETrackedDeviceProperty values read by devices().
const DEVICE_CLASS = { 1: 'hmd', 2: 'controller', 3: 'tracker', 4: 'base-station' }
const PROP = { modelNumber: 1001, isCharging: 1011, battery: 1012, hasBattery: 1026 }
const TRIGGER_AXIS = 1 // legacy input: rAxis[1] is the trigger on every SteamVR controller

let koffi = null
const getKoffi = () => koffi || (koffi = require('koffi')) // lazy: a broken native addon must not stop app start-up

function findOpenVrDll () {
  const candidates = []
  try {
    const { execFileSync } = require('child_process')
    const out = execFileSync('reg', ['query', 'HKEY_CURRENT_USER\\Software\\Valve\\Steam', '/v', 'SteamPath'], { encoding: 'utf8', windowsHide: true })
    const m = out.match(/SteamPath\s+REG_SZ\s+(.+)/)
    if (m) candidates.push(path.join(m[1].trim(), 'steamapps', 'common', 'SteamVR', 'bin', 'win64', 'openvr_api.dll'))
  } catch (_) {}
  candidates.push(
    'C:\\Program Files (x86)\\Steam\\steamapps\\common\\SteamVR\\bin\\win64\\openvr_api.dll',
    'C:\\Program Files\\Steam\\steamapps\\common\\SteamVR\\bin\\win64\\openvr_api.dll'
  )
  return candidates.find(p => { try { return fs.existsSync(p) } catch (_) { return false } }) || null
}

// Signatures of the methods we call, from openvr_capi.h. Buffers are passed as void *.
const SYSTEM_SIGS = {
  GetProjectionRaw: 'void __stdcall GetProjectionRawFn(int eEye, _Out_ float *pfLeft, _Out_ float *pfRight, _Out_ float *pfTop, _Out_ float *pfBottom)',
  GetEyeToHeadTransform: 'HmdMatrix34_t __stdcall GetEyeToHeadTransformFn(int eEye)',
  GetDeviceToAbsoluteTrackingPose: 'void __stdcall GetDeviceToAbsoluteTrackingPoseFn(int eOrigin, float fPredictedSecondsToPhotonsFromNow, void *pTrackedDevicePoseArray, uint32_t unTrackedDevicePoseArrayCount)',
  GetTrackedDeviceIndexForControllerRole: 'uint32_t __stdcall GetTrackedDeviceIndexForControllerRoleFn(int unDeviceType)',
  GetControllerState: 'bool __stdcall GetControllerStateFn(uint32_t unControllerDeviceIndex, void *pControllerState, uint32_t unControllerStateSize)',
  TriggerHapticPulse: 'void __stdcall TriggerHapticPulseFn(uint32_t unControllerDeviceIndex, uint32_t unAxisId, uint16_t usDurationMicroSec)',
  GetTrackedDeviceActivityLevel: 'int __stdcall GetTrackedDeviceActivityLevelFn(uint32_t unDeviceId)',
  GetTrackedDeviceClass: 'int __stdcall GetTrackedDeviceClassFn(uint32_t unDeviceIndex)',
  IsTrackedDeviceConnected: 'bool __stdcall IsTrackedDeviceConnectedFn(uint32_t unDeviceIndex)',
  GetBoolTrackedDeviceProperty: 'bool __stdcall GetBoolTrackedDevicePropertyFn(uint32_t unDeviceIndex, int prop, _Out_ int *pError)',
  GetFloatTrackedDeviceProperty: 'float __stdcall GetFloatTrackedDevicePropertyFn(uint32_t unDeviceIndex, int prop, _Out_ int *pError)',
  GetStringTrackedDeviceProperty: 'uint32_t __stdcall GetStringTrackedDevicePropertyFn(uint32_t unDeviceIndex, int prop, void *pchValue, uint32_t unBufferSize, _Out_ int *pError)'
}
const OVERLAY_SIGS = {
  CreateOverlay: 'int __stdcall CreateOverlayFn(const char *pchOverlayKey, const char *pchOverlayName, _Out_ uint64_t *pOverlayHandle)',
  DestroyOverlay: 'int __stdcall DestroyOverlayFn(uint64_t ulOverlayHandle)',
  GetOverlayErrorNameFromEnum: 'const char * __stdcall GetOverlayErrorNameFromEnumFn(int error)',
  SetOverlayAlpha: 'int __stdcall SetOverlayAlphaFn(uint64_t ulOverlayHandle, float fAlpha)',
  SetOverlaySortOrder: 'int __stdcall SetOverlaySortOrderFn(uint64_t ulOverlayHandle, uint32_t unSortOrder)',
  SetOverlayWidthInMeters: 'int __stdcall SetOverlayWidthInMetersFn(uint64_t ulOverlayHandle, float fWidthInMeters)',
  SetOverlayTransformAbsolute: 'int __stdcall SetOverlayTransformAbsoluteFn(uint64_t ulOverlayHandle, int eTrackingOrigin, HmdMatrix34_t *pmatTrackingOriginToOverlayTransform)',
  SetOverlayTransformTrackedDeviceRelative: 'int __stdcall SetOverlayTransformTrackedDeviceRelativeFn(uint64_t ulOverlayHandle, uint32_t unTrackedDevice, HmdMatrix34_t *pmatTrackedDeviceToOverlayTransform)',
  ShowOverlay: 'int __stdcall ShowOverlayFn(uint64_t ulOverlayHandle)',
  HideOverlay: 'int __stdcall HideOverlayFn(uint64_t ulOverlayHandle)',
  SetOverlayRaw: 'int __stdcall SetOverlayRawFn(uint64_t ulOverlayHandle, void *pvBuffer, uint32_t unWidth, uint32_t unHeight, uint32_t unBytesPerPixel)',
  SetOverlayTexture: 'int __stdcall SetOverlayTextureFn(uint64_t ulOverlayHandle, void *pTexture)'
}

let types = null
function getTypes () {
  if (types) return types
  const k = getKoffi()
  const HmdMatrix34 = k.struct('HmdMatrix34_t', { m: k.array('float', 12) })
  const HmdVector3 = k.struct('HmdVector3_t', { v: k.array('float', 3) })
  // Windows: natural alignment (the header's pack(4) is Linux/macOS only).
  const TrackedDevicePose = k.struct('TrackedDevicePose_t', {
    mDeviceToAbsoluteTracking: HmdMatrix34, vVelocity: HmdVector3, vAngularVelocity: HmdVector3,
    eTrackingResult: 'int', bPoseIsValid: 'bool', bDeviceIsConnected: 'bool'
  })
  const ControllerAxis = k.struct('VRControllerAxis_t', { x: 'float', y: 'float' })
  const ControllerState = k.struct('VRControllerState_t', {
    unPacketNum: 'uint32_t', ulButtonPressed: 'uint64_t', ulButtonTouched: 'uint64_t', rAxis: k.array(ControllerAxis, 5)
  })
  types = { HmdMatrix34, TrackedDevicePose, ControllerState }
  return types
}

// koffi type names are global: a named type declared twice throws, which would break
// a second Start after Stop. Layouts are anonymous and prototypes are made once.
const protoCache = new Map()
const layoutCache = new Map()
function protoFor (sig) {
  if (!protoCache.has(sig)) protoCache.set(sig, getKoffi().proto(sig))
  return protoCache.get(sig)
}
function layoutFor (fields) {
  const key = fields.join(',')
  if (!layoutCache.has(key)) {
    const layout = {}
    for (const f of fields) layout[f] = 'void *'
    layoutCache.set(key, getKoffi().struct(layout))
  }
  return layoutCache.get(key)
}

// A table of callable functions for the names in `sigs`, read from the C function table.
function bindTable (address, fields, sigs, name) {
  const k = getKoffi()
  getTypes()
  const table = k.decode(address, layoutFor(fields))
  const bound = {}
  for (const [method, sig] of Object.entries(sigs)) {
    if (!fields.includes(method)) throw new Error(`${name} has no ${method}`)
    const ptr = table[method]
    if (!ptr) throw new Error(`SteamVR did not provide ${name}.${method}`)
    bound[method] = k.decode(ptr, protoFor(sig))
  }
  return bound
}

let lib = null
let fn = null
let sys = null
let ovl = null

function loadLibrary () {
  if (lib) return
  const dll = findOpenVrDll()
  if (!dll) throw new Error('SteamVR is not installed (openvr_api.dll not found).')
  lib = getKoffi().load(dll)
  fn = {
    init: lib.func('void * VR_InitInternal(_Out_ int *peError, int eApplicationType)'),
    shutdown: lib.func('void VR_ShutdownInternal()'),
    isRuntimeInstalled: lib.func('bool VR_IsRuntimeInstalled()'),
    initErrorText: lib.func('const char * VR_GetVRInitErrorAsEnglishDescription(int error)'),
    getInterface: lib.func('void * VR_GetGenericInterface(const char *pchInterfaceVersion, _Out_ int *peError)')
  }
}

function isAvailable () {
  try { loadLibrary(); return !!fn.isRuntimeInstalled() } catch (_) { return false }
}

function connect (appType) {
  loadLibrary()
  const err = [0]
  if (!fn.init(err, appType)) {
    throw new Error(`Could not connect to SteamVR (${fn.initErrorText(err[0]) || `error ${err[0]}`}). Start SteamVR with your headset on first.`)
  }
}
function getTable (version, fields, sigs, name) {
  const e = [0]
  const address = fn.getInterface(version, e)
  if (!address) throw new Error(`This SteamVR version does not offer ${version.slice(8)} (error ${e[0]}). Update SteamVR.`)
  return bindTable(address, fields, sigs, name)
}

// Run `read` with a connection: the overlay's when it is on, otherwise one that is closed
// again straight away (so SteamVR can quit without waiting for this app). Synchronous, so the
// overlay can't start halfway through. Throws when SteamVR isn't running.
function withConnection (read) {
  if (sys) return read()
  connect(APP_TYPE_BACKGROUND)
  try {
    sys = getTable(SYSTEM_VERSION, SYSTEM_FIELDS, SYSTEM_SIGS, 'IVRSystem')
    return read()
  } finally { shutdown() }
}

function init () {
  if (sys && ovl) return
  connect(APP_TYPE_OVERLAY)
  try {
    sys = getTable(SYSTEM_VERSION, SYSTEM_FIELDS, SYSTEM_SIGS, 'IVRSystem')
    ovl = getTable(OVERLAY_VERSION, OVERLAY_FIELDS, OVERLAY_SIGS, 'IVROverlay')
  } catch (error) {
    shutdown()
    throw error
  }
}

// GPU textures for overlay images (d3dTextures.js), created on first use.
let textures = null
let texturesFailed = false

function shutdown () {
  if (textures) { try { textures.dispose() } catch (_) {} textures = null }
  texturesFailed = false
  sys = null; ovl = null
  if (fn) { try { fn.shutdown() } catch (_) {} }
}

const isConnected = () => !!(sys && ovl)
function need () { if (!sys || !ovl) throw new Error('SteamVR is not connected.') }
function check (code, what) {
  if (!code) return
  let name = `error ${code}`
  try { name = ovl.GetOverlayErrorNameFromEnum(code) || name } catch (_) {}
  throw new Error(`${what} failed: ${name}`)
}
const matrix = m => ({ m: Array.from(m, Number) })

const overlay = {
  create (key, name) {
    need()
    const out = [0n]
    check(ovl.CreateOverlay(key, name, out), 'CreateOverlay')
    return out[0]
  },
  destroy: handle => { need(); if (textures) textures.forget(handle); check(ovl.DestroyOverlay(handle), 'DestroyOverlay') },
  show: handle => { need(); check(ovl.ShowOverlay(handle), 'ShowOverlay') },
  hide: handle => { need(); check(ovl.HideOverlay(handle), 'HideOverlay') },
  setWidth: (handle, meters) => { need(); check(ovl.SetOverlayWidthInMeters(handle, meters), 'SetOverlayWidthInMeters') },
  setAlpha: (handle, alpha) => { need(); check(ovl.SetOverlayAlpha(handle, alpha), 'SetOverlayAlpha') },
  setSortOrder: (handle, order) => { need(); check(ovl.SetOverlaySortOrder(handle, order), 'SetOverlaySortOrder') },
  setTransformAbsolute: (handle, m) => { need(); check(ovl.SetOverlayTransformAbsolute(handle, ORIGIN_STANDING, matrix(m)), 'SetOverlayTransformAbsolute') },
  setTransformDeviceRelative: (handle, deviceIndex, m) => { need(); check(ovl.SetOverlayTransformTrackedDeviceRelative(handle, deviceIndex, matrix(m)), 'SetOverlayTransformTrackedDeviceRelative') },
  // RGBA, 4 bytes per pixel. SteamVR only accepts about 200 of these per process
  // (then every overlay's SetOverlayRaw fails), so use setImage for anything that changes.
  setRaw: (handle, rgba, width, height) => { need(); check(ovl.SetOverlayRaw(handle, rgba, width, height, 4), 'SetOverlayRaw') },
  // An image for the overlay, 4 bytes per pixel in 'bgra' (Electron's paint) or 'rgba'
  // order. Goes through a Direct3D 11 texture (no upload limit); if Direct3D can't start,
  // falls back to SetOverlayRaw (converting BGRA to RGBA).
  setImage (handle, pixels, width, height, format = 'bgra') {
    need()
    if (!texturesFailed) {
      try {
        textures ||= require('./d3dTextures').createTexturePool({ koffi: getKoffi })
        check(ovl.SetOverlayTexture(handle, textures.upload(handle, pixels, width, height, format)), 'SetOverlayTexture')
        return 'texture'
      } catch (err) {
        if (/SetOverlayTexture failed/.test(err.message)) throw err
        texturesFailed = true // no Direct3D 11 here: raw from now on
      }
    }
    const rgba = format === 'bgra' ? swapRedBlue(Buffer.from(pixels)) : pixels
    check(ovl.SetOverlayRaw(handle, rgba, width, height, 4), 'SetOverlayRaw')
    return 'raw'
  }
}

function swapRedBlue (buf) {
  for (let i = 0; i + 3 < buf.length; i += 4) { const b = buf[i]; buf[i] = buf[i + 2]; buf[i + 2] = b }
  return buf
}

function readPoses (s, indices) {
  const { TrackedDevicePose } = getTypes()
  const k = getKoffi()
  const size = k.sizeof(TrackedDevicePose)
  const count = Math.max(...indices) + 1
  const buf = Buffer.alloc(size * count)
  s.GetDeviceToAbsoluteTrackingPose(ORIGIN_STANDING, 0, buf, count)
  const out = {}
  for (const i of indices) {
    const p = k.decode(buf, i * size, TrackedDevicePose)
    out[i] = { valid: !!p.bPoseIsValid, connected: !!p.bDeviceIsConnected, matrix: Array.from(p.mDeviceToAbsoluteTracking.m) }
  }
  return out
}

const system = {
  controllerIndex (hand) {
    need()
    const index = sys.GetTrackedDeviceIndexForControllerRole(ROLE[hand])
    return index === INVALID_INDEX || index >= MAX_DEVICES ? null : index
  },
  // Poses for the headset and the given device indices, in standing space.
  poses (indices = [HMD_INDEX]) { need(); return readPoses(sys, indices) },
  trigger (deviceIndex) {
    need()
    const { ControllerState } = getTypes()
    const k = getKoffi()
    const size = k.sizeof(ControllerState)
    const buf = Buffer.alloc(size)
    if (!sys.GetControllerState(deviceIndex, buf, size)) return 0
    return k.decode(buf, ControllerState).rAxis[TRIGGER_AXIS].x || 0
  },
  projectionRaw (eye = 'left') {
    need()
    const l = [0]; const r = [0]; const t = [0]; const b = [0]
    sys.GetProjectionRaw(EYE[eye], l, r, t, b)
    return { left: l[0], right: r[0], top: t[0], bottom: b[0] }
  },
  eyeToHead: (eye = 'left') => { need(); return Array.from(sys.GetEyeToHeadTransform(EYE[eye]).m) },
  haptic: (deviceIndex, micros = 1500) => { need(); sys.TriggerHapticPulse(deviceIndex, 0, Math.min(3999, Math.max(0, micros | 0))) }
}

// Connected devices with their battery, read through an IVRSystem table (`s`). Anything the
// device doesn't report is null: a wired headset has no battery, base stations neither.
function readDevices (s) {
  const prop = (method, index, id) => {
    const e = [0]
    const value = s[method](index, id, e)
    return e[0] ? null : value
  }
  const hands = { [s.GetTrackedDeviceIndexForControllerRole(ROLE.left)]: 'left', [s.GetTrackedDeviceIndexForControllerRole(ROLE.right)]: 'right' }
  const list = []
  for (let i = 0; i < MAX_DEVICES; i++) {
    if (!s.IsTrackedDeviceConnected(i)) continue
    const role = DEVICE_CLASS[s.GetTrackedDeviceClass(i)]
    if (!role) continue
    const buf = Buffer.alloc(256)
    const e = [0]
    const length = s.GetStringTrackedDeviceProperty(i, PROP.modelNumber, buf, buf.length, e)
    const hasBattery = prop('GetBoolTrackedDeviceProperty', i, PROP.hasBattery) === true
    list.push({
      index: i,
      role: role === 'controller' ? hands[i] || role : role,
      name: e[0] || length < 2 ? '' : buf.toString('utf8', 0, Math.min(length, buf.length) - 1),
      battery: hasBattery ? prop('GetFloatTrackedDeviceProperty', i, PROP.battery) : null,
      charging: hasBattery ? prop('GetBoolTrackedDeviceProperty', i, PROP.isCharging) : null,
      connected: true,
      // EDeviceActivityLevel 1 and 2: someone is wearing the headset (or just took it off).
      proximity: role === 'hmd' ? [1, 2].includes(s.GetTrackedDeviceActivityLevel(i)) : null
    })
  }
  if (list.length) {
    const poses = readPoses(s, list.map(d => d.index))
    for (const d of list) d.tracked = poses[d.index].valid
  }
  return list
}
const devices = () => withConnection(() => readDevices(sys))

// Struct sizes, for the tests: they must match the C layout SteamVR writes into.
function structSizes () {
  const { HmdMatrix34, TrackedDevicePose, ControllerState } = getTypes()
  const k = getKoffi()
  return { HmdMatrix34: k.sizeof(HmdMatrix34), TrackedDevicePose: k.sizeof(TrackedDevicePose), ControllerState: k.sizeof(ControllerState) }
}

module.exports = { HMD_INDEX, findOpenVrDll, isAvailable, init, shutdown, isConnected, overlay, system, devices, readDevices, structSizes, bindTable, SYSTEM_SIGS, OVERLAY_SIGS }
