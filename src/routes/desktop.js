const express = require('express')
const config = require('../config')

const router = express.Router()
const RELEASE_API = 'https://api.github.com/repos/NekoSuneProjects/KitsuNexus/releases/latest'
const CACHE_MS = 5 * 60 * 1000
let cachedRelease = null
let cacheUntil = 0
let pending = null

// Only publish desktop settings; Discord OAuth secrets, bot tokens and server
// credentials must never be included in this unauthenticated response.
router.get('/api/desktop/config', (req, res) => {
  res.set('Cache-Control', 'public, max-age=60')
  res.json({ ok: true, discordAppId: config.discordRichPresenceAppId })
})

async function latestRelease () {
  if (cachedRelease && Date.now() < cacheUntil) return cachedRelease
  if (!pending) {
    pending = (async () => {
      const response = await fetch(RELEASE_API, {
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'KitsuNexus-Server' },
        signal: AbortSignal.timeout(10000)
      })
      if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}`)
      const data = await response.json()
      if (!data || typeof data.tag_name !== 'string' || !Array.isArray(data.assets)) {
        throw new Error('GitHub returned an invalid release')
      }
      const release = {
        tag_name: data.tag_name,
        name: data.name,
        body: String(data.body || '').slice(0, 4000),
        html_url: data.html_url,
        assets: data.assets.slice(0, 100).map(asset => ({
          name: asset.name,
          browser_download_url: asset.browser_download_url,
          size: asset.size,
          digest: asset.digest || ''
        }))
      }
      cachedRelease = release
      cacheUntil = Date.now() + CACHE_MS
      return release
    })().finally(() => { pending = null })
  }
  return pending
}

// The desktop checks this endpoint first; updates still download from verified
// official GitHub release URLs via its separate updater helper.
router.get('/api/desktop/updates/latest', async (req, res) => {
  try {
    const release = await latestRelease()
    res.set('Cache-Control', 'public, max-age=60')
    res.json({ ok: true, release })
  } catch (err) {
    console.warn('[desktop updates]', err.message)
    res.status(503).json({ ok: false, error: 'Could not retrieve the latest release' })
  }
})

// ---- Download channels for the homepage: newest Stable and newest Nightly (pre-release) ----
const RELEASES_API = 'https://api.github.com/repos/NekoSuneProjects/KitsuNexus/releases?per_page=30'
const CHANNELS_CACHE_MS = 10 * 60 * 1000
const OFFICIAL_DOWNLOAD = /^https:\/\/github\.com\/NekoSuneProjects\/KitsuNexus\/releases\/download\/[^/]+\/[^/]+$/
const OFFICIAL_PAGE = /^https:\/\/github\.com\/NekoSuneProjects\/KitsuNexus\/releases(?:\/tag\/[^/?#]+)?\/?$/
let channelsCache = null
let channelsUntil = 0
let channelsPending = null

// Semver-style order (same as the desktop updater): 1.0.87-nightly.2 < 1.0.87 < 1.0.88-nightly.1.
function parseVersion (v) {
  const s = String(v || '').trim().replace(/^v/i, '').split('+')[0]
  const dash = s.indexOf('-')
  return { core: (dash < 0 ? s : s.slice(0, dash)).split('.').map(n => parseInt(n, 10) || 0), pre: dash < 0 ? [] : s.slice(dash + 1).split('.').filter(Boolean) }
}
function compareVersions (a, b) {
  const pa = parseVersion(a); const pb = parseVersion(b)
  for (let i = 0; i < Math.max(pa.core.length, pb.core.length, 3); i++) {
    const d = (pa.core[i] || 0) - (pb.core[i] || 0)
    if (d) return d > 0 ? 1 : -1
  }
  if (!pa.pre.length || !pb.pre.length) return pa.pre.length === pb.pre.length ? 0 : (pa.pre.length ? -1 : 1)
  for (let i = 0; i < Math.max(pa.pre.length, pb.pre.length); i++) {
    const x = pa.pre[i]; const y = pb.pre[i]
    if (x === undefined) return -1
    if (y === undefined) return 1
    const nx = /^\d+$/.test(x); const ny = /^\d+$/.test(y)
    if (nx && ny) { const d = Number(x) - Number(y); if (d) return d > 0 ? 1 : -1; continue }
    if (nx !== ny) return nx ? -1 : 1
    if (x !== y) return x < y ? -1 : 1
  }
  return 0
}

// The installers people actually want, by platform (KitsuNexus-Setup-1.0.85-x64.exe, …).
const DOWNLOADS = [
  ['windowsSetup', 'Windows installer', /^KitsuNexus-Setup-.*\.exe$/i],
  ['windowsPortable', 'Windows portable', /^KitsuNexus-Portable-.*\.exe$/i],
  ['windowsZip', 'Windows .zip', /^KitsuNexus-.*-x64\.zip$/i],
  ['linuxX64', 'Linux x64 AppImage', /^KitsuNexus-.*-x86_64\.AppImage$/i],
  ['linuxArm64', 'Linux arm64 AppImage', /^KitsuNexus-.*-arm64\.AppImage$/i]
]
function summarizeRelease (r) {
  if (!r) return null
  const assets = Array.isArray(r.assets) ? r.assets : []
  const downloads = []
  for (const [key, label, re] of DOWNLOADS) {
    const a = assets.find(x => x && re.test(String(x.name || '')) && OFFICIAL_DOWNLOAD.test(String(x.browser_download_url || '')))
    if (a) downloads.push({ key, label, url: a.browser_download_url, sizeMb: Math.round((Number(a.size) || 0) / 1048576) })
  }
  return {
    version: String(r.tag_name).replace(/^v/i, ''),
    publishedAt: r.published_at || r.created_at || null,
    url: OFFICIAL_PAGE.test(String(r.html_url || '')) ? r.html_url : 'https://github.com/NekoSuneProjects/KitsuNexus/releases',
    downloads
  }
}
function pickChannels (releases) {
  let stable = null; let nightly = null
  for (const r of Array.isArray(releases) ? releases : []) {
    if (!r || r.draft || typeof r.tag_name !== 'string') continue
    if (r.prerelease) { if (!nightly || compareVersions(r.tag_name, nightly.tag_name) > 0) nightly = r } else if (!stable || compareVersions(r.tag_name, stable.tag_name) > 0) stable = r
  }
  const s = summarizeRelease(stable)
  const n = summarizeRelease(nightly)
  // A nightly older than the current stable is stale: point people at stable instead.
  if (n && s) n.olderThanStable = compareVersions(n.version, s.version) < 0
  return { stable: s, nightly: n, fetchedAt: new Date().toISOString() }
}
async function releaseChannels (fetchImpl = fetch) {
  if (channelsCache && Date.now() < channelsUntil) return channelsCache
  if (!channelsPending) {
    channelsPending = (async () => {
      const response = await fetchImpl(RELEASES_API, {
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'KitsuNexus-Server' },
        signal: AbortSignal.timeout(10000)
      })
      if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}`)
      channelsCache = pickChannels(await response.json())
      channelsUntil = Date.now() + CHANNELS_CACHE_MS
      return channelsCache
    })().finally(() => { channelsPending = null })
  }
  return channelsPending
}

// Same data for anything that wants it (the homepage renders it server-side).
router.get('/api/desktop/releases', async (req, res) => {
  try {
    res.set('Cache-Control', 'public, max-age=60')
    res.json({ ok: true, ...(await releaseChannels()) })
  } catch (err) {
    console.warn('[desktop releases]', err.message)
    res.status(503).json({ ok: false, error: 'Could not retrieve releases' })
  }
})

module.exports = router
module.exports.releaseChannels = releaseChannels
module.exports.pickChannels = pickChannels
module.exports.compareVersions = compareVersions
module.exports._resetChannels = () => { channelsCache = null; channelsUntil = 0 }
