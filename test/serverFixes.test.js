'use strict'
const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const vm = require('vm')
const express = require('express')
process.env.DB_PATH = ':memory:'
process.env.ZITADEL_ENABLED = 'true'
process.env.ZITADEL_ENDPOINT = 'https://sso.example'
process.env.ZITADEL_CLIENT_ID = 'x'
const db = require('../src/db')
const { hashToken } = require('../src/auth/deviceToken')
const oidc = require('../src/auth/zitadelOidc')
const { banUser } = require('../src/services/banUser')
const requireDeviceToken = require('../src/middleware/requireDeviceToken')
const asyncHandler = require('../src/utils/asyncHandler')

let server, base, user, payload
before(async () => {
  await db.sequelize.sync()
  user = await db.User.create({ displayName: 'U', email: 'u@example.test', overlayId: 'overlay-1' })
  await db.Device.create({ userId: user.id, name: 'PC', status: 'paired', tokenHash: hashToken('tok') })
  oidc.buildAuthorizeUrl = async ({ state }) => 'https://sso.example/?state=' + state
  oidc.exchangeCode = async () => ({ id_token: 'x' })
  oidc.verifyIdToken = async () => payload
  const app = express()
  // The same body rules as src/index.js, taken from the file so they can't drift apart.
  const source = fs.readFileSync(path.join(__dirname, '../src/index.js'), 'utf8')
  vm.runInNewContext(source.match(/app\.use\(\['\/api\/favorites\/sync'[\s\S]*?app\.use\(express\.json\(\)\)/)[0], { app, express, asyncHandler, requireDeviceToken })
  app.use(require('../src/routes/favoritesSync'), require('../src/routes/overlay'), require('../src/routes/zitadelAuth'))
  app.use((err, req, res, next) => res.status(err.status || 500).json({ ok: false }))
  server = app.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  base = `http://127.0.0.1:${server.address().port}`
})
after(async () => { await new Promise(resolve => server.close(resolve)); await db.sequelize.close() })

const post = (url, body, token) => fetch(base + url, { method: 'POST', headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) }, body: JSON.stringify(body) })

test('a big favourites sync is accepted from a paired app only', async () => {
  const favorites = Array.from({ length: 300 }, (_, i) => ({ type: 'world', vrchatId: 'wrld_' + i, displayName: 'x'.repeat(600), updatedAt: 1 }))
  const ok = await post('/api/favorites/sync', { favorites }, 'tok')
  assert.equal(ok.status, 200)
  assert.equal((await ok.json()).applied, 300)
  assert.equal((await post('/api/favorites/sync', { favorites }, 'wrong')).status, 401)
  assert.equal((await post('/api/overlay/push', { title: 'x'.repeat(200e3) }, 'tok')).status, 413)
})

async function login () {
  const state = new URL((await fetch(base + '/auth/zitadel/login', { redirect: 'manual' })).headers.get('location')).searchParams.get('state')
  return fetch(`${base}/auth/zitadel/callback?code=c&state=${state}`, { redirect: 'manual' })
}

test('a banned person cannot come back through SSO, by email or by SSO identity', async () => {
  payload = { iss: 'https://sso.example', sub: 'first', name: 'First' }
  assert.equal((await login()).status, 302) // becomes owner, stays
  payload = { iss: 'https://sso.example', sub: 'bad', name: 'Bad' } // no email known
  assert.equal((await login()).status, 302)
  const bad = await db.User.findOne({ where: { oidcSub: 'bad' } })
  assert.equal((await banUser(bad.id, 'test', 'test')).ok, true)
  assert.equal((await login()).status, 403)
  assert.equal(await db.User.count({ where: { oidcSub: 'bad' } }), 0)
  await db.BannedIdentity.create({ email: 'gone@example.test' })
  payload = { iss: 'https://sso.example', sub: 'new', email: 'Gone@Example.test', email_verified: true }
  assert.equal((await login()).status, 403)
  payload = { iss: 'https://sso.example', sub: 'fine', name: 'Fine' }
  assert.equal((await login()).status, 302)
})

test('the overlay page cannot be broken out of with a cover address', async () => {
  const html = await (await fetch(base + '/overlay/overlay-1')).text()
  const script = html.match(/<script>([\s\S]*)<\/script>/)[1]
  for (const style of ['default', 'youtube', 'discord', 'soundcloud']) {
    const root = { className: '', innerHTML: '' }
    const render = image => {
      const sandbox = { document: { getElementById: () => root }, location: { search: '?style=' + style }, URL, URLSearchParams, setInterval () {}, fetch: async () => { throw new Error('offline') } }
      vm.runInNewContext(script + ';globalThis.render = render', sandbox)
      sandbox.render({ found: true, title: 'T', status: 'Playing', image })
      return root.innerHTML
    }
    for (const evil of ['x" onerror="alert(1)', 'https://e.example/a"onerror="alert(1)', 'javascript:alert(1)', 'https://e.example/a);background:url(https://t.example/', 'data:text/html,<script>']) {
      const out = render(evil)
      assert.doesNotMatch(out, /"\s*onerror=|javascript:|text\/html|\);background/, `${style}: ${evil}`)
    }
    assert.match(render('https://i.example/a.jpg?x=1&y=2'), /https:\/\/i\.example\/a\.jpg\?x=1&amp;y=2/)
    assert.match(render('data:image/png;base64,AAAA'), /data:image\/png;base64,AAAA/)
  }
})

test('rank roles reach the official guild as well as authorised ones', async () => {
  const gateway = require('../src/discord/discordBotGateway')
  const guilds = require('../src/discord/authorizedGuilds')
  const calls = []
  gateway.isReady = () => true
  gateway.isProtectedGuild = id => id === 'official'
  gateway.setMemberRankRole = async (guildId, member, role, all) => { calls.push([guildId, role, all.length]) }
  guilds.isAuthorized = id => id === 'mine'
  await db.DiscordLink.create({ userId: user.id, discordId: '42', discordUsername: 'u' })
  for (const guildId of ['official', 'mine', 'left']) for (const rankKey of ['a', 'b']) await db.GuildRankRole.create({ guildId, rankKey, discordRoleId: `${guildId}-${rankKey}` })
  await require('../src/services/discordRankSync').syncRankRole(user.id, 'b')
  assert.deepEqual(calls.sort(), [['mine', 'mine-b', 2], ['official', 'official-b', 2]])
})
