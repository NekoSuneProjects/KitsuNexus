'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createTonCloudSync, CATEGORIES } = require('../modules/integrations/ton/tonCloudSync')
const { pushInParts } = require('../modules/favorites/cloudSync')

// The server's side, like KitsuNexus-Server's routes/tonSync.js.
function cloud () {
  const c = { marks: {}, saves: [], rounds: [], status: 200, posts: 0, page: 2 }
  c.fetch = async (url, { method, body }) => {
    if (c.status !== 200) return { ok: false, status: c.status }
    const u = new URL(url); const name = u.pathname.split('/').pop(); const data = body && JSON.parse(body)
    const reply = json => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(json)) })
    if (c.during) { const f = c.during; c.during = null; f() }
    if (name === 'progress') {
      for (const k of CATEGORIES) c.marks[k] = [...new Set([...(c.marks[k] || []).filter(n => !data.remove[k].includes(n)), ...data.add[k]])]
      return reply({ progress: c.marks })
    }
    const same = name === 'saves' ? (a, b) => a.code === b.code : (a, b) => a.ts === b.ts
    if (method === 'POST') { c.posts++; for (const x of data[name]) if (!c[name].some(y => same(x, y))) c[name].push({ ...x, id: c[name].length + 1 }); return reply({}) }
    const rows = c[name].filter(x => x.id > Number(u.searchParams.get('after'))).slice(0, c.page)
    return reply({ [name]: rows, more: rows.length === c.page })
  }
  return c
}
function device (c, key) {
  const values = { 'tonCloud.enabled': true }
  const d = { key, marks: {}, saves: [], rounds: [], unpaired: 0 }
  d.sync = createTonCloudSync({
    settings: { get: (k, v) => values[k] ?? v, set: (k, v) => { values[k] = v == null ? v : JSON.parse(JSON.stringify(v)) } },
    pairing: () => ({ baseUrl: 'https://x', token: 't', key: d.key }),
    fetch: c.fetch,
    pushInParts: async (url, headers, name, items) => c.fetch(url, { method: 'POST', body: JSON.stringify({ [name]: items }) }),
    onUnpaired: () => { d.unpaired++ },
    store: {
      ready: async () => {},
      marks: () => Object.fromEntries(CATEGORIES.map(k => [k, [...(d.marks[k] || [])]])),
      changeMarks: (add, remove) => { for (const k of CATEGORIES) d.marks[k] = [...new Set([...(d.marks[k] || []).filter(n => !remove[k].includes(n)), ...add[k]])] },
      saves: () => d.saves.map(({ ts, code }) => ({ ts, code })),
      addSaves: list => { const fresh = list.filter(s => !d.saves.some(x => x.code === s.code)); d.saves.push(...fresh); return fresh.length },
      roundsAfter: id => d.rounds.filter(r => r.id > id),
      addRounds: list => { const fresh = list.filter(r => !d.rounds.some(x => x.ts === r.ts)); for (const r of fresh) d.rounds.push({ ...r, id: d.rounds.length + 1 }); return fresh.length }
    }
  })
  return d
}
function filled (c) {
  const a = device(c, 'a')
  a.marks = { achievements: ['One', 'Two'], terrors: ['T'] }
  a.saves = [1, 2, 3].map(n => ({ ts: n, code: `code-${n}` }))
  a.rounds = [1, 2, 3, 4, 5].map(n => ({ id: n, ts: n, terror: 'T' }))
  return a
}

test('a reset app gets everything back, and the cloud copy stays whole', async () => {
  const c = cloud(); const a = filled(c)
  assert.deepEqual(await a.sync.sync(), { ok: true, pushed: 11, pulled: 0 })
  const b = device(c, 'b')
  assert.deepEqual(await b.sync.sync(), { ok: true, pushed: 0, pulled: 11 })
  assert.deepEqual(b.marks.achievements, ['One', 'Two'])
  assert.equal(b.saves.length, 3); assert.equal(b.rounds.length, 5)
  assert.deepEqual(c.marks.achievements, ['One', 'Two'])
})

test('a second sync sends nothing again; removing a mark reaches the other device', async () => {
  const c = cloud(); const a = filled(c); await a.sync.sync(); const b = device(c, 'b'); await b.sync.sync()
  await b.sync.sync(); await b.sync.sync() // rounds that came from the cloud may go back once
  const posts = c.posts; await a.sync.sync(); await b.sync.sync()
  assert.equal(c.posts, posts)
  b.marks.achievements = ['One', 'Three']
  await b.sync.sync(); await a.sync.sync()
  assert.deepEqual(a.marks.achievements.sort(), ['One', 'Three'])
})

test('something unlocked while syncing is kept and sent next time', async () => {
  const c = cloud(); const a = filled(c)
  c.during = () => a.marks.achievements.push('Late')
  await a.sync.sync()
  assert.ok(a.marks.achievements.includes('Late'))
  await a.sync.sync()
  assert.ok(c.marks.achievements.includes('Late'))
})

test('emptying the app on purpose keeps the cloud copy; restore brings it back', async () => {
  const c = cloud(); const a = filled(c); await a.sync.sync()
  assert.equal(a.sync.stopAndForget(), true); assert.equal(a.sync.enabled(), false)
  a.marks = {}; a.saves = []; a.rounds = []
  assert.equal((await a.sync.restore()).pulled, 11)
  a.saves = []; a.marks = { achievements: ['Extra'] }
  await a.sync.restore()
  assert.equal(a.saves.length, 3); assert.deepEqual(c.marks.achievements.sort(), ['Extra', 'One', 'Two'])
})

test('switching off during a sync stores nothing more; errors are told plainly', async () => {
  const c = cloud(); const a = filled(c)
  c.during = () => a.sync.stopAndForget()
  assert.equal((await a.sync.sync()).ok, false)
  assert.equal(a.sync.status().lastSyncAt, 0)
  c.status = 404; assert.equal((await a.sync.sync()).error, 'outdated')
  c.status = 401; assert.equal((await a.sync.sync()).ok, false); assert.equal(a.unpaired, 1)
  a.key = 'new'; c.status = 200; assert.equal((await a.sync.sync()).ok, true)
  assert.equal(typeof pushInParts, 'function')
})
