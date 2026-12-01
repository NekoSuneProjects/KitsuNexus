'use strict'
// My Content lists page through the account's avatars (50 per page) and worlds
// (100 per page) instead of showing only the first page.
const test = require('node:test')
const assert = require('node:assert/strict')

function withCore (request, fn) {
  const corePath = require.resolve('../modules/vrchat/api/vrchatClient'); const apiPath = require.resolve('../modules/vrchat/api/vrchatApi')
  const oldCore = require.cache[corePath]; const oldApi = require.cache[apiPath]
  require.cache[corePath] = { id: corePath, filename: corePath, loaded: true, exports: { request } }
  delete require.cache[apiPath]
  return Promise.resolve(fn(require(apiPath))).finally(() => {
    if (oldCore) require.cache[corePath] = oldCore; else delete require.cache[corePath]
    if (oldApi) require.cache[apiPath] = oldApi; else delete require.cache[apiPath]
  })
}

test('own avatars beyond the first 50 are loaded', async () => {
  const rows = Array.from({ length: 123 }, (_, i) => ({ id: `avtr_${i}`, name: `A${i}`, releaseStatus: 'private' }))
  const offsets = []
  await withCore(async (_m, url, q) => { assert.equal(url, '/avatars'); offsets.push(q.offset); return { ok: true, data: rows.slice(q.offset, q.offset + q.n) } }, async api => {
    const r = await api.getMyAvatars()
    assert.equal(r.ok, true); assert.equal(r.avatars.length, 123); assert.equal(r.partial, false)
    assert.deepEqual(offsets, [0, 50, 100])
  })
})

test('own worlds stop when VRChat repeats a page, and keep earlier pages if a later one fails', async () => {
  const page = Array.from({ length: 100 }, (_, i) => ({ id: `wrld_${i}`, name: `W${i}` }))
  let calls = 0
  await withCore(async () => { calls++; return { ok: true, data: page } }, async api => {
    const r = await api.getMyWorlds()
    assert.equal(r.worlds.length, 100); assert.equal(calls, 2, 'stopped after the repeated page')
  })
  await withCore(async (_m, _u, q) => q.offset === 0 ? { ok: true, data: page } : { ok: false, error: 'boom' }, async api => {
    const r = await api.getMyWorlds()
    assert.equal(r.ok, true); assert.equal(r.partial, true); assert.equal(r.worlds.length, 100)
  })
  await withCore(async () => ({ ok: false, error: 'not logged in' }), async api => {
    assert.deepEqual(await api.getMyWorlds(), { ok: false, error: 'not logged in' })
  })
})

test('favorited non-friends are looked up by ID, capped, and invalid IDs are skipped', async () => {
  const corePath = require.resolve('../modules/vrchat/api/vrchatClient'); const apiPath = require.resolve('../modules/vrchat/api/vrchatApi')
  const oldCore = require.cache[corePath]; const oldApi = require.cache[apiPath]
  const looked = []
  require.cache[corePath] = { id: corePath, filename: corePath, loaded: true, exports: {
    memo: (_k, _ttl, fn) => fn(),
    isRateLimited: () => false,
    call: async (_m, args) => { const id = args.path.userId; looked.push(id); return id === 'usr_gone' ? { ok: false, error: 'not found' } : { ok: true, data: { id, displayName: `Name ${id}`, userIcon: 'https://example/icon.png' } } }
  } }
  delete require.cache[apiPath]
  try {
    const api = require(apiPath)
    const ids = ['usr_a', 'usr_a', 'usr_gone', 'not-a-user', ...Array.from({ length: 60 }, (_, i) => `usr_${i}`)]
    const r = await api.getUsersBasic(ids)
    assert.equal(r.ok, true)
    assert.deepEqual(r.users.usr_a, { displayName: 'Name usr_a', image: 'https://example/icon.png' })
    assert.equal(r.users.usr_gone, undefined)
    assert.equal(looked.length, 40, 'capped at 40 lookups'); assert.ok(!looked.includes('not-a-user'))
  } finally {
    if (oldCore) require.cache[corePath] = oldCore; else delete require.cache[corePath]
    if (oldApi) require.cache[apiPath] = oldApi; else delete require.cache[apiPath]
  }
})
