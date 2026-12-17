'use strict'
/* global $, api, tl, toast, confirmDialog, clockSync, safeHttpUrl, requestAnimationFrame */
// Global Chat, Messages and Chat Friends pages. Loaded after renderer.js, whose helpers it uses.
// Everything other people write is put in with textContent, never as HTML.
;(() => {
  const PAGES = { chatglobal: 'global', chatdms: 'dms', chatfriends: 'friends' }
  const chat = { status: 'off', me: null, online: new Map(), people: [], chats: [], rooms: new Map(), open: null, read: {}, maxText: 500 }
  const worlds = new Map()

  function el (tag, props = {}, ...children) {
    const { class: cls, data, ...rest } = props
    const node = Object.assign(document.createElement(tag), rest)
    if (cls) node.className = cls
    Object.assign(node.dataset, data || {})
    node.append(...children.filter(c => c != null))
    return node
  }
  const button = (text, onclick, cls = 'btn ghost', props = {}) => el('button', { class: cls, textContent: text, type: 'button', onclick, ...props })
  const page = () => PAGES[document.querySelector('.tabpanel.active')?.id] || null
  const relation = id => chat.people.find(p => p.id === id)?.kind || null
  const personOf = id => chat.online.get(id) || chat.people.find(p => p.id === id) || chat.chats.find(c => c.id === id) || { id, name: tl('Someone') }
  const tell = text => { const box = el('span', { textContent: text }); toast(box.outerHTML) }
  async function ask (op, data) {
    const r = await api.chatRequest(op, data)
    if (!r.ok) tell(r.error)
    return r
  }

  // ---- rooms ----
  const room = id => { if (!chat.rooms.has(id)) chat.rooms.set(id, { list: [], more: false, loaded: false, loading: null }); return chat.rooms.get(id) }
  function load (id, older = false) {
    const r = room(id)
    if (r.loading || (r.loaded && !older)) return r.loading
    r.loading = ask('history', { to: id, before: older && r.list.length ? r.list[0].id : undefined }).then(answer => {
      r.loading = null
      if (!answer.ok) return
      const known = new Set(r.list.map(m => m.id))
      r.list = [...answer.messages.filter(m => !known.has(m.id)), ...r.list].sort((a, b) => a.id - b.id)
      r.more = answer.more; r.loaded = true
      draw({ keep: older })
    })
    return r.loading
  }
  function saveRead () { api.saveSetting('chatRead', chat.read) }
  function markRead (id) {
    const last = room(id).list.at(-1)?.id || chat.chats.find(c => c.id === id)?.last.id || 0
    if (last > (chat.read[id] || 0)) { chat.read[id] = last; saveRead() }
  }
  const unread = c => c.last.from.id !== chat.me?.id && c.last.id > (chat.read[c.id] || 0)
  function badge (tab, n) {
    const btn = document.querySelector(`.navbtn[data-tab="${tab}"]`)
    let b = btn.querySelector('.chat-badge')
    if (!b) { b = el('span', { class: 'chat-badge' }); btn.append(b) }
    b.hidden = !n; b.textContent = n > 99 ? '99+' : String(n)
  }
  function badges () {
    badge('chatdms', chat.chats.filter(unread).length)
    badge('chatfriends', chat.people.filter(p => p.kind === 'asked').length)
  }

  // ---- world invites ----
  const INSTANCE = [[/~group\(.*~groupAccessType\(public\)/, 'Group, public'], [/~group\(/, 'Group'], [/~private\(.*~canRequestInvite/, 'Invite+'], [/~private\(/, 'Invite only'], [/~friends\(/, 'Friends'], [/~hidden\(/, 'Friends+']]
  const instanceKind = id => (INSTANCE.find(([re]) => re.test(id)) || [0, 'Public'])[1]
  function inviteCard (invite) {
    const name = el('b', { textContent: invite.worldName })
    const pic = el('div', { class: 'chat-world-pic', textContent: '🌐' })
    const out = el('span', { class: 'muted' })
    const card = el('div', { class: 'chat-invite' }, pic, el('div', { class: 'chat-invite-body' }, name,
      el('span', { class: 'muted', textContent: `#${invite.instanceId.split('~')[0]} · ${tl(instanceKind(invite.instanceId))} · ${(/~region\((\w+)\)/.exec(invite.instanceId) || [0, 'us'])[1].toUpperCase()}` }),
      el('div', { class: 'row' }, button(tl('Join'), async e => {
        e.target.disabled = true
        const r = await api.vrchatInviteSelf(`${invite.worldId}:${invite.instanceId}`)
        out.textContent = r.ok ? tl('✅ Invite sent - accept it in VRChat.') : tl('Error: ') + (r.error || 'failed')
        e.target.disabled = false
      }, 'btn'), button(tl('World page'), () => api.openExternal(`https://vrchat.com/home/world/${invite.worldId}`))), out))
    // The name comes from whoever sent it, so VRChat's own name goes over it.
    if (!worlds.has(invite.worldId)) worlds.set(invite.worldId, api.vrchatWorld(invite.worldId).catch(() => null))
    worlds.get(invite.worldId).then(r => {
      if (!r?.ok) return
      name.textContent = r.world.name
      const url = safeHttpUrl(r.world.thumbnailImageUrl || r.world.imageUrl)
      if (url) { const img = el('img', { alt: '', referrerPolicy: 'no-referrer' }); img.onload = () => pic.replaceChildren(img); img.src = url }
    })
    return card
  }
  async function sendInvite (to) {
    const w = await api.chatMyWorld()
    if (!w.ok) { tell(tl('Join a world in VRChat first.')); return }
    const who = to === 'global' ? tl('everyone in the chat') : personOf(to).name
    if (!await confirmDialog(tl('Share the world you are in ("{world}", {kind}) with {who}? They will see which instance you are in.', { world: w.worldName, kind: tl(instanceKind(w.instanceId)), who }))) return
    const r = await ask('send', { to, invite: { worldId: w.worldId, instanceId: w.instanceId, worldName: w.worldName } })
    if (r.ok && page() !== 'global' && chat.open !== to) tell(tl('✅ Invite sent to {name}', { name: who }))
  }

  // ---- people ----
  async function openDm (id) {
    chat.open = id
    document.querySelector('.navbtn[data-tab="chatdms"]').click()
    $('chatDmText').focus()
  }
  async function friend (id, action) {
    const name = personOf(id).name
    if (action === 'block' && !await confirmDialog(tl('Block {name}? You won’t see each other in the chat any more.', { name }))) return
    if (action === 'remove' && relation(id) === 'friend' && !await confirmDialog(tl('Remove {name} from your chat friends?', { name }))) return
    const r = await ask('friend', { id, action })
    if (r.ok && action === 'add' && relation(id) !== 'friend') tell(tl('✅ Friend request sent to {name}', { name }))
    if (r.ok && action === 'block') { chat.rooms.clear(); if (chat.open === id) chat.open = null; draw() }
  }
  let menu = null
  const closeMenu = () => { menu?.remove(); menu = null }
  function personMenu (id, at) {
    closeMenu()
    if (id === chat.me?.id) return
    const p = personOf(id); const kind = relation(id)
    const item = (text, run) => button(text, () => { closeMenu(); run() }, 'chat-menu-item')
    menu = el('div', { class: 'chat-menu', role: 'menu' }, el('b', { textContent: p.name }),
      ...(kind === 'blocked'
        ? [item(tl('Unblock'), () => friend(id, 'unblock'))]
        : [
            item(tl('💬 Message'), () => openDm(id)),
            item(tl('🌐 Invite to my world'), () => sendInvite(id)),
            kind === 'friend' || kind === 'sent' ? item(tl(kind === 'sent' ? 'Take back friend request' : 'Remove friend'), () => friend(id, 'remove')) : item(tl(kind === 'asked' ? 'Accept friend request' : '➕ Add friend'), () => friend(id, 'add')),
            item(tl('🚫 Block'), () => friend(id, 'block')),
            chat.me?.staff && !p.staff ? item(tl('🔇 Mute for an hour'), async () => { if ((await ask('mute', { id, minutes: 60 })).ok) tell(tl('✅ Done')) }) : null
          ]))
    document.body.append(menu)
    const r = at.getBoundingClientRect()
    menu.style.left = `${Math.min(r.left, window.innerWidth - menu.offsetWidth - 12)}px`
    menu.style.top = `${Math.min(r.bottom + 4, window.innerHeight - menu.offsetHeight - 12)}px`
    menu.querySelector('button').focus()
  }
  document.addEventListener('mousedown', e => { if (menu && !menu.contains(e.target)) closeMenu() })
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu() })
  const nameButton = p => el('button', { class: `chat-name${p.staff ? ' staff' : ''}`, type: 'button', textContent: p.name, title: p.staff ? tl('Staff') : '', onclick: e => personMenu(p.id, e.currentTarget) })
  const dot = id => el('span', { class: `chat-dot${chat.online.has(id) ? ' on' : ''}`, title: chat.online.has(id) ? tl('Online') : tl('Offline') })

  // ---- drawing ----
  function messageRow (m, before) {
    const mine = m.from.id === chat.me?.id
    const head = !before || before.from.id !== m.from.id || m.at - before.at > 300000
    const day = new Date(m.at).toDateString() !== new Date().toDateString()
    const actions = el('span', { class: 'chat-acts' },
      mine || (chat.me?.staff && m.to === 'global') ? button('🗑', async () => { if (await confirmDialog(tl('Delete this message for everyone?'))) ask('delete', { id: m.id }) }, 'chat-act', { title: tl('Delete') }) : null,
      mine ? null : button('⚑', async () => { if (await confirmDialog(tl('Report this message? The staff of this server will see it.')) && (await ask('report', { id: m.id })).ok) tell(tl('✅ Reported')) }, 'chat-act', { title: tl('Report') }))
    return el('div', { class: `chat-msg${head ? ' head' : ''}${mine ? ' mine' : ''}` },
      head ? el('div', { class: 'chat-msg-head' }, nameButton(m.from), el('span', { class: 'muted', textContent: day ? clockSync.formatDateTime(new Date(m.at)) : clockSync.formatTime(new Date(m.at), { hour: 'numeric', minute: '2-digit' }) })) : null,
      m.text ? el('div', { class: 'chat-text', textContent: m.text }) : null,
      m.invite ? inviteCard(m.invite) : null,
      actions)
  }
  function drawRoom (box, id, keep) {
    const r = room(id)
    const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 60
    const fromEnd = box.scrollHeight - box.scrollTop
    const rows = r.list.map((m, i) => messageRow(m, r.list[i - 1]))
    const empty = r.loaded ? tl('No messages yet. Say hello!') : tl('Loading…')
    box.replaceChildren(...(r.more ? [button(tl('Older messages'), () => load(id, true), 'btn ghost chat-older')] : []), ...(rows.length ? rows : [el('div', { class: 'muted chat-empty', textContent: empty })]))
    if (keep) box.scrollTop = box.scrollHeight - fromEnd
    else if (atEnd || box.dataset.room !== id) box.scrollTop = box.scrollHeight
    box.dataset.room = id
  }
  function joinCard () {
    const rules = ['Be kind: no harassment, hate, spam, sexual content or other people’s private details. Staff can delete messages and mute people.',
      'Everyone in the chat sees your KitsuNexus name and when you’re online. You can appear offline.',
      'Messages are kept on your paired server: 7 days for Global Chat, 90 days for direct messages. They are not end-to-end encrypted.']
    return el('div', { class: 'card' }, el('h3', { textContent: tl('💬 Join the chat') }),
      el('p', { class: 'muted', textContent: tl('Talk with everyone on your KitsuNexus server, write to people directly, add friends and invite them to your world.') }),
      el('ul', { class: 'muted' }, ...rules.map(r => el('li', { textContent: tl(r) }))),
      chat.unpaired ? el('p', { textContent: tl('Connect KitsuNexus to a server first: Settings → Cloud Sync.') }) : null,
      chat.unpaired
        ? button(tl('Open Settings'), () => document.querySelector('.navbtn[data-tab="settings"]').click(), 'btn')
        : button(tl('I agree, join'), async () => apply(await api.chatJoin(true)), 'btn'))
  }
  // The chat fills the window; a seasonal banner above it makes it shorter.
  function fit () {
    const box = document.querySelector('.tabpanel.active .chat-cols')
    if (!box) return
    const top = box.getBoundingClientRect().top + document.querySelector('.main').scrollTop
    box.style.height = `${Math.max(330, window.innerHeight - top - 22)}px`
  }
  window.addEventListener('resize', fit)
  const byName = (a, b) => a.name.localeCompare(b.name)
  function draw ({ keep = false } = {}) {
    badges()
    const now = page()
    if (!now) return
    const on = chat.status === 'online'
    for (const gate of document.querySelectorAll('.chat-gate')) {
      const joined = !['off', 'unpaired'].includes(chat.status)
      gate.hidden = on
      gate.nextElementSibling.hidden = !on
      if (!on) gate.replaceChildren(joined ? el('div', { class: 'card muted', textContent: chat.status === 'outdated' ? tl('This server has no chat yet. It needs an update.') : chat.status === 'offline' ? tl('Not connected. Trying again…') : tl('Connecting…') }) : joinCard())
    }
    if (!on) return
    fit()
    if (now === 'global') {
      load('global'); drawRoom($('chatGlobalList'), 'global', keep)
      const people = [...chat.online.values()].sort((a, b) => (relation(b.id) === 'friend') - (relation(a.id) === 'friend') || byName(a, b))
      $('chatOnlineCount').textContent = String(people.length)
      $('chatOnline').replaceChildren(...people.map(p => el('div', { class: 'chat-person' }, dot(p.id), nameButton(p), relation(p.id) === 'friend' ? el('span', { textContent: '⭐', title: tl('Friend') }) : p.id === chat.me.id ? el('span', { class: 'muted', textContent: tl('(you)') }) : null)))
    }
    if (now === 'dms') {
      const list = [...chat.chats]
      if (chat.open && !list.some(c => c.id === chat.open)) list.unshift({ ...personOf(chat.open), last: null })
      $('chatDmList').replaceChildren(...(list.length
        ? list.map(c => el('button', { class: `chat-conv${c.id === chat.open ? ' active' : ''}${c.last && unread(c) ? ' unread' : ''}`, type: 'button', onclick: () => { chat.open = c.id; draw(); $('chatDmText').focus() } },
          dot(c.id), el('span', { class: 'chat-conv-text' }, el('b', { textContent: c.name }), el('span', { class: 'muted', textContent: !c.last ? tl('New chat') : c.last.invite ? tl('🌐 World invite') : c.last.text }))))
        : [el('div', { class: 'muted', textContent: tl('Click a name in Global Chat to write to someone.') })]))
      $('chatDmPane').hidden = !chat.open
      $('chatDmEmpty').hidden = !!chat.open
      if (chat.open) {
        load(chat.open)
        $('chatDmHead').replaceChildren(dot(chat.open), nameButton(personOf(chat.open)))
        drawRoom($('chatDmMessages'), chat.open, keep)
        if (document.hasFocus()) { markRead(chat.open); badges() }
      }
    }
    if (now === 'friends') {
      const rows = (kind, actions) => chat.people.filter(p => p.kind === kind).sort((a, b) => chat.online.has(b.id) - chat.online.has(a.id) || byName(a, b)).map(p => el('div', { class: 'chat-friend' }, kind === 'blocked' ? null : dot(p.id), nameButton(p), el('div', { class: 'row' }, ...actions(p))))
      const fill = (id, list, empty) => $(id).replaceChildren(...(list.length ? list : [el('div', { class: 'muted', textContent: empty })]))
      const asked = rows('asked', p => [button(tl('Accept'), () => friend(p.id, 'add'), 'btn'), button(tl('No thanks'), () => friend(p.id, 'remove'))])
      $('chatAskedCard').hidden = !asked.length
      fill('chatAsked', asked, '')
      fill('chatFriendList', rows('friend', p => [button(tl('💬 Message'), () => openDm(p.id), 'btn'), button(tl('🌐 Invite'), () => sendInvite(p.id)), button(tl('Remove'), () => friend(p.id, 'remove'))]), tl('No friends yet. Click a name in Global Chat and choose “Add friend”.'))
      const sent = rows('sent', p => [button(tl('Take back'), () => friend(p.id, 'remove'))])
      $('chatSentCard').hidden = !sent.length; fill('chatSent', sent, '')
      const blocked = rows('blocked', p => [button(tl('Unblock'), () => friend(p.id, 'unblock'))])
      $('chatBlockedCard').hidden = !blocked.length; fill('chatBlocked', blocked, '')
      $('chatHidden').checked = chat.me.hidden; $('chatFriendsOnly').checked = chat.me.friendsOnly
      $('chatMyName').textContent = chat.me.name
    }
  }

  // ---- what the server tells ----
  function onEvent (p) {
    if (p.t === 'hello') {
      Object.assign(chat, { me: p.me, people: p.people, chats: p.chats, online: new Map(p.online.map(x => [x.id, x])), maxText: p.maxText || 500 })
      chat.rooms.clear() // anything could have been missed
    }
    if (p.t === 'presence') { if (p.online) chat.online.set(p.id, { id: p.id, name: p.name, ...(p.staff ? { staff: true } : {}) }); else chat.online.delete(p.id) }
    if (p.t === 'people') {
      for (const x of p.people) if (x.kind === 'asked' && !chat.people.some(o => o.id === x.id && o.kind === 'asked')) tell(tl('👋 {name} wants to be your chat friend', { name: x.name }))
      chat.people = p.people
    }
    if (p.t === 'deleted') {
      for (const r of chat.rooms.values()) r.list = r.list.filter(m => m.id !== p.id)
      const c = chat.chats.find(x => x.last.id === p.id)
      if (c) c.last = { ...c.last, text: tl('Message deleted'), invite: null }
    }
    if (p.t === 'message') {
      const m = p.message; const r = room(m.to)
      if (r.loaded) r.list.push(m)
      if (m.to !== 'global') {
        const mine = m.from.id === chat.me.id
        const who = mine ? personOf(m.to) : m.from
        chat.chats = [{ id: m.to, name: who.name, staff: who.staff, last: m }, ...chat.chats.filter(c => c.id !== m.to)]
        if (!mine && !(page() === 'dms' && chat.open === m.to && document.hasFocus())) tell(`💬 ${m.from.name}: ${m.invite ? tl('🌐 World invite') : m.text.slice(0, 120)}`)
      }
    }
    draw()
  }
  api.on('chat:event', onEvent)
  api.on('chat:status', s => { chat.status = s; if (s === 'off') Object.assign(chat, { people: [], chats: [], open: null }); draw() })

  function composer (input, send, to) {
    const run = async () => {
      const text = input.value.trim()
      if (!text || send.disabled) return
      send.disabled = true
      const r = await ask('send', { to: to(), text })
      send.disabled = false
      if (r.ok) input.value = ''
      input.focus()
    }
    send.addEventListener('click', run)
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); run() } })
  }
  composer($('chatGlobalText'), $('chatGlobalSend'), () => 'global')
  composer($('chatDmText'), $('chatDmSend'), () => chat.open)
  $('chatGlobalInvite').addEventListener('click', () => sendInvite('global'))
  $('chatDmInvite').addEventListener('click', () => sendInvite(chat.open))
  for (const [id, key] of [['chatHidden', 'hidden'], ['chatFriendsOnly', 'friendsOnly']]) $(id).addEventListener('change', async e => { const r = await ask('settings', { [key]: e.target.checked }); if (r.ok) Object.assign(chat.me, { hidden: r.hidden, friendsOnly: r.friendsOnly }); draw() })
  $('chatLeave').addEventListener('click', async () => { if (await confirmDialog(tl('Leave the chat? You won’t get messages until you join again.'))) apply(await api.chatJoin(false)) })
  for (const tab of Object.keys(PAGES)) document.querySelector(`.navbtn[data-tab="${tab}"]`).addEventListener('click', () => { refresh(); requestAnimationFrame(() => draw()) })
  window.addEventListener('focus', () => { if (page()) draw() })

  function apply (s) {
    chat.status = s.status; chat.unpaired = !s.paired
    if (s.hello) onEvent(s.hello); else draw()
  }
  const refresh = async () => { const s = await api.chatState(); chat.unpaired = !s.paired; if (s.status !== chat.status) apply(s); else draw() }
  api.getSetting('chatRead', {}).then(read => { chat.read = read && typeof read === 'object' ? read : {}; return api.chatState() }).then(apply)
})()
