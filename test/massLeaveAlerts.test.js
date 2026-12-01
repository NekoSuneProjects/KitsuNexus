'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { createMassLeaveAlerts } = require('../modules/vrchat/world/massLeaveAlerts')
const players = Array.from({ length: 30 }, (_, i) => ({ id: `usr_${i}`, displayName: `Player ${i}` }))
const world = (list = players, instanceId = '1') => ({ inWorld: true, worldId: 'wrld_test', instanceId, userId: 'usr_self', userDisplayName: 'Self', playersDetailed: [{ id: 'usr_self', displayName: 'Self' }, ...list] })
function setup () {
  let clock = 100000; let on = true
  const alerts = []
  const detector = createMassLeaveAlerts({ enabled: () => on, notify: alert => alerts.push(alert), now: () => clock })
  detector.update(world())
  const leave = (i, at = clock, replay = false) => detector.handle({ type: 'leave', displayName: players[i].displayName, userId: players[i].id, at, replay })
  return { detector, leave, alerts, advance: ms => { clock += ms }, enable: value => { on = value } }
}
test('requires more than five distinct players in a rolling second and emits a priority warning', () => {
  const s = setup()
  for (let i = 0; i < 5; i++) s.leave(i)
  s.detector.update(world(players.slice(5)))
  assert.equal(s.alerts.length, 0)
  s.leave(5)
  s.detector.update(world(players.slice(6)))
  assert.equal(s.alerts.length, 1)
  assert.equal(s.alerts[0].priority, true)
  assert.equal(s.alerts[0].title, 'Possible lobby crash')
  assert.match(s.alerts[0].name, /6 players/)
  assert.equal(s.alerts[0].isCurrent(), true)
})
test('events in one poll are measured by log timestamps rather than processing time', () => {
  const s = setup()
  for (let i = 0; i < 6; i++) s.leave(i, 95000 + i * 900)
  s.detector.update(world(players.slice(6)))
  assert.equal(s.alerts.length, 0)
})
test('a burst spanning two polls is detected; unknown and duplicate leaves do not count', () => {
  const s = setup()
  for (let i = 0; i < 3; i++) { s.leave(i); s.leave(i) }
  s.detector.handle({ type: 'leave', displayName: 'Unknown', userId: 'unknown', at: 100000, replay: false })
  s.detector.update(world(players.slice(3)))
  s.advance(600)
  for (let i = 3; i < 6; i++) s.leave(i)
  s.detector.update(world(players.slice(6)))
  assert.equal(s.alerts.length, 1)
})
test('one repeatedly joining/leaving player is counted once', () => {
  const s = setup()
  for (let i = 0; i < 10; i++) {
    s.leave(0)
    s.detector.handle({ type: 'join', displayName: players[0].displayName, userId: players[0].id, at: 100000, replay: false })
  }
  s.detector.update(world())
  assert.equal(s.alerts.length, 0)
})
test('out-of-order old lines cannot inflate a newer burst', () => {
  const s = setup()
  for (let i = 0; i < 3; i++) s.leave(i, 100000)
  s.detector.update(world(players.slice(3)))
  for (let i = 3; i < 6; i++) s.leave(i, 98000)
  s.detector.update(world(players.slice(6)))
  assert.equal(s.alerts.length, 0)
})
test('startup replay, stale lines, disabled alerts and a stopped detector stay quiet', () => {
  for (const mode of ['replay', 'stale', 'disabled', 'stopped']) {
    const s = setup()
    if (mode === 'disabled') s.enable(false)
    if (mode === 'stopped') s.detector.stop()
    for (let i = 0; i < 8; i++) s.leave(i, mode === 'stale' ? 1000 : 100000, mode === 'replay')
    s.detector.update(world(players.slice(8)))
    assert.equal(s.alerts.length, 0, mode)
  }
})
test('your own exit or an instance switch suppresses a burst in the same poll', () => {
  for (const event of [{ type: 'left' }, { type: 'instance' }, { type: 'leave', userId: 'usr_self', displayName: 'Self', replay: false, at: 100000 }]) {
    const s = setup()
    for (let i = 0; i < 6; i++) s.leave(i)
    s.detector.handle(event)
    s.detector.update(world(players.slice(6)))
    assert.equal(s.alerts.length, 0)
  }
})
test('cooldown suppresses repeated bursts and permits later incidents', () => {
  const s = setup()
  for (let i = 0; i < 6; i++) s.leave(i)
  s.detector.update(world(players.slice(6)))
  s.advance(1500)
  for (let i = 6; i < 12; i++) s.leave(i)
  s.detector.update(world(players.slice(12)))
  assert.equal(s.alerts.length, 1)
  s.advance(30000)
  for (let i = 12; i < 18; i++) s.leave(i)
  s.detector.update(world(players.slice(18)))
  assert.equal(s.alerts.length, 2)
  assert.equal(s.alerts[0].isCurrent(), false)
  s.detector.update({ inWorld: false })
  assert.equal(s.alerts[1].isCurrent(), false)
})

test('real log tail marks replay and detects a six-person departure without API access', () => {
  const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path'), os = require('node:os')
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'kn-mass-leave-'))
  try {
    const folder = path.join(home, 'AppData', 'LocalLow', 'VRChat', 'VRChat'); fs.mkdirSync(folder, { recursive: true })
    const file = path.join(folder, 'output_log_test.txt')
    const prefix = '2026.11.30 12:00:00 Debug - [Behaviour] '
    fs.writeFileSync(file, prefix + 'Joining wrld_test:1\n' + players.map(p => prefix + `OnPlayerJoined ${p.displayName} (${p.id})\n`).join(''))
    const alerts = [], events = []
    const detector = createMassLeaveAlerts({ enabled: () => true, notify: a => alerts.push(a), now: () => new Date(2026, 10, 30, 12, 0, 1).getTime() })
    let poll
    const context = { module: { exports: {} }, Buffer, Date, console, setInterval: fn => { poll = fn; return 1 }, clearInterval () {}, require: name => name === 'os' ? { homedir: () => home } : name.startsWith('./') ? require(path.join(__dirname, '../modules/vrchat/world', name)) : require(name) }
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../modules/vrchat/world/vrchatWorld.js'), 'utf8'), context)
    const tracker = context.module.exports
    tracker.setEventListener(e => { events.push(e); detector.handle(e) })
    tracker.startVrcWorld(w => detector.update(w))
    assert.ok(events.length > 0 && events.every(e => e.replay === true))
    assert.equal(alerts.length, 0)
    fs.appendFileSync(file, players.slice(0, 6).map(p => prefix + `OnPlayerLeft ${p.displayName} (${p.id})\n`).join(''))
    poll()
    assert.equal(alerts.length, 1)
    assert.ok(events.slice(-6).every(e => e.replay === false))
    tracker.stopVrcWorld()
  } finally { fs.rmSync(home, { recursive: true, force: true }) }
})
