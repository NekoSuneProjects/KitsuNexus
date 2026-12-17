'use strict'

// What an add-on can reach in the app: its own window, its encrypted settings, live events,
// keyboard shortcuts and the Stop button on the VR wrist bar. MAIN process.
const path = require('path')
const { createAddonStore } = require('./addonStore')

function createAddonHostFactory ({ BrowserWindow, session, safeStorage, globalShortcut, dir, icon, events, setWristStop, normalizeAccelerator, version }) {
  const byContents = new Map() // webContents -> handler
  const stops = new Map() // add-on id -> what the wrist bar's Stop button does for it
  function useWristStop (id, callback) {
    if (callback) stops.set(id, callback); else stops.delete(id)
    setWristStop(stops.size ? () => { for (const stop of stops.values()) { try { stop() } catch (_) {} } } : null)
  }

  function makeHost (entry, { id, allowed }) {
    let window = null
    let handler = () => null
    const cleanups = []
    const shortcuts = new Set()

    function open () {
      if (window && !window.isDestroyed()) { window.show(); window.focus(); return }
      const ses = session.fromPartition(`kn-addon-${id}`) // no "persist:": kept in memory only
      ses.webRequest.onBeforeRequest((details, done) => done({ cancel: !details.url.startsWith('data:') }))
      ses.setPermissionRequestHandler((_wc, _permission, done) => done(false))
      ses.setPermissionCheckHandler(() => false)
      window = new BrowserWindow({
        width: 820,
        height: 860,
        minWidth: 520,
        title: 'KitsuNexus',
        icon,
        autoHideMenuBar: true,
        backgroundColor: '#0f1712',
        webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false, devTools: false, spellcheck: false, preload: path.join(__dirname, 'addonPreload.js') }
      })
      window.setContentProtection(true) // black in screenshots, streams and recordings
      window.removeMenu?.()
      const wc = window.webContents
      wc.setWindowOpenHandler(() => ({ action: 'deny' }))
      for (const name of ['will-navigate', 'will-redirect', 'will-attach-webview']) wc.on(name, event => event.preventDefault())
      window.on('page-title-updated', event => event.preventDefault())
      byContents.set(wc, (name, value) => handler(name, value))
      window.on('closed', () => { byContents.delete(wc); window = null })
      window.loadURL('data:text/html;charset=utf-8;base64,' + Buffer.from(entry.html).toString('base64'))
    }

    const api = {
      version,
      allowed,
      store: createAddonStore({ safeStorage, dir, id }),
      onCall: fn => { handler = fn },
      sendState: state => { if (window && !window.isDestroyed()) window.webContents.send('addons:state', state) },
      // callback('osc' | 'heart' | 'round', data)
      onEvent: (kinds, callback) => { const off = events.subscribe(kinds, callback); cleanups.push(off); return off },
      // true only when Windows really gave us the shortcut
      setShortcut (keys, callback) {
        let accelerator
        try { accelerator = normalizeAccelerator(keys) } catch (err) { return { ok: false, error: err.message } }
        if (shortcuts.has(accelerator)) return { ok: true, accelerator }
        let ok = false
        try { ok = globalShortcut.register(accelerator, callback) && globalShortcut.isRegistered(accelerator) } catch (_) {}
        if (!ok) return { ok: false, error: 'Another program already uses that shortcut' }
        for (const old of shortcuts) globalShortcut.unregister(old)
        shortcuts.clear(); shortcuts.add(accelerator)
        return { ok: true, accelerator }
      },
      setWristStop: callback => useWristStop(id, callback)
    }
    return {
      api,
      open,
      dispose () {
        for (const off of cleanups.splice(0)) { try { off() } catch (_) {} }
        for (const s of shortcuts) globalShortcut.unregister(s)
        shortcuts.clear(); useWristStop(id, null)
        if (window && !window.isDestroyed()) window.destroy()
      }
    }
  }

  async function handleCall (event, name, value) {
    const handler = byContents.get(event.sender)
    if (!handler || event.senderFrame !== event.sender.mainFrame) return { ok: false, error: 'Not allowed' }
    try { return await handler(String(name), value) } catch (_) { return { ok: false, error: 'That didn’t work. Please try again.' } }
  }
  return { makeHost, handleCall }
}

// Live events for add-ons. `demand` is told which kinds somebody listens to.
function createAddonEvents (demand = () => {}) {
  const listeners = new Set()
  const wanted = () => new Set([...listeners].flatMap(l => l.kinds))
  return {
    subscribe (kinds, callback) {
      const listener = { kinds: [...kinds], callback }
      listeners.add(listener); demand(wanted())
      return () => { if (listeners.delete(listener)) demand(wanted()) }
    },
    emit (kind, data) { for (const l of listeners) if (l.kinds.includes(kind)) { try { l.callback(kind, data) } catch (_) {} } }
  }
}

module.exports = { createAddonHostFactory, createAddonEvents }
