'use strict'
// HUD synced lyrics: LRC parsing, current line, position estimate and caching.
const test = require('node:test')
const assert = require('node:assert/strict')
const { parseLrc, lineAt, positionNow, fetchLyrics, _cache } = require('../modules/media/lyrics')

test('LRC lines are parsed, multi-stamped lines expanded and sorted', () => {
  const lines = parseLrc('[ar:Someone]\n[00:12.50]Second\n[00:05]First\n[00:30.1][01:00.25]Chorus\nno stamp')
  assert.deepEqual(lines, [
    { t: 5000, text: 'First' }, { t: 12500, text: 'Second' }, { t: 30100, text: 'Chorus' }, { t: 60250, text: 'Chorus' }
  ])
  assert.deepEqual(lineAt(lines, 0), { current: '', next: 'First' })
  assert.deepEqual(lineAt(lines, 13000), { current: 'Second', next: 'Chorus' })
  assert.deepEqual(lineAt(lines, 99999), { current: 'Chorus', next: '' })
  assert.deepEqual(lineAt([], 5), { current: '', next: '' })
})

test('position advances only while playing and stops at the track end', () => {
  assert.equal(positionNow({ progressMs: 1000, status: 'Playing', fetchedAt: 500 }, 3000), 3500)
  assert.equal(positionNow({ progressMs: 1000, status: 'Paused', fetchedAt: 0 }, 2500), 1000)
  assert.equal(positionNow({ progressMs: 1000, durationMs: 2000, status: 'Playing', fetchedAt: 500 }, 9000), 2000)
})

test('lookups send artist/title/duration once per track; misses are cached, errors are not', async () => {
  _cache.clear()
  const calls = []
  const get = async (_url, opts) => { calls.push(opts.params); return opts.params.track_name === 'Missing' ? { data: { statusCode: 404 } } : { data: { syncedLyrics: '[00:01.00]Hi', plainLyrics: 'Hi' } } }
  const media = { artist: 'A', title: 'Song', durationMs: 181400 }
  const r = await fetchLyrics(media, { get })
  assert.deepEqual(r.lines, [{ t: 1000, text: 'Hi' }])
  await fetchLyrics(media, { get })
  assert.deepEqual(calls, [{ artist_name: 'A', track_name: 'Song', duration: 181 }], 'second call served from cache')
  assert.equal(await fetchLyrics({ artist: 'A', title: 'Missing' }, { get }), null)
  let failing = 0
  const broken = async () => { failing++; throw new Error('offline') }
  await fetchLyrics({ artist: 'B', title: 'Net' }, { get: broken })
  await fetchLyrics({ artist: 'B', title: 'Net' }, { get: broken })
  assert.equal(failing, 2, 'network errors retried')
  assert.equal(await fetchLyrics({ title: 'no artist' }, { get }), null)
})
