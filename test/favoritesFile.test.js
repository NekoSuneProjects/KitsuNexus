'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { toCsv, parseIds, check } = require('../modules/favorites/favoritesFile')
const { createBackup, readBackup } = require('../modules/backup/settingsBackup')
const U = n => `0000000${n}-1111-2222-3333-444444444444`

test('ids are found in lists, links and CSV, once each', () => {
  const found = parseIds(`avtr_${U(1)}\nhttps://vrchat.com/home/world/wrld_${U(2)}/info?x=1, "usr_${U(3)}","AVTR_${U(1)}"\navtr_short notavtr_${U(4)} avtr_${U(5)}9`)
  assert.deepEqual(found, [{ type: 'avatar', vrchatId: `avtr_${U(1)}` }, { type: 'world', vrchatId: `wrld_${U(2)}` }, { type: 'friend', vrchatId: `usr_${U(3)}` }])
})

test('CSV export quotes text, cannot run formulas, and reads back as an id list', () => {
  const csv = toCsv([{ type: 'avatar', vrchat_id: `avtr_${U(1)}`, display_name: '=HYPERLINK("x")', collection: 'Cute, fluffy', note: 'a "b"\nc', added_at: 0 }])
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`))
  assert.ok(csv.includes('"Cute, fluffy","a ""b""\nc"'))
  assert.equal(parseIds(csv).length, 1)
})

test('check finds impossible ids and repeats, keeping the oldest and old-style accounts', () => {
  const row = (id, type, vrchatId, at) => ({ id, type, vrchat_id: vrchatId, added_at: at })
  const r = check([row('new', 'avatar', `avtr_${U(1)}`, 5), row('old', 'avatar', `avtr_${U(1)}`, 1), row('bad', 'world', 'wrld_nope', 2), row('wrongType', 'world', `avtr_${U(2)}`, 3), row('legacy', 'friend', 'aB3dE6gH1j', 4)])
  assert.deepEqual(r.bad.map(x => x.id), ['bad', 'wrongType'])
  assert.deepEqual(r.duplicates.map(x => x.id), ['new'])
})

test('backups carry favourites; broken rows in a file are dropped', () => {
  const fav = { type: 'avatar', vrchat_id: `avtr_${U(1)}`, display_name: 'Fox', image_url: '', note: 'n', collection: 'c', added_at: 5, updated_at: 6 }
  const { file } = createBackup({ a: 1 }, [], { favorites: [fav] })
  assert.deepEqual(readBackup(JSON.stringify(file)).favorites, [fav])
  file.favorites = [null, { type: 'evil', vrchat_id: 'x' }, { type: 'world', vrchat_id: { a: 1 } }, { ...fav, note: { a: 1 }, added_at: 'x' }]
  const [only, ...rest] = readBackup(JSON.stringify(file)).favorites
  assert.equal(rest.length, 0); assert.equal(only.note, ''); assert.ok(only.added_at > 0)
  assert.deepEqual(readBackup('{"settings":{}}').favorites, [], 'older backups have none')
})
