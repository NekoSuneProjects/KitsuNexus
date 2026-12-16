'use strict'
// The only thing a custom widget gets from KitsuNexus: kitsunexus.onData(data => …).
const { contextBridge, ipcRenderer } = require('electron')
// WebRTC doesn't go through the request filter, so it's taken away. This file also runs in every
// frame the page makes (nodeIntegrationInSubFrames), or an empty iframe would bring it back.
contextBridge.executeInMainWorld({
  func: () => { for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'RTCDataChannel', 'WebTransport']) { delete window[name]; Object.defineProperty(window, name, { value: undefined }) } }
})
let latest = null
const listeners = []
ipcRenderer.on('kitsunexus:widget-data', (_event, data) => { latest = data; for (const fn of listeners) { try { fn(data) } catch (err) { console.error(err) } } })
contextBridge.exposeInMainWorld('kitsunexus', {
  onData: fn => { if (typeof fn !== 'function' || listeners.length >= 20) return; listeners.push(fn); if (latest) fn(latest) }
})
