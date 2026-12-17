'use strict'
// Laser pointer for the VR panels: aim a controller at a panel, pull the trigger to
// click its page. Works the same with real controllers and the desktop simulator
// (vrSimulator.js), because both come through openvrApi's system/overlay calls.
//
// Maths: a controller points along its -Z axis. A SteamVR overlay is a flat quad in
// its own X/Y plane (Z = 0), widthMeters wide, centred on its transform, with the
// height set by the texture's aspect ratio. Pixel (0,0) is the top-left corner.

const { multiply, invertRigid, grabOffset, followGrab } = require('./vrLayout')

const TICK_MS = 33
const MAX_DISTANCE = 6        // metres; ignore panels further away than this
const PRESS = 0.75            // trigger above this: mouse down
const RELEASE = 0.35          // trigger below this: mouse up
const DOT_PX = 32
const DOT_METERS = 0.014
const DOT_LIFT = 0.003        // dot sits just in front of the panel so it isn't hidden

const IDENTITY = Object.freeze([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0])

// Ray from a controller matrix: origin + forward (-Z column).
function rayFrom (m) {
  return { origin: [m[3], m[7], m[11]], dir: [-m[2], -m[6], -m[10]] }
}

// Where `ray` hits a panel. panelWorld: the overlay's 3x4 matrix in standing space.
// Returns { distance, u, v, x, y, local } (u,v in 0..1, x,y in page pixels) or null.
function hitPanel (ray, panelWorld, widthMeters, pxWidth, pxHeight) {
  if (!(widthMeters > 0 && pxWidth > 0 && pxHeight > 0)) return null
  const inv = invertRigid(panelWorld)
  const [ox, oy, oz] = ray.origin
  const [dx, dy, dz] = ray.dir
  const p = [
    inv[0] * ox + inv[1] * oy + inv[2] * oz + inv[3],
    inv[4] * ox + inv[5] * oy + inv[6] * oz + inv[7],
    inv[8] * ox + inv[9] * oy + inv[10] * oz + inv[11]
  ]
  const d = [
    inv[0] * dx + inv[1] * dy + inv[2] * dz,
    inv[4] * dx + inv[5] * dy + inv[6] * dz,
    inv[8] * dx + inv[9] * dy + inv[10] * dz
  ]
  if (Math.abs(d[2]) < 1e-6) return null // parallel to the panel
  const t = -p[2] / d[2]
  const len = Math.hypot(dx, dy, dz) || 1
  if (t <= 0 || t * len > MAX_DISTANCE) return null
  const lx = p[0] + d[0] * t
  const ly = p[1] + d[1] * t
  const heightMeters = widthMeters * pxHeight / pxWidth
  const u = lx / widthMeters + 0.5
  const v = 0.5 - ly / heightMeters
  if (u < 0 || u > 1 || v < 0 || v > 1) return null
  return { distance: t * len, u, v, x: Math.min(pxWidth - 1, Math.floor(u * pxWidth + 1e-6)), y: Math.min(pxHeight - 1, Math.floor(v * pxHeight + 1e-6)), local: [lx, ly] }
}

// Nearest panel hit. targets: [{ id, world, widthMeters, pxWidth, pxHeight, ... }]
function pickTarget (ray, targets) {
  let best = null
  for (const target of targets) {
    const hit = hitPanel(ray, target.world, target.widthMeters, target.pxWidth, target.pxHeight)
    if (hit && (!best || hit.distance < best.hit.distance)) best = { target, hit }
  }
  return best
}

// A round white dot with a dark rim, RGBA.
function dotImage (size = DOT_PX) {
  const buf = Buffer.alloc(size * size * 4)
  const c = (size - 1) / 2
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x - c, y - c)
      const i = (y * size + x) * 4
      if (r <= c - 3) { buf[i] = 255; buf[i + 1] = 255; buf[i + 2] = 255; buf[i + 3] = 235 } else if (r <= c) { buf[i] = 20; buf[i + 1] = 20; buf[i + 2] = 30; buf[i + 3] = 200 }
    }
  }
  return buf
}

// The service. getTargets() -> panels (see vrPanelManager.hitTargets), each with
// { id, anchor, matrix, widthMeters, pxWidth, pxHeight, surface }.
// A target with `grab` is moved instead of clicked: onMove(id, matrix, done) gets its new place,
// relative to its own anchor, while the trigger is held and once more when it is let go.
function createVrPointer ({ api, getTargets, onPoint = () => {}, onMove = () => false, setIntervalFn = setInterval, clearIntervalFn = clearInterval } = {}) {
  let timer = null
  let dot = null // { handle, visible }
  const hands = {
    left: { down: false, target: null, x: 0, y: 0 },
    right: { down: false, target: null, x: 0, y: 0 }
  }
  let last = null

  function anchorWorld (anchor, poses) {
    if (anchor === 'world') return IDENTITY
    if (anchor === 'head') return poses.hmd?.valid ? poses.hmd.matrix : null
    return poses[anchor]?.valid ? poses[anchor].matrix : null
  }

  function ensureDot () {
    if (dot) return dot
    const handle = api.overlay.create('KitsuNexus.pointer', 'KitsuNexus pointer')
    api.overlay.setSortOrder(handle, 20)
    api.overlay.setWidth(handle, DOT_METERS)
    api.overlay.setImage(handle, dotImage(), DOT_PX, DOT_PX, 'rgba')
    dot = { handle, visible: false }
    return dot
  }

  function showDot (world, local) {
    const d = ensureDot()
    const at = multiply(world, [1, 0, 0, local[0], 0, 1, 0, local[1], 0, 0, 1, DOT_LIFT])
    api.overlay.setTransformAbsolute(d.handle, at)
    if (!d.visible) { api.overlay.show(d.handle); d.visible = true }
  }

  function hideDot () {
    if (dot?.visible) { try { api.overlay.hide(dot.handle) } catch (_) {} dot.visible = false }
  }

  function send (target, event) {
    const wc = target.surface?.webContents
    if (!wc || target.surface.isDestroyed?.()) return
    try { wc.sendInputEvent(event) } catch (_) {}
  }

  function tick () {
    const left = api.system.controllerIndex('left')
    const right = api.system.controllerIndex('right')
    const ids = [api.HMD_INDEX, left, right].filter(i => i != null)
    const p = api.system.poses(ids)
    const poses = { hmd: p[api.HMD_INDEX], left: left != null ? p[left] : null, right: right != null ? p[right] : null }
    const triggers = { left: left != null ? api.system.trigger(left) : 0, right: right != null ? api.system.trigger(right) : 0 }
    // Both triggers held is the hand-frame gesture: don't click while framing.
    const framing = triggers.left >= PRESS && triggers.right >= PRESS

    const targets = []
    for (const t of getTargets()) {
      const base = anchorWorld(t.anchor, poses)
      if (base) targets.push({ ...t, base, world: multiply(base, t.matrix) })
    }

    let shown = null
    const report = {}
    for (const hand of ['left', 'right']) {
      const state = hands[hand]
      const pose = poses[hand]
      if (state.grab) {
        const { id, offset, anchor } = state.grab
        const base = anchorWorld(anchor, poses)
        const done = triggers[hand] < RELEASE
        // Tracking lost for a moment: keep the panel where it was last.
        if (pose?.valid && base) state.grab.matrix = multiply(invertRigid(base), followGrab(pose.matrix, offset))
        const ok = onMove(id, state.grab.matrix, done)
        report[hand] = { panel: id, grabbed: true }
        if (done || !ok) state.grab = null
        continue
      }
      // A hand can't point at a panel strapped to itself (the wrist bar on the left).
      const pick = pose?.valid ? pickTarget(rayFrom(pose.matrix), targets.filter(t => t.anchor !== hand)) : null
      const trig = triggers[hand]
      if (pick) {
        const { target, hit } = pick
        if (!state.down && (state.target !== target.id || state.x !== hit.x || state.y !== hit.y)) {
          send(target, { type: 'mouseMove', x: hit.x, y: hit.y })
        }
        const held = hands.left.grab?.id === target.id || hands.right.grab?.id === target.id
        if (target.grab && !state.down) {
          if (trig >= PRESS && !framing && !held) {
            state.grab = { id: target.id, anchor: target.anchor, matrix: target.matrix, offset: grabOffset(pose.matrix, target.world) }
            try { api.system.haptic(hand === 'left' ? left : right, 1500) } catch (_) {}
          }
        } else if (!state.down && trig >= PRESS && !framing) {
          state.down = true
          try { api.system.haptic(hand === 'left' ? left : right, 900) } catch (_) {} // a short tick you can feel
          send(target, { type: 'mouseDown', x: hit.x, y: hit.y, button: 'left', clickCount: 1 })
        }
        state.target = target.id; state.x = hit.x; state.y = hit.y; state.surface = target
        if (!shown || hit.distance < shown.hit.distance) shown = pick
        report[hand] = { panel: target.id, x: hit.x, y: hit.y }
      } else {
        if (state.target && !state.down) state.target = null
        report[hand] = null
      }
      if (state.down && trig < RELEASE) {
        state.down = false
        if (state.surface) send(state.surface, { type: 'mouseUp', x: state.x, y: state.y, button: 'left', clickCount: 1 })
        report[hand] = { ...(report[hand] || {}), clicked: true }
      }
    }
    if (shown) showDot(shown.target.world, shown.hit.local)
    else hideDot()
    const summary = JSON.stringify(report)
    if (summary !== last) { last = summary; onPoint(report) }
  }

  return {
    start () {
      if (timer) return
      timer = setIntervalFn(() => { try { tick() } catch (_) {} }, TICK_MS)
    },
    stop () {
      if (timer) { clearIntervalFn(timer); timer = null }
      if (dot) { try { api.overlay.destroy(dot.handle) } catch (_) {} dot = null }
      for (const h of Object.values(hands)) { h.down = false; h.target = null; h.surface = null; h.grab = null }
      last = null
    },
    tick
  }
}

module.exports = { createVrPointer, hitPanel, pickTarget, rayFrom, dotImage, PRESS, RELEASE }
