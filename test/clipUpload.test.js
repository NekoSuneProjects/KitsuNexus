'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const C = require('../modules/vrchat/assistant/clipUpload')

let ffmpegPath = null
try { ffmpegPath = require('ffmpeg-static'); if (!fs.existsSync(ffmpegPath)) ffmpegPath = null } catch (_) {}

test('clip plan: fits the limit, drops quality first, then length', () => {
  const short = C.planClip(30, 9.8e6)
  assert.equal(short.height, 720); assert.equal(short.cut, false)
  const five = C.planClip(300, 9.8e6)
  assert.equal(five.cut, false); assert.ok(five.video >= 150)
  const long = C.planClip(3600, 9.8e6)
  assert.equal(long.cut, true); assert.ok(long.keep < 600)
  for (const p of [short, five, long]) assert.ok((p.video + p.audio) * 1000 / 8 * p.keep <= 9.8e6)
})

test('clip duration is read from ffmpeg output', () => {
  assert.equal(C.parseDuration('  Duration: 01:02:03.50, start'), 3723.5)
  assert.equal(C.parseDuration('no such file'), 0)
})

test('small clip is sent as it is; non-https webhooks refused', async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kn-clip-')), 'a.mp4')
  fs.writeFileSync(file, Buffer.alloc(1000))
  const sent = []
  const fetchFn = async (url, o) => { sent.push(o.body.get('file').size); return { ok: true, status: 200 } }
  await C.uploadClip({ file, webhook: 'https://discord.com/api/webhooks/1/x', minutes: 2, ffmpegPath, fetchFn })
  assert.deepEqual(sent, [1000])
  await assert.rejects(C.uploadClip({ file, webhook: 'http://example.com', ffmpegPath, fetchFn }), /https/)
  fs.rmSync(path.dirname(file), { recursive: true, force: true })
})

test('a clip over the limit is shrunk with the real ffmpeg, the original is untouched', { skip: !ffmpegPath }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kn-clip-'))
  const file = path.join(dir, 'big.mp4')
  execFileSync(ffmpegPath, ['-y', '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=30:duration=20', '-f', 'lavfi', '-i', 'sine=duration=20', '-c:v', 'libx264', '-preset', 'ultrafast', '-b:v', '4000k', '-c:a', 'aac', file], { stdio: 'ignore' })
  const before = fs.statSync(file).size
  const limit = 1e6
  assert.ok(before > limit)
  const sent = []
  const fetchFn = async (url, o) => { sent.push({ size: o.body.get('file').size, note: o.body.get('content') }); return url.includes('other') && sent.length === 1 ? { ok: false, status: 413 } : { ok: true, status: 200 } }
  await C.uploadClip({ file, webhook: 'https://discord.com/api/webhooks/1/x', minutes: 1, ffmpegPath, limit, fetchFn })
  assert.equal(sent.length, 1, 'Discord never gets the oversized file')
  assert.ok(sent[0].size > 10000 && sent[0].size <= limit, String(sent[0].size))
  assert.match(sent[0].note, /fit the upload limit/)
  assert.equal(fs.statSync(file).size, before)
  sent.length = 0
  await C.uploadClip({ file, webhook: 'https://other.example/hook', minutes: 1, ffmpegPath, limit, fetchFn })
  assert.equal(sent.length, 2, 'others get the original, then the small one after a 413')
  assert.ok(sent[0].size === before && sent[1].size <= limit)
  // Very tight limit: only the end of the clip is kept.
  const small = await C.shrinkClip(file, ffmpegPath, 200000)
  assert.equal(small.cut, true)
  assert.ok(fs.statSync(small.file).size <= 200000)
  await C.removeShrunk(small.file)
  assert.equal(fs.existsSync(small.file), false)
  fs.rmSync(dir, { recursive: true, force: true })
})
