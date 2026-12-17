'use strict'

// What an add-on can reach in the app: its own page inside the main window, its encrypted settings, live events,
// keyboard shortcuts and the Stop button on the VR wrist bar. MAIN process.
const path = require('path')
const { createAddonStore } = require('./addonStore')

// The app's colours as CSS for an add-on's page. Only plain colours get through.
const COLOURS = ['bg', 'bg2', 'panel', 'panel2', 'border', 'text', 'muted', 'accent', 'accent2', 'good', 'bad']
function themeCss (look) {
  const set = COLOURS.filter(k => /^#[0-9a-f]{3,8}$/i.test(String(look?.[k]))).map(k => `--${k}:${look[k]}`)
  return set.length ? `html:root{${set.join(';')};color-scheme:${look.light === true ? 'light' : 'dark'}}` : ''
}

function createAddonHostFactory ({ WebContentsView, getWindow, session, safeStorage, globalShortcut, dir, events, sendParam, setWristStop, normalizeAccelerator, version }) {
  const byContents = new Map() // webContents -> handler
  const stops = new Map() // add-on id -> what the wrist bar's Stop button does for it
  function useWristStop (id, callback) {
    if (callback) stops.set(id, callback); else stops.delete(id)
    setWristStop(stops.size ? () => { for (const stop of stops.values()) { try { stop() } catch (_) {} } } : null)
  }

  // Add-ons may share a shortcut: it then calls all of them.
  const keys = new Map() // accelerator -> Map(add-on id -> callback)
  function takeKey (accelerator, id, callback) {
    let users = keys.get(accelerator)
    if (!users) {
      users = new Map()
      const pressed = () => { for (const fn of [...users.values()]) { try { fn() } catch (_) {} } }
      let ok = false
      try { ok = globalShortcut.register(accelerator, pressed) && globalShortcut.isRegistered(accelerator) } catch (_) {}
      if (!ok) return false
      keys.set(accelerator, users)
    }
    users.set(id, callback)
    return true
  }
  function freeKey (accelerator, id) {
    const users = keys.get(accelerator)
    if (!users || !users.delete(id) || users.size) return
    keys.delete(accelerator); globalShortcut.unregister(accelerator)
  }

  // While an add-on that asked to be hidden shows, the app is black in screenshots, streams and recordings.
  const hiding = new Set()
  function protect (id, on) {
    if (on) hiding.add(id); else hiding.delete(id)
    const window = getWindow()
    if (window && !window.isDestroyed()) window.setContentProtection(hiding.size > 0)
  }

  function makeHost (entry, { id, allowed }) {
    let view = null
    let parent = null // the window it is on now
    let hidden = false
    let css = ''
    let cssKey = null
    let handler = () => null
    const cleanups = []
    const shortcuts = new Set()

    function create () {
      const ses = session.fromPartition(`kn-addon-${id}`) // no "persist:": kept in memory only
      ses.webRequest.onBeforeRequest((details, done) => done({ cancel: !details.url.startsWith('data:') }))
      ses.setPermissionRequestHandler((_wc, _permission, done) => done(false))
      ses.setPermissionCheckHandler(() => false)
      view = new WebContentsView({ webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false, devTools: false, spellcheck: false, preload: path.join(__dirname, 'addonPreload.js') } })
      view.setBackgroundColor('#0f1712')
      const wc = view.webContents
      wc.setWindowOpenHandler(() => ({ action: 'deny' }))
      for (const name of ['will-navigate', 'will-redirect', 'will-attach-webview']) wc.on(name, event => event.preventDefault())
      byContents.set(wc, (name, value) => handler(name, value))
      wc.once('render-process-gone', () => { if (view && view.webContents === wc) remove() }) // made anew when shown again
      wc.once('destroyed', () => byContents.delete(wc))
      wc.loadURL('data:text/html;charset=utf-8;base64,' + Buffer.from(entry.html).toString('base64'))
    }
    // Same colours as the app, also after the theme was changed.
    function paint (next = css) {
      if (next === css && cssKey) return
      css = next
      const old = cssKey
      cssKey = view.webContents.insertCSS(css).catch(() => '')
      if (old) old.then(key => key && view && view.webContents.removeInsertedCSS(key)).catch(() => {})
    }
    function detach () {
      if (!parent) return
      try { if (!parent.isDestroyed()) parent.contentView.removeChildView(view) } catch (_) {}
      parent = null
      protect(id, false)
    }
    function remove () {
      if (!view) return
      detach()
      const wc = view.webContents
      view = null; cssKey = null
      byContents.delete(wc)
      try { if (!wc.isDestroyed()) wc.close() } catch (_) {}
    }
    // bounds: where on the page, in its own pixels. null takes it off; it keeps running.
    function place (bounds, look) {
      const window = getWindow()
      const b = bounds && Object.fromEntries(['x', 'y', 'width', 'height'].map(k => [k, Number(bounds[k])]))
      if (!window || window.isDestroyed() || !b || !Object.values(b).every(Number.isFinite) || b.width < 1 || b.height < 1) return detach()
      if (!view) { create(); view.webContents.once('dom-ready', () => { css = themeCss(look); cssKey = null; paint() }) } else if (cssKey) paint(themeCss(look))
      const zoom = window.webContents.getZoomFactor()
      view.setBounds(Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Math.round(v * zoom)])))
      if (parent === window) return
      detach()
      protect(id, hidden) // first black, then visible
      window.contentView.addChildView(view)
      parent = window
      view.webContents.setZoomFactor(zoom)
      view.webContents.focus()
    }

    const api = {
      version,
      allowed,
      store: createAddonStore({ safeStorage, dir, id }),
      onCall: fn => { handler = fn },
      sendState: state => { if (view && !view.webContents.isDestroyed()) view.webContents.send('addons:state', state) },
      // callback('osc' | 'heart' | 'round', data)
      onEvent: (kinds, callback) => { const off = events.subscribe(kinds, callback); cleanups.push(off); return off },
      // Sets a parameter of the user's own avatar, and nothing else in VRChat.
      sendOsc (name, value) {
        if (!allowed() || !/^[\w/ .-]{1,120}$/.test(name) || !(typeof value === 'boolean' || Number.isFinite(value))) return
        try { sendParam(name, value) } catch (_) {}
      },
      // true only when Windows really gave us the shortcut
      setShortcut (keys, callback) {
        let accelerator
        try { accelerator = normalizeAccelerator(keys) } catch (err) { return { ok: false, error: err.message } }
        if (shortcuts.has(accelerator)) return { ok: true, accelerator }
        if (!takeKey(accelerator, id, callback)) return { ok: false, error: 'Another program already uses that shortcut' }
        for (const old of shortcuts) freeKey(old, id)
        shortcuts.clear(); shortcuts.add(accelerator)
        return { ok: true, accelerator }
      },
      setHidden (on) { hidden = on === true; protect(id, hidden && !!parent) },
      setWristStop: callback => useWristStop(id, callback)
    }
    return {
      api,
      place,
      dispose () {
        for (const off of cleanups.splice(0)) { try { off() } catch (_) {} }
        for (const s of shortcuts) freeKey(s, id)
        shortcuts.clear(); useWristStop(id, null)
        remove()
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

module.exports = { themeCss, createAddonHostFactory, createAddonEvents }
