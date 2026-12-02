'use strict'
// Fake discord.js client: the gateway must report not-ready while a shard is down, rate-limit
// flapping logs, and rebuild a client stuck reconnecting (drops the piled-up shard listeners).
const { test, mock } = require('node:test')
const assert = require('node:assert/strict')
const path = require('path')
const EventEmitter = require('events')
const root = path.join(__dirname, '..')
const clients = []
class Client extends EventEmitter {
  constructor () { super(); clients.push(this); this.guilds = { cache: new Map() }; this.user = { tag: 'bot#1', setActivity () {} }; this.destroyed = false }
  async login () { setImmediate(() => this.emit('clientReady')); return 'ok' }
  async destroy () { this.destroyed = true }
}
const Events = { ClientReady: 'clientReady', GuildCreate: 'guildCreate', GuildBanAdd: 'guildBanAdd', Error: 'error', Warn: 'warn', ShardDisconnect: 'shardDisconnect', ShardReconnecting: 'shardReconnecting', ShardError: 'shardError', ShardResume: 'shardResume', ShardReady: 'shardReady' }
const djs = require.resolve('discord.js', { paths: [root] })
require.cache[djs] = { id: djs, filename: djs, loaded: true, exports: { Client, Events, GatewayIntentBits: {}, PermissionFlagsBits: {}, ActivityType: {} } }
const cfg = require(path.join(root, 'src/config'))
cfg.discordBotToken = 'x'
test('watchdog rebuilds a stuck client; logs rate-limited', async () => {
  mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'] })
  const warns = []; const ow = console.warn; console.warn = m => warns.push(String(m)); const ol = console.log; console.log = () => {}
  const gw = require(path.join(root, 'src/discord/discordBotGateway'))
  await gw.startWithRetry()
  await new Promise(r => setImmediate(r))
  assert.equal(gw.isReady(), true)
  const c = clients[0]
  for (let i = 0; i < 20; i++) { c.emit('shardDisconnect', { code: 1006 }, 0); c.emit('shardReconnecting', 0) }
  assert.equal(gw.isReady(), false)
  assert.equal(warns.filter(w => /shard 0/.test(w)).length, 1, 'flapping is rate limited')
  mock.timers.tick(4 * 60_000)
  assert.equal(clients.length, 1, 'not rebuilt before 5 min')
  mock.timers.tick(2 * 60_000)
  await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r))
  assert.equal(clients.length, 2, 'rebuilt after being stuck')
  assert.equal(c.destroyed, true)
  assert.equal(c.listenerCount('shardDisconnect'), 0, 'old listeners dropped')
  await new Promise(r => setImmediate(r))
  assert.equal(gw.isReady(), true)
  clients[1].emit('shardReconnecting', 0); clients[1].emit('shardResume', 0, 3)
  assert.equal(gw.isReady(), true)
  mock.timers.tick(10 * 60_000)
  assert.equal(clients.length, 2, 'healthy client is left alone')
  console.warn = ow; console.log = ol
  mock.timers.reset()
})
