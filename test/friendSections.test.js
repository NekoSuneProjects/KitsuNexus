'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { friendSections } = require('../modules/ui/friendSections')
test('favorite groups hold online and website users; offline favorites go to Offline; same-instance friends appear once first', () => {
  const online = [{ id: 'same', online: true, location: 'here', displayName: 'Same' }, { id: 'web', online: true, location: 'offline', displayName: 'Web' }, { id: 'other', online: true, location: 'elsewhere', displayName: 'Other' }]
  const offline = [{ id: 'off', online: false, displayName: 'Offline' }]
  const sections = friendSections({ online, offline, favorites: new Set(['same', 'web', 'off']), groups: { same: 'g', web: 'g', off: 'g' }, groupNames: { g: 'Close friends' }, location: 'here' })
  assert.deepEqual(sections[0].friends.map(f => f.id), ['same'])
  assert.equal(sections[1].title, '⭐ Close friends')
  assert.deepEqual(sections[1].friends.map(f => f.id), ['web'])
  assert.deepEqual(sections.find(x => x.key === 'offline').friends.map(f => f.id), ['off'])
  assert.equal(sections.flatMap(s => s.friends).length, 4)
  assert.equal(sections[2].friends[0].id, 'other')
})
test('search filters sections without mutating the full online/offline list', () => {
  const online = [{ id: 'a', online: true, displayName: 'Alpha' }, { id: 'b', online: true, displayName: 'Beta' }]
  const sections = friendSections({ online, query: 'alpha' })
  assert.deepEqual(sections.flatMap(s => s.friends).map(f => f.id), ['a'])
  assert.equal(online.length, 2)
})
test('favorite names resembling object keys remain separate groups', () => {
  const sections = friendSections({ online: [{ id: 'a', online: true, location: 'x', displayName: 'A' }], favorites: new Set(['a']), groups: { a: '__proto__' }, groupNames: Object.fromEntries([['__proto__', '<Family>']]) })
  assert.equal(sections[1].title, '⭐ <Family>')
})
