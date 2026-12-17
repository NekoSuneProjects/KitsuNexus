// modules/backup/sharePack.js
// Share packs: a file with parts of your setup for other people. A pack is signed, so you can
// tell that the next one comes from the same person and that nobody changed it on the way.
// It holds only the kinds of plain data listed in KINDS. Anything else (scripts, programs,
// paths, settings, keys) makes the whole pack unusable. MAIN process.

const crypto = require('crypto')

const FORMAT = 'kitsunexus-pack'
const VERSION = 1
const MAX_BYTES = 2e6
const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v)
// eslint-disable-next-line no-control-regex
const line = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, max) : ''
const only = (v, keys) => isObject(v) && Object.keys(v).every(k => keys.includes(k))
const list = (v, max) => { if (!Array.isArray(v) || v.length > max) throw new Error('This pack has a list that is too long or not a list'); return v }
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'

function favourites (prefix) {
  const id = new RegExp(`^${prefix}_${UUID}$`, 'i')
  return v => list(v, 2000).map(x => {
    if (!only(x, ['id', 'name']) || !id.test(x.id)) throw new Error('This pack has an entry that is not a VRChat ID')
    return { id: x.id, name: line(x.name, 120) }
  })
}
// clean() returns safe data or throws; pick() takes it from your own setup.
const KINDS = {
  chatbox: {
    label: 'Chatbox lines',
    clean: v => list(v, 300).map(x => line(x, 300)).filter(Boolean),
    pick: ({ settings }) => String(settings.get('presets', '')).split('\n')
  },
  statuses: {
    label: 'Profile status presets',
    clean: v => list(v, 100).map(x => {
      if (!only(x, ['name', 'status', 'desc']) || !['join me', 'active', 'ask me', 'busy'].includes(x.status)) throw new Error('This pack has a status preset that VRChat does not know')
      return { name: line(x.name, 60) || 'Preset', status: x.status, desc: line(x.desc, 64) }
    }),
    pick: ({ settings }) => settings.get('statusPresets', []).filter(p => p && ['join me', 'active', 'ask me', 'busy'].includes(p.status)).map(({ name, status, desc }) => ({ name, status, desc: desc || '' }))
  },
  theme: {
    label: 'App theme and colour',
    clean: v => {
      if (!only(v, ['theme', 'accent']) || !/^[a-z0-9-]{1,30}$/.test(v.theme) || (v.accent !== '' && !/^#[0-9a-f]{6}$/i.test(v.accent))) throw new Error('This pack has a theme the app does not understand')
      return { theme: v.theme, accent: v.accent }
    },
    pick: ({ settings }) => { const a = settings.get('customAccent', null); return { theme: settings.get('uiTheme', 'auto'), accent: a && a.enabled ? a.color : '' } }
  },
  worlds: { label: 'Worlds (Local Favorites)', clean: favourites('wrld'), pick: ({ favorites }) => favorites.filter(f => f.type === 'world').map(f => ({ id: f.vrchat_id, name: f.display_name })) },
  avatars: { label: 'Avatars (Local Favorites)', clean: favourites('avtr'), pick: ({ favorites }) => favorites.filter(f => f.type === 'avatar').map(f => ({ id: f.vrchat_id, name: f.display_name })) }
}
const count = v => Array.isArray(v) ? v.length : 1
const fingerprint = publicKey => crypto.createHash('sha256').update(publicKey).digest('hex').slice(0, 16).match(/.{4}/g).join('-')

const createKey = () => crypto.generateKeyPairSync('ed25519').privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64')

function cleanItems (items) {
  if (!isObject(items) || !Object.keys(items).length) throw new Error('This pack is empty')
  for (const kind of Object.keys(items)) if (!Object.prototype.hasOwnProperty.call(KINDS, kind)) throw new Error(`This pack has something KitsuNexus does not accept ("${line(kind, 40)}")`)
  return Object.fromEntries(Object.entries(items).map(([kind, v]) => [kind, KINDS[kind].clean(v)]))
}

// source: { settings, favorites }; kinds: what the user ticked.
function createPack ({ title, author, kinds, source, privateKey, now = Date.now() }) {
  const items = {}
  for (const kind of kinds) {
    if (!KINDS[kind]) continue
    const value = KINDS[kind].clean(KINDS[kind].pick(source))
    if (count(value)) items[kind] = value
  }
  if (!Object.keys(items).length) throw new Error('There is nothing in those parts to share')
  const key = crypto.createPrivateKey({ key: Buffer.from(privateKey, 'base64'), type: 'pkcs8', format: 'der' })
  const payload = JSON.stringify({ title: line(title, 80) || 'Share pack', author: line(author, 60), createdAt: new Date(now).toISOString(), items })
  return JSON.stringify({
    format: FORMAT,
    version: VERSION,
    publicKey: crypto.createPublicKey(key).export({ type: 'spki', format: 'der' }).toString('base64'),
    signature: crypto.sign(null, Buffer.from(payload), key).toString('base64'),
    payload
  }, null, 2)
}

// Throws with a readable message unless the pack is signed, unchanged and fully understood.
function readPack (text) {
  if (Buffer.byteLength(String(text)) > MAX_BYTES) throw new Error('This file is too big to be a share pack')
  let file
  try { file = JSON.parse(String(text).replace(/^\uFEFF/, '')) } catch (_) { throw new Error('This is not a KitsuNexus share pack') }
  if (!isObject(file) || file.format !== FORMAT) throw new Error('This is not a KitsuNexus share pack')
  if (!(Number(file.version) <= VERSION)) throw new Error('This pack was made by a newer KitsuNexus. Update the app first.')
  if (!only(file, ['format', 'version', 'publicKey', 'signature', 'payload']) || typeof file.payload !== 'string') throw new Error('This pack is damaged')
  let good = false
  try {
    const key = crypto.createPublicKey({ key: Buffer.from(String(file.publicKey), 'base64'), type: 'spki', format: 'der' })
    good = key.asymmetricKeyType === 'ed25519' && crypto.verify(null, Buffer.from(file.payload), key, Buffer.from(String(file.signature), 'base64'))
  } catch (_) {}
  if (!good) throw new Error('The signature does not match: this pack was changed after it was made')
  let body
  try { body = JSON.parse(file.payload) } catch (_) { throw new Error('This pack is damaged') }
  if (!only(body, ['title', 'author', 'createdAt', 'items'])) throw new Error('This pack has something KitsuNexus does not accept')
  return { title: line(body.title, 80) || 'Share pack', author: line(body.author, 60), createdAt: line(body.createdAt, 40), items: cleanItems(body.items), signer: fingerprint(Buffer.from(file.publicKey, 'base64')) }
}

const summary = items => Object.entries(items).map(([kind, v]) => ({ kind, label: KINDS[kind].label, count: count(v), sample: Array.isArray(v) ? v.slice(0, 5).map(x => typeof x === 'string' ? x : x.name || x.id) : [`${v.theme}${v.accent ? ' ' + v.accent : ''}`] }))

// Adds lines and presets to yours; only the theme replaces something.
function applySettings (settings, items, kinds) {
  if (kinds.includes('chatbox') && items.chatbox) {
    const mine = String(settings.get('presets', '')).split('\n').filter(x => x.trim())
    settings.set('presets', [...mine, ...items.chatbox.filter(x => !mine.includes(x))].join('\n'))
  }
  if (kinds.includes('statuses') && items.statuses) {
    const mine = settings.get('statusPresets', [])
    settings.set('statusPresets', [...mine, ...items.statuses.filter(x => !mine.some(m => m.name === x.name && m.status === x.status && (m.desc || '') === x.desc))])
  }
  if (kinds.includes('theme') && items.theme) {
    settings.set('uiTheme', items.theme.theme)
    settings.set('customAccent', { enabled: !!items.theme.accent, color: items.theme.accent || '#22c55e' })
  }
}

module.exports = { createPack, readPack, createKey, summary, applySettings, KINDS }
