// modules/security/secretSettings.js
// API keys, tokens and webhook links are write-only for the app's pages. Reading a setting
// gives the page a stand-in ("kn-saved-key:ai.key") instead of the key. Saving the stand-in
// keeps the stored key, and the few calls that need a key get the real one put back here, in
// the main process, only in fields that are named like a key.

const PREFIX = 'kn-saved-key:'
const SECRET_NAME = /(api_?key|access_?key(_?id)?|secret|token|passw(or)?d|cookies?|credentials?|webhook(url)?|authorization|session|sign_?key)$/i
const KEY_SUFFIX = /(^key|Key)$/
const HOTKEY = /^(?:ctrl|control|alt|shift|meta|super|cmd|command|commandorcontrol)\+/i
// VRChat logins are for the main process only: not even a stand-in.
const LOGIN = /^(?:vrchatSdkKeyv|vrchatSdkCookieShadow|vrchatCookies|vrchatAccounts)(?:\.|$)/
const UNSAFE = new Set(['__proto__', 'prototype', 'constructor'])

// The calls that use a key the page only has a stand-in for.
const KEY_CHANNELS = new Set([
  'tiktok:connect', 'twitch:start', 'oauth:twitchLogin', 'discord:start', 'bot:start', 'hr:start',
  'ai:rewrite', 'ai:listModels', 'ai:test', 'translate:run', 'assistant:interpret', 'assistant:summarizeSearch', 'assistant:uploadClip',
  'tts:speak', 'tts:edgeVoices', 'tts:voiceStudioLists', 'stt:transcribeCloud', 'oscApps:recognizeSong'
])

const isLoginSetting = key => LOGIN.test(String(key))
const isObject = v => v !== null && typeof v === 'object'
const isPlain = v => Object.prototype.toString.call(v) === '[object Object]' // not audio buffers
const isStandIn = v => typeof v === 'string' && v.startsWith(PREFIX)
const isKeyField = (name, value) => SECRET_NAME.test(name) || (KEY_SUFFIX.test(name) && value.length >= 12 && !HOTKEY.test(value))
const escapeName = name => String(name).replace(/\./g, '\\.')
// "a.b\.c" -> ['a', 'b.c'], like settings.js.
const names = key => String(key).split(/(?<!\\)\./).map(part => part.replace(/\\\./g, '.'))

function walk (value, path, name, inSecret, change) {
  if (typeof value === 'string') return change(value, path, name, inSecret)
  if (Array.isArray(value)) return value.map((v, i) => walk(v, `${path}.${i}`, isObject(v) ? '' : name, inSecret, change))
  if (!isPlain(value)) return value
  const out = {}
  for (const [k, v] of Object.entries(value)) {
    if (UNSAFE.has(k)) continue
    out[k] = walk(v, path ? `${path}.${escapeName(k)}` : escapeName(k), k, inSecret || (isObject(v) && SECRET_NAME.test(k)), change)
  }
  return out
}

function createSecretSettings (settings) {
  // The field's own name, and whether it sits inside something named like a secret.
  function start (key, value) {
    const parts = names(key)
    const name = parts.pop()
    return { name, inSecret: parts.some(p => SECRET_NAME.test(p)) || (isObject(value) && SECRET_NAME.test(name)) }
  }
  // The stored key behind a stand-in; '' when it was cleared, or when the stand-in points at
  // something that isn't a key.
  function reveal (standIn) {
    const path = standIn.slice(PREFIX.length)
    if (!path || isLoginSetting(path)) return ''
    const value = settings.get(path)
    const { name, inSecret } = start(path, value)
    return typeof value === 'string' && !isStandIn(value) && (inSecret || isKeyField(name, value)) ? value : ''
  }
  // What a page may see of a setting.
  function read (key, def) {
    if (isLoginSetting(key)) return def
    const value = settings.get(key)
    if (value === undefined) return def
    const { name, inSecret } = start(key, value)
    return walk(value, String(key), name, inSecret, (text, path, n, secret) => text && (secret || isKeyField(n, text)) ? PREFIX + path : text)
  }
  // What to store when a page saves a setting: stand-ins become the stored key again, but only
  // where reading it back gives a stand-in too.
  function incoming (key, value) {
    const { name, inSecret } = start(key, value)
    return walk(value, String(key), name, inSecret, (text, path, n, secret) => {
      if (!isStandIn(text)) return text
      const real = reveal(text)
      return secret || isKeyField(n, real) ? real : ''
    })
  }
  // Arguments of a call that uses keys.
  const useKeys = args => args.map(arg => walk(arg, '', '', false, (text, path, n) => isStandIn(text) && (SECRET_NAME.test(n) || KEY_SUFFIX.test(n)) ? reveal(text) : text))

  return {
    read,
    incoming,
    useKeys,
    standIn: path => PREFIX + path,
    // Every handler registered after this gets real keys, if its channel is on the list.
    wrap (ipcMain) {
      const handle = ipcMain.handle.bind(ipcMain)
      ipcMain.handle = (channel, listener) => handle(channel, KEY_CHANNELS.has(channel) ? (event, ...args) => listener(event, ...useKeys(args)) : listener)
    }
  }
}

module.exports = { createSecretSettings, isLoginSetting, KEY_CHANNELS, PREFIX }
