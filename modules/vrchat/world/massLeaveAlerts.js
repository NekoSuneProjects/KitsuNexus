'use strict'

const WINDOW_MS = 1000
const THRESHOLD = 5 // More than five distinct players, not five or more.
const COOLDOWN_MS = 30000

function createMassLeaveAlerts ({ enabled, notify, now = Date.now }) {
  let context = ''
  let epoch = 0
  let present = new Map()
  let pending = []
  let departures = new Map()
  let selfId = ''; let selfName = ''
  let localLeaving = false
  let cooldownUntil = 0
  let latestAt = 0
  let stopped = false
  function reset () {
    context = ''; epoch++; present.clear(); pending = []; departures.clear()
    selfId = ''; selfName = ''; localLeaving = false; cooldownUntil = 0; latestAt = 0
  }
  function handle (event) {
    // An instance transition invalidates the whole batch, including leaves logged
    // before OnLeftRoom in that same read. Historical events never arm detection.
    if (event.type === 'instance' || event.type === 'left') { reset(); return }
    if (stopped || !enabled() || !context || localLeaving || event.replay !== false) return
    const name = event.displayName
    if (!name) return
    if (event.type === 'join') { present.set(name, event.userId || ''); return }
    if (event.type !== 'leave') return
    if ((selfId && event.userId === selfId) || (selfName && name === selfName)) {
      localLeaving = true; epoch++; pending = []; departures.clear(); return
    }
    if (!present.has(name)) return
    const id = present.get(name)
    if (id && event.userId && id !== event.userId) return
    present.delete(name)
    if (!Number.isFinite(event.at)) return
    if (pending.length < 1000) pending.push({ id: event.userId || id || `name:${name}`, at: event.at })
  }
  function update (world) {
    if (stopped) return
    const location = enabled() && world.inWorld && world.worldId && world.instanceId ? `${world.worldId}:${world.instanceId}` : ''
    if (location !== context || !location) {
      reset(); context = location
      if (!location) return
    }
    selfId = world.userId || ''; selfName = world.userDisplayName || ''
    let peak = 0
    const time = now()
    // Use the log timestamps, not poll arrival time (the tail polls every 2s).
    for (const leave of pending.sort((a, b) => a.at - b.at)) {
      if (leave.at < time - 10000 || leave.at > time + 1000) continue
      latestAt = Math.max(latestAt, leave.at)
      if (latestAt - leave.at > WINDOW_MS) continue
      for (const [id, at] of departures) if (latestAt - at > WINDOW_MS) departures.delete(id)
      departures.set(leave.id, leave.at)
      peak = Math.max(peak, departures.size)
    }
    pending = []
    for (const [id, at] of departures) if (time - at > 10000) departures.delete(id)
    present = new Map((world.playersDetailed || []).map(player => [player.displayName, player.id || '']))
    if (!present.size && Array.isArray(world.players)) present = new Map(world.players.map(name => [name, '']))
    if (localLeaving || peak <= THRESHOLD || time < cooldownUntil) return
    cooldownUntil = time + COOLDOWN_MS
    const generation = epoch; const instance = context
    notify({
      kind: 'mass-leave', priority: true,
      title: 'Possible lobby crash', name: `${peak} players left at once`,
      detail: 'More than 5 left within 1 second. Cause unconfirmed.',
      isCurrent: () => !stopped && enabled() && !localLeaving && context === instance && epoch === generation && now() < time + COOLDOWN_MS
    })
  }
  return { handle, update, reset, stop () { stopped = true; reset() } }
}

module.exports = { createMassLeaveAlerts, WINDOW_MS, THRESHOLD, COOLDOWN_MS }
