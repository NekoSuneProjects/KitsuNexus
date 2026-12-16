'use strict'

// Desktop HUD keyboard shortcuts: which actions can have one, the defaults, and checking what the
// user typed. They are system-wide (Electron globalShortcut), so a shortcut needs Ctrl, Alt or the
// Windows key, or must be a function key: a plain "W" or Shift+W would stop that key working in VRChat.

const ACTIONS = Object.freeze({
  interact: 'Interact with the HUD / back to game',
  recover: 'Bring the HUD back on screen',
  toggleHud: 'Show / hide the HUD',
  'widget:players': 'Players pop-out',
  'widget:alerts': 'Activity pop-out',
  'widget:tiles': 'Stats pop-out',
  'widget:lyrics': 'Lyrics pop-out',
  'widget:music': 'Now Playing pop-out',
  'widget:heart': 'Heart Rate pop-out'
})
const DEFAULTS = Object.freeze({ interact: 'CommandOrControl+Shift+F9', recover: 'CommandOrControl+Shift+F10' })
// Always works as a second way in, so it can't be given to anything else.
const FIXED_INTERACT = 'CommandOrControl+Alt+F9'

const MODS = { ctrl: 'CommandOrControl', control: 'CommandOrControl', commandorcontrol: 'CommandOrControl', cmdorctrl: 'CommandOrControl', alt: 'Alt', shift: 'Shift', super: 'Super', meta: 'Super', win: 'Super' }
const ORDER = ['CommandOrControl', 'Alt', 'Shift', 'Super']
const NAMED = ['Space', 'Tab', 'Insert', 'Delete', 'Home', 'End', 'PageUp', 'PageDown', 'Up', 'Down', 'Left', 'Right']
const KEY_RE = /^(?:[A-Z0-9]|F(?:[1-9]|1\d|2[0-4])|num[0-9])$/
// Windows or every program uses these; taking them over would break normal use.
const RESERVED = new Set(['Alt+Tab', 'Alt+Shift+Tab', 'Alt+F4', 'Alt+Space', 'CommandOrControl+C', 'CommandOrControl+V', 'CommandOrControl+X', 'CommandOrControl+Z', 'CommandOrControl+A', 'CommandOrControl+Alt+Delete'])

// "ctrl+shift+f9" -> "CommandOrControl+Shift+F9"; throws an Error with a message for the user.
function normalizeAccelerator (text) {
  const parts = String(text || '').split('+').map(s => s.trim()).filter(Boolean)
  const mods = new Set(); let key = ''
  for (const part of parts) {
    const mod = MODS[part.toLowerCase()]
    if (mod) { mods.add(mod); continue }
    if (key) throw new Error('Use one key plus Ctrl, Alt, Shift or Win')
    key = NAMED.find(n => n.toLowerCase() === part.toLowerCase()) || (/^num\d$/i.test(part) ? part.toLowerCase() : part.toUpperCase())
  }
  if (!key) throw new Error('Press a key as well as Ctrl, Alt, Shift or Win')
  if (!KEY_RE.test(key) && !NAMED.includes(key)) throw new Error('That key can’t be used in a shortcut')
  if (!/^F\d+$/.test(key) && !mods.has('CommandOrControl') && !mods.has('Alt') && !mods.has('Super')) throw new Error('Add Ctrl, Alt or Win, or use a function key, so normal typing still works')
  const accelerator = [...ORDER.filter(m => mods.has(m)), key].join('+')
  if (RESERVED.has(accelerator)) throw new Error('Windows already uses that shortcut')
  return accelerator
}

// Saved settings -> { action: accelerator | '' }. '' means the user cleared it; bad or repeated
// entries are dropped rather than failing the rest.
function resolveHotkeys (saved) {
  const out = {}; const used = new Set([FIXED_INTERACT])
  const given = saved && typeof saved === 'object' ? saved : {}
  for (const action of Object.keys(ACTIONS)) {
    let value = typeof given[action] === 'string' ? given[action] : DEFAULTS[action] || ''
    if (value) { try { value = normalizeAccelerator(value) } catch (_) { value = DEFAULTS[action] || '' } }
    if (used.has(value)) value = ''
    if (value) used.add(value)
    out[action] = value
  }
  return out
}

// One change from the settings page. Returns the full new map, or throws with a message.
function changeHotkey (saved, action, text) {
  if (!Object.prototype.hasOwnProperty.call(ACTIONS, action)) throw new Error('Unknown shortcut')
  const current = resolveHotkeys(saved)
  const value = text ? normalizeAccelerator(text) : ''
  if (value === FIXED_INTERACT) throw new Error('Ctrl + Alt + F9 always opens the HUD controls')
  const clash = value && Object.keys(current).find(a => a !== action && current[a] === value)
  if (clash) throw new Error(`Already used for “${ACTIONS[clash]}”`)
  return { ...current, [action]: value }
}

const label = accelerator => String(accelerator || '').replace('CommandOrControl', 'Ctrl').replace('Super', 'Win').split('+').join(' + ')

module.exports = { ACTIONS, DEFAULTS, FIXED_INTERACT, normalizeAccelerator, resolveHotkeys, changeHotkey, label }
