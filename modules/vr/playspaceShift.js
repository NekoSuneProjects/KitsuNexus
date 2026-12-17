'use strict'
// Playspace Shift: press the grip twice, keep holding it and move your hand to pull your play
// space along, as if you grabbed the world. Runs while the VR overlay is on.
//
// SteamVR's "standing zero" says where the virtual floor's centre is in the real room. Moving it
// moves you through the world, but would carry SteamVR's boundary walls along with it, so the
// walls are moved back by the same amount and stay on your real walls. Nothing is saved to
// disk: turning this off, or restarting SteamVR, puts everything back.

const { invertRigid } = require('./overlay/vrLayout')

const TICK_MS = 16
const DOUBLE_MS = 400
const MAX_SIDEWAYS = 20 // metres from the real spot
const MAX_HEIGHT = 5

const clamp = (v, max) => Math.max(-max, Math.min(max, v))
const round0 = v => v.every(n => Math.abs(n) < 1e-6)
const apply = (m, p) => [0, 4, 8].map(r => m[r] * p[0] + m[r + 1] * p[1] + m[r + 2] * p[2] + m[r + 3])

// The standing zero moved by `offset`, measured along its own axes.
function shiftedZero (zero, offset) {
  const at = apply(zero, offset)
  const out = [...zero]; out[3] = at[0]; out[7] = at[1]; out[11] = at[2]
  return out
}
// Wall corners are measured from the standing zero: take the offset off to leave them in place.
const shiftedWalls = (walls, offset) => walls.map((v, i) => v - offset[i % 3])

// True from the second press (soon after the first) until the button is let go.
function createDoubleHold () {
  let down = false; let lastPress = -Infinity; let holding = false
  return (pressed, now) => {
    if (pressed && !down) { holding = now - lastPress <= DOUBLE_MS; lastPress = now }
    if (!pressed) holding = false
    down = pressed
    return holding
  }
}

function createPlayspaceShift ({ api, getSettings, onError = () => {}, now = Date.now, setIntervalFn = setInterval, clearIntervalFn = clearInterval }) {
  let timer = null
  let base = null // { zero, walls } before anything was moved
  let offset = [0, 0, 0]
  let grab = null // { hand, from, start }
  const holds = { left: createDoubleHold(), right: createDoubleHold() }

  const spot = index => {
    const pose = api.system.rawPoses([index])[index]
    return pose?.valid ? apply(invertRigid(base.zero), [pose.matrix[3], pose.matrix[7], pose.matrix[11]]) : null
  }
  function reset () {
    grab = null
    if (base) { base = null; offset = [0, 0, 0]; api.playspace.restore() }
  }

  function tick () {
    const { enabled, vertical } = getSettings()
    if (!enabled) { reset(); return }
    for (const hand of ['left', 'right']) {
      const index = api.system.controllerIndex(hand)
      const held = holds[hand](index !== null && api.system.grip(index), now())
      if (grab && grab.hand !== hand) continue
      if (!held) { if (grab) grab = null; continue }
      // Read again while nothing is moved, so a new room setup or recentre is respected.
      if (!base || round0(offset)) base = api.playspace.read()
      const at = spot(index)
      if (!at) continue // tracking lost: stay where you are
      if (!grab) { grab = { hand, from: at, start: offset }; try { api.system.haptic(index, 1500) } catch (_) {} continue }
      const next = at.map((v, i) => grab.start[i] + v - grab.from[i])
      const wanted = [clamp(next[0], MAX_SIDEWAYS), vertical ? clamp(next[1], MAX_HEIGHT) : grab.start[1], clamp(next[2], MAX_SIDEWAYS)]
      if (!wanted.every(Number.isFinite) || round0(wanted.map((v, i) => v - offset[i]))) continue
      offset = wanted
      api.playspace.write({ zero: shiftedZero(base.zero, offset), walls: shiftedWalls(base.walls, offset) })
    }
  }

  return {
    start () {
      if (timer) return
      timer = setIntervalFn(() => {
        try { tick() } catch (err) { this.stop(); onError(new Error(`Playspace Shift stopped: ${err.message}`)) }
      }, TICK_MS)
    },
    stop () {
      if (timer) { clearIntervalFn(timer); timer = null }
      try { reset() } catch (_) {}
    },
    reset,
    tick,
    offset: () => [...offset]
  }
}

module.exports = { createPlayspaceShift, createDoubleHold, shiftedZero, shiftedWalls }
