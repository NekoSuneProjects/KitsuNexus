'use strict'
// Bridge for an add-on's own window: one call, one listener. addonHost.js only answers the
// window it opened itself.
const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('addon', {
  call: (name, value) => ipcRenderer.invoke('addons:call', String(name), value),
  onState: callback => { if (typeof callback === 'function') ipcRenderer.on('addons:state', (_event, state) => callback(state)) }
})
