'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
test('favorite grouping includes friends beyond the first API page', async () => {
  const corePath = require.resolve('../modules/vrchat/api/vrchatClient'), apiPath = require.resolve('../modules/vrchat/api/vrchatApi')
  const oldCore = require.cache[corePath], oldApi = require.cache[apiPath]
  const calls = []
  const rows = Array.from({ length: 215 }, (_, i) => ({ favoriteId: `usr_friend_${i}`, tags: [`group_${Math.floor(i / 100)}`] }))
  require.cache[corePath] = { id: corePath, filename: corePath, loaded: true, exports: { request: async (_method, _url, query) => { calls.push(query.offset); return { ok: true, data: rows.slice(query.offset, query.offset + query.n) } } } }
  delete require.cache[apiPath]
  try {
    const result = await require(apiPath).getFavoriteFriendIds()
    assert.equal(result.ok, true); assert.equal(result.ids.length, 215)
    assert.equal(result.groups.usr_friend_214, 'group_2')
    assert.deepEqual(calls, [0, 100, 200])
  } finally {
    if (oldCore) require.cache[corePath] = oldCore; else delete require.cache[corePath]
    if (oldApi) require.cache[apiPath] = oldApi; else delete require.cache[apiPath]
  }
})
