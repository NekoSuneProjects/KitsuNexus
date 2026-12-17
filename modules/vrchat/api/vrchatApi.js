// KitsuNexus VRChat API facade, backed by the `vrchat` npm SDK (VRChat.js).
// GetUserByID supplies normal user tags; Get Public Profile supplies trustTags.
// OG trust ranks are resolved ONLY from PublicProfile.trustTags.

const axios = require('../../diagnostics/lazyAxios')
const core = require('./vrchatClient')
const rankEngine = require('../../ranks/rankEngine')

function mapStatus (s) {
  switch (String(s || '').toLowerCase()) {
    case 'join me': return 'join'
    case 'active': return 'active'
    case 'ask me': return 'ask'
    case 'busy': return 'busy'
    default: return 'busy'
  }
}

const { trustLevelFromTags } = require('../friends/friendFeed')

function parseInstance (location) {
  if (!location || location === 'offline' || location === 'traveling') return { type: location || 'offline', private: false, joinable: false }
  if (location === 'private') return { type: 'private', private: true, joinable: false }
  const m = String(location).match(/^(wrld_[^:]+):([^~]+)(~.*)?$/)
  if (!m) return { type: 'unknown', private: false, joinable: false }
  const tags = m[3] || ''
  let type = 'public'
  if (/~group\(/.test(tags)) {
    const access = (tags.match(/~groupAccessType\((\w+)\)/) || [])[1] || 'members'
    type = access === 'public' ? 'group' : (access === 'plus' ? 'group+' : 'groupMembers')
  } else if (/~private\(/.test(tags)) type = /~canRequestInvite/.test(tags) ? 'invite+' : 'invite'
  else if (/~friends\(/.test(tags)) type = 'friends'
  else if (/~hidden\(/.test(tags)) type = 'friends+'
  const priv = type === 'invite' || type === 'invite+' || type === 'groupMembers'
  return { worldId: m[1], instanceId: m[2] + tags, type, private: priv, joinable: !priv && type !== 'unknown', region: (tags.match(/~region\((\w+)\)/) || [])[1] || '' }
}

function languagesFromTags (tags) {
  return (Array.isArray(tags) ? tags : []).filter(t => typeof t === 'string' && t.startsWith('language_')).map(t => t.slice(9))
}

const TRUST_TAGS = new Set([
  'admin_moderator', 'system_troll', 'system_probable_troll',
  'system_trust_legend', 'system_trust_veteran', 'system_trust_trusted',
  'system_trust_known', 'system_trust_intermediate', 'system_trust_basic', 'system_legend'
])
function isTrustTag (tag) { return TRUST_TAGS.has(String(tag || '')) }

function normalizePublicProfile (p = {}) {
  return {
    ageVerificationStatus: p.ageVerificationStatus ?? null,
    ageVerified: p.ageVerified === true,
    backgroundType: p.backgroundType ?? null,
    badges: Array.isArray(p.badges) ? p.badges.map(b => ({
      assignedAt: b.assignedAt ?? null,
      badgeDescription: b.badgeDescription ?? '',
      badgeId: b.badgeId ?? '',
      badgeImageUrl: b.badgeImageUrl ?? '',
      badgeName: b.badgeName ?? '',
      hidden: b.hidden === true,
      isQuantifiable: b.isQuantifiable === true,
      showcased: b.showcased === true,
      updatedAt: b.updatedAt ?? null
    })) : [],
    bannerColor: p.bannerColor ?? null,
    bannerUrl: p.bannerUrl || '',
    bannerCustomUrl: p.bannerCustomUrl || '',
    bannerType: p.bannerType ?? null,
    bio: typeof p.bio === 'string' ? p.bio : '',
    bioLinks: Array.isArray(p.bioLinks) ? p.bioLinks.filter(Boolean) : [],
    displayName: p.displayName || '',
    hasVrcPlus: p.hasVrcPlus === true,
    iconFrame: p.iconFrame ?? null,
    iconUrl: p.iconUrl || '',
    // Public profiles may expose images absent from /users/:id (especially friends).
    userIcon: p.userIcon || '',
    profilePicOverride: p.profilePicOverride || '',
    currentAvatarImageUrl: p.currentAvatarImageUrl || '',
    currentAvatarThumbnailImageUrl: p.currentAvatarThumbnailImageUrl || '',
    id: p.id || '',
    isEconomyCreator: p.isEconomyCreator === true,
    languages: Array.isArray(p.languages) ? p.languages.filter(Boolean) : [],
    nameplateEffect: p.nameplateEffect ?? null,
    profileEffect: p.profileEffect ?? null,
    pronouns: typeof p.pronouns === 'string' ? p.pronouns : '',
    representedGroup: p.representedGroup ? {
      bannerUrl: p.representedGroup.bannerUrl || '',
      iconUrl: p.representedGroup.iconUrl || '',
      id: p.representedGroup.id || '',
      name: p.representedGroup.name || ''
    } : null,
    themeId: p.themeId ?? null,
    trustTags: Array.isArray(p.trustTags) ? p.trustTags.filter(t => typeof t === 'string') : []
  }
}

function mergeUserProfile (user = {}, profile = normalizePublicProfile()) {
  const userTags = Array.isArray(user.tags) ? user.tags.slice() : []
  const trustTags = profile.trustTags.slice()
  const normalTags = userTags.filter(t => !isTrustTag(t))
  const languageTags = profile.languages.map(x => String(x).startsWith('language_') ? String(x) : `language_${x}`)
  const tags = [...new Set([...normalTags, ...trustTags, ...languageTags, ...(profile.hasVrcPlus ? ['system_supporter'] : [])])]
  const verified = profile.isEconomyCreator === true
  const rawName = profile.displayName || user.displayName || ''
  return {
    ...user,
    ageVerificationStatus: profile.ageVerificationStatus ?? user.ageVerificationStatus,
    ageVerified: profile.ageVerified || user.ageVerified === true,
    backgroundType: profile.backgroundType ?? user.backgroundType,
    badges: profile.badges,
    bannerColor: profile.bannerColor ?? user.bannerColor,
    bannerUrl: profile.bannerUrl || user.bannerUrl || '',
    bannerCustomUrl: profile.bannerCustomUrl || user.bannerCustomUrl || '',
    bannerType: profile.bannerType ?? user.bannerType,
    bio: profile.bio || user.bio || '',
    bioLinks: profile.bioLinks.length ? profile.bioLinks : (Array.isArray(user.bioLinks) ? user.bioLinks : []),
    displayName: verified ? `${rawName} ✓` : rawName,
    vrchatDisplayName: rawName,
    hasVrcPlus: profile.hasVrcPlus,
    iconFrame: profile.iconFrame ?? user.iconFrame,
    iconUrl: profile.iconUrl || user.iconUrl || '',
    userIcon: user.userIcon || profile.userIcon || '',
    profilePicOverride: user.profilePicOverride || profile.profilePicOverride || '',
    currentAvatarImageUrl: user.currentAvatarImageUrl || profile.currentAvatarImageUrl || '',
    currentAvatarThumbnailImageUrl: user.currentAvatarThumbnailImageUrl || profile.currentAvatarThumbnailImageUrl || '',
    isEconomyCreator: verified,
    economyCreatorVerified: verified,
    economyCreatorLabel: verified ? 'Economy Creator' : '',
    verifiedTick: verified ? '✓' : '',
    languages: profile.languages,
    nameplateEffect: profile.nameplateEffect ?? user.nameplateEffect,
    profileEffect: profile.profileEffect ?? user.profileEffect,
    pronouns: profile.pronouns || user.pronouns || '',
    representedGroup: profile.representedGroup,
    themeId: profile.themeId ?? user.themeId,
    trustTags,
    userTags,
    tags,
    publicProfile: profile,
    communityRank: rankEngine.estimateFromTags([...trustTags, ...(profile.hasVrcPlus ? ['system_supporter'] : [])])
  }
}

function pickUser (u = {}) {
  return {
    id: u.id, displayName: u.displayName, status: u.status, statusDescription: u.statusDescription,
    bio: typeof u.bio === 'string' ? u.bio : null, pronouns: typeof u.pronouns === 'string' ? u.pronouns : null,
    bioLinks: Array.isArray(u.bioLinks) ? u.bioLinks.filter(Boolean) : [],
    userIcon: u.userIcon || u.iconUrl || u.profilePicOverride || u.currentAvatarThumbnailImageUrl || null,
    iconUrl: u.iconUrl || '', profilePicOverride: u.profilePicOverride || '',
    bannerUrl: u.bannerUrl || '', bannerCustomUrl: u.bannerCustomUrl || '', bannerType: u.bannerType || '',
    hasVrcPlus: u.hasVrcPlus === true || (u.tags || []).includes('system_supporter'),
    currentAvatarImageUrl: u.currentAvatarImageUrl || '',
    currentAvatarThumbnailImageUrl: u.currentAvatarThumbnailImageUrl || '',
    state: u.state, dateJoined: u.date_joined || null, date_joined: u.date_joined || null,
    tags: Array.isArray(u.tags) ? u.tags.slice() : [], userTags: Array.isArray(u.tags) ? u.tags.slice() : [],
    friendIds: Array.isArray(u.friends) ? u.friends.slice() : [], isEconomyCreator: u.isEconomyCreator === true
  }
}

function pickFriend (f = {}) {
  const inst = parseInstance(f.location)
  const trustTags = Array.isArray(f.trustTags) ? f.trustTags : []
  return {
    id: f.id, displayName: f.displayName, status: f.status, statusDescription: f.statusDescription,
    location: f.location, worldId: inst.worldId || '', instanceId: inst.instanceId || '', instanceType: inst.type,
    private: inst.private, joinable: inst.joinable, state: f.state, platform: f.platform,
    languages: Array.isArray(f.languages) && f.languages.length ? f.languages : languagesFromTags(f.tags),
    trustTags,
    trustLevel: Array.isArray(f.tags) ? trustLevelFromTags(f.tags) : '',
    communityRank: trustTags.length ? rankEngine.estimateFromTags([...trustTags, ...((f.tags || []).includes('system_supporter') ? ['system_supporter'] : [])]) : null,
    isEconomyCreator: f.isEconomyCreator === true, economyCreatorVerified: f.isEconomyCreator === true,
    image: f.userIcon || f.iconUrl || f.profilePicOverride || f.currentAvatarThumbnailImageUrl || ''
  }
}

async function login (username, password) {
  const user = String(username || '').trim(); const pass = String(password || '')
  if (!user || !pass) return { ok: false, error: 'Username and password are required' }
  core.clearTwoFactorMethods()
  try {
    const value = await core.getClient().login({ username: user, password: pass, twoFactorCode: '' })
    if (value && value.data && value.data.id) { core.setCurrentUserId(value.data.id); core.setLoggedIn(true); return { ok: true, needs2fa: false, user: pickUser(value.data) } }
    const methods = core.getTwoFactorMethods()
    const msg = value && value.error && (value.error.message || value.error.error && value.error.error.message) || 'Login failed'
    if (methods.length || /two.?factor|2fa|totp|otp/i.test(msg)) return { ok: true, needs2fa: true, methods: methods.length ? methods : ['totp', 'emailOtp'] }
    core.setLoggedIn(false); return { ok: false, error: msg }
  } catch (e) {
    const methods = core.getTwoFactorMethods(); const msg = e && e.message || 'Login failed'
    if (methods.length || /two.?factor|2fa|totp|otp/i.test(msg)) return { ok: true, needs2fa: true, methods: methods.length ? methods : ['totp', 'emailOtp'] }
    core.setLoggedIn(false); return { ok: false, error: msg }
  }
}

async function verify2fa (code, method) {
  const clean = String(code || '').trim(); if (!clean) return { ok: false, error: '2FA code is required' }
  const m = String(method || '').toLowerCase()
  const name = m.includes('email') ? 'verify2FaEmailCode' : (m.includes('recovery') || m === 'otp' ? 'verifyRecoveryCode' : 'verify2Fa')
  const path = m.includes('email') ? 'emailotp' : (m.includes('recovery') || m === 'otp' ? 'otp' : 'totp')
  const r = await core.call(name, { body: { code: clean } }, { method: 'POST', url: `/auth/twofactorauth/${path}/verify`, body: { code: clean } }, 'Invalid 2FA code')
  if (!r.ok || !r.data || r.data.verified !== true) return { ok: false, error: r.error || 'Invalid 2FA code' }
  core.invalidate('self'); return fetchUser()
}

function fetchUser () { return core.memo('self', 20000, async () => {
  const epoch = core.accountEpoch && core.accountEpoch()
  const r = await core.call('getCurrentUser', {}, { method: 'GET', url: '/auth/user' }, 'Could not fetch user')
  if (core.accountEpoch && core.accountEpoch() !== epoch) return { ok: false, error: 'VRChat account changed. Reload and try again.' }
  if (r.ok && r.data && r.data.id) { core.setCurrentUserId(r.data.id); core.setLoggedIn(true); return { ok: true, user: pickUser(r.data) } }
  if (r.data && Array.isArray(r.data.requiresTwoFactorAuth)) return { ok: false, needs2fa: true, methods: r.data.requiresTwoFactorAuth, status: r.status }
  core.setLoggedIn(false); return { ok: false, error: r.error || 'Could not fetch user', status: r.status }
}) }

function getPublicProfile (id) { return core.memo(`publicProfile:${id}`, 120000, async () => {
  const r = await core.call('getPublicProfile', { path: { userId: id } }, { method: 'GET', url: `/profile/${encodeURIComponent(id)}` }, 'Could not load public profile')
  return r.ok && r.data ? { ok: true, profile: normalizePublicProfile(r.data) } : { ok: false, error: r.error || 'Could not load public profile' }
}) }

function getUser (id) { return core.memo(`user:${id}`, 45000, async () => {
  const [u, p] = await Promise.all([
    core.call('getUser', { path: { userId: id } }, { method: 'GET', url: `/users/${encodeURIComponent(id)}` }, 'Could not load user'),
    getPublicProfile(id)
  ])
  if (!u.ok || !u.data || !u.data.id) return { ok: false, error: u.error || 'Could not load user' }
  const profile = p.ok ? p.profile : normalizePublicProfile({ id, displayName: u.data.displayName })
  return { ok: true, user: mergeUserProfile(u.data, profile), publicProfile: profile, publicProfileError: p.ok ? null : p.error }
}, 300000) }

// One request (no public profile) and cached for a long time: used to fill in friends the
// paginated friend lists don't return. Those are usually the same people every time
// (deleted / banned / hidden accounts), so failures are remembered for 6 hours.
function getUserBasic (id) { return core.memo(`userBasic:${id}`, 900000, async () => {
  const r = await core.call('getUser', { path: { userId: id } }, { method: 'GET', url: `/users/${encodeURIComponent(id)}` }, 'Could not load user')
  return r.ok && r.data && r.data.id ? { ok: true, user: r.data } : { ok: false, error: r.error || 'Could not load user', status: r.status }
}, 21600000) }

// Names/icons for users who are not (or no longer) friends, e.g. a favorited friend
// who was later unfriended. Capped per call: each uncached ID is one paced request,
// and getUserBasic caches hits for 15 min and misses for 6 h, so repeat visits are free.
const USERS_BASIC_MAX = 40
async function getUsersBasic (ids) {
  const out = {}
  const wanted = [...new Set((Array.isArray(ids) ? ids : []).filter(id => typeof id === 'string' && /^usr_[0-9a-zA-Z-]+$/.test(id)))].slice(0, USERS_BASIC_MAX)
  for (const id of wanted) {
    const r = await getUserBasic(id)
    if (core.isRateLimited && core.isRateLimited()) break
    if (!r.ok || !r.user) continue
    const u = r.user
    out[id] = { displayName: u.displayName || '', image: u.userIcon || u.profilePicOverride || u.currentAvatarThumbnailImageUrl || '' }
  }
  return { ok: true, users: out }
}

function getFriends (offline = false) { return core.memo(`friends:${!!offline}`, offline ? 300000 : 90000, async () => {
  const all = []
  for (let offset = 0; offset < 5000; offset += 100) {
    const q = { offline: !!offline, n: 100, offset }
    const r = await core.request('GET', '/auth/user/friends', q, undefined, 'Could not list friends')
    if (!r.ok || !Array.isArray(r.data)) { if (!offset) return { ok: false, error: r.error || 'Could not list friends' }; break }
    all.push(...r.data); if (r.data.length < 100) break
  }
  return { ok: true, friends: all.map(pickFriend) }
}) }

// Friends VRChat's two lists left out (someone who changed state between pages, or a page that
// failed) are looked up one by one: 60 new ones per scan. Earlier ones are remembered, so a
// long list of them is complete after a few refreshes instead of stopping at the same 60.
const STRAGGLERS_PER_SCAN = 60
const stragglers = new Map() // user id -> { friend, at }
function getAllFriends () { return core.memo('friends:all', 120000, async () => {
  const [on, off, me] = await Promise.all([getFriends(false), getFriends(true), fetchUser()])
  if (!on.ok && !off.ok) return { ok: false, error: on.error || off.error || 'Could not list friends' }
  const seen = new Set(); const online = []; const offline = []
  for (const f of on.friends || []) if (!seen.has(f.id)) { seen.add(f.id); online.push({ ...f, online: true }) }
  for (const f of off.friends || []) if (!seen.has(f.id)) { seen.add(f.id); offline.push({ ...f, online: false }) }
  const want = me && me.ok && me.user && me.user.friendIds || []
  const missing = want.filter(id => !seen.has(id)); let recovered = 0
  let budget = STRAGGLERS_PER_SCAN
  for (const [id, s] of stragglers) if (Date.now() - s.at > 1800000) stragglers.delete(id)
  for (const id of missing) {
    try {
      const known = stragglers.get(id)
      if (known) { (known.friend.online ? online : offline).push(known.friend); seen.add(id); recovered++; continue }
      if (budget-- <= 0) continue
      if (core.isRateLimited && core.isRateLimited()) { budget = 0; continue }
      const r = await getUserBasic(id); if (!r.ok || !r.user) continue
      const f = pickFriend(r.user); const isOn = (f.location && !['offline', 'traveling'].includes(f.location)) || f.state === 'online' || f.state === 'active'
      const friend = { ...f, online: !!isOn }
      stragglers.set(id, { friend, at: Date.now() })
      ;(isOn ? online : offline).push(friend); seen.add(id); recovered++
    } catch (_) {}
  }
  const friends = [...online, ...offline]
  return { ok: true, friends, online, offline, total: friends.length, onlineCount: online.length, expected: want.length || friends.length, recovered, stillMissing: Math.max(0, missing.length - recovered) }
}) }

async function simple (method, url, body, message) {
  const r = await core.request(method, url, undefined, body, message)
  return r.ok ? { ok: true, data: r.data } : { ok: false, error: r.error }
}
async function sendFriendRequest (id) { const r = await simple('POST', `/user/${encodeURIComponent(id)}/friendRequest`, undefined, 'Friend request failed'); return r.ok ? { ok: true } : r }
async function requestInvite (id, slot) { const r = await simple('POST', `/requestInvite/${encodeURIComponent(id)}`, typeof slot === 'number' ? { messageSlot: slot } : {}, 'Request invite failed'); return r.ok ? { ok: true } : r }
async function unfriend (id) { const r = await simple('DELETE', `/auth/user/friends/${encodeURIComponent(id)}`, undefined, 'Unfriend failed'); return r.ok ? { ok: true } : r }
async function inviteUser (id, instanceId, slot) { const b = { instanceId }; if (typeof slot === 'number') b.messageSlot = slot; const r = await simple('POST', `/invite/${encodeURIComponent(id)}`, b, 'Invite failed'); return r.ok ? { ok: true } : r }
async function sendBoop (id, emojiId) { const r = await simple('POST', `/users/${encodeURIComponent(id)}/boop`, emojiId ? { emojiId } : {}, 'Boop failed'); return r.ok ? { ok: true } : r }

async function getUserGroups (id) {
  const r = await core.request('GET', `/users/${encodeURIComponent(id)}/groups`, undefined, undefined, 'Could not load groups')
  return r.ok && Array.isArray(r.data) ? { ok: true, groups: r.data.map(g => ({ id: g.groupId || g.id, name: g.name, icon: g.iconUrl || '', members: g.memberCount, ownerId: g.ownerId })) } : { ok: false, error: r.error || 'Could not load groups' }
}
async function getUserWorlds (id) {
  const q = { userId: id, releaseStatus: 'public', n: 50, sort: 'updated', order: 'descending' }; const r = await core.request('GET', '/worlds', q, undefined, 'Could not load worlds')
  return r.ok && Array.isArray(r.data) ? { ok: true, worlds: r.data.map(w => ({ id: w.id, name: w.name, image: w.thumbnailImageUrl || w.imageUrl, visits: w.visits, favorites: w.favorites })) } : { ok: false, error: r.error || 'Could not load worlds' }
}

const STEAM_APPID = 438100
async function getOnlineCount () {
  const r = await core.request('GET', '/visits', undefined, undefined, 'Could not load online count'); if (!r.ok) return { ok: false, error: r.error }
  const total = Number(r.data) || 0; let steam = null
  try { const s = await axios.get(`https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${STEAM_APPID}`, { timeout: 15000 }); if (s.data && s.data.response) steam = s.data.response.player_count } catch (_) {}
  return { ok: true, count: total, total, steam, quest: steam == null ? null : Math.max(0, total - steam) }
}

async function getGroupPosts (id) { const r = await core.request('GET', `/groups/${encodeURIComponent(id)}/posts`, { n: 10 }, undefined, 'Could not load posts'); const a = r.ok ? (Array.isArray(r.data) ? r.data : r.data && r.data.posts || []) : []; return r.ok ? { ok: true, posts: a.map(p => ({ id: p.id, title: p.title, text: p.text, createdAt: p.createdAt })) } : { ok: false, error: r.error } }
function bestFileUrl (f) { const v = (f.versions || []).filter(x => x.file && x.file.url); return v.length ? v[v.length - 1].file.url : f.thumbnailUrl || f.imageUrl || '' }
async function getInventory (tag) { const r = await core.request('GET', '/files', { tag, n: 60 }, undefined, `Could not load ${tag}`); return r.ok && Array.isArray(r.data) ? { ok: true, items: r.data.map(f => ({ id: f.id, name: f.name || tag, url: bestFileUrl(f) })).filter(i => i.url) } : { ok: false, error: r.error } }
async function getPrints () { let id = core.getCurrentUserId(); if (!id) { const u = await fetchUser(); if (!u.ok) return u; id = core.getCurrentUserId() } const r = await core.request('GET', `/prints/user/${encodeURIComponent(id)}`, { n: 60 }, undefined, 'Could not load prints'); return r.ok && Array.isArray(r.data) ? { ok: true, items: r.data.map(p => ({ id: p.id, name: p.note || 'Print', url: p.files && (p.files.image || p.files.fileUrl) || p.image || '' })).filter(i => i.url) } : { ok: false, error: r.error } }
const imageCache = new Map()
// The VRChat login only ever goes to VRChat: pictures can also come from other sites.
const isVrchatHost = url => { try { const u = new URL(url); return u.protocol === 'https:' && /(^|\.)vrchat\.(cloud|com)$/.test(u.hostname) } catch (_) { return false } }
async function imageData (url) {
  if (!url) return { ok: false, error: 'no url' }; if (imageCache.has(url)) return { ok: true, data: imageCache.get(url) }
  // Only VRChat's own (auth-gated) file URLs go through the API pacer; CDN/other hosts don't.
  const fetchIt = async () => {
    try {
      const r = await axios.get(url, { headers: { 'User-Agent': `${core.APP.name}/${core.APP.version} (${core.APP.contact})`, ...(isVrchatHost(url) ? { Cookie: core.persistedCookieHeader() } : {}) }, responseType: 'arraybuffer', validateStatus: () => true, timeout: 20000, maxContentLength: 25 * 1024 * 1024 })
      if (r.status === 429) { core.noteRateLimit(parseInt(r.headers['retry-after'], 10)); return { ok: false, error: 'HTTP 429', status: 429 } }
      if (r.status !== 200) return { ok: false, error: `HTTP ${r.status}` }
      const out = `data:${r.headers['content-type'] || 'image/png'};base64,${Buffer.from(r.data).toString('base64')}`; if (imageCache.size < 300) imageCache.set(url, out); return { ok: true, data: out }
    } catch (e) { return { ok: false, error: e.message || 'Image request failed' } }
  }
  return isVrchatHost(url) ? core.paced(`GET ${new URL(url).pathname.replace(/^\/api\/1/, '')}`, fetchIt) : fetchIt()
}

async function getAvatar (id) { const r = await core.request('GET', `/avatars/${encodeURIComponent(id)}`, undefined, undefined, 'Could not load avatar'); if (!r.ok || !r.data || !r.data.id) return { ok: false, error: r.error }; const a = r.data; return { ok: true, avatar: { id: a.id, name: a.name, description: a.description, image: a.thumbnailImageUrl || a.imageUrl, authorName: a.authorName, authorId: a.authorId, releaseStatus: a.releaseStatus, platforms: [...new Set((a.unityPackages || []).map(p => p.platform).filter(Boolean))], performance: [...new Set((a.unityPackages || []).map(p => p.performanceRating).filter(Boolean))], created: a.created_at, updated: a.updated_at } } }
async function getGroupMembers (id) { const r = await core.request('GET', `/groups/${encodeURIComponent(id)}/members`, { n: 50 }, undefined, 'Could not load members'); return r.ok && Array.isArray(r.data) ? { ok: true, members: r.data.map(m => ({ id: m.user && m.user.id || m.userId, name: m.user && m.user.displayName || '', icon: m.user && (m.user.userIcon || m.user.iconUrl || m.user.currentAvatarThumbnailImageUrl) || '', roleIds: m.roleIds || [], isOwner: m.isGroupRepresentation || false })) } : { ok: false, error: r.error } }
async function getGroupRoles (id) { const r = await core.request('GET', `/groups/${encodeURIComponent(id)}/roles`, undefined, undefined, 'Could not load roles'); return r.ok && Array.isArray(r.data) ? { ok: true, roles: r.data.map(x => ({ id: x.id, name: x.name, permissions: x.permissions || [] })) } : { ok: false, error: r.error } }
async function getModerations () { const r = await core.request('GET', '/auth/user/playermoderations', undefined, undefined, 'Could not load moderations'); return r.ok && Array.isArray(r.data) ? { ok: true, moderations: r.data.map(m => ({ id: m.id, type: m.type, targetUserId: m.targetUserId, targetName: m.targetDisplayName })) } : { ok: false, error: r.error } }

async function getMessages (type) { let id = core.getCurrentUserId(); if (!id) { const u = await fetchUser(); if (!u.ok) return u; id = core.getCurrentUserId() } const r = await core.request('GET', `/message/${encodeURIComponent(id)}/${encodeURIComponent(type)}`, undefined, undefined, 'Could not load messages'); return r.ok && Array.isArray(r.data) ? { ok: true, messages: r.data.map(m => ({ slot: m.slot, message: m.message })) } : { ok: false, error: r.error } }
async function updateMessage (type, slot, message) { let id = core.getCurrentUserId(); if (!id) { const u = await fetchUser(); if (!u.ok) return u; id = core.getCurrentUserId() } const r = await simple('PUT', `/message/${encodeURIComponent(id)}/${encodeURIComponent(type)}/${encodeURIComponent(slot)}`, { message }, 'Update message failed'); return r.ok ? { ok: true } : r }
async function getGroupGalleries (id) { const r = await core.request('GET', `/groups/${encodeURIComponent(id)}/galleries`, undefined, undefined, 'Could not load galleries'); return r.ok && Array.isArray(r.data) ? { ok: true, galleries: r.data.map(g => ({ id: g.id, name: g.name })) } : { ok: false, error: r.error } }
async function getGroupGalleryImages (groupId, galleryId) { const r = await core.request('GET', `/groups/${encodeURIComponent(groupId)}/galleries/${encodeURIComponent(galleryId)}`, { n: 30 }, undefined, 'Could not load images'); return r.ok && Array.isArray(r.data) ? { ok: true, images: r.data.map(i => i.imageUrl).filter(Boolean) } : { ok: false, error: r.error } }
async function setNote (id, note) { const r = await simple('POST', '/userNotes', { targetUserId: id, note }, 'Save note failed'); return r.ok ? { ok: true } : r }
async function moderate (id, type) { const r = await simple('POST', '/auth/user/playermoderations', { moderated: id, type }, 'Moderation failed'); return r.ok ? { ok: true } : r }
async function unmoderate (id, type) { const r = await simple('PUT', '/auth/user/unplayermoderate', { moderated: id, type }, 'Un-moderation failed'); return r.ok ? { ok: true } : r }
async function getFavoriteFriendIds () {
  const favorites = new Map()
  for (let offset = 0; offset < 5000; offset += 100) {
    const r = await core.request('GET', '/favorites', { type: 'friend', n: 100, offset }, undefined, 'Could not load favorite friends')
    if (!r.ok || !Array.isArray(r.data)) return { ok: false, error: r.error || 'Could not load favorite friends' }
    const before = favorites.size
    for (const item of r.data) if (item.favoriteId) favorites.set(item.favoriteId, item.tags?.[0] || 'group_0')
    if (r.data.length < 100) return { ok: true, ids: [...favorites.keys()], groups: Object.fromEntries(favorites) }
    if (favorites.size === before) return { ok: false, error: 'VRChat repeated a favorite-friend page. Try refreshing later.' }
  }
  return { ok: false, error: 'Favorite-friend list exceeded the paging limit.' }
}

async function updateProfile (fields = {}) {
  const me = await fetchUser(); if (!me.ok) return me
  const id = me.user.id
  if (fields.expectedUserId && fields.expectedUserId !== id) return { ok: false, error: 'Your VRChat account changed. Reload the profile before saving.' }
  const guard = () => core.isLoggedIn() && core.getCurrentUserId() === id
  const userFields = {}; const profileFields = {}
  for (const key of ['status', 'statusDescription', 'pronouns']) if (Object.hasOwn(fields, key)) userFields[key] = fields[key]
  for (const key of ['bio', 'bioLinks']) if (Object.hasOwn(fields, key)) profileFields[key] = fields[key]
  let user = me.user
  try {
    if (Object.keys(userFields).length) {
      const r = await core.request('PUT', `/users/${encodeURIComponent(id)}`, undefined, userFields, 'Status/pronouns update failed', guard)
      if (!r.ok) return r
      if (r.data) user = { ...user, ...pickUser(r.data) }
    }
    if (Object.keys(profileFields).length) {
      const r = await core.request('PUT', `/profile/${encodeURIComponent(id)}`, undefined, profileFields, 'Bio/links update failed (status/pronouns may already be saved)', guard)
      if (!r.ok) return r
    }
    return { ok: true, user: { ...user, ...userFields, ...profileFields } }
  } finally { invalidateProfile(id) }
}
function invalidateProfile (id) {
  for (const key of ['self', `user:${id}`, `userBasic:${id}`, `publicProfile:${id}`]) core.invalidate(key)
}

// Fresh ownership checks protect both the picker and the final apply operation.
async function getImageTarget (kind, id) {
  if (!['icon', 'banner', 'avatar', 'world'].includes(kind)) return { ok: false, error: 'Unknown image target.' }
  if (!core.isLoggedIn()) return { ok: false, error: 'Sign into VRChat first.' }
  const me = await fetchUser(); if (!me.ok) return me
  const accountId = me.user.id
  if (['icon', 'banner'].includes(kind)) {
    const p = await getPublicProfile(accountId)
    if (!p.ok) return p
    const plus = p.profile.hasVrcPlus || me.user.hasVrcPlus
    if (kind === 'banner' && !plus) return { ok: false, error: 'A custom profile banner needs an active VRChat Plus subscription.' }
    return { ok: true, accountId, id: accountId, kind, name: me.user.displayName, image: kind === 'icon' ? p.profile.iconUrl || me.user.userIcon : p.profile.bannerUrl || p.profile.bannerCustomUrl || me.user.profilePicOverride }
  }
  const prefix = kind === 'avatar' ? 'avtr' : 'wrld'
  if (!new RegExp(`^${prefix}_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`, 'i').test(id || '')) return { ok: false, error: 'Invalid content ID.' }
  const r = await core.request('GET', `/${kind === 'avatar' ? 'avatars' : 'worlds'}/${id}`, undefined, undefined, 'Could not verify content ownership')
  if (!r.ok) return r
  if (r.data?.authorId !== accountId) return { ok: false, error: 'You can only change images for your own uploads.' }
  return { ok: true, accountId, id, kind, name: r.data.name, image: r.data.imageUrl || r.data.thumbnailImageUrl }
}

async function uploadManagedImage (target, png) {
  const guard = () => core.isLoggedIn() && core.getCurrentUserId() === target.accountId
  // The current API has a dedicated content-thumbnail purpose, avatarimage.
  const tag = target.kind === 'icon' ? 'icon' : target.kind === 'banner' ? 'gallery' : 'avatarimage'
  const r = await core.call('uploadImage', { body: { file: new Blob([png], { type: 'image/png' }), tag } }, null, 'Image upload failed', guard)
  if (!r.ok) return r
  return resolveManagedImage(target, r.data?.id, r.data)
}

async function resolveManagedImage (target, fileId, initialFile) {
  const guard = () => core.isLoggedIn() && core.getCurrentUserId() === target.accountId
  if (!/^file_[0-9a-f-]{36}$/i.test(fileId || '')) return { ok: false, error: 'VRChat did not return a valid image file.' }
  let file = initialFile
  for (let attempt = 0; attempt < 5; attempt++) {
    if (!guard()) return { ok: false, error: 'VRChat account changed. Reload and try again.' }
    if (!file) {
      const result = await core.request('GET', `/file/${fileId}`, undefined, undefined, 'Could not check uploaded image', guard)
      if (!result.ok) return { ...result, fileId }
      file = result.data
    }
    const completed = managedImageUrl(target, file)
    if (completed.ok || !completed.processing) return completed
    if (attempt < 4) { await new Promise(resolve => setTimeout(resolve, 1500)); file = null }
  }
  return { ok: false, fileId, error: 'VRChat is still processing the image. Retry to apply the same upload.' }
}
function managedImageUrl (target, file) {
  if (!/^file_[0-9a-f-]{36}$/i.test(file?.id || '') || file.ownerId !== target.accountId) return { ok: false, error: 'VRChat did not return an owned image file.' }
  const version = (file.versions || []).filter(v => v.status === 'complete' && v.file?.status === 'complete' && Number.isSafeInteger(v.version) && v.version > 0).sort((a, b) => b.version - a.version)[0]
  if (!version) return { ok: false, processing: true }
  return { ok: true, imageUrl: `https://api.vrchat.cloud/api/1/file/${file.id}/${version.version}/file` }
}

async function applyManagedImage (target, imageUrl) {
  const guard = () => core.isLoggedIn() && core.getCurrentUserId() === target.accountId
  if (!guard()) return { ok: false, error: 'VRChat account changed. Reload and try again.' }
  if (!/^https:\/\/api\.vrchat\.cloud\/api\/1\/file\/file_[0-9a-f-]{36}\/[1-9]\d*\/file$/i.test(imageUrl)) return { ok: false, error: 'Invalid uploaded image URL.' }
  const profile = ['icon', 'banner'].includes(target.kind)
  const body = target.kind === 'icon' ? { userIcon: imageUrl } : target.kind === 'banner' ? { bannerCustomUrl: imageUrl, bannerType: 'customImage' } : { imageUrl }
  const url = profile ? `/profile/${target.accountId}` : `/${target.kind === 'avatar' ? 'avatars' : 'worlds'}/${target.id}`
  const r = await core.request('PUT', url, undefined, body, 'Image uploaded, but applying it failed. Retry to apply the same upload.', guard)
  if (!r.ok) return r
  if (profile) invalidateProfile(target.accountId)
  else { core.invalidate(`${target.kind}:${target.id}`); core.invalidate('self') }
  const checked = await core.request('GET', url, undefined, undefined, 'Image saved, but could not verify it. Reload to check.', guard)
  if (!checked.ok) return checked
  const saved = target.kind === 'icon' ? checked.data?.iconUrl || checked.data?.userIcon : target.kind === 'banner' ? checked.data?.bannerCustomUrl || checked.data?.bannerUrl : checked.data?.imageUrl
  const fileId = imageUrl.match(/\/file\/(file_[^/]+)\//)[1]
  if (!saved || !String(saved).includes(fileId)) return { ok: false, error: 'VRChat did not apply the selected image. Retry or check your account permissions.' }
  return { ok: true, imageUrl }
}
async function selectAvatar (id, guard) { const r = await core.request('PUT', `/avatars/${encodeURIComponent(id)}/select`, undefined, {}, 'Select avatar failed', guard); return r.ok ? { ok: true } : r }
async function deleteAvatar (id) { const r = await simple('DELETE', `/avatars/${encodeURIComponent(id)}`, undefined, 'Delete avatar failed'); return r.ok ? { ok: true } : r }
async function createInstance (worldId, access, region) { let me = core.getCurrentUserId(); if (!me) { const u = await fetchUser(); if (!u.ok) return u; me = core.getCurrentUserId() } const b = { worldId, region: region || 'us' }; if (access === 'public') b.type = 'public'; else if (access === 'friends+') { b.type = 'hidden'; b.ownerId = me } else if (access === 'friends') { b.type = 'friends'; b.ownerId = me } else { b.type = 'private'; b.ownerId = me; if (access === 'invite+') b.canRequestInvite = true } const r = await core.request('POST', '/instances', undefined, b, 'Create instance failed'); if (!r.ok || !r.data) return { ok: false, error: r.error }; const instanceId = r.data.instanceId || String(r.data.id || '').split(':')[1]; return { ok: true, instanceId, location: r.data.location || `${worldId}:${instanceId}`, worldId } }
async function createGroupInstance (worldId, groupId, access, region) { const b = { worldId, type: 'group', region: region || 'us', ownerId: groupId, groupAccessType: access || 'members', roleIds: [] }; const r = await core.request('POST', '/instances', undefined, b, 'Create group instance failed'); if (!r.ok || !r.data) return { ok: false, error: r.error }; const instanceId = r.data.instanceId || String(r.data.id || '').split(':')[1]; return { ok: true, instanceId, location: r.data.location || `${worldId}:${instanceId}`, worldId } }
async function inviteSelf (location) { const r = await simple('POST', `/invite/myself/to/${encodeURIComponent(location)}`, {}, 'Self-invite failed'); return r.ok ? { ok: true } : r }
async function groupInvite (groupId, userId) { const r = await simple('POST', `/groups/${encodeURIComponent(groupId)}/invites`, { userId }, 'Group invite failed'); return r.ok ? { ok: true } : r }

async function searchUsers (q) { const r = await core.request('GET', '/users', { search: q, n: 24 }, undefined, 'User search failed'); return r.ok && Array.isArray(r.data) ? { ok: true, users: r.data.map(u => ({ id: u.id, displayName: u.displayName, statusDescription: u.statusDescription, status: u.status, image: u.userIcon || u.iconUrl || u.profilePicOverride || u.currentAvatarThumbnailImageUrl || '' })) } : { ok: false, error: r.error } }
async function searchWorlds (q) { const r = await core.request('GET', '/worlds', { search: q, n: 24, sort: 'relevance', order: 'descending' }, undefined, 'World search failed'); return r.ok && Array.isArray(r.data) ? { ok: true, worlds: r.data.map(w => ({ id: w.id, name: w.name, image: w.thumbnailImageUrl || w.imageUrl, authorName: w.authorName, visits: w.visits, favorites: w.favorites, occupants: w.occupants })) } : { ok: false, error: r.error } }
async function searchGroups (q) { const r = await core.request('GET', '/groups', { query: q, n: 24 }, undefined, 'Group search failed'); return r.ok && Array.isArray(r.data) ? { ok: true, groups: r.data.map(g => ({ id: g.id, name: g.name, shortCode: g.shortCode, icon: g.iconUrl || '', members: g.memberCount })) } : { ok: false, error: r.error } }
function getWorld (id) { return core.memo(`world:${id}`, 300000, async () => { const r = await core.request('GET', `/worlds/${encodeURIComponent(id)}`, undefined, undefined, 'Could not load world'); return r.ok && r.data && r.data.id ? { ok: true, world: r.data } : { ok: false, error: r.error, status: r.status } }, 600000) }
function getWorldName (id) { if (!id || !/^wrld_/.test(id)) return Promise.resolve({ ok: false, error: 'bad id' }); return core.memo(`worldName:${id}`, 1800000, async () => { const r = await getWorld(id); return r.ok ? { ok: true, name: r.world.name || '' } : r }, 600000) }
function getGroup (id) { return core.memo(`group:${id}`, 300000, async () => { const r = await core.request('GET', `/groups/${encodeURIComponent(id)}`, undefined, undefined, 'Could not load group'); return r.ok && r.data && r.data.id ? { ok: true, group: r.data } : { ok: false, error: r.error } }) }
function favTag (type) { return type === 'world' ? 'worlds1' : type === 'avatar' ? 'avatars1' : 'group_0' }
async function addFavorite (type, id, group) { const r = await simple('POST', '/favorites', { type, favoriteId: id, tags: [group || favTag(type)] }, 'Add favorite failed'); return r.ok ? { ok: true } : r }
async function removeFavorite (favoriteId) { const list = await core.request('GET', '/favorites', { n: 200 }, undefined, 'Could not list favorites'); const rec = list.ok && Array.isArray(list.data) ? list.data.find(f => f.favoriteId === favoriteId) : null; if (!rec) return { ok: false, error: 'Not in your favorites' }; const r = await simple('DELETE', `/favorites/${encodeURIComponent(rec.id)}`, undefined, 'Remove favorite failed'); return r.ok ? { ok: true } : r }
// Page through one of the account's own content lists (/worlds or /avatars with
// user=me). VRChat caps each page (avatars at 50); larger accounts used to see only
// their first page. Stops on a short page, a page that adds nothing new (VRChat
// repeating itself), or MY_CONTENT_MAX items.
const MY_CONTENT_MAX = 2000
async function pageMyContent (path, query, pageSize, error) {
  const items = new Map()
  for (let offset = 0; offset < MY_CONTENT_MAX; offset += pageSize) {
    const r = await core.request('GET', path, { ...query, n: pageSize, offset }, undefined, error)
    if (!r.ok || !Array.isArray(r.data)) {
      // Keep what was already loaded rather than failing the whole list on a later page.
      return items.size ? { ok: true, items: [...items.values()], partial: true } : { ok: false, error: r.error }
    }
    const before = items.size
    for (const item of r.data) if (item && item.id && !items.has(item.id)) items.set(item.id, item)
    if (r.data.length < pageSize || items.size === before) break
  }
  return { ok: true, items: [...items.values()] }
}
async function getMyWorlds () {
  const r = await pageMyContent('/worlds', { user: 'me', releaseStatus: 'all', sort: 'updated', order: 'descending' }, 100, 'Could not load worlds')
  return r.ok ? { ok: true, partial: !!r.partial, worlds: r.items.map(w => ({ id: w.id, name: w.name, image: w.thumbnailImageUrl || w.imageUrl, visits: w.visits, favorites: w.favorites, releaseStatus: w.releaseStatus })) } : { ok: false, error: r.error }
}
async function getMyAvatars () {
  const r = await pageMyContent('/avatars', { releaseStatus: 'all', user: 'me', sort: 'updated', order: 'descending' }, 50, 'Could not load avatars')
  return r.ok ? { ok: true, partial: !!r.partial, avatars: r.items.map(a => ({ id: a.id, name: a.name, image: a.thumbnailImageUrl || a.imageUrl, releaseStatus: a.releaseStatus })) } : { ok: false, error: r.error }
}
async function getMutualFriends (id) { const r = await core.request('GET', `/users/${encodeURIComponent(id)}/mutuals`, { n: 100 }, undefined, 'Could not load mutual friends'); if (r.status === 403) return { ok: false, off: true, error: 'This user has Shared Connections turned off.' }; return r.ok && Array.isArray(r.data) ? { ok: true, friends: r.data.map(pickFriend) } : { ok: false, error: r.error } }
// The /worlds/favorites and /avatars/favorites endpoints return the World/Avatar objects
// themselves, which don't carry which favorite group (tags1/2/3...) each one is filed under —
// so without this, every item silently fell back to the default group ("worlds1"/"avatars1")
// and the other groups looked empty even though VRChat had items in them. The group tag only
// exists on the plain Favorite record from /favorites, so fetch that in parallel and merge by id
// (same approach VRCX uses).
async function favoriteGroupTags (type, fallback) {
  const r = await pageMyContent('/favorites', { type }, 100, 'Could not load favorites')
  const tags = {}
  if (r.ok) for (const f of r.items) tags[f.favoriteId] = (f.tags && f.tags[0]) || fallback
  return tags
}
async function getFavoriteWorlds () {
  const [favRes, tags] = await Promise.all([pageMyContent('/worlds/favorites', {}, 100, 'Could not load favorites'), favoriteGroupTags('world', 'worlds1')])
  return favRes.ok ? { ok: true, worlds: favRes.items.map(w => ({ id: w.id, name: w.name, image: w.thumbnailImageUrl || w.imageUrl, visits: w.visits, favorites: w.favorites, group: tags[w.id] || w.favoriteGroup || Array.isArray(w.favoriteGroups) && w.favoriteGroups[0] || 'worlds1' })) } : { ok: false, error: favRes.error }
}
async function getFavoriteAvatars () {
  const [favRes, tags] = await Promise.all([pageMyContent('/avatars/favorites', {}, 100, 'Could not load favorite avatars'), favoriteGroupTags('avatar', 'avatars1')])
  return favRes.ok ? { ok: true, avatars: favRes.items.map(a => ({ id: a.id, name: a.name, image: a.thumbnailImageUrl || a.imageUrl, releaseStatus: a.releaseStatus, group: tags[a.id] || a.favoriteGroup || Array.isArray(a.favoriteGroups) && a.favoriteGroups[0] || 'avatars1' })) } : { ok: false, error: favRes.error }
}
async function getFavoriteGroups (type = 'world') { const r = await core.request('GET', '/favorite/groups', { type, n: 25 }, undefined, 'Could not load favorite groups'); return r.ok && Array.isArray(r.data) ? { ok: true, groups: r.data.map(g => ({ name: g.name, displayName: g.displayName })) } : { ok: false, error: r.error } }
async function getMyGroups () { let id = core.getCurrentUserId(); if (!id) { const u = await fetchUser(); if (!u.ok) return u; id = core.getCurrentUserId() } return getUserGroups(id) }
async function getGroupEvents (id) { const r = await core.request('GET', `/groups/${encodeURIComponent(id)}/events`, { n: 20 }, undefined, 'Could not list events'); const a = r.ok ? (Array.isArray(r.data) ? r.data : r.data && r.data.results || []) : []; return r.ok ? { ok: true, events: a.map(e => ({ id: e.id, title: e.title || e.name, startsAt: e.startsAt || e.startTime, endsAt: e.endsAt || e.endTime || null, description: e.description, groupId: id })) } : { ok: false, error: r.error } }
function getNotifications () { return core.memo('notifs', 30000, async () => { const r = await core.request('GET', '/auth/user/notifications', { n: 100 }, undefined, 'Could not list notifications'); return r.ok && Array.isArray(r.data) ? { ok: true, notifications: r.data } : { ok: false, error: r.error } }) }
async function acceptFriendRequest (id) { const r = await simple('PUT', `/auth/user/notifications/${encodeURIComponent(id)}/accept`, undefined, 'Accept failed'); core.invalidate('notifs'); return r.ok ? { ok: true } : r }
async function hideNotification (id) { const r = await simple('PUT', `/auth/user/notifications/${encodeURIComponent(id)}/hide`, undefined, 'Dismiss failed'); core.invalidate('notifs'); return r.ok ? { ok: true } : r }
function logout () { clearAccountData(); core.logout() }
// Pictures can be private to the account that loaded them, and friends belong to one account.
function clearAccountData () { imageCache.clear(); stragglers.clear() }

module.exports = {
  login, verify2fa, fetchUser, mapStatus, isLoggedIn: core.isLoggedIn, logout, clearAccountData, invalidate: core.invalidate,
  getFriends, getAllFriends, getUser, getUserBasic, getUsersBasic, getPublicProfile, sendFriendRequest, requestInvite, unfriend, inviteUser, getUserGroups, getUserWorlds,
  getMutualFriends, getFavoriteWorlds, getFavoriteAvatars, getFavoriteGroups, sendBoop, getMyAvatars, getMyWorlds, addFavorite, removeFavorite,
  searchUsers, searchWorlds, searchGroups, getWorld, getWorldName, getGroup, parseInstance,
  updateProfile, selectAvatar, deleteAvatar, createInstance, createGroupInstance, inviteSelf, groupInvite, isRateLimited: core.isRateLimited, getApiStats: core.getStats,
  setNote, moderate, unmoderate, getFavoriteFriendIds, getOnlineCount, getGroupPosts,
  getMessages, updateMessage, getGroupGalleries, getGroupGalleryImages,
  getAvatar, getGroupMembers, getGroupRoles, getModerations,
  getInventory, getPrints, imageData,
  getImageTarget, uploadManagedImage, resolveManagedImage, applyManagedImage,
  getMyGroups, getGroupEvents, getNotifications, acceptFriendRequest, hideNotification,
  normalizePublicProfile
}
