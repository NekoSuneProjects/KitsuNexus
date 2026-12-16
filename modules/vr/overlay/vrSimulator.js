'use strict'
// Simulated controllers: test the VR overlay with no controllers (SteamVR's null
// "virtual headset" driver, or a headset whose controllers are off).
//
// Two virtual hands are kept in HEAD space (metres, rotations in degrees; -Z is
// forward) and moved from a desktop window (vrSimulator.html). withSimulatedControllers()
// wraps openvrApi so everything above it (the panel backend, the pointer and the hand
// frame) sees them as ordinary controllers:
//   system.controllerIndex(hand)  -> a fake device index (never a real one)
//   system.poses / trigger / haptic -> answered from the simulator for those indices
//   overlay.setTransformDeviceRelative(fake index) -> an absolute transform that is
//     re-applied whenever the simulated hand moves.

const { matrixFromPose, multiply } = require('./vrLayout')

const SIM_INDEX = Object.freeze({ left: 1001, right: 1002 })
const HANDS = Object.freeze(['left', 'right'])
const LIMIT = 1.5 // metres from the head in any direction
const IDENTITY = Object.freeze([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0])

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const finite = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d)

// Rotation [pitch, yaw, roll] that points -Z from `from` toward `to`.
function aimRotation (from, to) {
  const dx = to[0] - from[0]; const dy = to[1] - from[1]; const dz = to[2] - from[2]
  const len = Math.hypot(dx, dy, dz) || 1
  const yaw = Math.atan2(-dx, -dz) * 180 / Math.PI
  const pitch = Math.asin(clamp(dy / len, -1, 1)) * 180 / Math.PI
  return [pitch, yaw, 0]
}

// Where the wrist bar ends up in front of your eyes, and the left-hand pose that puts
// it there (WRIST_PLACEMENT is 0.13 m along the controller, tilted -55 degrees).
const WRIST_VIEW = [-0.03, -0.12, -0.36]

const PRESETS = Object.freeze({
  // Hands down by your sides.
  rest: () => ({
    left: { position: [-0.22, -0.45, -0.25], rotation: [0, 0, 0], trigger: 0 },
    right: { position: [0.22, -0.45, -0.25], rotation: [0, 0, 0], trigger: 0 }
  }),
  // Left wrist turned toward your face, right hand pointing at the wrist bar.
  wrist: () => {
    const leftPos = [WRIST_VIEW[0], WRIST_VIEW[1] + 0.095, WRIST_VIEW[2] - 0.091]
    const rightPos = [0.16, -0.24, -0.2]
    return {
      left: { position: leftPos, rotation: [55, 0, 0], trigger: 0 },
      right: { position: rightPos, rotation: aimRotation(rightPos, WRIST_VIEW), trigger: 0 }
    }
  },
  // Right hand pointing straight ahead (at the panels in front of you).
  point: () => ({
    left: { position: [-0.22, -0.45, -0.25], rotation: [0, 0, 0], trigger: 0 },
    right: { position: [0.15, -0.2, -0.3], rotation: [8, 0, 0], trigger: 0 }
  }),
  // Hand-frame gesture: left hand top-left, right hand bottom-right, 40 cm out.
  frame: () => ({
    left: { position: [-0.13, 0.07, -0.4], rotation: [0, 0, 0], trigger: 0 },
    right: { position: [0.13, -0.07, -0.4], rotation: [0, 0, 0], trigger: 0 }
  })
})

function normalizeHand (raw, fallback) {
  const pos = Array.isArray(raw?.position) ? raw.position : fallback.position
  const rot = Array.isArray(raw?.rotation) ? raw.rotation : fallback.rotation
  return {
    position: [0, 1, 2].map(i => clamp(finite(pos[i], fallback.position[i]), -LIMIT, LIMIT)),
    rotation: [0, 1, 2].map(i => {
      const v = finite(rot[i], fallback.rotation[i])
      return i === 0 ? clamp(v, -89, 89) : ((v + 540) % 360) - 180
    }),
    trigger: clamp(finite(raw?.trigger, fallback.trigger), 0, 1)
  }
}

function createControllerSimulator () {
  let state = PRESETS.rest()
  const buzzes = { left: 0, right: 0 }
  const listeners = new Set()
  const emit = () => { for (const fn of listeners) { try { fn(snapshot()) } catch (_) {} } }

  function snapshot () {
    return {
      left: { ...state.left, position: [...state.left.position], rotation: [...state.left.rotation], buzzes: buzzes.left },
      right: { ...state.right, position: [...state.right.position], rotation: [...state.right.rotation], buzzes: buzzes.right }
    }
  }

  const sim = {
    hands: HANDS,
    snapshot,
    onChange (fn) { listeners.add(fn); return () => listeners.delete(fn) },
    local: hand => matrixFromPose(state[hand].position, state[hand].rotation),
    position: hand => [...state[hand].position],
    trigger: hand => state[hand]?.trigger || 0,
    buzz (hand) { if (buzzes[hand] != null) { buzzes[hand]++; emit() } },
    set (hand, patch = {}) {
      if (!HANDS.includes(hand)) return false
      state = { ...state, [hand]: normalizeHand({ ...state[hand], ...patch }, state[hand]) }
      emit()
      return true
    },
    // Move/turn by a step, in head space.
    nudge (hand, { move = [0, 0, 0], turn = [0, 0, 0] } = {}) {
      if (!HANDS.includes(hand)) return false
      const h = state[hand]
      return sim.set(hand, {
        position: h.position.map((v, i) => v + finite(move[i])),
        rotation: h.rotation.map((v, i) => v + finite(turn[i]))
      })
    },
    aim (hand, headTarget) {
      if (!HANDS.includes(hand) || !Array.isArray(headTarget)) return false
      return sim.set(hand, { rotation: aimRotation(state[hand].position, headTarget) })
    },
    preset (name) {
      const make = Object.prototype.hasOwnProperty.call(PRESETS, name) ? PRESETS[name] : null
      if (!make) return false
      const next = make()
      state = { left: normalizeHand(next.left, state.left), right: normalizeHand(next.right, state.right) }
      emit()
      return true
    }
  }
  return sim
}

// openvrApi with the simulator standing in for both controllers.
function withSimulatedControllers (api, sim) {
  const attached = new Map() // overlay handle -> { hand, matrix }
  const handOf = index => (index === SIM_INDEX.left ? 'left' : index === SIM_INDEX.right ? 'right' : null)

  function head () {
    try {
      const p = api.system.poses([api.HMD_INDEX])[api.HMD_INDEX]
      return p?.valid ? p.matrix : IDENTITY
    } catch (_) { return IDENTITY }
  }
  const world = hand => multiply(head(), sim.local(hand))

  const system = {
    ...api.system,
    controllerIndex: hand => SIM_INDEX[hand] ?? null,
    poses (indices = [api.HMD_INDEX]) {
      const real = indices.filter(i => handOf(i) == null)
      const out = real.length ? api.system.poses(real) : {}
      for (const i of indices) {
        const hand = handOf(i)
        if (hand) out[i] = { valid: true, connected: true, matrix: world(hand) }
      }
      return out
    },
    grip: index => (handOf(index) ? false : api.system.grip(index)),
    trigger: index => (handOf(index) ? sim.trigger(handOf(index)) : api.system.trigger(index)),
    haptic: (index, micros) => (handOf(index) ? sim.buzz(handOf(index), micros) : api.system.haptic(index, micros))
  }

  const overlay = {
    ...api.overlay,
    setTransformDeviceRelative (handle, index, matrix) {
      const hand = handOf(index)
      if (!hand) { attached.delete(handle); return api.overlay.setTransformDeviceRelative(handle, index, matrix) }
      attached.set(handle, { hand, matrix })
      return api.overlay.setTransformAbsolute(handle, multiply(world(hand), matrix))
    },
    setTransformAbsolute (handle, matrix) { attached.delete(handle); return api.overlay.setTransformAbsolute(handle, matrix) },
    destroy (handle) { attached.delete(handle); return api.overlay.destroy(handle) }
  }

  // Re-place overlays strapped to a simulated hand (call when a hand moves).
  function refresh () {
    for (const [handle, a] of attached) {
      try { api.overlay.setTransformAbsolute(handle, multiply(world(a.hand), a.matrix)) } catch (_) {}
    }
  }

  return { ...api, system, overlay, simulated: true, refresh, headMatrix: head }
}

module.exports = { createControllerSimulator, withSimulatedControllers, aimRotation, PRESETS, SIM_INDEX }
