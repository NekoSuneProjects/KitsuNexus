'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { EventEmitter } = require('node:events')
const { normalizeAccelerator, resolveHotkeys, changeHotkey, label, DEFAULTS } = require('../modules/vr/overlay/hudHotkeys')
const { sessionInfo, trackInfo } = require('../modules/vr/overlay/hudData')

test('shortcuts are tidied, and ones that would break typing or Windows are refused', () => {
  assert.equal(normalizeAccelerator('shift+ctrl+f9'), 'CommandOrControl+Shift+F9')
  assert.equal(normalizeAccelerator('Win+Alt+m'), 'Alt+Super+M')
  assert.equal(normalizeAccelerator('F8'), 'F8')
  assert.equal(normalizeAccelerator('Ctrl+num5'), 'CommandOrControl+num5')
  assert.equal(label('CommandOrControl+Shift+F9'), 'Ctrl + Shift + F9')
  for (const bad of ['', 'Ctrl', 'W', 'Shift+W', 'Ctrl+A+B', 'Alt+F4', 'Ctrl+C', 'Ctrl+Quote', 'Ctrl+F25']) assert.throws(() => normalizeAccelerator(bad), undefined, bad)
})

test('saved shortcuts: defaults, cleared, broken and duplicate entries', () => {
  assert.equal(resolveHotkeys().interact, DEFAULTS.interact)
  assert.equal(resolveHotkeys({ interact: '' }).interact, '')
  assert.equal(resolveHotkeys({ interact: 'W' }).interact, DEFAULTS.interact)
  const dup = resolveHotkeys({ 'widget:music': 'Ctrl+Shift+F9' })
  assert.equal(dup.interact, DEFAULTS.interact); assert.equal(dup['widget:music'], '')
  assert.throws(() => changeHotkey({}, 'widget:music', 'Ctrl+Shift+F9'), /Already used/)
  assert.throws(() => changeHotkey({}, 'nope', 'F8'), /Unknown/)
  assert.throws(() => changeHotkey({}, 'recover', 'Ctrl+Alt+F9'), /always/)
  assert.equal(changeHotkey({}, 'recover', '').recover, '')
})

test('session tile data comes from the local world state', () => {
  assert.deepEqual(sessionInfo({ inWorld: false, worldName: 'old' }), { inWorld: false })
  const s = sessionInfo({ inWorld: true, worldId: 'wrld_4a65ba53-d8df-40a7-b67d-30c63bff0e95', instanceId: '1~hidden(usr_x)~region(eu)', worldName: 'Pug', players: ['a', 'b'], instanceJoins: 3, instanceLeaves: 1, instancePeak: 5, instanceJoinedAt: 1000 })
  assert.deepEqual(s, { inWorld: true, world: 'Pug', type: 'Friends+', region: 'Europe', players: 2, joins: 3, leaves: 1, peak: 5, joinedAt: 1000 })
  assert.ok(!JSON.stringify(s).includes('usr_'))
  assert.equal(sessionInfo({ inWorld: true, worldId: 'wrld_1', instanceId: '2' }).region, 'US West')
})

test('track data is null when nothing plays and never carries the artwork', () => {
  for (const none of [null, 'text', { found: false, title: 'x' }, { found: true }]) assert.equal(trackInfo(none), null)
  const t = trackInfo({ found: true, title: 'A', artist: 'B', status: 'Playing', durationMs: 2000, progressMs: NaN, image: 'data:big' })
  assert.equal(t.progressMs, 0); assert.equal(t.durationMs, 2000); assert.equal(t.image, undefined)
})

// hudWindow.js in a fake Electron, with a shortcut registry that behaves like the real one.
function load (dir, taken = []) {
  const windows = []; const shortcuts = new Map()
  class Window extends EventEmitter {
    constructor (o) { super(); this.bounds = { x: o.x, y: o.y, width: o.width, height: o.height }; this.webContents = new EventEmitter(); this.webContents.sent = []; this.webContents.send = (...a) => this.webContents.sent.push(a); this.webContents.isDestroyed = () => false; windows.push(this) }
    isDestroyed () { return !!this.destroyed }
    getBounds () { return { ...this.bounds } }
    setBounds (b) { this.bounds = { ...b } }
    loadFile (_f, { query }) { this.query = query }
    setOpacity (v) { this.opacity = v }
    getNativeWindowHandle () { return Buffer.alloc(8) }
    isVisible () { return !!this.visible }
    showInactive () { this.visible = true }
    show () { this.visible = true }
    hide () { this.visible = false }
    close () { this.destroyed = true; this.emit('closed') }
  }
  for (const m of ['setMenuBarVisibility', 'setIgnoreMouseEvents', 'setFocusable', 'setAlwaysOnTop', 'focus']) Window.prototype[m] = () => {}
  const area = { x: 0, y: 0, width: 1920, height: 1080 }
  const screen = new EventEmitter(); screen.getPrimaryDisplay = () => ({ workArea: area }); screen.getAllDisplays = () => [{ workArea: area }]; screen.screenToDipRect = (_, b) => b
  const globalShortcut = {
    register: (k, fn) => { if (taken.includes(k) || shortcuts.has(k)) return false; shortcuts.set(k, fn); return true },
    unregister: k => shortcuts.delete(k)
  }
  const electron = { BrowserWindow: Window, screen, app: { getPath: () => dir }, globalShortcut, ipcMain: { handle () {} } }
  const context = { module: { exports: {} }, process: { platform: 'win32' }, Buffer, console: { ...console, warn () {} }, __dirname: dir, setInterval: () => ({ unref () {} }), clearInterval () {}, setTimeout: () => ({ unref () {} }), require: n => n === 'electron' ? electron : n === './gameWindow' ? { createReader: () => () => area } : require(n) }
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../modules/vr/overlay/hudWindow.js'), 'utf8'), context)
  return { api: context.module.exports, windows, shortcuts }
}
const tmp = t => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kitsu-hudset-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir }

test('changing shortcuts swaps them live; only show/hide stays while the HUD is closed', t => {
  const { api, shortcuts } = load(tmp(t))
  let toggled = 0
  api.setHotkeys(resolveHotkeys({ toggleHud: 'F7', 'widget:music': 'F8' }), { onToggle: () => toggled++ })
  assert.deepEqual([...shortcuts.keys()], ['F7'])
  shortcuts.get('F7')(); assert.equal(toggled, 1)
  api.showDesktop()
  assert.deepEqual([...shortcuts.keys()].sort(), ['CommandOrControl+Alt+F9', 'CommandOrControl+Shift+F10', 'CommandOrControl+Shift+F9', 'F7', 'F8'])
  api.setHotkeys(resolveHotkeys({ toggleHud: 'F7', interact: 'F6' }))
  assert.ok(shortcuts.has('F6')); assert.ok(!shortcuts.has('F8')); assert.ok(!shortcuts.has('CommandOrControl+Shift+F9'))
  api.hideDesktop()
  assert.deepEqual([...shortcuts.keys()], ['F7'])
})

test('a shortcut held by another program is reported, not silently lost', t => {
  const { api } = load(tmp(t), ['F8'])
  api.setHotkeys(resolveHotkeys({ 'widget:music': 'F8' })); api.showDesktop()
  assert.deepEqual([...api.state().hotkeyProblems], ['widget:music'])
})

test('widget shortcut and settings open and close pop-outs; opacity survives a restart', t => {
  const dir = tmp(t)
  let h = load(dir)
  h.api.setWidget('heart', { open: true, opacity: 0.4 }) // HUD still closed
  h.api.setHotkeys(resolveHotkeys({ 'widget:music': 'F8' })); h.api.showDesktop()
  assert.equal(h.windows.find(w => w.query.widget === 'heart').opacity, 0.4)
  h.shortcuts.get('F8')()
  assert.equal(h.api.widgetList().find(w => w.id === 'music').open, true)
  h.shortcuts.get('F8')()
  assert.equal(h.api.widgetList().find(w => w.id === 'music').open, false)
  assert.equal(h.api.setWidget('nope', { open: true }).ok, false)
  h.api.hideDesktop()
  h = load(dir)
  const heart = h.api.widgetList().find(w => w.id === 'heart')
  assert.equal(heart.open, true); assert.equal(heart.opacity, 0.4)
})
