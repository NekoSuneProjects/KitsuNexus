'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs'); const os = require('os'); const path = require('path')
const gamelog = require('../modules/history/gamelog')
const { createBackup, readBackup } = require('../modules/backup/settingsBackup')

test('history goes into a backup whole and comes back without doubles', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kn-hist-'))
  await gamelog.init(dir)
  for (let i = 1; i <= 1500; i++) gamelog.log('join', 'P' + i, '', 'World', 'wrld_x', '', i * 1000)
  const all = gamelog.exportEvents()
  assert.equal(all.length, 1500, 'not cut at the 1000 the history page shows')
  const file = createBackup({}, all).file
  file.history.push(null, { ts: 'x', type: 'join' }, { ts: 5 })
  const { history } = readBackup(JSON.stringify(file))
  assert.equal(history.length, 1500)
  assert.equal(gamelog.importEvents(history), 0, 'already here')
  gamelog.clear()
  gamelog.log('join', 'New', '', 'World', '', '', 9e6)
  assert.equal(gamelog.importEvents(history), 1500)
  assert.equal(gamelog.importEvents(history), 0)
  assert.equal(gamelog.exportEvents().find(e => e.name === 'P7').world_id, 'wrld_x')
  // Keeping only recent history
  const now = 1e6 + 86400000 * 30
  gamelog.log('ton_round', 'Round', '', '', '', '', 1)
  assert.equal(gamelog.pruneOlderThan(0, now), 0, '0 keeps everything')
  assert.equal(gamelog.pruneOlderThan(30, now), 999, 'P1..P999 are older than 30 days')
  assert.ok(gamelog.exportEvents().some(e => e.type === 'ton_round'))
  await gamelog.close()
})

test('players are told apart by id, not by name', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kn-names-'))
  await gamelog.init(dir)
  const visit = (n, at, people) => {
    gamelog.instanceEvent({ type: 'instance', worldId: 'wrld_' + n, instanceId: '1', worldName: 'W' + n, at })
    for (const [displayName, userId] of people) gamelog.instanceEvent({ type: 'join', displayName, userId, at: at + 1 })
    gamelog.instanceEvent({ type: 'left', at: at + 1000 })
  }
  visit(1, 1e6, [['Fox', 'usr_a']])
  visit(2, 5e6, [['Fox', 'usr_b'], ['Wolf', 'usr_a']])
  const met = gamelog.playersMet()
  assert.deepEqual(met.map(p => [p.userId, p.name, p.timesMet]).sort(), [['usr_a', 'Wolf', 2], ['usr_b', 'Fox', 1]])
  assert.equal(gamelog.userIdForName('Fox', 1.5e6), 'usr_a', 'the Fox of that day')
  assert.equal(gamelog.userIdForName('Fox'), 'usr_b', 'the latest Fox')
  assert.equal(gamelog.userIdForName('Nobody'), '')
  await gamelog.close()
})

test('live typing shows the typing bubble while typing and hides it again', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const { LiveTypingSender } = require('../modules/vrchat/chatbox/liveTyping')
  const seen = []
  const s = new LiveTypingSender({ composer: { sendNow () {}, clearHold () {} }, setTyping: on => seen.push(on) })
  s.setText('h'); s.setText('he'); assert.deepEqual(seen, [true], 'one message, not one per key')
  t.mock.timers.tick(3000); assert.deepEqual(seen, [true, false], 'paused')
  s.setText('hel'); s.setText(''); assert.deepEqual(seen, [true, false, true, false], 'cleared')
  s.stop(); assert.equal(seen.length, 4)
})
