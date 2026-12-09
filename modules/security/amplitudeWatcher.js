'use strict'

// modules/security/amplitudeWatcher.js
// VRChat queues its analytics events in %TEMP%\VRChat\VRChat\amplitude.cache (a JSON array)
// before uploading them, then empties the file. Some events carry an avatar id paired with
// the player wearing it — e.g. Moderation_ShowUserAvatar / Moderation_ResetShowUserAvatarToDefault
// ({ avatarId, targetUserId }) — which VRChat's output log never includes for other players.
// This polls the file (cheap stat; read only when it changed), parses it, and hands each NEW
// event to onEvents so KitsuNexus safety can check the avatar ids locally. Nothing is uploaded.
// MAIN process.

const fs = require('fs')
const os = require('os')
const path = require('path')

const DEFAULT_PATH = path.join(os.tmpdir(), 'VRChat', 'VRChat', 'amplitude.cache')
const POLL_MS = 2000
const MAX_BYTES = 8 * 1024 * 1024
const SEEN_CAP = 5000

function eventKey (ev) {
  if (!ev || typeof ev !== 'object') return ''
  if (ev.insert_id) return `i:${ev.insert_id}`
  if (ev.event_id != null) return `e:${ev.session_id}:${ev.event_id}`
  return `j:${ev.event_type}:${ev.time}:${JSON.stringify(ev.event_properties || {})}`
}

function createAmplitudeWatcher ({ filePath = DEFAULT_PATH, onEvents, enabled = () => true, pollMs = POLL_MS } = {}) {
  let timer = null
  let lastSig = ''
  const seen = new Set()

  function check () {
    if (!enabled()) return
    let st
    try { st = fs.statSync(filePath) } catch (_) { return } // VRChat not run yet / no cache
    const sig = `${st.size}:${st.mtimeMs}`
    if (sig === lastSig) return
    lastSig = sig
    if (st.size <= 2 || st.size > MAX_BYTES) return // "[]" or implausibly large
    let events
    try { events = JSON.parse(fs.readFileSync(filePath, 'utf8')) } catch (_) { lastSig = ''; return } // mid-write: retry next poll
    if (!Array.isArray(events)) return
    const fresh = []
    for (const ev of events) {
      const k = eventKey(ev)
      if (!k || seen.has(k)) continue
      seen.add(k)
      fresh.push(ev)
    }
    if (seen.size > SEEN_CAP) { const keep = [...seen].slice(-SEEN_CAP / 2); seen.clear(); keep.forEach(k => seen.add(k)) }
    // Events queued before KitsuNexus started are checked once too: the cache is emptied on
    // every upload, so they are from the current play session.
    if (fresh.length && typeof onEvents === 'function') {
      try { onEvents(fresh) } catch (err) { console.warn('[amplitude] handler:', err.message) }
    }
  }

  return {
    start () { if (!timer) { check(); timer = setInterval(check, pollMs); timer.unref?.() } },
    stop () { clearInterval(timer); timer = null },
    check
  }
}

module.exports = { createAmplitudeWatcher, DEFAULT_PATH, eventKey }
