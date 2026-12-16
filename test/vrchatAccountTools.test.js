'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { createGroupModeration } = require('../modules/vrchat/groups/groupModeration')
const { question, summary } = require('../modules/vrchat/groups/groupModerationUi')
const { createAccounts } = require('../modules/vrchat/api/accounts')
const { createFriendFeed } = require('../modules/vrchat/friends/friendFeed')
const { createBackup, readBackup, planRestore } = require('../modules/backup/settingsBackup')

const GROUP = 'grp_11111111-aaaa'
const usr = n => `usr_0000000${n}-aaaa`

function fakeGroup (permissions, respond = () => ({ ok: true, data: [] })) {
  const sent = []
  const core = {
    getCurrentUserId: () => usr(1),
    invalidate () {},
    request: async (method, url, query, body) => {
      if (method === 'GET' && url === `/groups/${GROUP}`) return { ok: true, data: { ownerId: usr(2), myMember: { userId: usr(1), permissions: typeof permissions === 'function' ? permissions() : permissions } } }
      sent.push({ method, url, query, body })
      return respond({ method, url, query, body }, sent.length)
    }
  }
  const waits = []
  const mod = createGroupModeration({ core, sleep: async ms => { waits.push(ms) } })
  return { mod, sent, waits }
}

test('group moderation: refuses without the permission, and checks it fresh each time', async () => {
  let permissions = ['group-members-remove']
  const { mod, sent } = fakeGroup(() => permissions)
  const denied = await mod.act({ groupId: GROUP, action: 'ban', userIds: [usr(5)] })
  assert.equal(denied.ok, false)
  assert.match(denied.error, /Manage group bans/)
  assert.equal((await mod.act({ groupId: GROUP, action: 'kick', userIds: [usr(5)] })).done.length, 1)
  permissions = []
  assert.equal((await mod.act({ groupId: GROUP, action: 'kick', userIds: [usr(6)] })).ok, false)
  assert.equal(sent.length, 1)
})

test('group moderation: sends the documented requests', async () => {
  const { mod, sent } = fakeGroup(['*'])
  const role = 'grol_22222222-bbbb'
  for (const action of ['ban', 'unban', 'kick', 'accept', 'reject', 'block', 'addRole', 'removeRole']) {
    assert.equal((await mod.act({ groupId: GROUP, action, userIds: [usr(5)], roleId: role })).done.length, 1, action)
  }
  const g = `/groups/${GROUP}`
  assert.deepEqual(sent.map(s => [s.method, s.url.replace(g, ''), s.body]), [
    ['POST', '/bans', { userId: usr(5) }],
    ['DELETE', `/bans/${usr(5)}`, undefined],
    ['DELETE', `/members/${usr(5)}`, undefined],
    ['PUT', `/requests/${usr(5)}`, { action: 'accept' }],
    ['PUT', `/requests/${usr(5)}`, { action: 'reject' }],
    ['PUT', `/requests/${usr(5)}`, { action: 'reject', block: true }],
    ['PUT', `/members/${usr(5)}/roles/${role}`, undefined],
    ['DELETE', `/members/${usr(5)}/roles/${role}`, undefined]
  ])
})

test('group moderation: lists and closes only instances of this group', async () => {
  const own = `wrld_33333333-cccc:123~group(${GROUP})~groupAccessType(members)~region(eu)`
  const other = 'wrld_33333333-cccc:9~group(grp_99999999-zzzz)~region(eu)'
  const { mod, sent } = fakeGroup(['group-instance-manage'], () => ({ ok: true, data: [{ location: own, memberCount: 7, world: { name: 'Pub' } }, { location: other }] }))
  const list = await mod.list(GROUP, 'instances')
  assert.deepEqual(list.items.map(i => [i.id, i.name, i.players]), [[own, 'Pub #123', 7]])
  assert.equal((await mod.act({ groupId: GROUP, action: 'closeInstance', userIds: [other] })).ok, false)
  assert.equal((await mod.act({ groupId: GROUP, action: 'closeInstance', userIds: [own] })).done.length, 1)
  assert.deepEqual([sent[1].method, sent[1].url], ['DELETE', '/instances/' + encodeURIComponent(own)])
  const { mod: none } = fakeGroup(['group-bans-manage'])
  assert.match((await none.act({ groupId: GROUP, action: 'closeInstance', userIds: [own] })).error, /Manage group instances/)
})

test('group moderation: batches are capped, spaced, protect you and the owner, and stop on a rate limit', async () => {
  const many = Array.from({ length: 26 }, (_, i) => `usr_${String(i).padStart(8, '0')}`)
  const a = fakeGroup(['*'])
  assert.match((await a.mod.act({ groupId: GROUP, action: 'ban', userIds: many })).error, /At most 25/)
  assert.match((await a.mod.act({ groupId: GROUP, action: 'ban', userIds: ['../../auth'] })).error, /not a user ID/)
  assert.equal(a.sent.length, 0)

  const b = fakeGroup(['*'], (_r, n) => n === 2 ? { ok: false, status: 429, rateLimited: true, error: 'slow' } : { ok: true })
  const r = await b.mod.act({ groupId: GROUP, action: 'ban', userIds: [usr(1), usr(2), usr(5), usr(6), usr(7)] })
  assert.deepEqual(r.done, [usr(5)])
  assert.deepEqual(r.failed.map(f => f.id), [usr(1), usr(2), usr(6)])
  assert.equal(r.skipped, 1)
  assert.ok(b.waits.every(ms => ms >= 1000))
})

test('group moderation: Stop ends a running batch, and only one runs at a time', async () => {
  let mod
  const f = fakeGroup(['*'], () => { mod.stop(); return { ok: true } })
  mod = f.mod
  const running = mod.act({ groupId: GROUP, action: 'kick', userIds: [usr(5), usr(6)] })
  assert.match((await mod.act({ groupId: GROUP, action: 'kick', userIds: [usr(7)] })).error, /still running/)
  const r = await running
  assert.equal(r.done.length, 1)
  assert.equal(r.note, 'Stopped')
})

test('group moderation: questions and results name the people', () => {
  const people = [{ id: 'a', name: 'Ann' }, { id: 'b', name: 'Bo' }]
  assert.equal(question('ban', [people[0]], 'Foxes', ''), 'Ban Ann from Foxes?')
  assert.equal(question('addRole', people, 'Foxes', 'Mod'), 'Give the role "Mod" to these 2 people in Foxes? Ann, Bo')
  assert.equal(summary({ done: ['a'], failed: [{ id: 'b', error: 'nope' }], skipped: 0, note: '' }, people), '1 done · 1 failed (Bo: nope)')
})

function accountWorld (fetchUser) {
  const store = new Map()
  const settings = { get: (k, d) => (store.has(k) ? structuredClone(store.get(k)) : d), set: (k, v) => store.set(k, structuredClone(v)) }
  let session = 'cookie-A'; let id = 'usr_A'; let logged = true
  const core = {
    getCurrentUserId: () => id,
    isLoggedIn: () => logged,
    setLoggedIn: v => { logged = v },
    exportSession: () => ({ cookies: session }),
    importSession: (s, user) => { session = s.cookies; id = user }
  }
  const accounts = createAccounts({
    settings,
    core,
    encryptionAvailable: () => true,
    protect: s => 'enc:' + Buffer.from(s).toString('base64'),
    unprotect: s => Buffer.from(s.slice(4), 'base64').toString(),
    api: { fetchUser: () => fetchUser(session) }
  })
  return { accounts, store, now: () => ({ session, id, logged }), become: (s, user) => { session = s; id = user } }
}
const userOf = s => ({ ok: true, user: { id: 'usr_' + s.slice(-1), displayName: 'User ' + s.slice(-1) } })

test('accounts: save, switch and remove; windows never see the session', async () => {
  const w = accountWorld(async s => userOf(s))
  await w.accounts.saveCurrent()
  w.become('cookie-B', 'usr_B')
  const listed = await w.accounts.saveCurrent()
  assert.deepEqual(listed.accounts.map(a => a.name), ['User A', 'User B'])
  assert.ok(!JSON.stringify(listed).includes('session'))
  assert.ok(!JSON.stringify([...w.store]).includes('cookie-'))
  assert.equal((await w.accounts.switchTo('usr_A')).user.id, 'usr_A')
  assert.equal(w.now().session, 'cookie-A')
  assert.equal(w.accounts.forget('usr_B').accounts.length, 1)
})

test('accounts: a failed switch puts the old login back; only a real refusal marks it expired', async () => {
  let reply
  const w = accountWorld(async s => s === 'cookie-A' && reply ? reply : userOf(s))
  await w.accounts.saveCurrent()
  w.become('cookie-B', 'usr_B')
  reply = { ok: false, error: 'offline' }
  assert.match((await w.accounts.switchTo('usr_A')).error, /offline/)
  assert.deepEqual(w.now(), { session: 'cookie-B', id: 'usr_B', logged: true })
  assert.equal(w.accounts.list().accounts[0].expired, false)
  reply = { ok: false, status: 401 }
  assert.match((await w.accounts.switchTo('usr_A')).error, /expired/)
  assert.equal(w.now().session, 'cookie-B')
  assert.equal(w.accounts.list().accounts[0].expired, true)
})

test('friend log: another account starts fresh instead of reporting everyone as removed', () => {
  const log = []
  const feed = createFriendFeed({ loadSnapshot: () => ({ usr_old: { displayName: 'Old' } }), saveSnapshot () {}, onFriendLog: e => log.push(e.type) })
  feed.reset()
  feed.reconcile([{ id: 'usr_new', displayName: 'New' }])
  assert.deepEqual(log, [])
  feed.reconcile([])
  assert.deepEqual(log, ['friend_remove'])
})

const SETTINGS = {
  uiTheme: 'dark',
  ai: { key: 'abcdefghijklmnop', model: 'gpt' },
  translator: { provider: 'amazon', apiKey: 'AKIAxxxxxxxxxxxx', apiSecret: 'short' },
  tts: { engine: 'openai', values: { ttsOpenaiKey: 'qwertyuiopasdfgh', ttsOpenaiVoice: 'alloy' } },
  assistant: { wakeWord: 'nova', sosWebhook: 'https://discord.com/api/webhooks/1/abc' },
  hudHotkeys: { open: 'Ctrl+Alt+H' },
  photoUpload: { destinations: [{ id: 'd1', name: 'One', key: 'v1:AAAA' }] },
  cloudSync: { token: 'T', deviceId: 'D' },
  vrchatSdkKeyv: { a: 'cookie' },
  vrchatAccounts: [{ id: 'usr_A', session: 'v1:zz' }],
  oauth: { twitch: { accessToken: 'x' } }
}

test('backup: leaves out keys, passwords, webhooks and every login', () => {
  const { file, removed } = createBackup(SETTINGS, [{ a: 1 }])
  const text = JSON.stringify(file)
  for (const secret of ['abcdefghijklmnop', 'AKIA', 'short', 'qwerty', 'webhooks', 'v1:', 'cookie', 'cloudSync', 'oauth']) assert.ok(!text.includes(secret), secret)
  for (const kept of ['dark', 'gpt', 'alloy', 'nova', 'Ctrl+Alt+H', 'One']) assert.ok(text.includes(kept), kept)
  assert.equal(removed.length, 6)
  const full = JSON.stringify(createBackup(SETTINGS, [], { includeSecrets: true }).file)
  assert.ok(full.includes('AKIA'))
  for (const login of ['vrchatSdkKeyv', 'vrchatAccounts', 'oauth', 'cloudSync']) assert.ok(!full.includes(login), login)
})

test('backup: restoring keeps this PC\'s keys, changes the rest, and skips logins in old files', () => {
  const { file } = createBackup(SETTINGS, [])
  file.settings.uiTheme = 'light'
  file.settings.ai.model = 'other'
  file.settings.photoUpload.destinations[0].name = 'Renamed'
  file.settings.vrchatSdkKeyv = { a: 'someone else' }
  const { settings } = readBackup(JSON.stringify(file))
  const plan = planRestore(SETTINGS, settings)
  assert.deepEqual(plan.changed.sort(), ['ai', 'photoUpload', 'uiTheme'])
  assert.deepEqual(plan.next.ai, { key: 'abcdefghijklmnop', model: 'other' })
  assert.deepEqual(plan.next.photoUpload.destinations[0], { id: 'd1', name: 'Renamed', key: 'v1:AAAA' })
})

test('backup: rejects files it can\'t use; accepts ones from before version 2', () => {
  assert.throws(() => readBackup('nope'), /not valid JSON/)
  assert.throws(() => readBackup('{"a":1}'), /not a KitsuNexus backup/)
  assert.throws(() => readBackup('{"format":"kitsunexus-backup","version":99,"settings":{}}'), /newer KitsuNexus/)
  assert.deepEqual(readBackup('{"settings":{"uiTheme":"x","__proto__":{"bad":1}},"history":[]}').settings, { uiTheme: 'x' })
})
