'use strict'
// SteamVR device monitor: headset, controller and tracker batteries, read from SteamVR itself
// (modules/vr/overlay/openvrApi.js). It never starts SteamVR. KITSUNEXUS_OPENVR_HELPER can
// name a program that prints the same list as JSON instead (other platforms, testing).
// No VRChat injection or remote telemetry.
const fs = require('fs')
const path = require('path')
const { execFile } = require('child_process')
let onUpdate = null
let pollTimer = null
let inFlight = false
let generation = 0
let last = { available: false, devices: [], at: 0, reason: 'Not started' }
let readDevices = () => require('../../vr/overlay/openvrApi').devices()
const ROLES = new Set(['hmd', 'left', 'right', 'controller', 'tracker', 'base-station', 'other'])
function helperPath () {
  const configured = process.env.KITSUNEXUS_OPENVR_HELPER
  return configured && path.isAbsolute(configured) ? configured : null
}
function sanitize (data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.devices)) throw new Error('Invalid OpenVR helper response')
  return {
    available: data.available === true,
    devices: data.devices.slice(0, 64).filter(d => d && typeof d === 'object').map(d => ({
      index: Number.isInteger(d.index) ? d.index : null,
      role: ROLES.has(d.role) ? d.role : 'other',
      name: String(d.name || '').slice(0, 100),
      battery: typeof d.battery === 'number' && Number.isFinite(d.battery) ? Math.max(0, Math.min(1, d.battery)) : null,
      charging: typeof d.charging === 'boolean' ? d.charging : null,
      connected: d.connected === true,
      tracked: typeof d.tracked === 'boolean' ? d.tracked : null,
      proximity: typeof d.proximity === 'boolean' ? d.proximity : null
    })),
    at: Date.now(),
    reason: data.available === true ? null : String(data.reason || 'SteamVR unavailable').slice(0, 160)
  }
}
function publish (value) {
  last = value
  if (typeof onUpdate === 'function') onUpdate(getVrBattery())
}
function tick () {
  if (inFlight) return
  const helper = helperPath()
  if (!helper) {
    try { publish(sanitize({ available: true, devices: readDevices() })) } catch (err) {
      publish({ available: false, devices: [], at: Date.now(), reason: String(err.message).slice(0, 160) })
    }
    return
  }
  if (!fs.existsSync(helper)) {
    publish({ available: false, devices: [], at: Date.now(), reason: 'OpenVR helper not found' })
    return
  }
  inFlight = true
  const requestGeneration = generation
  execFile(helper, ['--json'], { timeout: 4000, maxBuffer: 128 * 1024, windowsHide: true }, (err, stdout) => {
    inFlight = false
    if (requestGeneration !== generation) return
    if (err) {
      publish({ available: false, devices: [], at: Date.now(), reason: 'OpenVR helper failed or SteamVR disconnected' })
      return
    }
    try { publish(sanitize(JSON.parse(stdout))) } catch (_) {
      publish({ available: false, devices: [], at: Date.now(), reason: 'Invalid OpenVR helper response' })
    }
  })
}
function startVrBattery (listener, intervalMs = 30000) {
  stopVrBattery()
  onUpdate = typeof listener === 'function' ? listener : null
  tick()
  pollTimer = setInterval(tick, Math.max(5000, Number(intervalMs) || 30000))
}
function stopVrBattery () {
  generation++
  if (pollTimer) clearInterval(pollTimer)
  pollTimer = null
  onUpdate = null
}
// Low-battery warnings: once per device, again only after it has charged (or been swapped).
// update(devices, level) -> the devices that just became low. level: 0..1.
function createLowBatteryWatch () {
  const warned = new Set()
  return {
    update (devices, level) {
      const low = []
      for (const d of devices) {
        if (typeof d.battery !== 'number') continue
        const key = `${d.index}|${d.role}|${d.name}`
        if (d.charging || d.battery >= level + 0.05) warned.delete(key)
        // 0 exactly is what some devices report before their first reading.
        else if (d.battery < level && d.battery > 0 && !warned.has(key)) { warned.add(key); low.push(d) }
      }
      return low
    }
  }
}

function getVrBattery () {
  return { ...last, devices: last.devices.map(d => ({ ...d })) }
}
module.exports = { createLowBatteryWatch, startVrBattery, stopVrBattery, getVrBattery, sanitize, _test: { setReader: fn => { readDevices = fn } } }
