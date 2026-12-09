'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { check, cmp, newestRelease } = require('../modules/integrations/maintenance/updater')

const asset = v => ({ name: `KitsuNexus-Setup-${v}.exe`, browser_download_url: `https://github.com/NekoSuneProjects/KitsuNexus/releases/download/v${v}/KitsuNexus-Setup-${v}.exe`, size: 1, digest: '' })
const rel = (v, prerelease = false, extra = {}) => ({ tag_name: `v${v}`, prerelease, draft: false, html_url: `https://github.com/NekoSuneProjects/KitsuNexus/releases/tag/v${v}`, body: 'notes', assets: [asset(v)], ...extra })

function http (releases, latest) {
  return {
    get: async url => {
      if (url.includes('/api/desktop/updates/latest')) throw new Error('server offline')
      if (url.endsWith('/releases/latest')) return { data: latest }
      if (url.includes('/releases?per_page=')) return { data: releases }
      throw new Error('unexpected ' + url)
    }
  }
}

test('semver ordering: nightly builds sort before their release', () => {
  const order = ['1.0.85', '1.0.86-nightly.1', '1.0.86-nightly.2', '1.0.86-nightly.10', '1.0.86', '1.0.87-beta', '1.0.87-nightly.1', '1.0.87', '1.0.100']
  for (let i = 0; i < order.length - 1; i++) assert.equal(cmp(order[i], order[i + 1]), -1, `${order[i]} < ${order[i + 1]}`)
  assert.equal(cmp('v1.0.86', '1.0.86'), 0)
  assert.equal(newestRelease([rel('1.0.86'), rel('1.0.87-nightly.2', true), rel('1.0.88', false, { draft: true })]).tag_name, 'v1.0.87-nightly.2', 'drafts ignored')
})

test('stable channel ignores pre-releases; both channels are reported', async () => {
  const list = [rel('1.0.87-nightly.2', true), rel('1.0.86'), rel('1.0.85')]
  const r = await check('1.0.85', '', http(list, rel('1.0.86')), { channel: 'stable', includeChannels: true })
  assert.equal(r.ok, true)
  assert.equal(r.latest, '1.0.86')
  assert.equal(r.available, true)
  assert.equal(r.latestIsNightly, false)
  assert.deepEqual(r.channels, { stable: '1.0.86', nightly: '1.0.87-nightly.2' })
})

test('nightly channel picks the newest pre-release, or a newer stable release', async () => {
  let r = await check('1.0.86', '', http([rel('1.0.87-nightly.2', true), rel('1.0.87-nightly.1', true), rel('1.0.86')], rel('1.0.86')), { channel: 'nightly' })
  assert.equal(r.latest, '1.0.87-nightly.2')
  assert.equal(r.available, true)
  assert.equal(r.latestIsNightly, true)
  assert.match(r.updateAssetUrl, /v1\.0\.87-nightly\.2\/KitsuNexus-Setup-1\.0\.87-nightly\.2\.exe$/)
  // A stable 1.0.87 replaces the 1.0.87 nightlies for nightly users too.
  r = await check('1.0.87-nightly.2', '', http([rel('1.0.87'), rel('1.0.87-nightly.2', true)], rel('1.0.87')), { channel: 'nightly' })
  assert.equal(r.latest, '1.0.87')
  assert.equal(r.available, true)
})

test('a nightly user switched back to stable is not offered an older stable build', async () => {
  const r = await check('1.0.87-nightly.2', '', http([rel('1.0.87-nightly.2', true), rel('1.0.86')], rel('1.0.86')), { channel: 'stable' })
  assert.equal(r.available, false)
  assert.equal(r.currentIsNightly, true)
})

test('nightly channel without the release list reports an error instead of guessing', async () => {
  const broken = { get: async () => { throw new Error('offline') } }
  const r = await check('1.0.86', '', broken, { channel: 'nightly' })
  assert.equal(r.ok, false)
  assert.match(r.error, /release list/)
})
