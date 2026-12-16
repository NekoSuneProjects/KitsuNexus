// modules/status/statusModule.js
// Personal status presets + dynamic tokens (clock, etc). Renderer-side helper.
// A "preset" is just a template string that can contain {tokens} resolved at
// build time by the chatbox composer.

const DEFAULT_PRESETS = [
  'Hewwo from VRChat! :3',
  '{time} | vibing~',
  'AFK - back soon!',
  'Listening to {song}',
  '{hr} bpm | {cpu}% CPU'
]

const clockSync = require('../../time/clockSync')

// Uses clockSync so {time} matches Windows even with outdated bundled tzdata.
// format: 'auto' (same as this PC), '24', '12' or 'both' (24-hour / 12-hour on one line).
const CLOCK_FORMATS = ['auto', '24', '12', 'both']
function formatClock (date = new Date(), format = 'auto') {
  if (format === 'both') return `${formatClock(date, '24')} / ${formatClock(date, '12')}`
  if (format === '24') return clockSync.formatTime(date, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, 'en-GB')
  // Intl puts a narrow no-break space before AM/PM; send a normal one to VRChat.
  if (format === '12') return clockSync.formatTime(date, { hour: 'numeric', minute: '2-digit', hourCycle: 'h12' }, 'en-US').replace(/\s/g, ' ')
  return clockSync.formatTime(date, { hour: '2-digit', minute: '2-digit' })
}

// Replace {tokens} in a template using a values map.
function resolveTokens (template, values = {}) {
  return String(template || '').replace(/\{(\w+)\}/g, (_, key) => {
    const v = values[key]
    return v === undefined || v === null || v === '' ? '' : String(v)
  }).replace(/\s{2,}/g, ' ').trim()
}

module.exports = { DEFAULT_PRESETS, CLOCK_FORMATS, formatClock, resolveTokens }
