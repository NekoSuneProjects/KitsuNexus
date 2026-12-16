'use strict'
// GPU textures for SteamVR overlays (Windows, Direct3D 11 through koffi).
//
// Why: SteamVR's SetOverlayRaw stops working for the whole process after about 200
// uploads (measured on SteamVR 2.18: upload 202 and every later one fail with
// VROverlayError_RequestFailed, any size, until the process disconnects). Live panels
// repaint far more often than that. SetOverlayTexture with a shareable D3D11 texture
// has no such limit and is how other overlay apps feed SteamVR.
//
// One texture per overlay, rewritten in place (UpdateSubresource) when the page
// repaints and recreated only when its size or pixel format changes. Electron's
// off-screen frames are BGRA, which D3D takes as-is (no per-pixel conversion).
//
// With graphics acceleration on, Electron can hand over the page as a GPU texture
// instead (copyShared): it is copied on the graphics card and never touches the CPU.
// SteamVR can't take that one directly, since its handle is of the newer NT kind.
//
// COM calls go through each object's vtable; the slot numbers are from d3d11.h:
//   IUnknown: 0 QueryInterface, 2 Release   ID3D11Device: 5 CreateTexture2D
//   ID3D11Device1: 48 OpenSharedResource1   ID3D11Texture2D: 10 GetDesc
//   ID3D11DeviceContext: 46 CopySubresourceRegion, 48 UpdateSubresource, 111 Flush

const DRIVER_TYPE_HARDWARE = 1
const CREATE_DEVICE_BGRA_SUPPORT = 0x20
const SDK_VERSION = 7
const FORMAT = Object.freeze({ bgra: 87, rgba: 28 }) // DXGI_FORMAT_B8G8R8A8_UNORM / R8G8B8A8_UNORM
const BIND_SHADER_RESOURCE = 0x8
const MISC_SHARED = 0x2 // SteamVR opens the texture through its shared handle
const TEXTURE_TYPE_DIRECTX = 0
const COLOR_SPACE_AUTO = 0

// GUIDs as they lie in memory.
const IID_DEVICE1 = Buffer.from('29fb4ba0ef08d643a49ca9bdbdcbe686', 'hex') // a04bfb29-08ef-43d6-a49c-a9bdbdcbe686
const IID_TEXTURE2D = Buffer.from('f2aa156f08d2894e9ab4489535d34f9c', 'hex') // 6f15aaf2-d208-4e89-9ab4-489535d34f9c

const SLOT = Object.freeze({ QueryInterface: 0, Release: 2, CreateTexture2D: 5, OpenSharedResource1: 48, GetDesc: 10, CopySubresourceRegion: 46, UpdateSubresource: 48, Flush: 111 })
const SIGS = Object.freeze({
  QueryInterface: 'int __stdcall D3DQueryInterfaceFn(void *self, void *riid, _Out_ void **ppv)',
  OpenSharedResource1: 'int __stdcall D3DOpenSharedResource1Fn(void *self, uintptr_t hResource, void *riid, _Out_ void **ppResource)',
  GetDesc: 'void __stdcall D3DGetDescFn(void *self, void *pDesc)',
  CopySubresourceRegion: 'void __stdcall D3DCopySubresourceRegionFn(void *self, void *pDst, uint32_t DstSubresource, uint32_t DstX, uint32_t DstY, uint32_t DstZ, void *pSrc, uint32_t SrcSubresource, void *pSrcBox)',
  Release: 'uint32_t __stdcall D3DReleaseFn(void *self)',
  CreateTexture2D: 'int __stdcall D3DCreateTexture2DFn(void *self, void *pDesc, void *pInitialData, _Out_ void **ppTexture2D)',
  UpdateSubresource: 'void __stdcall D3DUpdateSubresourceFn(void *self, void *pDstResource, uint32_t DstSubresource, void *pDstBox, void *pSrcData, uint32_t SrcRowPitch, uint32_t SrcDepthPitch)',
  Flush: 'void __stdcall D3DFlushFn(void *self)'
})

// D3D11_TEXTURE2D_DESC: 11 UINTs.
function textureDesc (width, height, format) {
  const b = Buffer.alloc(44)
  const v = [width, height, 1, 1, format, 1, 0, 0 /* USAGE_DEFAULT */, BIND_SHADER_RESOURCE, 0, MISC_SHARED]
  v.forEach((x, i) => b.writeUInt32LE(x, i * 4))
  return b
}

// vr::Texture_t { void *handle; ETextureType eType; EColorSpace eColorSpace } (16 bytes on x64)
function textureStruct (address) {
  const b = Buffer.alloc(16)
  b.writeBigUInt64LE(BigInt(address), 0)
  b.writeInt32LE(TEXTURE_TYPE_DIRECTX, 8)
  b.writeInt32LE(COLOR_SPACE_AUTO, 12)
  return b
}

// koffi type names are global: declare each prototype (and load the DLL) only once.
const protos = new Map()
let createDevice = null

function createTexturePool ({ koffi = () => require('koffi') } = {}) {
  let k = null
  let device = null
  let context = null
  let calls = null
  let device1 = null // opens Electron's textures; made on first use
  const textures = new Map() // overlay handle (string) -> { ptr, width, height, format, struct }

  const proto = name => { if (!protos.has(name)) protos.set(name, k.proto(SIGS[name])); return protos.get(name) }
  const method = (obj, name) => {
    const vtbl = k.decode(obj, 'void *')
    return k.decode(k.decode(vtbl, SLOT[name] * 8, 'void *'), proto(name))
  }

  function init () {
    if (device) return
    if (process.platform !== 'win32') throw new Error('GPU overlay textures need Windows.')
    k = koffi()
    createDevice ||= k.load('d3d11.dll').func('int __stdcall D3D11CreateDevice(void *pAdapter, int DriverType, void *Software, uint32_t Flags, void *pFeatureLevels, uint32_t FeatureLevels, uint32_t SDKVersion, _Out_ void **ppDevice, _Out_ int *pFeatureLevel, _Out_ void **ppImmediateContext)')
    const dev = [null]; const level = [0]; const ctx = [null]
    const hr = createDevice(null, DRIVER_TYPE_HARDWARE, null, CREATE_DEVICE_BGRA_SUPPORT, null, 0, SDK_VERSION, dev, level, ctx)
    if (hr < 0 || !dev[0] || !ctx[0]) throw new Error(`Could not start Direct3D 11 (0x${(hr >>> 0).toString(16)}).`)
    device = dev[0]; context = ctx[0]
    calls = {
      createTexture: method(device, 'CreateTexture2D'),
      update: method(context, 'UpdateSubresource'),
      flush: method(context, 'Flush')
    }
  }

  function initShared () {
    init()
    if (device1) return
    const out = [null]
    const hr = method(device, 'QueryInterface')(device, IID_DEVICE1, out)
    if (hr < 0 || !out[0]) throw new Error(`Direct3D 11.1 is missing (0x${(hr >>> 0).toString(16)}).`)
    device1 = out[0]
    calls.openShared = method(device1, 'OpenSharedResource1')
    calls.copy = method(context, 'CopySubresourceRegion')
  }

  function release (obj) { try { method(obj, 'Release')(obj) } catch (_) {} }

  function textureFor (key, width, height, format) {
    const have = textures.get(key)
    if (have && have.width === width && have.height === height && have.format === format) return have
    if (have) { release(have.ptr); textures.delete(key) }
    const out = [null]
    const hr = calls.createTexture(device, textureDesc(width, height, FORMAT[format]), null, out)
    if (hr < 0 || !out[0]) throw new Error(`Could not create an overlay texture (0x${(hr >>> 0).toString(16)}).`)
    const tex = { ptr: out[0], width, height, format, struct: textureStruct(k.address(out[0])) }
    textures.set(key, tex)
    return tex
  }

  return {
    // Copies the pixels into this overlay's texture. Returns the Texture_t buffer
    // to pass to SetOverlayTexture.
    upload (key, pixels, width, height, format = 'bgra') {
      if (!FORMAT[format]) throw new Error(`Unknown pixel format ${format}`)
      if (pixels.length < width * height * 4) throw new Error('Image buffer is too small.')
      init()
      const tex = textureFor(String(key), width, height, format)
      calls.update(context, tex.ptr, 0, null, pixels, width * 4, 0)
      calls.flush(context)
      return tex.struct
    },
    // Same, from a texture Electron painted (the ntHandle buffer of a 'paint' event).
    // The copy runs on the graphics card just after this returns: keep the source alive
    // a moment longer. Throws when the texture is on another graphics card.
    copyShared (key, ntHandle, width, height, format = 'bgra') {
      if (!FORMAT[format]) throw new Error(`Unknown pixel format ${format}`)
      initShared()
      const out = [null]
      const hr = calls.openShared(device1, ntHandle.readBigUInt64LE(0), IID_TEXTURE2D, out)
      if (hr < 0 || !out[0]) throw new Error(`Could not open the shared texture (0x${(hr >>> 0).toString(16)}).`)
      try {
        const desc = Buffer.alloc(44)
        method(out[0], 'GetDesc')(out[0], desc)
        if (desc.readUInt32LE(0) < width || desc.readUInt32LE(4) < height || desc.readUInt32LE(16) !== FORMAT[format]) throw new Error('The shared texture has an unexpected size or format.')
        const tex = textureFor(String(key), width, height, format)
        const box = Buffer.alloc(24) // left, top, front, right, bottom, back
        ;[0, 0, 0, width, height, 1].forEach((x, i) => box.writeUInt32LE(x, i * 4))
        calls.copy(context, tex.ptr, 0, 0, 0, 0, out[0], 0, box)
        calls.flush(context)
        return tex.struct
      } finally { release(out[0]) }
    },
    forget (key) {
      const tex = textures.get(String(key))
      if (tex) { release(tex.ptr); textures.delete(String(key)) }
    },
    size: () => textures.size,
    dispose () {
      for (const tex of textures.values()) release(tex.ptr)
      textures.clear()
      if (device1) release(device1)
      if (context) release(context)
      if (device) release(device)
      device = null; device1 = null; context = null; calls = null
    }
  }
}

module.exports = { createTexturePool, textureDesc, textureStruct, FORMAT }
