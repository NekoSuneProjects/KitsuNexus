'use strict'
// The SteamVR side of vrPanelManager: turns its backend calls into openvrApi calls.
//   anchor 'world' -> SetOverlayTransformAbsolute (standing space)
//   anchor 'head'  -> relative to the headset (device 0)
//   anchor 'left' / 'right' -> relative to that controller. A controller that isn't
//   connected yet is remembered and attached by refreshAnchors() once it appears.
// Frames: Electron's off-screen 'paint' image (BGRA) goes to a GPU texture
// (openvrApi.overlay.setImage). Not SetOverlayRaw: SteamVR refuses every raw upload
// after about 200 per process, which live panels reach within minutes.

// BGRA -> RGBA in place, for callers that need RGBA.
function bgraToRgba (buf) {
  for (let i = 0; i + 3 < buf.length; i += 4) { const b = buf[i]; buf[i] = buf[i + 2]; buf[i + 2] = b }
  return buf
}

function createOpenVrBackend (api) {
  // handle -> { anchor, matrix, attached }
  const transforms = new Map()

  function apply (handle) {
    const t = transforms.get(handle)
    if (!t) return
    if (t.anchor === 'world') { api.overlay.setTransformAbsolute(handle, t.matrix); t.attached = true; return }
    const device = t.anchor === 'head' ? api.HMD_INDEX : api.system.controllerIndex(t.anchor)
    if (device == null) { t.attached = false; return } // controller off: try again later
    api.overlay.setTransformDeviceRelative(handle, device, t.matrix)
    t.attached = true
  }

  return {
    createOverlay (key, name) {
      const handle = api.overlay.create(key, name)
      // Pop-up alerts sit above every panel.
      if (key.endsWith('.joinAlert')) api.overlay.setSortOrder(handle, 10)
      return handle
    },
    destroyOverlay (handle) { transforms.delete(handle); api.overlay.destroy(handle) },
    setWidth: (handle, meters) => api.overlay.setWidth(handle, meters),
    setTransform (handle, anchor, matrix) { transforms.set(handle, { anchor, matrix, attached: false }); apply(handle) },
    show: handle => api.overlay.show(handle),
    hide: handle => api.overlay.hide(handle),
    setFrame (handle, image) {
      if (!image || image.isEmpty?.()) return
      const { width, height } = image.getSize()
      if (!width || !height) return
      api.overlay.setImage(handle, image.toBitmap(), width, height, 'bgra')
    },
    // With graphics acceleration on, 'paint' brings a GPU texture instead of an image.
    setSharedFrame (handle, info) {
      const { width, height } = info.codedSize
      api.overlay.setShared(handle, info.handle.ntHandle, width, height, info.pixelFormat)
    },
    // Called about once a second: attach hand panels whose controller turned on late.
    refreshAnchors () {
      let attached = 0
      for (const [handle, t] of transforms) if (!t.attached) { apply(handle); if (t.attached) attached++ }
      return attached
    }
  }
}

module.exports = { createOpenVrBackend, bgraToRgba }
