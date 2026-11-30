'use strict'

// Work from the current roster, never historical join events replayed at startup.
function createJoinSafetyAlerts ({ api, getAccount, enabled, notify, now = Date.now }) {
  let context = ''
  let present = new Map()
  let blocks = null
  let blocksAt = 0
  let busy = false
  let retryAt = 0
  let stopped = false
  function reset () { context = ''; present.clear(); blocks = null; blocksAt = 0; retryAt = 0 }
  async function update (world) {
    if (stopped) return
    const account = api.isLoggedIn() && getAccount()
    const next = enabled() && account && world.inWorld && world.worldId && world.instanceId
      ? `${account}:${world.worldId}:${world.instanceId}` : ''
    if (next !== context) { reset(); context = next }
    if (!context) return
    const roster = new Map((world.playersDetailed || []).filter(p => p.id && p.id !== account).map(p => [p.id, p]))
    for (const id of present.keys()) if (!roster.has(id)) present.delete(id)
    for (const [id, player] of roster) if (!present.has(id)) present.set(id, { ...player, checked: false })
    if (busy || now() < retryAt || api.isRateLimited()) return
    busy = true
    const batch = context
    const valid = player => !stopped && enabled() && api.isLoggedIn() && getAccount() === account && context === batch && present.get(player.id) === player
    try {
      if (!blocks || now() - blocksAt >= 60000) {
        const result = await api.getModerations()
        if (context !== batch) return
        if (!result.ok) { retryAt = now() + 30000; return }
        blocks = new Set(result.moderations.filter(m => m.type === 'block').map(m => m.targetUserId))
        blocksAt = now()
      }
      for (const player of present.values()) {
        if (!valid(player)) break
        if (player.checked) continue
        const blocked = blocks.has(player.id)
        const result = await api.getUserBasic(player.id)
        if (!valid(player)) continue
        const staff = result.ok && (result.user.tags || []).includes('admin_moderator')
        if (!result.ok && !blocked) { retryAt = now() + 30000; break }
        player.checked = true
        if (staff) notify({
          title: 'VRChat Staff joined', name: player.displayName,
          detail: 'VRChat staff joined your current instance.', isCurrent: () => valid(player)
        })
        if (blocked) notify({
          title: 'Blocked player joined', name: player.displayName,
          detail: `${player.displayName} is on your block list.`, isCurrent: () => valid(player)
        })
      }
    } catch (error) {
      retryAt = now() + 30000
      console.warn('[Join alerts]', error.message)
    } finally { busy = false }
  }
  return { update, reset, stop () { stopped = true; reset() } }
}

module.exports = { createJoinSafetyAlerts }
