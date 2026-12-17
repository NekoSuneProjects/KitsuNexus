'use strict'
// Bridge for an add-on's own page: one call, one listener. addonWindow.js only answers the
// page it made itself.
const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('addon', {
  call: (name, value) => ipcRenderer.invoke('addons:call', String(name), value),
  onState: callback => { if (typeof callback === 'function') ipcRenderer.on('addons:state', (_event, state) => callback(state)) }
})
