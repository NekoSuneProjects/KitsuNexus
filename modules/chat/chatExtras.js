'use strict'
/* global $, api, tl, clockSync, safeHttpUrl, openWorldModal, openAvatarModal, openGroupModal */
// The chat's windows and pickers: emoji, sharing, pictures, profiles and staff tools.
// Loaded before chatPage.js, which gives it what it needs.
window.createChatExtras = ({ chat, el, button, ask, tell, personOf, relation, friend, openDm, levelOf, face, ping }) => {
  const EMOJI = {
    '😀': '😀😄😁😆😅😂🤣🙂🙃😉😊😇🥰😍😘😋😜🤪😎🤩🥳🤗🤭🤔🤨😐😴🥱😏😒🙄😬😮😳🥺😢😭😤😡🤯😱🥶🥵🤢😷🤠😈👻💀👽🤖',
    '👋': '👋🤚✋👌🤏🤞🤟🤘🤙👈👉👆👇👍👎👊👏🙌🙏💪🫶🫡🤝💃🕺',
    '🦊': '🦊🐱🐶🐺🐰🐻🐼🐨🐯🦁🐮🐷🐸🐵🐔🐧🦉🦋🐝🐢🐍🐙🦈🐬🐉🦄🌸🌹🌻🍀🌈🌙🔥🌊',
    '🍕': '🍕🍔🍟🌭🌮🍣🍜🍙🍰🧁🍪🍩🍫🍿🍓🍒🍉🥑🥕☕🍵🧋🥤🍺🍷🥂',
    '🎮': '🎮🥽🎧🎤🎵🎶🎸🥁🎨🎬🎲🎯🏆🏅🥇⚽🏀🎳🚗🚀🎉🎊🎁🎈🎃🎄',
    '💖': '🧡💛💚💙💜🖤🤍🤎💔💖💘💝💞💯💢💥💫💦💤💬✅❌❓❗⭐🌟✨🎀👑💎🔔'
  }
  const QUICK = ['👍', '💖', '😂', '🦊', '😮', '🎉']
  // Stickers that come with the app: drawn and animated here, only their name is sent.
  const PACK = new Map([
    ['hi', ['👋', 'hi!', 'wave']], ['boop', ['🦊', 'boop!', 'bounce']], ['hug', ['🤗', 'hugs', 'pulse']], ['uwu', ['🥺', 'uwu', 'wobble']],
    ['love', ['💖', '<3', 'pulse']], ['lol', ['🤣', 'lol', 'wobble']], ['yay', ['🎉', 'yay!', 'bounce']], ['dance', ['🕺', '♪ ♫ ♪', 'wave']],
    ['sleepy', ['😴', 'zzz', 'float']], ['boo', ['👻', 'boo!', 'float']], ['gg', ['🏆', 'gg', 'bounce']], ['brb', ['⏳', 'brb', 'spin']],
    ['afk', ['☕', 'afk', 'float']], ['sad', ['😭', 'noo', 'wobble']], ['cool', ['😎', 'nice', 'pulse']], ['vr', ['🥽', 'VR time', 'wobble']]
  ])
  const ROLE = { owner: 'Owner', admin: 'Admin', moderator: 'Moderator' }
  const roleName = p => p.role && ROLE[p.role] ? tl(ROLE[p.role]) : p.staff ? tl('Staff') : ''

  // ---- windows ----
  function modal (title, width, ...children) {
    const back = document.activeElement
    const close = () => { overlay.remove(); document.removeEventListener('keydown', key); back?.focus?.() }
    // The question window sits behind this one in the page, but above it on screen: leave its keys alone.
    const key = e => { if (e.key === 'Escape' && $('confirmModal').style.display === 'none' && $('detailModal').style.display === 'none') close() }
    const body = el('div', { class: 'modal-body' }, el('h3', { textContent: title }), ...children)
    const x = button('✕', close, 'modal-close', { ariaLabel: tl('Close') })
    const overlay = el('div', { class: 'modal-overlay chat-modal', onmousedown: e => { if (e.target === overlay) close() } }, el('div', { class: 'modal-card', role: 'dialog', ariaLabel: title }, x, body))
    overlay.firstChild.style.width = `${width}px`
    document.body.append(overlay)
    document.addEventListener('keydown', key)
    x.focus()
    return { body, close }
  }
  let popup = null
  const closePopup = () => { popup?.remove(); popup = null }
  document.addEventListener('mousedown', e => { if (popup && !popup.contains(e.target)) closePopup() })
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closePopup() })

  // ---- emoji ----
  let recent = []
  api.getSetting('chatEmoji', []).then(list => { if (Array.isArray(list)) recent = list.filter(x => typeof x === 'string').slice(0, 16) })
  const split = text => [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text)].map(s => s.segment)
  function emojiPicker (at, pick, { stay = false } = {}) {
    closePopup()
    const grid = el('div', { class: 'chat-emoji-grid' })
    const show = list => grid.replaceChildren(...list.map(e => button(e, () => {
      recent = [e, ...recent.filter(x => x !== e)].slice(0, 16)
      api.saveSetting('chatEmoji', recent)
      pick(e)
      if (!stay) closePopup()
    }, 'chat-emoji')))
    const groups = Object.keys(EMOJI)
    popup = el('div', { class: 'chat-popup', role: 'dialog', ariaLabel: tl('Emoji') },
      el('div', { class: 'chat-emoji-tabs' }, button('🕘', () => show(recent.length ? recent : QUICK), 'chat-emoji', { title: tl('Recently used') }), ...groups.map(g => button(g, () => show(split(EMOJI[g])), 'chat-emoji'))), grid)
    show(recent.length > 5 ? recent : split(EMOJI[groups[0]]))
    document.body.append(popup)
    const r = at.getBoundingClientRect()
    popup.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - popup.offsetWidth - 12))}px`
    popup.style.top = `${Math.max(8, r.top - popup.offsetHeight - 6)}px`
  }
  const onlyEmoji = text => text.length < 40 && /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|️|‍|⃣|\s)+$/u.test(text) && split(text.replace(/\s/g, '')).length <= 5

  // ---- pictures: loaded with your own VRChat login, once ----
  const pictures = new Map()
  let clickToLoad = false
  api.getSetting('chatClickToLoad', false).then(on => { clickToLoad = on === true })
  function picture (url, again = false) {
    if (again || !pictures.has(url)) {
      if (pictures.size > 200) pictures.delete(pictures.keys().next().value)
      pictures.set(url, api.vrchatImage(url).catch(() => ({ ok: false })))
    }
    return pictures.get(url)
  }
  function pictureBox (card, { big = false } = {}) {
    const box = button('', null, `chat-pic ${card.type}${big ? ' big' : ''}`, { title: card.name || '' })
    const load = async again => {
      box.textContent = '⏳'
      const r = await picture(card.url, again)
      const img = r.ok && /^data:image\//.test(r.data) ? el('img', { src: r.data, alt: card.name || tl('Picture') }) : null
      if (img) { box.replaceChildren(img); box.onclick = big ? null : () => view(card); return }
      box.textContent = tl('Can’t show this picture. Click to try again.')
      box.dispatchEvent(new window.Event('load')) // its size changed
      box.onclick = () => load(true)
    }
    if (clickToLoad && !big && !pictures.has(card.url)) { box.textContent = tl('Click to show the picture'); box.onclick = () => load() } else load()
    return box
  }
  async function save (card) {
    const r = await api.chatSavePicture(card.url, card.name)
    if (r.ok) tell(tl('✅ Saved'))
    else if (!r.cancelled) tell(tl('Error: ') + r.error)
  }
  function view (card) {
    const w = modal(card.name || tl('Picture'), 640, pictureBox(card, { big: true }),
      el('div', { class: 'row' }, button(tl('💾 Save'), () => save(card), 'btn'), button(tl('💬 Share in chat'), () => { w.close(); shareTo(card) })))
  }

  // ---- shared things ----
  const infos = new Map() // world or avatar id -> VRChat's answer
  const info = card => {
    if (!infos.has(card.id)) infos.set(card.id, (card.type === 'world' ? api.vrchatWorld(card.id) : api.vrchatAvatar(card.id)).catch(() => null).then(r => { if (!r?.ok) infos.delete(card.id); return r }))
    return infos.get(card.id)
  }
  function packSticker (id) {
    const [emoji, text, move] = PACK.get(id) || ['🦊', id, 'bounce']
    return el('div', { class: 'chat-sticker', role: 'img', ariaLabel: text }, el('span', { class: `chat-move-${move}`, textContent: emoji }), el('b', { textContent: text }))
  }
  // ---- group events, with a reminder on this PC ----
  let reminders = []
  api.getSetting('chatReminders', []).then(list => { if (Array.isArray(list)) reminders = list.filter(r => r && r.id && Date.parse(r.startsAt) > Date.now()) })
  const saveReminders = () => api.saveSetting('chatReminders', reminders)
  setInterval(() => {
    const due = reminders.filter(r => Date.parse(r.startsAt) - Date.now() < 10 * 60000)
    if (!due.length) return
    reminders = reminders.filter(r => !due.includes(r)); saveReminders()
    for (const r of due) if (Date.parse(r.startsAt) > Date.now() - 10 * 60000) ping(tl('📅 Starting soon: {name}', { name: r.name }), when(r.startsAt))
  }, 30000)
  const when = at => clockSync.formatDateTime(new Date(at)).replace(/(:\d\d):\d\d/, '$1')
  function eventCard (card) {
    const starts = Date.parse(card.startsAt); const ends = Date.parse(card.endsAt || '') || starts + 2 * 3600000
    const bell = button('', () => {
      const on = reminders.some(r => r.id === card.id)
      reminders = on ? reminders.filter(r => r.id !== card.id) : [...reminders, { id: card.id, name: card.name, startsAt: card.startsAt }].slice(-50)
      saveReminders(); label()
    })
    const label = () => { bell.textContent = reminders.some(r => r.id === card.id) ? tl('🔕 Don’t remind me') : tl('🔔 Remind me') }
    label()
    const pic = el('div', { class: 'chat-world-pic', textContent: '📅' })
    api.vrchatGroup(card.groupId).then(async r => {
      const url = r?.ok && safeHttpUrl((r.group || r).icon || (r.group || r).iconUrl)
      const image = url && await picture(url)
      if (image?.ok) pic.replaceChildren(el('img', { src: image.data, alt: '' }))
    }).catch(() => {})
    const state = Date.now() > ends ? tl('Over') : Date.now() > starts ? tl('🟢 Happening now') : ''
    return el('div', { class: 'chat-invite' }, pic, el('div', { class: 'chat-invite-body' }, el('b', { textContent: card.name }), el('span', { class: 'muted', textContent: card.group }),
      el('span', { textContent: `🕒 ${when(starts)}${state ? ` · ${state}` : ''}` }),
      el('div', { class: 'row' }, button(tl('Open event'), () => api.openExternal(`https://vrchat.com/home/group/${card.groupId}/calendar/${card.id}`), 'btn'), button(tl('Group'), () => openGroupModal(card.groupId)), starts > Date.now() ? bell : null)))
  }
  // A fixed choice of words per kind, so every one can be translated.
  function cardView (card) {
    if (card.type === 'pack') return packSticker(card.id)
    if (card.type === 'event') return eventCard(card)
    if (card.url) return pictureBox(card)
    const world = card.type === 'world'
    const name = el('b', { textContent: card.name })
    const sub = el('span', { class: 'muted', textContent: world ? tl('World') : tl('Avatar') })
    const pic = el('div', { class: 'chat-world-pic', textContent: world ? '🌐' : '🧍' })
    const open = () => world ? openWorldModal(card.id) : openAvatarModal(card.id)
    // The name comes from whoever sent it, so VRChat's own name goes over it.
    info(card).then(async r => {
      if (!r?.ok) { sub.textContent += ` · ${tl('VRChat doesn’t show it: it may be private or deleted.')}`; return }
      const it = r.world || r.avatar
      name.textContent = it.name
      if (it.authorName) sub.textContent += ` · ${it.authorName}`
      const url = safeHttpUrl(world ? it.thumbnailImageUrl || it.imageUrl : it.image)
      const image = url && await picture(url)
      if (image?.ok) pic.replaceChildren(el('img', { src: image.data, alt: '' }))
    })
    const out = el('span', { class: 'muted' })
    return el('div', { class: 'chat-invite' }, pic, el('div', { class: 'chat-invite-body' }, name, sub, el('div', { class: 'row' },
      button(tl('Details'), open, 'btn'),
      world ? null : button(tl('Wear'), async e => { e.target.disabled = true; const r = await api.vrchatSelectAvatar(card.id); out.textContent = r.ok ? tl('✅ Done') : tl('Error: ') + (r.error || ''); e.target.disabled = false }),
      button(tl('⭐ Keep'), async () => { const r = await info(card); const it = r?.world || r?.avatar || {}; await api.localFavAdd({ type: card.type, vrchatId: card.id, displayName: it.name || card.name, imageUrl: it.thumbnailImageUrl || it.image || '' }); out.textContent = tl('✅ In your Local Favorites') })), out))
  }
  function cardText (card) {
    return card.type === 'event' ? `📅 ${card.name}` : card.type === 'pack' ? (PACK.get(card.id) || ['🦊', card.id]).slice(0, 2).join(' ') : card.type === 'world' ? `🌐 ${card.name}` : card.type === 'avatar' ? `🧍 ${card.name}` : card.type === 'sticker' ? tl('🖼 Sticker') : tl('🖼 Picture')
  }

  // ---- sharing ----
  const sendCard = (to, card) => ask('send', { to, card })
  // From other pages: ask where it goes.
  function shareTo (card) {
    if (chat.status !== 'online') { tell(tl('Join the chat first: open Global Chat in the side menu.')); return }
    const send = async to => { w.close(); if ((await sendCard(to, card)).ok) tell(tl('✅ Shared')) }
    const friends = chat.people.filter(p => p.kind === 'friend')
    const own = chat.channels.filter(c => c.write && c.cards?.includes(card.type)) // the channels for this kind of thing
    const w = modal(tl('Share in chat'), 420, el('div', { class: 'muted', textContent: cardText(card) }),
      ...(own.length ? own : chat.channels.filter(c => c.id === 'global')).map(c => button(`${c.icon} ${c.name}`, () => send(c.id), 'btn')),
      ...chat.groups.map(g => button(`👥 ${g.name}`, () => send(g.id))), ...friends.map(p => button(`${chat.online.has(p.id) ? '🟢 ' : ''}${p.name}`, () => send(p.id))))
  }
  async function listOf (kind, group) {
    if (kind === 'event') {
      const r = group ? await api.vrchatGroupEvents(group.id) : await api.vrchatGroups()
      if (!r.ok) return r.error || 'failed'
      return group
        ? r.events.filter(e => Date.parse(e.endsAt || e.startsAt) > Date.now()).map(e => ({ type: 'event', id: e.id, groupId: group.id, group: group.name, name: e.title || '', startsAt: e.startsAt, endsAt: e.endsAt }))
        : r.groups.map(g => ({ type: 'group', id: g.id, name: g.name, image: g.icon }))
    }
    if (['sticker', 'emoji', 'print', 'gallery'].includes(kind)) {
      const r = kind === 'print' ? await api.vrchatPrints() : await api.vrchatInventory(kind)
      return r.ok ? r.items.map(i => ({ type: kind, url: i.url, name: i.name })) : r.error || 'failed'
    }
    const world = kind === 'world'
    const [mine, favs, local] = await Promise.all([world ? api.vrchatMyWorlds() : api.vrchatMyAvatars(), world ? api.vrchatFavWorlds() : api.vrchatFavAvatars(), api.localFavList({ type: kind })].map(p => p.catch(() => null)))
    const rows = [...(mine?.worlds || mine?.avatars || []), ...(favs?.worlds || favs?.avatars || []), ...(local || []).map(f => ({ id: f.vrchat_id, name: f.display_name, image: f.image_url }))]
    const list = [...new Map(rows.filter(x => x.id && x.name).map(x => [x.id, { type: kind, id: x.id, name: x.name, image: x.image || x.thumbnailImageUrl }])).values()]
    return list.length || mine?.ok || favs?.ok ? list : mine?.error || 'failed'
  }
  function shareDialog (to) {
    const TABS = [['pack', tl('🦊 Fox pack')], ['sticker', tl('My stickers')], ['emoji', tl('My emoji')], ['print', tl('My prints')], ['gallery', tl('My gallery')], ['avatar', tl('Avatars')], ['world', tl('Worlds')], ['event', tl('Group events')]]
      .filter(([id]) => (id !== 'event' || levelOf(chat.me)) && (!chat.channels.find(c => c.id === to)?.cards || chat.channels.find(c => c.id === to).cards.includes(id)))
    const grid = el('div', { class: 'chat-share-grid' })
    const find = el('input', { type: 'text', placeholder: tl('Filter, or paste a link or ID') })
    const hint = el('div', { class: 'muted' })
    let turn = 0; let list = []; let kind = ''
    const pick = async card => {
      if (card.type === 'group') { open('event', card); return }
      w.close(); await sendCard(to, card)
    }
    const show = () => {
      const q = find.value.trim().toLowerCase()
      const id = new RegExp(`${kind === 'world' ? 'wrld' : 'avtr'}_[0-9a-f-]{36}`, 'i').exec(q)
      const rows = id ? [list.find(c => c.id === id[0]) || { type: kind, id: id[0], name: '' }] : list.filter(c => !q || c.name.toLowerCase().includes(q)).slice(0, 120)
      grid.replaceChildren(...rows.map(c => {
        const b = button('', () => pick({ type: c.type, id: c.id, url: c.url, name: c.name, ...(c.type === 'event' ? { groupId: c.groupId, group: c.group, startsAt: c.startsAt, endsAt: c.endsAt } : {}) }), `chat-share-item ${c.type}`, { title: c.name })
        if (c.type === 'pack') { b.append(packSticker(c.id)); return b }
        b.append(el('span', { class: 'chat-share-pic', textContent: c.type === 'event' ? '📅' : c.type === 'group' ? '👥' : '…' }), el('span', { textContent: c.name || c.id }))
        if (c.type === 'event') b.append(el('span', { class: 'muted', textContent: when(c.startsAt) }))
        seen.observe(b); b.pictureUrl = c.url || safeHttpUrl(c.image || '')
        return b
      }))
      if (!rows.length) grid.replaceChildren(el('div', { class: 'muted', textContent: tl('Nothing here.') }))
    }
    // Only pictures you scroll to are asked from VRChat.
    const seen = new window.IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue
        seen.unobserve(target)
        if (target.pictureUrl) picture(target.pictureUrl).then(r => { if (r.ok) target.firstChild.replaceChildren(el('img', { src: r.data, alt: '' })) })
      }
    }, { root: grid })
    const open = async (next, group) => {
      const mine = ++turn
      kind = next
      tabs.childNodes.forEach((b, i) => b.classList.toggle('active', TABS[i][0] === kind))
      const cards = ['avatar', 'world'].includes(kind)
      find.hidden = !cards; find.value = ''
      hint.textContent = kind === 'pack' ? '' : kind === 'event' ? (group ? group.name : tl('Choose one of your groups.')) : kind === 'avatar' ? tl('Other people can only wear it if it is public.') : kind === 'world' ? tl('This shares the world itself, not which instance you are in.') : tl('The picture stays at VRChat. People load it with their own VRChat login.')
      if (kind === 'pack') { list = [...PACK.keys()].map(id => ({ type: 'pack', id, name: id })); show(); return }
      grid.replaceChildren(el('div', { class: 'muted', textContent: tl('Loading…') }))
      const answer = await listOf(kind, group)
      if (mine !== turn) return
      if (typeof answer === 'string') { list = []; grid.replaceChildren(el('div', { class: 'muted', textContent: `${answer} - ${tl('log in on the VRChat tab.')}` })); return }
      list = answer; show()
    }
    find.addEventListener('input', show)
    const tabs = el('div', { class: 'chat-share-tabs' }, ...TABS.map(([id, name]) => button(name, () => open(id), 'mtab')))
    const w = modal(tl('Share something'), 700, tabs, find, hint, grid)
    open(to === '#events' ? 'event' : TABS[0][0])
  }

  // ---- people ----
  const until = ms => ms - Date.now() > 4 * 365 * 86400000 ? tl('until staff undo it') : tl('until {when}', { when: clockSync.formatDateTime(new Date(ms)) })
  async function profile (id) {
    const r = await ask('profile', { id })
    if (!r.ok) return
    const p = r.person; const own = id === chat.me.id; const kind = relation(id)
    const again = () => { w.close(); profile(id) }
    const role = roleName(p)
    const friends = r.friends === null
      ? el('div', { class: 'muted', textContent: tl('This person doesn’t share their friend list.') })
      : r.friends.length
        ? el('div', { class: 'chat-profile-friends' }, ...r.friends.map(f => el('div', { class: 'chat-friend' }, face(f), button(f.name, () => { w.close(); profile(f.id) }, 'chat-name'),
          f.id === chat.me.id || relation(f.id) ? null : el('div', { class: 'row' }, button(tl('➕ Add friend'), async e => { e.target.disabled = true; await friend(f.id, 'add') })))))
        : el('div', { class: 'muted', textContent: tl('No friends to show.') })
    const mute = minutes => async () => { if ((await ask('mute', { id, minutes })).ok) { tell(tl('✅ Done')); again() } }
    const tools = !r.canModerate
      ? null
      : el('div', { class: 'chat-tools' }, el('b', { textContent: tl('🛡 Staff tools') }),
        r.mutedUntil ? el('div', {}, tl('Muted'), ' ', until(r.mutedUntil)) : null,
        el('div', { class: 'row' }, ...(r.mutedUntil ? [button(tl('Unmute'), mute(0))] : []), button(tl('Mute 10 min'), mute(10)), button(tl('1 hour'), mute(60)), button(tl('1 day'), mute(1440)), button(tl('1 week'), mute(10080)), button(tl('Until undone'), mute(1e9), 'btn danger')),
        el('div', { class: 'row' }, button(tl('Delete their messages of the last day'), async () => { if (!await window.confirmDialog(tl('Delete everything {name} wrote in the channels in the last day?', { name: p.name }))) return; const d = await ask('purge', { id }); if (d.ok) tell(tl('✅ Deleted: {n}', { n: d.deleted })) }, 'btn danger'), p.picture ? button(tl('Remove their picture'), async () => { if ((await ask('clearPicture', { id })).ok) { tell(tl('✅ Done')); again() } }) : null))
    const w = modal(p.name, 520, face(p, 'big'),
      el('div', { class: 'chat-profile-line' }, role ? el('span', { class: 'pill', textContent: role }) : null, r.rank ? el('span', { class: 'pill', textContent: `🏅 ${r.rank.replace(/_/g, ' ')}` }) : null, el('span', { class: 'muted', textContent: tl('In the chat since {date}', { date: clockSync.formatDate(new Date(r.since)) }) })),
      r.about ? el('div', { class: 'chat-text', textContent: r.about }) : null,
      r.vrchat ? el('div', {}, 'VRChat: ', button(r.vrchat.name || r.vrchat.id, () => api.openExternal(`https://vrchat.com/home/user/${encodeURIComponent(r.vrchat.id)}`), 'chat-name'), el('span', { class: 'muted', textContent: ` ${tl('(linked by themselves)')}` })) : null,
      own ? null : el('div', { class: 'row' }, button(tl('💬 Message'), () => { w.close(); openDm(id) }, 'btn'), kind ? null : button(tl('➕ Add friend'), async () => { await friend(id, 'add'); again() })),
      el('h4', { textContent: tl('Chat friends') }), friends, tools)
  }
  function people (box, list, empty) {
    box.replaceChildren(...(list.length
      ? list.map(p => el('div', { class: 'chat-friend' }, face(p), button(p.name, () => profile(p.id), 'chat-name'), p.vrchat ? el('span', { class: 'muted', textContent: `VRChat: ${p.vrchat}` }) : null, el('div', { class: 'row' }, relation(p.id) ? el('span', { class: 'muted', textContent: '⭐' }) : button(tl('➕ Add friend'), async e => { e.target.disabled = true; await friend(p.id, 'add') }))))
      : [el('div', { class: 'muted', textContent: empty })]))
  }
  async function linkVrchat (on) {
    if (on && !await window.confirmDialog(tl('Link your VRChat account to your chat account? People in the chat can see your VRChat name, and your VRChat friends can find you. Your VRChat login stays on this PC.'))) return false
    const r = await api.chatLinkVrchat(on)
    if (!r.ok) { tell(r.error); return false }
    chat.me.vrchat = r.vrchat
    return true
  }

  // ---- groups ----
  function groupDialog (group) {
    const friends = chat.people.filter(p => p.kind === 'friend' && !group?.members.some(m => m.id === p.id))
    const mine = !group || group.owner === chat.me.id
    const name = el('input', { type: 'text', maxLength: 40, value: group?.name || '', placeholder: tl('Name of the group'), disabled: !mine })
    const boxes = friends.map(p => ({ p, box: el('input', { type: 'checkbox' }) }))
    const run = async (data, done) => { const r = await ask('group', { id: group?.id, ...data }); if (r.ok) { w.close(); done?.(r) } }
    const memberRow = m => el('div', { class: 'chat-friend' }, face(m), button(m.name, () => { w.close(); profile(m.id) }, 'chat-name'),
      m.id === group.owner && el('span', { textContent: '👑', title: tl('Owner') }),
      mine && m.id !== chat.me.id && el('div', { class: 'row' }, button(tl('Remove'), () => run({ action: 'remove', userId: m.id }))))
    const w = modal(group ? group.name : tl('New group'), 460,
      el('label', {}, tl('Name of the group'), name),
      group && el('h4', { textContent: `${tl('Members')} · ${group.members.length}/10` }), ...(group?.members || []).map(memberRow),
      el('h4', { textContent: tl('Add friends') }),
      ...(boxes.length ? [el('div', { class: 'chat-profile-friends' }, ...boxes.map(({ p, box }) => el('label', { class: 'chat-friend' }, box, face(p), p.name)))] : [el('div', { class: 'muted', textContent: tl('Only your chat friends can be added, up to 10 people.') })]),
      el('div', { class: 'row' },
        button(group ? tl('Save') : tl('Create group'), async () => {
          const ids = boxes.filter(b => b.box.checked).map(b => b.p.id)
          if (!group) { run({ action: 'create', name: name.value, ids }, r => openDm(r.id)); return }
          if (mine && name.value.trim() && name.value !== group.name && !(await ask('group', { id: group.id, action: 'rename', name: name.value })).ok) return
          if (ids.length) run({ action: 'add', ids }); else w.close()
        }, 'btn'),
        group ? button(tl('Leave group'), async () => { if (await window.confirmDialog(tl('Leave this group? Somebody in it has to add you again.'))) run({ action: 'leave' }) }, 'btn danger') : null))
  }
  function showRules (channel) {
    modal(`📜 ${channel.name}`, 480, el('div', { class: 'chat-text', textContent: channel.rules }))
  }

  // ---- staff ----
  const SLOW = [0, 3, 5, 10, 15, 30, 60, 120, 300, 600, 3600]
  const seconds = s => s === 0 ? tl('Off') : s < 60 ? `${s} s` : s < 3600 ? `${s / 60} min` : '1 h'
  async function moderation () {
    const DID = { delete: tl('deleted a message by'), purge: tl('deleted the last day of'), mute: tl('muted'), unmute: tl('unmuted'), slow: tl('set slow mode to'), notice: tl('changed the notice to'), role: tl('changed the role of'), unlink: tl('unlinked the VRChat account of'), rules: tl('changed the rules of'), picture: tl('removed the picture of') }
    const room = chat.channels.find(c => c.id === chat.channel) || chat.channels[0]
    const rules = el('textarea', { rows: 5, maxLength: 1500, value: room.rules })
    const slow = el('select', { id: 'chatSlowSelect' }, ...SLOW.map(s => el('option', { value: String(s), textContent: seconds(s), selected: s === room.slow })))
    const notice = el('input', { type: 'text', maxLength: 200, value: room.notice })
    const log = el('div', { class: 'chat-log muted', textContent: tl('Loading…') })
    modal(`${tl('🛡 Moderation')}: ${room.name}`, 640,
      chat.me.vrchat ? null : el('p', { class: 'muted', textContent: tl('Link your VRChat account under Chat Friends, so people get a Community Rank point for meeting you.') }),
      el('label', {}, tl('Slow mode: wait between messages'), slow), el('label', {}, tl('Notice above the chat'), notice), el('label', {}, tl('Rules of this channel'), rules),
      el('div', { class: 'row' }, button(tl('Save'), async () => { if ((await ask('channel', { id: room.id, slow: Number(slow.value), notice: notice.value, rules: rules.value })).ok) tell(tl('✅ Saved')) }, 'btn'), chat.site ? button(tl('Reports and muted people'), () => api.openExternal(`${chat.site}/moderation`)) : null),
      el('h4', { textContent: tl('What staff did') }), log)
    const r = await ask('log')
    if (r.ok) log.replaceChildren(...(r.log.length ? r.log.map(l => el('div', {}, `${clockSync.formatDateTime(new Date(l.at))} · `, el('b', { textContent: l.by }), ` ${DID[l.action] || '·'} `, el('b', { textContent: l.target }), ` ${l.detail}`)) : [tl('Nothing here.')]))
  }

  return { groupDialog, showRules, QUICK, emojiPicker, onlyEmoji, cardView, cardText, view, shareTo, shareDialog, profile, people, linkVrchat, moderation, seconds, roleName, canActOn: p => levelOf(chat.me) > levelOf(p), setClickToLoad (on) { clickToLoad = on; api.saveSetting('chatClickToLoad', on) }, clickToLoad: () => clickToLoad, name: personOf }
}
