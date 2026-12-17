'use strict'
// Where VR panels sit, and named saved layouts. Pure maths/data: no OpenVR here.
//
// A placement is { anchor, matrix }:
//   anchor 'world' - fixed in the room (SteamVR standing space)
//   anchor 'left' / 'right' - relative to that controller (the wrist bar)
//   anchor 'head' - relative to the headset
// matrix is an OpenVR HmdMatrix34_t as 12 numbers, row-major: a 3x3 rotation in
// columns 0-2 and the position in metres in column 3. An overlay faces +Z.

const { PANELS, PANEL_IDS, getPanel } = require('./vrPanels')

const ANCHORS = Object.freeze(['world', 'left', 'right', 'head'])
const MAX_LAYOUTS = 12
const NAME_MAX = 40
const DEFAULT_LAYOUT_NAME = 'Default'

const rad = deg => deg * Math.PI / 180

// Rotation order: yaw (Y) * pitch (X) * roll (Z), the usual "turn, then tilt" order.
function matrixFromPose (position = [0, 0, 0], rotationDeg = [0, 0, 0]) {
  const [px, py, pz] = position
  const [pitch, yaw, roll] = rotationDeg.map(rad)
  const cx = Math.cos(pitch); const sx = Math.sin(pitch)
  const cy = Math.cos(yaw); const sy = Math.sin(yaw)
  const cz = Math.cos(roll); const sz = Math.sin(roll)
  // R = Ry * Rx * Rz
  const r00 = cy * cz + sy * sx * sz; const r01 = -cy * sz + sy * sx * cz; const r02 = sy * cx
  const r10 = cx * sz; const r11 = cx * cz; const r12 = -sx
  const r20 = -sy * cz + cy * sx * sz; const r21 = sy * sz + cy * sx * cz; const r22 = cy * cx
  return [r00, r01, r02, px, r10, r11, r12, py, r20, r21, r22, pz]
}

// a * b for rigid 3x4 transforms (implicit bottom row 0 0 0 1).
function multiply (a, b) {
  const out = new Array(12)
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      let v = col === 3 ? a[row * 4 + 3] : 0
      for (let k = 0; k < 3; k++) v += a[row * 4 + k] * b[k * 4 + col]
      out[row * 4 + col] = v
    }
  }
  return out
}

// Inverse of a rigid transform: transpose the rotation, rotate-and-negate the position.
function invertRigid (m) {
  const out = new Array(12)
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) out[row * 4 + col] = m[col * 4 + row]
    out[row * 4 + 3] = -(out[row * 4] * m[3] + out[row * 4 + 1] * m[7] + out[row * 4 + 2] * m[11])
  }
  return out
}

function positionOf (m) { return [m[3], m[7], m[11]] }

// Grab-to-move: keep the panel's offset from the controller fixed while held.
// grabOffset = inverse(controllerAtGrab) * panelAtGrab; while held,
// panel = controllerNow * grabOffset.
function grabOffset (controllerPose, panelMatrix) { return multiply(invertRigid(controllerPose), panelMatrix) }
function followGrab (controllerPose, offset) { return multiply(controllerPose, offset) }

// Panel turned to face a point (yaw only, so panels stay upright).
function facingPoint (position, target = [0, position[1], 0]) {
  const dx = target[0] - position[0]; const dz = target[2] - position[2]
  const yawDeg = Math.atan2(dx, dz) * 180 / Math.PI
  return matrixFromPose(position, [0, yawDeg, 0])
}

// Wrist bar on the left controller: just behind the grip, tilted toward the face.
// These offsets are first guesses; tune them on a real headset (TODO.md).
const WRIST_PLACEMENT = Object.freeze({ anchor: 'left', matrix: Object.freeze(matrixFromPose([0, 0.02, 0.13], [-55, 0, 0])) })

const ARC = Object.freeze(['tiles', 'alerts', 'players', 'music', 'heart', 'lyrics'])
const ARC_DISTANCE = 1.1

// A widget panel's spot on an arc ARC_DISTANCE around `center`, turned by yawDeg
// (0 = the arc faces -Z), facing the centre.
function arcPlacement (id, center = [0, 1.25, 0], yawDeg = 0) {
  const i = Math.max(0, ARC.indexOf(id))
  // Positive arc angles are to the right (+X); a positive yaw turns left.
  const angle = rad(-50 + i * 20) - rad(yawDeg)
  const position = [center[0] + Math.sin(angle) * ARC_DISTANCE, center[1], center[2] - Math.cos(angle) * ARC_DISTANCE]
  return { anchor: 'world', matrix: facingPoint(position, center) }
}

// Widget panels in an arc 1.1 m in front of the standing origin at chest height.
function defaultPlacement (id) {
  if (id === 'wrist') return { anchor: WRIST_PLACEMENT.anchor, matrix: [...WRIST_PLACEMENT.matrix] }
  return arcPlacement(id)
}

// Heading of a headset matrix in degrees, using the same sign as arcPlacement's yaw
// (looking along -Z is 0, turning left is positive).
function headingOf (m) {
  const fx = -m[2]; const fz = -m[10]
  return Math.atan2(-fx, -fz) * 180 / Math.PI
}

// Alerts: 0.8 m ahead of the headset, a little below eye line, tilted up toward you.
const ALERT_PLACEMENT = Object.freeze({ anchor: 'head', matrix: Object.freeze(matrixFromPose([0, -0.08, -0.8], [8, 0, 0])) })

function defaultLayout () {
  const panels = {}
  for (const id of PANEL_IDS) {
    panels[id] = { open: id === 'wrist' || id === 'alerts', placement: defaultPlacement(id), widthMeters: getPanel(id).widthMeters }
  }
  return { panels }
}

function validMatrix (m) { return Array.isArray(m) && m.length === 12 && m.every(Number.isFinite) }

function normalizePlacement (p, id) {
  if (p && ANCHORS.includes(p.anchor) && validMatrix(p.matrix)) return { anchor: p.anchor, matrix: p.matrix.map(Number) }
  return defaultPlacement(id)
}

// Earlier default widths. Panels couldn't be resized then, so a saved width equal to one was
// never chosen by the user: it follows the current default instead.
const OLD_DEFAULT_WIDTHS = Object.freeze({ alerts: [0.42], players: [0.42], lyrics: [0.36] })

function normalizeLayout (raw) {
  const base = defaultLayout()
  const panels = raw && typeof raw === 'object' && raw.panels && typeof raw.panels === 'object' ? raw.panels : {}
  for (const id of PANEL_IDS) {
    const saved = panels[id]
    if (!saved || typeof saved !== 'object') continue
    const width = Number(saved.widthMeters)
    base.panels[id] = {
      open: id === 'wrist' ? true : saved.open === true,
      placement: normalizePlacement(saved.placement, id),
      widthMeters: Number.isFinite(width) && width >= 0.05 && width <= 3 && !(OLD_DEFAULT_WIDTHS[id] || []).includes(width) ? width : getPanel(id).widthMeters
    }
  }
  return base
}

function cleanName (name) {
  const s = String(name || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, NAME_MAX)
  return s || null
}

function normalizeStore (raw) {
  const r = raw && typeof raw === 'object' ? raw : {}
  const layouts = {}
  const src = r.layouts && typeof r.layouts === 'object' ? r.layouts : {}
  for (const key of Object.keys(src).slice(0, MAX_LAYOUTS)) {
    const name = cleanName(key)
    if (name && !layouts[name]) layouts[name] = normalizeLayout(src[key])
  }
  if (!Object.keys(layouts).length) layouts[DEFAULT_LAYOUT_NAME] = defaultLayout()
  const names = Object.keys(layouts)
  const current = names.includes(r.current) ? r.current : names[0]
  const favorite = names.includes(r.favorite) ? r.favorite : null
  return { version: 1, current, favorite, layouts }
}

function currentLayout (store) { return store.layouts[store.current] }

// Every edit returns a new store; callers persist it.
function withCurrent (store, fn) {
  const s = normalizeStore(store)
  const layout = normalizeLayout(currentLayout(s))
  fn(layout)
  return { ...s, layouts: { ...s.layouts, [s.current]: layout } }
}

function setPanelOpen (store, id, open) {
  if (!getPanel(id) || id === 'wrist') return normalizeStore(store)
  return withCurrent(store, layout => { layout.panels[id].open = !!open })
}

function setPanelPlacement (store, id, placement) {
  if (!getPanel(id)) return normalizeStore(store)
  return withCurrent(store, layout => { layout.panels[id].placement = normalizePlacement(placement, id) })
}

const WIDTH_RANGE = Object.freeze([0.1, 2])
function setPanelWidth (store, id, widthMeters) {
  const width = Number(widthMeters)
  if (!getPanel(id) || !Number.isFinite(width)) return normalizeStore(store)
  return withCurrent(store, layout => { layout.panels[id].widthMeters = Math.min(WIDTH_RANGE[1], Math.max(WIDTH_RANGE[0], width)) })
}

function saveLayoutAs (store, name) {
  const s = normalizeStore(store)
  const clean = cleanName(name)
  if (!clean) throw new Error('Layout name is empty.')
  if (!s.layouts[clean] && Object.keys(s.layouts).length >= MAX_LAYOUTS) throw new Error(`You can keep up to ${MAX_LAYOUTS} layouts.`)
  const copy = JSON.parse(JSON.stringify(currentLayout(s)))
  return { ...s, current: clean, layouts: { ...s.layouts, [clean]: copy } }
}

function loadLayout (store, name) {
  const s = normalizeStore(store)
  if (!s.layouts[name]) throw new Error('That layout does not exist.')
  return { ...s, current: name }
}

function deleteLayout (store, name) {
  const s = normalizeStore(store)
  if (!s.layouts[name]) return s
  if (Object.keys(s.layouts).length === 1) throw new Error('Keep at least one layout.')
  const layouts = { ...s.layouts }
  delete layouts[name]
  const names = Object.keys(layouts)
  return { ...s, layouts, current: s.current === name ? names[0] : s.current, favorite: s.favorite === name ? null : s.favorite }
}

function setFavorite (store, name) {
  const s = normalizeStore(store)
  return { ...s, favorite: s.layouts[name] ? name : null }
}

// "Bring panels in front of me": every room-anchored panel goes back on its arc,
// centred on the headset (a little below eye level) and turned to where you look.
// Panels on a hand or on the headset keep their place.
function recenterLayout (store, hmdMatrix) {
  if (!validMatrix(hmdMatrix)) return normalizeStore(store)
  const center = [hmdMatrix[3], hmdMatrix[7] - 0.15, hmdMatrix[11]]
  const yaw = headingOf(hmdMatrix)
  return withCurrent(store, layout => {
    for (const id of Object.keys(layout.panels)) {
      if (layout.panels[id].placement.anchor === 'world') layout.panels[id].placement = arcPlacement(id, center, yaw)
    }
  })
}

function resetLayout (store) {
  const s = normalizeStore(store)
  return { ...s, layouts: { ...s.layouts, [s.current]: defaultLayout() } }
}

module.exports = {
  ANCHORS, MAX_LAYOUTS, ALERT_PLACEMENT, DEFAULT_LAYOUT_NAME, PANELS,
  matrixFromPose, multiply, invertRigid, positionOf, grabOffset, followGrab, facingPoint,
  defaultPlacement, arcPlacement, headingOf, recenterLayout, defaultLayout, normalizeLayout, normalizeStore, currentLayout,
  setPanelOpen, setPanelPlacement, setPanelWidth, WIDTH_RANGE, saveLayoutAs, loadLayout, deleteLayout, setFavorite, resetLayout
}
