// modules/vrchat/api/accountSettings.js
// Settings that name things of one VRChat account (the groups you follow in Event Scout) are
// kept per account. Otherwise a second account would ask VRChat about the first one's groups,
// which shows VRChat that both belong to you. MAIN process.

const PER_ACCOUNT = ['eventGroups']
const OWNER = 'accountSettingsOwner'
const STORE = 'accountSettings'

// Call on every login. Returns true when the settings in use changed to another account's.
function useAccountSettings (settings, userId) {
  const owner = settings.get(OWNER, '')
  if (!userId || owner === userId) return false
  if (owner) {
    const store = settings.get(STORE, {})
    store[owner] = Object.fromEntries(PER_ACCOUNT.map(k => [k, settings.get(k)]).filter(([, v]) => v !== undefined))
    for (const k of PER_ACCOUNT) {
      const value = store[userId] && store[userId][k]
      if (value === undefined) settings.delete(k); else settings.set(k, value)
    }
    delete store[userId]
    settings.set(STORE, store)
  }
  settings.set(OWNER, userId)
  return !!owner
}

module.exports = { useAccountSettings }
