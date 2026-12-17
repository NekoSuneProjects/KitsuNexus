'use strict'
// Hand frame: both controllers held up like a picture frame, both triggers held.
// Pure maths + a small state machine, so it is fully testable without SteamVR.
//
// Inputs per tick (standing space, OpenVR 3x4 row-major matrices):
//   hmd, left, right: { valid, matrix } ; triggers: { left, right } in 0..1
//   projection: GetProjectionRaw(left eye) tangents { left, right, top, bottom }
// Output: { state: 'idle'|'framing', rect: {x,y,w,h} in 0..1 of the eye image
//   (x right, y down), slot: 'leftTop'|'rightTop', event: 'capture'|null, corners }
//
// Capture happens when you let go of a trigger after framing: hold both triggers,
// line the frame up, release.

const { multiply, invertRigid, positionOf } = require('../overlay/vrLayout')

const TRIGGER_ON = 0.75   // both above this: framing
const TRIGGER_OFF = 0.35  // either below this: release -> capture
const MIN_FORWARD = 0.12  // hands must be at least this far in front of the eyes (m)
const MIN_SIZE = 0.06     // frame at least 6% of the view in each direction

function toHeadSpace (hmdMatrix, worldMatrix) {
  return positionOf(multiply(invertRigid(hmdMatrix), worldMatrix))
}

// OpenVR raw projection: tangents. x: (tan - left)/(right - left). y is y-up in eye
// space and OpenVR's "bottom" tangent maps to the top of the image, so the row
// measured downward is (bottom - tan)/(bottom - top). Verify on a headset (TODO.md).
function projectToImage (point, projection) {
  const [x, y, z] = point
  if (!(z < -1e-6)) return null // behind the eye
  const tx = x / -z
  const ty = y / -z
  const { left, right, top, bottom } = projection
  return { x: (tx - left) / (right - left), y: (bottom - ty) / (bottom - top) }
}

const clamp01 = v => Math.min(1, Math.max(0, v))

function frameRect (hmd, leftHand, rightHand, projection) {
  const a = toHeadSpace(hmd, leftHand)
  const b = toHeadSpace(hmd, rightHand)
  if (-a[2] < MIN_FORWARD || -b[2] < MIN_FORWARD) return null
  const pa = projectToImage(a, projection)
  const pb = projectToImage(b, projection)
  if (!pa || !pb) return null
  const x0 = clamp01(Math.min(pa.x, pb.x)); const x1 = clamp01(Math.max(pa.x, pb.x))
  const y0 = clamp01(Math.min(pa.y, pb.y)); const y1 = clamp01(Math.max(pa.y, pb.y))
  if (x1 - x0 < MIN_SIZE || y1 - y0 < MIN_SIZE) return null
  // Which hand is on top picks the mode, like two different frame gestures.
  const slot = pa.y < pb.y ? 'leftTop' : 'rightTop'
  return { rect: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, slot, corners: { left: pa, right: pb } }
}

function createFrameDetector () {
  let framing = false
  let last = null
  return {
    update ({ hmd, left, right, triggers, projection }) {
      const ok = hmd?.valid && left?.valid && right?.valid
      const both = triggers && triggers.left >= TRIGGER_ON && triggers.right >= TRIGGER_ON
      const released = !triggers || triggers.left < TRIGGER_OFF || triggers.right < TRIGGER_OFF
      const frame = ok ? frameRect(hmd.matrix, left.matrix, right.matrix, projection) : null
      if (!framing) {
        if (both && frame) { framing = true; last = frame; return { state: 'framing', ...frame, event: null } }
        return { state: 'idle', event: null }
      }
      if (frame) last = frame
      if (released) {
        framing = false
        const shot = last; last = null
        return shot ? { state: 'idle', ...shot, event: 'capture' } : { state: 'idle', event: null }
      }
      return { state: 'framing', ...(last || {}), event: null }
    },
    reset () { framing = false; last = null }
  }
}

// Eye image -> VRChat's desktop window. VRChat mirrors one eye into its window, cropped
// to the window's shape; `calibration` (Settings) nudges the mapping:
//   { offsetX, offsetY } shift (fraction of the window), scale (zoom around the centre).
// `view` = { eyeAspect, windowAspect } (width / height). The eye image is about square and
// the window usually isn't: VRChat fills the window and cuts off what doesn't fit, top and
// bottom on a widescreen window. So a window pixel row covers less of the eye than 1:1.
// `pad` widens the result on every side (share of its own size).
function eyeRectToWindow (rect, calibration = {}, view = {}, pad = 0) {
  const ratio = view.windowAspect / view.eyeAspect
  const known = Number.isFinite(ratio) && ratio > 0.2 && ratio < 5
  const zoomX = known && ratio < 1 ? 1 / ratio : 1
  const zoomY = known && ratio > 1 ? ratio : 1
  const scale = Number.isFinite(calibration.scale) && calibration.scale > 0.2 ? calibration.scale : 1
  const ox = Number.isFinite(calibration.offsetX) ? calibration.offsetX : 0
  const oy = Number.isFinite(calibration.offsetY) ? calibration.offsetY : 0
  const map = (v, o, zoom) => (v - 0.5) * scale * zoom + 0.5 + o
  const px = rect.w * pad; const py = rect.h * pad
  const x0 = clamp01(map(rect.x - px, ox, zoomX)); const x1 = clamp01(map(rect.x + rect.w + px, ox, zoomX))
  const y0 = clamp01(map(rect.y - py, oy, zoomY)); const y1 = clamp01(map(rect.y + rect.h + py, oy, zoomY))
  return { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) }
}

// Width / height of one eye's image, from its raw projection tangents.
function eyeAspect (projection) {
  if (!projection) return NaN
  return Math.abs(projection.right - projection.left) / Math.abs(projection.bottom - projection.top)
}

// Fractional rect -> whole pixels inside a width x height image.
function pixelRect (rect, width, height) {
  const x = Math.max(0, Math.min(width - 1, Math.round(rect.x * width)))
  const y = Math.max(0, Math.min(height - 1, Math.round(rect.y * height)))
  return { x, y, width: Math.max(1, Math.min(width - x, Math.round(rect.w * width))), height: Math.max(1, Math.min(height - y, Math.round(rect.h * height))) }
}

module.exports = { projectToImage, toHeadSpace, frameRect, createFrameDetector, eyeRectToWindow, eyeAspect, pixelRect, TRIGGER_ON, TRIGGER_OFF }
