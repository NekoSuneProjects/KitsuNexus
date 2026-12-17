'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const zlib = require('node:zlib')
const { createAddonHost } = require('../modules/addons/addonHost')
const { createAddonEvents, createAddonHostFactory } = require('../modules/addons/addonWindow')
const { createAddonStore } = require('../modules/addons/addonStore')
const { readPackage } = require('../modules/addons/addonPackage')

const spki = key => key.export({ type: 'spki', format: 'der' }).toString('base64')
const signing = crypto.generateKeyPairSync('ed25519')
const trusted = { publicKey: spki(signing.publicKey) }

function build ({ id = 'demo', version = '1', code = 'exports.activate = host => { host.log.push("on"); return { call () {}, lease () { host.log.push("lease") }, stop () { host.log.push("off") } } }' } = {}, signer = signing.privateKey) {
  const key = crypto.randomBytes(32); const iv = crypto.randomBytes(12)
  const header = Buffer.from(JSON.stringify({ id, version, api: 1, iv: iv.toString('base64') }))
  const size = Buffer.alloc(4); size.writeUInt32BE(header.length)
  const head = Buffer.concat([Buffer.from('KNA1'), size, header])
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv).setAAD(head)
  const signed = Buffer.concat([head, cipher.update(zlib.gzipSync(JSON.stringify({ title: 'Demo', code, html: '<p>' }))), cipher.final(), cipher.getAuthTag()])
  const data = Buffer.concat([signed, crypto.sign(null, signed, signer)])
  return { id, version, key, data, sha256: crypto.createHash('sha256').update(data).digest('hex') }
}
function seal (key, recipient, id) {
  const pair = crypto.generateKeyPairSync('x25519'); const from = spki(pair.publicKey)
  const shared = crypto.diffieHellman({ privateKey: pair.privateKey, publicKey: crypto.createPublicKey({ key: Buffer.from(recipient, 'base64'), format: 'der', type: 'spki' }) })
  const iv = crypto.randomBytes(12)
  const c = crypto.createCipheriv('aes-256-gcm', Buffer.from(crypto.hkdfSync('sha256', shared, Buffer.from(recipient + from), `kitsunexus-addon:${id}`, 32)), iv)
  return { from, iv: iv.toString('base64'), data: Buffer.concat([c.update(key), c.final(), c.getAuthTag()]).toString('base64') }
}
function setup (pack = build()) {
  const c = { pack, status: 200, time: 0, log: [], downloads: 0, waits: [], pairing: { baseUrl: 'https://x', token: 't' }, dir: fs.mkdtempSync(path.join(os.tmpdir(), 'kn-addons-')) }
  c.host = createAddonHost({
    getPairing: () => c.pairing,
    dir: c.dir,
    makeHost: (entry, { allowed }) => { c.allowed = allowed; return { api: { log: c.log }, open () {}, dispose () { c.log.push('disposed') } } },
    read: (data, key) => readPackage(data, key, trusted),
    http: async (pairing, route, body) => {
      if (c.status !== 200) throw Object.assign(new Error('x'), { status: c.status })
      if (!body) { c.downloads++; return c.pack.data }
      const { id, version, sha256, key } = c.pack
      return { expiresIn: 900, addons: [{ id, version, sha256, key: seal(key, body.key, id) }] }
    },
    now: () => c.time,
    setTimer: (fn, ms) => { c.waits.push(ms); return 0 },
    clearTimer: () => {}
  })
  return c
}

test('loads an offered add-on, keeps only the encrypted file, and downloads it once', async () => {
  const c = setup()
  await c.host.refresh()
  assert.deepEqual(c.host.list(), [{ id: 'demo', title: 'Demo', icon: '' }])
  await c.host.refresh()
  assert.deepEqual(c.log, ['on', 'lease'])
  assert.equal(c.downloads, 1)
  assert.deepEqual(fs.readdirSync(c.dir), ['demo.kna'])
  const onDisk = fs.readFileSync(path.join(c.dir, 'demo.kna'))
  assert.ok(!onDisk.includes('activate') && !onDisk.includes('Demo') && !onDisk.includes(c.pack.key))
})

test('looking at the settings asks again, but not more than every 20 seconds', async () => {
  const c = setup(); c.status = 404
  await c.host.refresh()
  c.status = 200; c.time = 19000; await c.host.look()
  assert.deepEqual(c.host.list(), [])
  c.time = 20000; await c.host.look()
  assert.equal(c.host.list().length, 1)
})

test('the lease runs out while the server is unreachable; a "no" or unpairing unloads', async () => {
  const c = setup(); await c.host.refresh()
  assert.equal(c.allowed(), true)
  c.status = 503; await c.host.refresh()
  assert.equal(c.waits.at(-1), 60000)
  c.time = 15 * 60 * 1000 - 1; assert.equal(c.allowed(), true)
  c.time++; assert.equal(c.allowed(), false)
  assert.equal(c.host.list().length, 1)
  c.status = 200; await c.host.refresh(); assert.equal(c.allowed(), true)
  c.status = 404; await c.host.refresh()
  assert.equal(c.allowed(), false)
  assert.deepEqual(c.log.slice(-2), ['off', 'disposed']); assert.deepEqual(c.host.list(), [])
  c.status = 200; await c.host.refresh(); assert.equal(c.host.list().length, 1)
  c.pairing = {}; await c.host.refresh(); assert.deepEqual(c.host.list(), [])
})

test('a new version replaces the old one', async () => {
  const c = setup(); await c.host.refresh()
  c.pack = build({ version: '2' }); await c.host.refresh()
  assert.deepEqual(c.log, ['on', 'lease', 'off', 'disposed', 'on'])
})

test('a package signed by someone else, changed, or with a wrong key never runs', async () => {
  const other = crypto.generateKeyPairSync('ed25519')
  const c = setup(build({}, other.privateKey)); await c.host.refresh()
  assert.deepEqual(c.log, []); assert.deepEqual(c.host.list(), [])
  const good = build()
  assert.equal(readPackage(good.data, good.key, trusted).title, 'Demo')
  assert.throws(() => readPackage(good.data, good.key), /not signed/)
  assert.throws(() => readPackage(good.data, crypto.randomBytes(32), trusted))
  for (const at of [10, good.data.length - 90, good.data.length - 5]) {
    const bad = Buffer.from(good.data); bad[at] ^= 1
    assert.throws(() => readPackage(bad, good.key, trusted))
  }
})

test('add-on settings are never written without real encryption', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kn-store-'))
  const safe = (available, backend) => ({ isEncryptionAvailable: () => available, getSelectedStorageBackend: () => backend, encryptString: s => Buffer.from(s).map(b => b ^ 1), decryptString: b => Buffer.from(b).map(x => x ^ 1).toString() })
  const make = (safeStorage, platform) => createAddonStore({ safeStorage, dir, id: 'demo', platform })
  assert.equal(make(safe(false), 'win32').save({ a: 1 }), false)
  assert.equal(make(safe(true, 'basic_text'), 'linux').save({ a: 1 }), false)
  assert.deepEqual(fs.readdirSync(dir), [])
  const store = make(safe(true), 'win32')
  assert.equal(store.save({ a: 1 }), true); assert.deepEqual(store.load(), { a: 1 })
  store.clear(); assert.equal(store.load(), null)
})

test('events reach only those who asked, and demand follows', () => {
  const demand = []; const got = []
  const events = createAddonEvents(kinds => demand.push([...kinds]))
  const off = events.subscribe(['osc'], (kind, data) => got.push([kind, data]))
  events.emit('osc', 1); events.emit('heart', 2); off(); events.emit('osc', 3)
  assert.deepEqual(got, [['osc', 1]]); assert.deepEqual(demand, [['osc'], []])
})

test('two add-ons can share a shortcut, and it stays until the last one leaves', () => {
  const real = new Map(); const pressed = []
  const globalShortcut = { register: (k, fn) => { if (k === 'Taken' || real.has(k)) return false; real.set(k, fn); return true }, isRegistered: k => real.has(k), unregister: k => real.delete(k) }
  const { makeHost } = createAddonHostFactory({ globalShortcut, dir: os.tmpdir(), events: createAddonEvents(), setWristStop () {}, normalizeAccelerator: k => k })
  const [a, b] = ['a', 'b'].map(id => makeHost({}, { id, allowed: () => true }))
  assert.equal(a.api.setShortcut('F8', () => { pressed.push('a'); throw new Error('x') }).ok, true)
  assert.equal(b.api.setShortcut('F8', () => pressed.push('b')).ok, true)
  real.get('F8')(); assert.deepEqual(pressed, ['a', 'b'])
  assert.equal(b.api.setShortcut('Taken', () => {}).ok, false) // keeps the old one
  a.dispose(); real.get('F8')(); assert.deepEqual(pressed, ['a', 'b', 'b'])
  assert.equal(b.api.setShortcut('F9', () => {}).ok, true); assert.deepEqual([...real.keys()], ['F9'])
  b.dispose(); assert.equal(real.size, 0)
})

test('an add-on can set avatar parameters only, and only with access', () => {
  const sent = []; let access = true
  const { makeHost } = createAddonHostFactory({ globalShortcut: {}, dir: os.tmpdir(), events: createAddonEvents(), setWristStop () {}, sendParam: (...a) => sent.push(a) })
  const { api } = makeHost({}, { id: 'a', allowed: () => access })
  api.sendOsc('My/Param_1', true); api.sendOsc('x', 'text'); api.sendOsc('a?b', 1); access = false; api.sendOsc('My/Param_1', true)
  assert.deepEqual(sent, [['My/Param_1', true]])
})

test('one Stop button stops every add-on that uses it', () => {
  let button = null; const stopped = []
  const { makeHost } = createAddonHostFactory({ globalShortcut: { unregister () {} }, dir: os.tmpdir(), events: createAddonEvents(), setWristStop: callback => { button = callback } })
  const [a, b, c] = ['a', 'b', 'c'].map(id => makeHost({}, { id, allowed: () => true }))
  a.api.setWristStop(() => { stopped.push('a'); throw new Error('x') })
  b.api.setWristStop(() => stopped.push('b'))
  c.dispose() // never used it: must not take it away
  button(); assert.deepEqual(stopped, ['a', 'b'])
  a.dispose(); button(); assert.deepEqual(stopped, ['a', 'b', 'b'])
  b.dispose(); assert.equal(button, null)
})
