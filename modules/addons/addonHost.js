'use strict'

// Optional add-ons that the paired KitsuNexus server offers to this account. MAIN process.
//
// The server decides who gets one, and is asked again every 10 minutes. The app downloads an
// encrypted, signed package; the key only ever lives in memory (addonPackage.js). Without a fresh
// answer an add-on's lease runs out, and it has to stop doing new things. A "no" unloads it.
// Error texts from an add-on are never logged: they may hold its user's account details.
const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const vm = require('vm')
const { serverOrigin } = require('../integrations/discord/communityBooster')
const { ID, MAX_BYTES, readPackage, createKeyPair, openKey } = require('./addonPackage')

const RENEW_MS = 10 * 60 * 1000
const RETRY_MS = 60 * 1000
const LOOK_MS = 20 * 1000
const MAX_LEASE_MS = 15 * 60 * 1000

async function request ({ baseUrl, token }, route, body) {
  const response = await fetch(`${serverOrigin(baseUrl)}${route}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body && JSON.stringify(body),
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(body ? 10000 : 60000)
  })
  if (!response.ok) throw Object.assign(new Error('Add-on request failed'), { status: response.status })
  if (body) return response.json()
  if (Number(response.headers.get('content-length')) > MAX_BYTES) throw new Error('The add-on is too large')
  return Buffer.from(await response.arrayBuffer())
}

// activate(host) -> { call(name, value), lease(), stop() }
const load = code => vm.runInThisContext(`(function (module, exports) {${code}\n})`, { filename: 'addon' })

function createAddonHost ({ getPairing, dir, makeHost, http = request, read = readPackage, onChange = () => {}, now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout }) {
  const loaded = new Map() // id -> { version, title, html, addon, host, until }
  let timer = null
  let checking = null
  let again = false
  let pairedTo = ''
  let askedAt = -Infinity
  const keyOf = p => p && p.baseUrl && p.token ? `${p.baseUrl}\n${p.token}` : ''

  function unload (id) {
    const entry = loaded.get(id)
    if (!entry) return
    loaded.delete(id); entry.until = 0
    try { entry.addon.stop() } catch (_) {}
    try { entry.host.dispose() } catch (_) {}
    onChange()
  }
  const unloadAll = () => { for (const id of [...loaded.keys()]) unload(id) }

  async function fetchPackage (pairing, { id, sha256 }) {
    const file = path.join(dir, `${id}.kna`)
    const matches = data => crypto.createHash('sha256').update(data).digest('hex') === sha256
    try { const cached = fs.readFileSync(file); if (matches(cached)) return cached } catch (_) {}
    const data = await http(pairing, `/api/addons/${id}/package`)
    if (!matches(data)) throw new Error('The add-on did not arrive complete')
    try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, data) } catch (_) {}
    return data
  }

  async function activate (pairing, offer, keys, until) {
    const key = openKey(offer.key, keys, offer.id)
    let pack
    try { pack = read(await fetchPackage(pairing, offer), key) } finally { key.fill(0) }
    if (pack.id !== offer.id || pack.version !== offer.version) throw new Error('Wrong add-on package')
    if (keyOf(getPairing()) !== pairedTo) return
    unload(offer.id)
    const entry = { version: pack.version, title: pack.title, html: pack.html, icon: pack.icon, until }
    entry.host = makeHost(entry, { id: pack.id, allowed: () => now() < entry.until })
    try {
      const module = { exports: {} }
      load(pack.code)(module, module.exports)
      entry.addon = module.exports.activate(entry.host.api)
    } catch (err) { entry.host.dispose(); throw err }
    loaded.set(offer.id, entry)
    onChange()
  }

  async function check () {
    const pairing = getPairing()
    if (keyOf(pairing) !== pairedTo) { unloadAll(); pairedTo = keyOf(pairing) }
    if (!pairedTo) return RENEW_MS
    const asked = askedAt = now(); const keys = createKeyPair()
    let answer
    try { answer = await http(pairing, '/api/addons/session', { key: keys.publicKey }) } catch (err) {
      if ([401, 403, 404].includes(err.status)) { unloadAll(); return RENEW_MS } // not offered to this account
      return RETRY_MS // server or Discord unreachable: the lease runs out by itself
    }
    if (keyOf(getPairing()) !== pairedTo) return 0
    const offers = (Array.isArray(answer && answer.addons) ? answer.addons : []).filter(a => a && ID.test(a.id) && /^[0-9a-f]{64}$/.test(a.sha256) && a.key).slice(0, 8)
    const until = asked + Math.min(MAX_LEASE_MS, Math.max(0, Number(answer.expiresIn) || 0) * 1000)
    for (const id of [...loaded.keys()]) if (!offers.some(o => o.id === id)) unload(id)
    let wait = RENEW_MS
    for (const offer of offers) {
      const entry = loaded.get(offer.id)
      if (entry) { entry.until = until; try { entry.addon.lease() } catch (_) {} }
      if (entry && entry.version === offer.version) continue
      try { await activate(pairing, offer, keys, until) } catch (_) { console.warn('[addons] an add-on could not be loaded'); wait = RETRY_MS }
    }
    return wait
  }

  function refresh () {
    if (checking) { again = true; return checking }
    clearTimer(timer)
    checking = check().catch(() => RETRY_MS).then(wait => {
      checking = null
      if (again || !wait) { again = false; return refresh() }
      timer = setTimer(refresh, wait)
      if (timer && timer.unref) timer.unref()
    })
    return checking
  }

  return {
    refresh,
    // Someone is looking at the list: ask now instead of at the next 10-minute check.
    look: () => now() - askedAt < LOOK_MS ? checking : refresh(),
    list: () => [...loaded].map(([id, e]) => ({ id, title: e.title, icon: e.icon })),
    // Places one add-on on the app's page ({ x, y, width, height }) and takes the others off; null: none.
    show (id, bounds, look) { for (const [name, e] of loaded) e.host.place(name === id ? bounds : null, look) },
    // Pairing removed or app closing.
    stop () { clearTimer(timer); timer = null; unloadAll() }
  }
}

module.exports = { createAddonHost, request }
