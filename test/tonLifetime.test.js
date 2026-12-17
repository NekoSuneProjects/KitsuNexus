'use strict'
// ToN lifetime stats from save codes, and catching up save codes already in the log.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { recoverStat, lifetimeFromDecode, mergeLogState } = require('../modules/integrations/ton/tonLifetime')
const reader = require('../modules/integrations/ton/tonSaveReader')

test('stats stored as value*K with 32-bit wraparound are recovered exactly', () => {
  const wrap = v => { const u = v % 2 ** 32; return u >= 2 ** 31 ? u - 2 ** 32 : u }
  for (const [value, key] of [[44444444, 19], [999999999, 19], [123, 7], [0, 3], [3000000000, 11]]) {
    assert.equal(recoverStat(wrap(value * key), key), value)
  }
  assert.equal(recoverStat(60, 4), 15, 'even key: clean division')
  assert.equal(recoverStat(61, 4), null, 'even key: no clean division')
  assert.equal(recoverStat(5, 0), null)
})

test('the synthetic save fixture decodes to its round-number stats', () => {
  const dec = reader.decode(fs.readFileSync(path.join(__dirname, 'fixtures/ton-lifetime-save.txt'), 'utf8').trim())
  assert.equal(dec.ok, true)
  assert.equal(dec.checksumOk, true)
  assert.equal(dec.nameKey, 19)
  const lt = lifetimeFromDecode(dec, 1000)
  assert.equal(lt.deaths, 44444444)
  assert.equal(lt.survivals, 999999999)
  assert.equal(lt.rounds, 44444444 + 999999999)
  assert.equal(lt.playtime, 99999999)
  assert.equal(lt.stunsAll, 123)
  assert.equal(lt.damageTaken, 456)
  assert.equal(lt.at, 1000)
  assert.equal(lifetimeFromDecode({ ok: false }), null)
})

test('log counters become session counters and the save provides lifetime totals', () => {
  const log = { connected: true, rounds: 3, deaths: 1, survivals: 2, stunsAll: 4, damageTaken: 50 }
  const s = mergeLogState(log, { rounds: 100, deaths: 40, survivals: 60, stunsAll: 9, damageTaken: 9000, at: 5 })
  assert.deepEqual([s.rounds, s.deaths, s.survivals, s.stunsAll, s.damageTaken], [100, 40, 60, 9, 9000])
  assert.deepEqual([s.sessionRounds, s.sessionDeaths, s.sessionSurvivals, s.sessionStuns, s.sessionDamage], [3, 1, 2, 4, 50])
  assert.equal(s.statsSource, 'save')
  assert.deepEqual(mergeLogState(log, null), log, 'no save yet: unchanged')
})

test('save codes in the first full log read are collected with their log time', () => {
  const { _test } = require('../modules/integrations/ton/tonLogReader')
  const code = '1234567890_1234567890,1234567890'
  _test.setPriming(true)
  _test.processLine(`2026.06.13 09:56:05 Debug      -  [START]${code}[END]`)
  _test.setPriming(false)
  const got = _test.takePrimed()
  assert.equal(got.length, 1)
  assert.equal(got[0].code, code)
  assert.equal(got[0].at, new Date(2026, 5, 13, 9, 56, 5).getTime())
})

test('rounds in the first full log read keep their log times; only missing ones are added', () => {
  const { missingRounds, _test } = require('../modules/integrations/ton/tonLogReader')
  const at = (h, m, s) => new Date(2026, 5, 13, h, m, s).getTime()
  const line = (time, text) => _test.processLine(`2026.06.13 ${time} Debug      -  ${text}`)
  _test.takeRounds()
  _test.setPriming(true)
  line('10:00:00', 'This round is taking place at Murky (3) and the round type is Classic')
  line('10:01:30', 'You died.')
  line('10:02:00', 'Verified Round End')
  line('10:03:00', 'This round is taking place at Haven (4) and the round type is Fog')
  line('10:05:00', 'Verified Round End')
  _test.setPriming(false)
  const rounds = _test.takeRounds()
  assert.deepEqual(rounds.map(r => [r.roundType, r.map, r.result, r.durationSec, r.at]), [
    ['Classic', 'Murky', 'Died', 120, at(10, 2, 0)], ['Fog', 'Haven', 'Survived', 120, at(10, 5, 0)]
  ])
  assert.deepEqual(missingRounds(rounds, [at(10, 2, 3)]).map(r => r.roundType), ['Fog'], 'already stored a few seconds later')
  assert.equal(missingRounds(rounds, []).length, 2)
  assert.equal(missingRounds(rounds, [], at(10, 4, 0)).length, 1, 'cleared history stays cleared')
})
