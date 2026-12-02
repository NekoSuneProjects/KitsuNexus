'use strict'
// Every main-process request without its own User-Agent must identify as
// "KitsuNexus/<version> (+GitHub link)"; requests that set one (VRChat API, browser-only sites) keep it.
const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('http')
const axios = require('axios')
const { USER_AGENT, installDefaultUserAgent } = require('../modules/diagnostics/userAgent')
const { version } = require('../package.json')

test('fetch and axios send the KitsuNexus User-Agent by default and keep explicit ones', async t => {
  const seen = []
  const server = http.createServer((req, res) => { seen.push(req.headers['user-agent']); res.end('ok') })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const url = `http://127.0.0.1:${server.address().port}/`
  const target = { fetch: globalThis.fetch }
  installDefaultUserAgent({ axios, target })

  await target.fetch(url)
  await target.fetch(url, { headers: { 'User-Agent': 'KitsuNexus/1 (contact@example.test)' } })
  await target.fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
  await target.fetch(new Request(url))
  await axios.get(url)
  await axios.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 browser-only' } })

  assert.equal(USER_AGENT, `KitsuNexus/${version} (+https://github.com/NekoSuneProjects/KitsuNexus)`)
  assert.deepEqual(seen, [USER_AGENT, 'KitsuNexus/1 (contact@example.test)', USER_AGENT, USER_AGENT, USER_AGENT, 'Mozilla/5.0 browser-only'])
})
