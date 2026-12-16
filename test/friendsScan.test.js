'use strict'
// The full friends scan: every page, plus the friends VRChat's two lists left out.
const { test } = require('node:test')
const assert = require('node:assert/strict')

test('no friend goes missing across pages and repeated scans', async () => {
  const id = n => `usr_${String(n).padStart(8, '0')}`
  const everyone = Array.from({ length: 480 }, (_, i) => id(i))
  const online = everyone.slice(0, 250); const offline = everyone.slice(249, 380) // one is in both lists
  // 380..479 are in neither list: 100 stragglers, more than one scan looks up.
  const clientPath = require.resolve('../modules/vrchat/api/vrchatClient')
  const apiPath = require.resolve('../modules/vrchat/api/vrchatApi')
  const settingsPath = require.resolve('../settings')
  const saved = [clientPath, apiPath, settingsPath].map(p => [p, require.cache[p]])
  let lookups = 0; const pages = []
  const fake = new Proxy({
    APP: {}, isRateLimited: () => false, getCurrentUserId: () => id(9999), memo: (_k, _ttl, fn) => fn(),
    request: async (_m, url, q) => {
      if (url === '/auth/user/friends') { pages.push([q.offline, q.offset]); return { ok: true, data: (q.offline ? offline : online).slice(q.offset, q.offset + q.n).map(i => ({ id: i, displayName: i, location: q.offline ? 'offline' : 'private' })) } }
      if (url === '/auth/user') return { ok: true, data: { id: id(9999), displayName: 'me', friends: everyone } }
      return { ok: false, error: 'unexpected ' + url }
    },
    call: async (name, args) => {
      if (name === 'getUser') { lookups++; return { ok: true, data: { id: args.path.userId, displayName: args.path.userId, state: 'offline', location: 'offline' } } }
      return { ok: true, data: { id: id(9999), displayName: 'me', friends: everyone } }
    }
  }, { get: (t, k) => k in t ? t[k] : () => undefined })
  try {
    require.cache[settingsPath] = { id: settingsPath, filename: settingsPath, loaded: true, exports: { get: (_k, d) => d, set () {}, delete () {} } }
    require.cache[clientPath] = { id: clientPath, filename: clientPath, loaded: true, exports: fake }
    delete require.cache[apiPath]
    const api = require(apiPath)
    const first = await api.getAllFriends()
    assert.deepEqual([first.expected, first.friends.length, first.recovered, first.stillMissing], [480, 440, 60, 40])
    assert.deepEqual(pages.filter(p => !p[0]).map(p => p[1]), [0, 100, 200], 'every page')
    const second = await api.getAllFriends()
    assert.deepEqual([second.friends.length, second.stillMissing], [480, 0], 'the rest on the next scan')
    assert.equal(new Set(second.friends.map(f => f.id)).size, 480, 'nobody twice')
    assert.equal(lookups, 100, 'nobody is looked up again')
  } finally { for (const [p, m] of saved) if (m) require.cache[p] = m; else delete require.cache[p] }
})
