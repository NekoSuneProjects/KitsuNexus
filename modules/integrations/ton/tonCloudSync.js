'use strict'

// Optional backup of the Terrors of Nowhere data on the paired KitsuNexus server: board marks,
// save codes and played rounds. MAIN process; `store` is the app's side of it (main.js).
//
// Nothing here ever empties the cloud copy because the app is empty: only marks removed since the
// last sync are sent as removed, and a fresh app remembers no last sync. So it gets everything.
const crypto = require('node:crypto')

const CATEGORIES = ['achievements', 'items', 'rounds', 'terrors', 'locations']
const SAVES_REMEMBERED = 400
const hash = code => crypto.createHash('sha256').update(code).digest('hex').slice(0, 16)

function createTonCloudSync ({ settings, pairing, store, pushInParts, onUnpaired = () => {}, fetch: http = fetch, delay = 15000 }) {
  let running = null
  let timer = null
  const enabled = () => !!settings.get('tonCloud.enabled', false)
  // What this pairing has synced so far. A new pairing starts over.
  const load = key => { const s = settings.get('tonCloud.state', null); return s && s.key === key ? s : { key, marks: {}, sent: [], save: 0, round: 0, localRound: 0 } }

  async function call (p, route, body) {
    const res = await http(`${p.baseUrl}/api/ton/${route}`, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${p.token}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(30000) })
    return answer(res)
  }
  async function answer (res) {
    if (res.status === 401) throw Object.assign(new Error('Device was disconnected on the server - pair again.'), { unpaired: true })
    if (res.status === 404) throw new Error('outdated') // a server from before this feature
    if (!res.ok) throw new Error(`Server returned ${res.status}`)
    return res.json()
  }
  const send = async (p, route, name, items) => { if (items.length) await answer(await pushInParts(`${p.baseUrl}/api/ton/${route}`, { Authorization: `Bearer ${p.token}`, 'Content-Type': 'application/json' }, name, items)) }

  async function run () {
    const p = pairing()
    if (!p.baseUrl || !p.token) return { ok: false, error: 'Not connected to a server' }
    const state = load(p.key)
    const keep = () => {
      if (pairing().key !== p.key || cancelled) throw new Error('Cloud sync was changed. Please try again.')
      settings.set('tonCloud.state', state)
    }
    let pushed = 0; let pulled = 0

    await store.ready()
    const before = store.marks()
    const diff = (a, b) => Object.fromEntries(CATEGORIES.map(c => { const have = new Set(b[c] || []); return [c, (a[c] || []).filter(n => !have.has(n))] }))
    const size = d => CATEGORIES.reduce((n, c) => n + d[c].length, 0)
    const add = diff(before, state.marks); const remove = diff(state.marks, before)
    const { progress } = await call(p, 'progress', { add, remove })
    keep()
    // Compared with what was sent, so something unlocked meanwhile is kept and goes next time.
    const incoming = diff(progress, before)
    store.changeMarks(incoming, diff(before, progress))
    state.marks = Object.fromEntries(CATEGORIES.map(c => [c, progress[c] || []]))
    keep()
    pushed += size(add) + size(remove); pulled += size(incoming)

    const sent = new Set(state.sent)
    for (let more = true; more;) {
      const page = await call(p, `saves?after=${state.save}`)
      keep()
      pulled += store.addSaves(page.saves)
      for (const s of page.saves) { sent.add(hash(s.code)); state.save = s.id }
      more = page.more && page.saves.length > 0
    }
    const saves = store.saves().filter(s => !sent.has(hash(s.code)))
    await send(p, 'saves', 'saves', saves)
    for (const s of saves) sent.add(hash(s.code))
    state.sent = [...sent].slice(-SAVES_REMEMBERED)
    keep()
    pushed += saves.length

    const rounds = store.roundsAfter(state.localRound)
    await send(p, 'rounds', 'rounds', rounds.map(({ id, ...r }) => r))
    for (let more = true; more;) {
      const page = await call(p, `rounds?after=${state.round}`)
      keep()
      pulled += store.addRounds(page.rounds)
      if (page.rounds.length) state.round = page.rounds.at(-1).id
      more = page.more && page.rounds.length > 0
    }
    if (rounds.length) state.localRound = rounds.at(-1).id
    pushed += rounds.length
    state.at = Date.now()
    keep()
    return { ok: true, pushed, pulled }
  }

  let cancelled = false
  async function sync () {
    if (running) return running
    cancelled = false
    running = run().catch(err => {
      if (err.unpaired) onUnpaired()
      return { ok: false, error: err.name === 'TimeoutError' || err.message === 'fetch failed' ? 'Could not reach server.' : err.message }
    }).finally(() => { running = null })
    return running
  }
  function forget () { cancelled = true; settings.set('tonCloud.state', null) }
  async function settled () { cancelled = true; clearTimeout(timer); timer = null; if (running) await running }

  return {
    enabled,
    status: () => ({ enabled: enabled(), lastSyncAt: load(pairing().key).at || 0 }),
    setEnabled (on) { settings.set('tonCloud.enabled', !!on); if (!on) { cancelled = true; clearTimeout(timer); timer = null } },
    sync: () => sync(),
    // Something changed: sync soon, several changes together.
    touch () {
      if (!enabled() || timer) return
      timer = setTimeout(() => { timer = null; sync() }, delay)
      if (timer.unref) timer.unref()
    },
    // Forgets the last sync, so the cloud copy is fetched completely and nothing in it is removed.
    async restore () { await settled(); forget(); return sync() },
    // The user empties the app on purpose: stop, so that the cloud copy stays as it is.
    stopAndForget () { const was = enabled(); settings.set('tonCloud.enabled', false); clearTimeout(timer); timer = null; forget(); return was }
  }
}

module.exports = { createTonCloudSync, CATEGORIES }
