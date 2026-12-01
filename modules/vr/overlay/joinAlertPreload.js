'use strict'
const { ipcRenderer } = require('electron')
ipcRenderer.once('join-alert:show', (_, alert) => {
  for (const key of ['title', 'name', 'detail']) document.getElementById(key).textContent = String(alert[key] || '')
  // KitsuNexus safety alerts are colour-coded: critical (red) / high (orange).
  if (['critical', 'high'].includes(alert.severity)) document.body.dataset.severity = alert.severity
  document.body.classList.add('shown')
  document.getElementById('sound').play().catch(error => console.warn('[Join alert] Audio:', error.message))
})
