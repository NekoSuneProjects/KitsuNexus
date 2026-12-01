'use strict'
const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const express = require('express'), http = require('node:http'), cookieParser = require('cookie-parser')
process.env.DB_PATH = ':memory:'
const db = require('../src/db')
const session = require('../src/auth/session')
const { routes } = require('../src/routes/avatarRelay')
let server, base, cookieA, cookieB, calls = 0
function request (url, options = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method: options.method || 'GET', headers: options.headers, agent: false }, response => {
      const chunks = []
      response.on('data', chunk => chunks.push(chunk))
      response.on('end', () => resolve({ status: response.statusCode, headers: { get: name => response.headers[name.toLowerCase()] || null }, json: async () => JSON.parse(Buffer.concat(chunks).toString()) }))
    })
    req.on('error', reject); req.end(options.body)
  })
}
before(async () => {
  await db.init()
  const a = await db.User.create({ displayName: 'A' }), b = await db.User.create({ displayName: 'B' })
  cookieA = `${session.COOKIE_NAME}=${session.sign(a)}`; cookieB = `${session.COOKIE_NAME}=${session.sign(b)}`
  const app = express(); app.use(cookieParser()); app.use(express.json())
  app.use(routes({ list: async () => [], request: async () => { calls++; return { ok: true } } }))
  server = http.createServer(app); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${server.address().port}`
})
after(async () => { if (server) await new Promise(resolve => server.close(resolve)); await db.sequelize.close() })
test('avatar relay writes require a session-bound CSRF token', async () => {
  const auth = await request(base + '/api/relay/devices', { headers: { Cookie: cookieA } })
  assert.equal(auth.headers.get('cache-control'), 'no-store')
  const { csrf } = await auth.json()
  assert.match(csrf, /^[0-9a-f]{64}$/)
  const write = (cookie, token) => request(base + '/api/relay/avatar', { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-Relay-CSRF': token }, body: JSON.stringify({ deviceId: 'desktop-a', avatarId: 'avtr_test' }) })
  assert.equal((await write(cookieA, '')).status, 403)
  assert.equal((await write(cookieB, csrf)).status, 403)
  assert.equal(calls, 0)
  assert.equal((await write(cookieA, csrf)).status, 200)
  assert.equal(calls, 1)
})
test('unauthenticated users cannot list connected desktops', async () => {
  const response = await request(base + '/api/relay/devices')
  assert.equal(response.status, 302); assert.equal(response.headers.get('location'), '/login')
})
