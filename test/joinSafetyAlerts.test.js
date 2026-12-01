'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { createJoinSafetyAlerts } = require('../modules/vrchat/world/joinSafetyAlerts')
const world = (players = ['staff', 'blocked', 'normal'], instanceId = '1') => ({
  inWorld: true, worldId: 'world', instanceId,
  playersDetailed: players.map(id => ({ id, displayName: `<${id}>` }))
})
function setup () {
  const alerts = []; let on = true; let loggedIn = true; let clock = 100000; let calls = 0
  const api = {
    isLoggedIn: () => loggedIn, isRateLimited: () => false,
    getModerations: async () => ({ ok: true, moderations: [{ type: 'block', targetUserId: 'blocked' }, { type: 'mute', targetUserId: 'normal' }] }),
    getUserBasic: async id => { calls++; return { ok: true, user: { tags: id === 'staff' ? ['admin_moderator'] : [] } } }
  }
  const service = createJoinSafetyAlerts({ api, getAccount: () => 'self', enabled: () => on, notify: a => alerts.push(a), now: () => clock })
  return { service, api, alerts, calls: () => calls, enable: value => { on = value }, login: value => { loggedIn = value }, advance: () => { clock += 31000 } }
}
test('alerts once per presence, uses staff tags and own blocks, ignores mute and self', async () => {
  const s = setup()
  await s.service.update(world(['self', 'staff', 'blocked', 'normal']))
  await s.service.update(world())
  assert.equal(s.calls(), 3)
  assert.deepEqual(s.alerts.map(a => a.title), ['VRChat Staff joined', 'Blocked player joined'])
  assert.equal(s.alerts[1].detail, '<blocked> is on your block list.')
  assert.equal(s.alerts[0].name, '<staff>')
  await s.service.update(world([]))
  assert.equal(s.alerts[0].isCurrent(), false)
  await s.service.update(world(['blocked']))
  assert.equal(s.alerts.length, 3)
})
test('new instances invalidate queued alerts and permit a new notification', async () => {
  const s = setup()
  await s.service.update(world(['staff']))
  await s.service.update(world(['staff'], '2'))
  assert.equal(s.alerts.length, 2)
  assert.equal(s.alerts[0].isCurrent(), false)
  assert.equal(s.alerts[1].isCurrent(), true)
})
test('logout and disabling invalidate alerts and prevent lookups', async () => {
  const s = setup()
  s.login(false); await s.service.update(world()); assert.equal(s.calls(), 0)
  s.login(true); await s.service.update(world(['staff']))
  s.enable(false); assert.equal(s.alerts[0].isCurrent(), false)
  await s.service.update(world()); assert.equal(s.calls(), 1)
})
test('discard lookup completing after player leaves', async () => {
  const s = setup(); let resolve
  s.api.getUserBasic = () => new Promise(r => { resolve = r })
  const pending = s.service.update(world(['staff']))
  await new Promise(r => setImmediate(r))
  await s.service.update(world([]))
  resolve({ ok: true, user: { tags: ['admin_moderator'] } })
  await pending
  assert.equal(s.alerts.length, 0)
})
test('failed moderation fetch retries with backoff instead of marking players checked', async () => {
  const s = setup(); const fetch = s.api.getModerations
  s.api.getModerations = async () => ({ ok: false })
  await s.service.update(world()); assert.equal(s.calls(), 0)
  s.api.getModerations = fetch
  await s.service.update(world()); assert.equal(s.calls(), 0)
  s.advance(); await s.service.update(world()); assert.equal(s.alerts.length, 2)
})
test('blocked user still alerts when their profile is inaccessible', async () => {
  const s = setup(); s.api.getUserBasic = async () => ({ ok: false })
  await s.service.update(world(['blocked']))
  assert.equal(s.alerts.length, 1)
})
test('staff on the block list produces two separate notifications', async () => {
  const s = setup()
  s.api.getModerations = async () => ({ ok: true, moderations: [{ type: 'block', targetUserId: 'staff' }] })
  await s.service.update(world(['staff']))
  assert.deepEqual(s.alerts.map(a => a.title), ['VRChat Staff joined', 'Blocked player joined'])
  assert.equal(s.alerts[1].detail, '<staff> is on your block list.')
})
