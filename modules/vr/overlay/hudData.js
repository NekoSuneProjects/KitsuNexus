'use strict'

// Plain objects the HUD tiles show, built from the local VRChat log state and the current
// media session. No network and no ids beyond the world name: the HUD only needs display text.

const { parseInstance } = require('../../vrchat/api/vrchatApi')

const TYPE_LABEL = {
  public: 'Public', group: 'Group public', 'group+': 'Group+', groupMembers: 'Group',
  friends: 'Friends', 'friends+': 'Friends+', invite: 'Invite', 'invite+': 'Invite+'
}
const REGION_LABEL = { us: 'US West', usw: 'US West', use: 'US East', eu: 'Europe', jp: 'Japan' }
const count = v => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0)

// world = vrchatWorld.getVrcWorld()
function sessionInfo (world) {
  if (!world || !world.inWorld) return { inWorld: false }
  const inst = parseInstance(`${world.worldId}:${world.instanceId}`)
  return {
    inWorld: true,
    world: String(world.worldName || '').slice(0, 110),
    type: TYPE_LABEL[inst.type] || '',
    // VRChat leaves the region tag out for US West.
    region: inst.worldId ? (REGION_LABEL[inst.region || 'us'] || '') : '',
    players: Array.isArray(world.players) ? world.players.length : 0,
    joins: count(world.instanceJoins),
    leaves: count(world.instanceLeaves),
    peak: count(world.instancePeak),
    joinedAt: count(world.instanceJoinedAt)
  }
}

// media = nowPlaying.getNowPlaying(); null when nothing is playing
function trackInfo (media) {
  if (!media || typeof media !== 'object' || !media.found || !(media.title || media.artist)) return null
  return {
    title: String(media.title || '').slice(0, 200),
    artist: String(media.artist || '').slice(0, 200),
    album: String(media.album || '').slice(0, 200),
    source: String(media.source || '').slice(0, 40),
    status: String(media.status || '').slice(0, 20),
    durationMs: count(media.durationMs),
    progressMs: count(media.progressMs),
    fetchedAt: count(media.fetchedAt)
  }
}

module.exports = { sessionInfo, trackInfo }
