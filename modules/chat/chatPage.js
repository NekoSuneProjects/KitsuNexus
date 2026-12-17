'use strict'
/* global $, api, tl, toast, confirmDialog, clockSync, safeHttpUrl, requestAnimationFrame */
// Global Chat, Messages and Chat Friends pages. Loaded after renderer.js, whose helpers it uses.
// Everything other people write is put in with textContent, never as HTML.
;(() => {
  const PAGES = { chatglobal: 'global', chatdms: 'dms', chatfriends: 'friends' }
  const chat = { status: 'off', me: null, online: new Map(), people: [], chats: [], rooms: new Map(), open: null, read: {}, maxText: 500, channels: [], channel: 'global', latest: {}, groups: [], pings: new Map(), rulesRead: {}, ping: { sound: true, notify: true, direct: true }, replies: new Map(), typing: new Map(), freeAt: 0, site: '' }
  const PINGS = [['chatPingSound', 'sound'], ['chatPingNotify', 'notify'], ['chatPingDirect', 'direct']]
  const LEVEL = { owner: 3, admin: 2, moderator: 1 }
  const levelOf = p => LEVEL[p?.role] || 0
  const worlds = new Map()

  function el (tag, props = {}, ...children) {
    const { class: cls, data, ...rest } = props
    const node = Object.assign(document.createElement(tag), rest)
    if (cls) node.className = cls
    Object.assign(node.dataset, data || {})
    node.append(...children.filter(c => c != null && c !== false))
    return node
  }
  const button = (text, onclick, cls = 'btn ghost', props = {}) => el('button', { class: cls, textContent: text, type: 'button', onclick, ...props })
  const page = () => PAGES[document.querySelector('.tabpanel.active')?.id] || null
  const relation = id => chat.people.find(p => p.id === id)?.kind || null
  const personOf = id => chat.online.get(id) || chat.people.find(p => p.id === id) || chat.chats.find(c => c.id === id) || chat.groups.flatMap(g => g.members).find(m => m.id === id) || { id, name: tl('Someone') }
  const channel = () => chat.channels.find(c => c.id === chat.channel) || chat.channels[0] || { id: 'global', name: '', rules: '', notice: '', slow: 0, write: true }
  const groupOf = id => chat.groups.find(g => g.id === id)
  const isChannel = id => chat.channels.some(c => c.id === id)
  const nameOf = id => chat.channels.find(c => c.id === id)?.name || groupOf(id)?.name || personOf(id).name
  const tell = text => { const box = el('span', { textContent: text }); toast(box.outerHTML) }
  async function ask (op, data) {
    const r = await api.chatRequest(op, data)
    if (r.wait) waitFor(r.wait)
    if (!r.ok) tell(r.error)
    return r
  }
  const extras = window.createChatExtras({ chat, el, button, ask, tell, levelOf, personOf, face, ping, relation: id => relation(id), friend: (id, action) => friend(id, action), openDm: id => openDm(id) })
  window.shareInChat = extras.shareTo
  window.openChatPicture = extras.view

  // A person's picture from the server's website, or the first letter of their name.
  function face (p, size = '') {
    const box = el('span', { class: `chat-face ${size}`, textContent: [...(p.name || '?')][0].toUpperCase(), ariaHidden: 'true' })
    box.style.background = `hsl(${[...(p.id || '')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7)} 45% 38%)`
    const site = safeHttpUrl(chat.site)
    if (p.picture && site) { const img = el('img', { alt: '', src: `${chat.site}/pictures/${encodeURIComponent(p.id)}/${encodeURIComponent(p.picture)}` }); img.onload = () => box.replaceChildren(img) }
    return box
  }

  // ---- pings: a sound, a message in the app, and a notification on the desktop or in VR ----
  let lastInput = Date.now()
  for (const type of ['mousemove', 'keydown', 'mousedown', 'wheel']) document.addEventListener(type, () => { lastInput = Date.now() }, { passive: true })
  // In VR the window can still have the focus, with nobody looking at it.
  const watching = () => document.hasFocus() && Date.now() - lastInput < 60000
  let audio = null
  function sound () {
    try {
      audio = audio || new window.AudioContext()
      for (const [at, pitch] of [[0, 880], [0.13, 1318]]) {
        const tone = audio.createOscillator(); const volume = audio.createGain()
        tone.frequency.value = pitch
        const t = audio.currentTime + at
        volume.gain.setValueAtTime(0.0001, t); volume.gain.exponentialRampToValueAtTime(0.22, t + 0.015); volume.gain.exponentialRampToValueAtTime(0.0001, t + 0.28)
        tone.connect(volume).connect(audio.destination); tone.start(t); tone.stop(t + 0.3)
      }
    } catch (_) {}
  }
  function ping (title, body) {
    if (chat.ping.sound) sound()
    tell(`${title}${body ? `: ${body}` : ''}`)
    if (chat.ping.notify && !watching()) api.chatPing(title, body)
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
    const last = Math.max(room(id).list.at(-1)?.id || 0, chat.latest[id] || 0, chat.chats.find(c => c.id === id)?.last.id || 0, groupOf(id)?.last?.id || 0)
    if (last > (chat.read[id] || 0)) { chat.read[id] = last; saveRead() }
  }
  const unread = c => !!c.last && c.last.from.id !== chat.me?.id && c.last.id > (chat.read[c.id] || 0)
  function badge (tab, n) {
    const btn = document.querySelector(`.navbtn[data-tab="${tab}"]`)
    let b = btn.querySelector('.chat-badge')
    if (!b) { b = el('span', { class: 'chat-badge' }); btn.append(b) }
    b.hidden = !n; b.textContent = n > 99 ? '99+' : String(n)
  }
  function badges () {
    badge('chatglobal', [...chat.pings].filter(([id]) => isChannel(id)).reduce((n, [, count]) => n + count, 0))
    badge('chatdms', [...chat.chats, ...chat.groups].filter(unread).length)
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
    if (!worlds.has(invite.worldId)) worlds.set(invite.worldId, api.vrchatWorld(invite.worldId).catch(() => null).then(r => { if (!r?.ok) worlds.delete(invite.worldId); return r }))
    worlds.get(invite.worldId).then(async r => {
      if (!r?.ok) return
      name.textContent = r.world.name
      const url = safeHttpUrl(r.world.thumbnailImageUrl || r.world.imageUrl)
      const image = url && await api.vrchatImage(url)
      if (image?.ok) pic.replaceChildren(el('img', { src: image.data, alt: '' }))
    })
    return card
  }
  async function sendInvite (to) {
    const w = await api.chatMyWorld()
    if (!w.ok) { tell(tl('Join a world in VRChat first.')); return }
    const who = isChannel(to) ? tl('everyone in the chat') : nameOf(to)
    if (!await confirmDialog(tl('Share the world you are in ("{world}", {kind}) with {who}? They will see which instance you are in.', { world: w.worldName, kind: tl(instanceKind(w.instanceId)), who }))) return
    const r = await ask('send', { to, invite: { worldId: w.worldId, instanceId: w.instanceId, worldName: w.worldName } })
    if (r.ok && page() !== 'global' && chat.open !== to) tell(tl('✅ Invite sent to {name}', { name: who }))
  }

  // ---- people ----
  async function openDm (id) {
    swapDraft($('chatDmText'), chat.open, id)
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
            item(tl('👤 Profile'), () => extras.profile(id)),
            item(tl('💬 Message'), () => openDm(id)),
            page() === 'global' ? item(tl('@ Mention'), () => insert($('chatGlobalText'), `@${compact(p.name)} `)) : null,
            item(tl('🌐 Invite to my world'), () => sendInvite(id)),
            kind === 'friend' || kind === 'sent' ? item(tl(kind === 'sent' ? 'Take back friend request' : 'Remove friend'), () => friend(id, 'remove')) : item(tl(kind === 'asked' ? 'Accept friend request' : '➕ Add friend'), () => friend(id, 'add')),
            item(tl('🚫 Block'), () => friend(id, 'block')),
            extras.canActOn(p) ? item(tl('🔇 Mute for an hour'), async () => { if ((await ask('mute', { id, minutes: 60 })).ok) tell(tl('✅ Done')) }) : null
          ]))
    document.body.append(menu)
    const r = at.getBoundingClientRect()
    menu.style.left = `${Math.min(r.left, window.innerWidth - menu.offsetWidth - 12)}px`
    menu.style.top = `${Math.min(r.bottom + 4, window.innerHeight - menu.offsetHeight - 12)}px`
    menu.querySelector('button').focus()
  }
  document.addEventListener('mousedown', e => { if (menu && !menu.contains(e.target)) closeMenu() })
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu() })
  const nameButton = p => el('button', { class: `chat-name${p.staff ? ' staff' : ''}`, type: 'button', textContent: p.name, title: extras.roleName(p), data: p.role ? { role: p.role } : {}, onclick: e => p.id === chat.me?.id ? extras.profile(p.id) : personMenu(p.id, e.currentTarget) })
  const dot = id => el('span', { class: `chat-dot${chat.online.has(id) ? ' on' : ''}`, title: chat.online.has(id) ? tl('Online') : tl('Offline') })

  // ---- slow mode, like Discord's ----
  let waitTimer = null
  function waitFor (seconds) {
    chat.freeAt = Date.now() + seconds * 1000
    clearInterval(waitTimer)
    const show = () => {
      const left = Math.ceil((chat.freeAt - Date.now()) / 1000)
      $('chatGlobalSend').disabled = left > 0
      $('chatGlobalSend').textContent = left > 0 ? `${left} s` : tl('Send')
      if (left <= 0) clearInterval(waitTimer)
    }
    waitTimer = setInterval(show, 250); show()
  }

  // ---- drawing ----
  // People are called by their name, with or without its spaces: @LunaFox. Staff can call everyone.
  const compact = name => name.replace(/\s+/g, '')
  const calls = (text, name) => text.toLowerCase().split(`@${name.toLowerCase()}`).slice(1).some(after => !/^[\p{L}\p{N}_]/u.test(after))
  const mentionsMe = m => !!chat.me && m.from.id !== chat.me.id && (m.reply?.name === chat.me.name || calls(m.text, chat.me.name) || calls(m.text, compact(chat.me.name)) || (!!m.from.staff && calls(m.text, 'everyone')) || (!!chat.me.staff && calls(m.text, 'staff')))
  // Links open in the browser, after showing which site it is. Nothing is loaded before that.
  function richText (text) {
    return text.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]}'’]|@[\p{L}\p{N}_.-]+)/u).map(part => {
      const url = /^https?:/.test(part) && safeHttpUrl(part)
      if (url) {
        return button(part, async () => {
          const question = [tl('Open this site in your browser?'), new URL(url).hostname, tl('Only do this if you trust it. Never log in or download something because a stranger asks you to.')].join('\n\n')
          if (await confirmDialog(question)) api.openExternal(url)
        }, 'chat-link', { title: url })
      }
      return /^@./.test(part) ? el('b', { class: 'chat-at', textContent: part }) : part
    })
  }
  function react (m, emoji) { ask('react', { id: m.id, emoji }) }
  function replyTo (m) {
    const to = page() === 'global' ? channel().id : chat.open
    chat.replies.set(to, m); drawReply(); $(page() === 'global' ? 'chatGlobalText' : 'chatDmText').focus()
  }
  function drawReply () {
    for (const [id, to] of [['chatGlobalReply', channel().id], ['chatDmReply', chat.open]]) {
      const m = chat.replies.get(to)
      $(id).hidden = !m
      if (m) $(id).replaceChildren(el('span', {}, tl('↩ Reply to'), ' ', el('b', { textContent: m.from.name }), ` ${m.text.slice(0, 80)}`), button('✕', () => { chat.replies.delete(to); drawReply() }, 'chat-act', { title: tl('Cancel') }))
    }
  }
  function drawTyping () {
    for (const [id, to] of [['chatGlobalTyping', channel().id], ['chatDmTyping', chat.open]]) {
      const who = [...(chat.typing.get(to) || new Map())].filter(([, t]) => t.until > Date.now()).map(([, t]) => t.name)
      $(id).textContent = !who.length ? '' : who.length > 2 ? tl('Several people are typing…') : tl('{names} typing…', { names: who.join(', ') })
    }
  }
  setInterval(() => { if (page()) drawTyping() }, 2000)
  function messageRow (m, before) {
    const mine = m.from.id === chat.me?.id
    const head = !before || before.from.id !== m.from.id || m.at - before.at > 300000
    const day = new Date(m.at).toDateString() !== new Date().toDateString()
    const actions = el('span', { class: 'chat-acts' },
      button('😊', e => extras.emojiPicker(e.currentTarget, emoji => react(m, emoji)), 'chat-act', { title: tl('React') }),
      button('↩', () => replyTo(m), 'chat-act', { title: tl('Reply') }),
      mine || (isChannel(m.to) && extras.canActOn(m.from)) ? button('🗑', async () => { if (await confirmDialog(tl('Delete this message for everyone?'))) ask('delete', { id: m.id }) }, 'chat-act', { title: tl('Delete') }) : null,
      mine ? null : button('⚑', async () => { if (await confirmDialog(tl('Report this message? The staff of this server will see it.')) && (await ask('report', { id: m.id })).ok) tell(tl('✅ Reported')) }, 'chat-act', { title: tl('Report') }))
    return el('div', { class: `chat-msg${head ? ' head' : ''}${mine ? ' mine' : ''}${mentionsMe(m) ? ' mention' : ''}`, data: { id: m.id } },
      head ? face(m.from, 'msg') : null,
      head ? el('div', { class: 'chat-msg-head' }, nameButton(m.from), el('span', { class: 'muted', textContent: day ? clockSync.formatDateTime(new Date(m.at)) : clockSync.formatTime(new Date(m.at), { hour: 'numeric', minute: '2-digit' }) })) : null,
      m.reply ? button(m.reply.name ? `↩ ${m.reply.name}: ${m.reply.text || '…'}` : tl('↩ Message deleted'), e => { const row = e.target.closest('.chat-list').querySelector(`[data-id="${m.reply.id}"]`); row?.scrollIntoView({ block: 'center' }); row?.classList.add('flash') }, 'chat-quote') : null,
      m.text ? el('div', { class: `chat-text${extras.onlyEmoji(m.text) ? ' big' : ''}` }, ...richText(m.text)) : null,
      m.invite ? inviteCard(m.invite) : null,
      m.card ? extras.cardView(m.card) : null,
      m.reactions?.length ? el('div', { class: 'chat-reactions' }, ...m.reactions.map(r => button(`${r.emoji} ${r.count}`, () => react(m, r.emoji), `chat-reaction${r.mine ? ' mine' : ''}`))) : null,
      actions)
  }
  // Reading the newest messages: stay there, also when a picture above them gets its size.
  for (const box of [$('chatGlobalList'), $('chatDmMessages')]) {
    const atEnd = () => box.scrollHeight - box.scrollTop - box.clientHeight < 60
    box.addEventListener('scroll', () => { box.dataset.end = atEnd() ? '1' : '' })
    box.addEventListener('load', () => { if (box.dataset.end !== '') box.scrollTop = box.scrollHeight }, true)
  }
  function drawRoom (box, id, keep) {
    const r = room(id)
    const fromEnd = box.scrollHeight - box.scrollTop
    // A message that didn't change keeps its row, so pictures don't load and jump again.
    const old = box.rows || new Map(); box.rows = new Map()
    const rows = r.list.map((m, i) => {
      const key = JSON.stringify([m, r.list[i - 1]?.from.id, r.list[i - 1]?.at, chat.me, tl('Reply')])
      const row = old.get(m.id)?.key === key ? old.get(m.id) : { key, node: messageRow(m, r.list[i - 1]) }
      box.rows.set(m.id, row)
      return row.node
    })
    const empty = r.loaded ? tl('No messages yet. Say hello!') : tl('Loading…')
    box.replaceChildren(...(r.more ? [button(tl('Older messages'), () => load(id, true), 'btn ghost chat-older')] : []), ...(rows.length ? rows : [el('div', { class: 'muted chat-empty', textContent: empty })]))
    if (keep) box.scrollTop = box.scrollHeight - fromEnd
    else if (box.dataset.end !== '' || box.dataset.room !== id) box.scrollTop = box.scrollHeight
    box.dataset.room = id
  }
  const openSettings = () => { document.querySelector('.navbtn[data-tab="settings"]').click(); requestAnimationFrame(() => $('cloudSyncPanel').scrollIntoView({ block: 'center' })) }
  // Only people with an account on the server get in.
  function accountCard () {
    const site = (chat.site || $('cloudSyncUrl').value).trim().replace(/\/+$/, '')
    return el('div', { class: 'card' }, el('h3', { textContent: tl('🔑 You need a KitsuNexus account') }),
      el('p', { class: 'muted', textContent: chat.status === 'account' ? tl('The server doesn’t know this PC any more. Connect it to your account again.') : tl('The chat is only for people with an account on the KitsuNexus server. It’s free, and you only do this once.') }),
      el('ol', { class: 'muted' }, el('li', { textContent: tl('Create an account on the website, or log in there.') }), el('li', { textContent: tl('Connect this app to your account: Settings → Cloud Sync → Connect.') }), el('li', { textContent: tl('Come back here and join the chat.') })),
      el('div', { class: 'row' }, safeHttpUrl(site) ? button(tl('1. Create an account'), () => api.openExternal(`${site}/register`), 'btn') : null, button(tl('2. Connect the app'), openSettings, safeHttpUrl(site) ? 'btn ghost' : 'btn')))
  }
  function joinCard () {
    const rules = ['Be kind: no harassment, hate, spam, sexual content or other people’s private details. Staff can delete messages and mute people.',
      'Everyone in the chat sees your KitsuNexus name and when you’re online. You can appear offline.',
      'Messages are kept on your paired server for a while: 3 to 180 days in channels, 90 days in direct messages and groups. They are not end-to-end encrypted.']
    return el('div', { class: 'card' }, el('h3', { textContent: tl('💬 Join the chat') }),
      el('p', { class: 'muted', textContent: tl('Talk with everyone on your KitsuNexus server, write to people directly, add friends and invite them to your world.') }),
      el('ul', { class: 'muted' }, ...rules.map(r => el('li', { textContent: tl(r) }))),
      button(tl('I agree, join'), async () => apply(await api.chatJoin(true)), 'btn'))
  }
  // The chat fills the window; a seasonal banner above it makes it shorter.
  function fit () {
    const box = document.querySelector('.tabpanel.active .chat-cols')
    if (!box) return
    const top = box.getBoundingClientRect().top + document.querySelector('.main').scrollTop
    box.style.height = `${Math.max(400, window.innerHeight - top - 22)}px`
  }
  window.addEventListener('resize', fit)
  const byName = (a, b) => a.name.localeCompare(b.name)
  function draw ({ keep = false } = {}) {
    badges()
    const now = page()
    if (!now) return
    const on = chat.status === 'online'
    for (const gate of document.querySelectorAll('.chat-gate')) {
      const joined = !['off', 'unpaired', 'account'].includes(chat.status)
      gate.hidden = on
      gate.nextElementSibling.hidden = !on
      if (!on) gate.replaceChildren(joined ? el('div', { class: 'card muted', textContent: chat.status === 'outdated' ? tl('This server has no chat yet. It needs an update.') : chat.status === 'offline' ? tl('Not connected. Trying again…') : tl('Connecting…') }) : chat.unpaired || chat.status === 'account' ? accountCard() : joinCard())
    }
    if (!on) return
    fit()
    if (now === 'global') {
      const c = channel()
      load(c.id); drawRoom($('chatGlobalList'), c.id, keep)
      if (document.hasFocus()) { chat.pings.delete(c.id); markRead(c.id); badges() }
      $('chatNotice').hidden = !c.notice; $('chatNotice').textContent = `📌 ${c.notice}`
      $('chatSlow').textContent = c.slow ? `🐢 ${tl('Slow mode')}: ${extras.seconds(c.slow)}` : ''
      $('chatChannels').replaceChildren(...chat.channels.map(x => {
        const calls = chat.pings.get(x.id)
        return el('button', { class: `chat-channel${x.id === c.id ? ' active' : ''}${(chat.latest[x.id] || 0) > (chat.read[x.id] || 0) ? ' unread' : ''}`, type: 'button', title: x.name, onclick: () => openChannel(x.id) }, el('span', { textContent: x.icon }), el('span', { class: 'chat-channel-name', textContent: x.name }), calls ? el('span', { class: 'chat-badge', textContent: String(calls) }) : null)
      }))
      $('chatChannelName').textContent = `${c.icon || ''} ${c.name}`
      // A channel's rules come first, and again when they change.
      const rules = c.write && chat.rulesRead[c.id] !== c.rules
      $('chatRulesAsk').hidden = !rules
      if (rules) $('chatRulesAsk').replaceChildren(el('b', { textContent: tl('📜 Rules of this channel') }), el('div', { class: 'chat-text', textContent: c.rules }), button(tl('OK, I’ll follow them'), () => { chat.rulesRead[c.id] = c.rules; api.saveSetting('chatRules', chat.rulesRead); draw(); $('chatGlobalText').focus() }, 'btn'))
      $('chatGlobalWrite').hidden = rules || !c.write
      $('chatReadOnly').hidden = c.write
      $('chatGlobalText').placeholder = c.cards && !levelOf(chat.me) ? tl('Share with +, or answer a message') : tl('Write to {channel}', { channel: c.name })
      $('chatLinkAsk').hidden = !!chat.me.vrchat || chat.linkAsked
      $('chatModeration').hidden = !levelOf(chat.me)
      const people = [...chat.online.values()].sort((a, b) => (relation(b.id) === 'friend') - (relation(a.id) === 'friend') || byName(a, b))
      $('chatOnlineCount').textContent = String(people.length)
      const row = p => el('div', { class: 'chat-person' }, face(p), el('div', { class: 'chat-who' }, nameButton(p), el('span', { class: 'muted', textContent: [levelOf(p) && extras.roleName(p), p.id === chat.me.id && tl('(you)')].filter(Boolean).join(' ') })), relation(p.id) === 'friend' && el('span', { textContent: '⭐', title: tl('Friend') }))
      const staff = people.filter(levelOf).sort((a, b) => levelOf(b) - levelOf(a) || byName(a, b)); const rest = people.filter(p => !levelOf(p))
      $('chatOnline').replaceChildren(...(staff.length ? [el('div', { class: 'chat-group', textContent: `${tl('Staff')} · ${staff.length}` }), ...staff.map(row), el('div', { class: 'chat-group', textContent: `${tl('Everyone')} · ${rest.length}` })] : []), ...rest.map(row))
    }
    if (now === 'dms') {
      const list = [...chat.chats, ...chat.groups].sort((a, b) => (b.last?.id || Infinity) - (a.last?.id || Infinity))
      if (chat.open && !list.some(c => c.id === chat.open)) { if (chat.open.startsWith('g:')) chat.open = null; else list.unshift({ ...personOf(chat.open), last: null }) }
      $('chatDmList').replaceChildren(...(list.length
        ? list.map(c => el('button', { class: `chat-conv${c.id === chat.open ? ' active' : ''}${c.last && unread(c) ? ' unread' : ''}`, type: 'button', onclick: () => openDm(c.id) },
          c.members ? el('span', { class: 'chat-face', textContent: '👥' }) : el('span', { class: 'chat-face-on' }, face(c), dot(c.id)), el('span', { class: 'chat-conv-text' }, el('b', { textContent: c.name }), el('span', { class: 'muted', textContent: !c.last ? tl('New chat') : c.last.invite ? tl('🌐 World invite') : c.last.text || (c.last.card ? extras.cardText(c.last.card) : '') }))))
        : [el('div', { class: 'muted', textContent: tl('Click a name in Global Chat to write to someone.') })]))
      $('chatDmPane').hidden = !chat.open
      $('chatDmEmpty').hidden = !!chat.open
      if (chat.open) {
        load(chat.open)
        const group = groupOf(chat.open)
        $('chatDmHead').replaceChildren(...(group ? [el('span', { textContent: '👥' }), button(group.name, () => extras.groupDialog(group), 'chat-name'), el('span', { class: 'muted', textContent: group.members.map(m => m.name).join(', ') }), button(tl('Members'), () => extras.groupDialog(group))] : [face(personOf(chat.open)), dot(chat.open), nameButton(personOf(chat.open))]))
        drawRoom($('chatDmMessages'), chat.open, keep)
        if (document.hasFocus()) { markRead(chat.open); badges() }
      }
    }
    if (now === 'friends') {
      const rows = (kind, actions) => chat.people.filter(p => p.kind === kind).sort((a, b) => chat.online.has(b.id) - chat.online.has(a.id) || byName(a, b)).map(p => el('div', { class: 'chat-friend' }, face(p), kind === 'blocked' ? null : dot(p.id), nameButton(p), el('div', { class: 'row' }, ...actions(p))))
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
      if (document.activeElement !== $('chatAbout')) $('chatAbout').value = chat.me.about || ''
      $('chatShowFriends').value = chat.me.showFriends || 'nobody'
      for (const [id, key] of PINGS) $(id).checked = chat.ping[key]
      $('chatClickToLoad').checked = extras.clickToLoad()
      $('chatVrchat').textContent = chat.me.vrchat ? tl('Linked: {name}', { name: chat.me.vrchat.name || chat.me.vrchat.id }) : tl('Not linked')
      $('chatVrchatLink').textContent = chat.me.vrchat ? tl('Unlink') : tl('Link my VRChat account')
    }
    drawReply(); drawTyping()
  }

  // ---- what the server tells ----
  function onEvent (p) {
    if (p.t === 'hello') {
      Object.assign(chat, { me: p.me, people: p.people, chats: p.chats, online: new Map(p.online.map(x => [x.id, x])), maxText: p.maxText || 500, channels: p.channels || [{ id: 'global', icon: '💬', name: 'Global Chat', write: true, rules: '', notice: p.room?.notice || '', slow: p.room?.slow || 0 }], latest: p.latest || {}, groups: p.groups || [] })
      chat.rooms.clear() // anything could have been missed
    }
    if (p.t === 'presence') {
      const { t, online, ...who } = p
      if (online) chat.online.set(p.id, who); else chat.online.delete(p.id)
    }
    if (p.t === 'channel') chat.channels = chat.channels.map(c => c.id === p.channel.id ? p.channel : c)
    if (p.t === 'channels') { Object.assign(chat, { channels: p.channels, latest: p.latest }); for (const id of chat.rooms.keys()) if (id.startsWith('#') && !isChannel(id)) chat.rooms.delete(id) }
    if (p.t === 'group') { if (!groupOf(p.group.id)) tell(tl('👥 You’re in the group {name}', { name: p.group.name })); chat.groups = [p.group, ...chat.groups.filter(g => g.id !== p.group.id)] }
    if (p.t === 'groupGone') { chat.groups = chat.groups.filter(g => g.id !== p.id); chat.rooms.delete(p.id); if (chat.open === p.id) chat.open = null }
    // A new name, picture or role.
    if (p.t === 'person') {
      const who = p.person
      const now = was => was.id === who.id ? { ...was, name: who.name, staff: who.staff, role: who.role, picture: who.picture } : was
      chat.me = now(chat.me)
      if (chat.online.has(who.id)) chat.online.set(who.id, who)
      chat.people = chat.people.map(now); chat.chats = chat.chats.map(now)
      chat.groups = chat.groups.map(g => ({ ...g, members: g.members.map(now) }))
      for (const r of chat.rooms.values()) for (const m of r.list) m.from = now(m.from)
    }
    if (p.t === 'typing') {
      if (!chat.typing.has(p.to)) chat.typing.set(p.to, new Map())
      chat.typing.get(p.to).set(p.from.id, { name: p.from.name, until: Date.now() + 6000 }); drawTyping()
      return
    }
    if (p.t === 'reactions') for (const r of chat.rooms.values()) for (const m of r.list) if (m.id === p.id) m.reactions = p.reactions
    if (p.t === 'people') {
      for (const x of p.people) if (x.kind === 'asked' && !chat.people.some(o => o.id === x.id && o.kind === 'asked')) tell(tl('👋 {name} wants to be your chat friend', { name: x.name }))
      chat.people = p.people
    }
    if (p.t === 'deleted') {
      for (const r of chat.rooms.values()) r.list = r.list.filter(m => m.id !== p.id)
      const c = [...chat.chats, ...chat.groups].find(x => x.last?.id === p.id)
      if (c) c.last = { ...c.last, text: tl('Message deleted'), invite: null, card: null }
    }
    if (p.t === 'message') {
      const m = p.message; const r = room(m.to)
      chat.typing.get(m.to)?.delete(m.from.id)
      const open = (page() === 'global' && channel().id === m.to) || (page() === 'dms' && chat.open === m.to)
      const called = mentionsMe(m)
      const what = m.invite ? tl('🌐 World invite') : m.text.slice(0, 120) || (m.card ? extras.cardText(m.card) : '')
      if (isChannel(m.to)) {
        chat.latest[m.to] = m.id
        if (m.from.id === chat.me.id) markRead(m.to)
        if (called && !(open && watching())) { chat.pings.set(m.to, (chat.pings.get(m.to) || 0) + 1); ping(tl('{name} mentioned you in {place}', { name: m.from.name, place: nameOf(m.to) }), what) }
      } else if (m.from.id !== chat.me.id && !(open && watching())) {
        const title = groupOf(m.to) ? `${m.from.name} (${nameOf(m.to)})` : m.from.name
        if (called || chat.ping.direct) ping(`💬 ${title}`, what); else tell(`💬 ${title}: ${what}`)
      }
      if (r.loaded) r.list.push(m)
      if (groupOf(m.to)) groupOf(m.to).last = m
      else if (!isChannel(m.to)) {
        const mine = m.from.id === chat.me.id
        const who = mine ? personOf(m.to) : m.from
        chat.chats = [{ id: m.to, name: who.name, staff: who.staff, role: who.role, picture: who.picture, last: m }, ...chat.chats.filter(c => c.id !== m.to)]
      }
    }
    draw()
  }
  api.on('chat:event', onEvent)
  api.on('chat:status', s => { chat.status = s; if (s === 'off') { Object.assign(chat, { people: [], chats: [], open: null, groups: [], channels: [] }); chat.pings.clear() } draw() })

  function insert (input, text) {
    input.setRangeText(text, input.selectionStart, input.selectionEnd, 'end'); input.focus()
  }
  // "@Lu" offers the people whose name starts like that.
  function suggest (input, to) {
    let box = null; let list = []; let at = 0
    const close = () => { box?.remove(); box = null }
    const take = name => {
      const before = input.value.slice(0, input.selectionStart).replace(/@[^\s@]*$/u, `@${compact(name)} `)
      input.value = before + input.value.slice(input.selectionStart); input.setSelectionRange(before.length, before.length); close(); input.focus()
    }
    function show () {
      close()
      const typed = /(?:^|\s)@([^\s@]{0,30})$/u.exec(input.value.slice(0, input.selectionStart))
      if (!typed) return
      const people = groupOf(to())?.members || [...chat.online.values()]
      list = [...people.map(p => p.name), ...(chat.me.staff && isChannel(to()) ? ['everyone'] : []), ...(isChannel(to()) ? ['staff'] : [])].filter(n => n !== chat.me.name && compact(n).toLowerCase().startsWith(typed[1].toLowerCase())).slice(0, 6)
      if (!list.length) return
      at = 0
      box = el('div', { class: 'chat-menu chat-suggest' }); fill()
      document.body.append(box)
      const r = input.getBoundingClientRect()
      box.style.left = `${r.left}px`; box.style.top = `${r.top - box.offsetHeight - 6}px`
    }
    const fill = () => box.replaceChildren(...list.map((n, i) => button(`@${n}`, () => take(n), `chat-menu-item${i === at ? ' on' : ''}`)))
    input.addEventListener('blur', () => setTimeout(close, 200))
    return {
      show,
      key (e) {
        if (!box) return false
        if (e.key === 'Escape') close()
        else if (e.key === 'Enter' || e.key === 'Tab') take(list[at])
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { at = (at + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length; fill() } else return false
        return true
      }
    }
  }
  const drafts = new Map() // channel or conversation -> what was typed but not sent
  function swapDraft (input, from, to) {
    drafts.set(from, input.value); input.value = drafts.get(to) || ''
  }
  function openChannel (id) {
    swapDraft($('chatGlobalText'), channel().id, id)
    chat.channel = id; api.saveSetting('chatChannel', id)
    waitFor(0); draw(); $('chatGlobalText').focus()
  }
  function composer (input, send, to) {
    let told = 0
    const names = suggest(input, to)
    input.addEventListener('input', () => {
      names.show()
      if (!input.value.trim() || Date.now() - told < 4000) return
      told = Date.now(); api.chatRequest('typing', { to: to() }) // not worth an error message
    })
    const run = async () => {
      const text = input.value.trim()
      if (!text || send.disabled) return
      send.disabled = true
      const where = to()
      const r = await ask('send', { to: where, text, replyTo: chat.replies.get(where)?.id })
      send.disabled = isChannel(where) && chat.freeAt > Date.now()
      if (r.ok) {
        // Somebody may have gone to another channel in the meantime, and be writing there.
        const here = to() === where
        if (here) input.value = ''; else drafts.delete(where)
        told = 0; chat.replies.delete(where); drawReply()
        if (here && isChannel(where) && channel().slow && !levelOf(chat.me)) waitFor(channel().slow)
      }
      input.focus()
    }
    send.addEventListener('click', run)
    input.addEventListener('keydown', e => { if (names.key(e)) { e.preventDefault(); return } if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); run() } })
  }
  composer($('chatGlobalText'), $('chatGlobalSend'), () => channel().id)
  composer($('chatDmText'), $('chatDmSend'), () => chat.open)
  $('chatGlobalInvite').addEventListener('click', () => sendInvite(channel().id))
  $('chatDmInvite').addEventListener('click', () => sendInvite(chat.open))
  for (const [id, text, to] of [['chatGlobal', 'chatGlobalText', () => channel().id], ['chatDm', 'chatDmText', () => chat.open]]) {
    $(`${id}Emoji`).addEventListener('click', e => extras.emojiPicker(e.currentTarget, emoji => insert($(text), emoji), { stay: true }))
    $(`${id}Share`).addEventListener('click', () => extras.shareDialog(to()))
  }
  $('chatRules').addEventListener('click', () => extras.showRules(channel()))
  $('chatNewGroup').addEventListener('click', () => extras.groupDialog(null))
  for (const [id, key] of PINGS) {
    $(id).addEventListener('change', e => {
      chat.ping[key] = e.target.checked; api.saveSetting('chatPing', chat.ping)
      if (key === 'sound' && e.target.checked) sound()
    })
  }
  $('chatModeration').addEventListener('click', () => extras.moderation())
  const save = async change => { const { ok, n, ...now } = await ask('settings', change); if (ok) Object.assign(chat.me, now); draw() }
  for (const [id, key] of [['chatHidden', 'hidden'], ['chatFriendsOnly', 'friendsOnly']]) $(id).addEventListener('change', e => save({ [key]: e.target.checked }))
  $('chatShowFriends').addEventListener('change', e => save({ showFriends: e.target.value }))
  $('chatAbout').addEventListener('change', e => save({ about: e.target.value }))
  $('chatClickToLoad').addEventListener('change', e => extras.setClickToLoad(e.target.checked))
  $('chatVrchatLink').addEventListener('click', async () => { await extras.linkVrchat(!chat.me.vrchat); draw() })
  $('chatMyProfile').addEventListener('click', () => extras.profile(chat.me.id))
  const asked = () => { chat.linkAsked = true; api.saveSetting('chatLinkAsked', true); draw() }
  $('chatLinkYes').addEventListener('click', async () => { if (await extras.linkVrchat(true)) asked() })
  $('chatLinkNo').addEventListener('click', asked)
  const search = async () => { const r = await ask('search', { name: $('chatFindName').value }); if (r.ok) extras.people($('chatFound'), r.people, tl('Nobody found.')) }
  $('chatFind').addEventListener('click', search)
  $('chatFindName').addEventListener('keydown', e => { if (e.key === 'Enter') search() })
  $('chatFindVrchat').addEventListener('click', async e => {
    const b = e.currentTarget
    b.disabled = true; $('chatFound').textContent = tl('Looking…')
    const r = await api.chatFindFriends()
    b.disabled = false
    if (r.ok) extras.people($('chatFound'), r.people, tl('None of your VRChat friends have linked their account yet.')); else { $('chatFound').textContent = ''; tell(r.error) }
  })
  $('chatLeave').addEventListener('click', async () => { if (await confirmDialog(tl('Leave the chat? You won’t get messages until you join again.'))) apply(await api.chatJoin(false)) })
  for (const tab of Object.keys(PAGES)) document.querySelector(`.navbtn[data-tab="${tab}"]`).addEventListener('click', () => { refresh(); requestAnimationFrame(() => draw()) })
  window.addEventListener('focus', () => { if (page()) draw() })

  function apply (s) {
    chat.status = s.status; chat.unpaired = !s.paired; chat.site = s.site || ''
    if (s.hello) onEvent(s.hello); else draw()
  }
  const refresh = async () => { const s = await api.chatState(); chat.unpaired = !s.paired; chat.site = s.site || ''; if (s.status !== chat.status) apply(s); else draw() }
  Promise.all([api.getSetting('chatPing', {}), api.getSetting('chatRules', {}), api.getSetting('chatChannel', 'global')]).then(([ping, rules, last]) => {
    Object.assign(chat.ping, ping); Object.assign(chat.rulesRead, rules); chat.channel = String(last)
    return api.getSetting('chatRead', {})
  }).then(read => { chat.read = read && typeof read === 'object' ? read : {}; return api.getSetting('chatLinkAsked', false) }).then(on => { chat.linkAsked = on === true; return api.chatState() }).then(apply)
  api.on('ranks:staffMet', n => tell(n > 1 ? tl('🛡 You met {n} KitsuNexus staff members: +{n} Community Rank points', { n }) : tl('🛡 You met a KitsuNexus staff member: +1 Community Rank point')))
})()
