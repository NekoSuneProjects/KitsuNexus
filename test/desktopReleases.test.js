'use strict'
// Homepage download channels: newest Stable and newest Nightly (pre-release) from GitHub.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('path')
const ejs = require('ejs')
const desktop = require('../src/routes/desktop')

const gh = (v, prerelease = false, extra = {}) => ({
  tag_name: `v${v}`, prerelease, draft: false, published_at: '2026-12-01T19:09:57Z',
  html_url: `https://github.com/NekoSuneProjects/KitsuNexus/releases/tag/v${v}`,
  assets: [
    { name: `KitsuNexus-Setup-${v}-x64.exe`, size: 736402047, browser_download_url: `https://github.com/NekoSuneProjects/KitsuNexus/releases/download/v${v}/KitsuNexus-Setup-${v}-x64.exe` },
    { name: `KitsuNexus-${v}-x86_64.AppImage`, size: 604283264, browser_download_url: `https://github.com/NekoSuneProjects/KitsuNexus/releases/download/v${v}/KitsuNexus-${v}-x86_64.AppImage` },
    { name: `com.nekosuneprojects.kitsunexus.tracking-${v}.zip`, size: 1, browser_download_url: `https://github.com/NekoSuneProjects/KitsuNexus/releases/download/v${v}/x.zip` }
  ],
  ...extra
})

test('version order: nightly builds sort before their release', () => {
  const order = ['1.0.85', '1.0.86-nightly.2', '1.0.86-nightly.10', '1.0.86', '1.0.87-nightly.1']
  for (let i = 0; i < order.length - 1; i++) assert.equal(desktop.compareVersions(order[i], order[i + 1]), -1)
})

test('picks newest stable and newest nightly; drafts ignored; only official downloads', () => {
  const evil = gh('1.0.87-nightly.3', true, { assets: [{ name: 'KitsuNexus-Setup-1.0.87-nightly.3-x64.exe', size: 1, browser_download_url: 'https://evil.example/setup.exe' }] })
  const c = desktop.pickChannels([gh('1.0.84'), gh('1.0.85'), gh('1.0.86-nightly.2', true), evil, gh('1.0.90', false, { draft: true })])
  assert.equal(c.stable.version, '1.0.85')
  assert.equal(c.nightly.version, '1.0.87-nightly.3')
  assert.deepEqual(c.nightly.downloads, [], 'non-GitHub download dropped')
  assert.deepEqual(c.stable.downloads.map(d => d.key), ['windowsSetup', 'linuxX64'], 'Unity tool zip is not offered as the app')
  assert.equal(c.nightly.olderThanStable, false)
  assert.equal(desktop.pickChannels([gh('1.0.85'), gh('1.0.85-nightly.4', true)]).nightly.olderThanStable, true)
})

test('homepage renders both cards with versions, dates and the nightly warning', async () => {
  const channels = desktop.pickChannels([gh('1.0.85'), gh('1.0.86-nightly.1', true)])
  const html = await ejs.renderFile(path.join(__dirname, '..', 'views', 'home.ejs'), { channels, releaseAge: () => '15 hours ago (1 Dec 2026)' })
  assert.match(html, /v1\.0\.85/)
  assert.match(html, /v1\.0\.86-nightly\.1/)
  assert.match(html, /Expect issues, bugs/)
  assert.match(html, /Updated 15 hours ago/)
  assert.match(html, /href="#download"/)
  const none = await ejs.renderFile(path.join(__dirname, '..', 'views', 'home.ejs'), { channels: null, releaseAge: () => '' })
  assert.match(none, /github\.com\/NekoSuneProjects\/KitsuNexus\/releases"/, 'falls back to the releases page when GitHub is unreachable')
  assert.doesNotMatch(none, /download-card/)
})

test('/api/desktop/releases data comes from one cached GitHub call', async () => {
  desktop._resetChannels()
  let calls = 0
  const fetchImpl = async () => { calls++; return { ok: true, json: async () => [gh('1.0.85')] } }
  await desktop.releaseChannels(fetchImpl)
  await desktop.releaseChannels(fetchImpl)
  assert.equal(calls, 1)
  desktop._resetChannels()
})
