'use strict'
const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('translateOverlay', {
  reportRects: list => ipcRenderer.send('translate-overlay:rects', list),
  onLabels: callback => { if (typeof callback === 'function') ipcRenderer.on('translate-overlay:labels', (_e, data) => callback(data)) }
})
