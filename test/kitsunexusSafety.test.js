'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const scan = require('../modules/security/ipGrabberScan')
const { createKitsuNexusSafety, jbcRank, isOfficial, OFFICIAL_URL } = require('../modules/security/kitsunexusSafety')

const USR = 'usr_11111111-2222-4333-8444-555555555555'
const AVTR = 'avtr_aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'
const GRP = 'grp_99999999-8888-4777-8666-555555555555'
const ME = 'usr_00000000-0000-4000-8000-000000000000'

function fakeServer ({ entries = [], domains = [], jbc = {} } = {}) {
  const calls = []
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, auth: init.headers && init.headers.Authorization })
    const path = url.slice(OFFICIAL_URL.length)
    let body
    if (path === '/api/safety/list') body = { ok: true, entries }
    else if (path === '/api/safety/ipgrabbers') body = { ok: true, domains: domains.map(d => ({ domain: d })) }
    else if (path === '/api/justbclub/users') body = { ok: true, users: JSON.parse(init.body).names.map(n => jbc[n] || { displayName: n, found: false }) }
    else return { ok: false, status: 404, json: async () => ({ ok: false }) }
    return { ok: true, status: 200, json: async () => body }
  }
  return { fetchImpl, calls }
}

function setup ({ baseUrl = OFFICIAL_URL, token = 'tok', options = {}, server = fakeServer() } = {}) {
  const alerts = []
  let clock = Date.parse('2026-12-01T12:00:00Z')
  const svc = createKitsuNexusSafety({
    getPairing: () => ({ baseUrl, token }),
    getOptions: () => options,
    getAccountId: () => ME,
    notify: a => alerts.push(a),
    fetchImpl: server.fetchImpl,
    now: () => clock
  })
  return { svc, alerts, server, tick: ms => { clock += ms }, now: () => clock }
}

const world = (players, extra = {}) => ({ inWorld: true, worldId: 'wrld_x', instanceId: '1~region(eu)', playersDetailed: players, ...extra })

test('scanner: video, string-download and obfuscated grabbers; real YouTube is fine', () => {
  const set = scan.domainSet()
  assert.equal(scan.scanText("[Video Playback] Attempting to resolve URL 'https://cdn.grabify.link/v.mp4'", set).verdict, 'ip_grabber')
  assert.equal(scan.scanText("[String Download] Attempting to load String from URL 'https://iplogger.org/abc'", set).verdict, 'ip_grabber')
  assert.equal(scan.scanText('see yip[.]su/x', set).verdict, 'ip_grabber')
  assert.equal(scan.scanText("[Video Playback] Attempting to resolve URL 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'", set).verdict, 'ok')
  assert.equal(scan.scanText("[Video Playback] Attempting to resolve URL 'https://yоutube.com/watch'", set).verdict, 'lookalike') // Cyrillic о
})

test('scanner: raw IPs only count on media lines', () => {
  const set = scan.domainSet()
  assert.equal(scan.scanText("[Video Playback] Attempting to resolve URL 'rtmp://203.0.113.5/live'", set, { mediaContext: true }).verdict, 'raw_ip')
  assert.equal(scan.scanText('Connecting to http://203.0.113.5:5058', set).verdict, 'ok')
  assert.equal(scan.isMediaLine('[Image Download] Attempting to load image from URL'), true)
})

test('log lines alert once per host per instance, with source and requester', () => {
  const s = setup()
  s.svc.updateWorld(world([]))
  const line = '2026.12.01 12:00:00 Log - [USharpVideo] Started video load for URL: https://grabify.link/AB12, requested by Sneaky'
  assert.equal(s.svc.scanLine(line, { at: s.now() }).length, 1)
  assert.equal(s.svc.scanLine(line, { at: s.now() }).length, 0)
  assert.equal(s.alerts[0].severity, 'critical')
  assert.match(s.alerts[0].name, /Video player · Sneaky/)
  s.svc.updateWorld(world([], { instanceId: '2' }))
  assert.equal(s.svc.scanLine(line, { at: s.now() }).length, 1)
})

test('old replayed log lines never alert', () => {
  const s = setup()
  const line = "[Video Playback] Attempting to resolve URL 'https://grabify.link/x'"
  assert.equal(s.svc.scanLine(line, { at: s.now() - 60 * 60 * 1000, replay: true }).length, 0)
  assert.equal(s.svc.scanLine(line, { at: s.now() - 60 * 1000, replay: true }).length, 1)
})

test('safety lists: listed player, instance group and avatar id alert; self and unlisted do not', async () => {
  const entries = [
    { targetType: 'user', targetId: USR, displayName: 'Bad', category: 'child_safety', label: 'Child-safety risk', severity: 'critical', reason: 'Verified report' },
    { targetType: 'avatar', targetId: AVTR, displayName: 'Lagger 9000', category: 'crasher', label: 'Crasher', severity: 'high', reason: 'Crashes Quest' },
    { targetType: 'group', targetId: GRP, displayName: 'Crash Club', category: 'crasher', label: 'Crasher', severity: 'high', reason: 'Organises crashing' },
    { targetType: 'user', targetId: ME, category: 'crasher', label: 'Crasher', severity: 'high', reason: 'x' }
  ]
  const s = setup({ server: fakeServer({ entries }) })
  await s.svc.refresh({ force: true })
  s.svc.updateWorld(world([{ id: USR.toUpperCase().replace('USR_', 'usr_'), displayName: 'Bad Person' }, { id: ME, displayName: 'Me' }, { id: 'usr_x', displayName: 'Fine' }], { instanceId: `1~group(${GRP})`, groupId: GRP }))
  assert.deepEqual(s.alerts.map(a => a.targetId).sort(), [GRP, USR].sort())
  assert.equal(s.alerts.find(a => a.targetId === USR).severity, 'critical')
  assert.equal(s.alerts.find(a => a.targetId === USR).name, 'Bad Person')
  s.svc.scanLine(`[AssetBundleDownloadManager] Unpacking ${AVTR}`, { at: s.now() })
  s.svc.scanLine('[Behaviour] Switching Someone to avatar lagger 9000', { at: s.now() }) // same entry: deduped
  assert.equal(s.alerts.filter(a => a.targetId === AVTR).length, 1)
})

test('avatar name match works when the id is not in the log', async () => {
  const entries = [{ targetType: 'avatar', targetId: AVTR, displayName: 'Lagger 9000', category: 'crasher', label: 'Crasher', severity: 'high', reason: 'Crashes Quest' }]
  const s = setup({ server: fakeServer({ entries }) })
  await s.svc.refresh({ force: true })
  s.svc.scanLine('2026.12.01 12:00:00 Log - [Behaviour] Switching Someone to avatar Lagger 9000', { at: s.now() })
  assert.equal(s.alerts.length, 1)
  assert.match(s.alerts[0].detail, /name match/)
})

test('only the official server gets the token; other servers disable lists and JBC', async () => {
  const server = fakeServer()
  const s = setup({ baseUrl: 'https://my-selfhost.example', server })
  assert.equal(await s.svc.refresh({ force: true }), false)
  assert.deepEqual(await s.svc.jbcLookup(['Someone']), {})
  assert.equal(server.calls.length, 0)
  assert.equal(s.svc.status().pairedElsewhere, true)
  assert.equal(isOfficial('https://KitsuNexus.nekosunevr.co.uk/'), true)
  assert.equal(isOfficial('https://kitsunexus.nekosunevr.co.uk.evil.example'), false)
})

test('server domains extend the built-in list', async () => {
  const s = setup({ server: fakeServer({ domains: ['new-logger.example'] }) })
  const line = "[Video Playback] Attempting to resolve URL 'https://new-logger.example/x'"
  assert.equal(s.svc.scanLine(line, { at: s.now() }).length, 0)
  await s.svc.refresh({ force: true })
  s.svc.reset()
  assert.equal(s.svc.scanLine(line, { at: s.now() }).length, 1)
})

test('JBC rank: tier, then club lists, then group supporter', async () => {
  assert.equal(jbcRank({ found: true, patron: true, tier: 'Elite', lists: ['vips'] }), 'Elite')
  assert.equal(jbcRank({ found: true, patron: false, tier: 'None', lists: ['vips', 'legends'] }), 'Legend')
  assert.equal(jbcRank({ found: true, patron: false, tier: 'None', lists: [], groupRoles: [{ groupId: 'g' }] }), 'Group Supporter')
  assert.equal(jbcRank({ found: false }), null)
  const jbc = { Kit: { displayName: 'Kit', found: true, patron: true, tier: 'VIP', lists: [], groupRoles: [{ groupName: 'Neko Lounge', role: 'Staff' }], ownedGroups: [] } }
  const s = setup({ server: fakeServer({ jbc }) })
  const p = await s.svc.profile(USR, 'Kit')
  assert.equal(p.jbc.rank, 'VIP')
  assert.deepEqual(p.jbc.groups, ['Neko Lounge'])
  await s.svc.profile(USR, 'Kit') // cached
  assert.equal(s.server.calls.filter(c => c.url.endsWith('/api/justbclub/users')).length, 1)
  assert.equal(s.server.calls[0].auth, 'Bearer tok')
})

test('master switch off: nothing alerts and nothing is fetched', async () => {
  const server = fakeServer()
  const s = setup({ options: { enabled: false }, server })
  assert.equal(s.svc.scanLine("[Video Playback] Attempting to resolve URL 'https://grabify.link/x'", { at: s.now() }).length, 0)
  assert.equal(await s.svc.refresh({ force: true }), false)
  assert.equal(server.calls.length, 0)
})

test('amplitude.cache: listed avatar worn by a player alerts once, with their name; partial writes are retried', async () => {
  const fs = require('fs')
  const os = require('os')
  const path = require('path')
  const { createAmplitudeWatcher } = require('../modules/security/amplitudeWatcher')
  const entries = [{ targetType: 'avatar', targetId: AVTR, displayName: 'Lagger 9000', category: 'crasher', label: 'Crasher', severity: 'high', reason: 'Crashes Quest' }]
  const s = setup({ server: fakeServer({ entries }) })
  await s.svc.refresh({ force: true })
  s.svc.updateWorld(world([{ id: USR, displayName: 'Wearer' }]))
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kn-amp-'))
  const file = path.join(dir, 'amplitude.cache')
  const watcher = createAmplitudeWatcher({ filePath: file, onEvents: ev => s.svc.scanAmplitudeEvents(ev) })
  const events = [
    { insert_id: 'a1', event_type: 'Moderation_ShowUserAvatar', user_id: ME, event_properties: { avatarId: AVTR, targetUserId: USR } },
    { insert_id: 'a2', event_type: 'Moderation_ShowUserAvatar', user_id: ME, event_properties: { avatarId: 'avtr_00000000-0000-4000-8000-000000000001', targetUserId: USR } }
  ]
  fs.writeFileSync(file, JSON.stringify(events).slice(0, 40)) // half-written
  watcher.check()
  assert.equal(s.alerts.length, 0)
  fs.writeFileSync(file, JSON.stringify(events))
  watcher.check()
  assert.equal(s.alerts.length, 1)
  assert.match(s.alerts[0].detail, /Wearer is wearing a listed avatar/)
  fs.writeFileSync(file, JSON.stringify([...events, { insert_id: 'a3', event_type: 'Other', event_properties: { foo: 1 } }]))
  watcher.check()
  assert.equal(s.alerts.length, 1, 're-reading the same events does not re-alert')
  fs.rmSync(dir, { recursive: true, force: true })
})
