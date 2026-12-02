'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { createAvatarUploader, extractAvatarIds, PROVIDERS, KITSUNEXUS_BOT_ID } = require('../modules/vrchat/avatars/avatarUploader')

const A1 = 'avtr_11111111-2222-4333-8444-555555555555'
const A2 = 'avtr_aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'
const SHAY = '358558305997684739'
// Made-up snowflake for the "ID I enter" option (kept off any line mentioning Discord so the
// secret scanner's discord-client-id rule doesn't mistake test data for a real credential).
const FAKE_SNOWFLAKE = '123456789012345678'

function fakeNet (respond = () => ({ status: 404, body: '{}' })) {
  const calls = []
  const fetchImpl = async (url, init) => {
    const call = { url, method: init.method, headers: init.headers, body: init.body ? JSON.parse(init.body) : null }
    calls.push(call)
    const r = respond(call)
    if (r instanceof Error) throw r
    return { status: r.status, ok: r.status >= 200 && r.status < 300, text: async () => r.body || '' }
  }
  return { calls, fetchImpl }
}

function setup ({ options = {}, net = fakeNet(), rpc = '', cachePath = '' } = {}) {
  let clock = 1_000_000
  const up = createAvatarUploader({
    getOptions: () => ({ enabled: true, ...options }),
    getRpcUserId: () => rpc,
    userAgent: 'KitsuNexus/test',
    cachePath,
    fetchImpl: net.fetchImpl,
    now: () => clock,
    sleep: async ms => { clock += ms }
  })
  return { up, net, advance: ms => { clock += ms } }
}

const settle = () => new Promise(resolve => setTimeout(resolve, 20))

test('extracts avatar ids from log lines and amplitude JSON, lowercased and unique', () => {
  assert.deepEqual(extractAvatarIds(`x ${A1.toUpperCase().replace('AVTR_', 'avtr_')} y ${A1} {"a":["${A2}"]}`), [A1, A2])
  assert.deepEqual(extractAvatarIds('no ids here'), [])
})

test('off by default: nothing queued or sent', async () => {
  const net = fakeNet()
  const up = createAvatarUploader({ getOptions: () => ({}), fetchImpl: net.fetchImpl })
  assert.equal(up.add(A1), 0)
  await up.flushAll()
  assert.equal(net.calls.length, 0)
  assert.equal(up.status().enabled, false)
})

test('single providers get VRC-LOG request formats with the anonymous KitsuNexus id by default', async () => {
  const s = setup()
  s.up.add(`[Behaviour] Loading ${A1}`)
  await settle()
  const by = host => s.net.calls.find(c => c.url.includes(host))
  assert.deepEqual(by('api-avatar.nekosunevr.co.uk').body, { id: A1, userid: KITSUNEXUS_BOT_ID })
  assert.equal(by('search.bs002.de').method, 'PUT')
  assert.deepEqual(by('worldbalancer.com').body, { id: A1, userid: KITSUNEXUS_BOT_ID })
  assert.match(by('paw-api.amelia.fun').url, new RegExp(`avatarId=${A1}`))
  assert.deepEqual(by('api.avtr.zip').body, { avatarId: A1 })
  assert.equal(by('api.avtr.zip').url.startsWith('https://'), true)
  assert.ok(s.net.calls.every(c => c.headers['User-Agent'] === 'KitsuNexus/test'))
  assert.ok(!JSON.stringify(s.net.calls).includes(SHAY), "never credits VRC-LOG's developer")
})

test('batch providers flush after 2 minutes with attribution', async () => {
  const s = setup({ options: { attribution: 'manual', discordId: FAKE_SNOWFLAKE } })
  s.up.add([A1, A2])
  await settle()
  assert.equal(s.net.calls.filter(c => c.url.includes('avtrdb')).length, 0, 'buffered, not sent yet')
  s.advance(2 * 60 * 1000 + 1)
  await s.up.tick()
  const avtrdb = s.net.calls.find(c => c.url === 'https://api.avtrdb.com/v3/avatar/ingest')
  assert.deepEqual(avtrdb.body, { avatar_ids: [A1, A2], attribution: FAKE_SNOWFLAKE })
  assert.deepEqual(s.net.calls.find(c => c.url.includes('fumikoecho')).body, { avatar_ids: [A1, A2], attribution: FAKE_SNOWFLAKE })
  assert.deepEqual(s.net.calls.find(c => c.url.includes('avtr.icu')).body, [{ id: A1 }, { id: A2 }])
})

test('attribution: rpc uses the signed-in Discord id, falls back to anonymous when RPC is off', () => {
  assert.equal(setup({ options: { attribution: 'rpc' }, rpc: '987654321098765432' }).up.status().attribution.id, '987654321098765432')
  const off = setup({ options: { attribution: 'rpc' } }).up.status().attribution
  assert.equal(off.id, KITSUNEXUS_BOT_ID)
  assert.match(off.note, /not connected/)
  assert.equal(setup({ options: { attribution: 'manual', discordId: 'abc' } }).up.status().attribution.id, KITSUNEXUS_BOT_ID)
})

test('each id is sent once, even across restarts (persistent cache)', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kn-avup-'))
  const cachePath = path.join(dir, 'cache.json')
  const net = fakeNet()
  const s = setup({ net, cachePath, options: { providers: Object.fromEntries(Object.keys(PROVIDERS).map(k => [k, k === 'nsvr'])) } })
  s.up.add(A1); s.up.add(A1)
  await settle()
  assert.equal(net.calls.length, 1)
  await new Promise(resolve => setTimeout(resolve, 5200)) // debounced save
  const again = setup({ net, cachePath, options: { providers: { nsvr: true } } })
  assert.equal(again.up.add(A1), 0)
  fs.rmSync(dir, { recursive: true, force: true })
})

test('provider results are counted; 429 pauses and retries once; disabled providers are skipped', async () => {
  let first = true
  const net = fakeNet(c => {
    if (c.url.includes('nekosunevr')) { if (first) { first = false; return { status: 429 } } return { status: 404 } }
    if (c.url.includes('bs002')) return { status: 200 }
    return { status: 500, body: 'boom' }
  })
  const s = setup({ net, options: { providers: { nsvr: true, vrcdb: true, vrcwb: true, paw: false, avtrzip: false, avtrdb: false, kitsunedb: false, cutedb: false } } })
  s.up.add(A1)
  await settle()
  const st = Object.fromEntries(s.up.status().providers.map(p => [p.key, p]))
  assert.equal(st.nsvr.new, 1)
  assert.equal(net.calls.filter(c => c.url.includes('nekosunevr')).length, 2)
  assert.equal(st.vrcdb.sent, 1); assert.equal(st.vrcdb.new, 0)
  assert.equal(st.vrcwb.errors, 1); assert.match(st.vrcwb.lastError, /500/)
  assert.equal(net.calls.some(c => c.url.includes('amelia')), false)
})

test('avtr.zip falls back to http only when https cannot connect', async () => {
  const net = fakeNet(c => (c.url.startsWith('https://api.avtr.zip') ? new Error('connect ECONNREFUSED') : { status: 200, body: '{"success":true,"isNew":true}' }))
  const s = setup({ net, options: { providers: { avtrzip: true, nsvr: false, vrcdb: false, vrcwb: false, paw: false, avtrdb: false, kitsunedb: false, cutedb: false } } })
  s.up.add(A1)
  await settle()
  assert.deepEqual(net.calls.map(c => c.url), ['https://api.avtr.zip/v1/avatars/push', 'http://api.avtr.zip/v1/avatars/push'])
  assert.equal(s.up.status().providers.find(p => p.key === 'avtrzip').new, 1)
})
