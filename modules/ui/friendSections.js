'use strict'

function friendState (friend) {
  if (!friend.online) return 'offline'
  return !friend.location || friend.location === 'offline' ? 'active' : 'online'
}
function friendSections ({ online = [], offline = [], favorites = new Set(), groups = {}, groupNames = {}, location = '', query = '' }) {
  const sections = new Map([
    ['same', { key: 'same', title: '🏠 Same World', friends: [] }],
    ['online', { key: 'online', title: '🟢 Online — in a world', friends: [] }],
    ['web', { key: 'web', title: '🌐 Active — on the website', friends: [] }],
    ['offline', { key: 'offline', title: '⚫ Offline', friends: [] }]
  ])
  const favoriteSections = new Map()
  const search = query.trim().toLocaleLowerCase()
  for (const friend of [...online, ...offline]) {
    if (search && !String(friend.displayName || '').toLocaleLowerCase().includes(search)) continue
    const state = friendState(friend)
    if (state === 'online' && location && friend.location === location) sections.get('same').friends.push(friend)
    // Favourite groups list only friends who are online (in a world or on the website);
    // offline favourites go to the Offline section like everyone else.
    else if (favorites.has(friend.id) && state !== 'offline') {
      const name = groups[friend.id] || 'group_0'
      if (!favoriteSections.has(name)) favoriteSections.set(name, { key: `fav:${name}`, title: `⭐ ${Object.hasOwn(groupNames, name) ? groupNames[name] : name}`, friends: [] })
      favoriteSections.get(name).friends.push(friend)
    } else sections.get(state === 'active' ? 'web' : state === 'online' ? 'online' : 'offline').friends.push(friend)
  }
  const ordered = [sections.get('same'), ...[...favoriteSections.values()].sort((a, b) => a.title.localeCompare(b.title)), sections.get('online'), sections.get('web'), sections.get('offline')]
  for (const section of ordered) section.friends.sort((a, b) => Number(b.online) - Number(a.online) || String(a.displayName || '').localeCompare(String(b.displayName || '')))
  return ordered
}
module.exports = { friendSections, friendState }
