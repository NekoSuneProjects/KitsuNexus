'use strict'

// modules/diagnostics/userAgent.js
// One User-Agent for every request KitsuNexus makes from the MAIN process, so servers (the
// KitsuNexus server, avatar search providers, …) can recognise and whitelist the app:
//
//   KitsuNexus/<version> (+https://github.com/NekoSuneProjects/KitsuNexus)
//
// installDefaultUserAgent() makes it the default for fetch() and axios: it is only ADDED when
// a request doesn't set its own User-Agent. Requests that must send something else keep it —
// the VRChat API (VRChat requires a contact email: vrchatClient.js / pipeline.js) and sites
// that only answer browser-like agents (Kick, TikTok, VRChat's blog, the ToN wiki).

const { version } = require('../../package.json')

const PROJECT_URL = 'https://github.com/NekoSuneProjects/KitsuNexus'
const USER_AGENT = `KitsuNexus/${version} (+${PROJECT_URL})`

let installed = false

function hasUserAgent (headers) {
  if (!headers) return false
  if (typeof headers.has === 'function') return headers.has('user-agent')
  return Object.keys(headers).some(k => k.toLowerCase() === 'user-agent')
}

function installDefaultUserAgent ({ axios = null, target = globalThis } = {}) {
  if (axios && axios.defaults && axios.defaults.headers) {
    const common = axios.defaults.headers.common || (axios.defaults.headers.common = {})
    if (!hasUserAgent(common)) common['User-Agent'] = USER_AGENT
  }
  if (installed || typeof target.fetch !== 'function') return
  installed = true
  const nativeFetch = target.fetch
  target.fetch = function kitsunexusFetch (input, init) {
    const own = init && init.headers ? init.headers : (input && typeof input === 'object' && input.headers) || null
    if (hasUserAgent(own)) return nativeFetch(input, init)
    const headers = new Headers(own || undefined)
    headers.set('User-Agent', USER_AGENT)
    return nativeFetch(input, { ...(init || {}), headers })
  }
}

module.exports = { USER_AGENT, PROJECT_URL, installDefaultUserAgent }
