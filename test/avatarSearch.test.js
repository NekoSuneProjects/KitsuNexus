'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { createAvatarSearch, customProviders, providerProblem, extractAvatars } = require('../modules/vrchat/avatars/avatarDb')

const A = n => `avtr_0000000${n}-1111-2222-3333-444444444444`
const source = (name, extra = {}) => ({ id: name, name, url: `https://${name}.example/s?q={query}&p={page}`, ...extra })

test('reads the avtrdb and VRCX answers, without private avatars', () => {
  const [a] = extractAvatars({ avatars: [{ vrc_id: A(1), name: 'Fox', author: { name: 'Mia', vrc_id: 'usr_1' }, image_url: 'https://i/1', compatibility: ['pc', 'android'], performance: { pc_rating: 'Good', android_rating: 'Poor' } }] })
  assert.deepEqual([a.name, a.author, a.authorId, a.image, a.platforms, a.rating], ['Fox', 'Mia', 'usr_1', 'https://i/1', ['pc', 'android'], { pc: 'Good', android: 'Poor' }])
  const list = extractAvatars([{ id: A(2), avatarName: 'Wolf', authorName: 'Bo', releaseStatus: 'public' }, { id: A(3), name: 'x', releaseStatus: 'private' }, { id: 'nope' }, null])
  assert.deepEqual(list.map(x => x.name), ['Wolf'])
})

test('several sources at once: one entry per avatar, and a broken source does not hide the rest', async () => {
  const http = { get: async url => url.includes('//one.') ? { status: 200, data: [{ id: A(1), name: 'Fox' }] } : url.includes('//two.') ? { status: 200, data: [{ id: A(1), name: 'Fox', authorName: 'Mia' }, { id: A(2), name: 'Cat' }] } : { status: 500 } }
  const r = await createAvatarSearch({ http }).search([source('one', { paged: false }), source('two', { paged: false }), source('three')], 'fox & co')
  assert.deepEqual(r.avatars.map(a => [a.name, a.author, a.sources]), [['Fox', 'Mia', ['one', 'two']], ['Cat', '', ['two']]])
  assert.deepEqual(r.failed, [{ source: 'three', error: 'HTTP 500' }])
  assert.equal(r.more, false)
})

test('requests to a site are spaced, repeats come from memory, and "slow down" is respected', async () => {
  let clock = 1e6; const asked = []; const waits = []; let status = 200
  const http = { get: async url => { asked.push(url); return { status, data: [{ id: A(1) }], headers: { 'retry-after': '30' } } } }
  const s = createAvatarSearch({ http, now: () => clock, sleep: async ms => { waits.push(ms); clock += ms } })
  const one = [source('one', { firstPage: 0 })]
  await s.search(one, 'a b'); await s.search(one, 'a b')
  assert.deepEqual(asked, ['https://one.example/s?q=a%20b&p=0'])
  await s.search(one, 'c')
  assert.deepEqual(waits, [1500])
  status = 429
  assert.match((await s.search(one, 'd')).failed[0].error, /slow down/)
  const before = asked.length
  assert.match((await s.search(one, 'e')).failed[0].error, /slow down/)
  assert.equal(asked.length, before)
  clock += 31000; status = 200
  assert.equal((await s.search(one, 'e')).avatars.length, 1)
})

test('own sources: only web addresses with a place for the search words', () => {
  assert.equal(providerProblem('https://x.example/?q={query}'), '')
  assert.equal(providerProblem('http://localhost:8080/{query}'), '')
  for (const bad of ['https://x.example/', 'http://x.example/{query}', 'file:///c:/{query}', 'https://u:p@x.example/{query}', 'nonsense {query}']) assert.ok(providerProblem(bad), bad)
  assert.equal(customProviders([{ name: 'mine', url: 'https://x.example/{query}' }, { url: 'file:///{query}' }, null]).length, 1)
})
