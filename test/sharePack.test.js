'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('crypto')
const { createPack, readPack, createKey, summary, applySettings } = require('../modules/backup/sharePack')

const W = 'wrld_11111111-1111-1111-1111-111111111111'
function store (data) { return { data, get: (k, d) => k in data ? structuredClone(data[k]) : d, set: (k, v) => { data[k] = v } } }
const settings = store({ presets: 'Hi {time}\n\nBye', statusPresets: [{ name: 'Chill', status: 'active', desc: 'hey' }], uiTheme: 'blackpurple', customAccent: { enabled: true, color: '#ff00aa' }, ai: { key: 'sk-private-key-123' } })
const favorites = [{ type: 'world', vrchat_id: W, display_name: 'Pub', note: 'private note' }, { type: 'friend', vrchat_id: 'usr_x', display_name: 'Bo' }]
const key = createKey()
const pack = (kinds = ['chatbox', 'statuses', 'theme', 'worlds']) => createPack({ title: 'Mine', author: 'Fox', kinds, source: { settings, favorites }, privateKey: key })
// A correctly signed pack with any content, like a hostile sender would make.
function signed (body) {
  const k = crypto.createPrivateKey({ key: Buffer.from(key, 'base64'), type: 'pkcs8', format: 'der' }); const payload = JSON.stringify(body)
  return JSON.stringify({ format: 'kitsunexus-pack', version: 1, publicKey: crypto.createPublicKey(k).export({ type: 'spki', format: 'der' }).toString('base64'), signature: crypto.sign(null, Buffer.from(payload), k).toString('base64'), payload })
}

test('a pack holds what was ticked, and nothing private', () => {
  const text = pack()
  assert.doesNotMatch(text, /sk-private|private note|usr_x/)
  const p = readPack(text)
  assert.deepEqual(p.items, { chatbox: ['Hi {time}', 'Bye'], statuses: [{ name: 'Chill', status: 'active', desc: 'hey' }], theme: { theme: 'blackpurple', accent: '#ff00aa' }, worlds: [{ id: W, name: 'Pub' }] })
  assert.equal(p.signer, readPack(pack(['theme'])).signer)
  assert.match(p.signer, /^[0-9a-f]{4}(-[0-9a-f]{4}){3}$/)
  assert.deepEqual(summary(p.items).map(x => x.count), [2, 1, 1, 1])
})

test('a changed or unsigned pack is refused', () => {
  const file = JSON.parse(pack())
  assert.throws(() => readPack(JSON.stringify({ ...file, payload: file.payload.replace('Bye', 'Buy') })), /changed after/)
  assert.throws(() => readPack(JSON.stringify({ ...file, signature: '' })), /changed after/)
  const other = JSON.parse(createPack({ title: 'x', author: '', kinds: ['theme'], source: { settings, favorites }, privateKey: createKey() }))
  assert.throws(() => readPack(JSON.stringify({ ...file, publicKey: other.publicKey })), /changed after/)
  assert.throws(() => readPack('{}'), /not a KitsuNexus share pack/)
  assert.throws(() => readPack(JSON.stringify({ ...file, version: 2 })), /newer/)
})

test('a signature does not make scripts, programs, settings or odd values acceptable', () => {
  const base = { title: 't', author: 'a', createdAt: '' }
  assert.ok(readPack(signed({ ...base, items: { chatbox: ['ok'] } })))
  for (const items of [{ script: 'alert(1)' }, { startApps: ['c:\\x.exe'] }, { settings: { ai: {} } }, JSON.parse('{"__proto__":{"x":1}}'), {}, { worlds: [{ id: 'https://evil.example', name: '' }] }, { worlds: [{ id: W, name: '', run: 'x' }] }, { theme: { theme: 'x"><script>', accent: '' } }, { theme: { theme: 'blackgreen', accent: 'url(x)' } }, { statuses: [{ name: 'x', status: 'evil', desc: '' }] }, { chatbox: 'text' }]) {
    assert.throws(() => readPack(signed({ ...base, items })), undefined, JSON.stringify(items))
  }
  assert.throws(() => readPack(signed({ ...base, items: { chatbox: ['ok'] }, install: 'x' })), /does not accept/)
  assert.deepEqual(readPack(signed({ ...base, items: { chatbox: ['a\u0000b\nc\u202e'] } })).items.chatbox, ['a b c'])
})

test('importing adds to your lists, only for the parts you tick', () => {
  const mine = store({ presets: 'Bye', statusPresets: [], uiTheme: 'auto' })
  const { items } = readPack(pack())
  applySettings(mine, items, ['chatbox', 'statuses']); applySettings(mine, items, ['chatbox', 'statuses'])
  assert.equal(mine.data.presets, 'Bye\nHi {time}')
  assert.equal(mine.data.statusPresets.length, 1)
  assert.equal(mine.data.uiTheme, 'auto')
})
