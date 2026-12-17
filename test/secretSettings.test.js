'use strict'
const test = require('node:test')
const assert = require('node:assert')
const settings = require('../settings')
const { createSecretSettings, KEY_CHANNELS } = require('../modules/security/secretSettings')

const KEY = 'sk-abcdefghijklmnop'
const secrets = createSecretSettings(settings)
const S = path => 'kn-saved-key:' + path

test('a page sees a stand-in for each key, and everything else as it is', () => {
  settings.set('ai', { provider: 'groq', baseUrl: 'https://x/v1', key: KEY })
  settings.set('tts', { engine: 'openai', values: { ttsOpenaiKey: KEY, ttsOpenaiVoice: 'alloy', ttsUberduckSecret: 'abc' } })
  settings.set('pulsoidToken', 'tok')
  settings.set('keys', { jumpKey: 'Control+Shift+F9', walkKey: 'W' })
  assert.deepEqual(secrets.read('ai'), { provider: 'groq', baseUrl: 'https://x/v1', key: S('ai.key') })
  assert.equal(secrets.read('ai.key'), S('ai.key'))
  assert.deepEqual(secrets.read('tts').values, { ttsOpenaiKey: S('tts.values.ttsOpenaiKey'), ttsOpenaiVoice: 'alloy', ttsUberduckSecret: S('tts.values.ttsUberduckSecret') })
  assert.equal(secrets.read('pulsoidToken'), S('pulsoidToken'))
  assert.deepEqual(secrets.read('keys'), { jumpKey: 'Control+Shift+F9', walkKey: 'W' })
  assert.equal(secrets.read('nothing', 5), 5)
  settings.set('x', { session: { id: 'private' } })
  assert.equal(secrets.read('x.session.id'), S('x.session.id'))
  assert.doesNotMatch(JSON.stringify(secrets.read('x')), /private/)
})

test('VRChat logins are never shown, not even as a stand-in', () => {
  settings.set('vrchatCookies', { auth: 'authcookie' })
  assert.equal(secrets.read('vrchatCookies.auth', 'none'), 'none')
  assert.deepEqual(secrets.useKeys([{ token: S('vrchatCookies.auth') }]), [{ token: '' }])
})

test('saving a stand-in keeps the key; a new or empty value replaces it', () => {
  settings.set('ai', { provider: 'groq', key: KEY })
  assert.equal(secrets.incoming('ai', { provider: 'openai', key: S('ai.key') }).key, KEY)
  assert.equal(secrets.incoming('ai', { key: '' }).key, '')
  assert.equal(secrets.incoming('ai', { key: 'new' }).key, 'new')
  assert.equal(secrets.incoming('assistant', { aiApiKey: S('ai.key') }).aiApiKey, KEY)
  assert.equal(secrets.incoming('assistant', { aiApiKey: S('ai.gone') }).aiApiKey, '')
})

test('a stand-in cannot be turned into readable text', () => {
  settings.set('ai', { baseUrl: 'https://x/v1', key: KEY })
  assert.equal(secrets.incoming('note', S('ai.key')), '')
  assert.deepEqual(secrets.incoming('shown', { text: S('ai.key'), list: [S('ai.key')] }), { text: '', list: [''] })
  assert.deepEqual(secrets.useKeys([{ text: S('ai.key'), apiKey: S('ai.key') }, S('ai.key')]), [{ text: S('ai.key'), apiKey: KEY }, S('ai.key')])
  assert.deepEqual(secrets.useKeys([{ apiKey: S('ai.baseUrl') }]), [{ apiKey: '' }])
})

test('only the listed calls get real keys, and audio passes through untouched', async () => {
  settings.set('ai', { key: KEY })
  const handlers = {}
  const ipcMain = { handle: (channel, fn) => { handlers[channel] = fn } }
  secrets.wrap(ipcMain)
  ipcMain.handle('tts:speak', (e, opts) => opts)
  ipcMain.handle('chatbox:send', (e, opts) => opts)
  const audio = new Uint8Array([1, 2])
  const spoken = await handlers['tts:speak']({}, { text: 'hi', apiKey: S('ai.key'), audio })
  assert.equal(spoken.apiKey, KEY)
  assert.equal(spoken.audio, audio)
  assert.equal((await handlers['chatbox:send']({}, { apiKey: S('ai.key') })).apiKey, S('ai.key'))
})

test('every listed call exists', () => {
  const main = require('fs').readFileSync(require('path').join(__dirname, '..', 'main.js'), 'utf8')
  for (const channel of KEY_CHANNELS) assert.ok(main.includes(`ipcMain.handle('${channel}'`), channel)
  assert.ok(main.indexOf('secretSettings.wrap(ipcMain)') < main.indexOf('ipcMain.handle('))
})
