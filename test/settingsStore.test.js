'use strict'
// settings.js replaced electron-store (slow to load, re-read config.json on every get). It must
// read and write the exact same file format and dot-notation keys, so existing installs keep
// all their settings.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const settings = require('../settings')

function tempDir () { return fs.mkdtempSync(path.join(os.tmpdir(), 'kn-settings-')) }

test('reads a config.json written by electron-store/conf, including dot-notation keys', () => {
  const dir = tempDir()
  // The text conf wrote: nested objects for dotted keys, tab indentation.
  const stored = { cloudSync: { baseUrl: 'https://kitsunexus.nekosunevr.co.uk' }, joinAlertsEnabled: false, friendSnapshot: { users: [{ id: 'usr_1', name: 'A' }], at: 5 }, 'dotted.key': 1 }
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(stored, undefined, '\t'))
  settings._useFile(path.join(dir, 'config.json'))
  assert.equal(settings.get('cloudSync.baseUrl'), 'https://kitsunexus.nekosunevr.co.uk')
  assert.equal(settings.get('cloudSync.token', 'none'), 'none')
  assert.equal(settings.get('joinAlertsEnabled', true), false)
  assert.deepEqual(settings.get('friendSnapshot'), { users: [{ id: 'usr_1', name: 'A' }], at: 5 })
  assert.equal(settings.get('dotted\\.key'), 1)
  assert.equal(settings.get('toString', 'default'), 'default', 'inherited names are not settings')
  assert.deepEqual(settings.all(), stored)
})

test('writes the same file electron-store/conf would', () => {
  const dir = tempDir()
  const file = path.join(dir, 'config.json')
  settings._useFile(file)
  settings.set('avatarUpload', { enabled: true, providers: { nsvr: true } })
  settings.set('cloudSync.historyEnabled', true)
  settings.set({ a: 1, 'b.c': 2 })
  settings.flush()
  const expected = { avatarUpload: { enabled: true, providers: { nsvr: true } }, cloudSync: { historyEnabled: true }, a: 1, b: { c: 2 } }
  assert.equal(fs.readFileSync(file, 'utf8'), JSON.stringify(expected, undefined, '\t'))
  assert.deepEqual(fs.readdirSync(dir).filter(f => f.includes('.tmp-')), [], 'no temp files left behind')
})

test('values are copies: mutating what you read or wrote does not change stored settings', () => {
  settings._useFile('')
  const value = { list: [1] }
  settings.set('x', value)
  value.list.push(2)
  const read = settings.get('x')
  read.list.push(3)
  assert.deepEqual(settings.get('x'), { list: [1] })
})

test('delete works (VRChat logout uses it) and missing keys return the default', () => {
  settings._useFile('')
  settings.set('vrchatSdkKeyv.slot', 'cookie')
  settings.set('vrchatSdkCookieShadow', 'x')
  settings.delete('vrchatSdkKeyv.slot')
  settings.delete('vrchatSdkCookieShadow')
  settings.delete('never.existed')
  assert.equal(settings.get('vrchatSdkKeyv.slot', null), null)
  assert.equal(settings.get('vrchatSdkCookieShadow', 'gone'), 'gone')
  assert.throws(() => settings.set('k', undefined), /delete/)
})

test('a corrupt config.json is kept as a backup and the app starts with defaults', () => {
  const dir = tempDir()
  const file = path.join(dir, 'config.json')
  fs.writeFileSync(file, '{ "half": tru')
  const warn = console.warn; console.warn = () => {}
  try {
    settings._useFile(file)
    assert.equal(settings.get('half', 'default'), 'default')
  } finally { console.warn = warn }
  assert.equal(fs.readdirSync(dir).filter(f => f.startsWith('config.json.corrupt-')).length, 1)
})

test('reads are fast: one parse, then memory', () => {
  const dir = tempDir()
  const file = path.join(dir, 'config.json')
  fs.writeFileSync(file, JSON.stringify({ friendSnapshot: { users: Array.from({ length: 2000 }, (_, i) => ({ id: `usr_${i}`, name: `Friend ${i}` })) }, flag: true }, undefined, '\t'))
  settings._useFile(file)
  const t0 = process.hrtime.bigint()
  for (let i = 0; i < 1000; i++) settings.get('flag')
  const ms = Number(process.hrtime.bigint() - t0) / 1e6
  assert.ok(ms < 100, `1000 small reads took ${ms.toFixed(1)} ms`)
})
