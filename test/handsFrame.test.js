'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const G = require('../modules/vr/handsFrame/frameGeometry')
const { matrixFromPose } = require('../modules/vr/overlay/vrLayout')

// A symmetric 90-degree view: tangents -1..1 both ways (OpenVR: top negative, bottom positive).
const PROJ = { left: -1, right: 1, top: -1, bottom: 1 }
const near = (a, b) => Math.abs(a - b) < 1e-9
const at = (x, y, z) => ({ valid: true, matrix: matrixFromPose([x, y, z]) })
const HMD = at(0, 1.6, 0)

test('projection: straight ahead is the centre; up-left is the top-left of the image', () => {
  const c = G.projectToImage([0, 0, -1], PROJ)
  assert.ok(near(c.x, 0.5) && near(c.y, 0.5))
  const ul = G.projectToImage([-0.5, 0.5, -1], PROJ)
  assert.ok(near(ul.x, 0.25) && near(ul.y, 0.25), JSON.stringify(ul))
  assert.equal(G.projectToImage([0, 0, 1], PROJ), null, 'behind the eye')
})

test('frame rect from two hands, and which hand is on top', () => {
  const f = G.frameRect(HMD.matrix, matrixFromPose([-0.2, 1.8, -0.4]), matrixFromPose([0.2, 1.4, -0.4]), PROJ)
  assert.ok(near(f.rect.x, 0.25) && near(f.rect.w, 0.5) && near(f.rect.y, 0.25) && near(f.rect.h, 0.5), JSON.stringify(f.rect))
  assert.equal(f.slot, 'leftTop')
  const g = G.frameRect(HMD.matrix, matrixFromPose([-0.2, 1.4, -0.4]), matrixFromPose([0.2, 1.8, -0.4]), PROJ)
  assert.equal(g.slot, 'rightTop')
  // The headset turned 90 degrees left: the same hands are now off to the side.
  const turned = matrixFromPose([0, 1.6, 0], [0, 90, 0])
  assert.equal(G.frameRect(turned, matrixFromPose([-0.2, 1.8, -0.4]), matrixFromPose([0.2, 1.4, -0.4]), PROJ), null)
  assert.equal(G.frameRect(HMD.matrix, matrixFromPose([-0.2, 1.8, -0.05]), matrixFromPose([0.2, 1.4, -0.4]), PROJ), null, 'hand too close')
  assert.equal(G.frameRect(HMD.matrix, matrixFromPose([0, 1.6, -0.4]), matrixFromPose([0.01, 1.61, -0.4]), PROJ), null, 'too small')
})

test('detector: hold both triggers to frame, release to capture the last good frame', () => {
  const d = G.createFrameDetector()
  const hands = { hmd: HMD, left: at(-0.2, 1.8, -0.4), right: at(0.2, 1.4, -0.4), projection: PROJ }
  assert.equal(d.update({ ...hands, triggers: { left: 1, right: 0.2 } }).state, 'idle', 'one trigger is not enough')
  const framing = d.update({ ...hands, triggers: { left: 1, right: 1 } })
  assert.equal(framing.state, 'framing'); assert.equal(framing.event, null)
  // a hand drifts out of view for one tick: keep the last good frame
  assert.equal(d.update({ ...hands, left: { valid: false }, triggers: { left: 1, right: 1 } }).state, 'framing')
  const shot = d.update({ ...hands, triggers: { left: 1, right: 0 } })
  assert.equal(shot.event, 'capture'); assert.equal(shot.slot, 'leftTop')
  assert.ok(near(shot.rect.w, 0.5))
  assert.equal(d.update({ ...hands, triggers: { left: 1, right: 0 } }).event, null, 'one capture per release')
})

test('eye rect maps onto the VRChat window with calibration, then to pixels', () => {
  const r = { x: 0.25, y: 0.25, w: 0.5, h: 0.5 }
  assert.deepEqual(G.eyeRectToWindow(r), r)
  const zoomed = G.eyeRectToWindow(r, { scale: 2 })
  assert.ok(near(zoomed.x, 0) && near(zoomed.w, 1))
  const shifted = G.eyeRectToWindow(r, { offsetX: 0.1 })
  assert.ok(near(shifted.x, 0.35))
  assert.deepEqual(G.pixelRect({ x: 0.25, y: 0.5, w: 0.5, h: 0.5 }, 1920, 1080), { x: 480, y: 540, width: 960, height: 540 })
  assert.deepEqual(G.pixelRect({ x: 0.99, y: 0.99, w: 0.5, h: 0.5 }, 100, 100), { x: 99, y: 99, width: 1, height: 1 }, 'never past the edge')
})

const path = require('path')
const os = require('os')
const fsReal = require('fs')
const M = require('../modules/vr/handsFrame/frameModes')

function modes (over = {}) {
  const log = []
  const dir = fsReal.mkdtempSync(path.join(os.tmpdir(), 'kn-frame-'))
  const m = M.createFrameModes({
    fs: fsReal, path, picturesDir: dir, now: () => new Date(2026, 11, 9, 20, 5, 7),
    copyImage: () => log.push('copyImage'), copyText: t => log.push(['copyText', t]),
    ocr: async () => ({ ok: true, text: '  こんにちは 世界 ' }), translate: async t => `Hello world`,
    sendChatbox: t => log.push(['chatbox', t]), askAi: async (img, q) => ({ ok: true, text: 'A fox avatar waving.' }),
    decodeQr: async () => 'https://example.com/x', postForm: async (url, png, name) => log.push(['post', url, name]),
    ...over
  })
  return { m, log, dir }
}
const SHOT = { png: Buffer.from('PNGDATA'), dataUrl: 'data:image/png;base64,AAA' }

test('settings: junk falls back to safe defaults; calibration clamped', () => {
  const s = M.normalizeFrameSettings({ leftTopMode: 'nuke', ocrLang: '../../x', calibration: { scale: 99, offsetX: -3 } })
  assert.equal(s.enabled, false); assert.equal(s.leftTopMode, 'photo'); assert.equal(s.ocrLang, 'eng')
  assert.deepEqual(s.calibration, { scale: 3, offsetX: -0.5, offsetY: 0 })
})

test('photo and VRChat-photos modes save PNGs to the right folders', async () => {
  const { m, log, dir } = modes()
  const a = await m.handle('photo', SHOT, {})
  assert.equal(a.name, 'KitsuNexus_Frame_2026-12-09_20-05-07.png')
  assert.equal(fsReal.readFileSync(path.join(dir, 'KitsuNexus', 'Frames', a.name), 'utf8'), 'PNGDATA')
  assert.ok(log.includes('copyImage'))
  const b = await m.handle('vrchatPhotos', SHOT, {})
  assert.ok(fsReal.existsSync(path.join(dir, 'VRChat', '2026-12', b.name)))
})

test('translate: OCR -> translation, chatbox only when switched on', async () => {
  const { m, log } = modes()
  const off = await m.handle('translate', SHOT, {})
  assert.equal(off.name, 'Hello world'); assert.equal(off.detail, 'こんにちは 世界')
  assert.ok(!log.some(e => e[0] === 'chatbox'))
  const on = await m.handle('translate', SHOT, { toChatbox: true })
  assert.match(on.title, /sent to chatbox/)
  assert.deepEqual(log.find(e => e[0] === 'chatbox'), ['chatbox', 'Hello world'])
  const none = await modes({ ocr: async () => ({ ok: true, text: '' }) }).m.handle('translate', SHOT, {})
  assert.match(none.title, /No text/)
})

test('QR: text copied, links never opened; AI and errors become readable cards', async () => {
  const { m, log } = modes()
  const q = await m.handle('qr', SHOT, {})
  assert.equal(q.name, 'https://example.com/x'); assert.match(q.detail, /not opened/)
  assert.deepEqual(log.find(e => e[0] === 'copyText'), ['copyText', 'https://example.com/x'])
  assert.equal((await m.handle('ai', SHOT, {})).name, 'A fox avatar waving.')
  const bad = await modes({ askAi: async () => ({ ok: false, error: 'model has no vision' }) }).m.handle('ai', SHOT, {})
  assert.match(bad.title, /could not answer/)
  const crash = await modes({ ocr: async () => { throw new Error('OCR engine missing') } }).m.handle('translate', SHOT, {})
  assert.match(crash.title, /Could not finish: Translate/); assert.equal(crash.name, 'OCR engine missing')
})

test('Discord: only real webhook URLs receive the picture', async () => {
  assert.equal(M.isDiscordWebhook('https://discord.com/api/webhooks/123/abc-DEF_9'), true)
  assert.equal(M.isDiscordWebhook('https://evil.example/api/webhooks/123/abc'), false)
  assert.equal(M.isDiscordWebhook('http://discord.com/api/webhooks/123/abc'), false)
  assert.equal(M.isDiscordWebhook('https://discord.com.evil.io/api/webhooks/1/a'), false)
  const { m, log } = modes()
  assert.match((await m.handle('discord', SHOT, { webhook: 'https://evil.example/x' })).title, /not set/)
  assert.equal(log.filter(e => e[0] === 'post').length, 0)
  await m.handle('discord', SHOT, { webhook: 'https://discord.com/api/webhooks/123/abc' })
  assert.deepEqual(log.find(e => e[0] === 'post'), ['post', 'https://discord.com/api/webhooks/123/abc', 'KitsuNexus_Frame_2026-12-09_20-05-07.png'])
})

const S = require('../modules/vr/handsFrame/handsFrameService')

test('outline image: coloured border, transparent middle', () => {
  const img = S.outlineImage(20, 10, [255, 0, 0], 2)
  assert.equal(img.length, 20 * 10 * 4)
  assert.deepEqual([...img.subarray(0, 4)], [255, 0, 0, 255], 'corner solid')
  const mid = (5 * 20 + 10) * 4
  assert.deepEqual([...img.subarray(mid, mid + 4)], [0, 0, 0, 0], 'centre see-through')
})

test('service: frame with the triggers, release -> buzz, capture, right mode; disabled -> nothing', async () => {
  const calls = []
  const pose = { 0: at(0, 1.6, 0), 3: at(-0.2, 1.8, -0.4), 4: at(0.2, 1.4, -0.4) }
  let trig = { 3: 1, 4: 1 }
  const api = {
    HMD_INDEX: 0,
    overlay: {
      create: () => { calls.push('create'); return 9n }, setSortOrder () {}, setImage: (h, b, w, ht) => calls.push(['raw', w, ht]),
      setWidth () {}, setTransformAbsolute: () => calls.push('place'), show: () => calls.push('show'), hide: () => calls.push('hide'), destroy: () => calls.push('destroy')
    },
    system: {
      controllerIndex: hand => hand === 'left' ? 3 : 4,
      projectionRaw: () => PROJ,
      poses: idx => Object.fromEntries(idx.map(i => [i, pose[i]])),
      trigger: i => trig[i],
      haptic: i => calls.push(['buzz', i])
    }
  }
  let settings = { enabled: true, leftTopMode: 'translate', rightTopMode: 'qr', calibration: { scale: 1, offsetX: 0, offsetY: 0 } }
  const shots = []
  const svc = S.createHandsFrameService({ api, getSettings: () => settings, capture: async toRect => ({ rect: toRect(1) }), sendShot: s => shots.push(s), setIntervalFn: () => 1, clearIntervalFn () {} })
  svc.tick()
  assert.ok(calls.includes('show'), 'outline visible while framing')
  trig = { 3: 1, 4: 0 }
  svc.tick()
  await new Promise(resolve => setImmediate(resolve))
  assert.ok(calls.some(c => c[0] === 'buzz' && c[1] === 3) && calls.some(c => c[0] === 'buzz' && c[1] === 4))
  assert.equal(shots.length, 1)
  assert.equal(shots[0].mode, 'translate', 'left hand on top -> left-top mode')
  assert.ok(Math.abs(shots[0].image.rect.w - 0.5) < 1e-9)
  assert.ok(calls.at(-1) === 'hide' || calls.includes('hide'))

  settings = { ...settings, enabled: false }
  trig = { 3: 1, 4: 1 }
  svc.tick(); trig = { 3: 0, 4: 0 }; svc.tick()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(shots.length, 1, 'switched off: no capture')
  svc.stop()
  assert.ok(calls.includes('destroy'))
})

test('QR: links open only when the setting is on, and only http(s)', async () => {
  const { createFrameModes, openableLink, normalizeFrameSettings } = require('../modules/vr/handsFrame/frameModes')
  assert.equal(normalizeFrameSettings({}).qrOpenLinks, false, 'off by default')
  assert.equal(openableLink('https://example.com/a?b=1'), 'https://example.com/a?b=1')
  assert.equal(openableLink('javascript:alert(1)'), null)
  assert.equal(openableLink('file:///C:/Windows'), null)
  assert.equal(openableLink('https://user:pw@example.com'), null, 'no credentials in links')
  assert.equal(openableLink('hello world'), null)
  let code = 'https://store.steampowered.com/app/1'
  const opened = []; const copied = []
  const m = createFrameModes({ fs: {}, path: require('path'), copyText: t => copied.push(t), decodeQr: async () => code, openLink: async url => { opened.push(url); return true } })
  const shot = { png: Buffer.alloc(0), dataUrl: 'data:image/png;base64,' }
  let card = await m.handle('qr', shot, normalizeFrameSettings({}))
  assert.deepEqual(opened, []); assert.match(card.detail, /not opened/)
  card = await m.handle('qr', shot, normalizeFrameSettings({ qrOpenLinks: true }))
  assert.deepEqual(opened, [code]); assert.match(card.title, /opened/)
  code = 'ms-settings:privacy'
  card = await m.handle('qr', shot, normalizeFrameSettings({ qrOpenLinks: true }))
  assert.equal(opened.length, 1, 'non-http scheme never opened'); assert.equal(copied.at(-1), code)
})

test('OCR prep: greyscale, stretched, light-on-dark inverted', () => {
  const { prepareForOcr } = require('../modules/vr/handsFrame/frameModes')
  // dark purple background with one light pixel of "text"
  const px = Buffer.from([40, 30, 60, 255, 40, 30, 60, 255, 40, 30, 60, 255, 230, 230, 240, 255])
  assert.equal(prepareForOcr(px), true)
  assert.deepEqual([px[0], px[12]], [255, 0], 'background white, text black')
  const light = Buffer.from([250, 250, 250, 255, 10, 10, 10, 255])
  assert.equal(prepareForOcr(light), false, 'already dark on light')
  assert.deepEqual([light[0], light[4]], [255, 0])
})

test('frame colours: only real colours are accepted; OCR trims the edge of larger pictures', () => {
  const s = M.normalizeFrameSettings({ leftColor: '#00FF88', rightColor: 'red; }' })
  assert.equal(s.leftColor, '#00ff88'); assert.equal(s.rightColor, M.DEFAULTS.rightColor)
  assert.deepEqual(M.trimForOcr(1000, 500), { x: 20, y: 10, width: 960, height: 480 })
  assert.deepEqual(M.trimForOcr(90, 500), { x: 0, y: 10, width: 90, height: 480 })
})

test('capture: falling back to the screen says why', async () => {
  const picture = { isEmpty: () => false, getSize: () => ({ width: 1920, height: 1080 }), crop: r => r }
  const screen = { getPrimaryDisplay: () => ({ id: 1, bounds: { x: 0, y: 0, width: 1920, height: 1080 } }), screenToDipRect: (w, r) => r }
  screen.getDisplayMatching = screen.getPrimaryDisplay
  const sources = windows => ({ getSources: async ({ types }) => types[0] === 'window' ? windows : [{ display_id: '1', thumbnail: picture }] })
  const win = { x: 0, y: 0, width: 1920, height: 1080, hwnd: 7, frame: { x: 0, y: 0, width: 1920, height: 1080 } }
  const rect = { x: 0.25, y: 0.25, w: 0.5, h: 0.5 }
  const shot = (windows, w) => S.captureVrchatRegion(rect, { desktopCapturer: sources(windows), screen, readGameWindow: () => w })
  assert.deepEqual(await shot([{ id: 'window:7:0', thumbnail: picture }], win).then(r => [r.foundVrchat, r.fallback]), [true, ''])
  assert.match((await shot([], win)).fallback, /did not list it/)
  assert.match((await shot([{ id: 'window:7:0', thumbnail: { isEmpty: () => true } }], win)).fallback, /empty picture/)
  const none = await shot([], null)
  assert.equal(none.foundVrchat, false); assert.match(none.fallback, /not found/)
})

test('crop follows the window shape: a widescreen window cuts off the top and bottom of the eye', () => {
  const near = (r, want) => { for (const k of Object.keys(want)) assert.ok(Math.abs(r[k] - want[k]) < 1e-9, `${k}: ${r[k]} instead of ${want[k]}`) }
  const r = { x: 0.4, y: 0.4, w: 0.2, h: 0.2 }
  near(G.eyeRectToWindow(r, {}, { eyeAspect: 1, windowAspect: 2 }), { x: 0.4, y: 0.3, w: 0.2, h: 0.4 })
  near(G.eyeRectToWindow(r, {}, { eyeAspect: 1, windowAspect: 0.5 }), { x: 0.3, y: 0.4, w: 0.4, h: 0.2 })
  near(G.eyeRectToWindow(r, {}, { eyeAspect: 1, windowAspect: NaN }), r) // window not found: whole screen
  near(G.eyeRectToWindow(r, {}, {}, 0.5), { x: 0.3, y: 0.3, w: 0.4, h: 0.4 })
  assert.equal(G.eyeRectToWindow({ x: 0.4, y: 0, w: 0.2, h: 0.1 }, {}, { eyeAspect: 1, windowAspect: 2 }).h, 0) // above the window
  assert.equal(G.eyeAspect({ left: -1, right: 1, top: -1.25, bottom: 0.75 }), 1)
})
