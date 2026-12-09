'use strict'
// Bridge for the controller simulator window (vrSimulator.html). The main process
// only accepts 'vr:sim' from this window (vrOverlayController.handleSim).
const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('kitsunexusSim', {
  send: request => ipcRenderer.invoke('vr:sim', request),
  onState: callback => { if (typeof callback === 'function') ipcRenderer.on('vr:sim-state', (_event, state) => callback(state)) }
})
