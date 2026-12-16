// modules/vrchat/groups/groupModeration.js
// Group moderation through VRChat's own API: bans, kicks, join requests, roles, open
// instances, audit log.
// Rules (docs/VRCHAT_FEATURE_ROADMAP.md): every action re-checks your permission with
// VRChat first, batches are capped, spaced out, stoppable and end at the first rate limit,
// and the window asks before anything is sent. MAIN process.

const PERMISSIONS = {
  bans: 'group-bans-manage', ban: 'group-bans-manage', unban: 'group-bans-manage',
  kick: 'group-members-remove',
  requests: 'group-invites-manage', accept: 'group-invites-manage', reject: 'group-invites-manage', block: 'group-invites-manage',
  addRole: 'group-roles-assign', removeRole: 'group-roles-assign',
  instances: 'group-instance-manage', closeInstance: 'group-instance-manage',
  audit: 'group-audit-view'
}
const PERMISSION_LABELS = {
  'group-bans-manage': 'Manage group bans', 'group-members-remove': 'Remove group members',
  'group-invites-manage': 'Manage group invites', 'group-roles-assign': 'Assign group roles', 'group-audit-view': 'View audit log', 'group-instance-manage': 'Manage group instances'
}
const MAX_BATCH = 25
const GAP_MS = 1500
const PAGE = 50
const isId = (value, prefix) => new RegExp(`^${prefix}_[0-9a-zA-Z-]{8,}$`).test(String(value || ''))
// Very old accounts have short ids without a prefix.
const isUser = value => isId(value, 'usr') || /^[0-9a-zA-Z]{10}$/.test(String(value || ''))

// "wrld_…:12345~group(grp_…)~…", and only of this group.
const isInstanceOf = (groupId, value) => /^wrld_[0-9a-zA-Z-]{8,}:[\w~().@+-]+$/.test(String(value || '')) && String(value).includes(`~group(${groupId})`)

const can = (permissions, action) => permissions.includes('*') || permissions.includes(PERMISSIONS[action])

function createGroupModeration ({ core, onProgress = () => {}, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)) }) {
  let job = null // { stop }
  const groupUrl = id => `/groups/${encodeURIComponent(id)}`

  // Always asks VRChat: a cached answer could be from before your role was removed.
  async function access (groupId) {
    if (!isId(groupId, 'grp')) return { ok: false, error: 'That is not a group ID' }
    const r = await core.request('GET', groupUrl(groupId), undefined, undefined, 'Could not check your group permissions')
    if (!r.ok || !r.data) return { ok: false, error: r.error, rateLimited: r.rateLimited || r.status === 429 }
    const me = r.data.myMember || {}
    const permissions = Array.isArray(me.permissions) ? me.permissions : []
    return {
      ok: true,
      ownerId: r.data.ownerId || '',
      userId: me.userId || core.getCurrentUserId(),
      allowed: Object.fromEntries(Object.keys(PERMISSIONS).map(a => [a, can(permissions, a)]))
    }
  }
  function denied (action) { return { ok: false, error: `You need the "${PERMISSION_LABELS[PERMISSIONS[action]]}" permission in this group` } }

  const person = m => ({
    id: m.userId || (m.user && m.user.id) || '',
    name: (m.user && m.user.displayName) || m.userId || '',
    icon: (m.user && (m.user.iconUrl || m.user.thumbnailUrl || m.user.currentAvatarThumbnailImageUrl)) || '',
    roleIds: m.roleIds || [],
    joinedAt: m.joinedAt || null,
    bannedAt: m.bannedAt || null
  })
  const PATHS = { members: 'members', bans: 'bans', requests: 'requests', audit: 'auditLogs' }
  async function list (groupId, what, offset = 0) {
    if (what === 'instances' && isId(groupId, 'grp')) {
      const r = await core.request('GET', `${groupUrl(groupId)}/instances`, undefined, undefined, 'Could not load the open instances')
      if (!r.ok) return r.status === 403 ? denied(what) : { ok: false, error: r.error }
      const rows = (Array.isArray(r.data) ? r.data : []).filter(x => x && isInstanceOf(groupId, x.location))
      return {
        ok: true,
        more: false,
        next: rows.length,
        items: rows.map(x => ({ id: x.location, name: `${(x.world && x.world.name) || 'World'} #${String(x.location).split(':')[1].split('~')[0]}`, players: Number(x.memberCount) || 0, icon: '', roleIds: [] }))
      }
    }
    if (!isId(groupId, 'grp') || !PATHS[what]) return { ok: false, error: 'Nothing to list' }
    const start = Math.max(0, Math.floor(Number(offset) || 0))
    const r = await core.request('GET', `${groupUrl(groupId)}/${PATHS[what]}`, { n: PAGE, offset: start }, undefined, `Could not load ${what}`)
    if (!r.ok) return r.status === 403 && PERMISSIONS[what] ? denied(what) : { ok: false, error: r.error }
    if (what === 'audit') {
      const rows = (r.data && r.data.results) || []
      return {
        ok: true,
        more: !!(r.data && r.data.hasNext),
        next: start + rows.length,
        items: rows.map(x => ({ id: x.id, at: x.created_at, actor: x.actorDisplayName || x.actorId || '', type: x.eventType || '', text: x.description || '', targetId: x.targetId || '' }))
      }
    }
    const rows = Array.isArray(r.data) ? r.data : []
    return { ok: true, more: rows.length === PAGE, next: start + rows.length, items: rows.map(person).filter(p => p.id) }
  }

  function send (groupId, action, userId, roleId) {
    const g = groupUrl(groupId); const u = encodeURIComponent(userId)
    switch (action) {
      case 'ban': return core.request('POST', `${g}/bans`, undefined, { userId }, 'Ban failed')
      case 'unban': return core.request('DELETE', `${g}/bans/${u}`, undefined, undefined, 'Unban failed')
      case 'kick': return core.request('DELETE', `${g}/members/${u}`, undefined, undefined, 'Kick failed')
      case 'accept': return core.request('PUT', `${g}/requests/${u}`, undefined, { action: 'accept' }, 'Accept failed')
      case 'reject': return core.request('PUT', `${g}/requests/${u}`, undefined, { action: 'reject' }, 'Reject failed')
      case 'block': return core.request('PUT', `${g}/requests/${u}`, undefined, { action: 'reject', block: true }, 'Block failed')
      // Without hardClose: nobody new can join, the people inside are not thrown out.
      case 'closeInstance': return core.request('DELETE', `/instances/${u}`, undefined, undefined, 'Closing the instance failed')
      case 'addRole': return core.request('PUT', `${g}/members/${u}/roles/${encodeURIComponent(roleId)}`, undefined, undefined, 'Adding the role failed')
      case 'removeRole': return core.request('DELETE', `${g}/members/${u}/roles/${encodeURIComponent(roleId)}`, undefined, undefined, 'Removing the role failed')
    }
  }

  async function act ({ groupId, action, userIds, roleId } = {}) {
    if (job) return { ok: false, error: 'Another group action is still running' }
    if (!PERMISSIONS[action] || ['bans', 'requests', 'instances', 'audit'].includes(action)) return { ok: false, error: 'Unknown action' }
    const ids = [...new Set((Array.isArray(userIds) ? userIds : []).map(String))]
    if (!ids.length) return { ok: false, error: 'Pick at least one entry' }
    if (ids.length > MAX_BATCH) return { ok: false, error: `At most ${MAX_BATCH} at once` }
    if (action === 'closeInstance') {
      if (ids.some(id => !isInstanceOf(groupId, id))) return { ok: false, error: 'One of those is not an instance of this group' }
    } else if (ids.some(id => !isUser(id))) return { ok: false, error: 'One of those is not a user ID' }
    if (/Role$/.test(action) && !isId(roleId, 'grol')) return { ok: false, error: 'Pick a role first' }
    const current = job = { stop: false }
    const done = []; const failed = []
    try {
      const me = await access(groupId)
      if (!me.ok) return { ok: false, error: me.error }
      if (!me.allowed[action]) return denied(action)
      let note = ''
      for (const [i, id] of ids.entries()) {
        if (current.stop) { note = 'Stopped'; break }
        if (['ban', 'kick'].includes(action) && (id === me.userId || id === me.ownerId)) { failed.push({ id, error: id === me.userId ? 'That is you' : 'That is the group owner' }); continue }
        if (i) { await sleep(GAP_MS); if (current.stop) { note = 'Stopped'; break } }
        const r = await send(groupId, action, id, roleId)
        if (r.ok) done.push(id)
        else {
          failed.push({ id, error: r.error || 'failed' })
          if (r.rateLimited || r.status === 429) { note = 'VRChat asked KitsuNexus to slow down, so the rest were not sent'; break }
          if (r.status === 401 || r.status === 403) { note = 'VRChat refused, so the rest were not sent'; break }
        }
        onProgress({ groupId, action, done: done.length, failed: failed.length, total: ids.length })
      }
      core.invalidate(`group:${groupId}`)
      return { ok: true, done, failed, skipped: ids.length - done.length - failed.length, note }
    } finally { if (job === current) job = null }
  }

  return { access, list, act, stop: () => { if (job) job.stop = true; return !!job } }
}

module.exports = { createGroupModeration, PERMISSIONS, MAX_BATCH }
