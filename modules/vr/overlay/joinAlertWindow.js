'use strict'

const path = require('path')
const { BrowserWindow, screen } = require('electron')
const DURATION_MS = 20000
let window = null
let timer = null
let queue = []
let gameReader = null
let activeAlert = null
// The VR overlay mirrors whichever alert this window is showing (vrPanelManager.showAlert),
// so desktop and headset always agree on the queue, priority and 20 s timing.
const listeners = new Set()
let translate = text => text // main.js: modules/i18n/alertText.js
function setTranslator (fn) { translate = fn }
function emit (payload) { for (const cb of listeners) { try { cb(payload) } catch (error) { console.warn('[Join alert] Listener:', error.message) } } }
function onAlert (cb) { listeners.add(cb); return () => listeners.delete(cb) }

function next () {
  if (window) return
  let alert
  while ((alert = queue.shift())) {
    if (!alert.isCurrent || alert.isCurrent()) break
  }
  if (!alert) return
  activeAlert = alert
  let area
  try {
    if (process.platform === 'win32') {
      gameReader ||= require('./gameWindow').createReader()
      const rect = gameReader([], true)
      if (rect) area = screen.screenToDipRect(null, rect)
    }
  } catch (error) { console.warn('[Join alert] Game bounds:', error.message) }
  area ||= screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
  const width = Math.min(560, area.width)
  const height = Math.min(210, area.height)
  const win = window = new BrowserWindow({
    x: Math.round(area.x + (area.width - width) / 2), y: Math.round(area.y + (area.height - height) / 2),
    width, height, frame: false, transparent: true, resizable: false, movable: false,
    focusable: false, skipTaskbar: true, hasShadow: false, alwaysOnTop: true, show: false,
    webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true,
      backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required', preload: path.join(__dirname, 'joinAlertPreload.js') }
  })
  let closing = false
  win.on('close', () => { closing = true })
  win.setAlwaysOnTop(true, 'screen-saver')
  win.setIgnoreMouseEvents(true)
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', event => event.preventDefault())
  win.once('ready-to-show', () => {
    if (win.isDestroyed()) return
    if (alert.isCurrent && !alert.isCurrent()) { win.close(); return }
    win.showInactive()
    const payload = { kind: alert.kind || '', title: translate(alert.title), name: translate(alert.name), detail: translate(alert.detail), severity: alert.severity || '', footer: translate('Closes automatically after 20 seconds') }
    win.webContents.send('join-alert:show', payload)
    emit(payload)
    timer = setTimeout(() => { if (!win.isDestroyed()) win.close() }, DURATION_MS)
  })
  win.on('closed', () => {
    clearTimeout(timer); timer = null
    window = null
    activeAlert = null
    emit(null)
    next()
  })
  win.loadFile(path.join(__dirname, 'joinAlert.html')).catch(error => {
    if (closing || win.isDestroyed()) return // A priority alert can replace a loading notice.
    console.warn('[Join alert] Load failed:', error.message)
    win.close()
  })
}

function show (alert) {
  if (alert.priority) {
    queue.unshift(alert); queue = queue.slice(0, 80)
    if (window && !window.isDestroyed()) { window.close(); return }
  } else if (queue.length < 80) queue.push(alert)
  next()
}
function dismiss (kind) {
  queue = queue.filter(alert => alert.kind !== kind)
  if (activeAlert?.kind === kind && window && !window.isDestroyed()) window.close()
}
function clear () { queue = []; clearTimeout(timer); timer = null; if (window && !window.isDestroyed()) window.close() }
module.exports = { show, clear, dismiss, onAlert, setTranslator, DURATION_MS }
