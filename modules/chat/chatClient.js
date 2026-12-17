'use strict'

// Connection to the paired server's chat (KitsuNexus-Server's services/chat.js). MAIN process:
// the page never sees the device token. Only connects once the user has joined the chat.
const { relayUrl } = require('../favorites/avatarRelay')

const ANSWER_MS = 10000
const RETRY_MS = [2000, 5000, 15000, 30000, 60000]

function createChatClient ({ getConfig, onEvent, onStatus = () => {}, makeSocket = (url, options) => new (require('ws'))(url, options), setTimer = setTimeout, clearTimer = clearTimeout }) {
  let socket = null
  let key = ''
  let timer = null
  let tries = 0
  let n = 0
  let hello = null
  let state = 'off' // off | unpaired | account (no valid account any more) | connecting | online | offline | outdated
  const waiting = new Map() // request number -> { resolve, timer }

  function set (next) { if (state !== next) { state = next; onStatus(state) } }
  function drop () {
    const old = socket
    socket = null; hello = null
    for (const w of waiting.values()) { clearTimer(w.timer); w.resolve({ ok: false, error: 'The connection was lost. Please try again.' }) }
    waiting.clear()
    if (old) { try { old.terminate() } catch (_) {} }
  }
  function retry () {
    clearTimer(timer)
    timer = setTimer(reconcile, RETRY_MS[Math.min(tries++, RETRY_MS.length - 1)])
    if (timer && timer.unref) timer.unref()
  }
  function reconcile () {
    const c = getConfig()
    const wanted = c.enabled && c.baseUrl && c.token ? c.key : ''
    if (wanted !== key) { key = wanted; tries = 0; drop() }
    clearTimer(timer); timer = null
    if (!wanted) { set(c.enabled ? 'unpaired' : 'off'); return }
    if (socket) return
    let candidate
    try {
      candidate = socket = makeSocket(relayUrl(c.baseUrl, '/api/chat'), { headers: { Authorization: `Bearer ${c.token}`, 'X-Chat-Version': '2', 'User-Agent': require('../diagnostics/userAgent').USER_AGENT }, handshakeTimeout: 10000, maxPayload: 4 * 1024 * 1024, followRedirects: false, perMessageDeflate: false })
    } catch (_) { socket = null; set('offline'); return }
    if (!['outdated', 'account'].includes(state)) set('connecting')
    const mine = () => socket === candidate
    let heard = Date.now()
    const watch = setInterval(() => { if (!mine()) clearInterval(watch); else if (Date.now() - heard > 65000) candidate.terminate() }, 15000)
    if (watch.unref) watch.unref()
    candidate.on('ping', () => { heard = Date.now() }) // the server pings every 20 seconds
    candidate.on('message', (raw, binary) => {
      if (!mine() || binary) return
      heard = Date.now()
      let packet
      try { packet = JSON.parse(raw.toString()) } catch (_) { return }
      if (Number.isInteger(packet.n)) {
        const w = waiting.get(packet.n)
        if (w) { waiting.delete(packet.n); clearTimer(w.timer); w.resolve(packet) }
        return
      }
      if (packet.t === 'hello') { tries = 0; hello = packet }
      onEvent(packet)
      if (packet.t === 'hello') set('online')
    })
    candidate.on('error', () => {})
    candidate.on('unexpected-response', (_request, response) => {
      response.resume?.()
      if (!mine()) return
      // A server from before the chat answers 403 for an address it doesn't know.
      drop(); set({ 403: 'outdated', 401: 'account' }[response.statusCode] || 'offline'); retry()
    })
    candidate.on('close', () => { clearInterval(watch); if (mine()) { drop(); set('offline'); retry() } })
  }
  return {
    reconcile,
    status: () => state,
    hello: () => hello,
    request (op, data) {
      if (!socket || state !== 'online') return Promise.resolve({ ok: false, error: 'You’re not connected to the chat right now.' })
      const id = ++n
      return new Promise(resolve => {
        waiting.set(id, { resolve, timer: setTimer(() => { waiting.delete(id); resolve({ ok: false, error: 'The server didn’t answer. Please try again.' }) }, ANSWER_MS) })
        try { socket.send(JSON.stringify({ ...data, n: id, op })) } catch (_) {}
      })
    },
    stop () { key = ''; clearTimer(timer); timer = null; drop(); set('off') }
  }
}

module.exports = { createChatClient }
