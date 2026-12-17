// modules/vrchat/groups/groupModerationUi.js
// The Moderation part of the group window. Shown only when your role in the group allows
// at least one action; groupModeration.js checks the permission again before sending.
// RENDERER process. Everything is built with textContent, so names can't inject HTML.

const { fill } = require('../../i18n/pageText')

const LISTS = {
  members: { label: 'Members', actions: ['kick', 'ban', 'addRole', 'removeRole'] },
  requests: { label: 'Join requests', actions: ['accept', 'reject', 'block'] },
  bans: { label: 'Bans', actions: ['unban'] },
  instances: { label: 'Open instances', actions: ['closeInstance'] },
  audit: { label: 'Audit log', actions: [] }
}
// action: [button, question]
const ACTIONS = {
  kick: ['Kick', 'Kick {who} from {group}?'],
  ban: ['Ban', 'Ban {who} from {group}?'],
  unban: ['Unban', 'Unban {who} in {group}?'],
  accept: ['Accept', 'Accept {who} into {group}?'],
  reject: ['Reject', 'Reject the join request of {who} for {group}?'],
  block: ['Reject & block', 'Reject and block further join requests from {who} for {group}?'],
  closeInstance: ['Close instance', 'Close to new people (those inside stay): {who} of {group}?'],
  addRole: ['Give role', 'Give the role "{role}" to {who} in {group}?'],
  removeRole: ['Take role', 'Take the role "{role}" from {who} in {group}?']
}
const MAX = 25 // same cap as groupModeration.js
const isRoleAction = a => /Role$/.test(a)

function question (action, people, group, role, tl = fill) {
  const n = people.length
  const who = n === 1 ? people[0].name : action === 'closeInstance' ? tl('{n} instances', { n }) : tl('{n} people', { n })
  return tl(ACTIONS[action][1], { who, group, role }) + (n > 1 ? ' ' + people.map(p => p.name).join(', ') : '')
}

function summary (r, people, tl = fill) {
  const nameOf = id => (people.find(p => p.id === id) || {}).name || id
  return [
    tl('{n} done', { n: r.done.length }),
    r.failed.length ? tl('{n} failed ({list})', { n: r.failed.length, list: r.failed.map(f => `${nameOf(f.id)}: ${f.error}`).join('; ') }) : '',
    r.skipped ? tl('{n} not sent', { n: r.skipped }) : '',
    r.note
  ].filter(Boolean).join(' · ')
}

function createGroupModerationUi ({ api, confirmDialog, formatTime, tl = fill }) {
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

    const pick = el('select'); pick.append(...lists.map(([k, l]) => new Option(tl(l.label), k)))
    const filter = el('input', { type: 'text', placeholder: tl('Filter the loaded names…') })
    const rolePick = el('select')
    const listBox = el('div'); listBox.style.cssText = 'max-height:260px;overflow:auto;margin:6px 0'
    const more = el('button', { className: 'btn ghost', textContent: tl('Load more') }); more.style.display = 'none'
    const buttons = el('div', { className: 'row' }); buttons.style.cssText = 'flex-wrap:wrap;margin-top:6px'
    const stop = el('button', { className: 'btn ghost', textContent: tl('Stop') }); stop.style.display = 'none'
    const out = el('div', { className: 'muted' }); out.style.fontSize = '.78rem'
    host.replaceChildren(el('div', { className: 'um-sec', textContent: tl('Moderation') }), el('div', { className: 'grid cols-2' }, pick, filter), listBox, more, rolePick, buttons, stop, out)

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
        if (box.checked && selected.size >= MAX) { box.checked = false; out.textContent = tl('At most {n} at once.', { n: MAX }); return }
        if (box.checked) selected.add(x.id); else selected.delete(x.id)
        out.textContent = selected.size ? tl('{n} selected', { n: selected.size }) : ''
        updateButtons()
      })
      const roleNames = roles ? x.roleIds.map(id => (roles.find(r => r.id === id) || {}).name).filter(Boolean).join(', ') : ''
      return el('label', { className: 'rb-friend' }, box, el('div', { className: 'meta grow' }, el('div', { className: 'nm', textContent: x.name }), el('div', { className: 'lo', textContent: x.players === undefined ? roleNames : tl('{n} inside', { n: x.players }) })))
    }
    function draw () {
      const q = filter.value.trim().toLowerCase()
      const shown = items.filter(x => !q || `${x.name || ''} ${x.actor || ''} ${x.text || ''}`.toLowerCase().includes(q))
      listBox.replaceChildren(...shown.map(pick.value === 'audit' ? auditRow : personRow))
      if (!shown.length) listBox.append(el('div', { className: 'muted', textContent: items.length ? tl('No match.') : tl('Nothing here.') }))
    }
    async function load (reset) {
      const mine = ++request
      if (reset) { items = []; next = 0; selected.clear(); listBox.textContent = tl('Loading…'); more.style.display = 'none' }
      updateButtons()
      const r = await api.vrchatGroupModList(g.id, pick.value, next)
      if (mine !== request) return
      if (!r.ok) { if (reset) listBox.textContent = r.error; else out.textContent = tl('Error: ') + r.error; return }
      const known = new Set(items.map(x => x.id))
      items.push(...r.items.filter(x => !known.has(x.id)))
      next = r.next
      more.style.display = r.more ? '' : 'none'
      draw()
    }
    async function run (action) {
      const people = items.filter(x => selected.has(x.id))
      const roleId = rolePick.value
      if (!await confirmDialog(question(action, people, g.name, roleId ? rolePick.selectedOptions[0].textContent : '', tl))) return
      busy = true; stop.style.display = ''; out.textContent = tl('Checking your permission…')
      updateButtons(); draw()
      let r
      try { r = await api.vrchatGroupModAct({ groupId: g.id, action, userIds: people.map(p => p.id), roleId }) } catch (err) { r = { ok: false, error: err.message } }
      busy = false; stop.style.display = 'none'
      if (r.ok) await load(true); else { updateButtons(); draw() }
      out.textContent = r.ok ? summary(r, people, tl) : tl('Error: ') + r.error
    }
    async function setup () {
      const actions = LISTS[pick.value].actions.filter(a => access.allowed[a])
      buttons.replaceChildren(...actions.map(a => {
        const b = el('button', { className: 'btn ghost', textContent: tl(ACTIONS[a][0]) })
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
        rolePick.replaceChildren(new Option(tl('Pick a role…'), ''), ...roles.map(x => new Option(x.name, x.id)))
        updateButtons()
        if (items.length) draw()
      }
    }

    progress = p => { if (p.groupId === g.id && out.isConnected) out.textContent = tl('{a} of {b}…', { a: p.done + p.failed, b: p.total }) }
    pick.addEventListener('change', setup)
    filter.addEventListener('input', draw)
    rolePick.addEventListener('change', updateButtons)
    more.addEventListener('click', () => load(false))
    stop.addEventListener('click', () => { api.vrchatGroupModStop(); out.textContent = tl('Stopping…') })
    setup()
  }

  return { render }
}

module.exports = { createGroupModerationUi, question, summary }
