'use strict'
// The main window runs without Node: its modules are served to it, and Node work goes
// through two fixed preload objects.
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const vm = require('vm')
const { buildScript, collect } = require('../modules/security/pageModules')
const { createPageHost } = require('../modules/security/pageHost')
const bytes = require('../modules/ui/bytes')
const { KatOscText } = require('../modules/vrchat/osc/katOscText')
const { AvatarScalingController } = require('../modules/vrchat/osc/avatarScaling')
const { createFrameModes } = require('../modules/vr/handsFrame/frameModes')

const ROOT = path.join(__dirname, '..')
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8')

test('the window has no Node, the page has no inline code, and the preload has no free-form channel', () => {
  const main = read('main.js')
  const win = main.slice(main.indexOf('function createWindow'), main.indexOf("mainWindow.loadFile('index.html')"))
  assert.match(win, /contextIsolation: true/)
  assert.match(win, /nodeIntegration: false/)
  const html = read('index.html')
  assert.match(html, /Content-Security-Policy" content="script-src 'self' kn-module:;/)
  for (const tag of html.match(/<script\b[^>]*>/g)) assert.match(tag, / src="/)
  for (const file of ['index.html', 'renderer.js']) assert.doesNotMatch(read(file), /<[a-z][^<>\n]*\son[a-z]+="/i, `${file} has an on…= attribute, which the script policy blocks`)
  assert.doesNotMatch(read('preload.js'), /\(channel, \.\.\.args\)|window\.electronAPI\s*=/)
})

test('every page module loads without Node', () => {
  const { links, modules } = collect(ROOT)
  assert.ok(Object.keys(links).length > 25)
  assert.ok(![...modules.keys()].some(id => id === 'main.js' || id === 'settings.js'))
  const window = { electronHost: { tzdata: '2025c' } }
  const context = vm.createContext({ window, console, Intl, URL, setTimeout, clearTimeout, setInterval, clearInterval, atob, btoa, localStorage: { getItem: () => null, setItem () {} } })
  context.window.window = context.window
  vm.runInContext(buildScript(ROOT), context, { filename: 'modules.js' })
  // Loading (not just bundling) proves no module needs fs, dgram or Buffer up front.
  for (const request of Object.keys(links)) assert.ok(window.require(request), request)
  assert.throws(() => window.require('fs'), /not available/)
  assert.throws(() => window.require('./main.js'), /not available/)
  assert.throws(() => window.require('constructor'), /not available/)
})

test('a module script reads the same when a file contains </script> or template text', () => {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'kn-pm-'))
  try {
    fs.writeFileSync(path.join(dir, 'renderer.js'), "require('./a')\n// require('./missing-in-text\n")
    fs.writeFileSync(path.join(dir, 'a.js'), "module.exports = { text: '</script>${x}', b: require('./b') }")
    fs.writeFileSync(path.join(dir, 'b.js'), "const a = require('./a'); module.exports = () => a.text")
    const window = {}
    vm.runInNewContext(buildScript(dir), { window })
    assert.equal(window.require('./a').text, '</script>${x}')
    assert.equal(typeof window.require('./a').b, 'function') // a require loop still resolves
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})

test('the preload helpers refuse odd input', () => {
  const zooms = []
  const host = createPageHost({ webFrame: { setZoomFactor: f => zooms.push(f), clearCache () {} }, webUtils: { getPathForFile: () => 'x' } })
  host.setZoomFactor(50); host.setZoomFactor('abc'); host.setZoomFactor(1.25)
  assert.deepEqual(zooms, [1.25])
  assert.equal(host.evaluateMath('2^10'), '1024')
  assert.throws(() => host.evaluateMath('import({}, {})'))
  assert.equal(host.osc.katSyncParams('../../secrets'), 0)
  assert.equal(host.osc.sendTo('/x', [], { port: 99999 }), undefined)
})

test('KAT text and avatar scaling send through the preload without a socket', () => {
  const sent = []
  const send = (address, args, target) => sent.push([address, args[0].value, target])
  const kat = new KatOscText({ send, detectSyncParams: () => 4, oscPort: 9100, extraOscTargets: [{ host: '10.0.0.2', port: 9200 }] })
  assert.equal(kat.client, null)
  assert.equal(kat.detectSyncParamsFromAvatarConfig('avtr_1'), 4)
  kat.sendPointer(1); kat.close()
  assert.deepEqual(sent.slice(0, 2), [
    ['/avatar/parameters/KAT_Pointer', 1, { host: '127.0.0.1', port: 9100 }],
    ['/avatar/parameters/KAT_Pointer', 1, { host: '10.0.0.2', port: 9200 }]
  ])
  sent.length = 0
  const scaling = new AvatarScalingController({ send, oscPort: 9100, scale: 2 })
  scaling.start(); scaling.close()
  assert.deepEqual(sent.map(s => s[1]), [true, 2, 0.1, 100])
})

test('base64 and hex match Node', () => {
  const data = Uint8Array.from({ length: 100000 }, (_, i) => (i * 31) & 255)
  const node = Buffer.from(data)
  assert.equal(bytes.toBase64(data), node.toString('base64'))
  assert.equal(bytes.toBase64(data.buffer), node.toString('base64'))
  assert.equal(bytes.toHex(data.subarray(3, 9)), node.subarray(3, 9).toString('hex'))
  assert.deepEqual(Buffer.from(bytes.fromBase64(node.toString('base64'))), node)
  assert.deepEqual([...bytes.fromHex('ba2000')], [0xba, 0x20, 0])
})

test('a framed picture is handed to the main process by kind and name, never by path', async () => {
  const saved = []
  const modes = createFrameModes({ savePicture: async (folder, name, png) => { saved.push([folder, name, png.length]) }, copyImage: async () => false, now: () => new Date(2026, 0, 2, 3, 4, 5) })
  const card = await modes.handle('photo', { png: new Uint8Array(4), dataUrl: 'data:,' }, {})
  await modes.handle('vrchatPhotos', { png: new Uint8Array(4), dataUrl: 'data:,' }, {})
  assert.deepEqual(saved, [['frames', 'KitsuNexus_Frame_2026-01-02_03-04-05.png', 4], ['vrchat', 'KitsuNexus_Frame_2026-01-02_03-04-05.png', 4]])
  assert.equal(card.detail, 'It could not be copied to your clipboard.')
})
