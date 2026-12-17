// modules/vrchat/tracking/trackingEngine.js
// KitsuNexus face + hand tracking over OSC — a built-in VRCFaceTracking
// replacement fed by a webcam. Takes per-frame results from the tracker window
// (one camera stream feeds both the face and the hand model), and turns them
// into VRCFT "v2" face parameters, native VRChat eye tracking and HT/ hand
// parameters for the current avatar. MAIN process.
//
//   frame -> raw (FoxyFace mapping) -> One Euro filter -> calibration
//         -> Unified Expressions -> avatar plan -> changed values -> OSC bundles

const UE = require('./unifiedExpressions')
const FT = require('./ftParams')
const HT = require('./handParams')
const BT = require('./bodyTracking')
const { OneEuroBank } = require('./oneEuro')
const { findAvatarConfig, findNewestAvatarConfig } = require('./avatarConfig')

const DEFAULTS = {
  face: true, eyes: true, head: true, hands: true,
  tongue: true, // only does something once the tongue model is downloaded
  mirror: false, // camera image already mirrored (most webcams aren't)
  intensity: 1, // expression gain
  minCutoff: 1.5, beta: 0.3, // One Euro (FoxyFace-like defaults)
  sendAll: false, // ignore the avatar config and send every v2 / HT param
  nativeEyes: true, // VRChat native eye tracking when the avatar has no FT eye params
  leaveStatusToggles: false, // don't send Eye/Expression/LipTrackingActive (avatars that use them as menu toggles)
  faceLostMs: 600,
  // Body (pose) tracking
  body: false,
  bodyTrackers: true, // VRChat OSC trackers (full-body IK; VR mode only)
  bodyParams: true, // BT/… avatar parameters (works on desktop)
  height: 1.7, // metres, used for tracker floor height when feet aren't visible
  trackerParts: { hip: true, chest: true, feet: true, knees: true, elbows: false, head: true },
  bodySource: 'camera', // 'camera' (webcam pose model) | 'kinect' (Kinect v1 skeleton)
  kinectSeated: false, // Kinect seated mode (upper body only, for a desk)
  jump: false, // press VRChat's Jump (/input/Jump over OSC) when you jump
  jumpSensitivity: 'medium' // low | medium | high
}
const FLOAT_EPS = 0.002

function createTrackingEngine ({ send, onStatus, loadSettings, saveSettings, now = () => Date.now() } = {}) {
  const saved = (loadSettings && loadSettings('config')) || {}
  let cfg = { ...DEFAULTS, ...saved, trackerParts: { ...DEFAULTS.trackerParts, ...(saved.trackerParts || {}) } }
  let calibration = (loadSettings && loadSettings('calibration')) || {}
  let lastRaw = {} // newest camera values, before calibration
  const faceFilter = new OneEuroBank({ minCutoff: cfg.minCutoff, beta: cfg.beta, dCutoff: 1 })
  const handFilter = new OneEuroBank({ minCutoff: cfg.minCutoff, beta: cfg.beta, dCutoff: 1 })
  const poseFilter = new OneEuroBank({ minCutoff: cfg.minCutoff, beta: cfg.beta, dCutoff: 1 })
  const bodyState = {}
  let bodyPlan = []
  let avatar = null // { id, name, fullFaceTracking, parameters }
  let facePlan = FT.planForAvatar([], { nativeEyes: cfg.nativeEyes, leaveStatusToggles: cfg.leaveStatusToggles })
  let handPlan = []
  const lastSent = new Map()
  let lastFaceAt = 0
  let faceActive = false
  let calibrating = null // { until, sums, n }
  const stats = { frames: 0, fps: 0, face: false, hands: { Left: false, Right: false }, sent: 0, lastValues: {}, curls: {}, body: null }
  let fpsWindow = []

  function replan () {
    const params = avatar ? avatar.parameters : []
    facePlan = FT.planForAvatar(params, { sendAll: cfg.sendAll, nativeEyes: cfg.nativeEyes, leaveStatusToggles: cfg.leaveStatusToggles, fullFaceTracking: !!(avatar && avatar.fullFaceTracking) })
    handPlan = HT.planHands(params, { sendAll: cfg.sendAll })
    bodyPlan = BT.planBody(params, { sendAll: cfg.sendAll })
    lastSent.clear() // resend everything for the new avatar
  }

  function setAvatar (cfgOrNull) { avatar = cfgOrNull; replan(); emitStatus() }
  function loadAvatarById (id) { setAvatar(findAvatarConfig(id)); return avatar }

  // No /avatar/change seen yet: start with the avatar whose config changed last.
  function loadNewestAvatar (dir) {
    const newest = findNewestAvatarConfig(dir)
    if (newest) setAvatar(newest)
    return avatar
  }

  function onOsc (address, args) {
    if (address === '/avatar/change' && typeof args[0] === 'string') loadAvatarById(args[0])
  }

  function sendChanged (messages) {
    const out = []
    for (const m of messages) {
      const prev = lastSent.get(m.address)
      if (m.type === 'floats') { if (!prev || prev.some((v, i) => Math.abs(v - m.value[i]) > 0.05)) { out.push(m); lastSent.set(m.address, m.value.slice()) } continue }
      if (prev !== undefined && (m.type === 'float' ? Math.abs(prev - m.value) <= FLOAT_EPS : prev === m.value)) continue
      lastSent.set(m.address, m.value); out.push(m)
    }
    if (out.length && typeof send === 'function') send(out)
    stats.sent += out.length
    return out
  }

  // frame: { t (ms), face: { blendshapes, matrix, chin } | null, hands: [...] | null (null = not run this frame) }
  function onFrame (frame = {}) {
    const t = (frame.t || now()) / 1000
    stats.frames++
    fpsWindow.push(now()); while (fpsWindow.length && fpsWindow[0] < now() - 1000) fpsWindow.shift()
    stats.fps = fpsWindow.length
    const msgs = []

    if (cfg.face || cfg.eyes || cfg.head) {
      if (frame.face) {
        lastFaceAt = now(); faceActive = true
        const raw = faceFilter.apply(UE.rawFromMediaPipe(frame.face), t)
        lastRaw = raw
        if (calibrating) collectCalibration(raw)
        const data = UE.toUnified(UE.calibrate(raw, calibration), { intensity: cfg.intensity, mirror: cfg.mirror, face: cfg.face, eyes: cfg.eyes, head: cfg.head })
        msgs.push(...FT.evaluate(facePlan, data, { eyes: cfg.eyes, expressions: cfg.face }))
        stats.lastValues = pickPreview(data)
      } else if (faceActive && now() - lastFaceAt > cfg.faceLostMs) {
        // face lost: mark tracking inactive so avatars fall back to their own animations
        faceActive = false
        msgs.push(...facePlan.status.map(s => ({ address: s.address, type: 'bool', value: false })))
        faceFilter.reset()
      }
      stats.face = faceActive
    }

    if (cfg.hands && frame.hands) {
      const hands = HT.handsFromMediaPipe(frame.hands, { mirrored: cfg.mirror })
      for (const side of ['Left', 'Right']) {
        const h = hands[side]
        if (h) { const f = handFilter.apply(Object.fromEntries(Object.entries(h.curls).map(([k, v]) => [side + k, v])), t); for (const k of Object.keys(h.curls)) h.curls[k] = f[side + k] }
      }
      msgs.push(...HT.evaluateHands(handPlan, hands))
      stats.hands = { Left: !!hands.Left, Right: !!hands.Right }
      stats.curls = { Left: hands.Left && { ...hands.Left.curls, gesture: hands.Left.gesture }, Right: hands.Right && { ...hands.Right.curls, gesture: hands.Right.gesture } }
    }
    // Body from the webcam's pose model (unless the Kinect is the body source)
    if (cfg.body && cfg.bodySource !== 'kinect' && frame.pose !== undefined) processPose(frame.pose, t, cfg.mirror, msgs)
    sendChanged(msgs)
  }

  // One body frame -> trackers / BT params / jump. `framePose` is { world: 33 x [x,y,z,vis]
  // (MediaPipe world space), image: 33 x [u,v,z,vis] } or null when nobody was found.
  function processPose (framePose, t, mirrored, msgs) {
    if (framePose) {
      // smooth all 33 world points (x, y, z) before deriving anything
      const flat = {}
      framePose.world.forEach((p, i) => { flat[i + 'x'] = p[0]; flat[i + 'y'] = p[1]; flat[i + 'z'] = p[2] })
      const f = poseFilter.apply(flat, t)
      const pose = { world: framePose.world.map((p, i) => [f[i + 'x'], f[i + 'y'], f[i + 'z'], p[3]]), image: framePose.image }
      const body = BT.readPose(pose, { mirrored })
      let trackers = {}
      if (cfg.bodyTrackers) {
        const r = BT.computeTrackers(body, { height: cfg.height, enabled: cfg.trackerParts }, bodyState)
        trackers = r.trackers
        // Trackers stream every frame (VRChat expects a continuous feed) — not de-duplicated.
        const tm = BT.trackerMessages(trackers)
        if (tm.length && typeof send === 'function') { send(tm); stats.sent += tm.length }
      }
      const bp = cfg.bodyParams ? BT.computeBodyParams(body, bodyState) : {}
      // Jump: raw image landmarks (no smoothing lag); never while lying down.
      if (cfg.jump && !bodyState.lying && BT.detectJump(framePose.image, bodyState, t * 1000, cfg.jumpSensitivity) && typeof send === 'function') {
        send([{ address: '/input/Jump', type: 'int', value: 1 }])
        setTimeout(() => send([{ address: '/input/Jump', type: 'int', value: 0 }]), 150)
        stats.jumps = (stats.jumps || 0) + 1
      }
      if (cfg.bodyParams) msgs.push(...BT.evaluateBody(bodyPlan, bp))
      stats.body = { detected: !!body, legsVisible: !!bp['BT/LegsVisible'], trackers: Object.keys(trackers), values: bp, source: cfg.bodySource }
    } else if (framePose === null && stats.body && stats.body.detected) {
      // the body model ran but nobody was found
      msgs.push(...BT.evaluateBody(bodyPlan, { 'BT/Detected': false, 'BT/LegsVisible': false }))
      stats.body = { detected: false, legsVisible: false, trackers: [], values: {}, source: cfg.bodySource }
    }
  }

  // Kinect skeleton frames (kinect.js): { t, pose } with pose in the same 33-point layout
  // (or null = no skeleton). Face / hands keep coming from the webcam.
  function onKinectFrame (frame = {}) {
    if (!cfg.body || cfg.bodySource !== 'kinect') return
    const t = (frame.t || now()) / 1000
    stats.kinectFrames = (stats.kinectFrames || 0) + 1
    const msgs = []
    processPose(frame.pose === undefined ? null : frame.pose, t, false, msgs)
    sendChanged(msgs)
  }

  function pickPreview (d) {
    const s = d.shapes
    return {
      JawOpen: s.JawOpen, SmileLeft: UE.simple(d, 'MouthSmileLeft'), SmileRight: UE.simple(d, 'MouthSmileRight'),
      EyeOpenLeft: d.eye.left.openness, EyeOpenRight: d.eye.right.openness,
      BrowUp: (UE.simple(d, 'BrowUpLeft') + UE.simple(d, 'BrowUpRight')) / 2, BrowDown: (UE.simple(d, 'BrowDownLeft') + UE.simple(d, 'BrowDownRight')) / 2,
      Pucker: s.LipPuckerUpperLeft, CheekPuff: s.CheekPuffLeft, EyeX: (d.eye.left.x + d.eye.right.x) / 2, EyeY: (d.eye.left.y + d.eye.right.y) / 2,
      TongueOut: s.TongueOut, HeadYaw: d.head.yaw, HeadPitch: d.head.pitch
    }
  }

  /* ---- calibration: hold a neutral face for N seconds ---- */
  function startCalibration (seconds = 2) { calibrating = { until: now() + seconds * 1000, sums: {}, n: 0 } }
  function collectCalibration (raw) {
    for (const [k, v] of Object.entries(raw)) calibrating.sums[k] = (calibrating.sums[k] || 0) + v
    calibrating.n++
    if (now() < calibrating.until) return
    const n = Math.max(1, calibrating.n); const next = {}
    for (const [k, sum] of Object.entries(calibrating.sums)) {
      const mean = sum / n
      const c = UE.CENTERED[k]
      if (c) { if (c.noCalibration) continue; const half = (c.pos - c.neg) / 2; next[k] = { neg: mean - half, neutral: mean, pos: mean + half } } else if (mean < 0.9) next[k] = { neutral: Math.max(mean, UE.rangeOf(k).neutral), max: Math.max(UE.rangeOf(k).max, mean + 0.1) }
    }
    calibration = next
    if (saveSettings) saveSettings('calibration', calibration)
    calibrating = null
    emitStatus({ calibrated: true })
  }
  function resetCalibration () { calibration = {}; if (saveSettings) saveSettings('calibration', calibration) }

  // One expression at a time, for faces the camera never sees at 0 or 1:
  //   'neutral' - what the camera reads now counts as "not doing it"
  //   'max'     - what it reads now counts as fully done
  //   'reset'   - back to the default range
  function shapes () {
    const lit = UE.calibrate(lastRaw, calibration)
    return Object.keys(lastRaw).filter(k => !UE.CENTERED[k]).sort().map(name => {
      const c = { ...UE.rangeOf(name), ...(calibration[name] || {}) }
      return { name, raw: lastRaw[name], value: lit[name], neutral: c.neutral, max: c.max, custom: !!calibration[name] }
    })
  }
  function calibrateShape (name, what) {
    if (!Object.hasOwn(lastRaw, name) || UE.CENTERED[name]) return { ok: false, error: 'Show your face to the camera first.' }
    const c = { ...UE.rangeOf(name), ...(calibration[name] || {}) }
    if (what === 'neutral') c.neutral = lastRaw[name]
    else if (what === 'max') c.max = lastRaw[name]
    else if (what !== 'reset') return { ok: false, error: 'Unknown calibration step.' }
    if (what !== 'reset' && c.max - c.neutral < 0.05) return { ok: false, error: 'Rest and full are too close together. Make the expression stronger and try again.' }
    calibration = { ...calibration }
    if (what === 'reset') delete calibration[name]; else calibration[name] = c
    if (saveSettings) saveSettings('calibration', calibration)
    emitStatus()
    return { ok: true, shapes: shapes() }
  }

  function setConfig (patch = {}) {
    const next = { ...cfg }
    for (const k of ['face', 'eyes', 'head', 'hands', 'tongue', 'mirror', 'sendAll', 'nativeEyes', 'leaveStatusToggles', 'body', 'bodyTrackers', 'bodyParams', 'jump', 'kinectSeated']) if (typeof patch[k] === 'boolean') next[k] = patch[k]
    if (['low', 'medium', 'high'].includes(patch.jumpSensitivity)) next.jumpSensitivity = patch.jumpSensitivity
    if (['camera', 'kinect'].includes(patch.bodySource)) next.bodySource = patch.bodySource
    if (Number.isFinite(patch.height)) next.height = Math.min(2.5, Math.max(1, patch.height))
    if (patch.trackerParts && typeof patch.trackerParts === 'object') {
      next.trackerParts = { ...cfg.trackerParts }
      for (const k of Object.keys(DEFAULTS.trackerParts)) if (typeof patch.trackerParts[k] === 'boolean') next.trackerParts[k] = patch.trackerParts[k]
    }
    for (const [k, lo, hi] of [['intensity', 0.2, 3], ['minCutoff', 0.05, 10], ['beta', 0, 5]]) if (Number.isFinite(patch[k])) next[k] = Math.min(hi, Math.max(lo, patch[k]))
    const filterChanged = next.minCutoff !== cfg.minCutoff || next.beta !== cfg.beta
    const planChanged = next.sendAll !== cfg.sendAll || next.nativeEyes !== cfg.nativeEyes || next.leaveStatusToggles !== cfg.leaveStatusToggles
    cfg = next
    if (filterChanged) for (const f of [faceFilter, handFilter, poseFilter]) f.setOptions({ minCutoff: cfg.minCutoff, beta: cfg.beta, dCutoff: 1 })
    if (planChanged) replan()
    if (saveSettings) saveSettings('config', cfg)
    return { ...cfg }
  }

  // Called when tracking stops: tell the avatar tracking is off.
  function stop () {
    const off = facePlan.status.map(s => ({ address: s.address, type: 'bool', value: false }))
    for (const p of [...handPlan, ...bodyPlan]) if (p.type === 'Bool') off.push({ address: p.address, type: 'bool', value: false })
    if (off.length && typeof send === 'function') send(off)
    faceActive = false; lastSent.clear(); faceFilter.reset(); handFilter.reset(); poseFilter.reset(); stats.body = null
  }

  function status (extra = {}) {
    return {
      ...extra,
      fps: stats.fps, face: stats.face, hands: stats.hands, values: stats.lastValues, curls: stats.curls, sent: stats.sent,
      calibrating: !!calibrating, calibrated: Object.keys(calibration).length > 0,
      avatar: avatar ? { id: avatar.id, name: avatar.name, fullFaceTracking: avatar.fullFaceTracking } : null,
      faceParams: facePlan.count, nativeEyes: facePlan.native, handParams: handPlan.length, bodyParams: bodyPlan.length, body: stats.body, jumps: stats.jumps || 0,
      config: { ...cfg }
    }
  }
  function emitStatus (extra) { if (typeof onStatus === 'function') onStatus(status(extra)) }

  replan()
  return { onFrame, onKinectFrame, onOsc, setAvatar, loadAvatarById, loadNewestAvatar, startCalibration, resetCalibration, shapes, calibrateShape, setConfig, stop, status, emitStatus, getConfig: () => ({ ...cfg }) }
}

module.exports = { createTrackingEngine, DEFAULTS }
