// modules/vrchat/api/accounts.js
// Saved VRChat logins, so you can switch accounts without typing the password again.
// Only the login session is kept (never the password), encrypted for this Windows user.
// Nothing is saved when the OS offers no encryption. MAIN process.

const KEY = 'vrchatAccounts'

function createAccounts ({ settings, core, api, encryptionAvailable, protect, unprotect }) {
  let busy = false
  const all = () => { const a = settings.get(KEY, []); return Array.isArray(a) ? a.filter(x => x && x.id) : [] }
  const store = list => settings.set(KEY, list)
  const publicList = () => ({ ok: true, canSave: encryptionAvailable(), currentId: core.isLoggedIn() ? core.getCurrentUserId() : '', accounts: all().map(a => ({ id: a.id, name: a.name, savedAt: a.savedAt, expired: !!a.expired })) })

  async function guarded (fn) {
    if (busy) return { ok: false, error: 'Already switching accounts' }
    busy = true
    try { return await fn() } finally { busy = false }
  }

  function put (user, session) {
    const entry = { id: user.id, name: user.displayName || user.id, savedAt: Date.now(), session: protect(JSON.stringify(session)) }
    store([...all().filter(a => a.id !== user.id), entry])
  }

  const saveCurrent = () => guarded(async () => {
    if (!encryptionAvailable()) return { ok: false, error: 'Windows encryption is not available, so logins cannot be saved safely' }
    const r = await api.fetchUser()
    if (!r.ok) return { ok: false, error: r.error || 'Log in first' }
    put(r.user, core.exportSession())
    return publicList()
  })

  // A saved login's cookies can be renewed while it is in use: keep the stored copy current.
  function refreshSaved () {
    const id = core.getCurrentUserId()
    const saved = id && core.isLoggedIn() && all().find(a => a.id === id)
    if (saved) put({ id, displayName: saved.name }, core.exportSession())
  }

  // beforeSwitch stops whatever uses the old login (live feed, polls).
  const switchTo = (id, beforeSwitch = () => {}) => guarded(async () => {
    const target = all().find(a => a.id === id)
    if (!target) return { ok: false, error: 'That account is not saved' }
    let session
    try { session = JSON.parse(unprotect(target.session)) } catch (_) { return { ok: false, error: 'This saved login cannot be read on this PC. Remove it and log in again.' } }
    refreshSaved()
    const previous = { session: core.exportSession(), id: core.getCurrentUserId(), loggedIn: core.isLoggedIn() }
    await beforeSwitch()
    core.importSession(session, id)
    const r = await api.fetchUser()
    if (r.ok && r.user.id === id) { put(r.user, core.exportSession()); return { ok: true, user: r.user } }
    // Put the old login back, so a failed switch never leaves you logged out.
    core.importSession(previous.session, previous.id)
    core.setLoggedIn(previous.loggedIn)
    const temporary = !r.needs2fa && r.status !== 401 && !r.ok
    if (!temporary) store(all().map(a => a.id === id ? { ...a, expired: true } : a))
    return { ok: false, restored: previous.loggedIn, error: temporary ? (r.error || 'VRChat could not be reached') : 'That login has expired. Log in to it again with your password.' }
  })

  function forget (id) { store(all().filter(a => a.id !== id)); return publicList() }

  return { list: publicList, saveCurrent, switchTo, forget, refreshSaved }
}

module.exports = { createAccounts }
