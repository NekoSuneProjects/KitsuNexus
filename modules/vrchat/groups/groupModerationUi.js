// modules/vrchat/groups/groupModerationUi.js
// The Moderation part of the group window. Shown only when your role in the group allows
// at least one action; groupModeration.js checks the permission again before sending.
// RENDERER process. Everything is built with textContent, so names can't inject HTML.

const LISTS = {
  members: { label: 'Members', actions: ['kick', 'ban', 'addRole', 'removeRole'] },
  requests: { label: 'Join requests', actions: ['accept', 'reject', 'block'] },
  bans: { label: 'Bans', actions: ['unban'] },
  instances: { label: 'Open instances', actions: ['closeInstance'] },
  audit: { label: 'Audit log', actions: [] }
}
// action: [button, question before the names, question before the group name]
const ACTIONS = {
  kick: ['Kick', 'Kick', 'from'],
  ban: ['Ban', 'Ban', 'from'],
  unban: ['Unban', 'Unban', 'in'],
  accept: ['Accept', 'Accept', 'into'],
  reject: ['Reject', 'Reject the join request of', 'for'],
  block: ['Reject & block', 'Reject and block further join requests from', 'for'],
  closeInstance: ['Close instance', 'Close to new people (those inside stay):', 'of'],
  addRole: ['Give role', 'Give the role', 'in'],
  removeRole: ['Take role', 'Take the role', 'in']
}
const MAX = 25 // same cap as groupModeration.js
const isRoleAction = a => /Role$/.test(a)

function question (action, people, groupName, roleName) {
  const [, verb, word] = ACTIONS[action]
  const who = people.length === 1 ? people[0].name : `these ${people.length} ${action === 'closeInstance' ? 'instances' : 'people'}`
  const role = isRoleAction(action) ? ` "${roleName}" ${action === 'addRole' ? 'to' : 'from'}` : ''
  return `${verb}${role} ${who} ${word} ${groupName}?${people.length > 1 ? ` ${people.map(p => p.name).join(', ')}` : ''}`
}

function summary (r, people) {
  const nameOf = id => (people.find(p => p.id === id) || {}).name || id
  return [
    `${r.done.length} done`,
    r.failed.length ? `${r.failed.length} failed (${r.failed.map(f => `${nameOf(f.id)}: ${f.error}`).join('; ')})` : '',
    r.skipped ? `${r.skipped} not sent` : '',
    r.note
  ].filter(Boolean).join(' · ')
}

function createGroupModerationUi ({ api, confirmDialog, formatTime }) {
  let progress = null
  api.on('vrchat:groupModProgress', p => { if (progress) progress(p) })

  const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); Object.assign(n, props); n.append(...kids); return n }

  async function render (g) {
    const host = document.getElementById('grpModeration')
    if (!host || !((g.myMember && g.myMember.permissions) || []).length) return
    const access = await api.vrchatGroupAccess(g.id)
    if (!access.ok || !host.isConnected) return
    const lists = Object.entries(LISTS).filter(([what, l]) => access.allowed[what] || (what === 'members' && l.actions.some(a => access.allowed[a])))
    if (!lists.length) return

    const pick = el('select'); pick.append(...lists.map(([k, l]) => new Option(l.label, k)))
    const filter = el('input', { type: 'text', placeholder: 'Filter the loaded names…' })
    const rolePick = el('select')
    const listBox = el('div'); listBox.style.cssText = 'max-height:260px;overflow:auto;margin:6px 0'
    const more = el('button', { className: 'btn ghost', textContent: 'Load more' }); more.style.display = 'none'
    const buttons = el('div', { className: 'row' }); buttons.style.cssText = 'flex-wrap:wrap;margin-top:6px'
    const stop = el('button', { className: 'btn ghost', textContent: 'Stop' }); stop.style.display = 'none'
    const out = el('div', { className: 'muted' }); out.style.fontSize = '.78rem'
    host.replaceChildren(el('div', { className: 'um-sec', textContent: 'Moderation' }), el('div', { className: 'grid cols-2' }, pick, filter), listBox, more, rolePick, buttons, stop, out)

    let items = []; let next = 0; let roles = null; let busy = false; let request = 0
    const selected = new Set()

    function updateButtons () {
      pick.disabled = busy
      buttons.querySelectorAll('button').forEach(b => { b.disabled = busy || !selected.size || (isRoleAction(b.dataset.act) && !rolePick.value) })
    }
    function auditRow (x) {
      const row = el('div'); row.style.cssText = 'padding:4px 0;border-bottom:1px solid var(--border);font-size:.78rem'
      row.append(el('b', { textContent: x.actor }), ` ${x.text || x.type} `, el('span', { className: 'muted', textContent: x.at ? formatTime(x.at) : '' }))
      return row
    }
    function personRow (x) {
      const box = el('input', { type: 'checkbox', checked: selected.has(x.id), disabled: busy })
      box.addEventListener('change', () => {
        if (box.checked && selected.size >= MAX) { box.checked = false; out.textContent = `At most ${MAX} at once.`; return }
        if (box.checked) selected.add(x.id); else selected.delete(x.id)
        out.textContent = selected.size ? `${selected.size} selected` : ''
        updateButtons()
      })
      const roleNames = roles ? x.roleIds.map(id => (roles.find(r => r.id === id) || {}).name).filter(Boolean).join(', ') : ''
      return el('label', { className: 'rb-friend' }, box, el('div', { className: 'meta grow' }, el('div', { className: 'nm', textContent: x.name }), el('div', { className: 'lo', textContent: x.players === undefined ? roleNames : `${x.players} inside` })))
    }
    function draw () {
      const q = filter.value.trim().toLowerCase()
      const shown = items.filter(x => !q || `${x.name || ''} ${x.actor || ''} ${x.text || ''}`.toLowerCase().includes(q))
      listBox.replaceChildren(...shown.map(pick.value === 'audit' ? auditRow : personRow))
      if (!shown.length) listBox.append(el('div', { className: 'muted', textContent: items.length ? 'No match.' : 'Nothing here.' }))
    }
    async function load (reset) {
      const mine = ++request
      if (reset) { items = []; next = 0; selected.clear(); listBox.textContent = 'Loading…'; more.style.display = 'none' }
      updateButtons()
      const r = await api.vrchatGroupModList(g.id, pick.value, next)
      if (mine !== request) return
      if (!r.ok) { if (reset) listBox.textContent = r.error; else out.textContent = 'Error: ' + r.error; return }
      const known = new Set(items.map(x => x.id))
      items.push(...r.items.filter(x => !known.has(x.id)))
      next = r.next
      more.style.display = r.more ? '' : 'none'
      draw()
    }
    async function run (action) {
      const people = items.filter(x => selected.has(x.id))
      const roleId = rolePick.value
      if (!await confirmDialog(question(action, people, g.name, roleId ? rolePick.selectedOptions[0].textContent : ''))) return
      busy = true; stop.style.display = ''; out.textContent = 'Checking your permission…'
      updateButtons(); draw()
      let r
      try { r = await api.vrchatGroupModAct({ groupId: g.id, action, userIds: people.map(p => p.id), roleId }) } catch (err) { r = { ok: false, error: err.message } }
      busy = false; stop.style.display = 'none'
      if (r.ok) await load(true); else { updateButtons(); draw() }
      out.textContent = r.ok ? summary(r, people) : 'Error: ' + r.error
    }
    async function setup () {
      const actions = LISTS[pick.value].actions.filter(a => access.allowed[a])
      buttons.replaceChildren(...actions.map(a => {
        const b = el('button', { className: 'btn ghost', textContent: ACTIONS[a][0] })
        b.dataset.act = a
        b.addEventListener('click', () => run(a))
        return b
      }))
      out.textContent = ''
      const needRoles = actions.some(isRoleAction)
      rolePick.style.display = needRoles ? '' : 'none'
      load(true)
      if (needRoles && !roles) {
        const r = await api.vrchatGroupRoles(g.id)
        roles = r.ok ? r.roles : []
        rolePick.replaceChildren(new Option('Pick a role…', ''), ...roles.map(x => new Option(x.name, x.id)))
        updateButtons()
        if (items.length) draw()
      }
    }

    progress = p => { if (p.groupId === g.id && out.isConnected) out.textContent = `${p.done + p.failed} of ${p.total}…` }
    pick.addEventListener('change', setup)
    filter.addEventListener('input', draw)
    rolePick.addEventListener('change', updateButtons)
    more.addEventListener('click', () => load(false))
    stop.addEventListener('click', () => { api.vrchatGroupModStop(); out.textContent = 'Stopping…' })
    setup()
  }

  return { render }
}

module.exports = { createGroupModerationUi, question, summary }
