// modules/oauth/providers/discordIdentity.js
// "Log in with Discord" for the official KitsuNexus backend features (Activity status push,
// official shared bot). This app never talks to Discord's token endpoint or holds a client
// secret: the backend does the code->token exchange and hands back only its own short-lived
// session token.
//
// Flow: a login window opens <backend>/oauth2/discord/authorize -> the user approves on
// Discord's own page -> Discord redirects to the BACKEND's registered callback -> the backend
// redirects this window to CALLBACK with its session token in the query string.
//
// That last address is never opened. The redirect is read from this login window itself and
// cancelled. (It used to be a small web server on this PC, which accepted a token from any
// program or web page that called it, so someone could log you in to THEIR account.)
// The backend's side is unchanged: it still redirects to the same address.

const { BrowserWindow } = require('electron')

const CALLBACK = 'http://localhost:3737/oauth2/discord/callback'

// null when `url` is not our callback, otherwise { sessionToken } or { error }.
function readCallback (url) {
  let u
  try { u = new URL(url) } catch (_) { return null }
  if (u.origin + u.pathname !== CALLBACK) return null
  const sessionToken = u.searchParams.get('token')
  if (sessionToken) return { sessionToken }
  return { error: u.searchParams.get('error_description') || u.searchParams.get('error') || 'No session token returned' }
}

function loginDiscordIdentity (backendBaseUrl) {
  return new Promise((resolve, reject) => {
    if (!backendBaseUrl) return reject(new Error('No KitsuNexus backend configured'))

    const win = new BrowserWindow({
      width: 520,
      height: 760,
      title: 'Login with Discord',
      autoHideMenuBar: true,
      webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true }
    })
    let settled = false
    const finish = (err, data) => {
      if (settled) return
      settled = true
      // Not inside the navigation event: closing the window there can crash it.
      setImmediate(() => { try { if (!win.isDestroyed()) win.close() } catch (_) {} })
      err ? reject(err) : resolve(data)
    }
    const onNavigate = details => {
      if (!details.isMainFrame) return
      const result = readCallback(details.url)
      if (!result) return
      details.preventDefault()
      result.error ? finish(new Error(result.error)) : finish(null, { sessionToken: result.sessionToken })
    }
    win.webContents.on('will-redirect', onNavigate)
    win.webContents.on('will-navigate', onNavigate)
    win.on('closed', () => finish(new Error('Login window closed before finishing')))
    win.loadURL(`${backendBaseUrl}/oauth2/discord/authorize`).catch(err => {
      // Cancelling the last redirect also rejects loadURL (ERR_ABORTED): already settled then.
      if (err.code !== 'ERR_ABORTED') finish(new Error(`Could not open the login page: ${err.message}`))
    })
  })
}

module.exports = { loginDiscordIdentity, readCallback }
