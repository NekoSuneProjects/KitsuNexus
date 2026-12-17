'use strict'
// Hand frame, main-process side. Runs while the VR overlay is on and the feature is
// enabled (Settings → Hand frame):
//   ~30x/s: read headset + both controllers + triggers from SteamVR
//   while framing: draw a coloured outline between your hands (its own small overlay)
//   on release: buzz both controllers, grab that part of VRChat's window, and send the
//   picture to the main window's page, which runs the chosen mode (frameModes.js).
// Nothing here was testable in a headset (none available); the maths and state machine
// are unit-tested in test/handsFrame.test.js.

const { createFrameDetector, eyeRectToWindow, eyeAspect, pixelRect } = require('./frameGeometry')
const { multiply, invertRigid, positionOf, matrixFromPose } = require('../overlay/vrLayout')

const TICK_MS = 33
const QR_PAD = 0.2 // a QR code with a cut corner can't be read: take a bit more than you framed
const MIN_VISIBLE = 0.02
const NOT_VISIBLE = 'That part isn\'t visible in the VRChat window on your PC. Look straight at it and try again.'
const DEFAULT_COLORS = { leftTop: '#ff5ca0', rightTop: '#46dcff' } // pink / cyan
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))

// A transparent RGBA image with a coloured border: the frame you see between your hands.
function outlineImage (width, height, [r, g, b], border = 4) {
  const buf = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const edge = x < border || y < border || x >= width - border || y >= height - border
      const corner = (x < border * 4 || x >= width - border * 4) && (y < border * 4 || y >= height - border * 4)
      if (!edge) continue
      const i = (y * width + x) * 4
      buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = corner ? 255 : 170
    }
  }
  return buf
}

// Outline placement: midway between the hands, turned to face the headset.
function outlinePose (hmdMatrix, leftMatrix, rightMatrix) {
  const a = positionOf(leftMatrix); const b = positionOf(rightMatrix)
  const centre = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
  const head = positionOf(hmdMatrix)
  const yaw = Math.atan2(head[0] - centre[0], head[2] - centre[2]) * 180 / Math.PI
  const flat = Math.hypot(head[0] - centre[0], head[2] - centre[2])
  const pitch = -Math.atan2(head[1] - centre[1], flat) * 180 / Math.PI
  // Size in the frame's own plane: hands in head space.
  const inv = invertRigid(hmdMatrix)
  const ha = positionOf(multiply(inv, leftMatrix)); const hb = positionOf(multiply(inv, rightMatrix))
  const width = Math.max(0.05, Math.abs(ha[0] - hb[0]))
  const height = Math.max(0.05, Math.abs(ha[1] - hb[1]))
  return { matrix: matrixFromPose(centre, [pitch, yaw, 0]), width, height }
}

function createHandsFrameService ({ api, getSettings, capture, sendShot, onError = () => {}, onShotFailed = () => {}, setIntervalFn = setInterval, clearIntervalFn = clearInterval }) {
  const detector = createFrameDetector()
  let timer = null
  let outline = null // { handle, shown, color, aspect }
  let projection = null
  let busy = false

  function hideOutline () {
    if (outline?.shown) { try { api.overlay.hide(outline.handle) } catch (_) {} outline.shown = false }
  }

  function drawOutline (frame, poses, settings) {
    if (!outline) {
      outline = { handle: api.overlay.create('KitsuNexus.handsFrame', 'KitsuNexus Hand Frame'), shown: false, color: '', aspect: 0 }
      api.overlay.setSortOrder(outline.handle, 5)
    }
    const pose = outlinePose(poses.hmd.matrix, poses.left.matrix, poses.right.matrix)
    const aspect = Math.round(Math.min(4, Math.max(0.25, pose.height / pose.width)) * 20) / 20
    const color = (frame.slot === 'rightTop' ? settings.rightColor : settings.leftColor) || DEFAULT_COLORS[frame.slot] || DEFAULT_COLORS.leftTop
    if (aspect !== outline.aspect || color !== outline.color) {
      const w = 160; const h = Math.max(16, Math.round(w * aspect))
      api.overlay.setImage(outline.handle, outlineImage(w, h, rgb(color)), w, h, 'rgba')
      outline.aspect = aspect; outline.color = color
    }
    api.overlay.setWidth(outline.handle, pose.width)
    api.overlay.setTransformAbsolute(outline.handle, pose.matrix)
    if (!outline.shown) { api.overlay.show(outline.handle); outline.shown = true }
  }

  async function shoot (frame, settings) {
    busy = true
    try {
      const mode = frame.slot === 'rightTop' ? settings.rightTopMode : settings.leftTopMode
      const eye = eyeAspect(projection)
      const image = await capture(windowAspect => {
        const rect = eyeRectToWindow(frame.rect, settings.calibration, { eyeAspect: eye, windowAspect }, mode === 'qr' ? QR_PAD : 0)
        if (rect.w < MIN_VISIBLE || rect.h < MIN_VISIBLE) throw new Error(NOT_VISIBLE)
        return rect
      })
      sendShot({ mode, slot: frame.slot, image })
    } catch (err) {
      onError(err)
      onShotFailed(err)
    } finally { busy = false }
  }

  function tick () {
    const settings = getSettings()
    if (!settings.enabled) { detector.reset(); hideOutline(); return }
    const leftIndex = api.system.controllerIndex('left')
    const rightIndex = api.system.controllerIndex('right')
    if (leftIndex == null || rightIndex == null) { detector.reset(); hideOutline(); return }
    projection ||= api.system.projectionRaw('left')
    const p = api.system.poses([api.HMD_INDEX, leftIndex, rightIndex])
    const poses = { hmd: p[api.HMD_INDEX], left: p[leftIndex], right: p[rightIndex] }
    const triggers = { left: api.system.trigger(leftIndex), right: api.system.trigger(rightIndex) }
    const r = detector.update({ ...poses, triggers, projection })
    if (r.state === 'framing' && r.rect && poses.left.valid && poses.right.valid && poses.hmd.valid) drawOutline(r, poses, settings)
    else hideOutline()
    if (r.event === 'capture' && !busy) {
      for (const i of [leftIndex, rightIndex]) { try { api.system.haptic(i, 2500) } catch (_) {} }
      shoot(r, settings)
    }
  }

  return {
    start () {
      if (timer) return
      timer = setIntervalFn(() => { try { tick() } catch (err) { onError(err) } }, TICK_MS)
    },
    stop () {
      if (timer) { clearIntervalFn(timer); timer = null }
      detector.reset()
      if (outline) { try { api.overlay.destroy(outline.handle) } catch (_) {} outline = null }
      projection = null
    },
    tick // exposed for tests
  }
}

// Grab part of VRChat's window. `rect` is a fraction of the window's client area, or a
// function that returns one for the window's shape (width / height).
// Screen capture (not window capture): Windows can't capture a DirectX game window
// directly, but the whole screen is fine (same reason as the OCR translator).
// The VRChat window itself, even when other windows cover it (SteamVR's headset window,
// KitsuNexus...). Its capture includes the title bar and borders: cut out the game area.
async function captureVrchatWindow (rect, win, desktopCapturer) {
  if (!win.hwnd || !win.frame || !(win.frame.width > 0 && win.frame.height > 0)) throw new Error('its window size is unknown')
  const sources = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: win.frame.width, height: win.frame.height } })
  const source = sources.find(s => String(s.id).startsWith(`window:${win.hwnd}:`))
  if (!source) throw new Error('Windows did not list it for capture (minimised, or an exclusive fullscreen game)')
  if (source.thumbnail.isEmpty()) throw new Error('Windows returned an empty picture of it')
  const shot = source.thumbnail
  const real = shot.getSize()
  // The thumbnail can be a little smaller than the frame (it skips the invisible bottom
  // border): map frame coordinates with the thumbnail's own scale.
  const sx = real.width / win.frame.width
  const area = { x: (win.x - win.frame.x) * sx, y: (win.y - win.frame.y) * sx, width: win.width * sx, height: win.height * sx }
  const px = pixelRect(rect, Math.round(area.width), Math.round(area.height))
  const crop = { x: Math.round(area.x) + px.x, y: Math.round(area.y) + px.y, width: px.width, height: px.height }
  crop.x = Math.max(0, Math.min(real.width - 1, crop.x)); crop.y = Math.max(0, Math.min(real.height - 1, crop.y))
  crop.width = Math.max(1, Math.min(crop.width, real.width - crop.x)); crop.height = Math.max(1, Math.min(crop.height, real.height - crop.y))
  return shot.crop(crop)
}

async function captureVrchatRegion (area, { desktopCapturer, screen, readGameWindow }) {
  const win = readGameWindow() // physical pixels { x, y, width, height, hwnd, frame } or null
  const rect = typeof area === 'function' ? area(win ? win.width / win.height : NaN) : area
  let fallback = win ? '' : 'the VRChat window was not found'
  if (win) {
    try {
      return { image: await captureVrchatWindow(rect, win, desktopCapturer), foundVrchat: true, fallback }
    } catch (err) { fallback = err.message } // use the screen instead, and say why
  }
  console.warn(`Hand frame: used the screen instead of VRChat's own window: ${fallback}`)
  const display = win ? screen.getDisplayMatching(screen.screenToDipRect(null, win)) : screen.getPrimaryDisplay()
  const scale = display.scaleFactor || 1
  const size = { width: Math.round(display.bounds.width * scale), height: Math.round(display.bounds.height * scale) }
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: size })
  const source = sources.find(s => String(s.display_id) === String(display.id)) || sources[0]
  if (!source || source.thumbnail.isEmpty()) throw new Error('Could not capture the screen.')
  const shot = source.thumbnail
  const real = shot.getSize()
  // VRChat's client area inside that screen image (whole screen if VRChat isn't found).
  const origin = { x: Math.round(display.bounds.x * scale), y: Math.round(display.bounds.y * scale) }
  const region = win
    ? { x: win.x - origin.x, y: win.y - origin.y, width: win.width, height: win.height }
    : { x: 0, y: 0, width: real.width, height: real.height }
  const px = pixelRect(rect, region.width, region.height)
  const crop = {
    x: Math.max(0, Math.min(real.width - 1, region.x + px.x)),
    y: Math.max(0, Math.min(real.height - 1, region.y + px.y)),
    width: px.width,
    height: px.height
  }
  crop.width = Math.max(1, Math.min(crop.width, real.width - crop.x))
  crop.height = Math.max(1, Math.min(crop.height, real.height - crop.y))
  return { image: shot.crop(crop), foundVrchat: !!win, fallback }
}

module.exports = { createHandsFrameService, captureVrchatRegion, outlineImage, outlinePose }
