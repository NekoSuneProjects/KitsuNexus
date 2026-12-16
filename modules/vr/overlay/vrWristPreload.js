'use strict'
// Bridge for the VR wrist bar (vrWrist.html). Only these calls reach the main
// process, and vrPanelManager.handleWristAction only accepts them from the wrist page.
const { contextBridge, ipcRenderer } = require('electron')
let clockSync = null
try { clockSync = require('../../time/clockSync') } catch (_) {}
if (clockSync) {
  ipcRenderer.invoke('time:osClock').then(info => { if (info) clockSync.setOsClock(info) }).catch(() => {})
  ipcRenderer.invoke('getSetting', 'clock.overrideTimeZone', '').then(tz => clockSync.setOverrideTimeZone(tz)).catch(() => {})
}
contextBridge.exposeInMainWorld('kitsunexusWrist', {
  formatTime: () => clockSync ? clockSync.formatTime(new Date(), { hour: '2-digit', minute: '2-digit' }) : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  // Same as in hudPreload.js: the phrases of the app's language, now and after it changes.
  onPhrases: callback => {
    const load = () => ipcRenderer.invoke('getSetting', 'uiLanguage', 'en').then(lang => ipcRenderer.invoke('i18n:phrases', lang)).then(callback).catch(() => {})
    ipcRenderer.on('i18n:changed', load)
    load()
  },
  action: request => ipcRenderer.invoke('vr:wrist-action', request),
  onState: callback => { if (typeof callback === 'function') ipcRenderer.on('vr:wrist-state', (_event, state) => callback(state)) },
  onData: callback => { if (typeof callback === 'function') ipcRenderer.on('kitsunexus:hud-data', (_event, data) => callback(data)) }
})
