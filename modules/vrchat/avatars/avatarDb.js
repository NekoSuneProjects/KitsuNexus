// modules/vrchat/avatars/avatarDb.js
// Avatar search across public avatar databases. A source is only data: a URL template with
// {query} and {page} that answers in JSON (avtrdb's or VRCX's format), never code. Nothing is
// sent to a source the user hasn't ticked. Requests to one site are spaced out, repeated
// searches come from memory, and a site that says "slow down" is left alone for a while.
// MAIN process.

const axios = require('../../diagnostics/lazyAxios')

// firstPage: how the site counts. paged: false = everything arrives in one answer.
const DEFAULT_PROVIDERS = [
  { id: 'avtrdb', name: 'avtrdb', site: 'https://avtrdb.com', url: 'https://api.avtrdb.com/v2/avatar/search?query={query}&page={page}&page_size=30', firstPage: 0, paged: true, size: 30 },
  { id: 'vrcdb', name: 'VRCDB', site: 'https://vrcdb.com', url: 'https://vrcx.vrcdb.com/avatars/Avatar/VRCX?search={query}', paged: false },
  { id: 'paw', name: 'Paw API', site: 'https://paw-api.amelia.fun', url: 'https://paw-api.amelia.fun/vrcx_search?search={query}', paged: false },
  { id: 'nekosune', name: 'NekoSuneVR Avatar Search', site: 'https://vrcavatarsearch.nekosunevr.co.uk', url: 'https://vrcavatarsearch.nekosunevr.co.uk/vrcx_search?search={query}', paged: false }
]
const GAP_MS = 1500
const CACHE_MS = 5 * 60000
const CACHE_MAX = 40
const MAX_RESULTS = 1000
const text = (v, max = 200) => typeof v === 'string' ? v.slice(0, max) : ''

// '' when the address can be used, else what is wrong with it.
function providerProblem (url) {
  if (!String(url).includes('{query}')) return 'The address needs {query} where the search words go'
  let u
  try { u = new URL(String(url).replace('{query}', 'x').replace('{page}', '1')) } catch (_) { return 'That is not a web address' }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)
  if (u.protocol !== 'https:' && !(local && u.protocol === 'http:')) return 'The address must start with https://'
  if (u.username || u.password) return 'Leave user names and passwords out of the address'
  return ''
}

function platformsOf (a) {
  const out = new Set()
  const add = v => {
    const s = String(v).toLowerCase()
    if (['pc', 'standalonewindows', 'windows'].includes(s)) out.add('pc')
    else if (['android', 'quest'].includes(s)) out.add('android')
    else if (s === 'ios') out.add('ios')
  }
  for (const list of [a.compatibility, a.platforms]) if (Array.isArray(list)) list.forEach(add)
  if (Array.isArray(a.unityPackages)) a.unityPackages.forEach(p => add(p && p.platform))
  const perf = a.performance
  if (perf && typeof perf === 'object') for (const p of ['pc', 'android', 'ios']) if (perf[`${p}_rating`] && perf[`${p}_rating`] !== 'None') out.add(p)
  return [...out]
}

// Handles avtrdb / VRCX / generic shapes. Avatars marked private or hidden are left out.
function extractAvatars (data) {
  let arr = []
  if (Array.isArray(data)) arr = data
  else if (data && typeof data === 'object') arr = ['avatars', 'results', 'data', 'docs', 'items'].map(k => data[k]).find(Array.isArray) || []
  return arr.filter(a => a && typeof a === 'object' && !/^(private|hidden)$/i.test(String(a.releaseStatus || ''))).slice(0, MAX_RESULTS).map(a => {
    const author = a.author && typeof a.author === 'object' ? a.author : null
    const perf = a.performance && typeof a.performance === 'object' ? a.performance : {}
    return {
      id: String(a.vrc_id || a.avatarId || a.AvatarId || a.avatar_id || a.id || ''),
      name: text(a.name || a.avatarName || a.avatar_name || a.Name) || 'Avatar',
      image: text(a.thumbnail_url || a.thumbnailImageUrl || a.image_url || a.imageUrl || a.image || a.Thumbnail || a.thumbnail || a.iconUrl, 1000),
      author: text(a.author_name || a.authorName || a.AuthorName || (author ? author.name : a.author)),
      authorId: text(a.author_id || a.authorId || (author && (author.vrc_id || author.id))),
      description: text(a.description, 600),
      platforms: platformsOf(a),
      rating: { pc: text(perf.pc_rating), android: text(perf.android_rating) },
      updatedAt: text(a.updated_at || a.updatedAt, 40)
    }
  }).filter(a => /^avtr_[0-9a-zA-Z-]{8,}$/.test(a.id))
}

// One entry per avatar: the first source's details, with gaps filled from the others.
function mergeAvatars (lists) {
  const byId = new Map()
  for (const { source, avatars } of lists) {
    for (const a of avatars) {
      const seen = byId.get(a.id)
      if (!seen) { byId.set(a.id, { ...a, rating: { ...a.rating }, sources: [source] }); continue }
      if (!seen.sources.includes(source)) seen.sources.push(source)
      if (seen.name === 'Avatar') seen.name = a.name
      for (const k of ['image', 'author', 'authorId', 'description', 'updatedAt']) if (!seen[k]) seen[k] = a[k]
      for (const k of ['pc', 'android']) if (!seen.rating[k]) seen.rating[k] = a.rating[k]
      seen.platforms = [...new Set([...seen.platforms, ...a.platforms])]
    }
  }
  return [...byId.values()]
}

function createAvatarSearch ({ http = axios, now = Date.now, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
  const hosts = new Map() // host -> { queue, last, until }
  const cache = new Map()

  async function ask (provider, query, page) {
    const problem = providerProblem(provider.url)
    if (problem) return { ok: false, error: problem }
    const url = provider.url.replace('{query}', () => encodeURIComponent(query)).replace('{page}', String(page - 1 + (provider.firstPage ?? 1)))
    const hit = cache.get(url)
    if (hit && now() - hit.at < CACHE_MS) return hit.result
    const host = new URL(url).host
    const state = hosts.get(host) || { queue: Promise.resolve(), last: 0, until: 0 }
    hosts.set(host, state)
    const run = state.queue.then(async () => {
      if (now() < state.until) return { ok: false, error: `asked us to slow down, try again in ${Math.ceil((state.until - now()) / 1000)} s` }
      const wait = state.last + GAP_MS - now()
      if (wait > 0) await sleep(wait)
      state.last = now()
      try {
        const res = await http.get(url, { validateStatus: () => true, timeout: 15000, maxContentLength: 20e6, headers: { 'User-Agent': require('../../diagnostics/userAgent').USER_AGENT } })
        if (res.status === 429 || res.status === 503) {
          const seconds = Number(res.headers && res.headers['retry-after'])
          state.until = now() + Math.min(600, Math.max(10, Number.isFinite(seconds) ? seconds : 60)) * 1000
          return { ok: false, error: 'asked us to slow down' }
        }
        if (res.status !== 200) return { ok: false, error: 'HTTP ' + res.status }
        const avatars = extractAvatars(res.data)
        const result = { ok: true, avatars, more: provider.paged !== false && avatars.length >= (provider.size || 1) }
        cache.set(url, { at: now(), result })
        if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value)
        return result
      } catch (err) { return { ok: false, error: err.message } }
    })
    state.queue = run
    return run
  }

  // Asks every given source at once. One failing source doesn't hide the others' results.
  async function search (providers, query, page = 1) {
    const q = String(query || '').trim().slice(0, 200)
    const n = Math.max(1, Math.floor(Number(page) || 1))
    if (!q) return { ok: false, error: 'Type something to search for' }
    const use = providers.filter(p => n === 1 || p.paged !== false)
    if (!providers.length) return { ok: false, error: 'Tick at least one source' }
    const answers = await Promise.all(use.map(async p => ({ source: p.name, ...await ask(p, q, n) })))
    const good = answers.filter(a => a.ok)
    return {
      ok: true,
      avatars: mergeAvatars(good),
      more: good.some(a => a.more),
      counts: good.map(a => ({ source: a.source, count: a.avatars.length })),
      failed: answers.filter(a => !a.ok).map(a => ({ source: a.source, error: a.error }))
    }
  }
  return { search }
}

// The user's own sources (settings "avatarProviders"), checked, with a stable id.
function customProviders (saved) {
  return (Array.isArray(saved) ? saved : []).filter(p => p && typeof p.url === 'string' && !providerProblem(p.url))
    .map(p => ({ id: 'custom:' + p.url, name: text(p.name, 80) || 'custom', url: p.url, custom: true, paged: p.url.includes('{page}') }))
}

module.exports = { createAvatarSearch, customProviders, providerProblem, extractAvatars, mergeAvatars, DEFAULT_PROVIDERS }
