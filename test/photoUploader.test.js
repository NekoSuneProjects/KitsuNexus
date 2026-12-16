'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { createPhotoUploader, parseStandaloneSettings, buildPayload, baseNameOf, takenAtFromName, rulesHash, nekumiEndpoint, NEKUMI_UPLOAD_URL } = require('../modules/integrations/media/photoUploader')

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex') // enough bytes to be "a file"
const META = { world: { id: 'wrld_11111111-2222-4333-8444-555555555555', name: 'The Great Pug', instanceId: '123~region(eu)' }, players: [{ id: 'usr_1', displayName: 'Kit [Fox]' }, { id: '', displayName: 'Guest' }] }

function fakeNet (respond) {
  const calls = []
  const fetchImpl = async (url, init = {}) => {
    const call = { url, method: init.method || 'GET', auth: init.headers && init.headers.Authorization, body: init.body }
    if (init.body instanceof FormData) {
      call.fields = {}
      for (const [k, v] of init.body.entries()) call.fields[k] = typeof v === 'string' ? v : { name: v.name, type: v.type, size: v.size }
    }
    calls.push(call)
    const r = respond ? respond(call, calls) : { status: 200, body: '{}' }
    return { status: r.status, ok: r.status >= 200 && r.status < 300, text: async () => r.body || '', json: async () => JSON.parse(r.body || '{}') }
  }
  return { calls, fetchImpl }
}

function setup ({ respond, config = {}, meta = META } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kn-photos-'))
  let stored = { enabled: true, ...config }
  const events = []
  let clock = Date.parse('2026-12-01T20:00:00Z')
  const net = fakeNet(respond)
  const up = createPhotoUploader({
    getConfig: () => JSON.parse(JSON.stringify(stored)),
    saveConfig: c => { stored = JSON.parse(JSON.stringify(c)) },
    getPhotosDir: () => dir,
    readMetadata: async () => meta,
    historyPath: path.join(dir, 'history.json'),
    onEvent: e => events.push(e),
    fetchImpl: net.fetchImpl,
    watchImpl: () => ({ close () {}, on () {} }),
    now: () => clock,
    sleep: async ms => { clock += ms }
  })
  return { up, dir, net, events, stored: () => stored, advance: ms => { clock += ms } }
}

const photo = 'VRChat_2026-12-01_19-59-58.123_1920x1080'
// Made-up, deliberately low-entropy test key (a random-looking one trips the secret scanner).
const FAKE_SERVER_KEY = 'nkvrc_' + 'test'.repeat(4)

test('payload matches what Nekumi / the original bot expect', () => {
  const p = buildPayload(META, { includePlayers: true, takenAt: Date.now(), now: Date.now() })
  assert.equal(p.world, '[The Great Pug](<https://vrchat.com/home/world/wrld_11111111-2222-4333-8444-555555555555>)')
  assert.deepEqual(p.players, ['[Kit (Fox)](<https://vrchat.com/home/user/usr_1>)', 'Guest'])
  assert.equal(p.instanceId, '123~region(eu)')
  assert.equal(p.message, '')
  assert.match(buildPayload(META, { takenAt: Date.now() - 3600e3, now: Date.now() }).message, /^📸 Taken /)
  assert.deepEqual(buildPayload(META, { includePlayers: false }).players, [])
  assert.equal(buildPayload({}, {}).world, 'Unknown World')
})

test('file-name helpers follow VRCX renames', () => {
  assert.equal(baseNameOf(`C:/x/${photo}_wrld_abc.png`), photo)
  assert.equal(baseNameOf(`${photo}.png`), photo)
  assert.equal(new Date(takenAtFromName(`${photo}.png`)).getMinutes(), 59)
  assert.equal(nekumiEndpoint(NEKUMI_UPLOAD_URL, 'info'), 'https://nekumi.nekosunevr.co.uk/integration/vrchat/v1/info')
  assert.equal(nekumiEndpoint(NEKUMI_UPLOAD_URL, 'health'), 'https://nekumi.nekosunevr.co.uk/integration/vrchat/health')
  assert.equal(nekumiEndpoint('https://discord.com/api/webhooks/1/x', 'info'), null)
})

test('keys are encrypted at rest and never appear in state()', () => {
  const s = setup()
  s.up.addDestination({ kind: 'server', key: 'nkvrc_secretsecretsecret1234' })
  s.up.addDestination({ kind: 'webhook', key: 'https://discord.com/api/webhooks/123/abcDEF-token' })
  const state = JSON.stringify(s.up.state())
  assert.ok(!state.includes('secretsecret') && !state.includes('abcDEF-token'))
  assert.match(state, /nkvrc_secr…1234/)
  assert.ok(s.stored().destinations.every(d => !('key' in d) && d.keyProtected))
  assert.throws(() => s.up.addDestination({ kind: 'webhook', key: 'https://evil.example/hook' }), /webhook/)
})

test('a new photo renamed by VRCX is uploaded once, as the final file, with Nekumi fields', async () => {
  const s = setup({ respond: c => (c.url.endsWith('/info') ? { status: 404 } : { status: 200, body: '{"ok":true}' }) })
  fs.writeFileSync(path.join(s.dir, 'VRChat_2026-11-30_10-00-00.000_1920x1080.png'), PNG) // already there before start
  s.up.addDestination({ kind: 'server', key: FAKE_SERVER_KEY })
  assert.equal(s.up.start(), true)
  fs.writeFileSync(path.join(s.dir, `${photo}.png`), PNG)
  s.up._onFileEvent(s.dir, `${photo}.png`)
  fs.renameSync(path.join(s.dir, `${photo}.png`), path.join(s.dir, `${photo}_wrld_11111111-2222-4333-8444-555555555555.png`))
  s.up._onFileEvent(s.dir, `${photo}_wrld_11111111-2222-4333-8444-555555555555.png`)
  s.up._onFileEvent(s.dir, 'VRChat_2026-11-30_10-00-00.000_1920x1080.png') // spurious event for an old photo
  s.advance(3000)
  await s.up._pump()
  const uploads = s.net.calls.filter(c => c.url === NEKUMI_UPLOAD_URL)
  assert.equal(uploads.length, 1)
  assert.equal(uploads[0].auth, `Bearer ${FAKE_SERVER_KEY}`)
  assert.equal(uploads[0].fields.isEmbed, 'false')
  assert.equal(JSON.parse(uploads[0].fields.vrcjson).worldId, META.world.id)
  assert.match(uploads[0].fields.file.name, /_wrld_/)
  assert.equal(uploads[0].fields.file.type, 'application/octet-stream')
  // seen again (another event / restart): never posted twice
  s.up._onFileEvent(s.dir, `${photo}_wrld_11111111-2222-4333-8444-555555555555.png`)
  s.advance(3000); await s.up._pump()
  assert.equal(s.net.calls.filter(c => c.url === NEKUMI_UPLOAD_URL).length, 1)
  assert.equal(s.up.state().history[0].success, true)
  s.up.stop()
})

test('server rules pause a destination until accepted; info fills in server › #channel', async () => {
  const s = setup({ respond: c => (c.url.endsWith('/info')
    ? { status: 200, body: JSON.stringify({ guild: { name: 'Neko Lounge' }, channel: { name: 'vrchat-photos' }, visibility: 'public', rules: ['No NSFW', 'Credit people'] }) }
    : { status: 200, body: '{}' }) })
  const d = s.up.addDestination({ kind: 'community', key: 'nkvrm_' + 'memb'.repeat(4) })
  await s.up.refreshInfo(d.id)
  let pub = s.up.state().destinations[0]
  assert.equal(pub.where, 'Neko Lounge › #vrchat-photos')
  assert.equal(pub.needsRules, true)
  assert.equal(pub.ready, false)
  fs.writeFileSync(path.join(s.dir, `${photo}.png`), PNG)
  await assert.rejects(s.up.uploadFile(path.join(s.dir, `${photo}.png`)), /rules/)
  s.up.acceptRules(d.id)
  pub = s.up.state().destinations[0]
  assert.equal(pub.ready, true)
  assert.equal(s.stored().destinations[0].acceptedRulesHash, rulesHash(['No NSFW', 'Credit people']))
  const entry = await s.up.uploadFile(path.join(s.dir, `${photo}.png`))
  assert.equal(entry.success, true)
})

test('409 duplicate counts as done; 4xx is not retried; 5xx retries 3 times', async () => {
  const s = setup({ respond: c => {
    if (c.url.endsWith('/info')) return { status: 404 }
    if (c.auth === 'Bearer nkvrc_dup0000000000000') return { status: 409, body: '{"ok":false,"duplicate":true}' }
    if (c.auth === 'Bearer nkvrc_bad0000000000000') return { status: 403, body: '{"ok":false,"error":"Key revoked"}' }
    return { status: 502, body: 'bad gateway' }
  } })
  s.up.addDestination({ kind: 'server', name: 'Dup', key: 'nkvrc_dup0000000000000' })
  s.up.addDestination({ kind: 'server', name: 'Bad', key: 'nkvrc_bad0000000000000' })
  s.up.addDestination({ kind: 'server', name: 'Down', key: 'nkvrc_down000000000000' })
  fs.writeFileSync(path.join(s.dir, `${photo}.png`), PNG)
  const entry = await s.up.uploadFile(path.join(s.dir, `${photo}.png`))
  const by = Object.fromEntries(entry.results.map(r => [r.name, r]))
  assert.equal(by.Dup.success, true); assert.equal(by.Dup.duplicate, true)
  assert.equal(by.Bad.success, false); assert.match(by.Bad.error, /403 – Key revoked/)
  assert.equal(by.Down.success, false)
  const count = key => s.net.calls.filter(c => c.url === NEKUMI_UPLOAD_URL && c.auth === `Bearer ${key}`).length
  assert.equal(count('nkvrc_bad0000000000000'), 1)
  assert.equal(count('nkvrc_down000000000000'), 3)
  // a retry later only goes to the ones that failed
  const again = await s.up.uploadFile(path.join(s.dir, `${photo}.png`))
  assert.equal(count('nkvrc_dup0000000000000'), 1)
  assert.equal(again.results.find(r => r.name === 'Dup').success, true)
})

test('webhook destinations get the Discord embed with the photo attached', async () => {
  const s = setup({ respond: () => ({ status: 200, body: '{}' }) })
  s.up.addDestination({ kind: 'webhook', key: 'https://discord.com/api/webhooks/123/tok-en' })
  fs.writeFileSync(path.join(s.dir, `${photo}.png`), PNG)
  await s.up.uploadFile(path.join(s.dir, `${photo}.png`))
  const call = s.net.calls.find(c => c.url.startsWith('https://discord.com/api/webhooks/'))
  const embed = JSON.parse(call.fields.payload_json).embeds[0]
  assert.match(embed.description, /The Great Pug/)
  assert.equal(embed.image.url, `attachment://${photo}.png`)
  assert.equal(call.fields['files[0]'].name, `${photo}.png`)
  assert.equal(call.auth, undefined, 'webhooks get no Authorization header')
})

test('off: nothing is watched or uploaded', () => {
  const s = setup({ config: { enabled: false } })
  assert.equal(s.up.start(), false)
  assert.equal(s.up.state().watching, false)
})

test('checkPosted marks photos from Nekumi /check and local history without posting anything', async () => {
  const crypto = require('node:crypto')
  const posted = Buffer.concat([PNG, Buffer.from('one')])
  const hash = crypto.createHash('sha256').update(posted).digest('hex')
  const s = setup({ respond: c => c.url.endsWith('/check') ? { status: 200, body: JSON.stringify({ ok: true, posted: [hash] }) } : { status: 200, body: '{}' } })
  s.up.addDestination({ kind: 'server', name: 'Mine', key: FAKE_SERVER_KEY })
  s.up.addDestination({ kind: 'webhook', name: 'Hook', key: 'https://discord.com/api/webhooks/123/abc' })
  const a = path.join(s.dir, photo + '.png'); const b = path.join(s.dir, 'VRChat_2026-12-01_20-00-00.000_1920x1080.png')
  fs.writeFileSync(a, posted); fs.writeFileSync(b, PNG)
  const r = await s.up.checkPosted([a, b, path.join(s.dir, 'gone.png')])
  assert.deepEqual(r, { posted: { [a]: ['Mine'] }, checked: 1, errors: [] })
  const checks = s.net.calls.filter(c => c.url.endsWith('/check'))
  assert.equal(checks.length, 1) // never the webhook
  assert.equal(checks[0].auth, 'Bearer ' + FAKE_SERVER_KEY)
  assert.deepEqual(Object.keys(JSON.parse(checks[0].body)), ['hashes'])
  assert.ok(!s.net.calls.some(c => c.url === NEKUMI_UPLOAD_URL))
})

test('checkPosted reports a server error and keeps local results', async () => {
  let fail = false
  const s = setup({ respond: c => c.url.endsWith('/check') && fail ? { status: 429, body: '{"error":"Too many requests"}' } : { status: 200, body: '{}' } })
  s.up.addDestination({ kind: 'server', name: 'Mine', key: FAKE_SERVER_KEY })
  const a = path.join(s.dir, photo + '.png'); fs.writeFileSync(a, PNG)
  await s.up.uploadFile(a); fail = true
  const r = await s.up.checkPosted([a])
  assert.deepEqual(r.posted, { [a]: ['Mine'] })
  assert.match(r.errors[0], /Mine: 429 – Too many requests/)
})

test('standalone uploader import takes the URL and ids but never its key', async () => {
  const file = JSON.stringify({ SchemaVersion: 1, WebhookUrl: 'https://bot.example/v1/{serverId}/{channelId}/upload', ServerId: '123456789', ChannelId: '987654321', AuthKeyProtected: 'ENCRYPTED', AuthKey: 'plain-backup-key' })
  const s = setup()
  const r = s.up.importDestination('\uFEFF' + file)
  assert.equal(r.added, true)
  assert.equal(r.destination.hasKey, false); assert.equal(r.destination.ready, false)
  assert.equal(r.destination.serverId, '123456789')
  assert.ok(!/ENCRYPTED|plain-backup-key/.test(JSON.stringify(s.stored())))
  assert.equal(s.up.importDestination(file).added, false) // pressing it twice adds nothing
  assert.equal(s.up.updateDestination(r.destination.id, { key: 'newkey' }).ready, true)
})

test('standalone import maps Nekumi and refuses files it cannot use', () => {
  assert.equal(parseStandaloneSettings(JSON.stringify({ WebhookUrl: NEKUMI_UPLOAD_URL })).kind, 'server')
  for (const bad of ['nope', '[]', '{}', '{"WebhookUrl":""}', '{"WebhookUrl":"file:///c:/x"}', '{"WebhookUrl":"https://u:p@host/x"}', '{"WebhookUrl":"https://discord.com/api/webhooks/1/secret"}']) {
    assert.throws(() => parseStandaloneSettings(bad), err => !/secret/.test(err.message))
  }
})
