'use strict'

// Synced lyrics for the desktop HUD's lyrics widget, from LRCLIB (lrclib.net: free,
// open, no account or key). Only asked for while the HUD's lyrics widget is on, and
// only the artist / title / length of the current track are sent. Results (including
// "no lyrics") are cached per track for the session. MAIN process.

const axios = require('axios')

// "[01:23.45] line" (also [mm:ss], [mm:ss.xxx], several stamps per line) -> sorted
// [{ t: ms, text }]. Metadata tags like [ar:…] are ignored.
function parseLrc (lrc) {
  const out = []
  for (const raw of String(lrc || '').split(/\r?\n/)) {
    const stamps = []
    let rest = raw
    let m
    while ((m = /^\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/.exec(rest))) {
      const frac = m[3] ? Number(m[3].padEnd(3, '0')) : 0
      stamps.push(Number(m[1]) * 60000 + Number(m[2]) * 1000 + frac)
      rest = rest.slice(m[0].length)
    }
    for (const t of stamps) out.push({ t, text: rest.trim() })
  }
  return out.sort((a, b) => a.t - b.t)
}

// The line being sung at `ms` (and the next one), or '' before the first line.
function lineAt (lines, ms) {
  if (!Array.isArray(lines) || !lines.length) return { current: '', next: '' }
  let lo = 0; let hi = lines.length - 1; let idx = -1
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (lines[mid].t <= ms) { idx = mid; lo = mid + 1 } else hi = mid - 1 }
  return { current: idx >= 0 ? lines[idx].text : '', next: lines[idx + 1] ? lines[idx + 1].text : '' }
}

// Where the track is now: the reported position plus the time since it was read,
// while playing.
function positionNow (media, now = Date.now()) {
  if (!media) return 0
  const base = Number(media.progressMs) || 0
  const playing = /playing/i.test(String(media.status || ''))
  const at = Number(media.fetchedAt) || now
  const pos = playing ? base + Math.max(0, now - at) : base
  return media.durationMs > 0 ? Math.min(pos, media.durationMs) : pos
}

const cache = new Map() // key -> { lines, plain } | null
const inFlight = new Map()
const trackKey = m => `${String(m.artist || '').toLowerCase()}\u0000${String(m.title || '').toLowerCase()}`

async function fetchLyrics (media, { get = axios.get } = {}) {
  if (!media || !media.title || !media.artist) return null
  const key = trackKey(media)
  if (cache.has(key)) return cache.get(key)
  if (inFlight.has(key)) return inFlight.get(key)
  const job = (async () => {
    let result = null
    try {
      const params = { artist_name: media.artist, track_name: media.title }
      if (media.durationMs > 0) params.duration = Math.round(media.durationMs / 1000)
      const { data } = await get('https://lrclib.net/api/get', {
        params,
        timeout: 8000,
        maxContentLength: 512 * 1024,
        headers: { 'User-Agent': 'KitsuNexus/' + require('../../package.json').version + ' (https://github.com/NekoSuneProjects/KitsuNexus)' },
        validateStatus: s => s === 200 || s === 404
      })
      if (data && typeof data === 'object' && !data.instrumental) {
        const lines = parseLrc(data.syncedLyrics || '')
        result = lines.length || data.plainLyrics ? { lines, plain: String(data.plainLyrics || '').slice(0, 20000) } : null
      }
      cache.set(key, result)
    } catch (_) {
      // Network errors are not cached, so the next track change (or poll) retries.
    }
    if (cache.size > 100) cache.delete(cache.keys().next().value)
    return result
  })()
  inFlight.set(key, job)
  try { return await job } finally { inFlight.delete(key) }
}

module.exports = { parseLrc, lineAt, positionNow, fetchLyrics, _cache: cache }
