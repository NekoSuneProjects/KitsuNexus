'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { installLazyStore } = require('../modules/diagnostics/lazyStore')
test('lazy store stays dormant until use, initializes once, and flushes writes in order', async () => {
  let release; let starts = 0; let closes = 0; const rows = []
  const store = { log: (...row) => rows.push(row), close: () => { closes++ } }
  installLazyStore(store, () => { starts++; return new Promise(r => { release = r }) }, { writes: ['log'] })
  assert.equal(starts, 0); assert.equal(store.isReady(), false)
  const before = Date.now()
  store.log('world', 'First'); store.log('leave', 'Second')
  const initialized = store.ensure()
  await new Promise(r => setImmediate(r))
  assert.equal(starts, 1); assert.equal(rows.length, 0)
  const closed = store.close()
  release(true); await initialized; await closed
  assert.equal(rows.length, 2); assert.equal(rows[0][1], 'First'); assert.equal(rows[1][1], 'Second')
  assert.ok(rows[0][6] >= before)
  assert.equal(closes, 1); assert.equal(store.isReady(), true)
})
test('lazy initialization can retry a failed load without losing buffered writes', async () => {
  let calls = 0; const rows = []
  const store = { log: value => rows.push(value), close () {} }
  installLazyStore(store, async () => ++calls > 1, { writes: ['log'] })
  store.log('saved later')
  await assert.rejects(store.flushPending())
  assert.equal(store.isReady(), false)
  await store.ensure()
  assert.deepEqual(rows, ['saved later'])
})
test('loading OCR controller and dormant stores never loads Tesseract or SQLite', () => {
  const { spawnSync } = require('node:child_process')
  const code = `const Module=require('module');const load=Module._load;Module._load=function(name,...args){if(/^(tesseract\\.js|sql\\.js)(\\/|$)/.test(name))throw Error('Eager heavy require: '+name);return load.call(this,name,...args)};require('./modules/integrations/osc/ocr/ocrTranslateModule');require('./modules/history/gamelog');require('./modules/favorites/localFavoritesDb');`
  const result = spawnSync(process.execPath, ['-e', code], { cwd: require('node:path').join(__dirname, '..'), encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
})
test('startup modules never eagerly load discord.js, TikTok, systeminformation, Polly, discord-rpc or electron-store', () => {
  // Together these cost ~4–5 s before the window could open. They must only load when the
  // feature is actually started (bot, TikTok Live, stats polling, Polly TTS, Rich Presence).
  const { spawnSync } = require('node:child_process')
  const heavy = '^(discord\.js|tiktok-live-connector|systeminformation|@aws-sdk\/client-polly|discord-rpc|electron-store|conf)(\/|$)'
  const mods = ['./settings', './modules/integrations/discord/discordBot', './modules/live/tiktokModule', './modules/stats/componentStats', './modules/stats/networkStats', './modules/stats/siShell', './modules/ai/ttsProviders', './modules/integrations/discord/discord']
  const code = `const Module=require('module');const load=Module._load;const re=new RegExp(${JSON.stringify(heavy)});Module._load=function(name,...args){if(re.test(name))throw Error('Eager heavy require: '+name);return load.call(this,name,...args)};for(const m of ${JSON.stringify(mods)})require(m)`
  const result = spawnSync(process.execPath, ['-e', code], { cwd: require('node:path').join(__dirname, '..'), encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
})
test('nothing in the main process loads axios before its first request', () => {
  const fs = require('node:fs'); const path = require('node:path')
  const root = path.join(__dirname, '..'); const found = []
  const walk = dir => { for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) { const f = `${dir}/${e.name}`; if (e.isDirectory()) walk(f); else if (/\.js$/.test(e.name) && /^(const|let|var) .*require\('axios'\)/m.test(fs.readFileSync(path.join(root, f), 'utf8'))) found.push(f) } }
  walk('modules')
  assert.deepEqual(found, [])
  const lazy = require('../modules/diagnostics/lazyAxios')
  assert.ok(!Object.keys(require.cache).some(k => /node_modules[\\/]axios[\\/]/.test(k)), 'still dormant after require')
  assert.equal(typeof lazy.get, 'function')
  assert.equal(typeof lazy.create({}).post, 'function')
  assert.match(String(lazy.defaults.headers.common['User-Agent'] || lazy.defaults.headers['User-Agent']), /KitsuNexus/)
})
