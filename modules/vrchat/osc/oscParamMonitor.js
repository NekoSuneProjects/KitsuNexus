'use strict'
// Live list of the current avatar's OSC parameters: what VRChat sends, plus the parameters
// its config file says can be set. Writes are checked against that file, so only a parameter
// the avatar has, with a value of the right type, is ever sent.

const PREFIX = '/avatar/parameters/'
const MAX_PARAMS = 2000

function createOscParamMonitor ({ findAvatarConfig, sendParam, now = Date.now }) {
  let avatar = null // { id, name, parameters: [{ name, address, type }] }
  const live = new Map() // address -> { value, at, changes }

  function use (config) { live.clear(); avatar = config }
  const setAvatar = id => use(findAvatarConfig(id) || { id: String(id), name: '', parameters: [] })
  function onOsc (address, args) {
    if (address === '/avatar/change') { if (typeof args[0] === 'string') setAvatar(args[0]); return }
    if (typeof address !== 'string' || !address.startsWith(PREFIX)) return
    const seen = live.get(address)
    if (seen) { if (seen.value !== args[0]) seen.changes++; seen.value = args[0]; seen.at = now() } else if (live.size < MAX_PARAMS) live.set(address, { value: args[0], at: now(), changes: 1 })
  }
  function list () {
    const writable = new Map((avatar ? avatar.parameters : []).map(p => [p.address, p]))
    const rows = [...new Set([...writable.keys(), ...live.keys()])].map(address => {
      const seen = live.get(address); const w = writable.get(address)
      const value = seen ? seen.value : null
      return {
        name: address.slice(PREFIX.length) || address,
        address,
        type: w ? w.type : typeof value === 'boolean' ? 'Bool' : Number.isInteger(value) ? 'Int' : typeof value === 'number' ? 'Float' : '',
        value,
        writable: !!w,
        changes: seen ? seen.changes : 0,
        age: seen ? now() - seen.at : null
      }
    })
    return { avatar: avatar && { id: avatar.id, name: avatar.name }, rows: rows.sort((a, b) => a.name.localeCompare(b.name)) }
  }
  function write (address, text) {
    const p = avatar && avatar.parameters.find(x => x.address === address)
    if (!p) return { ok: false, error: 'This avatar has no such parameter you can set.' }
    const raw = String(text).trim().toLowerCase()
    if (p.type === 'Bool') {
      if (!['true', 'false', '1', '0', 'on', 'off'].includes(raw)) return { ok: false, error: 'Use true or false.' }
      sendParam(address, ['true', '1', 'on'].includes(raw), 'bool')
      return { ok: true }
    }
    const n = Number(raw.replace(',', '.'))
    if (!raw || !Number.isFinite(n)) return { ok: false, error: 'Use a number.' }
    if (p.type === 'Int') {
      if (!Number.isInteger(n) || n < 0 || n > 255) return { ok: false, error: 'Use a whole number from 0 to 255.' }
      sendParam(address, n, 'int')
      return { ok: true }
    }
    if (n < -1 || n > 1) return { ok: false, error: 'Use a number from -1 to 1.' }
    sendParam(address, n, 'float')
    return { ok: true }
  }
  return { onOsc, setAvatar, use, list, write, hasAvatar: () => !!avatar }
}

module.exports = { createOscParamMonitor }
