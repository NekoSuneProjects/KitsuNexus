'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const Module = require('node:module')
const { EventEmitter } = require('node:events')

const windows = []
class FakeWindow extends EventEmitter {
  constructor () { super(); this.webContents = new EventEmitter(); windows.push(this) }
  isDestroyed () { return !!this.gone }
  close () { if (this.gone) return; this.gone = true; this.emit('closed') }
  loadURL (url) { this.url = url; return new Promise(() => {}) }
}
const load = Module._load
Module._load = function (name, ...rest) { return name === 'electron' ? { BrowserWindow: FakeWindow } : load.call(this, name, ...rest) }
const { loginDiscordIdentity, readCallback } = require('../modules/oauth/providers/discordIdentity')
Module._load = load

const CB = 'http://localhost:3737/oauth2/discord/callback'
const nav = (url, isMainFrame = true) => ({ url, isMainFrame, stopped: false, preventDefault () { this.stopped = true } })

test('only the exact callback address is read', () => {
  assert.deepEqual(readCallback(`${CB}?token=abc`), { sessionToken: 'abc' })
  assert.match(readCallback(`${CB}?error=access_denied`).error, /access_denied/)
  for (const url of ['https://discord.com/?token=x', 'http://localhost:3737/other?token=x', 'http://localhost.evil.com:3737/oauth2/discord/callback?token=x', 'nonsense']) assert.equal(readCallback(url), null, url)
})

test('login: the token comes from the window\'s own redirect, which is never opened', async () => {
  const login = loginDiscordIdentity('https://backend.example')
  const win = windows.at(-1)
  assert.equal(win.url, 'https://backend.example/oauth2/discord/authorize')
  const frame = nav(`${CB}?token=evil`, false); win.webContents.emit('will-redirect', frame)
  const page = nav('https://discord.com/oauth2/authorize'); win.webContents.emit('will-navigate', page)
  assert.equal(frame.stopped || page.stopped, false, 'frames and other pages are left alone')
  const done = nav(`${CB}?token=good`); win.webContents.emit('will-redirect', done)
  assert.equal(done.stopped, true)
  assert.deepEqual(await login, { sessionToken: 'good' })
})

test('login: errors and closing the window are reported, and nothing listens on port 3737', async () => {
  const refused = loginDiscordIdentity('https://backend.example')
  await assert.rejects(new Promise((resolve, reject) => {
    const req = require('node:http').get(`${CB}?token=evil`, () => resolve()); req.on('error', reject)
  }), /ECONNREFUSED|AggregateError|^Error/)
  windows.at(-1).webContents.emit('will-redirect', nav(`${CB}?error=access_denied`))
  await assert.rejects(refused, /access_denied/)
  const closed = loginDiscordIdentity('https://backend.example')
  windows.at(-1).close()
  await assert.rejects(closed, /closed before finishing/)
})
