'use strict'

// The real VRChat SDK, with only the network replaced: what is sent must be the JSON object
// itself. Turned into JSON twice, VRChat answers every change with "... is not valid JSON".

const { test } = require('node:test')
const assert = require('node:assert/strict')

test('a change is sent to VRChat as one JSON object, and an empty answer counts as done', async () => {
  const settingsPath = require.resolve('../settings')
  const store = new Map()
  require.cache[settingsPath] = { id: settingsPath, filename: settingsPath, loaded: true, exports: { get: (k, d) => (store.has(k) ? store.get(k) : d), set: (k, v) => store.set(k, v), delete: k => store.delete(k) } }
  const sent = []
  const realFetch = globalThis.fetch
  globalThis.fetch = async request => {
    sent.push({ method: request.method, path: new URL(request.url).pathname, type: request.headers.get('content-type'), body: await request.text() })
    return new Response(sent.length === 1 ? '' : '{"ok":true}', { status: 200, headers: { 'content-type': 'application/json' } })
  }
  try {
    const client = require('../modules/vrchat/api/vrchatClient')
    const wear = await client.request('PUT', '/avatars/avtr_1/select', undefined, {}, 'failed')
    const invite = await client.request('POST', '/invite/usr_1', undefined, { instanceId: 'wrld_1:2' }, 'failed')
    assert.equal(wear.ok, true)
    assert.equal(invite.ok, true)
  } finally { globalThis.fetch = realFetch }
  assert.deepEqual(sent.map(s => s.body), ['{}', '{"instanceId":"wrld_1:2"}'])
  assert.equal(sent[0].method, 'PUT')
  assert.match(sent[0].path, /\/avatars\/avtr_1\/select$/)
  assert.match(sent[0].type, /application\/json/)
})
