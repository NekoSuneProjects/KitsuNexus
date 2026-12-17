/* KitsuNexus renderer - wires the themed UI to the OSC layer and all modules.
   Runs without Node: require() here only reaches this app's own page modules
   (modules/security/pageModules.js). Anything that needs Node goes through
   window.electronAPI (preload.js) or window.electronHost (modules/security/pageHost.js). */
window.addEventListener('error', event => {
  if (!event.error && !event.message) return // Ignore ordinary resource errors.
  window.electronAPI.reportRendererError('error', String(event.error?.stack || event.message || ''))
})
window.addEventListener('unhandledrejection', event => {
  window.electronAPI.reportRendererError('unhandledRejection', String(event.reason?.stack || event.reason || ''))
})
// Pictures that fail to load: try data-remote once, then data-fallback (an image, or "hide").
document.addEventListener('error', event => {
  const img = event.target
  if (!(img instanceof HTMLImageElement)) return
  const { remote, fallback } = img.dataset
  if (remote) { delete img.dataset.remote; if (img.src !== remote) { img.src = remote; return } }
  if (!fallback) return
  delete img.dataset.fallback
  if (fallback === 'hide') img.style.visibility = 'hidden'
  else if (fallback === 'remove') img.style.display = 'none'
  else img.src = fallback
}, true)
const { loadAudioDevices, setupAudioAnalysis, stopAudioAnalysis } = require('./modules/vrchat/audio/audioModule')
const {
  setOscPort, setOscReceiverPort, sendOsc, sendParam, sendBeat, sendChatboxMessage,
  startOscReceiver, stopOscReceiver, addOscListener, setExtraOscTargets, setExtraOscReceiverPorts, setOscReceiveNetwork
} = window.electronHost.osc
// Reads the page's fixed text, so it comes before anything fills the page in.
const pageText = require('./modules/i18n/pageText').createPageText(document.body)
const tl = pageText.say
const { KatOscText } = require('./modules/vrchat/osc/katOscText')
const { AvatarScalingController } = require('./modules/vrchat/osc/avatarScaling')
const { vkName } = require('./modules/vrchat/osc/vkCodes')
const { PushToTalk, consentFor } = require('./modules/vrchat/chatbox/pushToTalk')
const { oscPortsForProfileId } = require('./modules/vrchat/launcher/oscPorts')
const { toHex, fromBase64 } = require('./modules/ui/bytes')
const { LANGUAGES } = require('./modules/ai/languageList')
const { ChatboxComposer } = require('./modules/vrchat/chatbox/chatboxComposer')
const { escapeHtml, safeHttpUrl, safeImageUrl, releaseNotesHtml } = require('./modules/security/rendererContent')
const { LiveTypingSender } = require('./modules/vrchat/chatbox/liveTyping')
const { DEFAULT_PRESETS } = require('./modules/vrchat/status/statusModule')
const { seasonalTheme, christmasCountdown } = require('./modules/ui/seasonalTheme')
const { mergeSidebarOrder, orderWithinGroups } = require('./modules/ui/sidebarOrder')
const { normalizeDashboards, activeBoard, addBoard, removeBoard, updateBoard, moveWidget } = require('./modules/ui/dashboards')
const { createHalloweenSpeech } = require('./modules/ui/halloweenPhrases')
const { normalizeDisplayPrefs, displayPrefClasses } = require('./modules/ui/displayPrefs')
const { avatarUrls, loadProfileImages } = require('./modules/ui/profileImages')
const { friendSections, friendState } = require('./modules/ui/friendSections')
const { RealisticOscLeashController } = require('./modules/integrations/osc/leash/realisticOscLeash')
const { OscDigitalClock } = require('./modules/integrations/osc/clock/oscDigitalClock')
const { OscQrController } = require('./modules/integrations/osc/qr/oscQrModule')
const { ShazamOscController } = require('./modules/integrations/osc/recognition/shazamOscModule')
const { DesktopSttController } = require('./modules/integrations/osc/stt/desktopSttModule')
const { createGroupModerationUi } = require('./modules/vrchat/groups/groupModerationUi')
const { VoxBoardController } = require('./modules/integrations/media/voxBoard')
const { OcrTranslateController } = require('./modules/integrations/osc/ocr/ocrTranslateModule')
const { JarvisAssistant } = require('./modules/vrchat/assistant/jarvisAssistant')
const {
  getBleHeartRatePlatform,
  getBleHeartRatePlatforms,
  getBleHeartRateOptionalServices,
  findBleHeartRatePlatform,
  createBleHeartRateRelay
} = require('./modules/heartrate/devices/ble')

const goodmansBlePlatform = getBleHeartRatePlatform('goodmans')
const BLE_OPTIONAL_SERVICES = getBleHeartRateOptionalServices()

const api = window.electronAPI
const $ = id => document.getElementById(id)
const clockSync = require('./modules/time/clockSync')

// Clock & timezone: keep this window's clockSync fed with Windows' real UTC
// offset (pushed by main/osClock.js) plus the optional manual override, and
// show what the app is using in Settings → Clock & timezone.
;(function setupClockSync () {
  const render = () => {
    const el = $('clockSyncOut'); if (!el) return
    const d = clockSync.describe()
    const src = { override: 'manual override', windows: 'Windows clock', corrected: 'built-in 2026 rule fix', system: 'bundled timezone data' }[d.source] || d.source
    const lines = [`Now ${d.now} · ${d.offset} · source: ${src}`, `Detected zone: ${d.systemTimeZone || 'unknown'}${d.windowsId ? ` (Windows: ${d.windowsId}, ${d.windowsOffset})` : ''}`]
    if (d.correction) lines.push(`Applied fix: ${d.correction}`)
    if (d.mismatch) lines.push(`Bundled tzdata ${d.tzdata || '?'} would have shown ${d.bundledOffset} - corrected.`)
    el.textContent = lines.join('\n')
  }
  api.on('time:osClock', info => { clockSync.setOsClock(info); render() })
  api.timeOsClock().then(info => { if (info) clockSync.setOsClock(info); render() }).catch(() => {})
  api.getSetting('clock.overrideTimeZone', '').then(tz => {
    clockSync.setOverrideTimeZone(tz)
    if ($('clockOverrideTz')) $('clockOverrideTz').value = clockSync._state.overrideTz
    render()
  }).catch(() => {})
  const list = $('clockTzList')
  if (list && typeof Intl.supportedValuesOf === 'function') {
    try { list.innerHTML = Intl.supportedValuesOf('timeZone').map(z => `<option value="${z}"></option>`).join('') } catch (_) {}
  }
  $('clockOverrideTz')?.addEventListener('change', async () => {
    const raw = $('clockOverrideTz').value.trim()
    const tz = clockSync.setOverrideTimeZone(raw)
    await api.saveSetting('clock.overrideTimeZone', tz)
    render()
    if (raw && !tz) {
      $('clockOverrideTz').value = ''
      $('clockSyncOut').textContent = tl('"{name}" isn\'t a known timezone - using automatic.', { name: raw }) + '\n' + $('clockSyncOut').textContent
    }
  })
  $('clockSyncNow')?.addEventListener('click', async () => {
    const info = await api.timeRefresh().catch(() => null)
    if (info) clockSync.setOsClock(info)
    render()
  })
  setInterval(render, 15000)
})()

;(function moveTranslationCards () {
  const target = $('translationCards')
  if (!target) return
  const el = $('translatorProvider')
  const card = el && el.closest('.card')
  if (card) target.appendChild(card)
})()

;(function moveTonToolCards () {
  const target = $('tonToolsCards')
  if (!target) return
  // The ToN connection card (enable + port + stats) used to live on the Stats tab,
  // away from the Terrors page that uses it; it now leads the Terrors tool cards.
  ;['enableTon', 'tonOscEnable', 'essAudio'].forEach(id => {
    const el = $(id)
    const card = el && el.closest('.card')
    if (card) target.appendChild(card)
  })
})()

// Shared debounce helper — used across the renderer for sliders, searches, etc.
function debounce (fn, ms) {
  let t = null
  return function (...args) {
    if (t) clearTimeout(t)
    t = setTimeout(() => { t = null; fn.apply(this, args) }, ms)
  }
}

// Custom sidebar icons: for each nav button, try assets/icons/<data-tab>.png (then
// .svg). If found, swap it in for the emoji; if not, the emoji stays. Lets icons be
// added one at a time with no code changes.
;(function loadNavIcons () {
  document.querySelectorAll('.navbtn[data-tab]').forEach(btn => {
    const ico = btn.querySelector('.ico'); if (!ico) return
    const tab = btn.dataset.tab
    const tryExt = exts => {
      if (!exts.length) return
      const src = `assets/icons/${tab}.${exts[0]}`
      const img = new Image()
      img.onload = () => { ico.style.backgroundImage = `url("${src}")`; ico.classList.add('has-img') }
      img.onerror = () => tryExt(exts.slice(1))
      img.src = src
    }
    tryExt(['png', 'svg'])
  })
})()

// No credentials are shipped except the app's own fixed Discord Rich Presence
// ID below (owned by KitsuNexus, not user data). Users still enter their own
// Twitch/bot IDs and secrets (see Docs / Setup) — never hardcode those.
const DEFAULT_TWITCH_CLIENT_ID = ''
// Server-managed default Rich Presence ID, with the official ID as an offline
// fallback. The input stays read-only and main.js enforces this value.
let DEFAULT_DISCORD_APP_ID = '1536095795667795998'

let isAnalyzing = false
let beatState = false
let oscHistory = []
const maxHistory = 100

const composer = new ChatboxComposer({ sendChatboxMessage, onHoldChange: () => updateHoldStatus() })

/* ---------------- tabs + theme ---------------- */
document.querySelectorAll('.navbtn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.navbtn').forEach(b => b.classList.remove('active'))
    document.querySelectorAll('.tabpanel').forEach(p => p.classList.remove('active'))
    btn.classList.add('active')
    const tab = btn.dataset.tab
    $(tab).classList.add('active')
    $('pageTitle').textContent = btn.querySelector('.lbl').textContent
  })
})

// The sidebar heading (.navlabel) a nav button sits under; '' for buttons above the
// first heading (Home). Drag-reorder and the saved-order restore both stay inside it.
function sidebarGroupOf (btn) {
  for (let el = btn && btn.previousElementSibling; el; el = el.previousElementSibling) {
    // data-i18n is stable across languages; the visible text is translated.
    if (el.classList.contains('navlabel')) return el.dataset.i18n || el.textContent.trim()
  }
  return ''
}

// Sidebar drag-to-reorder — lets users rearrange nav buttons top-to-bottom within
// their group. Non-button elements (labels, brand, clock) stay fixed; only .navbtn
// elements move, and never under a different heading. Order is persisted in
// settings under 'sidebarOrder'.
;(function initSidebarDrag () {
  const sidebar = document.querySelector('.sidebar')
  let dragging = null
  sidebar.querySelectorAll('.navbtn').forEach(b => { b.draggable = true })

  sidebar.addEventListener('dragstart', e => {
    const btn = e.target.closest('.navbtn'); if (!btn) return
    dragging = btn
    // Defer class add so the browser captures the non-faded element as the drag ghost.
    setTimeout(() => btn.classList.add('dragging'), 0)
  })
  sidebar.addEventListener('dragend', () => {
    if (dragging) dragging.classList.remove('dragging')
    dragging = null
    sidebar.querySelectorAll('.drag-over').forEach(b => b.classList.remove('drag-over'))
  })
  sidebar.addEventListener('dragover', e => {
    e.preventDefault()
    const target = e.target.closest('.navbtn')
    sidebar.querySelectorAll('.drag-over').forEach(b => b.classList.remove('drag-over'))
    if (target && dragging && target !== dragging && sidebarGroupOf(target) === sidebarGroupOf(dragging)) target.classList.add('drag-over')
  })
  sidebar.addEventListener('drop', e => {
    e.preventDefault()
    const target = e.target.closest('.navbtn')
    if (!target || !dragging || target === dragging) return
    if (sidebarGroupOf(target) !== sidebarGroupOf(dragging)) return
    const btns = [...sidebar.querySelectorAll('.navbtn')]
    const di = btns.indexOf(dragging); const ti = btns.indexOf(target)
    if (di < ti) target.after(dragging); else target.before(dragging)
    target.classList.remove('drag-over')
    const order = [...sidebar.querySelectorAll('.navbtn[data-tab]')].map(b => b.dataset.tab)
    api.saveSetting('sidebarOrder', order)
  })
})()

// Sidebar hover tooltips — rendered as a body-level fixed div so they escape the
// sidebar's overflow clipping (CSS overflow-y:auto forces overflow-x:auto per spec,
// which clips absolutely-positioned children).
;(function initSidebarTooltip () {
  const tip = document.createElement('div')
  tip.style.cssText = [
    'position:fixed', 'pointer-events:none', 'z-index:9999',
    'background:var(--panel2)', 'color:var(--text)',
    'border:1px solid var(--border)', 'border-radius:9px',
    'padding:5px 11px', 'font-size:.82rem', 'white-space:nowrap',
    'box-shadow:0 8px 22px -10px #000',
    'opacity:0', 'transition:opacity .12s', 'will-change:opacity'
  ].join(';')
  document.body.appendChild(tip)

  const sidebar = document.querySelector('.sidebar')
  sidebar.addEventListener('mouseover', e => {
    const btn = e.target.closest('.navbtn')
    if (!btn) return
    const lbl = btn.querySelector('.lbl')
    const text = lbl ? lbl.textContent.trim() : ''
    if (!text) return
    // Don't show tooltip when the label is already visible in the sidebar
    if (lbl && getComputedStyle(lbl).display !== 'none') return
    const r = btn.getBoundingClientRect()
    tip.textContent = text
    tip.style.left = (r.right + 8) + 'px'
    tip.style.top = (r.top + r.height / 2) + 'px'
    tip.style.transform = 'translateY(-50%)'
    tip.style.opacity = '1'
  })
  sidebar.addEventListener('mouseleave', () => { tip.style.opacity = '0' })
})()

// Event themes always override the saved theme until their calendar window ends.
const halloweenSpeech = createHalloweenSpeech(document.querySelectorAll('.halloween-ghostface-bubble'))
// Opt-in accent colour (Settings → Theme). Off by default so the shipped colours stay;
// holiday themes still win while they run, like they do over the saved theme.
let customAccent = { enabled: false, color: '#22c55e' }
function applyCustomAccent (isEvent) {
  const root = document.documentElement.style
  const ok = customAccent.enabled && /^#[0-9a-f]{6}$/i.test(customAccent.color || '')
  if (ok && !isEvent) { root.setProperty('--accent', customAccent.color); root.setProperty('--accent2', customAccent.color) } else { root.removeProperty('--accent'); root.removeProperty('--accent2') }
}
function applyTheme (uiTheme) {
  const season = seasonalTheme(new Date())
  applyCustomAccent(season.isEvent)
  if (season.theme === 'xmas') {
    const c = christmasCountdown(new Date())
    setText('xmasCountdown', c.value); setText('xmasCountdownLabel', c.label)
  }
  if (season.isEvent) {
    document.documentElement.setAttribute('data-theme', season.theme)
    if ($('seasonBadge')) $('seasonBadge').textContent = season.label
    halloweenSpeech.setActive(season.theme === 'halloween')
    return
  }
  const useAuto = !uiTheme || uiTheme === 'auto'
  document.documentElement.setAttribute('data-theme', useAuto ? season.theme : uiTheme)
  if ($('seasonBadge')) setText('seasonBadge', '')
  halloweenSpeech.setActive(false)
}
applyTheme('auto')
api.getSetting('uiTheme', 'auto').then(saved => {
  applyTheme(saved)
  if ($('themeSelect')) $('themeSelect').value = saved || 'auto'
})
api.getSetting('customAccent', null).then(saved => {
  if (saved && typeof saved === 'object') customAccent = { ...customAccent, ...saved }
  if ($('accentEnable')) $('accentEnable').checked = !!customAccent.enabled
  if ($('accentColor')) $('accentColor').value = customAccent.color
  api.getSetting('uiTheme', 'auto').then(applyTheme)
})
// Falling snow (Christmas theme): on unless switched off; paused while the window
// is hidden so it costs nothing in the tray.
api.getSetting('xmasSnow', true).then(on => {
  document.documentElement.classList.toggle('xmas-snow-off', on === false)
  if ($('xmasSnowEnable')) $('xmasSnowEnable').checked = on !== false
})
if ($('xmasSnowEnable')) $('xmasSnowEnable').addEventListener('change', e => {
  document.documentElement.classList.toggle('xmas-snow-off', !e.target.checked)
  api.saveSetting('xmasSnow', e.target.checked)
})
document.addEventListener('visibilitychange', () => document.documentElement.classList.toggle('xmas-paused', document.hidden))
// The main window disables background throttling, so document.hidden never flips;
// main.js tells us when the window goes to the tray instead, and every animation pauses.
api.on('app:visibility', s => {
  const hidden = !!(s && s.hidden)
  document.documentElement.classList.toggle('app-hidden', hidden)
  // In the tray nobody sees the friend avatars/banners: drop the decoded image and
  // resource cache so it isn't held in memory for hours. It refills on demand.
  if (hidden) window.electronHost.clearMemoryCache()
})

// Performance & readability (Settings → Theme area): low-end PC mode, reduce motion,
// dyslexia-friendly easy-read mode and interface size.
let displayPrefs = normalizeDisplayPrefs(null)
let appFocused = document.hasFocus()
function applyFocusPause () {
  document.documentElement.classList.toggle('app-unfocused', displayPrefs.pauseWhenUnfocused && !appFocused)
}
api.on('app:focus', s => { appFocused = !!(s && s.focused); applyFocusPause() })
function applyDisplayPrefs () {
  const cls = displayPrefClasses(displayPrefs)
  for (const name of Object.keys(cls)) document.documentElement.classList.toggle(name, cls[name])
  window.electronHost.setZoomFactor(displayPrefs.textScale)
  if ($('perfMode')) $('perfMode').value = displayPrefs.perfMode
  if ($('readableMode')) $('readableMode').checked = displayPrefs.readable
  if ($('uiTextScale')) $('uiTextScale').value = String(displayPrefs.textScale)
  if ($('pauseUnfocused')) $('pauseUnfocused').checked = displayPrefs.pauseWhenUnfocused
  applyFocusPause()
}
api.getSetting('displayPrefs', null).then(saved => { displayPrefs = normalizeDisplayPrefs(saved); applyDisplayPrefs() })
for (const id of ['perfMode', 'readableMode', 'uiTextScale', 'pauseUnfocused']) {
  if (!$(id)) continue
  $(id).addEventListener('change', () => {
    displayPrefs = normalizeDisplayPrefs({ perfMode: $('perfMode').value, readable: $('readableMode').checked, textScale: $('uiTextScale').value, pauseWhenUnfocused: $('pauseUnfocused').checked })
    applyDisplayPrefs()
    api.saveSetting('displayPrefs', displayPrefs)
  })
}
for (const id of ['accentEnable', 'accentColor']) {
  if (!$(id)) continue
  $(id).addEventListener(id === 'accentColor' ? 'input' : 'change', () => {
    customAccent = { enabled: $('accentEnable').checked, color: $('accentColor').value }
    api.saveSetting('customAccent', customAccent)
    api.getSetting('uiTheme', 'auto').then(applyTheme)
  })
}
if ($('themeSelect')) {
  $('themeSelect').addEventListener('change', async e => {
    await api.saveSetting('uiTheme', e.target.value)
    applyTheme(e.target.value)
  })
}
// Re-check at midnight-ish so an event window ending while the app stays open
// (or starting while it's open) recolors without needing a restart.
setInterval(() => { api.getSetting('uiTheme', 'auto').then(applyTheme) }, 30 * 60 * 1000)

/* ---------------- optional server-managed Community Booster cosmetics ---------------- */
const boosterChoicesDefault = {
  ribbon: true, sparkle: true, accent: true, border: true, ambient: true,
  gradient: true, navigation: true, frame: true, starlight: true, decoration: 'auto'
}
const boosterToggles = {
  ribbon: 'boosterRibbon', sparkle: 'boosterSparkle', accent: 'boosterAccent',
  border: 'boosterBorder', ambient: 'boosterAmbient', gradient: 'boosterGradient',
  navigation: 'boosterNavigation', frame: 'boosterFrame', starlight: 'boosterStarlight'
}
let boosterChoices = { ...boosterChoicesDefault }
let boosterHasSavedChoices = false
let boosterSnapshot = { state: 'unlinked', boostCount: 0, tier: 'none', linked: false, unlocked: [] }
let boosterTimer = null

function applyBoosterVisuals () {
  const root = document.documentElement
  const unlocked = new Set(boosterSnapshot.unlocked || [])
  for (const name of Object.keys(boosterToggles)) {
    root.dataset['booster' + name[0].toUpperCase() + name.slice(1)] =
      unlocked.has(name) && boosterChoices[name] ? 'on' : 'off'
  }
  const choice = boosterChoices.decoration
  const decoration = choice === 'auto'
    ? (unlocked.has('constellation') ? 'constellation' : unlocked.has('nova') ? 'nova' : 'none')
    : unlocked.has(choice) ? choice : 'none'
  root.dataset.boosterDecoration = decoration
  $('boosterPreview').dataset.decoration = decoration
  const badge = $('boosterBadge')
  badge.hidden = !unlocked.has('badge')
  const tier = (boosterSnapshot.catalogue?.tiers || []).find(t => t.id === boosterSnapshot.tier)
  badge.textContent = `${tier?.label || boosterSnapshot.tier} supporter`
  $('boosterPreviewLevel').textContent = unlocked.has('badge') ? `· ${badge.textContent}` : tl('· Base theme')
}

function drawBoosterStatus (snapshot) {
  boosterSnapshot = snapshot || boosterSnapshot
  const count = snapshot.boostCount || 0
  const descriptions = {
    unlinked: 'Pair your KitsuNexus server in Cloud Sync first. Standard features remain available.',
    verified: !snapshot.linkedDiscord ? 'Server paired. Link your Discord account in the server dashboard to verify boosts.'
      : count ? `Boosting verified in ${count} Discord ${count === 1 ? 'server' : 'servers'} · ${snapshot.tier} rewards (level ${snapshot.rewardLevel}).`
        : 'Discord linked. No active boost detected in the configured booster servers.',
    expired: 'Checking KitsuNexus server rewards…',
    revoked: 'Server pairing was revoked. Pair again to verify supporter perks.',
    offline: 'Booster verification is offline. Only unexpired verified rewards remain active.',
    unavailable: 'This KitsuNexus server does not expose the Community Booster API yet. Update the server.'
  }
  $('boosterStatus').textContent = descriptions[snapshot.state] || tl('Booster status unavailable. Verify Discord is configured and its bot is online.')
  $('boosterConnect').textContent = snapshot.linked ? tl('Manage Discord link') : tl('Pair KitsuNexus server')
  if (snapshot.catalogue?.tiers) {
    if (!boosterHasSavedChoices && snapshot.catalogue.defaults) {
      boosterChoices = { ...boosterChoicesDefault, ...snapshot.catalogue.defaults }
      showBoosterChoices()
    }
    $('boosterPerks').textContent = snapshot.catalogue.tiers.map(t =>
      `${t.label} (${t.minBoosts}+): ${t.unlocks.join(', ')}`).join(' · ') +
      '. Only verified live boosts and configured booster tier roles unlock cosmetics.'
  }
  applyBoosterVisuals()
  if (boosterTimer) clearTimeout(boosterTimer)
  boosterTimer = setTimeout(() => updateBoosterStatus('force'), 60 * 1000)
}

async function updateBoosterStatus (action = 'status') {
  try { drawBoosterStatus(await api.boosterStatus(action === 'force')) } catch (_) {
    setText('boosterStatus', tl('Could not retrieve KitsuNexus booster status.'))
  }
}

function showBoosterChoices () {
  for (const [name, id] of Object.entries(boosterToggles)) $(id).checked = boosterChoices[name]
  $('boosterDecoration').value = boosterChoices.decoration
  applyBoosterVisuals()
}

function saveBoosterChoices () {
  boosterHasSavedChoices = true
  for (const [name, id] of Object.entries(boosterToggles)) boosterChoices[name] = $(id).checked
  boosterChoices.decoration = $('boosterDecoration').value
  api.saveSetting('communityBoosterCosmetics', boosterChoices)
  applyBoosterVisuals()
}

api.getSetting('communityBoosterCosmetics', null).then(saved => {
  if (saved && typeof saved === 'object') {
    boosterHasSavedChoices = true
    for (const name of Object.keys(boosterToggles)) {
      if (typeof saved[name] === 'boolean') boosterChoices[name] = saved[name]
    }
    if (['auto', 'none', 'nova', 'constellation'].includes(saved.decoration)) boosterChoices.decoration = saved.decoration
  } else if (boosterSnapshot.catalogue?.defaults) {
    boosterChoices = { ...boosterChoicesDefault, ...boosterSnapshot.catalogue.defaults }
  }
  showBoosterChoices()
}).catch(() => {})

for (const id of [...Object.values(boosterToggles), 'boosterDecoration']) {
  $(id).addEventListener('change', saveBoosterChoices)
}
$('boosterDefaults').addEventListener('click', () => {
  boosterChoices = { ...boosterChoicesDefault, ...(boosterSnapshot.catalogue?.defaults || {}) }
  showBoosterChoices()
  saveBoosterChoices()
})
$('boosterConnect').addEventListener('click', async () => {
  if (boosterSnapshot.linked) {
    try { await api.boosterOpenAccount() } catch (_) { setText('boosterStatus', tl('Could not open server account settings.')) }
  } else $('cloudSyncPanel').scrollIntoView({ behavior: 'smooth', block: 'center' })
})
$('boosterRefresh').addEventListener('click', () => updateBoosterStatus('force'))
updateBoosterStatus()

/* ---------------- i18n ---------------- */
// Two layers: elements tagged with data-i18n / data-i18n-ph (and the sidebar) use keys, in all
// languages. All other fixed text is looked up by its English wording (modules/i18n/pageText.js),
// in the bigger languages. Whatever has no translation stays English.
let i18nStrings = {}
function t (key, vars) {
  let s = i18nStrings[key] != null ? i18nStrings[key] : key
  if (vars) Object.entries(vars).forEach(([k, v]) => { s = s.replace(`{{${k}}}`, v) })
  return s
}
async function applyLanguage (lang) {
  pageText.use(await api.i18nPhrases(lang))
  i18nStrings = await api.i18nStrings(lang)
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n')
    if (i18nStrings[key] != null) el.textContent = i18nStrings[key]
  })
  document.querySelectorAll('[data-i18n-ph]').forEach(el => {
    const key = el.getAttribute('data-i18n-ph')
    if (i18nStrings[key] != null) el.placeholder = i18nStrings[key]
  })
  showPttConsent()
  updateNewsAge()
  if (rbFriendsLoaded) renderRightbar()
  document.querySelectorAll('.navbtn[data-tab]').forEach(btn => {
    const key = 'nav.' + btn.dataset.tab
    const lbl = btn.querySelector('.lbl')
    if (lbl && i18nStrings[key] != null) lbl.textContent = i18nStrings[key]
  })
  const openLabel = document.querySelector('.navbtn.active[data-tab] .lbl')
  if (openLabel) $('pageTitle').textContent = openLabel.textContent
}
async function populateLanguageSelects () {
  const languages = await api.i18nLanguages()
  ;[$('languageSelect'), $('languagePickerSelect')].forEach(sel => {
    if (!sel) return
    sel.innerHTML = ''
    languages.forEach(({ code, name }) => sel.appendChild(new Option(name, code)))
  })
}
async function initLanguage () {
  await populateLanguageSelects()
  const saved = await api.getSetting('uiLanguage', null)
  if (!saved) {
    $('languagePickerSelect').value = 'en'
    $('languagePickerModal').style.display = 'flex'
    return
  }
  $('languageSelect').value = saved
  await applyLanguage(saved)
}
async function finishLanguagePicker () {
  const lang = $('languagePickerSelect').value
  await api.saveSetting('uiLanguage', lang)
  $('languageSelect').value = lang
  await applyLanguage(lang)
  $('languagePickerModal').style.display = 'none'
}
$('languagePickerContinue').addEventListener('click', finishLanguagePicker)
$('languagePickerModal').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault()
    finishLanguagePicker()
  }
})
$('languageSelect').addEventListener('change', async e => {
  await api.saveSetting('uiLanguage', e.target.value)
  await applyLanguage(e.target.value)
})
initLanguage()

/* ---------------- helpers ---------------- */
function setText (id, v) { const el = $(id); if (el) pageText.setText(el, v) }
function setName (id, name, fallback) { const el = $(id); if (el) pageText.setName(el, name, fallback) }
function setPill (id, on, onText, offText) {
  const el = $(id); if (!el) return
  pageText.setText(el, on ? (onText || 'on') : (offText || 'off'))
  el.className = 'pill ' + (on ? 'on' : 'off')
}
// Buffered, capped log. VRChat can flood incoming OSC, so we keep only the last
// 200 lines in memory and flush to the textarea at most twice a second, and only
// while the Log tab is visible.
let logBuffer = []
let logDirty = false
function logLine (line) {
  logBuffer.push(`${clockSync.formatTime(new Date(), { hour: 'numeric', minute: '2-digit', second: '2-digit' })} ${line}`)
  if (logBuffer.length > 200) logBuffer.splice(0, logBuffer.length - 200)
  logDirty = true
}
setInterval(() => {
  if (!logDirty) return
  const t = $('oscLogText')
  if (!t || t.offsetParent === null) { logDirty = false; return }
  t.value = logBuffer.join('\n') + '\n'
  t.scrollTop = t.scrollHeight
  logDirty = false
}, 500)

/* ---------------- OSC log graph ---------------- */
function updateOscGraph () {
  const c = $('oscGraph'); if (!c) return
  if (c.offsetParent === null) return // not visible -> don't draw
  const ctx = c.getContext('2d')
  ctx.clearRect(0, 0, c.width, c.height)
  const colors = ['#ef4444', '#22c55e', '#3b82f6', '#a855f7']
  const step = c.width / maxHistory
  oscHistory.forEach((levels, i) => levels.forEach((lv, j) => {
    ctx.fillStyle = colors[j]
    ctx.fillRect(i * step, c.height - lv * c.height, step - 1, lv * c.height)
  }))
}

/* ---------------- audio ---------------- */
let graphFrame = 0
function handleAudioLevels (levels) {
  oscHistory.push([...levels]); if (oscHistory.length > maxHistory) oscHistory.shift()
  // OSC goes out every frame (smooth in VRChat); the graph only redraws ~6fps.
  if ((graphFrame = (graphFrame + 1) % 3) === 0) updateOscGraph()
  const peak = Math.max(...levels)
  const newBeat = peak > 0.65
  if (newBeat !== beatState) { beatState = newBeat; sendBeat(beatState ? 1 : 0) }
  sendOsc(levels)
  // Emerald Sound System: drive rf_ESS/Float from the audio volume when enabled.
  if (essAudioReactive) {
    const vol = levels.reduce((a, b) => a + b, 0) / levels.length
    sendParam('/avatar/parameters/rf_ESS/Float', Math.max(0, Math.min(1, vol)), 'float')
  }
}
let essAudioReactive = false
async function initAudio () {
  const sel = $('audioDeviceSelect')
  const deviceId = sel.value
  if (!deviceId) { notifyIssue('Pick an audio input device.'); return }
  await api.saveSetting('selectedAudioDevice', deviceId)
  const started = await setupAudioAnalysis(deviceId, {
    onLevels: handleAudioLevels,
    onError: err => notifyIssue('Audio failed: ' + err.message)
  })
  if (!started) return
  isAnalyzing = true
  setText('toggleAudio', tl('Stop Audio'))
}
$('toggleAudio').addEventListener('click', () => {
  if (isAnalyzing) { stopAudioAnalysis(); isAnalyzing = false; setText('toggleAudio', tl('Start Audio')); return }
  initAudio()
})
;['gain', 'lowBoost', 'bassBoost', 'midBoost', 'trebleBoost'].forEach(name => {
  const slider = $(name + 'Slider')
  if (!slider) return
  const persist = debounce(async v => { await api.saveSetting(name, v) }, 300)
  slider.addEventListener('input', e => {
    setText(name + 'Value', e.target.value)
    persist(parseFloat(e.target.value))
  })
})
$('audioDeviceSelect').addEventListener('change', e => api.saveSetting('selectedAudioDevice', e.target.value))

/* ---------------- now playing + KAT ---------------- */
let katText = null
let removeKatListener = null
let lastKatText = ''
let katEnabled = false
let chatboxNpEnabled = false
let lastSongKey = ''
const MEDIA_BAR_STYLES = {
  bars: ['█', '░'],
  stars: ['★', '☆'],
  diamonds: ['◆', '◇'],
  dots: ['●', '○'],
  squares: ['■', '□'],
  thin: ['▰', '▱']
}

function buildSong (m) {
  if (!m || !m.found || !m.title) return ''
  if (m.status && m.status !== 'Playing' &&
      !(m.status === 'Unknown' && ['spotify-window-title', 'spotify-accessibility'].includes(m.detectionMethod))) return ''
  return [m.artist, m.title].filter(Boolean).join(' - ')
}
// The chatbox tokens and Now playing line. A paused song reads "Not playing", so it has no bar or time either.
function songTimeline (m, progress = mediaProgressInfo(m)) {
  const on = !!buildSong(m)
  return {
    songTime: on ? progress.time : '',
    songProgress: on ? progress.progress : '',
    songDuration: on ? progress.duration : '',
    songBar: on ? progress.bar : ''
  }
}
function formatMediaTime (ms) {
  const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}
function mediaProgressBar (pct, styleKey) {
  const pair = MEDIA_BAR_STYLES[styleKey] || MEDIA_BAR_STYLES.bars
  const filled = Math.round(Math.max(0, Math.min(1, pct)) * 10)
  return `[${pair[0].repeat(filled)}${pair[1].repeat(10 - filled)}]`
}
function mediaProgressInfo (m) {
  const durationMs = Math.max(0, Number(m?.durationMs) || 0)
  let progressMs = Math.max(0, Number(m?.progressMs) || 0)
  if (m?.status === 'Playing' && Number(m?.fetchedAt)) progressMs += Math.max(0, Date.now() - Number(m.fetchedAt))
  if (durationMs) progressMs = Math.min(progressMs, durationMs)
  const pct = durationMs ? Math.max(0, Math.min(1, progressMs / durationMs)) : 0
  return {
    progressMs,
    durationMs,
    pct,
    progress: durationMs ? formatMediaTime(progressMs) : '',
    duration: durationMs ? formatMediaTime(durationMs) : '',
    time: durationMs ? `${formatMediaTime(progressMs)}-${formatMediaTime(durationMs)}` : '',
    bar: durationMs ? mediaProgressBar(pct, $('nowPlayingBarStyle')?.value) : ''
  }
}
let npSourcesKey = '' // avoid rebuilding the dropdown every poll
function syncNpSourceDropdown (sessions, preferred) {
  const sel = $('nowPlayingSourceSelect'); if (!sel) return
  const list = (sessions || []).filter(s => s && s.appId)
  const key = list.map(s => s.appId + ':' + s.status).join('|') + '#' + (preferred || '')
  if (key === npSourcesKey) return
  npSourcesKey = key
  const cur = sel.value
  sel.innerHTML = '<option value="">Auto (recommended)</option>' +
    list.map(s => `<option value="${esc(s.appId)}">${esc(s.source || s.appId)}${s.status ? ' · ' + esc(s.status) : ''}</option>`).join('')
  // Keep the user's selection if still present, else reflect the saved preference.
  const want = cur || (preferred ? (list.find(s => s.appId.toLowerCase().includes(preferred)) || {}).appId || '' : '')
  sel.value = [...sel.options].some(o => o.value === want) ? want : ''
}
function renderNowPlaying (m) {
  syncNpSourceDropdown(m && m.sessions, m && m.preferredSource)
  const diag = $('nowPlayingDiag')
  if (!m || !m.found) {
    setText('nowPlayingTitle', tl('No media detected')); setText('nowPlayingMeta', tl('No active session'))
    setText('nowPlayingTime', '--:-- / --:--')
    if ($('nowPlayingProgress')) $('nowPlayingProgress').style.width = '0%'
    if (diag) {
      const n = (m && m.sessions && m.sessions.length) || 0
      diag.textContent = m && m.error
        ? '⚠ ' + m.error
        : (n ? `${n} source(s) seen but nothing playing - press play, or pick a source above.` : 'No media apps registered with Windows. Open Spotify and press play.')
    }
    return
  }
  if (diag) diag.textContent = m.detectionMethod === 'spotify-window-title'
    ? (m.durationMs > 0
        ? 'Spotify is updating its player controls. Duration is available; elapsed time is estimated until the slider catches up.'
        : 'Spotify is updating its player controls. Waiting for this track\'s duration; the previous song\'s timeline was discarded.')
    : (m.detectionMethod === 'spotify-accessibility' && m.status === 'Unknown'
        ? 'Spotify timeline detected from its player controls; playback state could not be verified.'
        : '')
  setName('nowPlayingTitle', m.title, tl('Unknown'))
  setText('nowPlayingMeta', [m.artist, m.album, m.status === 'Unknown' ? tl('Playback unverified') : m.status].filter(Boolean).join(' · ') || tl('Active'))
  setName('nowPlayingSource', m.source, 'Windows')
  const progress = mediaProgressInfo(m)
  setText('nowPlayingTime', progress.time ? `${progress.progress} / ${progress.duration}` : tl('No timeline available'))
  if ($('nowPlayingProgress')) $('nowPlayingProgress').style.width = `${Math.round(progress.pct * 100)}%`
}
async function initNowPlayingSources () {
  try { const r = await api.nowPlayingSources(); syncNpSourceDropdown(r.sources, r.preferred) } catch (_) {}
}
$('nowPlayingSourceSelect').addEventListener('change', async e => {
  lastNowPlayingMedia = null // Stop fast Spotify polling during a source switch.
  await api.nowPlayingSetSource(e.target.value)
  refreshNowPlaying()
})
$('nowPlayingRefreshSources').addEventListener('click', async () => { npSourcesKey = ''; await initNowPlayingSources(); refreshNowPlaying() })
$('nowPlayingBarStyle').addEventListener('change', async e => {
  await api.saveSetting('nowPlayingBarStyle', e.target.value)
  refreshNowPlaying()
})
function getKatSyncParamsSetting () {
  const mode = $('katSyncParamsMode').value
  if (mode === 'custom') {
    const v = parseInt($('katSyncParamsCustom').value, 10)
    return Number.isFinite(v) ? Math.max(1, Math.min(16, v)) : 4
  }
  return parseInt(mode, 10) || 0
}
function startKat () {
  if (katText) return
  katText = new KatOscText({ send: window.electronHost.osc.sendTo, detectSyncParams: window.electronHost.osc.katSyncParams, oscPort: getSendPort(), extraOscTargets: parseOscTargetsText($('extraOscTargets')?.value || ''), syncParams: getKatSyncParamsSetting() })
  katText.onStatus = msg => setText('katNowPlayingStatus', msg)
  removeKatListener = addOscListener((a, args) => katText.handleOscInput(a, args), getRecvPort())
  katText.start(); katText.setText(lastKatText)
}
function stopKat () {
  if (removeKatListener) { removeKatListener(); removeKatListener = null }
  if (katText) { katText.close(); katText = null }
  setText('katNowPlayingStatus', tl('KAT output is off'))
}
$('enableKatNowPlaying').addEventListener('change', async e => {
  katEnabled = e.target.checked
  await api.saveSetting('katNowPlayingEnabled', katEnabled)
  katEnabled ? startKat() : stopKat()
})
$('katSyncParamsMode').addEventListener('change', async e => {
  $('katSyncParamsCustom').style.display = e.target.value === 'custom' ? '' : 'none'
  const value = getKatSyncParamsSetting()
  await api.saveSetting('katSyncParams', value)
  if (katText) katText.setSyncParams(value)
})
$('katSyncParamsCustom').addEventListener('change', async e => {
  if ($('katSyncParamsMode').value !== 'custom') return
  const value = getKatSyncParamsSetting()
  await api.saveSetting('katSyncParams', value)
  if (katText) katText.setSyncParams(value)
})
/* ---------------- avatar scaling ---------------- */
let avatarScaling = null
let removeAvatarScalingListener = null
const avatarScalingHotkeys = { keyUp: null, keyDown: null }
const AVATAR_SCALE_MIN = 0.01
const AVATAR_SCALE_MAX = 10000
const AVATAR_SCALE_LOG_MIN = Math.log10(AVATAR_SCALE_MIN)
const AVATAR_SCALE_LOG_MAX = Math.log10(AVATAR_SCALE_MAX)

function clampAvatarScale (value) {
  if (!Number.isFinite(value)) return 1
  return Math.max(AVATAR_SCALE_MIN, Math.min(AVATAR_SCALE_MAX, value))
}

function avatarScaleToSlider (scale) {
  const safeScale = clampAvatarScale(scale)
  return (Math.log10(safeScale) - AVATAR_SCALE_LOG_MIN) / (AVATAR_SCALE_LOG_MAX - AVATAR_SCALE_LOG_MIN)
}

function avatarSliderToScale (sliderValue) {
  const t = Math.max(0, Math.min(1, Number(sliderValue)))
  return 10 ** (AVATAR_SCALE_LOG_MIN + t * (AVATAR_SCALE_LOG_MAX - AVATAR_SCALE_LOG_MIN))
}

function formatAvatarScale (scale) {
  return clampAvatarScale(scale).toFixed(2)
}

function ensureAvatarScaling () {
  if (avatarScaling) return avatarScaling
  avatarScaling = new AvatarScalingController({
    send: window.electronHost.osc.sendTo,
    oscPort: getSendPort(),
    extraOscTargets: parseOscTargetsText($('extraOscTargets')?.value || ''),
    scale: clampAvatarScale(parseFloat($('avatarScalingValue').value)),
    useSafety: $('avatarScalingSafety').checked,
    saveScaleBetweenWorlds: $('avatarScalingSaveWorlds').checked,
    smoothing: parseInt($('avatarScalingSmoothing').value, 10) || 50
  })
  avatarScaling.onStatus = renderAvatarScalingState
  removeAvatarScalingListener = addOscListener((a, args) => avatarScaling.handleOscInput(a, args), getRecvPort())
  return avatarScaling
}

let avatarScalingSaveTimer = null
function renderAvatarScalingState (s) {
  $('avatarScalingSlider').value = avatarScaleToSlider(s.scale)
  $('avatarScalingValue').value = formatAvatarScale(s.scale)
  setText('avatarScalingOut', s.connected ? tl('Avatar scaling on - {scale}m', { scale: formatAvatarScale(s.scale) }) : tl('Avatar scaling is off'))
  // Debounced: this fires on every slider-drag tick and every 50ms while a
  // hold-to-scale hotkey is held, so save at most twice a second rather
  // than writing the settings file on every single tick.
  clearTimeout(avatarScalingSaveTimer)
  avatarScalingSaveTimer = setTimeout(() => api.saveSetting('avatarScalingScale', s.scale), 500)
}

async function startAvatarScaling () {
  ensureAvatarScaling().start()
  await api.avatarScalingSetHotkeys(avatarScalingHotkeys)
}

async function stopAvatarScaling () {
  if (avatarScaling) avatarScaling.stop()
  await api.avatarScalingClearHotkeys()
}

api.on('avatarScaling:scaleTick', ({ dir }) => { if (avatarScaling) avatarScaling.applyScaleDelta(dir) })

$('avatarScalingEnable').addEventListener('change', async e => {
  await api.saveSetting('avatarScalingEnabled', e.target.checked)
  if (e.target.checked) startAvatarScaling(); else stopAvatarScaling()
})
$('avatarScalingSlider').addEventListener('input', e => {
  const v = avatarSliderToScale(e.target.value)
  $('avatarScalingValue').value = formatAvatarScale(v)
  ensureAvatarScaling().setScale(v)
})
$('avatarScalingValue').addEventListener('change', e => {
  const v = clampAvatarScale(parseFloat(e.target.value))
  if (!Number.isFinite(v)) return
  e.target.value = formatAvatarScale(v)
  ensureAvatarScaling().setScale(v)
})
$('avatarScalingSafety').addEventListener('change', async e => {
  ensureAvatarScaling().setUseSafety(e.target.checked)
  await api.saveSetting('avatarScalingSafety', e.target.checked)
})
$('avatarScalingSaveWorlds').addEventListener('change', async e => {
  ensureAvatarScaling().setSaveScaleBetweenWorlds(e.target.checked)
  await api.saveSetting('avatarScalingSaveWorlds', e.target.checked)
})
const persistAvatarScalingSmoothing = debounce(async v => { await api.saveSetting('avatarScalingSmoothing', v) }, 300)
$('avatarScalingSmoothing').addEventListener('input', e => {
  const v = parseInt(e.target.value, 10)
  setText('avatarScalingSmoothingVal', v)
  ensureAvatarScaling().setSmoothing(v)
  persistAvatarScalingSmoothing(v)
})

async function recordAvatarScalingKey (slot) {
  const btn = slot === 'up' ? $('avatarScalingRecordUp') : $('avatarScalingRecordDown')
  const label = slot === 'up' ? $('avatarScalingKeyUp') : $('avatarScalingKeyDown')
  btn.disabled = true
  setText('avatarScalingOut', slot === 'up' ? tl('Press a key for scale up...') : tl('Press a key for scale down...'))
  const result = await api.avatarScalingRecordKey()
  btn.disabled = false
  if (!result) { setText('avatarScalingOut', tl('No key captured (timed out) - you can still use the slider')); return }
  if (result.error) { setText('avatarScalingOut', result.error); return }
  avatarScalingHotkeys[slot === 'up' ? 'keyUp' : 'keyDown'] = result.vk
  label.textContent = result.name
  await api.saveSetting('avatarScalingHotkeys', avatarScalingHotkeys)
  if ($('avatarScalingEnable').checked) await api.avatarScalingSetHotkeys(avatarScalingHotkeys)
  setText('avatarScalingOut', slot === 'up' ? tl('Scale up key set to {key}', { key: result.name }) : tl('Scale down key set to {key}', { key: result.name }))
}
$('avatarScalingRecordUp').addEventListener('click', () => recordAvatarScalingKey('up'))
$('avatarScalingRecordDown').addEventListener('click', () => recordAvatarScalingKey('down'))

$('enableChatboxNowPlaying').addEventListener('change', async e => {
  chatboxNpEnabled = e.target.checked
  await api.saveSetting('chatboxNowPlayingEnabled', chatboxNpEnabled)
  setText('chatboxNowPlayingStatus', chatboxNpEnabled ? tl('Chatbox output is on') : tl('Chatbox output is off'))
})

let discordConnected = false
function nowPlayingNeeded () {
  // Only spawn the PowerShell media query when something actually consumes it.
  return katEnabled || chatboxNpEnabled ||
    composer.modes.nowPlaying !== 'off' ||
    (composer.modes.status !== 'off' && /\{(song|artist|title|songsource|songtime|songprogress|songduration|songbar)\}/.test($('presetsText').value)) ||
    (discordConnected && $('discordShowNp') && $('discordShowNp').checked) ||
    ($('nowplaying') && $('nowplaying').offsetParent !== null) ||
    ($('spotiOscEnable') && $('spotiOscEnable').checked)
}
// The last media object a real poll returned — mediaProgressInfo() already extrapolates
// progressMs forward from its `fetchedAt` timestamp, so re-rendering from this cached object on
// a fast local tick (see tickNowPlayingProgress below) gives a smooth, real-time-feeling bar/
// clock between the slow PowerShell polls, with zero extra process spawns or IPC calls.
let lastNowPlayingMedia = null
async function refreshNowPlaying () {
  if (!nowPlayingNeeded()) return
  try {
    let m = await api.getNowPlaying()
    // The slow Windows query can finish after a newer Spotify slider read.
    // Never put an earlier position (or earlier track) back on screen.
    const live = lastNowPlayingMedia
    if (live?.source === 'Spotify' && m?.source === 'Spotify' &&
        Number(live.fetchedAt) > Number(m.fetchedAt)) {
      if (live.title !== m.title || live.artist !== m.artist) return
      m = { ...m, ...live, durationMs: live.durationMs || m.durationMs,
        album: m.album || live.album, image: m.image || live.image }
    }
    lastNowPlayingMedia = m
    renderNowPlaying(m)
    publishSpotiState(m)
    const song = buildSong(m)
    composer.update({
      song: song || 'Not playing',
      artist: (m && m.found && m.artist) ? m.artist : '',
      title: (m && m.found && m.title) ? m.title : '',
      songSource: (m && m.found && m.source) ? m.source : '',
      ...songTimeline(m)
    })
    lastKatText = song
    if (katText) katText.setText(song)
    if (chatboxNpEnabled && song) {
      const key = song
      if (key !== lastSongKey) { lastSongKey = key; sendChatboxMessage(`Now Playing: ${song}`, false); setText('chatboxNowPlayingStatus', tl('Posted current song')) }
    }
    // Feed the Discord presence (it shows 🎵 song when no world line is up).
    if (discordConnected) api.discordLive({ nowPlaying: (m && m.found && song) ? song : '' })
  } catch (err) { lastNowPlayingMedia = null; renderNowPlaying({ found: false }) }
}
// Now Playing spawns a PowerShell query (slow — measured several seconds even on a normal PC,
// see modules/media/nowPlaying.js), so poll gently (every 10s). It still runs while minimised so
// the chatbox stays current in VR.
setInterval(refreshNowPlaying, 10000)

// Spotify may freeze its accessibility slider while in the background. The
// backend compensates for repeated positions; these lightweight polls confirm
// pauses, seeks and track changes without waiting for the slow Windows query.
let spotifyLivePollRunning = false
async function refreshSpotifyLive () {
  if (spotifyLivePollRunning || !nowPlayingNeeded() ||
      !['spotify-accessibility', 'spotify-window-title'].includes(lastNowPlayingMedia?.detectionMethod)) return
  spotifyLivePollRunning = true
  try {
    const live = await api.nowPlayingSpotifyLive()
    const previous = lastNowPlayingMedia
    if (!live || !['spotify-accessibility', 'spotify-window-title'].includes(live.detectionMethod) ||
        !['spotify-accessibility', 'spotify-window-title'].includes(previous?.detectionMethod) ||
        Number(live.fetchedAt) <= Number(previous.fetchedAt)) return

    const changedTrack = live.title !== previous.title || live.artist !== previous.artist
    const updated = { ...previous, ...live,
      durationMs: !changedTrack ? (live.durationMs || previous.durationMs) : live.durationMs,
      album: changedTrack ? '' : previous.album,
      image: changedTrack ? '' : previous.image }
    lastNowPlayingMedia = updated
    renderNowPlaying(updated)
    publishSpotiState(updated)
    composer.update({
      song: buildSong(updated) || 'Not playing',
      artist: updated.artist,
      title: updated.title,
      ...songTimeline(updated)
    })
    if (changedTrack) {
      const song = buildSong(updated)
      lastKatText = song
      if (katText) katText.setText(song)
      if (discordConnected) api.discordLive({ nowPlaying: song })
      if (chatboxNpEnabled && song && song !== lastSongKey) {
        lastSongKey = song
        sendChatboxMessage(`Now Playing: ${song}`, false)
      }
      refreshNowPlaying() // Resolve the new song's album and artwork.
    }
  } catch (_) {
    // Keep the local clock running until the next accessibility poll succeeds.
  } finally { spotifyLivePollRunning = false }
}
setInterval(refreshSpotifyLive, 2500)

// Ticks the progress bar/timestamp (and chatbox {songtime}/{songprogress}/{songbar} placeholders)
// every second using ONLY the last poll's cached data — no PowerShell, no IPC call, just local
// time-math and a DOM/text update, so this can't add PC/app load no matter how often it runs.
function tickNowPlayingProgress () {
  const m = lastNowPlayingMedia
  if (!nowPlayingNeeded() || !m || !m.found) return
  const progress = mediaProgressInfo(m)
  setText('nowPlayingTime', progress.time ? `${progress.progress} / ${progress.duration}` : tl('No timeline available'))
  if ($('nowPlayingProgress')) $('nowPlayingProgress').style.width = `${Math.round(progress.pct * 100)}%`
  composer.update(songTimeline(m, progress))
}
setInterval(tickNowPlayingProgress, 1000)

/* ---------------- OSC settings ---------------- */
function getSendPort () { const p = parseInt($('portInput').value, 10); return Number.isFinite(p) ? p : 9000 }
function getRecvPort () { const p = parseInt($('receiverPortInput').value, 10); return Number.isFinite(p) ? p : 9001 }
function parseOscTargetsText (text) {
  return String(text || '')
    .split(/\r?\n|,/)
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const match = line.match(/^(?:(.+):)?(\d+)$/)
      if (!match) return null
      const port = parseInt(match[2], 10)
      if (!Number.isFinite(port) || port < 1 || port > 65535) return null
      return { host: (match[1] || '127.0.0.1').trim() || '127.0.0.1', port }
    })
    .filter(Boolean)
}

function oscTargetsToText (targets) {
  return (Array.isArray(targets) ? targets : [])
    .map(t => `${t.host || '127.0.0.1'}:${t.port}`)
    .join('\n')
}

function parseOscPortsText (text) {
  return String(text || '')
    .split(/\r?\n|,/)
    .map(line => parseInt(line.trim(), 10))
    .filter(port => Number.isFinite(port) && port > 0 && port <= 65535)
    .filter((port, index, list) => list.indexOf(port) === index)
}

function oscPortsToText (ports) {
  return (Array.isArray(ports) ? ports : []).join('\n')
}

async function applyExtraOscTargets (targets) {
  setExtraOscTargets(targets)
  if (katText && typeof katText.setExtraOscTargets === 'function') katText.setExtraOscTargets(targets)
  if (avatarScaling && typeof avatarScaling.setExtraOscTargets === 'function') avatarScaling.setExtraOscTargets(targets)
  if (api.updateOscTargets) api.updateOscTargets(targets)
}

$('portInput').addEventListener('change', async e => {
  const p = parseInt(e.target.value, 10)
  if (!isNaN(p)) { setOscPort(p); if (katText) katText.setOscPort(p); await api.saveSetting('oscPort', p); api.updateOscPort(p) }
})
$('extraOscTargets').addEventListener('change', async e => {
  const targets = parseOscTargetsText(e.target.value)
  e.target.value = oscTargetsToText(targets)
  await applyExtraOscTargets(targets)
  await api.saveSetting('extraOscTargets', targets)
  setText('extraOscTargetsOut', targets.length ? tl('Mirroring OSC to {n} extra target(s).', { n: targets.length }) : tl('Only the primary OSC send port is used.'))
})
$('extraOscReceivers').addEventListener('change', async e => {
  const ports = parseOscPortsText(e.target.value).filter(port => port !== getRecvPort())
  e.target.value = oscPortsToText(ports)
  setExtraOscReceiverPorts(ports)
  await api.saveSetting('extraOscReceivers', ports)
  setText('extraOscReceiversOut', ports.length ? tl('Listening on {n} extra receive port(s).', { n: ports.length }) : tl('Only the primary receive port is used.'))
})
$('oscReceiveNetwork').addEventListener('change', async e => {
  setOscReceiveNetwork(e.target.value)
  await api.setOscReceiveNetwork(e.target.value)
})
$('receiverPortInput').addEventListener('change', async e => {
  const p = parseInt(e.target.value, 10)
  if (!isNaN(p)) {
    setOscReceiverPort(p)
    const ports = parseOscPortsText($('extraOscReceivers').value).filter(port => port !== p)
    $('extraOscReceivers').value = oscPortsToText(ports)
    setExtraOscReceiverPorts(ports)
    await api.saveSetting('extraOscReceivers', ports)
    await api.saveSetting('receiverPort', p)
  }
})
$('enableReceive').addEventListener('change', async e => {
  await api.saveSetting('receiveEnabled', e.target.checked)
  e.target.checked ? startOscReceiver(getRecvPort(), (a, args) => logLine(`IN  ${a} ${args.join(',')}`)) : stopOscReceiver()
})
// Avatar parameter viewer
{
  let on = false; let rows = []
  const shown = v => typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(3) : String(v)
  const draw = () => {
    const want = $('paramFilter').value.trim().toLowerCase(); const liveOnly = $('paramLiveOnly').checked
    const list = rows.filter(r => r.name.toLowerCase().includes(want) && (!liveOnly || r.value !== null)).slice(0, 400)
    const el = $('paramList'); const key = list.map(r => r.address + r.type + r.writable).join()
    if (el.dataset.key !== key) {
      el.dataset.key = key
      el.innerHTML = list.map(r => `<div class="row" style="gap:8px;padding:2px 0;flex-wrap:nowrap"><span style="flex:1;overflow:hidden;text-overflow:ellipsis">${esc(r.name)}</span><span class="muted" style="width:44px">${esc(r.type)}</span><button class="btn ghost param-v" data-address="${esc(r.address)}" style="padding:1px 8px;font-size:.74rem;min-width:90px" ${r.writable ? '' : 'disabled'}></button></div>`).join('')
    }
    list.forEach((r, i) => {
      const b = el.children[i].querySelector('.param-v'); const text = (r.value === null ? '-' : shown(r.value)) + (r.writable ? ' ✎' : '')
      if (b.textContent !== text) b.textContent = text
      el.children[i].style.fontWeight = r.age !== null && r.age < 1000 ? '700' : ''
    })
  }
  const poll = async () => {
    if (!on || $('paramList').offsetParent === null) return
    const s = await api.oscParamsList(); if (!on) return
    rows = s.rows
    setText('paramOut', s.avatar ? tl('{name}: {total} parameters, {received} received', { name: s.avatar.name || s.avatar.id, total: rows.length, received: rows.filter(r => r.value !== null).length }) : tl('Waiting for VRChat. Turn on OSC in its action menu, then change avatar if nothing shows.'))
    draw()
  }
  setInterval(poll, 500)
  ;['paramFilter', 'paramLiveOnly'].forEach(id => $(id).addEventListener('input', draw))
  $('paramWatch').addEventListener('click', async () => {
    on = await api.oscParamsWatch(!on)
    $('paramWatch').textContent = on ? tl('Stop watching') : tl('Start watching')
    if (on) poll(); else setText('paramOut', tl('Stopped'))
  })
  $('paramList').addEventListener('click', async e => {
    const b = e.target.closest('.param-v'); if (!b) return
    const r = rows.find(x => x.address === b.dataset.address); if (!r) return
    const value = await promptDialog(tl('New value for {name} ({range})', { name: r.name, range: r.type === 'Bool' ? tl('true or false') : tl('{a} to {b}', r.type === 'Int' ? { a: 0, b: 255 } : { a: -1, b: 1 }) }), r.value === null ? '' : String(r.value))
    if (value === null || value === undefined || value === '') return
    const done = await api.oscParamsSet(r.address, value)
    setText('paramOut', done.ok ? tl('Sent {name} = {value}', { name: r.name, value }) : done.error)
  })
}
$('clearLog').addEventListener('click', () => { logBuffer = []; logDirty = true; $('oscLogText').value = ''; oscHistory = []; updateOscGraph() })

/* ---------------- chatbox composer ---------------- */
// Manual message history (newest first). Persisted so reposts survive restarts.
let chatHistory = []
let chatHistPage = 0
const CHAT_HIST_PAGE_SIZE = 8
const CHAT_HIST_MAX = 100

function postChatMessage (v) {
  composer.sendNow(v)
  logLine(`OUT chatbox: ${v}`)
  // De-dupe an identical most-recent entry so reposting doesn't pile up copies.
  if (!(chatHistory[0] && chatHistory[0].text === v)) {
    chatHistory.unshift({ text: v, ts: Date.now() })
    if (chatHistory.length > CHAT_HIST_MAX) chatHistory.length = CHAT_HIST_MAX
    api.saveSetting('chatHistory', chatHistory)
  }
  chatHistPage = 0
  renderChatHistory()
  updateHoldStatus()
}

$('chatSend').addEventListener('click', () => {
  const v = $('chatInput').value.trim()
  if (v) { postChatMessage(v); $('chatInput').value = '' }
})
$('chatInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('chatSend').click() })

function renderChatHistory () {
  const list = $('chatHistoryList'); const pager = $('chatHistoryPager')
  if (!list) return
  if (!chatHistory.length) {
    list.innerHTML = '<div class="muted">No messages yet.</div>'
    if (pager) pager.style.display = 'none'
    return
  }
  const pages = Math.ceil(chatHistory.length / CHAT_HIST_PAGE_SIZE)
  if (chatHistPage >= pages) chatHistPage = pages - 1
  const start = chatHistPage * CHAT_HIST_PAGE_SIZE
  const slice = chatHistory.slice(start, start + CHAT_HIST_PAGE_SIZE)
  list.innerHTML = ''
  slice.forEach((entry, i) => {
    const idx = start + i
    const row = document.createElement('div')
    row.className = 'switch'; row.style.alignItems = 'center'; row.style.gap = '8px'
    const when = clockSync.formatDateTime(new Date(entry.ts))
    const text = document.createElement('span')
    text.style.flex = '1'; text.style.overflow = 'hidden'; text.style.textOverflow = 'ellipsis'; text.style.whiteSpace = 'nowrap'
    text.title = `${entry.text}\n${when}`
    text.textContent = entry.text
    const repost = document.createElement('button')
    repost.className = 'btn'; repost.textContent = tl('↻ Repost')
    repost.addEventListener('click', () => postChatMessage(entry.text))
    const del = document.createElement('button')
    del.className = 'btn ghost'; del.textContent = '✕'; del.title = 'Remove'
    del.addEventListener('click', () => {
      chatHistory.splice(idx, 1); api.saveSetting('chatHistory', chatHistory); renderChatHistory()
    })
    row.appendChild(text); row.appendChild(repost); row.appendChild(del)
    list.appendChild(row)
  })
  if (pager) {
    pager.style.display = pages > 1 ? 'flex' : 'none'
    setText('chatHistPageInfo', tl('Page {a} / {b} · {n} messages', { a: chatHistPage + 1, b: pages, n: chatHistory.length }))
    $('chatHistPrev').disabled = chatHistPage === 0
    $('chatHistNext').disabled = chatHistPage >= pages - 1
  }
}

$('chatHistPrev').addEventListener('click', () => { if (chatHistPage > 0) { chatHistPage--; renderChatHistory() } })
$('chatHistNext').addEventListener('click', () => { chatHistPage++; renderChatHistory() })
$('chatHistClear').addEventListener('click', () => {
  chatHistory = []; chatHistPage = 0; api.saveSetting('chatHistory', chatHistory); renderChatHistory()
})

// Live countdown of the manual-message pin; returns to automated when it ends.
function updateHoldStatus () {
  const el = $('chatHoldStatus'); if (!el) return
  // Skip DOM writes when the chatbox tab isn't visible
  if (el.offsetParent === null) return
  if (composer.holdActive()) {
    const s = composer.holdRemaining()
    const mm = Math.floor(s / 60); const ss = String(s % 60).padStart(2, '0')
    el.textContent = `📌 Pinned: "${composer.holdText}" - ${mm}:${ss} until automated status resumes.`
  } else {
    el.textContent = tl('Sent messages stay pinned for 1m 30s, then the chatbox returns to automated status.')
  }
}
setInterval(updateHoldStatus, 1000)

$('aiRun').addEventListener('click', async () => {
  const text = $('chatInput').value.trim()
  if (!text) return
  setText('aiStatus', tl('Thinking...'))
  try {
    const out = await api.aiRewrite({
      baseUrl: $('aiBaseUrl').value,
      apiKey: $('aiKey').value,
      model: $('aiModel').value,
      mode: $('aiMode').value, text
    })
    $('chatInput').value = out; setText('aiStatus', tl('Done'))
  } catch (err) { setText('aiStatus', err.message) }
})

/* ---------------- live typing ---------------- */
const liveTyping = new LiveTypingSender({
  composer,
  translate: text => ($('liveTypingTranslate').checked ? translateWithSettings(text) : text),
  setTyping: on => { if (!on || $('liveTypingBubble').checked) sendParam('/chatbox/typing', on, 'bool') }
})
api.getSetting('liveTypingBubble', true).then(v => { $('liveTypingBubble').checked = v !== false })
$('liveTypingBubble').addEventListener('change', e => api.saveSetting('liveTypingBubble', e.target.checked))
liveTyping.onPreview = trimmed => setText('liveTypingPreview', trimmed)
$('liveTypingInput').addEventListener('input', e => {
  const v = e.target.value
  setText('liveTypingCount', v.length > 144 ? tl('{n} chars (over 144 - VRChat will show the end, prefixed with "…")', { n: v.length }) : tl('{n} chars', { n: v.length }))
  liveTyping.setText(v)
})
$('liveTypingClear').addEventListener('click', () => {
  $('liveTypingInput').value = ''
  setText('liveTypingCount', tl('{n} chars', { n: 0 }))
  liveTyping.setText('')
})
$('liveTypingTranslate').addEventListener('change', async e => {
  await api.saveSetting('liveTypingTranslate', e.target.checked)
})

// Build the per-source mode grid (Off / Own line / Rotate).
const SOURCES = [
  ['status', 'Status presets'], ['clock', 'Clock'], ['nowPlaying', 'Now playing'],
  ['world', 'World / instance'], ['stats', 'Component stats'], ['network', 'Network'],
  ['heartRate', 'Heart rate'], ['weather', 'Weather'], ['window', 'Window activity'], ['discord', 'Discord voice'],
  ['ton', 'Terrors of Nowhere'],
  ['tiktok', 'TikTok followers'], ['twitch', 'Twitch followers'], ['kick', 'Kick followers']
]
function buildModeGrid (savedModes) {
  const grid = $('modeGrid')
  grid.innerHTML = ''
  SOURCES.forEach(([key, label]) => {
    const mode = (savedModes && savedModes[key]) || composer.modes[key] || 'off'
    composer.setMode(key, mode)
    const wrap = document.createElement('div'); wrap.className = 'switch'
    wrap.innerHTML = `<span style="flex:1">${label}</span>`
    const sel = document.createElement('select'); sel.style.width = '120px'
    ;[['off', 'Off'], ['line', 'Own line'], ['rotate', 'Rotate']].forEach(([v, t]) => {
      const o = document.createElement('option'); o.value = v; o.text = t; if (v === mode) o.selected = true; sel.appendChild(o)
    })
    sel.addEventListener('change', async () => {
      composer.setMode(key, sel.value)
      await api.saveSetting('chatModes', currentModes())
      updatePreview()
    })
    sel.dataset.key = key
    wrap.appendChild(sel); grid.appendChild(wrap)
  })
}
function currentModes () {
  const m = {}
  $('modeGrid').querySelectorAll('select').forEach(s => { m[s.dataset.key] = s.value })
  return m
}
// Non-mutating preview of the multi-line chatbox.
function updatePreview () {
  composer.setPresets($('presetsText').value.split('\n'))
  const fixed = composer.fixedLines()
  const rot = composer.rotationItems()
  let lines = []
  const rotLine = rot[0] || ''
  if (rotLine && composer.rotationPosition === 'top') lines.push(rotLine + (rot.length > 1 ? '  ⟳' : ''))
  lines = lines.concat(fixed)
  if (rotLine && composer.rotationPosition === 'bottom') lines.push(rotLine + (rot.length > 1 ? '  ⟳' : ''))
  $('chatPreview').textContent = lines.join('\n') || tl('(nothing enabled)')
}

$('rotationPos').addEventListener('change', async e => {
  composer.setRotationPosition(e.target.value)
  await api.saveSetting('rotationPos', e.target.value); updatePreview()
})
$('chatClockFormat').addEventListener('change', async e => {
  composer.setClockFormat(e.target.value); updatePreview()
  await api.saveSetting('chatClockFormat', composer.clockFormat)
})
$('rotateInterval').addEventListener('change', e => api.saveSetting('rotateInterval', parseInt(e.target.value, 10) || 4000))

let composerRunning = false
$('composerToggle').addEventListener('click', () => {
  composerRunning = !composerRunning
  if (composerRunning) {
    composer.setPresets($('presetsText').value.split('\n'))
    composer.start(parseInt($('rotateInterval').value, 10))
    setText('composerToggle', tl('Stop')); setPill('composerState', true, 'live')
  } else {
    composer.stop(); setText('composerToggle', tl('Start')); setPill('composerState', false)
  }
})
$('savePresets').addEventListener('click', async () => {
  await api.saveSetting('presets', $('presetsText').value)
  composer.setPresets($('presetsText').value.split('\n')); updatePreview()
})
// Auto-save status presets (debounced) so they persist without pressing Save.
let presetSaveTimer = null
$('presetsText').addEventListener('input', () => {
  composer.setPresets($('presetsText').value.split('\n'))
  if ($('chatPreview').offsetParent !== null) updatePreview()
  clearTimeout(presetSaveTimer)
  presetSaveTimer = setTimeout(() => api.saveSetting('presets', $('presetsText').value), 800)
})
// Refresh the preview only while the Chatbox tab is actually visible.
setInterval(() => {
  if (!composerRunning && $('chatPreview') && $('chatPreview').offsetParent !== null) updatePreview()
}, 2500)

/* ---------------- live: TikTok / Twitch / Kick ---------------- */
api.on('tiktok:update', s => {
  setPill('tiktokState', s.connected, 'live', s.error ? 'error' : 'offline')
  setText('tiktokFollowers', (s.followers || 0).toLocaleString())
  setText('tiktokMeta', tl('{viewers} viewers · +{follows} new', { viewers: s.viewers || 0, follows: s.newFollows || 0 }) + (s.error ? ' · ' + s.error : ''))
  composer.update({
    tiktokFollowers: s.followers || 0, tiktokViewers: s.viewers || 0,
    tiktokLikes: s.likes || 0, tiktokNew: s.newFollows || 0, tiktokLive: !!s.connected
  })
})
$('tiktokConnect').addEventListener('click', async () => {
  await api.saveSetting('tiktokUser', $('tiktokUser').value)
  await api.saveSetting('tiktokSignKey', $('tiktokSignKey').value)
  api.tiktokConnect($('tiktokUser').value, $('tiktokSignKey').value)
})
$('tiktokDisconnect').addEventListener('click', () => api.tiktokDisconnect())

// Follower count without being live (reads the public profile).
api.on('tiktok:followers', s => {
  setText('tiktokFollowers', (s.followers || 0).toLocaleString())
  setText('tiktokMeta', s.connected ? tl('followers · {likes} likes · {videos} videos', { likes: (s.likes || 0).toLocaleString(), videos: s.videos || 0 }) : (s.error || tl('followers')))
  if (s.followers) {
    setPill('tiktokState', true, 'tracking')
    composer.update({ tiktokFollowers: s.followers, tiktokLikes: s.likes || 0, tiktokVideos: s.videos || 0 })
  }
})
$('tiktokFollowersStart').addEventListener('click', async () => {
  await api.saveSetting('tiktokUser', $('tiktokUser').value)
  api.tiktokFollowersStart($('tiktokUser').value)
})
$('tiktokFollowersStop').addEventListener('click', () => api.tiktokFollowersStop())

api.on('twitch:update', s => {
  setPill('twitchState', s.connected, 'on', s.error ? 'error' : 'offline')
  setText('twitchFollowers', (s.followers || 0).toLocaleString())
  composer.update({ twitchFollowers: s.followers || 0, twitchViewers: s.viewers || 0, twitchLive: !!s.connected })
})
function setTwitchTokenState () {
  const has = twitchServerManaged ? twitchServerConnected : !!$('twitchToken').value
  const login = $('twitchLogin').value.trim()
  const summary = twitchServerManaged
    ? (has ? `Synced from KitsuNexus server as ${login}` : 'Link Twitch on your KitsuNexus dashboard')
    : has
    ? `Authorized${login ? ` as/for ${login}` : ''} · shared by Live and Twitch Interactive`
    : (login ? `${login} · application saved, login required` : 'Not configured')
  setPill('twitchTokenState', has, 'token ✓', 'no token')
  setText('oauthTwitchAccount', summary)
  setText('twitchLiveAccount', summary)
}
let twitchRefreshToken = ''
let twitchServerManaged = false
let twitchServerConnected = false
let twitchLinkPollTimer = null
let twitchUiRevision = 0

async function refreshTwitchCloudUi () {
  const revision = ++twitchUiRevision
  const sync = await api.cloudSyncStatus()
  if (revision !== twitchUiRevision) return { ok: false, error: 'Twitch UI changed' }
  const paired = !!sync.paired
  for (const id of ['twitchLogin', 'twitchClientId', 'twitchClientSecret', 'twitchOAuthSave']) $(id).disabled = paired
  $('twitchLogin2').textContent = paired ? tl('Link Twitch on server') : tl('Login with Twitch')
  $('twitchOAuthForget').textContent = paired ? tl('Unlink Twitch') : tl('Forget token')
  if (!paired) {
    const wasServerManaged = twitchServerManaged
    twitchServerManaged = false
    twitchServerConnected = false
    const local = await api.getSetting('oauth.twitch', {})
    if (revision !== twitchUiRevision) return { ok: false, error: 'Twitch UI changed' }
    if (wasServerManaged || local.serverManaged) {
      $('twitchLogin').value = local.serverManaged ? '' : (local.login || '')
      $('twitchClientId').value = local.serverManaged ? DEFAULT_TWITCH_CLIENT_ID : (local.clientId || DEFAULT_TWITCH_CLIENT_ID)
      $('twitchClientSecret').value = local.serverManaged ? '' : (local.clientSecret || '')
      $('twitchToken').value = local.serverManaged ? '' : (local.token || '')
      twitchRefreshToken = local.serverManaged ? '' : (local.refreshToken || '')
    }
    const redirect = await api.oauthTwitchRedirect()
    if (revision !== twitchUiRevision) return { ok: false, error: 'Twitch UI changed' }
    $('oauthTwitchRedirect').textContent = redirect
    setTwitchTokenState()
    return { ok: true, connected: false }
  }
  twitchServerManaged = true
  $('oauthTwitchRedirect').textContent = sync.baseUrl + '/oauth2/twitch/callback'
  const result = await api.cloudSyncTwitchCredentials()
  if (revision !== twitchUiRevision) return { ok: false, error: 'Twitch UI changed' }
  if (!result.ok) {
    twitchServerConnected = false
    setTwitchTokenState()
    setText('oauthTwitchAccount', result.error)
    return result
  }
  twitchServerConnected = !!result.connected
  $('twitchLogin').value = result.connected ? result.login : ''
  $('twitchClientId').value = result.connected ? result.clientId : ''
  $('twitchClientSecret').value = ''
  $('twitchToken').value = '' // Access token remains inside Electron main.
  twitchRefreshToken = ''
  setTwitchTokenState()
  return result
}
api.on('cloudsync:twitchUpdate', () => { refreshTwitchCloudUi().catch(() => {}) })

$('twitchLogin2').addEventListener('click', async () => {
  const sync = await api.cloudSyncStatus()
  if (sync.paired) {
    // Browser uses the website's own login cookie. OAuth state and tokens stay
    // on the server; the desktop watches only its paired device credentials.
    clearInterval(twitchLinkPollTimer)
    if (!await api.openExternal(sync.baseUrl + '/oauth2/twitch/authorize-link')) {
      notifyIssue('Could not open the KitsuNexus Twitch authorization page.')
      return
    }
    setText('oauthTwitchAccount', tl('Complete Twitch authorization in your browser...'))
    let attempts = 0
    let polling = false
    twitchLinkPollTimer = setInterval(async () => {
      if (polling) return
      if (++attempts > 60) { clearInterval(twitchLinkPollTimer); twitchLinkPollTimer = null; return }
      polling = true
      try {
        const result = await refreshTwitchCloudUi()
        if (result.ok && result.connected) { clearInterval(twitchLinkPollTimer); twitchLinkPollTimer = null }
        if (!(await api.cloudSyncStatus()).paired) { clearInterval(twitchLinkPollTimer); twitchLinkPollTimer = null }
      } finally { polling = false }
    }, 3000)
    return
  }
  const clientId = $('twitchClientId').value.trim()
  const clientSecret = $('twitchClientSecret').value.trim() // optional: blank = implicit (no refresh)
  if (!clientId) { notifyIssue('Enter your Twitch Client ID first.'); return }
  await api.saveSetting('oauth.twitch', currentTwitchCfg())
  setText('twitchTokenState', tl('logging in...'))
  const r = await api.oauthTwitchLogin(clientId, clientSecret, 'moderator:read:followers chat:read channel:read:redemptions')
  if (r.ok) {
    $('twitchToken').value = r.accessToken
    twitchRefreshToken = r.refreshToken || ''
    await api.saveSetting('oauth.twitch', currentTwitchCfg())
    setTwitchTokenState()
  } else {
    setText('twitchTokenState', tl('login failed'))
    notifyIssue('Twitch login failed: ' + r.error)
  }
})
function currentTwitchCfg () {
  return {
    login: $('twitchLogin').value,
    clientId: $('twitchClientId').value,
    clientSecret: $('twitchClientSecret').value,
    token: $('twitchToken').value,
    refreshToken: twitchRefreshToken,
    serverManaged: twitchServerManaged
  }
}
$('twitchConnect').addEventListener('click', async () => {
  const paired = (await api.cloudSyncStatus()).paired
  if (paired) {
    const result = await refreshTwitchCloudUi()
    if (!result.ok || !result.connected) { notifyIssue(result.error || 'Link Twitch on the server dashboard first.'); return }
    const started = await api.twitchStart({})
    if (started?.error) notifyIssue(started.error)
    return
  }
  const cfg = currentTwitchCfg()
  if (!cfg.token) { notifyIssue('Authorize Twitch in OAuth Accounts first.'); return }
  await api.saveSetting('oauth.twitch', cfg); api.twitchStart(cfg)
})
$('twitchDisconnect').addEventListener('click', () => api.twitchStop())
$('twitchOpenOAuth').addEventListener('click', () => document.querySelector('[data-tab="oauth"]').click())
$('twitchOAuthSave').addEventListener('click', async () => {
  await api.saveSetting('oauth.twitch', currentTwitchCfg())
  setTwitchTokenState()
})
$('twitchOAuthForget').addEventListener('click', async () => {
  if ((await api.cloudSyncStatus()).paired) {
    if (!await confirmDialog(tl('Unlink Twitch from your KitsuNexus account and all paired devices?'))) return
    const result = await api.cloudSyncTwitchUnlink()
    if (!result.ok) { notifyIssue('Could not unlink Twitch: ' + result.error); return }
    await refreshTwitchCloudUi()
    return
  }
  $('twitchToken').value = ''
  twitchRefreshToken = ''
  await api.saveSetting('oauth.twitch', currentTwitchCfg())
  api.twitchStop()
  api.oscAppsTwitchInteractiveStop()
  setTwitchTokenState()
})
;['twitchLogin', 'twitchClientId', 'twitchClientSecret'].forEach(id => $(id).addEventListener('change', setTwitchTokenState))

api.on('kick:update', s => {
  setPill('kickState', s.connected, s.live ? 'live' : 'on', s.error ? 'error' : 'offline')
  setText('kickFollowers', (s.followers || 0).toLocaleString())
  composer.update({ kickFollowers: s.followers || 0, kickViewers: s.viewers || 0, kickLive: !!s.live })
})
$('kickConnect').addEventListener('click', async () => { await api.saveSetting('kickSlug', $('kickSlug').value); api.kickStart($('kickSlug').value) })
$('kickDisconnect').addEventListener('click', () => api.kickStop())

/* ---------------- stats / network / hr / window / vr ---------------- */
api.on('stats:update', s => {
  const temp = t => (Number.isFinite(t) && t > 0 ? ` ${t}°C` : '')
  const vram = Number.isFinite(s.vramUsedMb) && Number.isFinite(s.vramTotalMb) && s.vramTotalMb > 0
    ? ` · VRAM ${(s.vramUsedMb / 1024).toFixed(1)}/${(s.vramTotalMb / 1024).toFixed(1)}GB` : ''
  const lines = [
    `CPU ${s.cpuLoad}%${temp(s.cpuTemp)}${s.cpuName ? ` · ${s.cpuName}` : ''}`,
    `GPU ${s.gpuLoadKnown === false ? ' - ' : s.gpuLoad + '%'}${temp(s.gpuTemp)}${vram}${s.gpuName ? ` · ${s.gpuName}` : ''}`,
    `RAM ${s.ramUsedGb}/${s.ramTotalGb}GB (${s.ramPct}%)`
  ]
  // Windows doesn't give normal apps the CPU temperature; say how to get it
  // instead of showing a fake 0°C.
  if (!(Number.isFinite(s.cpuTemp) && s.cpuTemp > 0)) lines.push('CPU temp: not available yet - set it up in the CPU temperature card.')
  setText('statsOut', lines.join('\n'))
  composer.update({
    cpu: s.cpuLoad, cpuTemp: s.cpuTemp || 0, gpu: s.gpuLoad, gpuTemp: s.gpuTemp || 0,
    ramPct: s.ramPct, ramUsed: s.ramUsedGb, ramTotal: s.ramTotalGb,
    cpuName: s.cpuName || '', gpuName: s.gpuName || '',
    vramUsed: Number.isFinite(s.vramUsedMb) ? +(s.vramUsedMb / 1024).toFixed(1) : 0,
    vramTotal: Number.isFinite(s.vramTotalMb) ? +(s.vramTotalMb / 1024).toFixed(1) : 0
  })
})
$('enableStats').addEventListener('change', e => {
  setPill('statsState', e.target.checked, 'on'); e.target.checked ? api.statsStart(5000) : api.statsStop()
  api.saveSetting('statsEnabled', e.target.checked)
})
api.on('net:update', s => {
  setText('netOut', `↓ ${s.downMbps} Mbps · ↑ ${s.upMbps} Mbps${s.pingMs ? ' · ' + s.pingMs + 'ms' : ''} (${s.iface})`)
  composer.update({ down: s.downMbps, up: s.upMbps, ping: s.pingMs })
})
$('enableNet').addEventListener('change', e => { setPill('netState', e.target.checked, 'on'); e.target.checked ? api.netStart({ intervalMs: 5000 }) : api.netStop(); api.saveSetting('netEnabled', e.target.checked) })

api.on('hr:update', s => {
  setPill('hrState', s.online, 'live'); setText('hrOut', s.bpm || ' - ')
  setText('hrSub', s.online ? `bpm · avg ${s.avg || 0} · max ${s.max || 0} · min ${s.min || 0}` : 'bpm')
  composer.update({ hr: s.bpm, hrOnline: s.online, hrAvg: s.avg, hrMax: s.max, hrMin: s.min })
})
function hrCfg () {
  return {
    provider: $('hrProvider').value,
    token: $('pulsoidToken').value,
    apiKey: $('hyperateKey').value,
    deviceId: $('hyperateDevice').value,
    bridgePort: Number($('hrBridgePort').value) || 7392,
    relayToPulsoid: $('hrRelayPulsoid').checked,
    relayToken: $('hrRelayToken').value,
    oscProfiles: {
      vrcosc: $('hrOscVrcosc').checked,
      bekoLegacy: $('hrOscBekoLegacy').checked,
      heartEchoes: $('hrOscHeartEchoes').checked,
      akaryu: $('hrOscAkaryu').checked,
      akaryuMaxBpm: Math.max(40, Math.min(255, Number($('hrOscAkaryuMax').value) || 200))
    }
  }
}
function syncHrFields () {
  const hy = $('hrProvider').value === 'hyperate'
  const device = $('hrProvider').value === 'device'
  $('hrHyperateFields').style.display = hy ? '' : 'none'
  $('hrPulsoidFields').style.display = (!hy && !device) ? '' : 'none'
  $('hrDeviceFields').style.display = device ? '' : 'none'
  $('hrRelayFields').style.display = $('hrRelayPulsoid').checked ? '' : 'none'
}
$('hrProvider').addEventListener('change', () => { syncHrFields(); api.saveSetting('hrProvider', $('hrProvider').value) })
$('hrPulsoidAuthorize').addEventListener('click', async () => {
  const button = $('hrPulsoidAuthorize')
  button.disabled = true
  setText('hrPulsoidAuthHint', tl('Waiting for approval in Pulsoid...'))
  try {
    const result = await api.hrPulsoidAuthorize()
    $('pulsoidToken').value = result.accessToken
    setText('hrPulsoidAuthHint', tl('Pulsoid read token authorized and saved.'))
  } catch (err) {
    $('hrPulsoidAuthHint').textContent = tl('Pulsoid authorization failed: {error}', { error: err.message })
  } finally {
    button.disabled = false
  }
})
$('hrRelayPulsoid').addEventListener('change', syncHrFields)
$('hrPulsoidKeys').addEventListener('click', () => api.hrPulsoidKeys())
$('hrBridgePort').addEventListener('input', () => { $('hrBridgeEndpoint').textContent = `http://127.0.0.1:${Number($('hrBridgePort').value) || 7392}/heart-rate` })
;['hrOscVrcosc', 'hrOscBekoLegacy', 'hrOscHeartEchoes', 'hrOscAkaryu', 'hrOscAkaryuMax'].forEach(id => $(id).addEventListener('change', () => {
  api.saveSetting('hrOscProfiles', hrCfg().oscProfiles)
}))

const bleBrowserDevices = new Map()
const bleCachedDevices = new Map()
let bleScanPromise = null
let bleConnectedDevice = null
let bleHeartRateCharacteristic = null
let bleWriteCharacteristic = null
let bleMeasurementListener = null
let bleProtocol = ''
let bleRetriggerTimer = null
let bleWatchdogTimer = null
let bleReconnectTimer = null
let bleReconnectAttempts = 0
let bleLastDevice = null
let bleManualDisconnect = false
let bleConnectInProgress = false
let bleLastBpmLogAt = 0
let bleLastRawLogAt = 0
let bleLastReadingAt = 0
let bleLastBpmAt = 0
let bleLastFrameAt = 0
let bleLastSensorStatusAt = 0
let bleNoBpmWarningLogged = false
let bleGmansConnectedAt = 0
let bleGmansZeroFrames = 0
let bleGmansHandshakeAttempted = false
let bleGmansWakeTimer = null
let bleGmansCommandSequence = 2
let deviceProviderRunning = false
const relayBleMeasurement = createBleHeartRateRelay(({ bpm, platformId }) => submitBleBpm(bpm, platformId))

function setBleStatus (message) { setText('hrBleStatus', message) }
function bleLog (eventName, details = {}) { api.hrBleDebug(eventName, details).catch(() => {}) }
function bleWait (ms) { return new Promise(resolve => setTimeout(resolve, ms)) }

function addBleDeviceOption (device, source) {
  if (!device || !device.id) return
  const select = $('hrBleDevices')
  let option = Array.from(select.options).find(item => item.value === device.id)
  if (!option) {
    if (select.options.length === 1 && !select.options[0].value) select.innerHTML = ''
    option = document.createElement('option')
    option.value = device.id
    select.appendChild(option)
  }
  const sourceLabel = source === 'remembered' ? 'remembered' : source === 'cached' ? 'AppData cache' : 'nearby'
  option.textContent = `${device.name || tl('Unnamed BLE device')} (${sourceLabel})`
  option.dataset.source = source
}

api.on('hr:bleDevices', devices => {
  for (const device of devices || []) addBleDeviceOption(device, 'nearby')
  bleLog('scan-results', { count: (devices || []).length, devices: (devices || []).map(device => ({ id: device.id, name: device.name })) })
  setBleStatus(`${(devices || []).length} nearby BLE device(s) found. Select one and press Connect.`)
})

api.on('hr:blePairing', async details => {
  const name = details.deviceName || bleConnectedDevice?.name || details.deviceId || 'this device'
  let response = { confirmed: false }
  if (details.pairingKind === 'confirm') {
    response.confirmed = window.confirm(tl('Pair with {name}?', { name }))
  } else if (details.pairingKind === 'confirmPin') {
    response.confirmed = window.confirm(tl('Does PIN {pin} match the PIN shown by {name}?', { pin: details.pin, name }))
  } else if (details.pairingKind === 'providePin') {
    const pin = await promptDialog(tl('Enter the pairing PIN for {name}:', { name }))
    response = { confirmed: pin !== null && pin !== '', pin: pin || null }
  }
  await api.hrBlePairingResponse(response)
})

async function refreshBleRememberedDevices () {
  if (!navigator.bluetooth || typeof navigator.bluetooth.getDevices !== 'function') {
    setBleStatus('Bluetooth device access is unavailable in this Electron build.')
    return
  }
  try {
    const cachedResult = await api.hrBleCached()
    const cached = Array.isArray(cachedResult) ? cachedResult : []
    for (const device of cached) {
      bleCachedDevices.set(device.id, device)
      addBleDeviceOption(device, 'cached')
    }
    const devices = await navigator.bluetooth.getDevices()
    for (const device of devices) {
      bleBrowserDevices.set(device.id, device)
      addBleDeviceOption(device, 'remembered')
    }
    setBleStatus(devices.length
      ? `${devices.length} remembered device(s) loaded. Devices still need to be powered on and in range to connect.`
      : cached.length
        ? `${cached.length} cached device(s) loaded from AppData. Select one and press Connect to reacquire it.`
        : 'No remembered BLE devices. Use Scan nearby to grant access to one.')
    const saved = await api.getSetting('hrBleDevice', {})
    if (saved.id && Array.from($('hrBleDevices').options).some(option => option.value === saved.id)) $('hrBleDevices').value = saved.id
    const remembered = saved.id ? bleBrowserDevices.get(saved.id) : null
    if (remembered && $('hrBleAutoReconnect').checked && !bleConnectedDevice && !bleConnectInProgress) {
      setBleStatus(`Reconnecting remembered device ${remembered.name || saved.name || ''} in background...`)
      connectBleHeartRateDevice(remembered, { reconnect: true }).catch(() => {})
    }
    bleLog('remembered-devices', { browserGranted: devices.length, appDataCached: cached.length, savedLastId: saved.id || '' })
  } catch (err) {
    setBleStatus(`Could not load remembered BLE devices: ${err.message}`)
  }
}

async function scanNearbyBleDevices () {
  if (!navigator.bluetooth || typeof navigator.bluetooth.requestDevice !== 'function') {
    setBleStatus('Web Bluetooth is unavailable on this system.')
    return
  }
  if (bleScanPromise) return
  api.hrBleCancel()
  for (const option of Array.from($('hrBleDevices').options)) {
    if (option.dataset.source === 'nearby' && !bleBrowserDevices.has(option.value)) option.remove()
  }
  setBleStatus('Scanning for nearby Bluetooth LE devices...')
  bleLog('scan-started')
  let device = null
  try {
    bleScanPromise = navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: BLE_OPTIONAL_SERVICES
    })
    device = await bleScanPromise
    bleBrowserDevices.set(device.id, device)
    addBleDeviceOption(device, 'remembered')
    $('hrBleDevices').value = device.id
  } catch (err) {
    bleLog('scan-error', { name: err.name, message: err.message })
    if (err.name !== 'NotFoundError') setBleStatus(`BLE scan failed: ${err.message}`)
    else setBleStatus('Bluetooth scan cancelled.')
  } finally {
    bleScanPromise = null
  }
  if (device) {
    try { await connectBleHeartRateDevice(device) } catch (_) { /* connection function shows the error */ }
  }
}

async function ensureBleDeviceProvider () {
  if (deviceProviderRunning) return
  $('hrProvider').value = 'device'
  syncHrFields()
  const cfg = hrCfg()
  await api.saveSetting('hrProvider', 'device')
  await api.saveSetting('hrDeviceBridge', { port: cfg.bridgePort, relayToPulsoid: cfg.relayToPulsoid, relayToken: cfg.relayToken })
  const result = await api.hrStart(cfg)
  if (!result || result.ok === false) throw new Error(result?.error || 'Could not start local heart-rate receiver')
  deviceProviderRunning = true
}

function onGmansHeartRateMeasurement (event) {
  const value = event.target?.value
  bleLastFrameAt = Date.now()
  const bpm = relayBleMeasurement('goodmans', value)
  if (!bpm && value) {
    const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
    const command = value.byteLength >= 12 ? value.getUint16(8, true) : 0
    const subcommand = value.byteLength >= 12 ? value.getUint16(10, true) : 0
    const isPpg = command === 0x000a && subcommand === 0x00ac
    const hasOpticalSignal = isPpg && Array.from(bytes.slice(13)).some(sample => sample !== 0)
    if (isPpg && !hasOpticalSignal) bleGmansZeroFrames += 1
    else if (isPpg) bleGmansZeroFrames = 0
    if (command === 0x00ff) bleLog('gmans-handshake-response', { subcommand, hex: toHex(bytes) })
    if (Date.now() - bleLastRawLogAt > 30000) {
      bleLastRawLogAt = Date.now()
      bleLog('gmans-non-bpm-frame', { length: bytes.length, command, subcommand, hasOpticalSignal, hex: toHex(bytes) })
    }
    if (isPpg && Date.now() - bleLastSensorStatusAt > 15000) {
      bleLastSensorStatusAt = Date.now()
      setBleStatus(hasOpticalSignal
        ? 'GMANS WATCH is connected and collecting optical pulse samples; waiting for BPM...'
        : 'GMANS WATCH is connected, but its optical sensor is returning zero signal. Wear it firmly and open the watch Heart Rate screen if its firmware requires that mode.')
    }
    if (isPpg && !hasOpticalSignal) scheduleGmansBackgroundWake()
  }
}

function submitBleBpm (bpm, protocol) {
  bleLastReadingAt = Date.now()
  bleLastBpmAt = bleLastReadingAt
  bleLastFrameAt = Date.now()
  bleNoBpmWarningLogged = false
  api.hrBleReading(bpm, Date.now())
  if (Date.now() - bleLastBpmLogAt > 30000) {
    bleLastBpmLogAt = Date.now()
    bleLog('heart-rate-received', { bpm, protocol })
  }
}

async function triggerGmansHeartRate () {
  const characteristic = bleWriteCharacteristic
  if (!characteristic) return
  await writeBleCommand(goodmansBlePlatform.startHeartRateCommand)
  bleLog('gmans-measurement-triggered')
}

async function configureGmansAutomaticHeartRate (enabled) {
  if (bleProtocol !== 'gmans' || !bleWriteCharacteristic) throw new Error('Connect GMANS WATCH first')
  const intervalMinutes = Math.max(1, Math.min(255, Number($('hrGmansAutoInterval').value) || 5))
  $('hrGmansAutoInterval').value = intervalMinutes
  const command = goodmansBlePlatform.buildAutomaticHeartRateCommand({
    enabled,
    startHour: 0,
    startMinute: 0,
    endHour: 23,
    endMinute: 59,
    intervalMinutes,
    sequence: bleGmansCommandSequence++ & 0xffff
  })
  await writeBleCommand(command)
  await api.saveSetting('hrGmansAutomatic', { enabled, intervalMinutes })
  bleLog('gmans-auto-heart-configured', { enabled, intervalMinutes, hex: toHex(command) })
  setBleStatus(enabled
    ? `GMANS automatic heart-rate measurement enabled every ${intervalMinutes} minute(s). The watch may report these as periodic/history readings rather than a continuous live stream.`
    : 'GMANS automatic heart-rate measurement disabled on the watch.')
}

async function writeBleCommand (bytes) {
  const characteristic = bleWriteCharacteristic
  if (!characteristic) throw new Error('GMANS write characteristic is unavailable')
  // The official app fragmented long protocol frames at the default 20-byte
  // ATT payload boundary. Short commands remain a single write.
  for (let offset = 0; offset < bytes.length; offset += 20) {
    const chunk = bytes.slice(offset, Math.min(offset + 20, bytes.length))
    if (typeof characteristic.writeValueWithoutResponse === 'function') await characteristic.writeValueWithoutResponse(chunk)
    else await characteristic.writeValue(chunk)
    if (offset + 20 < bytes.length) await bleWait(35)
  }
}

async function triggerGmansBackgroundWake () {
  setBleStatus('GMANS optical sensor is idle; trying captured background wake handshake...')
  bleLog('gmans-background-wake-started', { zeroFrames: bleGmansZeroFrames })
  await writeBleCommand(goodmansBlePlatform.backgroundHandshake)
  await bleWait(250)
  await triggerGmansHeartRate()
  bleLog('gmans-background-wake-sent')
}

function scheduleGmansBackgroundWake () {
  if (bleGmansHandshakeAttempted || bleGmansWakeTimer || !$('hrGmansBackgroundWake').checked) return
  // This firmware can emit only one AC frame every ~30 seconds while its sensor
  // is asleep, so counting several frames delays the fallback for minutes.
  const elapsed = Date.now() - bleGmansConnectedAt
  const delay = Math.max(0, 10000 - elapsed)
  bleLog('gmans-background-wake-scheduled', { delay, zeroFrames: bleGmansZeroFrames })
  bleGmansWakeTimer = setTimeout(() => {
    bleGmansWakeTimer = null
    if (bleProtocol !== 'gmans' || bleGmansHandshakeAttempted || bleLastBpmAt > bleGmansConnectedAt) return
    bleGmansHandshakeAttempted = true
    triggerGmansBackgroundWake().catch(err => {
      bleLog('gmans-background-wake-error', { name: err.name, message: err.message })
      setBleStatus(`GMANS background sensor wake failed: ${err.message}`)
    })
  }, delay)
}

async function connectRegisteredBlePlatform (server, platform) {
  const service = await server.getPrimaryService(platform.serviceUuid)
  const characteristic = await service.getCharacteristic(platform.notifyCharacteristicUuid)
  const writeCharacteristic = platform.writeCharacteristicUuid
    ? await service.getCharacteristic(platform.writeCharacteristicUuid)
    : null
  await characteristic.startNotifications()
  const listener = event => relayBleMeasurement(platform.id, event.target?.value)
  characteristic.addEventListener('characteristicvaluechanged', listener)
  bleHeartRateCharacteristic = characteristic
  bleMeasurementListener = listener
  bleProtocol = platform.protocol || platform.id
  bleWriteCharacteristic = writeCharacteristic
  try {
    if (writeCharacteristic && platform.startHeartRateCommand) await writeBleCommand(platform.startHeartRateCommand)
  } catch (err) {
    characteristic.removeEventListener('characteristicvaluechanged', listener)
    try { await characteristic.stopNotifications() } catch (_) {}
    bleHeartRateCharacteristic = null
    bleMeasurementListener = null
    bleWriteCharacteristic = null
    bleProtocol = ''
    throw err
  }
}

async function connectGmansHeartRate (server) {
  const service = await server.getPrimaryService(goodmansBlePlatform.serviceUuid)
  const writeCharacteristic = await service.getCharacteristic(goodmansBlePlatform.writeCharacteristicUuid)
  const notifyCharacteristic = await service.getCharacteristic(goodmansBlePlatform.notifyCharacteristicUuid)
  await notifyCharacteristic.startNotifications()
  notifyCharacteristic.addEventListener('characteristicvaluechanged', onGmansHeartRateMeasurement)
  bleWriteCharacteristic = writeCharacteristic
  bleHeartRateCharacteristic = notifyCharacteristic
  bleMeasurementListener = onGmansHeartRateMeasurement
  bleProtocol = 'gmans'
  bleGmansConnectedAt = Date.now()
  bleLastBpmAt = 0
  bleGmansZeroFrames = 0
  bleGmansHandshakeAttempted = false
  if (bleGmansWakeTimer) clearTimeout(bleGmansWakeTimer)
  bleGmansWakeTimer = null
  if ($('hrGmansAutomatic').checked) {
    await configureGmansAutomaticHeartRate(true)
    await bleWait(150)
  }
  await triggerGmansHeartRate()
  if (bleRetriggerTimer) clearInterval(bleRetriggerTimer) // reconnect without a clean disconnect
  bleRetriggerTimer = setInterval(() => {
    triggerGmansHeartRate().catch(err => {
      console.warn('GMANS heart-rate retrigger failed:', err.message)
      bleLog('gmans-trigger-error', { name: err.name, message: err.message })
    })
  }, 15000)
}

function startBleWatchdog () {
  if (bleWatchdogTimer) clearInterval(bleWatchdogTimer)
  bleLastReadingAt = Date.now()
  bleLastFrameAt = Date.now()
  bleNoBpmWarningLogged = false
  bleWatchdogTimer = setInterval(() => {
    if (!bleConnectedDevice || bleConnectInProgress) return
    // GMANS can stream raw AC/PPG frames for a while before producing an AB/BPM
    // frame. Any recent notification proves GATT is alive and must not trigger a
    // reconnect, otherwise we repeatedly reset the watch's measurement cycle.
    if (bleProtocol === 'gmans' && Date.now() - bleLastFrameAt < 60000) {
      if (!bleNoBpmWarningLogged && Date.now() - bleLastReadingAt >= 60000) {
        bleNoBpmWarningLogged = true
        bleLog('gmans-no-bpm-yet', { seconds: Math.round((Date.now() - bleLastReadingAt) / 1000), framesStillArriving: true })
      }
      return
    }
    if (Date.now() - bleLastReadingAt < 45000) return
    const stalledDevice = bleConnectedDevice
    clearInterval(bleWatchdogTimer)
    bleWatchdogTimer = null
    bleLog('heart-rate-stalled', { secondsWithoutReading: Math.round((Date.now() - bleLastReadingAt) / 1000), protocol: bleProtocol })
    setBleStatus('BLE is connected but heart rate stalled; restarting the GATT session...')
    connectBleHeartRateDevice(stalledDevice, { reconnect: true })
      .catch(err => scheduleBleReconnect(`heart-rate watchdog: ${err.message}`))
  }, 10000)
}

function onBleDisconnected (event) {
  if (event.target !== bleConnectedDevice) return
  const disconnectedDevice = bleConnectedDevice
  if (bleRetriggerTimer) clearInterval(bleRetriggerTimer)
  bleRetriggerTimer = null
  if (bleWatchdogTimer) clearInterval(bleWatchdogTimer)
  bleWatchdogTimer = null
  bleHeartRateCharacteristic = null
  bleWriteCharacteristic = null
  bleMeasurementListener = null
  bleProtocol = ''
  bleGmansConnectedAt = 0
  bleGmansZeroFrames = 0
  bleGmansHandshakeAttempted = false
  if (bleGmansWakeTimer) clearTimeout(bleGmansWakeTimer)
  bleGmansWakeTimer = null
  bleConnectedDevice = null
  bleLog('gatt-disconnected', { id: disconnectedDevice?.id, name: disconnectedDevice?.name, manual: bleManualDisconnect })
  if (!bleManualDisconnect) scheduleBleReconnect('unexpected disconnect')
  else setBleStatus('BLE device disconnected.')
}

function clearBleReconnectTimer () {
  if (bleReconnectTimer) clearTimeout(bleReconnectTimer)
  bleReconnectTimer = null
}

function scheduleBleReconnect (reason) {
  if (!$('hrBleAutoReconnect').checked || !bleLastDevice || bleManualDisconnect) {
    setBleStatus('BLE device disconnected. Select it and press Connect to reconnect.')
    return
  }
  clearBleReconnectTimer()
  const delays = [1000, 2500, 5000, 10000, 30000]
  const delay = delays[Math.min(bleReconnectAttempts, delays.length - 1)]
  bleReconnectAttempts += 1
  setBleStatus(`BLE disconnected; reconnect attempt ${bleReconnectAttempts} in ${Math.round(delay / 1000)}s...`)
  bleLog('reconnect-scheduled', { attempt: bleReconnectAttempts, delay, reason })
  bleReconnectTimer = setTimeout(() => {
    bleReconnectTimer = null
    connectBleHeartRateDevice(bleLastDevice, { reconnect: true })
      .catch(err => scheduleBleReconnect(err.message))
  }, delay)
}

async function disconnectBleHeartRateDevice (options = {}) {
  const manual = options.manual !== false
  const showStatus = options.showStatus !== false
  bleManualDisconnect = manual
  if (manual) clearBleReconnectTimer()
  const characteristic = bleHeartRateCharacteristic
  const device = bleConnectedDevice
  const measurementListener = bleMeasurementListener
  if (bleRetriggerTimer) clearInterval(bleRetriggerTimer)
  bleRetriggerTimer = null
  if (bleWatchdogTimer) clearInterval(bleWatchdogTimer)
  bleWatchdogTimer = null
  bleHeartRateCharacteristic = null
  bleWriteCharacteristic = null
  bleMeasurementListener = null
  bleProtocol = ''
  bleGmansConnectedAt = 0
  bleGmansZeroFrames = 0
  bleGmansHandshakeAttempted = false
  if (bleGmansWakeTimer) clearTimeout(bleGmansWakeTimer)
  bleGmansWakeTimer = null
  bleConnectedDevice = null
  if (characteristic) {
    try {
      if (measurementListener) characteristic.removeEventListener('characteristicvaluechanged', measurementListener)
    } catch (_) {}
    try { await characteristic.stopNotifications() } catch (_) {}
  }
  if (device) {
    try { device.removeEventListener('gattserverdisconnected', onBleDisconnected) } catch (_) {}
    try { if (device.gatt?.connected) device.gatt.disconnect() } catch (_) {}
  }
  if (showStatus) setBleStatus('BLE device disconnected.')
}

async function connectBleHeartRateDevice (device, options = {}) {
  if (!device?.gatt) throw new Error('Selected device does not expose Bluetooth GATT')
  if (bleConnectedDevice?.id === device.id && device.gatt.connected) {
    setBleStatus(`Already connected to ${device.name || 'BLE device'}; background monitoring is active.`)
    return
  }
  if (bleConnectInProgress) throw new Error('A BLE connection attempt is already running')
  bleConnectInProgress = true
  bleLastDevice = device
  bleManualDisconnect = false
  clearBleReconnectTimer()
  try {
    await disconnectBleHeartRateDevice({ manual: false, showStatus: false })
    // Windows can report "GATT Error Unknown" if a new connection starts before
    // the previous ATT session has finished closing.
    await bleWait(options.reconnect ? 1200 : 500)
    await ensureBleDeviceProvider()
    let lastError = null
    for (let attempt = 1; attempt <= 3; attempt++) {
      setBleStatus(`${options.reconnect ? 'Reconnecting' : 'Connecting'} to ${device.name || 'BLE device'} (attempt ${attempt}/3)...`)
      bleLog('gatt-connect-attempt', { attempt, reconnect: !!options.reconnect, id: device.id, name: device.name || '' })
      try {
        if (device.gatt.connected) device.gatt.disconnect()
        if (attempt > 1) await bleWait(attempt * 1000)
        const server = await device.gatt.connect()
        const preferredPlatform = findBleHeartRatePlatform({ name: device.name })
        if (preferredPlatform) {
          if (preferredPlatform.id === 'goodmans') await connectGmansHeartRate(server)
          else await connectRegisteredBlePlatform(server, preferredPlatform)
        } else {
          let platformError = null
          for (const platform of getBleHeartRatePlatforms()) {
            try {
              if (platform.id === 'goodmans') await connectGmansHeartRate(server)
              else await connectRegisteredBlePlatform(server, platform)
              platformError = null
              break
            } catch (err) {
              platformError ||= err
            }
          }
          if (platformError) throw platformError
        }
        device.addEventListener('gattserverdisconnected', onBleDisconnected)
        bleConnectedDevice = device
        bleReconnectAttempts = 0
        startBleWatchdog()
        await api.saveSetting('hrBleDevice', { id: device.id, name: device.name || 'BLE heart-rate device', protocol: bleProtocol, lastConnectedAt: Date.now() })
        bleLog('gatt-connected', { id: device.id, name: device.name || '', protocol: bleProtocol, attempt })
        const activePlatform = getBleHeartRatePlatforms().find(platform => (platform.protocol || platform.id) === bleProtocol)
        setBleStatus(`Connected to ${device.name || 'BLE device'} using ${activePlatform?.displayName || bleProtocol}; background monitoring is active.`)
        return
      } catch (err) {
        lastError = err
        bleLog('gatt-connect-error', { attempt, name: err.name, message: err.message, connected: !!device.gatt.connected })
        await disconnectBleHeartRateDevice({ manual: false, showStatus: false })
        try { if (device.gatt.connected) device.gatt.disconnect() } catch (_) {}
      }
    }
    const err = lastError || new Error('Unknown GATT connection failure')
    const missingService = err.name === 'NotFoundError'
    setBleStatus(missingService
      ? `${device.name || 'Device'} did not expose a supported heart-rate service or adapter characteristics during this connection.`
      : `Could not connect to ${device.name || 'device'} after 3 attempts: ${err.message}. Ensure phone/Python apps are disconnected, then power-cycle the watch if Windows kept a stale GATT session.`)
    throw err
  } finally {
    bleConnectInProgress = false
  }
}

$('hrBleScan').addEventListener('click', scanNearbyBleDevices)
$('hrBlePaired').addEventListener('click', refreshBleRememberedDevices)
$('hrBleCancel').addEventListener('click', async () => {
  await api.hrBleCancel()
  for (const option of Array.from($('hrBleDevices').options)) {
    if (option.dataset.source === 'nearby' && !bleBrowserDevices.has(option.value)) option.remove()
  }
  setBleStatus('Bluetooth scan cancelled.')
})
$('hrBleConnect').addEventListener('click', async () => {
  const id = $('hrBleDevices').value
  if (!id) return setBleStatus('Select a BLE device first.')
  const remembered = bleBrowserDevices.get(id)
  const cached = bleCachedDevices.get(id)
  try {
    if (remembered) await connectBleHeartRateDevice(remembered)
    else if (cached) {
      // requestDevice must remain directly attached to this click. Main uses the
      // AppData cache to select the matching watch as soon as it appears.
      api.hrBlePrepareReconnect(cached)
      setBleStatus(`Looking for cached device ${cached.name || cached.id}...`)
      const device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: BLE_OPTIONAL_SERVICES
      })
      bleBrowserDevices.set(device.id, device)
      addBleDeviceOption(device, 'remembered')
      await connectBleHeartRateDevice(device)
    }
    else if (!await api.hrBleSelect(id)) setBleStatus('That scan result expired. Scan again.')
  } catch (err) {
    bleLog('cached-or-selected-connect-error', { name: err.name, message: err.message, id })
    if (err.name === 'NotFoundError') setBleStatus('Cached BLE device was not found. Turn it on, keep it nearby, and try again.')
  }
})
$('hrBleDisconnect').addEventListener('click', disconnectBleHeartRateDevice)
$('hrBleDebug').addEventListener('click', () => api.hrBleOpenDebug())
$('hrBleAutoReconnect').addEventListener('change', async e => {
  await api.saveSetting('hrBleAutoReconnect', e.target.checked)
  bleLog('auto-reconnect-changed', { enabled: e.target.checked })
  if (!e.target.checked) clearBleReconnectTimer()
  else if (!bleConnectedDevice && bleLastDevice) scheduleBleReconnect('auto-reconnect enabled')
})
$('hrGmansAutomatic').addEventListener('change', async e => {
  const intervalMinutes = Math.max(1, Math.min(255, Number($('hrGmansAutoInterval').value) || 5))
  await api.saveSetting('hrGmansAutomatic', { enabled: e.target.checked, intervalMinutes })
  if (bleProtocol !== 'gmans') {
    setBleStatus(`GMANS automatic heart rate will be ${e.target.checked ? 'enabled' : 'disabled'} the next time the watch connects.`)
    return
  }
  try {
    await configureGmansAutomaticHeartRate(e.target.checked)
  } catch (err) {
    bleLog('gmans-auto-heart-error', { name: err.name, message: err.message })
    setBleStatus(`Could not configure GMANS automatic heart rate: ${err.message}`)
  }
})
$('hrGmansAutoInterval').addEventListener('change', async e => {
  const intervalMinutes = Math.max(1, Math.min(255, Number(e.target.value) || 5))
  e.target.value = intervalMinutes
  await api.saveSetting('hrGmansAutomatic', { enabled: $('hrGmansAutomatic').checked, intervalMinutes })
  if ($('hrGmansAutomatic').checked && bleProtocol === 'gmans') {
    try { await configureGmansAutomaticHeartRate(true) } catch (err) { setBleStatus(`Could not update GMANS interval: ${err.message}`) }
  }
})
$('hrGmansBackgroundWake').addEventListener('change', e => {
  api.saveSetting('hrGmansBackgroundWake', e.target.checked)
  bleLog('gmans-background-wake-changed', { enabled: e.target.checked })
})
document.addEventListener('visibilitychange', () => {
  bleLog('renderer-visibility', { state: document.visibilityState, connected: !!bleConnectedDevice, protocol: bleProtocol })
})

$('hrStart').addEventListener('click', async () => {
  const c = hrCfg()
  await api.saveSetting('pulsoidToken', c.token)
  await api.saveSetting('hrProvider', c.provider)
  await api.saveSetting('hyperate', { apiKey: c.apiKey, deviceId: c.deviceId })
  await api.saveSetting('hrDeviceBridge', { port: c.bridgePort, relayToPulsoid: c.relayToPulsoid, relayToken: c.relayToken })
  await api.saveSetting('hrOscProfiles', c.oscProfiles)
  try {
    const result = await api.hrStart(c)
    deviceProviderRunning = c.provider === 'device' && !!result?.ok
    if (result && result.ok === false) {
      setPill('hrState', false, '', 'offline')
      setText('hrSub', tl('Could not start receiver: {error}', { error: result.error }))
    } else if (c.provider === 'device') {
      setText('hrSub', tl('waiting at {address}', { address: result.endpoint }))
    }
  } catch (err) {
    setPill('hrState', false, '', 'offline')
    setText('hrSub', tl('Could not start heart rate: {error}', { error: err.message }))
  }
})
$('hrStop').addEventListener('click', async () => {
  await disconnectBleHeartRateDevice()
  await api.hrBleCancel()
  await api.hrStop()
  deviceProviderRunning = false
})
$('hrClear').addEventListener('click', async () => { await api.hrClearSessions(); renderHrSessions([]) })

function fmtDur (sec) { const m = Math.floor(sec / 60); const s = sec % 60; return `${m}m ${s}s` }
function renderHrSessions (list) {
  const el = $('hrSessions')
  if (!list || !list.length) { el.textContent = tl('No saved sessions yet.'); return }
  el.innerHTML = list.map(x => {
    const d = clockSync.format(new Date(x.startedAt), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    return `<div style="padding:2px 0">❤️ ${d} · ${fmtDur(x.durationSec)} · avg ${esc(x.avg)} · ${esc(x.min)}–${esc(x.max)} <span style="opacity:.55">(${esc(x.provider)})</span></div>`
  }).join('')
}
api.on('hr:sessions', renderHrSessions)

/* ---------------- avatar locker ---------------- */
let lockerVault = null
let lockerSelectedAvatarId = ''
let lockerBusy = false

function lockerMessage (message, error = false) {
  const el = $('lockerMessage')
  el.textContent = message
  el.style.color = error ? 'var(--bad)' : 'var(--muted)'
}

function lockerSelectedRecord () {
  return lockerVault?.avatars?.find(record => record.ownershipPackage.license.avatarId === lockerSelectedAvatarId) || null
}

function lockerCheckedGroups () {
  return [...document.querySelectorAll('#lockerGroups input[data-group-id]:checked')].map(input => input.dataset.groupId)
}

function renderLocker () {
  const vault = lockerVault
  const avatars = vault?.avatars || []
  setText('lockerOwnedCount', avatars.length)
  setText('lockerUnlockedCount', avatars.filter(record => record.unlockMode !== 'locked').length)
  setText('lockerOscSummary', vault ? `${vault.oscSettings.host}:${vault.oscSettings.port}` : '127.0.0.1:9000')
  setText('lockerDeviceId', vault?.deviceId || tl('loading'))
  if (vault) {
    $('lockerOscHost').value = vault.oscSettings.host
    $('lockerOscPort').value = vault.oscSettings.port
  }

  if (lockerSelectedAvatarId && !avatars.some(record => record.ownershipPackage.license.avatarId === lockerSelectedAvatarId)) lockerSelectedAvatarId = ''
  if (!lockerSelectedAvatarId && avatars.length) lockerSelectedAvatarId = avatars[0].ownershipPackage.license.avatarId

  const list = $('lockerAvatarList')
  list.replaceChildren()
  if (!avatars.length) {
    const empty = document.createElement('div')
    empty.className = 'section-note'
    empty.textContent = tl('No ownership packages imported.')
    list.appendChild(empty)
  }
  for (const record of avatars) {
    const license = record.ownershipPackage.license
    const button = document.createElement('button')
    button.type = 'button'
    button.className = `locker-avatar${license.avatarId === lockerSelectedAvatarId ? ' active' : ''}`
    const title = document.createElement('b')
    title.textContent = license.avatarName
    const meta = document.createElement('div')
    meta.className = 'meta'
    meta.textContent = `${license.creatorDisplayName} · ${record.unlockMode} · ${license.lockGroups.length} group(s)`
    button.append(title, meta)
    button.addEventListener('click', () => { lockerSelectedAvatarId = license.avatarId; renderLocker() })
    list.appendChild(button)
  }

  const selected = lockerSelectedRecord()
  $('lockerNoSelection').style.display = selected ? 'none' : ''
  $('lockerSelected').style.display = selected ? '' : 'none'
  if (!selected) return
  const license = selected.ownershipPackage.license
  setText('lockerAvatarName', license.avatarName)
  setText('lockerAvatarCreator', tl('Verified package by {name}', { name: license.creatorDisplayName }))
  setText('lockerAvatarId', license.avatarId)
  setText('lockerAvatarMode', selected.unlockMode)
  $('lockerAvatarMode').className = `pill ${selected.unlockMode === 'locked' ? 'off' : 'on'}`
  document.querySelectorAll('.locker-mode').forEach(button => button.classList.toggle('active', button.dataset.lockerMode === selected.unlockMode))

  const groups = $('lockerGroups')
  groups.replaceChildren()
  if (!license.lockGroups.length) {
    const empty = document.createElement('div')
    empty.className = 'section-note'
    empty.textContent = tl('This ownership package has no individual feature groups.')
    groups.appendChild(empty)
  }
  for (const group of license.lockGroups) {
    const label = document.createElement('label')
    label.className = 'locker-group'
    label.style.margin = '0'
    const text = document.createElement('span')
    const name = document.createElement('b')
    name.style.display = 'block'
    name.style.color = 'var(--text)'
    name.textContent = group.displayName
    const parameter = document.createElement('small')
    parameter.className = 'section-note'
    parameter.textContent = group.oscParameter
    text.append(name, parameter)
    const checkbox = document.createElement('input')
    checkbox.type = 'checkbox'
    checkbox.dataset.groupId = group.id
    checkbox.checked = selected.groupIds.includes(group.id)
    label.append(text, checkbox)
    groups.appendChild(label)
  }
}

async function runLocker (message, action) {
  if (lockerBusy) return
  lockerBusy = true
  lockerMessage(message)
  document.querySelectorAll('#avatarlocker button').forEach(button => { button.disabled = true })
  try {
    const result = await action()
    if (result?.avatars) lockerVault = result
    renderLocker()
    lockerMessage('Avatar Locker is ready.')
    return result
  } catch (err) {
    lockerMessage(err.message || String(err), true)
    return null
  } finally {
    lockerBusy = false
    document.querySelectorAll('#avatarlocker button').forEach(button => { button.disabled = false })
  }
}

async function loadLocker () {
  await runLocker('Loading encrypted vault...', () => api.lockerGetState())
  try {
    const legacy = await api.lockerLegacyStatus()
    $('lockerLegacy').style.display = legacy.available ? '' : 'none'
  } catch (_) {}
}

document.querySelector('[data-tab="avatarlocker"]').addEventListener('click', loadLocker)
$('lockerRefresh').addEventListener('click', loadLocker)
$('lockerImport').addEventListener('click', () => runLocker('Importing and verifying ownership package...', () => api.lockerImportOwnership()))
$('lockerLegacy').addEventListener('click', () => runLocker('Importing the original NekoAvatarLocker vault...', () => api.lockerImportLegacyVault()))
$('lockerFolder').addEventListener('click', () => api.lockerOpenUserData())
$('lockerSign').addEventListener('click', async () => {
  const result = await runLocker('Signing ownership template...', () => api.lockerSignOwnershipTemplate())
  if (result?.outputPath) lockerMessage(`Signed ${result.avatarName}: ${result.outputPath}`)
})
$('lockerExport').addEventListener('click', () => {
  if (lockerSelectedAvatarId) runLocker('Exporting ownership package...', () => api.lockerExportOwnership(lockerSelectedAvatarId))
})
document.querySelectorAll('.locker-mode').forEach(button => button.addEventListener('click', () => {
  if (!lockerSelectedAvatarId) return
  const mode = button.dataset.lockerMode
  const groups = mode === 'partial' ? lockerCheckedGroups() : []
  runLocker(`Sending ${mode} state to VRChat...`, () => api.lockerSetUnlock(lockerSelectedAvatarId, mode, groups))
}))
$('lockerSendPartial').addEventListener('click', () => {
  if (lockerSelectedAvatarId) runLocker('Sending selected feature groups...', () => api.lockerSetUnlock(lockerSelectedAvatarId, 'partial', lockerCheckedGroups()))
})
$('lockerSaveOsc').addEventListener('click', () => runLocker('Saving OSC target...', () => api.lockerUpdateOscSettings({ host: $('lockerOscHost').value, port: Number($('lockerOscPort').value) })))
$('lockerReset').addEventListener('click', () => {
  if (window.confirm(tl('Remove every imported ownership package from the local Avatar Locker vault?'))) runLocker('Clearing Avatar Locker vault...', () => api.lockerResetVault())
})

api.on('window:update', s => {
  setText('winOut', `${s.app || ''}${s.title ? ' - ' + s.title : ''}`)
  composer.update({ window: s.title, windowApp: s.app })
})
$('enableWindow').addEventListener('change', e => { setPill('winState', e.target.checked, 'on'); e.target.checked ? api.windowStart() : api.windowStop(); api.saveSetting('windowEnabled', e.target.checked) })
$('winShowTitle').addEventListener('change', e => { composer.setWindowShowTitle(e.target.checked); api.saveSetting('windowShowTitle', e.target.checked); updatePreview() })

// ToNSaveManager (Terrors of Nowhere)
function tonPortVal () { const p = parseInt($('tonPort') && $('tonPort').value, 10); return Number.isFinite(p) && p > 0 ? p : 11398 }
let tonStarted = false // whether the WS has been asked to connect (module auto-retries until connected)
function tonEnsureConnected () { if (!tonStarted) { tonStarted = true; api.tonStart({ port: tonPortVal() }) } }
let tonLastPlayerLoad = 0
function tonThrottledPlayer () { const t = Date.now(); if (t - tonLastPlayerLoad < 4000) return; tonLastPlayerLoad = t; loadTonPlayer() }

// Local milestone achievements derived from the lifetime stats ToNSaveManager
// reports (it has no native achievement feed). Each unlocks when its stat crosses
// the goal; lifetime stats only ever go up, so unlocks are permanent.
const TON_ACHIEVEMENTS = [
  { icon: '🩸', name: 'First Steps', desc: 'Play your first round', val: s => s.rounds, goal: 1 },
  { icon: '🎯', name: 'Getting the Hang', desc: 'Play 10 rounds', val: s => s.rounds, goal: 10 },
  { icon: '💯', name: 'Centurion', desc: 'Play 100 rounds', val: s => s.rounds, goal: 100 },
  { icon: '🏆', name: 'Veteran', desc: 'Play 500 rounds', val: s => s.rounds, goal: 500 },
  { icon: '🛡️', name: 'Survivor', desc: 'Survive 10 rounds', val: s => s.survivals, goal: 10 },
  { icon: '🛡️', name: 'Hardened', desc: 'Survive 50 rounds', val: s => s.survivals, goal: 50 },
  { icon: '👑', name: 'Untouchable', desc: 'Survive 100 rounds', val: s => s.survivals, goal: 100 },
  { icon: '☠️', name: 'It Happens', desc: 'Die for the first time', val: s => s.deaths, goal: 1 },
  { icon: '💀', name: 'Pain Tolerance', desc: 'Die 50 times', val: s => s.deaths, goal: 50 },
  { icon: '🤕', name: 'Damage Sponge', desc: 'Take 10,000 damage', val: s => s.damageTaken, goal: 10000 },
  { icon: '🧱', name: 'Iron Will', desc: 'Take 50,000 damage', val: s => s.damageTaken, goal: 50000 },
  { icon: '👊', name: 'Stunner', desc: 'Stun terrors 10 times', val: s => s.stunsAll, goal: 10 },
  { icon: '💥', name: 'Stun Master', desc: 'Stun terrors 50 times', val: s => s.stunsAll, goal: 50 },
  { icon: '🥇', name: 'Combo King', desc: 'Stun 5+ in a single round', val: s => s.topStunsAll, goal: 5 },
  { icon: '🌗', name: 'Coin Flip', desc: '50% survival rate (20+ rounds)', val: s => (s.rounds >= 20 ? Math.round((s.survivals / s.rounds) * 100) : 0), goal: 50 }
]
let tonUnlockedSeen = null // Set of names already unlocked, to detect fresh unlocks

function renderTonStats (s) {
  const el = $('tonStatsGrid'); if (!el) return
  const wr = s.rounds ? Math.round((s.survivals / s.rounds) * 100) + '%' : ' - '
  const rows = [
    ['Rounds', (s.rounds || 0).toLocaleString()], ['Survivals', (s.survivals || 0).toLocaleString()],
    ['Deaths', (s.deaths || 0).toLocaleString()], ['Win rate', wr],
    ['Damage taken', (s.damageTaken || 0).toLocaleString()], ['Stuns', (s.stunsAll || 0).toLocaleString()],
    ['Best stuns/round', (s.topStunsAll || 0).toLocaleString()],
    ['This session', `${s.sessionSurvivals || 0}/${s.sessionRounds || 0} survived · ${s.sessionStuns || 0} stuns`]
  ]
  el.innerHTML = rows.map(([k, v]) =>
    `<div style="display:flex;justify-content:space-between;gap:8px;padding:3px 0"><span class="muted">${k}</span><b>${esc(v)}</b></div>`
  ).join('')
}

function renderTonAchievements (s) {
  const el = $('tonAchievements'); if (!el) return
  const computed = TON_ACHIEVEMENTS.map(a => {
    const v = a.val(s) || 0
    return { ...a, value: v, unlocked: v >= a.goal, pct: Math.min(100, Math.round((v / a.goal) * 100)) }
  })
  const done = computed.filter(a => a.unlocked).length
  // Detect freshly-unlocked achievements after the first render of a session.
  const nowSet = new Set(computed.filter(a => a.unlocked).map(a => a.name))
  if (tonUnlockedSeen) {
    computed.filter(a => a.unlocked && !tonUnlockedSeen.has(a.name))
      .forEach(a => setText('tonOut', tl('🏆 Achievement unlocked: {name}!', { name: `${a.icon} ${a.name}` })))
  }
  tonUnlockedSeen = nowSet
  const badge = a => {
    const title = `${a.desc} (${a.value.toLocaleString()}/${a.goal.toLocaleString()})`
    const style = a.unlocked
      ? 'background:var(--accent,#7c5cff);color:#fff;border:1px solid transparent'
      : 'opacity:.55;border:1px solid var(--line,#333);background:transparent'
    const label = a.unlocked ? `✓ ${a.icon} ${a.name}` : `🔒 ${a.icon} ${a.name} · ${a.pct}%`
    return `<span title="${esc(title)}" style="display:inline-block;padding:3px 8px;border-radius:10px;font-size:.72rem;margin:3px 4px 0 0;${style}">${esc(label)}</span>`
  }
  const unlocked = computed.filter(a => a.unlocked)
  const locked = computed.filter(a => !a.unlocked)
  const section = (heading, list) => list.length
    ? `<div class="muted" style="font-size:.72rem;margin:8px 0 2px">${heading}</div>${list.map(badge).join('')}`
    : ''
  el.innerHTML =
    `<div class="muted" style="font-size:.74rem;margin-bottom:2px">Achievements · ${done}/${TON_ACHIEVEMENTS.length} unlocked</div>` +
    section(`✓ Unlocked (${unlocked.length})`, unlocked) +
    section(`🔒 Locked (${locked.length})`, locked)
}

api.on('ton:update', s => {
  setPill('tonState', s.connected, s.roundActive ? 'in round' : 'connected', s.error ? 'error' : 'offline')
  if (s.connected) {
    const live = s.roundActive ? `${[s.roundType, s.terror].filter(Boolean).join(' · ') || 'Round'} · ${s.alive ? 'Alive' : 'Dead'}` : 'In lobby'
    setText('tonOut', `${live} · 👥 ${s.players} · ${s.survivals}/${s.rounds} survived · ☠ ${s.deaths}`)
  } else {
    setText('tonOut', s.error || tl('Waiting for ToNSaveManager… (enable its WebSocket API)'))
  }
  renderTonStats(s)
  renderTonAchievements(s)
  composer.update({
    tonConnected: !!s.connected, tonRoundActive: !!s.roundActive,
    tonRound: s.roundType || '', tonTerror: s.terror || '', tonMap: s.map || '',
    tonAlive: !!s.alive, tonPlayers: s.players || 0,
    tonRounds: s.rounds || 0, tonDeaths: s.deaths || 0, tonSurvivals: s.survivals || 0,
    tonDamage: s.damageTaken || 0, tonStuns: s.stunsAll || 0
  })
  // Terrors tab live connection status + rolling updates
  setPill('tonConnState', s.connected, s.roundActive ? 'in round' : 'connected', 'retrying…')
  setText('tonLiveInfo', s.connected
    ? (s.roundActive
        ? `🟢 Connected · ${[s.roundType, s.terror].filter(Boolean).join(' · ') || 'Round'} · ${s.alive ? 'Alive' : 'Dead'} · 👥 ${s.players} @ ${s.map || '?'}`
        : `🟢 Connected · In lobby${s.map ? ' · ' + s.map : ''} · 👥 ${s.players}`)
    : `🔴 Not connected${s.error ? ' - ' + s.error : ''} · retrying every 5s…`)
  if (s.connected) tonThrottledPlayer() // refresh stats/encounters/✓ markers live
})
$('enableTon').addEventListener('change', e => {
  setPill('tonState', e.target.checked, 'on') // ton:update will refine to connected / in round
  tonStarted = e.target.checked
  e.target.checked ? api.tonStart({ port: tonPortVal() }) : api.tonStop()
  api.saveSetting('tonEnabled', e.target.checked)
})
if ($('tonPort')) $('tonPort').addEventListener('change', e => {
  api.saveSetting('tonPort', tonPortVal())
  if ($('enableTon').checked) api.tonStart({ port: tonPortVal() }) // reconnect on the new port
})

/* ---------------- ToN Reference tab (fully native — renders from the offline cache) ---------------- */
const tonEsc = escapeHtml
let tonCacheData = null
let tonCat = 'achievements'
let tonFilter = 'all' // 'all' | 'unlocked' | 'locked'
let tonSeenData = { terrors: [], maps: [] }
// Unlock state per category (Sets hold both exact + lowercased names for matching).
let tonUnlock = { achievements: new Set(), items: new Set(), rounds: new Set(), terrors: new Set(), locations: new Set() }
const tonToSet = arr => { const s = new Set(); (arr || []).forEach(x => { s.add(x); s.add(String(x).toLowerCase()) }); return s }
const tonIsUnlocked = (cat, name) => { const s = tonUnlock[cat]; return !!s && (s.has(name) || s.has(String(name).toLowerCase())) }
// Locked/unlocked filter — true when an entry should be shown for the current filter.
const tonPassesFilter = (cat, name) => tonFilter === 'all' || (tonFilter === 'unlocked' ? tonIsUnlocked(cat, name) : !tonIsUnlocked(cat, name))

// Local cached icon (downloaded) with the remote URL as fallback; grayed when locked.
function tonImg (e, unlocked, size) {
  const remote = safeImageUrl(e.img)
  let src = remote
  if (e.icon && tonCacheData && tonCacheData.iconDir) src = 'file:///' + (tonCacheData.iconDir + '/' + e.icon).replace(/\\/g, '/').replace(/^\/+/, '')
  const filter = unlocked ? '' : 'filter:grayscale(1) brightness(.45);'
  return `<img src="${tonEsc(src)}" data-remote="${tonEsc(remote)}" data-fallback="hide" loading="lazy" decoding="async"
     style="width:${size}px;height:${size}px;border-radius:8px;object-fit:cover;flex:0 0 auto;${filter}"/>`
}
function tonSwatch (colors, unlocked) {
  const candidate = unlocked ? ((colors && colors[0]) || '#7c5cff') : '#555'
  const c = /^#[0-9a-f]{3,8}$/i.test(String(candidate)) ? candidate : '#7c5cff'
  return `<span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${c};flex:0 0 auto"></span>`
}

function renderTonBoard () {
  const board = $('tonBoard'); if (!board) return
  const d = tonCacheData || {}
  const q = ($('tonSearch') ? $('tonSearch').value : '').trim().toLowerCase()
  const all = d[tonCat] || []
  const total = all.length
  const unlockedTotal = all.filter(e => tonIsUnlocked(tonCat, e.name)).length
  const rowOpen = (key, extra, title) => `<div class="tonItem" data-cat="${tonCat}" data-key="${tonEsc(key)}"${title ? ` title="${tonEsc(title)}"` : ''} style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line,#222);cursor:pointer;${extra || ''}">`
  let html = ''
  let shown = 0
  if (tonCat === 'achievements') {
    const list = all.filter(a => tonPassesFilter('achievements', a.name) && (!q || `${a.name} ${a.unlock} ${a.flavor}`.toLowerCase().includes(q)))
    shown = list.length
    html = list.map(a => {
      const u = tonIsUnlocked('achievements', a.name)
      return rowOpen(a.name, u ? '' : 'opacity:.85', a.tip) +
        `${tonImg(a, u, 40)}
         <div style="min-width:0;flex:1"><b style="font-size:.82rem">${u ? '✓ ' : '🔒 '}${tonEsc(a.name)}</b>
         <div class="muted" style="font-size:.74rem"><b>How to unlock:</b> ${tonEsc(a.unlock || a.flavor || ' - ')}</div></div></div>`
    }).join('')
  } else if (tonCat === 'terrors') {
    const list = all.filter(t => tonPassesFilter('terrors', t.name) && (!q || t.name.toLowerCase().includes(q)))
    shown = list.length
    html = '<div style="display:flex;flex-wrap:wrap;gap:8px">' + list.map(t => {
      const u = tonIsUnlocked('terrors', t.name)
      return `<div class="tonItem" data-cat="terrors" data-key="${tonEsc(t.name)}" title="${tonEsc(t.name)}${u ? ' (encountered - click to toggle)' : ' (click if you have met it)'}" style="width:80px;text-align:center;cursor:pointer;${u ? '' : 'opacity:.65'}">
        ${tonImg(t, u, 64).replace('border-radius:8px;', `border-radius:8px;border:1px solid ${u ? 'var(--accent,#7c5cff)' : 'var(--line,#333)'};`)}
        <div style="font-size:.68rem;margin-top:2px">${u ? '✓ ' : '🔒 '}${tonEsc(t.name)}</div></div>`
    }).join('') + '</div>'
  } else if (tonCat === 'items') {
    const list = all.filter(i => tonPassesFilter('items', i.name) && (!q || `${i.name} ${i.type}`.toLowerCase().includes(q)))
    shown = list.length
    html = list.map(i => {
      const u = tonIsUnlocked('items', i.name)
      return rowOpen(i.name, u ? '' : 'opacity:.7') + `<span style="flex:0 0 auto">${u ? '✓' : '🔒'}</span><b style="font-size:.82rem;flex:1">${tonEsc(i.name)}</b><span class="pill" style="font-size:.68rem">${tonEsc(i.type)}</span></div>`
    }).join('')
  } else if (tonCat === 'locations') {
    const list = all.filter(l => tonPassesFilter('locations', l.name) && (!q || l.name.toLowerCase().includes(q)))
    shown = list.length
    html = list.map(l => {
      const u = tonIsUnlocked('locations', l.name)
      return rowOpen(l.name, u ? '' : 'opacity:.7') + `${tonSwatch(l.colors, u)}<b style="font-size:.82rem;flex:1">${u ? '✓ ' : '🔒 '}${tonEsc(l.name)}</b>${u ? '<span class="pill" style="font-size:.68rem">visited</span>' : ''}</div>`
    }).join('')
  } else if (tonCat === 'rounds') {
    const list = all.filter(r => tonPassesFilter('rounds', r.name) && (!q || r.name.toLowerCase().includes(q)))
    shown = list.length
    html = list.map(r => {
      const u = tonIsUnlocked('rounds', r.name)
      return rowOpen(r.name, u ? '' : 'opacity:.7') + `${tonSwatch(r.colors, u)}<b style="font-size:.82rem">${u ? '✓ ' : '🔒 '}${tonEsc(r.name)}</b></div>`
    }).join('')
  }
  const filtered = tonFilter !== 'all' || q
  const header = `<div class="muted" style="font-size:.72rem;margin-bottom:6px">${unlockedTotal}/${total} unlocked${filtered ? ` · showing ${shown}` : ''} · click an entry to toggle ${tonCat === 'terrors' || tonCat === 'locations' ? '(auto-marked from live play)' : ''}</div>`
  board.innerHTML = header + (html || '<div class="muted">No matches.</div>')
}

async function loadTonUnlocks () {
  const u = await api.tonUnlocks()
  tonUnlock = { achievements: tonToSet(u.achievements), items: tonToSet(u.items), rounds: tonToSet(u.rounds), terrors: tonToSet(u.terrors), locations: tonToSet(u.locations) }
}

async function loadTonCache () {
  tonCacheData = await api.tonData()
  await loadTonUnlocks()
  const d = tonCacheData || {}
  const counts = `${(d.achievements || []).length} ach · ${(d.terrors || []).length} terrors · ${(d.items || []).length} items · ${(d.locations || []).length} maps · ${(d.rounds || []).length} rounds`
  setPill('tonCacheState', (d.achievements || []).length > 0, 'cached')
  const when = d.fetchedAt ? clockSync.formatDateTime(new Date(d.fetchedAt)) : 'never'
  setText('tonCacheInfo', `${counts} · updated ${when}`)
  renderTonBoard()
}

async function loadTonRoundHistory () {
  const rows = await api.tonHistory(200)
  const el = $('tonRoundHistory'); if (!el) return
  if (!rows.length) { el.textContent = tl('No rounds recorded yet.'); return }
  el.innerHTML = rows.map(r => {
    const res = r.result === 'Survived' ? '✅' : (r.result === 'Died' ? '☠' : '·')
    return `<div style="display:flex;justify-content:space-between;gap:8px;padding:3px 0;border-bottom:1px solid var(--line,#222)">
      <span>${res} ${tonEsc(r.roundType || 'Round')}${r.terror ? ' · ' + tonEsc(r.terror) : ''}</span>
      <span class="muted">${tonEsc(r.map || '')} · ${clockSync.formatDate(new Date(r.ts))}</span></div>`
  }).join('')
}

async function loadTonPlayer () {
  const s = await api.tonGet()
  tonSeenData = await api.tonSeen()
  const wr = s.rounds ? Math.round((s.survivals / s.rounds) * 100) + '%' : ' - '
  setText('tonPlayerStats', `Rounds ${s.rounds || 0} · Survived ${s.survivals || 0} (${wr}) · Deaths ${s.deaths || 0} · Stuns ${s.stunsAll || 0} · Damage ${(s.damageTaken || 0).toLocaleString()}`)
  const terrors = tonSeenData.terrors || []
  const total = tonCacheData ? (tonCacheData.terrors || []).length : 0
  $('tonEncounters').innerHTML =
    `<div class="muted" style="font-size:.78rem;margin-bottom:4px">👹 Terrors encountered: ${terrors.length}${total ? '/' + total : ''} · 🗺 Maps seen: ${(tonSeenData.maps || []).length}</div>` +
    terrors.map(t => `<span class="pill" style="margin:2px">${tonEsc(t)}</span>`).join('')
  if (tonCat === 'terrors' || tonCat === 'locations') { await loadTonUnlocks(); renderTonBoard() } // refresh ✓ markers
  loadTonRoundHistory()
}

// Click an entry to toggle its unlocked state (persisted); grayscale ↔ colour.
if ($('tonBoard')) $('tonBoard').addEventListener('click', async ev => {
  const el = ev.target.closest('.tonItem'); if (!el) return
  const cat = el.dataset.cat
  const key = el.dataset.key
  const now = await api.tonToggleUnlock(cat, key)
  const s = tonUnlock[cat]
  if (now) { s.add(key); s.add(key.toLowerCase()) } else { s.delete(key); s.delete(key.toLowerCase()) }
  renderTonBoard()
  if (cat === 'terrors' || cat === 'locations') loadTonPlayer() // keep encounter counts in sync
})

document.querySelectorAll('#tonref .tonCat').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('#tonref .tonCat').forEach(x => x.classList.remove('active'))
  b.classList.add('active')
  tonCat = b.dataset.toncat
  renderTonBoard()
}))
document.querySelectorAll('#tonref .tonFilter').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('#tonref .tonFilter').forEach(x => x.classList.remove('active'))
  b.classList.add('active')
  tonFilter = b.dataset.tonfilter
  renderTonBoard()
}))
if ($('tonSearch')) $('tonSearch').addEventListener('input', debounce(renderTonBoard, 150))
if ($('tonRefresh')) $('tonRefresh').addEventListener('click', async () => {
  setText('tonCacheInfo', tl('Updating cached data…'))
  try { await api.tonDataRefresh(); await loadTonCache() } catch (_) { setText('tonCacheInfo', tl('Update failed (offline?)')) }
})
if ($('tonResetAll')) $('tonResetAll').addEventListener('click', async () => {
  const ok = await confirmDialog(tl('Reset all ToN data? This clears every board unlock, all terrors/maps seen, and your round history. Save-code backups are kept (use the Save backups “Clear” button for those). This cannot be undone.'))
  if (!ok) return
  const r = await api.tonResetAll()
  if (r && r.ok) {
    await loadTonUnlocks()
    renderTonBoard()
    loadTonPlayer()
    loadTonRoundHistory()
    setText('tonCacheInfo', tl('🗑 Reset done · cleared unlocks, seen & {n} round(s) of history', { n: r.rounds }) + (r.cloudOff ? ' · ' + tl('Cloud sync for Terrors is now off, so your cloud copy stays.') : ''))
    refreshTonCloud()
  }
})
if ($('tonExport')) $('tonExport').addEventListener('click', async () => { const r = await api.tonExport(); if (r && r.ok) setText('tonCacheInfo', tl('Exported to ') + r.path) })
if ($('tonImport')) $('tonImport').addEventListener('click', async () => { const r = await api.tonImport(); if (r && r.ok) { setText('tonCacheInfo', tl('Imported · {n} terrors seen', { n: r.terrors })); loadTonPlayer() } })

api.on('ton:round', () => { loadTonRoundHistory(); loadTonPlayer() })

// Achievements auto-decoded from a captured save code (log or ToNSaveManager) — refresh the board.
api.on('ton:unlocksUpdated', async s => {
  await loadTonUnlocks()
  if (tonCat === 'achievements') renderTonBoard()
  setText('tonCacheInfo', tl('🏆 {n} achievement(s) marked from your latest save', { n: (s && s.added) || 0 }))
})

// Live achievement unlock from the game (WS TRACKER event) — light it up instantly.
api.on('ton:achievement', name => {
  tonUnlock.achievements.add(name); tonUnlock.achievements.add(String(name).toLowerCase())
  if (tonCat === 'achievements') renderTonBoard()
  setText('tonOut', `🏆 Achievement unlocked: ${name}!`)
  setText('tonCacheInfo', tl('🏆 Unlocked: {name}', { name }))
})

// Save backups — dated copies of the in-game save code (captured from the WS).
async function loadTonSaves () {
  const list = await api.tonSaves()
  const el = $('tonSavesList'); if (!el) return
  setPill('tonSaveState', list.length > 0, `${list.length} saved`)
  if (!list.length) { el.textContent = tl('No saves captured yet - they appear when the game saves, or paste one above to import.'); return }
  el.innerHTML = list.map(s => `<div class="tonSaveRow" data-ts="${s.ts}" title="Tap anywhere to copy this code" style="display:flex;justify-content:space-between;gap:8px;align-items:center;padding:8px;margin:4px 0;border:1px solid var(--line,#333);border-radius:8px;cursor:pointer">
      <span>💾 ${clockSync.formatDateTime(new Date(s.ts))} <span class="muted">· ${s.length} chars</span></span>
      <button class="btn tonSaveCopy" style="padding:4px 14px;font-size:.74rem;flex:none">Copy</button></div>`).join('')
}
// Tap anywhere on a backup row to copy its code to the clipboard (VR-friendly — no
// need to highlight the text).
if ($('tonSavesList')) $('tonSavesList').addEventListener('click', async ev => {
  const row = ev.target.closest('.tonSaveRow'); if (!row) return
  const code = await api.tonSaveCode(Number(row.dataset.ts))
  if (!code) return
  await api.clipboardWrite(code)
  const btn = row.querySelector('.tonSaveCopy')
  if (btn) { btn.textContent = tl('Copied ✓'); setTimeout(() => { btn.textContent = tl('Copy') }, 1500) }
})
if ($('tonSavesClear')) $('tonSavesClear').addEventListener('click', async () => { await api.tonSavesClear(); loadTonSaves() })
api.on('ton:save', s => { loadTonSaves(); setText('tonCacheInfo', s.caughtUp ? tl('💾 Backed up {n} earlier save code(s) from this session\'s VRChat log', { n: s.caughtUp }) : tl('💾 Save backed up · {time}', { time: clockSync.formatTime(new Date(s.ts), { hour: 'numeric', minute: '2-digit', second: '2-digit' }) })) })

// Switch the board to the achievements view so freshly-applied unlocks are visible.
function tonShowAchievements () {
  document.querySelectorAll('#tonref .tonCat').forEach(x => x.classList.toggle('active', x.dataset.toncat === 'achievements'))
  tonCat = 'achievements'
  renderTonBoard()
}

// Import a pasted save code — then AUTOMATICALLY decode it and mark your achievements
// on the board. One click does everything; the technical tools below are optional.
if ($('tonSaveImportBtn')) $('tonSaveImportBtn').addEventListener('click', async () => {
  const code = ($('tonSaveImport') ? $('tonSaveImport').value : '').trim()
  const msg = $('tonSaveImportMsg')
  if (!code) { if (msg) msg.textContent = tl('Paste a code first.'); return }
  if (msg) msg.textContent = tl('Reading save…')
  const r = await api.tonSaveImport(code)
  if (!r || !r.ok) { if (msg) msg.textContent = `✗ ${(r && r.error) || tl('not a valid save code')}`; return }
  if ($('tonSaveImport')) $('tonSaveImport').value = ''
  loadTonSaves()
  // Auto-decode the achievements from the pasted code and apply matched ones.
  const dec = await api.tonDecodeUnlocks({ code })
  if (!dec || !dec.ok) {
    if (msg) msg.textContent = tl('✓ Saved ({n} chars), but couldn\'t read achievements.', { n: r.length })
    return
  }
  let added = 0
  if (dec.matched && dec.matched.length) {
    const ap = await api.tonApplyUnlocks({ names: dec.matched })
    added = (ap && ap.added) || 0
    await loadTonUnlocks()
    tonShowAchievements()
  }
  const who = dec.name ? ` from ${dec.name}` : ''
  if (msg) msg.textContent = `✓ Imported${who} - ${dec.unlockedCount}/${dec.total} achievements, ${added} newly added to your board.`
})

// Catch up the lifetime-stat milestone achievements from the latest ToNSaveManager stats.
if ($('tonStatsCatchup')) $('tonStatsCatchup').addEventListener('click', async () => {
  const s = await api.tonGet()
  renderTonStats(s)
  renderTonAchievements(s)
  const done = TON_ACHIEVEMENTS.filter(a => (a.val(s) || 0) >= a.goal).length
  const msg = $('tonStatsCatchupMsg')
  if (msg) {
    msg.textContent = (s.connected || s.rounds)
      ? `✓ ${done}/${TON_ACHIEVEMENTS.length} milestones from lifetime stats`
      : 'No stats yet - connect ToNSaveManager, or play a round so the game writes a save code'
  }
})

// Manage the ToNSaveManager app (download / run / stop / update in the background).
async function loadTonMgr () {
  const s = await api.tonMgrStatus()
  const label = !s.installed ? 'not installed' : (s.running ? 'running' : 'stopped')
  setPill('tonMgrState', s.installed && s.running, label, label)
}
function tonMgrBusy (id, txt) { const b = $(id); if (b) { b.disabled = true; b.dataset.t = b.textContent; b.textContent = txt } }
function tonMgrDone (id) { const b = $(id); if (b) { b.disabled = false; if (b.dataset.t) b.textContent = b.dataset.t } }
if ($('tonMgrInstall')) $('tonMgrInstall').addEventListener('click', async () => { tonMgrBusy('tonMgrInstall', 'Downloading…'); const r = await api.tonMgrInstall(); tonMgrDone('tonMgrInstall'); setText('tonCacheInfo', r.ok ? tl('✅ ToNSaveManager installed') : tl('Install failed: ') + r.error); loadTonMgr() })
if ($('tonMgrUpdate')) $('tonMgrUpdate').addEventListener('click', async () => { tonMgrBusy('tonMgrUpdate', 'Updating…'); const r = await api.tonMgrUpdate(); tonMgrDone('tonMgrUpdate'); setText('tonCacheInfo', r.ok ? tl('✅ ToNSaveManager updated') : tl('Update failed: ') + r.error); loadTonMgr() })
if ($('tonMgrStart')) $('tonMgrStart').addEventListener('click', async () => { const r = await api.tonMgrStart(); setText('tonCacheInfo', r.ok ? tl('▶ ToNSaveManager started') : tl('Start failed: ') + r.error); setTimeout(loadTonMgr, 1500); setTimeout(tonEnsureConnected, 2500) })
if ($('tonMgrStop')) $('tonMgrStop').addEventListener('click', async () => { await api.tonMgrStop(); setText('tonCacheInfo', tl('■ ToNSaveManager stopped')); setTimeout(loadTonMgr, 800) })
if ($('tonMgrAuto')) $('tonMgrAuto').addEventListener('change', e => api.tonMgrSetAuto(e.target.checked))
api.on('tonmgr:status', () => loadTonMgr())

// ToN alerts (vrnotications: VR overlay ↔ Windows toast)
async function loadTonNotify () {
  const c = await api.tonNotifyGet()
  if ($('tonNotify')) $('tonNotify').checked = !!c.enabled
  if ($('tonNotifyTerrors')) $('tonNotifyTerrors').checked = !!c.terrors
  if ($('tonNotifyMode')) $('tonNotifyMode').value = c.mode || 'auto'
  api.tonNotifyDetect().then(d => { if ($('tonNotifyDetect')) setText('tonNotifyDetect', `detected: ${d.xsoverlay ? 'XSOverlay ' : ''}${d.ovrtoolkit ? 'OVRToolkit ' : ''}${d.steamvr ? 'SteamVR' : ''}`.trim() || 'detected: desktop (no VR)') })
}
function saveTonNotify () { api.tonNotifySet({ enabled: $('tonNotify').checked, terrors: $('tonNotifyTerrors').checked, mode: $('tonNotifyMode').value }) }
if ($('tonNotify')) $('tonNotify').addEventListener('change', saveTonNotify)
if ($('tonNotifyTerrors')) $('tonNotifyTerrors').addEventListener('change', saveTonNotify)
if ($('tonNotifyMode')) $('tonNotifyMode').addEventListener('change', saveTonNotify)
if ($('tonNotifyTest')) $('tonNotifyTest').addEventListener('click', async () => { const b = $('tonNotifyTest'); b.textContent = tl('Sent ✓'); await api.tonNotifyTest(); setTimeout(() => { b.textContent = tl('Test') }, 1500) })

const tonRefBtn = document.querySelector('[data-tab="tonref"]')
if (tonRefBtn) tonRefBtn.addEventListener('click', () => {
  tonEnsureConnected() // auto-connect the WS when viewing Terrors; module retries until connected
  loadTonCache(); loadTonPlayer(); loadTonSaves(); loadTonMgr(); loadTonNotify()
  api.tonMgrGetAuto().then(v => { if ($('tonMgrAuto')) $('tonMgrAuto').checked = !!v })
})

api.on('vr:update', s => {
  setPill('vrState', s.available, 'on')
  const label = { hmd: 'Headset', left: 'Left hand', right: 'Right hand', controller: 'Controller', tracker: 'Tracker' }
  const devices = s.devices || []
  const gear = devices.filter(d => typeof d.battery === 'number')
  const stations = devices.filter(d => d.role === 'base-station').length
  const lost = devices.filter(d => d.tracked === false && d.role !== 'base-station')
  const hmd = devices.find(d => d.role === 'hmd')
  const extra = [
    hmd && typeof hmd.proximity === 'boolean' ? (hmd.proximity ? 'Headset on' : 'Headset off your head') : '',
    stations ? `${stations} base station${stations === 1 ? '' : 's'}` : '',
    lost.length ? `Not tracked: ${lost.map(d => label[d.role] || d.name || 'Device').join(', ')}` : ''
  ].filter(Boolean).map(t => `\n${t}`).join('')
  setText('vrOut', !s.available
    ? `No VR devices - needs a VR headset + SteamVR running. ${s.reason || ''}`
    : (gear.length ? gear.map(d => `${label[d.role] || d.name || 'Device'}: ${Math.round(d.battery * 100)}%${d.charging ? ' ⚡' : ''}`).join(' · ') : 'SteamVR is running, but no device reports a battery.') + extra)
})
$('vrOut').style.whiteSpace = 'pre-line'
Promise.all([api.getSetting('vrBatteryWarn', true), api.getSetting('vrBatteryLevel', 20)]).then(([on, level]) => {
  $('vrBatteryWarn').checked = on !== false; $('vrBatteryLevel').value = level; setText('vrBatteryLevelV', String($('vrBatteryLevel').value))
})
$('vrBatteryWarn').addEventListener('change', e => api.saveSetting('vrBatteryWarn', e.target.checked))
$('vrBatteryLevel').addEventListener('input', e => setText('vrBatteryLevelV', e.target.value))
$('vrBatteryLevel').addEventListener('change', e => api.saveSetting('vrBatteryLevel', Number(e.target.value)))
$('enableVr').addEventListener('change', e => { e.target.checked ? api.vrStart() : api.vrStop(); api.saveSetting('vrEnabled', e.target.checked) })

/* ---------------- KitsuNexus desktop HUD ---------------- */
async function refreshDesktopHud () {
  try {
    const state = await api.hudStatus()
    setPill('desktopHudState', !!state.running, 'on')
    if (state.options) $('desktopHudClickThrough').checked = !!state.options.clickThrough
    $('desktopHudToggle').textContent = state.running ? tl('Stop desktop HUD') : tl('Start desktop HUD')
    setText('desktopHudOut', state.running ? 'Armed - ' + (state.interactionHotkeys?.length ? state.interactionHotkeys.join(' / ') + ' to edit' : tl('No shortcut registered. Use Open HUD controls.')) : tl('Stopped'))
  } catch (err) { setText('desktopHudOut', String(err.message || err)) }
}
$('desktopHudToggle').addEventListener('click', async () => {
  $('desktopHudToggle').disabled = true
  try {
    const state = await api.hudStatus()
    if (state.running) await api.hudHide()
    else await api.hudShow()
    await refreshDesktopHud()
  } catch (err) { setText('desktopHudOut', String(err.message || err)) }
  finally { $('desktopHudToggle').disabled = false }
})
api.hudDisplays().then(list => { $('hudDisplaySelect').innerHTML = list.map(d => `<option value="${d.index}">${esc(d.label)}</option>`).join('') }).catch(() => {})
$('hudMoveDisplay').addEventListener('click', async () => {
  const r = await api.hudMoveToDisplay(Number($('hudDisplaySelect').value) || 0)
  setText('desktopHudOut', r.ok ? tl('HUD moved. It keeps that spot relative to VRChat while attached.') : r.error)
})
$('desktopHudClickThrough').addEventListener('change', async e => {
  try { await api.hudConfigure({ clickThrough: e.target.checked }) }
  catch (err) { setText('desktopHudOut', String(err.message || err)) }
})
refreshDesktopHud()
;(function setupHudSettings () {
  const NAMES = { players: 'Players', alerts: 'Activity', tiles: 'Stats', lyrics: 'Lyrics', music: 'Now Playing', heart: 'Heart Rate' }
  const make = (tag, props, ...kids) => { const n = document.createElement(tag); Object.assign(n, props); n.append(...kids); return n }
  function renderWidgets (widgets) {
    $('hudWidgetList').replaceChildren(...widgets.map(w => {
      const open = make('input', { type: 'checkbox', checked: w.open })
      open.addEventListener('change', async () => { const r = await api.hudSetWidget(w.id, { open: open.checked }); if (r.ok) renderWidgets(r.widgets) })
      const range = make('input', { type: 'range', min: 25, max: 100, step: 1, value: Math.round((w.opacity ?? 0.94) * 100), title: 'Opacity' })
      range.setAttribute('aria-label', NAMES[w.id] + ' opacity')
      const value = make('span', { className: 'muted', textContent: range.value + '%' })
      range.addEventListener('input', () => { value.textContent = range.value + '%' })
      range.addEventListener('change', () => api.hudSetWidget(w.id, { opacity: Number(range.value) / 100 }))
      const row = make('div', {}, make('label', {}, open, ' ' + NAMES[w.id]), range, value)
      row.style.cssText = 'display:grid;grid-template-columns:minmax(110px,1fr) 1fr 44px;align-items:center;gap:8px'
      return row
    }))
  }
  // A key press -> shortcut text; '' while only Ctrl, Alt, Shift or Win is held.
  function pressed (e) {
    const code = e.code
    const key = /^Key[A-Z]$/.test(code) ? code.slice(3) : /^Digit\d$/.test(code) ? code.slice(5) : /^Numpad\d$/.test(code) ? 'num' + code.slice(6)
      : /^Arrow/.test(code) ? code.slice(5) : /^(Control|Shift|Alt|Meta|OS)/.test(code) ? '' : code
    return key && [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Win', key].filter(Boolean).join('+')
  }
  function renderHotkeys (list) {
    $('hudHotkeyList').replaceChildren(...list.map(h => {
      const box = make('input', { type: 'text', readOnly: true, value: h.label, placeholder: 'None' })
      box.setAttribute('aria-label', h.name)
      box.addEventListener('focus', () => { box.value = ''; box.placeholder = tl('Press keys…') })
      box.addEventListener('blur', () => { box.value = h.label; box.placeholder = 'None' })
      box.addEventListener('keydown', async e => {
        if (e.key === 'Tab' && !e.ctrlKey && !e.altKey) return
        e.preventDefault(); e.stopPropagation()
        if (e.key === 'Escape') { box.blur(); return }
        const keys = e.key === 'Backspace' ? '' : pressed(e)
        if (!keys && e.key !== 'Backspace') return
        const r = await api.hudSetHotkey(h.action, keys)
        box.blur()
        renderHotkeys(r.hotkeys)
        setText('hudHotkeyOut', r.ok ? 'Saved' : r.error)
        refreshDesktopHud()
      })
      const row = make('div', {}, make('span', { textContent: h.name }), box, make('span', { className: 'muted', textContent: h.unavailable ? '⚠ used by another program' : '' }))
      row.style.cssText = 'display:grid;grid-template-columns:minmax(150px,1fr) 170px minmax(0,auto);align-items:center;gap:8px;font-size:.8rem'
      return row
    }))
  }
  async function refresh () {
    try { const s = await api.hudSettings(); renderWidgets(s.widgets); renderHotkeys(s.hotkeys) } catch (err) { setText('hudHotkeyOut', String(err.message || err)) }
  }
  $('hudHotkeyReset').addEventListener('click', async () => { const r = await api.hudResetHotkeys(); renderHotkeys(r.hotkeys); setText('hudHotkeyOut', tl('Defaults restored')); refreshDesktopHud() })
  api.on('hud:changed', () => { refreshDesktopHud(); refresh() })
  $('desktopHudToggle').addEventListener('click', () => setTimeout(refresh, 800))
  refresh()
})()
for (const [id, format] of [['hudExportJson', 'json'], ['hudExportCsv', 'csv']]) {
  $(id).addEventListener('click', async () => {
    try {
      const result = await api.hudExportWorld(format)
      if (result?.error) setText('desktopHudOut', result.error)
      else if (result?.ok) setText('desktopHudOut', result.message || tl('Export saved'))
    } catch (err) { setText('desktopHudOut', String(err.message || err)) }
  })
}

/* ---------------- Staff / blocked-player join alerts ---------------- */
api.getSetting('joinAlertsEnabled', true).then(on => { $('joinAlertsEnabled').checked = !!on })
$('joinAlertsEnabled').addEventListener('change', () => api.saveSetting('joinAlertsEnabled', $('joinAlertsEnabled').checked))
$('joinAlertTest').addEventListener('click', () => api.testJoinAlert())
api.getSetting('massLeaveAlertsEnabled', true).then(on => { $('massLeaveAlertsEnabled').checked = !!on })
$('massLeaveAlertsEnabled').addEventListener('change', () => api.saveSetting('massLeaveAlertsEnabled', $('massLeaveAlertsEnabled').checked))
$('massLeaveAlertTest').addEventListener('click', () => api.testMassLeaveAlert())
/* ---------------- Avatar ID uploader (modules/vrchat/avatars/avatarUploader.js) ---------------- */
let avUpCfg = { enabled: false, attribution: 'bot', discordId: '', providers: {} }
let avUpSavedTimer = null
// Settings save on every change; the "Save settings" button re-saves the whole form (including
// a Discord ID that hasn't lost focus yet). Either way the user sees it was stored.
async function saveAvUp () {
  try {
    await api.saveSetting('avatarUpload', avUpCfg)
    setText('avUpSaved', '✓ Saved')
  } catch (err) { setText('avUpSaved', tl('Could not save: ') + (err.message || err)) }
  clearTimeout(avUpSavedTimer); avUpSavedTimer = setTimeout(() => setText('avUpSaved', ''), 2500)
  refreshAvUp()
}
function avUpReadForm () {
  avUpCfg.enabled = $('avUpEnabled').checked
  avUpCfg.attribution = $('avUpAttribution').value
  const id = $('avUpDiscordId').value.trim()
  if (!id || /^\d{17,20}$/.test(id)) avUpCfg.discordId = id
  const providers = {}
  $('avUpProviders').querySelectorAll('input[data-provider]').forEach(box => { providers[box.dataset.provider] = box.checked })
  avUpCfg.providers = providers
}
function renderAvUp (st) {
  if (!st) return
  setPill('avUpState', st.enabled, 'on', 'off')
  $('avUpDiscordId').style.display = avUpCfg.attribution === 'manual' ? '' : 'none'
  const holder = $('avUpProviders')
  if (!holder.childElementCount) {
    for (const p of st.providers) {
      const label = document.createElement('label')
      const box = document.createElement('input'); box.type = 'checkbox'; box.dataset.provider = p.key; box.checked = p.enabled
      box.addEventListener('change', () => { avUpCfg.providers = { ...avUpCfg.providers, [p.key]: box.checked }; saveAvUp() })
      const text = document.createElement('span'); text.dataset.providerStat = p.key
      label.append(box, document.createTextNode(' ' + p.name + ' '), text)
      holder.append(label)
    }
  }
  for (const p of st.providers) {
    const el = holder.querySelector(`[data-provider-stat="${p.key}"]`)
    if (!el) continue
    const parts = []
    if (p.sent) parts.push(`${p.sent} sent, ${p.new} new`)
    if (p.pending) parts.push(`${p.pending} waiting`)
    if (p.lastError) parts.push(`⚠ ${p.lastError}`)
    el.className = 'muted'; el.textContent = parts.length ? `(${parts.join(' · ')})` : ''
  }
  const a = st.attribution
  const who = a.source === 'bot' ? 'anonymous KitsuNexus ID' : a.source === 'rpc' ? `your Discord account (${a.id})` : `Discord ID ${a.id}`
  setText('avUpOut', [st.enabled ? tl('{n} avatar IDs shared · {queued} queued', { n: st.uniqueSent, queued: st.queued }) : tl('Off - nothing is uploaded.'), tl('Credited to: {name}', { name: who }), a.note].filter(Boolean).join(' · '))
}
function refreshAvUp () { api.avatarUploadStatus().then(renderAvUp).catch(() => {}) }
api.getSetting('avatarUpload', {}).then(cfg => {
  avUpCfg = { ...avUpCfg, ...(cfg && typeof cfg === 'object' ? cfg : {}) }
  $('avUpEnabled').checked = avUpCfg.enabled === true
  $('avUpAttribution').value = ['bot', 'rpc', 'manual'].includes(avUpCfg.attribution) ? avUpCfg.attribution : 'bot'
  $('avUpDiscordId').value = avUpCfg.discordId || ''
  refreshAvUp()
})
$('avUpEnabled').addEventListener('change', () => { avUpCfg.enabled = $('avUpEnabled').checked; saveAvUp() })
$('avUpAttribution').addEventListener('change', () => { avUpCfg.attribution = $('avUpAttribution').value; saveAvUp() })
$('avUpDiscordId').addEventListener('change', () => {
  const id = $('avUpDiscordId').value.trim()
  if (id && !/^\d{17,20}$/.test(id)) { setText('avUpOut', tl('A Discord user ID is 17–20 digits (Discord: Settings › Advanced › Developer Mode, then right-click your name › Copy User ID).')); return }
  avUpCfg.discordId = id; saveAvUp()
})
$('avUpSave').addEventListener('click', () => {
  const id = $('avUpDiscordId').value.trim()
  if (avUpCfg.attribution === 'manual' && id && !/^\d{17,20}$/.test(id)) { setText('avUpSaved', tl('Discord ID must be 17–20 digits')); return }
  avUpReadForm(); saveAvUp()
})
for (const [btn, on] of [['avUpAll', true], ['avUpNone', false]]) {
  $(btn).addEventListener('click', event => {
    event.preventDefault()
    $('avUpProviders').querySelectorAll('input[data-provider]').forEach(box => { box.checked = on })
    avUpReadForm(); saveAvUp()
  })
}
$('avUpFlush').addEventListener('click', async () => { setText('avUpOut', tl('Sending…')); try { renderAvUp(await api.avatarUploadFlush()) } catch (err) { setText('avUpOut', String(err.message || err)) } })
setInterval(() => { if ($('vrctools') && $('vrctools').classList.contains('active')) refreshAvUp() }, 5000)

/* ---------------- KitsuNexus safety alerts + Just B Club tags ---------------- */
function renderSafetyStatus (st) {
  if (!st) return
  const on = st.options && st.options.enabled
  setPill('safetyState', on, on ? (st.paired ? 'on' : 'local only') : 'off')
  const parts = [`${st.grabberDomains} IP-grabber domains`]
  if (st.paired) parts.push(`${st.listEntries} listed players/avatars/groups`)
  else parts.push(st.pairedElsewhere ? 'Paired with another server - lists and JBC tags only work with kitsunexus.nekosunevr.co.uk' : 'Pair with kitsunexus.nekosunevr.co.uk (Cloud Sync) for lists and JBC tags')
  if (st.lastError) parts.push(`Last refresh failed: ${st.lastError}`)
  setText('safetyOut', parts.join(' · '))
}
for (const key of ['safetyAlertsEnabled', 'ipGrabberAlertsEnabled', 'safetyListAlertsEnabled', 'jbcTagsEnabled', 'safetyAlertsPopup']) {
  api.getSetting(key, true).then(on => { $(key).checked = !!on })
  $(key).addEventListener('change', async () => {
    await api.saveSetting(key, $(key).checked)
    setTimeout(() => api.safetyStatus().then(renderSafetyStatus).catch(() => {}), 1500)
  })
}
api.safetyStatus().then(renderSafetyStatus).catch(() => {})
$('safetyAlertTest').addEventListener('click', () => api.testSafetyAlert())
$('safetyRefresh').addEventListener('click', async () => {
  setText('safetyOut', tl('Refreshing…'))
  try { renderSafetyStatus(await api.safetyRefresh()) } catch (err) { setText('safetyOut', String(err.message || err)) }
})
/* ---------------- VR overlay (experimental) ---------------- */
function renderVrOverlayState (running, error) {
  setPill('vrOverlayState', running, 'on')
  $('vrOverlayToggle').textContent = running ? tl('Stop VR overlay') : tl('Start VR overlay')
  setText('vrOverlayOut', error ? tl('Error: ') + error : (running ? tl('Running - check your headset.') : tl('Stopped')))
}
api.on('vrOverlay:status', s => renderVrOverlayState(!!s.running, s.error))
for (const [id, key, def] of [['vrShiftEnable', 'playspaceShift.enabled', false], ['vrShiftVertical', 'playspaceShift.vertical', true], ['vrSteamBindings', 'vrOverlay.steamvrBindings', false]]) {
  api.getSetting(key, def).then(on => { $(id).checked = on === true }).catch(() => {})
  $(id).addEventListener('change', e => api.saveSetting(key, e.target.checked))
}
$('vrShiftReset').addEventListener('click', () => api.vrOverlayResetPlayspace())
if ($('vrSimulateControllers')) {
  api.getSetting('vrOverlay.simulateControllers', false).then(on => { $('vrSimulateControllers').checked = !!on }).catch(() => {})
  $('vrSimulateControllers').addEventListener('change', e => api.saveSetting('vrOverlay.simulateControllers', !!e.target.checked))
}

/* ---------------- Hand frame (VR) ---------------- */
// Pictures arrive from the main process ('handsFrame:shot': a VR frame or the desktop
// test); the chosen mode runs here, where OCR, translation, chatbox and AI live, and the
// result card goes back to VR. See modules/vr/handsFrame/.
;(() => {
  const { MODES, normalizeFrameSettings, createFrameModes, prepareForOcr, trimForOcr } = require('./modules/vr/handsFrame/frameModes')
  let hf = normalizeFrameSettings(null)

  async function decodeQr (dataUrl) {
    const jsQR = require('jsqr')
    const img = new Image(); img.src = dataUrl; await img.decode()
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight
    const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0)
    const data = ctx.getImageData(0, 0, c.width, c.height)
    return jsQR(data.data, c.width, c.height, { inversionAttempts: 'attemptBoth' })?.data || null
  }
  // Scale small crops up (Tesseract wants text roughly 30 px tall) and clean them up.
  async function ocrImage (dataUrl) {
    const img = new Image(); img.src = dataUrl; await img.decode()
    const area = trimForOcr(img.naturalWidth, img.naturalHeight)
    const scale = Math.min(3, Math.max(1, 900 / Math.max(area.width, 1)))
    const c = document.createElement('canvas'); c.width = Math.round(area.width * scale); c.height = Math.round(area.height * scale)
    const ctx = c.getContext('2d', { willReadFrequently: true })
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, c.width, c.height)
    const data = ctx.getImageData(0, 0, c.width, c.height)
    prepareForOcr(data.data)
    ctx.putImageData(data, 0, 0)
    return c.toDataURL('image/png')
  }
  async function postForm (url, png, filename, content) {
    const form = new FormData()
    form.append('content', content)
    form.append('file', new Blob([png], { type: 'image/png' }), filename)
    const res = await fetch(url, { method: 'POST', body: form })
    if (!res.ok) throw new Error(`Discord answered ${res.status}`)
  }
  const modes = createFrameModes({
    tl,
    savePicture: (folder, name, png) => api.handsFrameSave(folder, name, png),
    copyImage: dataUrl => api.clipboardWriteImage(dataUrl),
    copyText: text => api.clipboardWrite(text),
    ocr: async (lang, image) => api.ocrRecognize(lang, await ocrImage(image).catch(() => image)),
    translate: text => translateWithSettings(text),
    sendChatbox: text => sendChatboxMessage(text, false),
    askAi: (image, question) => api.handsFrameAskAi(image, question),
    decodeQr,
    postForm,
    openLink: url => api.openExternal(url) // main.js checks it again (safeHttpUrl)
  })

  const fill = sel => { if (!$(sel)) return; $(sel).textContent = ''; for (const [k, label] of Object.entries(MODES)) { const o = document.createElement('option'); o.value = k; o.textContent = label; $(sel).append(o) } }
  ;['hfLeftTopMode', 'hfRightTopMode', 'hfTestMode'].forEach(fill)
  const show = () => {
    if (!$('hfEnabled')) return
    $('hfEnabled').checked = hf.enabled; $('hfLeftTopMode').value = hf.leftTopMode; $('hfRightTopMode').value = hf.rightTopMode
    $('hfLeftColor').value = hf.leftColor; $('hfRightColor').value = hf.rightColor
    $('hfToChatbox').checked = hf.toChatbox; if ($('hfQrOpenLinks')) $('hfQrOpenLinks').checked = hf.qrOpenLinks; $('hfOcrLang').value = hf.ocrLang; $('hfAiQuestion').value = hf.aiQuestion; $('hfWebhook').value = hf.webhook
    $('hfCalScale').value = hf.calibration.scale; $('hfCalX').value = hf.calibration.offsetX; $('hfCalY').value = hf.calibration.offsetY
  }
  const read = () => normalizeFrameSettings({
    enabled: $('hfEnabled').checked, leftTopMode: $('hfLeftTopMode').value, rightTopMode: $('hfRightTopMode').value, leftColor: $('hfLeftColor').value, rightColor: $('hfRightColor').value,
    toChatbox: $('hfToChatbox').checked, qrOpenLinks: !!$('hfQrOpenLinks')?.checked, ocrLang: $('hfOcrLang').value.trim() || 'eng', aiQuestion: $('hfAiQuestion').value, webhook: $('hfWebhook').value,
    calibration: { scale: $('hfCalScale').value, offsetX: $('hfCalX').value, offsetY: $('hfCalY').value }
  })
  api.getSetting('handsFrame', null).then(saved => { hf = normalizeFrameSettings(saved); show() })
  for (const id of ['hfEnabled', 'hfLeftTopMode', 'hfRightTopMode', 'hfLeftColor', 'hfRightColor', 'hfToChatbox', 'hfQrOpenLinks', 'hfOcrLang', 'hfAiQuestion', 'hfWebhook', 'hfCalScale', 'hfCalX', 'hfCalY']) {
    if ($(id)) $(id).addEventListener('change', () => { hf = read(); api.saveSetting('handsFrame', hf); show() })
  }

  const out = (card) => {
    if (!$('hfOut')) return
    setText('hfOut', '')
    const b = document.createElement('b'); b.textContent = card.title
    const n = document.createElement('div'); n.textContent = card.name
    const d = document.createElement('div'); d.className = 'muted'; d.style.fontSize = '.72rem'; d.textContent = card.detail || ''
    $('hfOut').append(b, n, d)
  }
  api.on('handsFrame:shot', async shot => {
    if (!shot || typeof shot.dataUrl !== 'string') return
    const png = fromBase64(shot.dataUrl.split(',')[1])
    const card = await modes.handle(shot.mode, { png, dataUrl: shot.dataUrl }, hf)
    out(card)
    api.handsFrameResult(card).catch(() => {})
  })
  if ($('hfTest')) $('hfTest').addEventListener('click', async () => {
    $('hfTest').disabled = true
    out({ title: tl('Capturing…'), name: '', detail: '' })
    try {
      const r = await api.handsFrameTest($('hfTestMode').value)
      if (!r.ok) out({ title: tl('⚠ Test failed'), name: r.error, detail: '' })
      else if (r.fallback) out({ title: tl('Working… (used your screen instead of VRChat\'s window)'), name: tl('Why: {why}.', { why: tl(r.fallback) }), detail: '' })
    } finally { $('hfTest').disabled = false }
  })
})()
/* VR panels and saved layouts (works with the overlay on or off) */
;(() => {
  const box = $('vrLayoutBox')
  let state = null
  function render (s) {
    if (!s?.ok) { setText('vrLayoutOut', '⚠ ' + (s?.error || tl('Could not change the layout.'))); return }
    state = s
    const sel = $('vrLayoutSelect'); sel.textContent = ''
    s.layouts.forEach(name => sel.append(new Option(name === s.favorite ? `★ ${name}` : name, name)))
    sel.value = s.current
    $('vrLayoutDelete').disabled = s.layouts.length < 2
    $('vrLayoutRecenter').disabled = !s.running
    $('vrLayoutFavorite').checked = s.favorite === s.current
    const list = $('vrLayoutPanels'); list.textContent = ''
    for (const p of s.panels) {
      const row = document.createElement('div'); row.className = 'row'; row.style.cssText = 'gap:8px;align-items:center'
      const label = document.createElement('label'); label.className = 'switch'; label.style.minWidth = '130px'
      const open = document.createElement('input'); open.type = 'checkbox'; open.checked = p.open
      open.addEventListener('change', () => run({ op: 'open', id: p.id, on: open.checked }))
      label.append(open, ' ' + p.title)
      const size = document.createElement('input'); size.type = 'range'; size.min = s.widthRange[0]; size.max = s.widthRange[1]; size.step = 0.02; size.value = p.width
      size.style.flex = '1'; size.setAttribute('aria-label', `${p.title} width`)
      const value = document.createElement('span'); value.className = 'muted'; value.style.cssText = 'min-width:52px;font-size:.75rem'; value.textContent = `${Math.round(p.width * 100)} cm`
      size.addEventListener('input', () => { value.textContent = `${Math.round(size.value * 100)} cm` })
      size.addEventListener('change', () => run({ op: 'width', id: p.id, width: Number(size.value) }))
      row.append(label, size, value); list.append(row)
    }
  }
  const run = async (request, done = '') => { const s = await api.vrOverlayLayout(request); render(s); if (s.ok) setText('vrLayoutOut', done) }
  box.addEventListener('toggle', () => { if (box.open) run({ op: 'get' }) })
  api.on('vrOverlay:status', () => { if (box.open) run({ op: 'get' }) })
  $('vrLayoutSelect').addEventListener('change', e => run({ op: 'load', name: e.target.value }))
  $('vrLayoutSave').addEventListener('click', async () => {
    const name = await promptDialog(tl('Name for this layout:'), state?.current || '')
    if (name && name.trim()) run({ op: 'saveAs', name }, 'Saved.')
  })
  $('vrLayoutDelete').addEventListener('click', async () => { if (state && await confirmDialog(tl('Delete the layout "{name}"?', { name: state.current }))) run({ op: 'delete', name: state.current }, 'Deleted.') })
  $('vrLayoutReset').addEventListener('click', () => run({ op: 'reset' }, 'Layout reset.'))
  $('vrLayoutRecenter').addEventListener('click', () => run({ op: 'recenter' }))
  $('vrLayoutFavorite').addEventListener('change', e => run({ op: 'favorite', name: e.target.checked ? state?.current : null }))
})()
$('vrOverlayToggle').addEventListener('click', async () => {
  $('vrOverlayToggle').disabled = true
  try {
    const running = await api.vrOverlayIsRunning()
    if (running) {
      await api.vrOverlayStop()
      renderVrOverlayState(false)
    } else {
      setText('vrOverlayOut', tl('Starting…'))
      const result = await api.vrOverlayStart()
      if (!result?.ok) renderVrOverlayState(false, result?.error || 'Could not start the VR overlay.')
      else renderVrOverlayState(true)
    }
  } finally {
    $('vrOverlayToggle').disabled = false
  }
})

// A saved key shows as a stand-in ("kn-saved-key:…", as dots). Typing in the box starts a new
// key instead of adding to the stand-in.
document.addEventListener('beforeinput', e => {
  const box = e.target
  if (!(box instanceof HTMLInputElement) || !box.value.startsWith('kn-saved-key:')) return
  box.value = ''
  if (!e.inputType.startsWith('delete')) return
  e.preventDefault()
  box.dispatchEvent(new Event('change', { bubbles: true })) // the page saves on change
}, true)
document.addEventListener('focusin', e => { if (e.target instanceof HTMLInputElement && e.target.value.startsWith('kn-saved-key:')) e.target.select() })

/* ---------------- discord ---------------- */
let discordAccessToken = ''
function currentDiscordCfg () {
  return {
    clientId: DEFAULT_DISCORD_APP_ID, // server-managed read-only default
    clientSecret: $('discordSecret').value,
    accessToken: discordAccessToken,
    enableRichPresence: $('discordRP').checked,
    enableVoice: $('discordVoice').checked,
    sendVoiceStateOsc: $('discordVoiceOsc').checked,
    sendMuteDeafenOsc: $('discordMuteOsc').checked,
    vrcStatus: $('discordVrcStatus').value,
    showWorld: $('discordShowWorld').checked,
    vrcProfileUrl: $('discordVrcProfile').value.trim(),
    showHeartRate: $('discordShowHr').checked,
    showNowPlaying: $('discordShowNp').checked
  }
}
$('discordStart').addEventListener('click', async () => {
  DEFAULT_DISCORD_APP_ID = await api.discordAppId()
  $('discordAppId').value = DEFAULT_DISCORD_APP_ID
  const cfg = currentDiscordCfg()
  await api.saveSetting('discord', cfg)
  setText('discordOut', tl('Connecting...'))
  const r = await api.discordStart(cfg)
  setPill('discordState', r.ok, r.voice ? 'voice' : 'on')
  if (!r.ok) setText('discordOut', tl('Error: ') + (r.error || 'failed'))
  else if (r.note) setText('discordOut', r.note) // e.g. voice needs allowlist
})
$('discordStop').addEventListener('click', async () => { await api.discordStop(); setPill('discordState', false); setText('discordOut', tl('Not connected')) })
;['discordRP', 'discordVoice', 'discordVoiceOsc', 'discordMuteOsc'].forEach(id =>
  $(id).addEventListener('change', () => api.saveSetting('discord', currentDiscordCfg())))

// VRChat status / world-visibility / presence-content changes apply instantly.
;['discordVrcStatus', 'discordShowWorld', 'discordVrcProfile', 'discordShowHr', 'discordShowNp'].forEach(id =>
  $(id).addEventListener('change', () => {
    const cfg = currentDiscordCfg()
    api.saveSetting('discord', cfg)
    api.discordVrc({ vrcStatus: cfg.vrcStatus, showWorld: cfg.showWorld, vrcProfileUrl: cfg.vrcProfileUrl, showHeartRate: cfg.showHeartRate, showNowPlaying: cfg.showNowPlaying })
  }))

// Live world readout + radar from the VRChat log tracker. NOTE: this fires every
// few seconds — only touch the DOM when something actually changed (perf).
let _lastLoc = ''
let _lastRadarSig = ''
function applyWorld (w) {
  if (w && w.inWorld && w.worldName) setText('discordWorldOut', tl('World: {name}', { name: w.worldName }))
  else if (w && w.inWorld) setText('discordWorldOut', tl('World: (joining…)'))
  else setText('discordWorldOut', tl('World: not in a world'))
  renderRadar(w)
  if (w) {
    // world feeds the chatbox World line / {world} token (off unless the user enables it).
    composer.update({
      world: w.inWorld ? (w.worldName || '') : '',
      players: (w.players || []).length,
      capacity: Number(w.capacity) || 0,
      joins: Number(w.instanceJoins) || 0,
      leaves: Number(w.instanceLeaves) || 0,
      seen: Number(w.instanceSeen) || 0,
      peak: Number(w.instancePeak) || 0,
      worldTotal: Number(w.worldOccupants) || 0
    })
    const loc = (w.worldId && w.instanceId) ? `${w.worldId}:${w.instanceId}` : ''
    window.__myLocation = loc
    if ($('rbWorld')) {
      setName('rbWorld', w.inWorld && w.worldName, w.inWorld ? tl('In a world') : tl('Not in a world'))
      setText('rbInstCount', w.inWorld ? tl('{n} player(s) in instance', { n: (w.players || []).length }) : ' - ')
    }
    // Re-render the friends panel only when our instance actually changes.
    if (loc !== _lastLoc) { _lastLoc = loc; if (typeof renderRightbar === 'function' && rbFriendsCache.online && rbFriendsCache.online.length) renderRightbar() }
  }
}
api.on('vrc:world', applyWorld)
// Prime the world/radar from the current log on startup (the live event fires in the
// main process before this window is listening, so fetch the current state directly).
api.vrcGet().then(w => { if (w) applyWorld(w) }).catch(() => {})
function renderRadar (w) {
  const players = (w && w.players) || []
  const sig = (w && w.inWorld ? '1' : '0') + ':' + players.join('|')
  if (sig === _lastRadarSig) return // nothing changed — skip DOM work
  _lastRadarSig = sig
  setText('radarCount', String(players.length))
  const el = $('radarList'); if (!el) return
  if (!w || !w.inWorld) { el.textContent = tl('Not in a world.') } else if (!players.length) { el.textContent = tl('No other players detected.') } else {
    el.innerHTML = players.map(p => `<div style="padding:2px 0">🧍 ${esc(p)}</div>`).join('')
  }
}

/* ---------------- tools: stopwatch ---------------- */
let swRunning = false; let swAccum = 0; let swStart = 0; let swTick = 0
const swElapsed = () => swAccum + (swRunning ? Date.now() - swStart : 0)
function fmtSw (ms) {
  const t = Math.max(0, ms)
  const h = Math.floor(t / 3600000); const m = Math.floor(t % 3600000 / 60000)
  const s = Math.floor(t % 60000 / 1000); const d = Math.floor(t % 1000 / 100)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`
}
setInterval(() => {
  if (!swRunning) return // idle — don't touch the DOM 10×/sec
  setText('swDisplay', fmtSw(swElapsed()))
  // Live-post once a second (10th 100ms tick) to respect VRChat's chatbox rate.
  if ($('swLiveChatbox').checked && (++swTick % 10 === 0)) sendChatboxMessage(`⏱ ${fmtSw(swElapsed())}`, false)
}, 100)
$('swStartStop').addEventListener('click', () => {
  if (swRunning) { swAccum = swElapsed(); swRunning = false; setText('swStartStop', tl('Start')); setText('swOut', tl('Paused')) } else { swStart = Date.now(); swRunning = true; setText('swStartStop', tl('Stop')); setText('swOut', 'Running') }
})
$('swReset').addEventListener('click', () => { swRunning = false; swAccum = 0; setText('swStartStop', tl('Start')); setText('swDisplay', fmtSw(0)); setText('swOut', tl('Stopped')) })
$('swSend').addEventListener('click', () => { const v = `⏱ ${fmtSw(swElapsed())}`; sendChatboxMessage(v, false); logLine(`OUT chatbox: ${v}`) })

/* ---------------- tools: calculator ---------------- */
function calcEval () {
  const expr = $('calcInput').value.trim()
  if (!expr) return
  try {
    setText('calcResult', window.electronHost.evaluateMath(expr))
  } catch (_) { setText('calcResult', tl('Error')) }
}
$('calcEval').addEventListener('click', calcEval)
$('calcInput').addEventListener('keydown', e => { if (e.key === 'Enter') calcEval() })
$('calcClear').addEventListener('click', () => { $('calcInput').value = ''; setText('calcResult', '0') })
$('calcSend').addEventListener('click', () => { const v = `${$('calcInput').value} = ${$('calcResult').textContent}`; sendChatboxMessage(v, false); logLine(`OUT chatbox: ${v}`) })

/* ---------------- tools: Param Lab ---------------- */
$('paramSend').addEventListener('click', () => {
  const addr = $('paramAddr').value.trim()
  if (!addr) { setText('paramOut', tl('Enter a parameter address.')); return }
  const type = $('paramType').value
  const raw = $('paramValue').value.trim()
  let val = raw
  if (type === 'bool') val = /^(1|true|on|yes|t)$/i.test(raw)
  else if (type === 'int') val = parseInt(raw, 10) || 0
  else val = Number(raw) || 0
  try { sendParam(addr, val, type); setText('paramOut', `Sent ${type} ${addr} = ${val}`); logLine(`OUT ${addr} ${val}`) } catch (e) { setText('paramOut', tl('Error: ') + e.message) }
})

/* ---------------- tools: ToN Tablet OSC ---------------- */
function renderTonOscParams (params) {
  if (!params || !params.length) { setText('tonOscOut', ''); return }
  $('tonOscOut').textContent = params.map(p => `${p.name} = ${p.value}`).join('\n')
}
async function loadTonOsc () {
  const st = await api.tonOscGet()
  $('tonOscEnable').checked = !!st.enabled
  renderTonOscParams(st.params)
}
$('tonOscEnable').addEventListener('change', async e => {
  const st = await api.tonOscSet(e.target.checked)
  renderTonOscParams(st.params)
})
$('tonOscRefresh').addEventListener('click', async () => { const sent = await api.tonOscResync(); renderTonOscParams(sent && sent.length ? sent : (await api.tonOscGet()).params) })
$('tonOscRaw').addEventListener('click', async () => {
  const raw = await api.tonOscRaw()
  $('tonOscOut').textContent = (raw || []).slice(0, 25).map(r => {
    const t = clockSync.formatTime(new Date(r.at), { hour: 'numeric', minute: '2-digit', second: '2-digit' })
    return `${t}  ${JSON.stringify(r.msg)}`
  }).join('\n') || 'No ToN WebSocket messages yet - connect ToNSaveManager and join a round.'
})
document.querySelector('[data-tab="tonref"]').addEventListener('click', loadTonOsc)

/* ---------------- OSC companion apps ---------------- */
let removeRealisticLeashListener = null
let realisticLeashLoaded = false
let oscQrLoaded = false
let shazamOscLoaded = false

function renderOscQrHistory (history = []) {
  $('oscQrHistory').innerHTML = history.length
    ? history.map(item => `<div class="section-note" style="padding:4px 0;border-bottom:1px solid var(--border)"><b>${item.spotify ? 'Spotify' : 'QR'}</b> · ${clockSync.formatTime(new Date(item.at), { hour: 'numeric', minute: '2-digit', second: '2-digit' })}<br>${esc(item.data)}</div>`).join('')
    : '<div class="section-note">No QR codes detected.</div>'
}

const oscQr = new OscQrController({
  sendParam: (address, value, type) => sendParam(address, value, type),
  onDetected: item => {
    if ($('oscQrChatbox').checked) sendChatboxMessage(`QR: ${item.data}`.slice(0, 144), false)
  },
  onUpdate: state => {
    setPill('oscQrState', state.enabled, 'scanning', 'off')
    setText('oscQrOut', state.error ? tl('Error: ') + state.error : `${state.status}${state.lastData ? ` · ${state.lastData.slice(0, 80)}` : ''}`)
    renderOscQrHistory(state.history)
    if (state.event === 'detected' || state.event === 'history-cleared') api.saveSetting('oscApps.oscQrHistory', state.history)
  }
})

function oscQrConfig () {
  return {
    intervalMs: Number($('oscQrInterval').value) || 500,
    saveHistory: $('oscQrSaveHistory').checked
  }
}

function saveOscQrConfig () {
  const config = { ...oscQrConfig(), toChatbox: $('oscQrChatbox').checked }
  oscQr.configure(config)
  api.saveSetting('oscApps.oscQr', config)
}

async function restoreOscQr () {
  if (oscQrLoaded) return
  oscQrLoaded = true
  const saved = await api.getSetting('oscApps.oscQr', { intervalMs: 500, saveHistory: true, toChatbox: false })
  const history = await api.getSetting('oscApps.oscQrHistory', [])
  $('oscQrInterval').value = saved.intervalMs || 500
  $('oscQrSaveHistory').checked = saved.saveHistory !== false
  $('oscQrChatbox').checked = !!saved.toChatbox
  oscQr.configure({ ...saved, history })
  renderOscQrHistory(history)
}

function renderShazamHistory (saved = []) {
  $('shazamHistory').innerHTML = saved.length
    ? saved.map(song => `<div class="section-note" style="padding:4px 0;border-bottom:1px solid var(--border)"><b>${esc(song.artist || 'Unknown')}</b> - ${esc(song.title || 'Unknown')} <span class="muted">${esc(song.provider || '')}</span>${song.song_link ? `<br><button class="btn ghost shazam-open" data-url="${encodeURIComponent(song.song_link)}" style="padding:2px 7px;font-size:.68rem">Open song</button>` : ''}</div>`).join('')
    : '<div class="section-note">No recognized songs yet.</div>'
}

const shazamOsc = new ShazamOscController({
  sendParam: (address, value, type) => sendParam(address, value, type),
  recognize: request => api.oscAppsRecognizeSong(request),
  onRecognized: (match, config) => {
    if (config.toChatbox) sendChatboxMessage(`🎶 ${match.artist || 'Unknown'} - ${match.title || 'Unknown'}`.slice(0, 144), false)
  },
  onUpdate: state => {
    setPill('shazamOscState', state.live || state.busy || state.sharing, state.live ? 'live' : state.busy ? 'listening' : 'ready', 'ready')
    setText('shazamOut', state.error ? tl('Error: ') + state.error : state.status)
    $('shazamLive').checked = state.live
    renderShazamHistory(state.saved)
    if (['recognized', 'saved-cleared'].includes(state.event)) api.saveSetting('oscApps.shazamHistory', state.saved)
  }
})

function shazamConfig () {
  return {
    provider: $('shazamProvider').value,
    token: $('shazamToken').value.trim(),
    acrHost: $('shazamAcrHost').value.trim(),
    acrAccessKey: $('shazamAcrKey').value.trim(),
    acrAccessSecret: $('shazamAcrSecret').value.trim(),
    clipSeconds: 10,
    liveSeconds: Number($('shazamLiveInterval').value) || 25,
    toChatbox: $('shazamChatbox').checked
  }
}

function saveShazamConfig () {
  const config = shazamConfig()
  shazamOsc.configure(config)
  api.saveSetting('oscApps.shazam', config)
}

async function restoreShazamOsc () {
  if (shazamOscLoaded) return
  shazamOscLoaded = true
  const saved = await api.getSetting('oscApps.shazam', { provider: 'auto', token: '', acrHost: '', acrAccessKey: '', acrAccessSecret: '', clipSeconds: 10, liveSeconds: 25, toChatbox: false })
  const history = await api.getSetting('oscApps.shazamHistory', [])
  $('shazamProvider').value = ['auto', 'audd', 'acrcloud', 'node-shazam'].includes(saved.provider) ? saved.provider : 'auto'
  $('shazamToken').value = saved.token || ''
  $('shazamAcrHost').value = saved.acrHost || ''
  $('shazamAcrKey').value = saved.acrAccessKey || ''
  $('shazamAcrSecret').value = saved.acrAccessSecret || ''
  $('shazamLiveInterval').value = saved.liveSeconds || 25
  $('shazamChatbox').checked = !!saved.toChatbox
  shazamOsc.configure({ ...saved, saved: history })
  renderShazamHistory(history)
  try {
    const providers = await api.oscAppsRecognitionProviders()
    setText('shazamProviderState', `AudD SDK ready · ACRCloud ready · node-shazam ${providers.nodeShazam ? 'available' : 'not installed (optional GPL-2.0 fallback)'}`)
  } catch (err) { setText('shazamProviderState', tl('Provider check failed: {error}', { error: err.message })) }
}
const realisticLeash = new RealisticOscLeashController({
  sendInput: (address, value, type) => sendParam(address, value, type),
  onUpdate: state => {
    setPill('realLeashState', state.enabled, 'on', 'off')
    setText('realLeashOut', `${state.directionLabel}${state.event.startsWith('jump') || state.event === 'jump' ? ' · jump triggered' : ''}`)
  }
})

let oscDigitalClockLoaded = false
const oscDigitalClock = new OscDigitalClock({
  sendParam: (address, value, type) => sendParam(address, value, type),
  onUpdate: state => {
    setPill('oscClockState', state.enabled, 'sending', 'off')
    const raw = state.values.raw
    const encoded = state.values.encoded
    const status = `${raw.MonthF}/${raw.DayF} ${String(raw.HourF).padStart(2, '0')}:${String(raw.MinuteF).padStart(2, '0')} · M ${encoded.MonthF} · D ${encoded.DayF} · H ${encoded.HourF} · Min ${encoded.MinuteF} · DOW ${encoded.DOWF}`
    setText('oscClockOut', state.lastError ? tl('Error: ') + state.lastError : status)
  }
})

function oscDigitalClockConfig () {
  return {
    enabled: $('oscClockEnable').checked,
    intervalSeconds: Number($('oscClockInterval').value) || 10,
    legacyDoW: $('oscClockLegacyDow').checked,
    vrcoscClock: $('oscClockVrcosc').checked,
    clock24Hour: $('oscClock24Hour').checked,
    dateTimeInts: $('oscClockDateTimeInts').checked
  }
}

function applyOscDigitalClock (save = true) {
  const config = oscDigitalClockConfig()
  oscDigitalClock.configure(config)
  oscDigitalClock.setEnabled(config.enabled)
  if (save) api.saveSetting('oscApps.digitalClock', config)
}

async function restoreOscDigitalClock () {
  if (oscDigitalClockLoaded) return
  oscDigitalClockLoaded = true
  const saved = await api.getSetting('oscApps.digitalClock', { enabled: false, intervalSeconds: 10, legacyDoW: true, vrcoscClock: true, clock24Hour: false, dateTimeInts: true })
  $('oscClockEnable').checked = !!saved.enabled
  $('oscClockInterval').value = saved.intervalSeconds || 10
  $('oscClockLegacyDow').checked = saved.legacyDoW !== false
  $('oscClockVrcosc').checked = saved.vrcoscClock !== false
  $('oscClock24Hour').checked = !!saved.clock24Hour
  $('oscClockDateTimeInts').checked = saved.dateTimeInts !== false
  applyOscDigitalClock(false)
}

function realisticLeashConfig () {
  return {
    enabled: $('realLeashEnable').checked,
    strength: Number($('realLeashStrength').value) || 1,
    run: $('realLeashRun').checked,
    jumpQAction: $('realLeashJumpQ').value
  }
}

function applyRealisticLeash (save = true) {
  const config = realisticLeashConfig()
  realisticLeash.configure(config)
  if (config.enabled && !removeRealisticLeashListener) removeRealisticLeashListener = addOscListener((address, args) => realisticLeash.handleOsc(address, args), getRecvPort())
  if (!config.enabled && removeRealisticLeashListener) { removeRealisticLeashListener(); removeRealisticLeashListener = null }
  realisticLeash.setEnabled(config.enabled)
  if (save) api.saveSetting('oscApps.realisticLeash', config)
}

async function restoreRealisticLeash () {
  if (realisticLeashLoaded) return
  realisticLeashLoaded = true
  const saved = await api.getSetting('oscApps.realisticLeash', { enabled: false, strength: 1, run: false, jumpQAction: 'ignore' })
  $('realLeashEnable').checked = !!saved.enabled
  $('realLeashStrength').value = saved.strength || 1
  $('realLeashRun').checked = !!saved.run
  $('realLeashJumpQ').value = ['ignore', 'jump', 'forward', 'right'].includes(saved.jumpQAction) ? saved.jumpQAction : 'ignore'
  applyRealisticLeash(false)
}

function ruskOptions () {
  return {
    logDirectory: $('ruskLogDirectory').value.trim(),
    scanExisting: $('ruskScanExisting').checked,
    features: Object.fromEntries([...document.querySelectorAll('[data-rusk-feature]')].map(input => [input.dataset.ruskFeature, input.checked]))
  }
}

function renderRuskState (state) {
  if (!state) return
  setPill('ruskState', !!state.running, 'running', 'off')
  if (state.logDirectory && !$('ruskLogDirectory').value) $('ruskLogDirectory').value = state.logDirectory
  const values = state.values || {}
  const held = [values.pistol && 'Pistol', values.fire && 'Fire', values.weld && 'Welder', values.duoRight && 'Duo R', values.duoLeft && 'Duo L', values.aviWeapon && 'Avi weapon', values.uasrfWeapon && 'UASRF weapon'].filter(Boolean)
  setText('ruskValues', `Dead: ${!!values.dead} · Team: ${values.team || 0} · ${held.length ? held.join(', ') : tl('no pickups held')}`)
  const logName = state.currentLog ? state.currentLog.split(/[\\/]/).pop() : 'waiting for a VRChat output log'
  setText('ruskOut', state.lastError ? tl('Error: ') + state.lastError : `${state.running ? tl('Watching') : tl('Stopped')} · ${logName}`)
}

function twitchInteractiveOptions () {
  return {
    parameter: $('twitchInteractiveParameter').value.trim() || 'twitch',
    pulseMs: Math.max(100, Number($('twitchInteractivePulse').value) || 750),
    mappings: $('twitchInteractiveMappings').value,
    enabled: true
  }
}

function renderTwitchInteractive (state = {}) {
  setPill('twitchInteractiveState', !!state.running, state.running ? 'running' : 'off', 'off')
  const connections = state.running
    ? `Chat ${state.chatConnected ? 'connected' : 'connecting'} · Rewards ${state.rewardsConnected ? 'connected' : 'connecting'}`
    : 'Stopped'
  const last = state.lastTrigger
    ? ` · Last: ${state.lastTrigger.source} ${state.lastTrigger.match} → ${state.lastTrigger.value}${state.lastTrigger.user ? ` by ${state.lastTrigger.user}` : ''}`
    : ''
  setText('twitchInteractiveOut', state.error ? tl('Error: ') + state.error : connections + last)
}

async function restoreTwitchInteractive (autoStart) {
  try {
    const state = await api.oscAppsTwitchInteractiveGet()
    const saved = state.saved || {}
    $('twitchInteractiveParameter').value = saved.parameter || 'twitch'
    $('twitchInteractivePulse').value = saved.pulseMs || 750
    $('twitchInteractiveMappings').value = saved.mappings || ''
    renderTwitchInteractive(state)
    if (autoStart && saved.enabled && !state.running) {
      try { renderTwitchInteractive(await api.oscAppsTwitchInteractiveStart(saved)) } catch (err) { setText('twitchInteractiveOut', tl('Error: ') + err.message) }
    }
  } catch (err) { setText('twitchInteractiveOut', tl('Error: ') + err.message) }
}

async function loadOscApps () {
  await restoreRealisticLeash()
  await restoreOscDigitalClock()
  await restoreOscQr()
  await restoreShazamOsc()
  await loadOscCaptureSources()
  await restoreTwitchInteractive(false)
  try {
    const rusk = await api.oscAppsRuskGet()
    const saved = rusk.saved || {}
    $('ruskLogDirectory').value = saved.logDirectory || rusk.logDirectory || ''
    $('ruskScanExisting').checked = !!saved.scanExisting
    document.querySelectorAll('[data-rusk-feature]').forEach(input => { input.checked = saved.features?.[input.dataset.ruskFeature] !== false })
    renderRuskState(rusk)
  } catch (err) { setText('ruskOut', tl('Error: ') + err.message) }
}

$('ruskStart').addEventListener('click', async () => {
  try { renderRuskState(await api.oscAppsRuskStart(ruskOptions())) } catch (err) { setText('ruskOut', tl('Error: ') + err.message) }
})
$('ruskStop').addEventListener('click', async () => { try { renderRuskState(await api.oscAppsRuskStop()) } catch (err) { setText('ruskOut', tl('Error: ') + err.message) } })
api.on('oscApps:ruskUpdate', renderRuskState)
// Rusk/Twitch Interactive settings previously only persisted as a side
// effect of clicking Start - editing a field while already running (or
// before ever starting) had no way to save. Autosave the fields directly,
// preserving whatever "enabled" state is already stored so a field edit
// alone can never flip the feature to auto-start on next launch.
async function saveRuskOptionsOnly () {
  const current = await api.getSetting('oscApps.ruskLaserdome', {})
  await api.saveSetting('oscApps.ruskLaserdome', { ...current, ...ruskOptions(), enabled: current.enabled })
}
;['ruskLogDirectory', 'ruskScanExisting'].forEach(id => $(id).addEventListener('change', saveRuskOptionsOnly))
document.querySelectorAll('[data-rusk-feature]').forEach(input => input.addEventListener('change', saveRuskOptionsOnly))

$('twitchInteractiveStart').addEventListener('click', async () => {
  try {
    setText('twitchInteractiveOut', tl('Connecting to Twitch chat and rewards…'))
    renderTwitchInteractive(await api.oscAppsTwitchInteractiveStart(twitchInteractiveOptions()))
  } catch (err) { setText('twitchInteractiveOut', tl('Error: ') + err.message) }
})
$('twitchInteractiveStop').addEventListener('click', async () => renderTwitchInteractive(await api.oscAppsTwitchInteractiveStop()))
api.on('oscApps:twitchInteractiveUpdate', renderTwitchInteractive)
async function saveTwitchInteractiveOptionsOnly () {
  const current = await api.getSetting('oscApps.twitchInteractive', {})
  await api.saveSetting('oscApps.twitchInteractive', { ...current, ...twitchInteractiveOptions(), enabled: current.enabled })
}
;['twitchInteractiveParameter', 'twitchInteractivePulse', 'twitchInteractiveMappings'].forEach(id => $(id).addEventListener('change', saveTwitchInteractiveOptionsOnly))
;['realLeashEnable', 'realLeashStrength', 'realLeashRun', 'realLeashJumpQ'].forEach(id => $(id).addEventListener('change', () => applyRealisticLeash(true)))
;['oscClockEnable', 'oscClockInterval', 'oscClockLegacyDow', 'oscClockVrcosc', 'oscClock24Hour', 'oscClockDateTimeInts'].forEach(id => $(id).addEventListener('change', () => applyOscDigitalClock(true)))
$('oscClockSync').addEventListener('click', () => oscDigitalClock.syncNow())
$('oscQrStart').addEventListener('click', async () => { saveOscQrConfig(); await oscQr.start() })
$('oscQrStop').addEventListener('click', () => oscQr.stop())
$('oscQrClear').addEventListener('click', () => oscQr.clearHistory())
;['oscQrInterval', 'oscQrChatbox', 'oscQrSaveHistory'].forEach(id => $(id).addEventListener('change', saveOscQrConfig))
$('shazamRecognize').addEventListener('click', async () => { saveShazamConfig(); await shazamOsc.recognizeNow() })
$('shazamStop').addEventListener('click', () => shazamOsc.stopAudio())
$('shazamLive').addEventListener('change', async e => { saveShazamConfig(); await shazamOsc.setLive(e.target.checked) })
;['shazamProvider', 'shazamToken', 'shazamAcrHost', 'shazamAcrKey', 'shazamAcrSecret', 'shazamLiveInterval', 'shazamChatbox'].forEach(id => $(id).addEventListener('change', saveShazamConfig))
$('shazamDashboard').addEventListener('click', () => api.openExternal($('shazamProvider').value === 'acrcloud' ? 'https://console.acrcloud.com/' : 'https://dashboard.audd.io/'))
$('shazamHistory').addEventListener('click', e => { const button = e.target.closest('.shazam-open'); if (button) api.openExternal(decodeURIComponent(button.dataset.url)) })
$('oscAppsCaptureRefresh').addEventListener('click', loadOscCaptureSources)
$('oscAppsCaptureSource').addEventListener('change', async e => {
  await api.oscAppsSelectCaptureSource(e.target.value)
  await api.saveSetting('oscApps.captureSource', e.target.value)
})
document.querySelector('[data-tab="oscapps"]').addEventListener('click', loadOscApps)

async function loadOscCaptureSources () {
  try {
    const saved = await api.getSetting('oscApps.captureSource', '')
    const result = await api.oscAppsCaptureSources()
    const select = $('oscAppsCaptureSource')
    select.innerHTML = '<option value="">Primary display</option>' + result.sources.map(source => `<option value="${esc(source.id)}">${esc(source.name)}</option>`).join('')
    const selected = result.sources.some(source => source.id === saved) ? saved : result.selected
    select.value = result.sources.some(source => source.id === selected) ? selected : ''
    await api.oscAppsSelectCaptureSource(select.value)
    // Main resolves with an `error` field (rather than rejecting) when the
    // OS/compositor never returned a capture list (e.g. no Wayland portal) -
    // still falls back to "Primary display" above, but surface why nothing
    // else showed up instead of silently looking like there's just one screen.
    setText('oscQrOut', result.error ? tl('Could not list capture sources: {error}', { error: result.error }) : '')
  } catch (err) { setText('oscQrOut', tl('Could not list capture sources: {error}', { error: err.message })) }
}

/* ---------------- tools: Emerald Sound System (rf_ESS) ---------------- */
function essSend (name, value, type) { try { sendParam('/avatar/parameters/rf_ESS/' + name, value, type) } catch (_) {} }
$('essAudio').addEventListener('change', e => { essAudioReactive = e.target.checked; api.saveSetting('essAudioReactive', essAudioReactive); setText('essOut', essAudioReactive ? 'rf_ESS/Float follows audio.' : tl('Audio-reactive off.')) })
$('essFloat').addEventListener('input', e => {
  const v = Number(e.target.value)
  setText('essFloatVal', v.toFixed(2))
  if (!essAudioReactive) essSend('Float', v, 'float') // manual only matters when not audio-driven
})
document.querySelectorAll('.ess-bool').forEach(cb => cb.addEventListener('change', () => {
  essSend(cb.dataset.ess, cb.checked, 'bool')
  setText('essOut', `rf_ESS/${cb.dataset.ess} = ${cb.checked}`)
}))

/* ---------------- CPU temperature via LibreHardwareMonitor (modules/stats/hardwareMonitor.js) ---------------- */
;(function setupHwmon () {
  if (!$('hwmonCard')) return
  let busy = false
  async function refresh (note) {
    let s
    try { s = await api.hwmonStatus() } catch (_) { return }
    if (!s || !s.supported) { setText('hwmonOut', tl('Windows only.')); setPill('hwmonState', false, '', 'n/a'); return }
    const temp = Number.isFinite(s.cpuTemp) ? `${s.cpuTemp}°C` : ''
    setPill('hwmonState', !!temp, temp || 'on', s.running ? 'starting' : 'off')
    const parts = []
    if (s.otherMonitor) parts.push(`${s.otherMonitor} is running${temp ? '' : ' - if no temperature shows, use LibreHardwareMonitor instead'}.`)
    if (!s.installed) parts.push('LibreHardwareMonitor is not downloaded yet.')
    else parts.push(`LibreHardwareMonitor ${s.version || ''} is ${s.running ? 'running' : 'installed but not running'}.`)
    if (s.needsAdmin) parts.push('It is running without admin rights, so Windows won\'t let it read the CPU sensors. Press "Restart as admin" and accept the Windows prompt.')
    else if (s.running && !s.reachable) parts.push('Its web server is not answering yet. If you started it yourself, press "Restart as admin" so KitsuNexus starts it with the right settings.')
    else if (s.running && !temp) parts.push('Waiting for its first reading…')
    if (temp) parts.push(`CPU ${temp}`)
    if (s.busy) parts.push(`(${s.busy}…)`)
    if (note) parts.push(note)
    setText('hwmonOut', parts.join(' '))
    $('hwmonInstall').textContent = s.installed ? tl('Update') : tl('Download & start')
    const restart = s.running && (s.needsAdmin || !s.reachable)
    $('hwmonStart').textContent = restart ? tl('Restart as admin') : tl('Start')
    $('hwmonStart').disabled = !s.installed || (s.running && !restart)
    $('hwmonStart').dataset.restart = restart ? '1' : ''
    $('hwmonStop').disabled = !s.running
    $('hwmonAuto').checked = !!s.autoStart
    $('hwmonAuto').disabled = !s.installed
  }
  async function act (label, fn) {
    if (busy) return
    busy = true; setText('hwmonOut', label + '…')
    try {
      const r = await fn()
      const note = r && r.ok === false ? `⚠ ${r.error}` : (r && r.start && r.start.ok === false ? `⚠ ${r.start.error}` : (r && (r.via === 'uac' || (r.start && r.start.via === 'uac')) ? 'Accept the Windows admin prompt to let it read the sensors.' : ''))
      await refresh(note)
    } finally { busy = false }
  }
  $('hwmonInstall').addEventListener('click', () => act('Downloading LibreHardwareMonitor', () => api.hwmonInstall()))
  $('hwmonStart').addEventListener('click', () => $('hwmonStart').dataset.restart
    ? act('Restarting as admin (accept the Windows prompt)', () => api.hwmonRestartElevated())
    : act('Starting (accept the Windows prompt)', () => api.hwmonStart()))
  $('hwmonStop').addEventListener('click', () => act('Stopping', () => api.hwmonStop()))
  $('hwmonAuto').addEventListener('change', () => act($('hwmonAuto').checked ? 'Setting up (accept the admin prompt)' : 'Removing (accept the admin prompt)', () => api.hwmonSetAutoStart($('hwmonAuto').checked)))
  refresh()
  setInterval(() => { if (!busy && $('stats') && $('stats').classList.contains('active')) refresh() }, 10000)
})()

/* ---------------- tools: Photo auto-upload (modules/integrations/media/photoUploader.js) ---------------- */
;(function setupPhotoUpload () {
  if (!$('photoUploadCard')) return
  const KIND_HELP = {
    community: 'Join the NekoSune Community Discord, run /vrchatupload key and paste your personal key (nkvrm_…). Run it again if the key ever leaks - the old one stops working.',
    server: 'Invite Nekumi to your server, open the Nekumi dashboard → your server → Integrations → VRChat, create an integration for a channel and paste its key (nkvrc_…). Each key always posts to the channel it was made for.',
    webhook: 'Discord: channel settings → Integrations → Webhooks → New webhook → Copy webhook URL. Anyone with the URL can post to that channel, so keep it private.',
    custom: 'Any compatible upload URL (the old bot or a self-hosted one). {serverId} and {channelId} in the URL are filled in from the boxes below.'
  }
  const KEY_LABEL = { community: ['Community key', 'nkvrm_…'], server: ['Server integration key', 'nkvrc_…'], webhook: ['Webhook URL', 'https://discord.com/api/webhooks/…'], custom: ['Key (sent as Bearer)', 'key'] }
  const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); Object.assign(n, props); for (const k of kids) n.append(k); return n }
  function kindChanged () {
    const k = $('photoUpKind').value
    setText('photoUpKindHelp', KIND_HELP[k])
    $('photoUpCustomBox').style.display = k === 'custom' ? '' : 'none'
    setText('photoUpKeyLabel', KEY_LABEL[k][0]); $('photoUpKey').placeholder = KEY_LABEL[k][1]
  }
  function renderDest (d) {
    const row = el('div', { className: 'rb-card' })
    row.style.cssText = 'padding:8px 10px'
    const top = el('div', { className: 'row' }); top.style.cssText = 'align-items:center;gap:8px;flex-wrap:wrap'
    const toggle = el('input', { type: 'checkbox', checked: d.enabled, title: 'Upload to this destination' })
    toggle.addEventListener('change', async () => { await api.photoUploadUpdateDestination(d.id, { enabled: toggle.checked }); refresh() })
    const status = d.needsRules ? '⚠ review the rules first' : (!d.hasKey ? '⚠ no key' : (d.ready ? '✓ ready' : 'paused'))
    top.append(toggle, el('b', { textContent: d.name }), el('span', { className: 'pill', textContent: d.kindLabel }), el('span', { className: 'muted', textContent: status }))
    const info = el('div', { className: 'muted' }); info.style.cssText = 'font-size:.76rem;margin-top:3px'
    info.textContent = [d.where, d.visibility === 'public' ? tl('Public') : d.visibility === 'private' ? tl('Private') : '', `${d.keyType}: ${d.keyHint}`, d.rules.length && !d.needsRules ? tl('{n} rule(s) accepted', { n: d.rules.length }) : '', d.infoError ? `⚠ ${d.infoError}` : ''].filter(Boolean).join('  ·  ')
    const actions = el('div', { className: 'row' }); actions.style.cssText = 'gap:6px;margin-top:6px;flex-wrap:wrap'
    const out = el('span', { className: 'muted' }); out.style.fontSize = '.76rem'
    const btn = (label, fn, cls = 'btn ghost') => { const b = el('button', { className: cls, textContent: label }); b.style.cssText = 'padding:3px 10px;font-size:.75rem'; b.addEventListener('click', fn); return b }
    row.append(top, info)
    if (d.needsRules) {
      const rules = el('ol'); rules.style.cssText = 'margin:6px 0 0 18px;font-size:.78rem'
      for (const r of d.rules) rules.append(el('li', { textContent: r }))
      row.append(el('div', { className: 'muted', textContent: tl('{name} has rules for posted photos. Uploads to it are paused until you accept them (and again if they change):', { name: d.where || d.name }) }), rules)
      actions.append(btn(tl('Accept rules'), async () => { await api.photoUploadAcceptRules(d.id); refresh() }, 'btn'))
    }
    actions.append(
      btn(tl('Test'), async () => { out.textContent = tl('Checking…'); const r = await api.photoUploadTest(d.id); out.textContent = (r.ok ? '✓ ' : '✗ ') + r.message; refresh(false) }),
      btn(tl('Change key'), async () => {
        const key = await promptDialog(d.kind === 'webhook' ? tl('New webhook URL for {name}:', { name: d.name }) : tl('New key for {name}:', { name: d.name }))
        if (key && key.trim()) { const r = await api.photoUploadUpdateDestination(d.id, { key: key.trim() }); out.textContent = r.ok ? tl('Key updated') : r.error; refresh() }
      }),
      btn(tl('Remove'), async () => { if (confirm(tl('Remove {name}?', { name: d.name }))) { await api.photoUploadRemoveDestination(d.id); refresh() } }),
      out)
    row.append(actions)
    return row
  }
  function renderHistory (list) {
    const box = $('photoUpHistory'); box.replaceChildren()
    if (!list.length) { box.textContent = tl('Nothing uploaded yet.'); return }
    for (const h of list.slice(0, 15)) {
      const when = clockSync.format(new Date(h.time), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      const dests = h.results.map(r => (r.success ? '✓ ' : '✗ ') + r.name + (r.duplicate ? ' (already there)' : '')).join(' · ')
      const line = el('div', { textContent: `${when} · ${h.worldName || h.worldId || 'No world info'}${h.playerCount ? ` · 👥 ${h.playerCount}` : ''} · ${dests}` })
      line.title = h.error || h.file
      if (!h.success) line.style.color = '#f59e0b'
      box.append(line)
    }
  }
  async function refresh (redrawDests = true) {
    let s
    try { s = await api.photoUploadState() } catch (_) { return }
    $('photoUpEnabled').checked = s.enabled
    $('photoUpMeta').checked = s.includeMetadata
    $('photoUpPlayers').checked = s.includePlayers
    setPill('photoUpState', s.watching, 'on', 'off')
    setText('photoUpActivity', s.activity + (s.queued ? ' · ' + tl('{n} waiting', { n: s.queued }) : ''))
    if (redrawDests) {
      const box = $('photoUpDests'); box.replaceChildren()
      if (!s.destinations.length) box.append(el('div', { className: 'muted', textContent: 'No destinations yet - add one below.' }))
      for (const d of s.destinations) box.append(renderDest(d))
    }
    renderHistory(s.history)
  }
  for (const [id, key] of [['photoUpEnabled', 'enabled'], ['photoUpMeta', 'includeMetadata'], ['photoUpPlayers', 'includePlayers']]) {
    $(id).addEventListener('change', async () => { await api.photoUploadSetOptions({ [key]: $(id).checked }); refresh() })
  }
  $('photoUpKind').addEventListener('change', kindChanged)
  $('photoUpAdd').addEventListener('click', async () => {
    const r = await api.photoUploadAddDestination({
      kind: $('photoUpKind').value, name: $('photoUpName').value, key: $('photoUpKey').value,
      url: $('photoUpUrl').value, serverId: $('photoUpServerId').value, channelId: $('photoUpChannelId').value
    })
    if (!r.ok) { setText('photoUpAddOut', r.error); return }
    for (const id of ['photoUpName', 'photoUpKey', 'photoUpUrl', 'photoUpServerId', 'photoUpChannelId']) $(id).value = ''
    setText('photoUpAddOut', tl('✓ Added {name} - checking the server…', { name: r.destination.name }))
    refresh()
  })
  $('photoUpImport').addEventListener('click', async () => {
    const r = await api.photoUploadImport()
    if (r.cancelled) return
    setText('photoUpAddOut', !r.ok ? r.error : r.added ? tl('✓ Imported {name}. Now press “Change key” on it and paste its key.', { name: r.destination.name }) : tl('{name} is already in the list.', { name: r.destination.name }))
    refresh()
  })
  api.on('photoUpload:event', e => {
    if (e.type === 'activity') setText('photoUpActivity', e.activity)
    else refresh(e.type === 'destinations' || e.type === 'uploaded')
  })
  kindChanged()
  refresh()
})()

/* ---------------- tools: Screenshot Metadata (VRCX-style) ---------------- */
// Screenshot gallery (main: screenshots:* IPC, modules/vrchat/tools/screenshotMetadata.js)
;(function setupShotGallery () {
  if (!$('shotGalleryGrid')) return
  const PAGE = 48
  let offset = 0; let query = ''; let items = []; let loading = false; let token = 0
  let posted = {} // path -> destination names that already have it
  const selected = new Set() // paths
  let selecting = false; let uploading = false; let stopUpload = false
  const grid = $('shotGalleryGrid')
  const thumbObserver = new IntersectionObserver(entries => {
    for (const en of entries) {
      if (!en.isIntersecting) continue
      const img = en.target; thumbObserver.unobserve(img)
      api.screenshotsThumb(img.dataset.path, Number(img.dataset.mtime)).then(url => { if (url) img.src = url }).catch(() => {})
    }
  }, { rootMargin: '200px' })
  const card = (it, i) => {
    const m = it.meta || {}; const w = (m.world && m.world.name) || (m.world && m.world.id ? tl('Unknown world') : 'No world info')
    const when = clockSync.format(new Date(m.takenAt || it.takenAt || it.mtimeMs), { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    const players = (m.players || []).length
    return `<div class="shot" data-i="${i}" tabindex="0" style="position:relative;cursor:pointer;border:1px solid var(--border);border-radius:8px;overflow:hidden;background:rgba(0,0,0,.2)">
      <img data-path="${esc(it.path)}" data-mtime="${Number(it.mtimeMs) || 0}" alt="" style="width:100%;aspect-ratio:16/9;object-fit:cover;display:block;background:#111">
      <span data-posted hidden style="position:absolute;top:5px;right:5px;background:rgba(10,40,25,.92);color:#8ff0bd;border-radius:6px;padding:1px 6px;font-size:.68rem">✓ posted</span>
      <span data-tick hidden style="position:absolute;top:5px;left:5px;background:var(--accent);color:#fff;border-radius:6px;padding:1px 7px;font-size:.78rem;font-weight:700">✓</span>
      <div style="padding:5px 7px;font-size:.74rem"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${esc(w)}">🌍 ${esc(w)}</div>
      <div class="muted">${esc(when)}${players ? ` · 👥 ${players}` : ''}</div></div></div>`
  }
  function paintCards () {
    for (const c of grid.querySelectorAll('.shot')) {
      const it = items[Number(c.dataset.i)]; if (!it) continue
      const where = posted[it.path] || []; const on = selected.has(it.path)
      const badge = c.querySelector('[data-posted]'); badge.hidden = !where.length; badge.title = where.length ? 'Already posted to ' + where.join(', ') : ''
      c.querySelector('[data-tick]').hidden = !on
      c.style.outline = on ? '2px solid var(--accent)' : ''
      if (selecting) c.setAttribute('aria-pressed', String(on)); else c.removeAttribute('aria-pressed')
    }
    setText('shotSelectCount', tl('{n} selected', { n: selected.size }))
    $('shotSelectUpload').disabled = !uploading && !selected.size
    $('shotSelectUpload').textContent = uploading ? tl('Stop') : tl('📤 Upload to Discord')
    $('shotSelectUnposted').disabled = $('shotSelectClear').disabled = uploading
  }
  async function checkPosted (list, my) {
    const r = await api.photoUploadCheckPosted(list.map(it => it.path)).catch(err => ({ posted: {}, errors: [err.message] }))
    if (my !== token) return
    Object.assign(posted, r.posted)
    setText('shotPostedOut', (r.errors || []).length ? tl('Could not check some destinations: {errors}', { errors: r.errors.join(' · ') }) : '')
    paintCards()
  }
  async function uploadSelected () {
    if (uploading) { stopUpload = true; setText('shotSelectOut', tl('Stopping after this photo…')); return }
    const list = [...selected]; let ok = 0; let failed = 0; let lastError = ''; let done = 0
    uploading = true; stopUpload = false; paintCards()
    for (const file of list) {
      if (stopUpload) break
      setText('shotSelectOut', tl('Uploading {a} of {b}…', { a: done + 1, b: list.length }))
      const r = await api.photoUploadFile(file).catch(err => ({ ok: false, error: err.message }))
      done++
      if (r.ok) { ok++; selected.delete(file) } else { failed++; lastError = r.error || 'failed' }
      const names = r.entry ? r.entry.results.filter(x => x.success).map(x => x.name) : []
      if (names.length) posted[file] = [...new Set([...(posted[file] || []), ...names])]
      paintCards()
      if (!r.ok && /^No ready upload destination/.test(lastError)) break // every other photo would fail the same way
    }
    uploading = false; paintCards()
    setText('shotSelectOut', tl('{n} posted', { n: ok }) + (failed ? ', ' + tl('{n} failed ({error}). Failed photos stay selected.', { n: failed, error: lastError }) : '') + (stopUpload ? ' · ' + tl('stopped') : ''))
  }
  const showDetail = it => {
    const m = it.meta || {}; const el = $('shotGalleryDetail'); el.style.display = ''
    const world = m.world || {}
    el.innerHTML = `<div style="font-weight:600">${esc(world.name || tl('Unknown world'))}</div>
      <div>${esc(clockSync.formatDateTime(new Date(m.takenAt || it.takenAt || it.mtimeMs)))}${m.author && m.author.displayName ? ` · by ${esc(m.author.displayName)}` : ''}${m.source ? ` · metadata: ${esc(m.source)}` : ''}</div>
      ${(m.players || []).length ? `<div style="margin-top:4px">👥 ${m.players.map(p => esc(p.displayName)).join(', ')}</div>` : '<div style="margin-top:4px">No player list stored in this photo.</div>'}
      <div class="row" style="margin-top:6px">
        <button class="btn ghost" data-act="open">Open</button>
        <button class="btn ghost" data-act="reveal">Show in folder</button>
        ${world.id ? '<button class="btn ghost" data-act="world">World page</button>' : ''}
        <button class="btn ghost" data-act="upload" title="Post this photo to your Photo auto-upload destinations">📤 Upload to Discord</button>
        <span class="muted" data-out="upload" style="font-size:.76rem"></span>
      </div>`
    el.querySelectorAll('button[data-act]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.act === 'open') api.screenshotsOpen(it.path)
      else if (b.dataset.act === 'reveal') api.screenshotsReveal(it.path)
      else if (b.dataset.act === 'world') api.openExternal(`https://vrchat.com/home/world/${encodeURIComponent(world.id)}`)
      else if (b.dataset.act === 'upload') {
        const out = el.querySelector('[data-out="upload"]')
        b.disabled = true; out.textContent = tl('Uploading…')
        api.photoUploadFile(it.path).then(r => {
          const dests = r.entry ? r.entry.results.map(x => (x.success ? '✓ ' : '✗ ') + x.name + (x.duplicate ? ' (already there)' : '')).join(' · ') : ''
          if (r.entry) { posted[it.path] = r.entry.results.filter(x => x.success).map(x => x.name); paintCards() }
          out.textContent = dests || r.error || (r.ok ? tl('Uploaded') : tl('Failed'))
        }).catch(err => { out.textContent = String(err.message || err) }).finally(() => { b.disabled = false })
      }
    }))
  }
  async function load (reset) {
    if (loading && !reset) return // "Load more" waits; a new search supersedes (token drops stale results)
    loading = true
    const my = ++token
    if (reset) { offset = 0; posted = {}; if (!uploading) selected.clear(); items = []; grid.innerHTML = ''; $('shotGalleryDetail').style.display = 'none' }
    query = $('shotGallerySearch').value.trim()
    setText('shotGalleryCount', query && reset ? tl('searching…') : 'loading…')
    const r = await api.screenshotsList({ offset, limit: PAGE, query }).catch(err => ({ ok: false, error: err.message }))
    if (my !== token) return
    loading = false
    if (!r.ok) { setText('shotGalleryCount', tl('Error: ') + (r.error || '')); return }
    const start = items.length
    items = items.concat(r.items)
    grid.insertAdjacentHTML('beforeend', r.items.map((it, k) => card(it, start + k)).join(''))
    grid.querySelectorAll('img[data-path]:not([src])').forEach(img => thumbObserver.observe(img))
    offset += r.items.length
    paintCards()
    if (r.items.length) checkPosted(r.items, my)
    setText('shotGalleryCount', query ? tl('{n} photo(s) matching "{query}"', { n: r.total, query }) : tl('{n} photo(s)', { n: r.total }))
    $('shotGalleryMore').style.display = offset < r.total ? '' : 'none'
    if (!r.total) grid.innerHTML = `<div class="muted">${query ? tl('No photos match.') : 'No VRChat screenshots found in ' + esc(r.dir || 'the photos folder') + '.'}</div>`
  }
  const pick = c => {
    const it = items[Number(c.dataset.i)]
    if (!selecting) { showDetail(it); return }
    if (uploading) return
    if (selected.has(it.path)) selected.delete(it.path); else selected.add(it.path)
    paintCards()
  }
  grid.addEventListener('click', e => { const c = e.target.closest('.shot'); if (c) pick(c) })
  grid.addEventListener('keydown', e => { const c = e.target.closest('.shot'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(c) } })
  $('shotSelectMode').addEventListener('click', () => {
    if (uploading) return
    selecting = !selecting
    if (!selecting) selected.clear()
    $('shotSelectMode').textContent = selecting ? tl('Done selecting') : tl('Select photos')
    $('shotSelectMode').setAttribute('aria-pressed', String(selecting))
    $('shotSelectBar').style.display = selecting ? '' : 'none'
    setText('shotSelectOut', ''); paintCards()
  })
  $('shotSelectUpload').addEventListener('click', uploadSelected)
  $('shotSelectUnposted').addEventListener('click', () => { for (const it of items) if (!(posted[it.path] || []).length) selected.add(it.path); paintCards() })
  $('shotSelectClear').addEventListener('click', () => { selected.clear(); setText('shotSelectOut', ''); paintCards() })
  $('shotGalleryLoad').addEventListener('click', () => load(true))
  $('shotGallerySearch').addEventListener('keydown', e => { if (e.key === 'Enter') load(true) })
  $('shotGalleryMore').addEventListener('click', () => load(false))
  api.on('screenshots:progress', p => { if (loading && query) setText('shotGalleryCount', tl('searching… {done}/{total} (first search reads each photo once)', { done: p.done, total: p.total })) })
})()

if ($('screenshotMetaEnable')) {
  $('screenshotMetaEnable').addEventListener('change', async e => {
    const enabled = e.target.checked
    api.saveSetting('screenshotMetadata', enabled)
    await api.screenshotMetadataSet(enabled)
    setText('screenshotMetaOut', enabled ? tl('Watching for new VRChat photos…') : tl('Off'))
  })
}

/* ---------------- tools: auto-afk ---------------- */
function afkCfg () {
  return {
    enabled: $('afkEnable').checked,
    thresholdSec: parseInt($('afkThreshold').value, 10) || 120,
    toChatbox: $('afkToChatbox').checked,
    message: $('afkMessage').value || '💤 AFK since {time} ({mins}m)',
    backMessage: $('afkBackMessage').value || '👋 Back!'
  }
}
function applyAfk () {
  const c = afkCfg()
  api.saveSetting('afk', c)
  if (c.enabled) api.afkStart({ thresholdSec: c.thresholdSec })
  else { api.afkStop(); setPill('afkState', false); setText('afkOut', tl('Active')) }
}
;['afkEnable', 'afkThreshold', 'afkToChatbox', 'afkMessage', 'afkBackMessage'].forEach(id => $(id).addEventListener('change', applyAfk))
api.on('afk:update', s => {
  const c = afkCfg()
  setPill('afkState', s.afk, 'on')
  if (s.afk) {
    const since = s.since || Date.now()
    const mins = Math.max(0, Math.round((Date.now() - since) / 60000))
    const time = clockSync.formatTime(new Date(since), { hour: '2-digit', minute: '2-digit' })
    const msg = c.message.replace(/\{mins\}/g, mins).replace(/\{time\}/g, time)
    setText('afkOut', `AFK - ${msg}`)
    if (c.toChatbox && c.enabled) { sendChatboxMessage(msg, false); logLine(`OUT chatbox: ${msg}`) }
  } else {
    setText('afkOut', tl('Active'))
    if (c.toChatbox && c.enabled && c.backMessage) { sendChatboxMessage(c.backMessage, false); logLine(`OUT chatbox: ${c.backMessage}`) }
  }
})

/* ---------------- vrchat account (auto status) ---------------- */
let vrc2faMethod = 'totp'
let vrc2faNormal = 'totp' // what to go back to from "recovery code"
function show2faMethod () {
  const recovery = vrc2faMethod === 'recovery'
  setText('vrc2faHint', recovery ? tl('(one of the recovery codes you saved; each works once)') : vrc2faMethod === 'emailotp' ? tl('(emailed code)') : tl('(authenticator app)'))
  $('vrc2faCode').placeholder = recovery ? 'xxxx-xxxx' : '123456'
  $('vrc2faRecovery').textContent = recovery ? tl('Back to the normal code') : tl('Use a recovery code instead')
}
$('vrc2faRecovery').addEventListener('click', () => { vrc2faMethod = vrc2faMethod === 'recovery' ? vrc2faNormal : 'recovery'; $('vrc2faCode').value = ''; show2faMethod() })
function setAcctState (loggedIn, txt) {
  setPill('vrcAcctState', loggedIn, 'on')
  setText('vrcAcctState', loggedIn ? tl('logged in') : tl('logged out'))
  if (txt) setText('vrcAcctOut', txt)
}
$('vrcLogin').addEventListener('click', async () => {
  const u = $('vrcUser').value.trim(); const p = $('vrcPass').value
  if (!u || !p) { setText('vrcAcctOut', tl('Enter username + password')); return }
  setText('vrcAcctOut', tl('Logging in…'))
  const r = await api.vrchatLogin(u, p)
  $('vrcPass').value = ''
  if (r.ok && r.needs2fa) {
    vrc2faMethod = (r.methods || []).includes('emailOtp') ? 'emailotp' : 'totp'
    $('vrc2faRow').style.display = ''
    vrc2faNormal = vrc2faMethod
    show2faMethod()
    setText('vrcAcctOut', tl('2FA required - enter your code'))
  } else if (r.ok && r.user) {
    $('vrc2faRow').style.display = 'none'
    setAcctState(true, `Logged in as ${r.user.displayName} · status: ${r.user.status}`)
    await api.saveSetting('vrcUser', u)
    afterVrchatLogin()
  } else setText('vrcAcctOut', tl('Error: ') + (r.error || tl('login failed')))
})
$('vrc2faVerify').addEventListener('click', async () => {
  const code = $('vrc2faCode').value.trim(); if (!code) return
  setText('vrcAcctOut', tl('Verifying…'))
  const r = await api.vrchatVerify2fa(code, vrc2faMethod)
  if (r.ok && r.user) {
    $('vrc2faRow').style.display = 'none'; $('vrc2faCode').value = ''
    setAcctState(true, `Logged in as ${r.user.displayName} · status: ${r.user.status}`)
    await api.saveSetting('vrcUser', $('vrcUser').value.trim())
    afterVrchatLogin()
  } else setText('vrcAcctOut', tl('Error: ') + (r.error || tl('2FA failed')))
})
function afterVrchatLogin () {
  if ($('vrcAutoStatus').checked) api.vrchatAutoStatus(true)
  api.getSetting('eventGroups', []).then(groups => { trackedGroups = groups })
  loadRightbar(); loadNotifications(); loadProfileEditor(); renderVrchatAccounts()
}

// ---- Saved VRChat accounts (main: modules/vrchat/api/accounts.js) ----
async function renderVrchatAccounts (data) {
  const d = data && data.accounts ? data : await api.vrchatAccounts()
  const box = $('vrcAccountList'); box.replaceChildren()
  for (const a of d.accounts) {
    const row = document.createElement('div'); row.className = 'row'; row.style.cssText = 'justify-content:space-between;align-items:center;padding:5px 0;border-bottom:1px solid var(--border)'
    const name = document.createElement('span'); name.textContent = a.name + (a.id === d.currentId ? ' · in use' : a.expired ? ' · ' + tl('expired, log in again') : '')
    const buttons = document.createElement('span')
    const button = (text, fn) => { const b = document.createElement('button'); b.className = 'btn ghost'; b.style.cssText = 'padding:3px 10px;font-size:.74rem;margin-left:6px'; b.textContent = text; b.addEventListener('click', fn); buttons.append(b) }
    if (a.id !== d.currentId && !a.expired) button('Switch', () => switchVrchatAccount(a))
    button('Remove', async () => { if (await confirmDialog(tl('Remove the saved login for {name}?', { name: a.name }))) renderVrchatAccounts(await api.vrchatAccountForget(a.id)) })
    row.append(name, buttons); box.append(row)
  }
  if (!d.accounts.length) { const none = document.createElement('div'); none.className = 'muted'; none.style.fontSize = '.78rem'; none.textContent = d.canSave ? tl('No saved logins yet.') : tl('Windows encryption is not available, so logins can\'t be saved.'); box.append(none) }
}
async function switchVrchatAccount (account) {
  setText('vrcAcctOut', tl('Switching to {name}…', { name: account.name }))
  const r = await api.vrchatAccountSwitch(account.id)
  if (!r.ok) { setText('vrcAcctOut', tl('Error: ') + r.error); renderVrchatAccounts(); return }
  resetFriendsCache()
  setAcctState(true, `Logged in as ${r.user.displayName} · status: ${r.user.status}`)
  afterVrchatLogin()
}
$('vrcAccountsBox').addEventListener('toggle', () => { if ($('vrcAccountsBox').open) renderVrchatAccounts() })
$('vrcAccountSave').addEventListener('click', async () => {
  const r = await api.vrchatAccountSave()
  if (r.ok) renderVrchatAccounts(r); else setText('vrcAcctOut', tl('Error: ') + r.error)
})
$('vrcAccountAdd').addEventListener('click', async () => {
  const r = await api.vrchatAccountAdd()
  if (!r.ok) { setText('vrcAcctOut', tl('Error: ') + r.error); return }
  resetFriendsCache(); $('vrcUser').value = ''
  setAcctState(false, 'Login saved. Enter the other account above.')
  renderVrchatAccounts(r); loadRightbar(); $('vrcUser').focus()
})

// VRChat API traffic readout (VRChat tab) — what KitsuNexus has been asking VRChat for.
async function renderApiTraffic () {
  if (!$('vrcApiTraffic') || $('vrchat').offsetParent === null) return
  const s = await api.vrchatApiStats().catch(() => null); if (!s) return
  $('vrcApiTraffic').textContent = ' - ' + tl('{a}/min, {b} in 10 min', { a: s.lastMinute, b: s.last10Minutes }) + (s.queued ? ', ' + tl('{n} queued', { n: s.queued }) : '') + (s.rateLimited ? ' · ' + tl('⏸ paused by VRChat for {n}s', { n: s.rateLimitedForSeconds }) : '') + (s.times429 ? ' · ' + tl('{n}× told to slow down', { n: s.times429 }) : '')
  const top = $('vrcApiTop'); top.textContent = ''
  for (const t of s.topLast10Minutes) {
    const a = document.createElement('span'); a.textContent = t.endpoint; a.style.fontFamily = 'monospace'
    const b = document.createElement('span'); b.textContent = String(t.count)
    top.append(a, b)
  }
  if (!s.topLast10Minutes.length) top.textContent = tl('No requests in the last 10 minutes.')
}
setInterval(renderApiTraffic, 5000)
$('vrcLogout').addEventListener('click', async () => { await api.vrchatLogout(); resetFriendsCache(); setAcctState(false, 'Logged out'); renderVrchatAccounts(); $('vrcAutoStatus').checked = false; api.saveSetting('vrcAutoStatus', false) })
$('vrcAutoStatus').addEventListener('change', e => { api.saveSetting('vrcAutoStatus', e.target.checked); api.vrchatAutoStatus(e.target.checked); $('discordVrcStatus').disabled = e.target.checked })
const STATUS_KEY = { 'join me': 'join', active: 'active', 'ask me': 'ask', busy: 'busy', offline: 'busy' }
api.on('vrchat:account', s => {
  if (s.ok) {
    setAcctState(true, `${s.displayName} · ${s.status}${s.statusDescription ? ' - ' + s.statusDescription : ''}`)
    // Reflect the live VRChat status in the gate dropdown + profile editor.
    const key = STATUS_KEY[String(s.status || '').toLowerCase()]
    if (key && $('vrcAutoStatus').checked) $('discordVrcStatus').value = key
    if (s.status) $('peStatus').value = s.status
    if (s.statusDescription != null) $('peStatusDesc').value = s.statusDescription
  } else if (s.needs2fa) { $('vrc2faRow').style.display = ''; setText('vrcAcctOut', tl('2FA required')) } else if (s.error) setText('vrcAcctOut', tl('Error: ') + s.error)
})

/* ---------------- weather ---------------- */
function weatherCfg () { return { city: $('weatherCity').value.trim(), units: $('weatherUnits').value } }
function applyWeather () {
  const c = weatherCfg()
  api.saveSetting('weather', { enabled: $('weatherEnable').checked, city: c.city, units: c.units })
  if ($('weatherEnable').checked && c.city) { setPill('weatherState', true, 'on'); api.weatherStart(c) } else { setPill('weatherState', false); api.weatherStop(); setText('weatherOut', ' - ') }
}
;['weatherEnable', 'weatherCity', 'weatherUnits'].forEach(id => $(id).addEventListener('change', applyWeather))
api.on('weather:update', s => {
  if (s && s.ok) {
    const weatherText = `${s.desc} · ${s.temp}${s.unit} (feels ${s.feels}${s.unit}) · wind ${s.wind} ${s.windUnit}`
    setText('weatherOut', tl('{weather} · {temp} (feels {feels})', { weather: s.desc, temp: `${s.temp}${s.unit}`, feels: `${s.feels}${s.unit}` }))
    setText('weatherSub', tl('{city} · wind {wind} · toggle Weather on the Chatbox tab, or use {token} in a preset', { city: s.city, wind: `${s.wind} ${s.windUnit}`, token: '{weather}' }))
    composer.update({ weather: weatherText })
  } else { setText('weatherOut', ' - '); if (s && s.error) setText('weatherSub', s.error) }
})

/* ---------------- discord voice bot ---------------- */
function botCfg () { return { token: $('botToken').value.trim(), userId: $('botUserId').value.trim(), appId: $('botAppId').value.trim() } }

function botMode () { return $('botMode').value === 'official' ? 'official' : 'own' }
function syncBotModeUI () {
  const official = botMode() === 'official'
  $('botOwnFields').style.display = official ? 'none' : ''
  $('botOfficialFields').style.display = official ? '' : 'none'
}
$('botMode').addEventListener('change', async () => {
  await api.saveSetting('discordBotMode', botMode())
  syncBotModeUI()
})

async function refreshDiscordIdentityStatus () {
  const loggedIn = await api.discordIdentityStatus()
  setText('discordIdentityOut', loggedIn ? tl('Logged in with Discord') : tl('Not logged in'))
}
$('nekosuneBackendUrl').addEventListener('change', async () => {
  await api.saveSetting('nekosuneBackendUrl', $('nekosuneBackendUrl').value.trim())
  DEFAULT_DISCORD_APP_ID = await api.discordAppId()
  $('discordAppId').value = DEFAULT_DISCORD_APP_ID
})
$('discordIdentityLogin').addEventListener('click', async () => {
  setText('discordIdentityOut', tl('Opening Discord login…'))
  const r = await api.discordIdentityLogin()
  setText('discordIdentityOut', r.ok ? tl('Logged in with Discord') : (tl('Error: ') + (r.error || tl('login failed'))))
})
$('discordIdentityLogout').addEventListener('click', async () => {
  await api.discordIdentityLogout()
  setText('discordIdentityOut', tl('Not logged in'))
})
// main.js clears the stored session and fires this once the Activity status push gets a 401
// back — surface it instead of leaving the settings page silently claiming "Logged in".
api.on('discord:sessionExpired', () => {
  setText('discordIdentityOut', tl('Discord session expired - log in again'))
  toast(`<b>${tl('Discord session expired')}</b><br>${tl('Log in with Discord again in Settings to resume the Activity status push.')}`)
})

$('botStart').addEventListener('click', async () => {
  setText('botOut', tl('Connecting…'))
  if (botMode() === 'official') {
    const r = await api.officialBotStart()
    if (!r.ok) setText('botOut', tl('Error: ') + (r.error || 'failed'))
    return
  }
  const c = botCfg()
  await api.saveSetting('discordBotToken', c.token)
  await api.saveSetting('discordBot', { userId: c.userId, appId: c.appId })
  const r = await api.botStart(c)
  if (!r.ok) setText('botOut', tl('Error: ') + (r.error || 'failed'))
})
$('botStop').addEventListener('click', async () => {
  await (botMode() === 'official' ? api.officialBotStop() : api.botStop())
  setPill('botState', false); setText('botOut', tl('Stopped'))
})
$('botInvite').addEventListener('click', async () => {
  if (botMode() === 'official') {
    // The official bot can't be invited via a raw client-id link — it only
    // stays in a server added through the backend's own dashboard (see
    // server/src/authorizedGuilds.js), which also handles the Discord login.
    const backendUrl = await api.getNekosuneBackendUrl()
    const dashboardUrl = `${backendUrl}/dashboard`
    api.openExternal(dashboardUrl)
    setText('botOut', tl('Opened in your browser: ') + dashboardUrl)
    return
  }
  const url = await api.botInvite($('botAppId').value.trim())
  setText('botOut', url ? ('Invite (copy): ' + url) : tl('Connect first, or enter the Application ID for the invite link.'))
})
api.on('bot:update', s => {
  setPill('botState', s.connected, 'on')
  if ($('discordOscEnable')?.checked) {
    setPill('discordOscState', s.connected, s.connected ? 'connected' : 'waiting', 'off')
    sendParam(DISCORD_OSC_METADATA, true, 'bool')
    sendParam('/avatar/parameters/VRCOSC/Discord/Ready', !!s.connected, 'bool')
    sendParam('/avatar/parameters/VRCOSC/Discord/Mic', !!s.selfMute, 'bool')
    sendParam('/avatar/parameters/VRCOSC/Discord/Deafen', !!s.selfDeaf, 'bool')
    sendParam('/avatar/parameters/VRCOSC/Discord/ChannelUserCount', Number(s.userCount) || 0, 'int')
    sendParam('/avatar/parameters/VRCOSC/Discord/VoiceConnectionState', s.inVoice ? 1 : 0, 'int')
    setText('discordOscOut', s.connected ? (s.inVoice ? tl('{name} · {n} users', { name: s.channelName, n: s.userCount || 0 }) : tl('Connected · not in voice')) : (s.error ? tl('Error: ') + s.error : tl('Waiting for Discord Voice Bot')))
  }
  if (!s.connected) { if (s.error) setText('botOut', tl('Error: ') + s.error); return }
  const bits = []
  bits.push(s.inVoice ? `🔊 ${s.channelName} (${s.userCount})` : 'not in voice')
  if (s.selfMute) bits.push('🔇 muted')
  if (s.selfDeaf) bits.push('🔈 deafened')
  setText('botOut', bits.join(' · '))
  composer.update({ discordChannel: s.inVoice ? s.channelName : '', discordUsers: s.userCount || 0, discordMute: !!s.selfMute, discordDeaf: !!s.selfDeaf })
  if (s.callEvent === 'started') { logLine(tl('Discord call started')); setText('discordOscOut', tl('📞 Call started')) }
  if (s.callEvent === 'ended') { logLine(tl('Discord call ended')); setText('discordOscOut', tl('📞 Call ended')) }
})

/* ---------------- soundpad ---------------- */
function spOut (r) {
  const ok = !!(r && r.ok)
  setPill('soundpadState', ok, 'on'); $('soundpadState').textContent = ok ? 'ok' : 'error'
  setText('soundpadOut', ok ? 'OK' : (tl('Error: ') + ((r && r.error) || tl('Soundpad not running?'))))
}
$('soundpadPlay').addEventListener('click', async () => spOut(await api.soundpadCmd('play', parseInt($('soundpadIndex').value, 10) || 1)))
$('soundpadStop').addEventListener('click', async () => spOut(await api.soundpadCmd('stop')))
$('soundpadNext').addEventListener('click', async () => spOut(await api.soundpadCmd('next')))
$('soundpadPrev').addEventListener('click', async () => spOut(await api.soundpadCmd('previous')))
$('soundpadPause').addEventListener('click', async () => spOut(await api.soundpadCmd('pause')))
$('soundpadRandom').addEventListener('click', async () => spOut(await api.soundpadCmd('random')))
$('soundpadRefresh').addEventListener('click', async () => {
  const r = await api.soundpadList()
  if (r.ok) {
    $('soundpadList').innerHTML = r.list.map(x => `<div class="row" style="justify-content:space-between;padding:2px 0"><span>#${esc(x.index)} ${esc(x.title)}</span><button class="btn ghost sp-play" data-i="${esc(x.index)}" style="padding:2px 8px;font-size:.72rem">Play</button></div>`).join('') || 'Empty'
    spOut({ ok: true })
  } else spOut(r)
})
$('soundpadList').addEventListener('click', async e => { const b = e.target.closest('.sp-play'); if (b) spOut(await api.soundpadCmd('play', parseInt(b.dataset.i, 10))) })

/* ---------------- VoxBoard (voice-triggered soundboard) ---------------- */
let voxCfg = { micId: '', outputId: '', model: 'tiny', cooldown: 3, triggers: [] }
let voxBoard = null
const voxAudio = new Audio()
async function voxPlay (trigger) {
  if (!trigger) return
  if (trigger.kind === 'soundpad') return api.soundpadCmd('play', Number(trigger.index) || 1)
  if (!trigger.file) return
  voxAudio.pause()
  if (voxCfg.outputId && voxAudio.setSinkId) { try { await voxAudio.setSinkId(voxCfg.outputId) } catch (_) {} }
  voxAudio.src = 'file:///' + trigger.file.replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/').replace(/^([A-Za-z])%3A/, '$1:')
  voxAudio.volume = Math.max(0, Math.min(1, Number(trigger.volume ?? 1)))
  await voxAudio.play()
}
function ensureVoxBoard () {
  if (voxBoard) return voxBoard
  voxBoard = new VoxBoardController({
    transcribeLocal: opts => api.sttTranscribeLocal(opts),
    playSound: voxPlay,
    onUpdate: s => {
      setPill('voxState', s.running, s.running ? 'listening' : 'off')
      setText('voxOut', s.error ? `✗ ${s.error}` : `${s.status}${s.lastHeard ? ` · heard "${s.lastHeard}"` : ''}`)
      $('voxToggle').textContent = s.running ? tl('Stop listening') : tl('Start listening')
    }
  })
  return voxBoard
}
function voxConfigure () {
  if (voxBoard) voxBoard.configure({ micId: voxCfg.micId, model: voxCfg.model, language: voxCfg.model === 'tiny' ? 'en' : 'auto', cooldownMs: (Number(voxCfg.cooldown) || 0) * 1000, triggers: voxCfg.triggers })
}
function voxSave () { api.saveSetting('voxBoard', voxCfg); voxConfigure() }
function voxRenderTriggers () {
  const el = $('voxTriggers'); if (!el) return
  el.innerHTML = voxCfg.triggers.length
    ? voxCfg.triggers.map((t, i) => `<div class="row vox-row" data-i="${i}" style="gap:6px;align-items:center;margin:4px 0">
        <input type="checkbox" class="vox-on" ${t.enabled !== false ? 'checked' : ''} title="Enabled">
        <input type="text" class="vox-phrase" value="${esc(t.phrase || '')}" placeholder="say this…" style="flex:1;min-width:110px">
        <span class="muted" style="flex:1;min-width:90px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(t.kind === 'soundpad' ? 'Soundpad #' + t.index : t.file || '')}">${t.kind === 'soundpad' ? `Soundpad #<input type="number" class="vox-index" value="${esc(t.index || 1)}" min="1" style="width:60px">` : esc((t.file || '').split(/[\\/]/).pop())}</span>
        <button class="btn ghost vox-test" style="padding:3px 8px;font-size:.74rem">▶</button>
        <button class="btn danger vox-del" style="padding:3px 8px;font-size:.74rem">✖</button></div>`).join('')
    : '<div class="muted">No triggers yet.</div>'
}
async function voxFillDevices () {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices()
    const opts = kind => '<option value="">Default</option>' + devices.filter(d => d.kind === kind && d.deviceId !== 'default').map(d => `<option value="${esc(d.deviceId)}">${esc(d.label || kind)}</option>`).join('')
    $('voxMic').innerHTML = opts('audioinput'); $('voxMic').value = voxCfg.micId || ''
    $('voxOutput').innerHTML = opts('audiooutput'); $('voxOutput').value = voxCfg.outputId || ''
  } catch (_) {}
}
if ($('voxTriggers')) {
  api.getSetting('voxBoard', null).then(saved => {
    if (saved && typeof saved === 'object') voxCfg = { ...voxCfg, ...saved, triggers: Array.isArray(saved.triggers) ? saved.triggers : [] }
    $('voxModel').value = voxCfg.model; $('voxCooldown').value = voxCfg.cooldown
    voxRenderTriggers(); voxFillDevices()
  })
  $('voxMic').addEventListener('change', e => { voxCfg.micId = e.target.value; voxSave() })
  $('voxOutput').addEventListener('change', e => { voxCfg.outputId = e.target.value; voxSave() })
  $('voxModel').addEventListener('change', e => { voxCfg.model = e.target.value; voxSave() })
  $('voxCooldown').addEventListener('change', e => { voxCfg.cooldown = Math.max(0, Number(e.target.value) || 0); voxSave() })
  $('voxAddFile').addEventListener('click', async () => {
    const file = await api.voxboardPickSound(); if (!file) return
    voxCfg.triggers.push({ phrase: file.split(/[\\/]/).pop().replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), kind: 'file', file, enabled: true })
    voxSave(); voxRenderTriggers()
  })
  $('voxAddSoundpad').addEventListener('click', () => { voxCfg.triggers.push({ phrase: '', kind: 'soundpad', index: 1, enabled: true }); voxSave(); voxRenderTriggers() })
  $('voxTriggers').addEventListener('change', e => {
    const row = e.target.closest('.vox-row'); if (!row) return
    const t = voxCfg.triggers[Number(row.dataset.i)]; if (!t) return
    t.enabled = row.querySelector('.vox-on').checked
    t.phrase = row.querySelector('.vox-phrase').value.trim()
    const idx = row.querySelector('.vox-index'); if (idx) t.index = Math.max(1, parseInt(idx.value, 10) || 1)
    voxSave()
  })
  $('voxTriggers').addEventListener('click', e => {
    const row = e.target.closest('.vox-row'); if (!row) return
    const i = Number(row.dataset.i)
    if (e.target.closest('.vox-del')) { voxCfg.triggers.splice(i, 1); voxSave(); voxRenderTriggers() } else if (e.target.closest('.vox-test')) voxPlay(voxCfg.triggers[i]).catch(err => setText('voxOut', `✗ ${err.message}`))
  })
  $('voxToggle').addEventListener('click', async () => {
    const vb = ensureVoxBoard()
    if (vb.running) { vb.stop(); return }
    voxConfigure()
    setText('voxOut', tl('Starting… (the first start downloads the speech model)'))
    try { await vb.start() } catch (err) { setText('voxOut', `✗ ${err.message}`) }
  })
}

/* ---------------- SpotiOSC + DiscordOSC (OSC-in → action) ---------------- */
const DISCORD_OSC_METADATA = '/avatar/parameters/VRCOSC/Metadata/Modules/YUCP.VIRA.yeusepesmodules.discordosc'
const SPOTI_OSC_METADATA = '/avatar/parameters/VRCOSC/Metadata/Modules/YUCP.VIRA.yeusepesmodules.spotiosc'
let lastSpotiTrack = ''

function saveOscAppControl (id) {
  api.saveSetting(id, $(id).checked)
  if (id === 'discordOscEnable') {
    sendParam(DISCORD_OSC_METADATA, $(id).checked, 'bool')
    setPill('discordOscState', $(id).checked, $(id).checked ? 'waiting' : 'off', 'off')
  }
  if (id === 'spotiOscEnable') {
    sendParam(SPOTI_OSC_METADATA, $(id).checked, 'bool')
    sendParam('/avatar/parameters/SpotiOSC/Enabled', $(id).checked, 'bool')
    setPill('spotiOscState', $(id).checked, 'on', 'off')
    if ($(id).checked) refreshNowPlaying()
  }
}

;['spotiOscEnable', 'discordOscEnable'].forEach(id => $(id).addEventListener('change', () => saveOscAppControl(id)))
const SPOTI_MAP = {
  '/avatar/parameters/VRCOSC/Spotify/PlayPause': 'playpause',
  '/avatar/parameters/VRCOSC/Spotify/Next': 'next',
  '/avatar/parameters/VRCOSC/Spotify/Previous': 'previous',
  '/avatar/parameters/VRCOSC/Spotify/Stop': 'stop',
  '/avatar/parameters/VRCOSC/Media/Skip': 'next',
  '/avatar/parameters/VRCOSC/Media/Next': 'next',
  '/avatar/parameters/VRCOSC/Media/Previous': 'previous',
  '/avatar/parameters/SpotiOSC/Pause': 'playpause',
  '/avatar/parameters/SpotiOSC/NextTrack': 'next',
  '/avatar/parameters/SpotiOSC/PreviousTrack': 'previous'
}
let lastVrcoscMediaPlay = null

function publishSpotiState (media) {
  if (!$('spotiOscEnable')?.checked) return
  const found = !!media?.found
  const playing = found && media.status === 'Playing'
  const track = found ? `${media.artist || ''}|${media.title || ''}` : ''
  lastVrcoscMediaPlay = playing
  sendParam(SPOTI_OSC_METADATA, true, 'bool')
  sendParam('/avatar/parameters/SpotiOSC/Enabled', true, 'bool')
  sendParam('/avatar/parameters/SpotiOSC/IsPlaying', playing, 'bool')
  sendParam('/avatar/parameters/SpotiOSC/PlaybackPosition', Number(media?.progressMs) || 0, 'float')
  sendParam('/avatar/parameters/SpotiOSC/TrackDurationMs', Number(media?.durationMs) || 0, 'float')
  sendParam('/avatar/parameters/SpotiOSC/Timestamp', media?.durationMs ? Math.min(1, media.progressMs / media.durationMs) : 0, 'float')
  sendParam('/avatar/parameters/VRCOSC/Media/Play', playing, 'bool')
  if (track && track !== lastSpotiTrack) {
    lastSpotiTrack = track
    sendParam('/avatar/parameters/SpotiOSC/TrackChangedEvent', true, 'bool')
    setTimeout(() => sendParam('/avatar/parameters/SpotiOSC/TrackChangedEvent', false, 'bool'), 250)
  }
  setPill('spotiOscState', true, found ? (playing ? 'playing' : 'paused') : 'waiting', 'off')
  setText('spotiOscOut', found ? `${media.artist || tl('Unknown artist')} - ${media.title || tl('Unknown title')} · ${media.status || tl('Active')}` : tl('Waiting for a Windows media session'))
}

addOscListener((address, args) => {
  const val = args && args[0]
  oscQr.handleOsc(address, args)
  shazamOsc.handleOsc(address, args)
  if (address === '/avatar/change') {
    if ($('discordOscEnable')?.checked) sendParam(DISCORD_OSC_METADATA, true, 'bool')
    if ($('spotiOscEnable')?.checked) sendParam(SPOTI_OSC_METADATA, true, 'bool')
  }
  if ($('spotiOscEnable') && $('spotiOscEnable').checked && SPOTI_MAP[address] && val === true) {
    api.mediaKey(SPOTI_MAP[address]); setText('spotiOscOut', `🎵 Media: ${SPOTI_MAP[address]}`)
  }
  if ($('spotiOscEnable')?.checked && address === '/avatar/parameters/VRCOSC/Media/Play') {
    const playing = !!val
    if (lastVrcoscMediaPlay !== null && lastVrcoscMediaPlay !== playing) {
      api.mediaKey('playpause'); setText('spotiOscOut', `🎵 Media: ${playing ? 'play' : 'pause'}`)
    }
    lastVrcoscMediaPlay = playing
  }
  if ($('discordOscEnable') && $('discordOscEnable').checked) {
    const setMute = botMode() === 'official' ? api.officialBotSetMute : api.botSetMute
    const setDeaf = botMode() === 'official' ? api.officialBotSetDeaf : api.botSetDeaf
    if (address === '/avatar/parameters/VRCOSC/Discord/Mute' || address === '/avatar/parameters/VRCOSC/Discord/Mic') { setMute(!!val); setText('discordOscOut', `🎙 mute: ${!!val}`) }
    if (address === '/avatar/parameters/VRCOSC/Discord/Deafen') { setDeaf(!!val); setText('discordOscOut', `🎙 deafen: ${!!val}`) }
  }
}, getRecvPort())

$('spotiJamJoin').addEventListener('click', () => {
  const url = $('spotiJamUrl').value.trim()
  if (!/^https:\/\/(?:spotify\.link|open\.spotify\.com)\//i.test(url)) { setText('spotiOscOut', tl('Enter a Spotify Jam invite link first.')); return }
  api.saveSetting('oscApps.spotiJamUrl', url)
  api.openExternal(url)
  setText('spotiOscOut', tl('Opened the Jam invite in Spotify.'))
})
$('spotiJamCreate').addEventListener('click', () => {
  api.openExternal('https://open.spotify.com/')
  setText('spotiOscOut', tl('Spotify opened · use the current-device menu and choose Start a Jam, then paste its invite link here.'))
})

/* ---------------- vrchat maintenance tools ---------------- */
function fmtBytes (b) {
  if (!b) return '0 B'
  const u = ['B', 'KB', 'MB', 'GB']; let i = 0
  while (b >= 1024 && i < u.length - 1) { b /= 1024; i++ }
  return b.toFixed(i ? 1 : 0) + ' ' + u[i]
}
$('ytFix').addEventListener('click', async () => {
  setText('ytFixOut', tl('Downloading latest yt-dlp…')); $('ytFix').disabled = true
  const r = await api.vrcToolsYtDlp()
  $('ytFix').disabled = false
  setText('ytFixOut', r.ok ? tl('✅ Updated yt-dlp ({size}). Restart any open VRChat video player.', { size: fmtBytes(r.bytes) }) : (tl('Error: ') + (r.error || 'failed')))
})
$('cacheCheck').addEventListener('click', async () => {
  const r = await api.vrcToolsCacheSize()
  setText('cacheOut', r.exists ? tl('Cache size: {size}', { size: fmtBytes(r.bytes) }) : tl('No cache folder found'))
})
$('cacheClear').addEventListener('click', async () => {
  setText('cacheOut', tl('Clearing…'))
  const r = await api.vrcToolsClearCache()
  setText('cacheOut', r.ok ? tl('✅ Cleared {size}', { size: fmtBytes(r.freedBytes) }) : (tl('Error: ') + (r.error || 'failed')))
})
document.querySelectorAll('[data-folder]').forEach(b => b.addEventListener('click', () => api.vrcToolsOpenFolder(b.dataset.folder)))

// VRChat settings (registry) backup / restore.
async function loadVrcRegistry () {
  const el = $('vrcRegList'); if (!el) return
  let r
  try { r = await api.vrcRegistryList() } catch (_) { return }
  if (!r.supported) { el.textContent = tl('Only available on Windows.'); $('vrcRegBackup').disabled = true; return }
  el.innerHTML = r.backups.length
    ? r.backups.map(b => `<div class="row" style="justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--border)">
        <span>${esc(clockSync.formatDateTime(new Date(b.mtime)))}${/before-restore/.test(b.name) ? ' <span class="muted">(automatic, before a restore)</span>' : ''} <span class="muted">· ${fmtBytes(b.size)}</span></span>
        <span style="display:flex;gap:6px;flex:none"><button class="btn ghost vrcRegRestore" data-name="${esc(b.name)}" style="padding:3px 10px;font-size:.74rem">Restore</button><button class="btn ghost vrcRegDelete" data-name="${esc(b.name)}" style="padding:3px 10px;font-size:.74rem">Delete</button></span></div>`).join('')
    : '<div class="muted">No backups yet.</div>'
}
if ($('vrcRegBackup')) $('vrcRegBackup').addEventListener('click', async () => {
  $('vrcRegBackup').disabled = true; setText('vrcRegOut', tl('Backing up…'))
  const r = await api.vrcRegistryBackup()
  $('vrcRegBackup').disabled = false
  setText('vrcRegOut', r.ok ? tl('✅ Backed up ({size}).', { size: fmtBytes(r.size) }) : `✗ ${r.error}`)
  loadVrcRegistry()
})
if ($('vrcRegFolder')) $('vrcRegFolder').addEventListener('click', () => api.vrcRegistryOpenFolder())
if ($('vrcRegList')) $('vrcRegList').addEventListener('click', async e => {
  const restore = e.target.closest('.vrcRegRestore'); const del = e.target.closest('.vrcRegDelete')
  if (restore) {
    if (!await confirmDialog(tl('Restore these VRChat settings? Your current settings are backed up first, so you can undo this. VRChat must be closed.'))) return
    setText('vrcRegOut', tl('Restoring…'))
    const r = await api.vrcRegistryRestore(restore.dataset.name)
    setText('vrcRegOut', r.ok ? tl('✅ Restored. Start VRChat to use them (your previous settings were backed up first).') : `✗ ${r.error}`)
    loadVrcRegistry()
  } else if (del) {
    if (!await confirmDialog(tl('Delete this backup? This cannot be undone.'))) return
    const r = await api.vrcRegistryDelete(del.dataset.name)
    if (!r.ok) setText('vrcRegOut', `✗ ${r.error}`)
    loadVrcRegistry()
  }
})
document.querySelector('[data-tab="vrctools"]')?.addEventListener('click', loadVrcRegistry)

/* ---------------- reusable client-side pager (less lag on big lists) ---------------- */
const _pageState = {}
function renderPaged (el, items, pageSize, itemHtml, key, wrapClass, afterRender) {
  const total = items.length
  const pages = Math.max(1, Math.ceil(total / pageSize))
  let page = _pageState[key] || 0
  if (page >= pages) page = pages - 1
  if (page < 0) page = 0
  _pageState[key] = page
  const slice = items.slice(page * pageSize, page * pageSize + pageSize)
  const body = slice.map(itemHtml).join('')
  const inner = wrapClass ? `<div class="${wrapClass}">${body}</div>` : body
  const nav = pages > 1 ? `<div class="row" style="justify-content:center;gap:10px;margin-top:10px"><button class="btn ghost pg-prev" ${page === 0 ? 'disabled' : ''}>‹ Prev</button><span class="muted" style="font-size:.78rem">${page + 1}/${pages} · ${total}</span><button class="btn ghost pg-next" ${page >= pages - 1 ? 'disabled' : ''}>Next ›</button></div>` : `<div class="muted" style="text-align:center;font-size:.72rem;margin-top:6px">${total}</div>`
  el.innerHTML = inner + nav
  const prev = el.querySelector('.pg-prev'); const next = el.querySelector('.pg-next')
  if (prev) prev.addEventListener('click', () => { _pageState[key]--; renderPaged(el, items, pageSize, itemHtml, key, wrapClass, afterRender) })
  if (next) next.addEventListener('click', () => { _pageState[key]++; renderPaged(el, items, pageSize, itemHtml, key, wrapClass, afterRender) })
  if (afterRender) afterRender(el)
}

/* ---------------- Friend Den ---------------- */
const STATUS_DOT = { 'join me': '🔵', active: '🟢', 'ask me': '🟠', busy: '🔴', offline: '⚫' }
// VRChat spoken-language tags (language_xxx) -> flag emoji + readable name, so the
// friend lists can show at a glance which language(s) someone speaks.
const LANG_FLAG = {
  eng: ['🇬🇧', 'English'], jpn: ['🇯🇵', 'Japanese'], kor: ['🇰🇷', 'Korean'], zho: ['🇨🇳', 'Chinese'],
  fra: ['🇫🇷', 'French'], deu: ['🇩🇪', 'German'], spa: ['🇪🇸', 'Spanish'], por: ['🇵🇹', 'Portuguese'],
  rus: ['🇷🇺', 'Russian'], ita: ['🇮🇹', 'Italian'], nld: ['🇳🇱', 'Dutch'], pol: ['🇵🇱', 'Polish'],
  swe: ['🇸🇪', 'Swedish'], nor: ['🇳🇴', 'Norwegian'], dan: ['🇩🇰', 'Danish'], fin: ['🇫🇮', 'Finnish'],
  tha: ['🇹🇭', 'Thai'], vie: ['🇻🇳', 'Vietnamese'], ind: ['🇮🇩', 'Indonesian'], tur: ['🇹🇷', 'Turkish'],
  ara: ['🇸🇦', 'Arabic'], heb: ['🇮🇱', 'Hebrew'], hin: ['🇮🇳', 'Hindi'], ukr: ['🇺🇦', 'Ukrainian'],
  ces: ['🇨🇿', 'Czech'], hun: ['🇭🇺', 'Hungarian'], ron: ['🇷🇴', 'Romanian'], ell: ['🇬🇷', 'Greek'],
  gre: ['🇬🇷', 'Greek'], slv: ['🇸🇮', 'Slovenian'], hrv: ['🇭🇷', 'Croatian'], bul: ['🇧🇬', 'Bulgarian'],
  srp: ['🇷🇸', 'Serbian'], est: ['🇪🇪', 'Estonian'], lav: ['🇱🇻', 'Latvian'], lit: ['🇱🇹', 'Lithuanian'],
  isl: ['🇮🇸', 'Icelandic'], gle: ['🇮🇪', 'Irish'], cym: ['🏴', 'Welsh'], afr: ['🇿🇦', 'Afrikaans'],
  msa: ['🇲🇾', 'Malay'], zsm: ['🇲🇾', 'Malay'], fil: ['🇵🇭', 'Filipino'], tgl: ['🇵🇭', 'Tagalog'],
  cat: ['🇪🇸', 'Catalan'], glg: ['🇪🇸', 'Galician'], eus: ['🏴', 'Basque'], mlt: ['🇲🇹', 'Maltese'],
  sqi: ['🇦🇱', 'Albanian'], ase: ['🤟', 'ASL'], bfi: ['🤟', 'BSL'], tok: ['🌐', 'Toki Pona']
}
// Render up to 3 language flag badges from a list of VRChat language codes.
function langBadges (languages) {
  const codes = (languages || []).filter(Boolean)
  if (!codes.length) return ''
  const shown = codes.slice(0, 3).map(c => {
    const m = LANG_FLAG[c] || ['🌐', String(c).toUpperCase()]
    return `<span class="lang-badge" title="${esc(m[1])}">${m[0]}</span>`
  }).join('')
  const extra = codes.length > 3 ? `<span class="lang-badge" title="${codes.length - 3} more">+${codes.length - 3}</span>` : ''
  return `<span class="lang-badges">${shown}${extra}</span>`
}
// Community-rank feature state, mirrored from main so friend lists know whether to
// show rank badges and whether the OG tiers (Veteran/Legend) are visible.
let ranksUi = { enabled: false, ogMode: true }
const TRUSTED_COLOR = '#2DD4BF'
// Resolve a friend's estimated community rank for display, applying the OG cap.
function rankDisplay (cr) {
  if (!cr) return null
  if (cr.isOg && ranksUi.ogMode === false) return { label: 'Trusted User', color: TRUSTED_COLOR, tier: 4, isOg: false, vrcPlus: cr.vrcPlus }
  return { label: cr.shortLabel, color: cr.color, tier: cr.tier, isOg: cr.isOg, vrcPlus: cr.vrcPlus }
}
// A compact rank pill. minTier filters out the common low tiers in dense lists
// (default 5 = only Veteran/Legend); pass 0 to always show (e.g. the profile modal).
function rankPill (cr, opts = {}) {
  if (!ranksUi.enabled) return ''
  const d = rankDisplay(cr); if (!d) return ''
  if (d.tier < (opts.minTier != null ? opts.minTier : 5)) return ''
  const og = d.isOg ? ' rank-og' : ''
  return `<span class="rank-pill${og}" title="${esc(d.label)} - estimated from VRChat trust" style="border-color:${cssColor(d.color)};color:${cssColor(d.color)}">🏅 ${esc(d.label)}</span>`
}
// Parse a VRChat location string -> world/instance + access type (mirror of the
// API helper, for places that only have the raw location string).
function parseLoc (loc) {
  if (!loc || loc === 'offline' || loc === 'traveling') return { type: loc || 'offline', private: false, joinable: false }
  if (loc === 'private') return { type: 'private', private: true, joinable: false }
  const m = String(loc).match(/^(wrld_[^:]+):([^~]+)(~.*)?$/)
  if (!m) return { type: 'unknown', private: false, joinable: false }
  const tags = m[3] || ''
  let type = 'public'
  if (/~group\(/.test(tags)) { const ga = (tags.match(/~groupAccessType\((\w+)\)/) || [])[1] || 'members'; type = ga === 'public' ? 'group' : (ga === 'plus' ? 'group+' : 'groupMembers') } else if (/~private\(/.test(tags)) type = /~canRequestInvite/.test(tags) ? 'invite+' : 'invite'
  else if (/~friends\(/.test(tags)) type = 'friends'
  else if (/~hidden\(/.test(tags)) type = 'friends+'
  const isPriv = type === 'invite' || type === 'invite+' || type === 'groupMembers'
  return { worldId: m[1], instanceId: m[2] + tags, type, private: isPriv, joinable: !isPriv && type !== 'unknown' }
}
const INSTANCE_LABEL = { public: 'Public', 'friends+': 'Friends+', friends: 'Friends', group: 'Group', 'group+': 'Group+', invite: 'Invite', 'invite+': 'Invite+', groupMembers: 'Group (members)' }

// Privacy-aware location label. Private/invite-only instances show "In private
// world" (never the world name); joinable ones show the world name (resolved
// lazily into the .wn span) + the instance type.
const worldNameCache = {}
function fmtLocation (loc) {
  if (!loc || loc === 'offline') return tl('Offline')
  if (loc === 'traveling') return tl('✈️ Traveling')
  const i = parseLoc(loc)
  if (i.private || loc === 'private') return tl('🔒 In private world')
  if (i.joinable && i.worldId) {
    const typeLabel = INSTANCE_LABEL[i.type] || ''
    const cached = worldNameCache[i.worldId]
    return `🌐 <span class="wn"${cached ? '' : ` data-world="${esc(i.worldId)}"`}>${cached ? esc(cached) : '…'}</span>${typeLabel ? ` <span class="muted" style="font-size:.72rem">(${typeLabel})</span>` : ''}`
  }
  if (String(loc).startsWith('wrld_')) return tl('🌐 In a world')
  return esc(loc)
}
// Fill in world names for any .wn[data-world] spans (memoised; parallel for
// uncached IDs, then one DOM pass).
async function resolveWorldNames (root) {
  const allSpans = [...(root || document).querySelectorAll('.wn[data-world]')]
  const ids = [...new Set(allSpans.map(s => s.dataset.world))]
  // Resolve uncached IDs in parallel instead of sequentially
  const uncached = ids.filter(id => worldNameCache[id] === undefined)
  if (uncached.length) {
    const results = await Promise.allSettled(uncached.map(id =>
      api.vrchatWorldName(id).then(r => ({ id, name: (r && r.ok && r.name) ? r.name : '' }))
    ))
    for (const r of results) {
      if (r.status === 'fulfilled') worldNameCache[r.value.id] = r.value.name
      else worldNameCache[uncached[results.indexOf(r)]] = ''
    }
  }
  // One DOM pass to apply all names
  allSpans.forEach(s => {
    const name = worldNameCache[s.dataset.world] || tl('In a world')
    s.textContent = name
    s.removeAttribute('data-world')
  })
}
async function loadFriends () {
  const el = $('friendList'); el.textContent = tl('Loading…')
  // The COMPLETE list (online + offline + reconciled stragglers) so nobody is missing.
  const r = await api.vrchatAllFriends()
  if (!r.ok) { el.textContent = tl('Error: ') + (r.error || 'failed') + ' - ' + tl('log in on the VRChat tab.'); setText('friendCount', '0'); return }
  const isOnline = f => f.online === true
  // Online first, then alphabetical — keeps the people you can actually join up top.
  const fr = r.friends.slice().sort((a, b) =>
    (isOnline(b) - isOnline(a)) || String(a.displayName || '').localeCompare(String(b.displayName || '')))
  const onlineN = r.onlineCount != null ? r.onlineCount : fr.filter(isOnline).length
  setText('friendCount', `${onlineN}/${r.expected || fr.length}`)
  // Surface any friends VRChat's API still wouldn't return, so the count is honest.
  const prevNote = document.getElementById('fdMissingNote'); if (prevNote) prevNote.remove()
  if (r.stillMissing) { const note = document.createElement('div'); note.id = 'fdMissingNote'; note.className = 'muted'; note.style.cssText = 'font-size:.72rem;margin-bottom:4px'; note.textContent = tl('{n} friend(s) couldn\'t be loaded from VRChat right now.', { n: r.stillMissing }); el.before(note) }
  if (!fr.length) { el.textContent = tl('No friends found.'); return }
  _pageState.friendden = 0
  renderPaged(el, fr, 60, f => {
    const st = friendState(f) // online (in-world) | active (website) | offline
    const dot = st === 'offline' ? '⚫' : (st === 'active' ? '🌐' : (STATUS_DOT[String(f.status || '').toLowerCase()] || '🟢'))
    const name = esc(f.displayName || '?')
    const desc = f.statusDescription ? ' · ' + esc(f.statusDescription) : ''
    const loc = st === 'active' ? tl('On the website') : (st === 'offline' ? tl('Offline') : fmtLocation(f.location))
    return `<div class="fd-friend" data-id="${esc(f.id)}" style="padding:3px 0;cursor:pointer">${dot} <b>${name}</b> ${langBadges(f.languages)} ${rankPill(f.communityRank, { minTier: 4 })} - ${loc}${desc}</div>`
  }, 'friendden', null, resolveWorldNames)
}
$('friendList').addEventListener('click', e => { const row = e.target.closest('.fd-friend'); if (row && row.dataset.id) openUserModal(row.dataset.id) })
let friendTimer = null
function syncFriendAuto () {
  if ($('friendAuto').checked) { if (!friendTimer) friendTimer = setInterval(() => { if ($('friendden').offsetParent !== null) loadFriends() }, 60000) } else if (friendTimer) { clearInterval(friendTimer); friendTimer = null }
}
$('friendRefresh').addEventListener('click', loadFriends)
$('friendAuto').addEventListener('change', () => { api.saveSetting('friendAuto', $('friendAuto').checked); syncFriendAuto() })
document.querySelector('[data-tab="friendden"]').addEventListener('click', loadFriends)

/* ---------------- Community Ranks (KitsuNexus OG ranks) ---------------- */
const RANK_BAR = [ // factor key -> label, for the breakdown bars
  ['joinAge', 'VRChat join age'], ['yearsActive', 'Years active'], ['accountAge', 'App account age'],
  ['worldUploads', 'World uploads'], ['avatarUploads', 'Avatar uploads'], ['creatorActivity', 'Creator activity'],
  ['contributions', 'Contributions'], ['events', 'Event participation'], ['reputation', 'Reputation'],
  ['recognition', 'Staff recognition']
]
function renderRankCard (r) {
  const el = $('ranksCard')
  if (!r || r.enabled === false) { el.textContent = tl('Enable the feature to compute your rank.'); return }
  if (!r.rank) { el.textContent = tl('Could not compute a rank yet - log in on the VRChat tab, then Refresh.'); return }
  const score = Number(r.score) || 0; const color = cssColor(r.rank.color)
  const pct = Math.round((score / 1000) * 100)
  const bars = RANK_BAR.map(([k, lbl]) => {
    const v = Math.round((r.breakdown && r.breakdown[k]) || 0); const mx = Number(r.maxByFactor && r.maxByFactor[k]) || 1
    return `<div style="margin:3px 0"><div class="row" style="justify-content:space-between;font-size:.72rem"><span>${lbl}</span><span class="muted">${v}/${mx}</span></div><div style="height:6px;background:var(--panel2);border-radius:4px;overflow:hidden"><div style="height:100%;width:${Math.round(v / mx * 100)}%;background:${color}"></div></div></div>`
  }).join('')
  const pend = (r.eligibility && r.eligibility.pendingGates && r.eligibility.pendingGates.length)
    ? `<div class="muted" style="font-size:.72rem;margin-top:8px">To reach the next tier: ${r.eligibility.pendingGates.map(esc).join(' · ')}</div>` : ''
  const next = (r.eligibility && r.eligibility.nextRank)
    ? `<div class="muted" style="font-size:.72rem">${esc(r.eligibility.scoreToNext)} pts to <b>${esc(r.eligibility.nextRank)}</b></div>` : ''
  el.innerHTML =
    `<div class="row" style="align-items:center;gap:12px">
       <div style="width:64px;height:64px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:1.6rem;background:${color}22;border:2px solid ${color}">🏅</div>
       <div style="min-width:0">
         <div style="font-weight:800;font-size:1.05rem;color:${color}">${esc(r.rank.shortLabel)}</div>
         <div class="muted" style="font-size:.7rem">${esc(r.rank.label)}</div>
         <div style="font-weight:700;margin-top:2px">${score} <span class="muted" style="font-weight:400">/ 1000</span></div>
       </div>
     </div>
     <div style="height:8px;background:var(--panel2);border-radius:5px;overflow:hidden;margin:10px 0 4px"><div style="height:100%;width:${pct}%;background:${color}"></div></div>
     ${next}${pend}
     <div style="margin-top:12px">${bars}</div>
     <div class="muted" style="font-size:.66rem;margin-top:10px">${esc(r.disclaimer || '')}</div>`
}
async function loadRanksLeaderboard () {
  const el = $('ranksLeaderboard')
  const rows = await api.ranksLeaderboard(50)
  if (!rows || !rows.length) { el.textContent = tl('No ranked members yet.'); return }
  el.innerHTML = rows.map(e => `<div class="row" style="justify-content:space-between;padding:3px 0"><span>#${esc(e.position)} <b>${esc(e.displayName)}</b></span><span class="muted">${esc(e.rank)} · ${esc(e.score)}</span></div>`).join('')
}
// Refresh whatever friend surfaces are visible so rank badges appear/disappear live.
function refreshFriendBadges () {
  if (rbFriendsCache.online.length || rbFriendsCache.offline.length) renderRightbar()
  if ($('friendden') && $('friendden').offsetParent !== null) loadFriends()
}
async function loadRanks () {
  const cfg = await api.ranksConfig()
  ranksUi = { enabled: !!cfg.enabled, ogMode: cfg.ogMode !== false }
  $('ranksEnabled').checked = !!cfg.enabled
  $('ranksOgMode').checked = cfg.ogMode !== false
  if (cfg.enabled) { renderRankCard(await api.ranksGet()); loadRanksLeaderboard() }
  else renderRankCard({ enabled: false })
}
async function saveRanksCfg () {
  const next = await api.ranksSetConfig({ enabled: $('ranksEnabled').checked, ogMode: $('ranksOgMode').checked })
  ranksUi = { enabled: !!next.enabled, ogMode: next.ogMode !== false }
  $('ranksEnabled').checked = !!next.enabled; $('ranksOgMode').checked = next.ogMode !== false
  if (next.enabled) { renderRankCard(await api.ranksGet()); loadRanksLeaderboard() }
  else renderRankCard({ enabled: false })
  refreshFriendBadges()
}
// Load the feature state at startup so badges show without opening the Ranks tab.
api.ranksConfig().then(c => { ranksUi = { enabled: !!c.enabled, ogMode: c.ogMode !== false }; if (ranksUi.enabled) refreshFriendBadges() }).catch(() => {})
$('ranksEnabled').addEventListener('change', saveRanksCfg)
$('ranksOgMode').addEventListener('change', saveRanksCfg)
$('ranksRefresh').addEventListener('click', async () => { setText('ranksCard', tl('Computing…')); renderRankCard(await api.ranksRefresh()); loadRanksLeaderboard() })
api.on('ranks:update', r => { if ($('ranks') && $('ranks').offsetParent !== null) renderRankCard(r) })
document.querySelector('[data-tab="ranks"]').addEventListener('click', loadRanks)

/* ---------------- Event Scout (multi-group) ---------------- */
let trackedGroups = []
async function loadGroups () {
  const el = $('eventGroups'); el.textContent = tl('Loading…')
  const r = await api.vrchatGroups()
  if (!r.ok) { el.textContent = tl('Error: ') + (r.error || 'failed') + ' - ' + tl('log in on the VRChat tab.'); return }
  el.innerHTML = r.groups.map(g => `<label class="switch" style="margin:4px 0"><input type="checkbox" class="evgrp" data-id="${esc(g.id)}" ${trackedGroups.includes(g.id) ? 'checked' : ''}> ${esc(g.name || g.id)}</label>`).join('') || 'You are in no groups.'
  el.querySelectorAll('.evgrp').forEach(c => c.addEventListener('change', () => {
    trackedGroups = Array.from(el.querySelectorAll('.evgrp')).filter(x => x.checked).map(x => x.dataset.id)
    api.saveSetting('eventGroups', trackedGroups); loadEvents()
  }))
}
async function loadEvents () {
  const el = $('eventList')
  if (!trackedGroups.length) { el.textContent = tl('Load your groups and tick one or more to track.'); return }
  el.textContent = tl('Loading…')
  let all = []
  for (const gid of trackedGroups) { const r = await api.vrchatGroupEvents(gid); if (r.ok) all = all.concat(r.events) }
  all.sort((a, b) => new Date(a.startsAt || 0) - new Date(b.startsAt || 0))
  el.innerHTML = all.length
    ? all.map(e => {
      const when = e.startsAt ? clockSync.format(new Date(e.startsAt), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'TBA'
      return `<div style="padding:3px 0">🔭 <b>${esc(e.title || 'Event')}</b> - ${when}</div>`
    }).join('')
    : 'No upcoming events for the selected groups.'
}
$('eventLoadGroups').addEventListener('click', loadGroups)
$('eventRefresh').addEventListener('click', loadEvents)

/* ---------------- Pawprints ---------------- */
function fmtDuration (secs) { const h = Math.floor(secs / 3600); const m = Math.floor(secs % 3600 / 60); return h ? `${h}h ${m}m` : `${m}m` }
async function loadPawprints () {
  const map = await api.pawprintsList()
  const el = $('pawList')
  const entries = Object.entries(map || {}).sort((a, b) => b[1] - a[1])
  el.innerHTML = entries.length
    ? entries.map(([w, secs]) => `<div class="row" style="justify-content:space-between;padding:3px 0"><span>🐾 ${esc(w)}</span><span>${fmtDuration(secs)}</span></div>`).join('')
    : 'No data yet - spend time in a world.'
}
$('pawRefresh').addEventListener('click', loadPawprints)
$('pawClear').addEventListener('click', async () => { await api.pawprintsClear(); loadPawprints() })
document.querySelector('[data-tab="pawprints"]').addEventListener('click', loadPawprints)

/* ---------------- My Groups + My Content pages ---------------- */
async function loadMyGroups () {
  const el = $('myGroupsList'); el.textContent = tl('Loading…')
  const r = await api.vrchatGroups()
  if (!r.ok) { el.textContent = (r.error || tl('Could not load')) + ' - ' + tl('log in on the VRChat tab.'); return }
  if (!r.groups.length) { el.textContent = tl('You are in no groups.'); return }
  _pageState.mygroups = 0
  renderPaged(el, r.groups, 24, groupCard, 'mygroups', 'card-grid')
}
$('myGroupsRefresh').addEventListener('click', loadMyGroups)
document.querySelector('[data-tab="groups"]').addEventListener('click', loadMyGroups)

let myContentLoad = 0
async function loadMyContent (kind) {
  const request = ++myContentLoad
  document.querySelectorAll('[data-ctab]').forEach(button => button.classList.toggle('active', button.dataset.ctab === kind))
  const el = $('myContentBody'); el.textContent = tl('Loading…')
  if (kind === 'avatars') {
    const r = await api.vrchatMyAvatars()
    if (request !== myContentLoad) return
    if (!r.ok) { el.textContent = (r.error || tl('Could not load')) + ' - ' + tl('log in on the VRChat tab.'); return }
    el.innerHTML = r.avatars.length ? `${r.partial ? '<div class="muted" style="font-size:.75rem;margin-bottom:8px">Only part of the list loaded (VRChat stopped answering partway) - refresh to try again.</div>' : ''}<div class="card-grid">${r.avatars.map(a => `<div class="mini-card" data-kind="avatar" data-id="${esc(a.id)}" style="cursor:pointer;flex-direction:column;align-items:stretch"><div style="display:flex;gap:9px;align-items:center"><img src="${imgAttr(a.image || 'assets/logo.png')}" referrerpolicy="no-referrer" loading="lazy" decoding="async" /><div style="min-width:0"><div class="nm">${esc(a.name)}</div><div class="muted" style="font-size:.72rem">${esc(a.releaseStatus || '')}</div></div></div><div class="row" style="margin-top:6px;gap:6px"><button class="btn av-switch" data-id="${esc(a.id)}" style="padding:3px 10px;font-size:.72rem">Wear</button><button class="btn ghost content-image" data-image-kind="avatar" data-id="${esc(a.id)}" style="padding:3px 10px;font-size:.72rem">Change image</button><button class="btn danger av-del" data-id="${esc(a.id)}" data-name="${esc(a.name)}" style="padding:3px 10px;font-size:.72rem">Delete</button></div></div>`).join('')}</div>` : tl('No avatars.')
  } else {
    const r = await api.vrchatMyWorlds()
    if (request !== myContentLoad) return
    if (!r.ok) { el.textContent = (r.error || tl('Could not load')) + ' - ' + tl('log in on the VRChat tab.'); return }
    el.innerHTML = r.worlds.length ? `${r.partial ? '<div class="muted" style="font-size:.75rem;margin-bottom:8px">Only part of the list loaded (VRChat stopped answering partway) - refresh to try again.</div>' : ''}<div class="card-grid">${r.worlds.map(w => `<div>${worldCard(w)}<button class="btn ghost content-image" data-image-kind="world" data-id="${esc(w.id)}" style="margin-top:6px">Change image</button></div>`).join('')}</div>` : tl('No worlds uploaded.')
  }
}
document.querySelectorAll('[data-ctab]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[data-ctab]').forEach(x => x.classList.toggle('active', x === b))
  loadMyContent(b.dataset.ctab)
}))
document.querySelector('[data-tab="content"]').addEventListener('click', () => loadMyContent('worlds'))
// Avatar Wear / Delete actions
$('myContentBody').addEventListener('click', async e => {
  const imageButton = e.target.closest('.content-image')
  if (imageButton) { e.stopPropagation(); await chooseManagedImage({ kind: imageButton.dataset.imageKind, id: imageButton.dataset.id }, imageButton, 'myContentOut'); return }
  const sw = e.target.closest('.av-switch'); const del = e.target.closest('.av-del')
  if (sw) { sw.textContent = '…'; const r = await api.vrchatSelectAvatar(sw.dataset.id); sw.textContent = r.ok ? '✓ Worn' : '✗'; if (!r.ok) console.warn(r.error) }
  if (del) {
    const ok = await confirmDialog(tl('Delete avatar “{name}”? This cannot be undone.', { name: del.dataset.name }))
    if (!ok) return
    del.textContent = '…'; const r = await api.vrchatDeleteAvatar(del.dataset.id)
    if (r.ok) loadMyContent('avatars'); else { del.textContent = tl('Delete'); notifyIssue('Delete failed: ' + (r.error || '')) }
  }
})

/* ---------------- Inventory (icons/emoji/stickers/prints) ---------------- */
async function loadInventory (kind) {
  const el = $('invGrid'); el.textContent = tl('Loading…')
  const r = kind === 'prints' ? await api.vrchatPrints() : await api.vrchatInventory(kind)
  if (!r.ok) { el.textContent = (r.error || 'failed') + ' - ' + tl('log in on the VRChat tab.'); return }
  if (!r.items.length) { el.textContent = tl('Nothing here.'); return }
  el.innerHTML = r.items.map(i => `<div class="mini-card" title="${esc(i.name)}" style="flex-direction:column;align-items:stretch;padding:0;overflow:hidden"><img data-src="${esc(i.url)}" src="assets/logo.png" referrerpolicy="no-referrer" loading="lazy" decoding="async" style="width:100%;height:100px;object-fit:cover" /></div>`).join('')
  // A click shows it large, with Save and Share.
  el.querySelectorAll('.mini-card').forEach((card, i) => { card.style.cursor = 'pointer'; card.addEventListener('click', () => window.openChatPicture({ type: { prints: 'print', icon: 'gallery' }[kind] || kind, url: r.items[i].url, name: r.items[i].name })) })
  // Proxy the auth-gated VRChat images → data URLs (sequential to avoid hammering).
  for (const img of el.querySelectorAll('img[data-src]')) {
    const res = await api.vrchatImage(img.dataset.src)
    if (res.ok) img.src = res.data
  }
}
document.querySelectorAll('[data-inv]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[data-inv]').forEach(x => x.classList.toggle('active', x === b))
  loadInventory(b.dataset.inv)
}))
function activeInventoryKind () {
  const b = document.querySelector('[data-inv].active') || document.querySelector('[data-inv]')
  document.querySelectorAll('[data-inv]').forEach(x => x.classList.toggle('active', x === b))
  return b.dataset.inv
}
document.querySelector('[data-tab="inventory"]').addEventListener('click', () => loadInventory(activeInventoryKind()))

/* ---------------- Avatar search (public databases + your own sources) ---------------- */
const AV_PAGE = 60
let avState = { query: '', page: 1, avatars: [], more: false, shown: AV_PAGE, request: 0 }
const avTicked = () => [...$('avSources').querySelectorAll('input:checked')].map(i => i.dataset.source)
async function loadAvSources () {
  const [sources, saved] = await Promise.all([api.avatarsSources(), api.getSetting('avatarSources', ['avtrdb'])])
  $('avSources').innerHTML = sources.map(s => `<span class="row" style="gap:6px"><label class="switch" style="margin:0"><input type="checkbox" data-source="${esc(s.id)}"${saved.includes(s.id) ? ' checked' : ''}> ${esc(s.name)}</label>${s.site ? `<a href="#" data-site="${esc(s.site)}" class="muted" style="font-size:.7rem" title="Open the site, with its own rules">site ↗</a>` : ''}${s.custom ? `<button class="btn ghost" data-remove="${esc(s.id)}" style="padding:1px 7px;font-size:.7rem" title="Remove this source">✕</button>` : ''}</span>`).join('')
}
$('avSources').addEventListener('change', () => api.saveSetting('avatarSources', avTicked()))
$('avSources').addEventListener('click', async e => {
  const site = e.target.closest('[data-site]'); const remove = e.target.closest('[data-remove]')
  if (site) { e.preventDefault(); api.openExternal(site.dataset.site) }
  if (remove) { await api.avatarsRemoveSource(remove.dataset.remove); await api.saveSetting('avatarSources', avTicked().filter(id => id !== remove.dataset.remove)); loadAvSources() }
})
const AV_PLATFORM = { pc: 'PC', android: 'Quest', ios: 'iOS' }
function avatarResultCard (a) {
  const tags = [...a.platforms.map(p => AV_PLATFORM[p] + (a.rating[p] ? ': ' + a.rating[p] : ''))].join(' · ')
  return `<div class="mini-card" data-kind="avatar" data-id="${esc(a.id)}" title="${esc(a.description)}" style="cursor:pointer;flex-direction:column;align-items:stretch;padding:0;overflow:hidden"><img src="${imgAttr(a.image || 'assets/logo.png')}" referrerpolicy="no-referrer" loading="lazy" decoding="async" style="width:100%;height:120px;object-fit:cover" /><div style="padding:5px 7px;min-width:0"><div class="nm">${esc(a.name)}</div><div class="muted" style="font-size:.7rem">${esc(a.author || '')}</div>${tags ? `<div class="muted" style="font-size:.68rem">${esc(tags)}</div>` : ''}<div class="muted" style="font-size:.65rem">${esc(a.sources.join(', '))}</div></div></div>`
}
function renderAvatarResults () {
  const platform = $('avPlatform').value; const words = $('avFilter').value.trim().toLowerCase()
  const list = avState.avatars.filter(a => (!platform || a.platforms.includes(platform)) && (!words || `${a.name} ${a.author} ${a.description}`.toLowerCase().includes(words)))
  // Some sources answer with a thousand avatars: draw them in steps.
  $('avResults').innerHTML = list.slice(0, avState.shown).map(avatarResultCard).join('') || `<div class="muted">${avState.avatars.length ? tl('Nothing matches the filters. Some sources don\'t say which platforms an avatar works on.') : tl('No results.')}</div>`
  $('avMore').style.display = list.length > avState.shown || avState.more ? '' : 'none'
  return list.length
}
async function doAvatarSearch (next = false) {
  const q = next ? avState.query : $('avQuery').value.trim(); if (!q) return
  const sources = avTicked(); const request = avState.request + 1
  avState = next ? { ...avState, request, page: avState.page + 1, shown: avState.shown + AV_PAGE } : { query: q, page: 1, avatars: [], more: false, shown: AV_PAGE, request }
  if (!next) { $('avResults').innerHTML = ''; $('avMore').style.display = 'none' }
  setText('avOut', tl('Searching…'))
  const r = await api.avatarsSearch(sources, q, avState.page)
  if (request !== avState.request) return
  if (!r.ok) { setText('avOut', r.error); return }
  const known = new Set(avState.avatars.map(a => a.id))
  avState.avatars.push(...r.avatars.filter(a => !known.has(a.id)))
  avState.more = r.more
  renderAvatarResults()
  setText('avOut', [tl('{n} avatars', { n: avState.avatars.length }), ...(next ? [] : r.counts.map(c => `${c.source}: ${c.count}`)), ...r.failed.map(f => tl('{name} failed: {error}', { name: f.source, error: f.error }))].join(' · '))
}
$('avSearch').addEventListener('click', () => doAvatarSearch())
$('avQuery').addEventListener('keydown', e => { if (e.key === 'Enter') doAvatarSearch() })
$('avPlatform').addEventListener('change', renderAvatarResults)
$('avFilter').addEventListener('input', renderAvatarResults)
$('avMore').addEventListener('click', () => {
  const drawn = $('avResults').children.length
  avState.shown += AV_PAGE
  if (renderAvatarResults() > drawn || !avState.more) return
  avState.shown -= AV_PAGE
  doAvatarSearch(true)
})
$('avAddProvider').addEventListener('click', async () => {
  const r = await api.avatarsAddSource($('avCustomUrl').value)
  if (!r.ok) { setText('avOut', r.error); return }
  $('avCustomUrl').value = ''
  await api.saveSetting('avatarSources', [...new Set([...avTicked(), r.id])])
  loadAvSources()
})
document.querySelector('[data-tab="avatars"]').addEventListener('click', loadAvSources)

/* ---------------- Messenger (message slots) ---------------- */
async function loadMessages () {
  const el = $('msgList'); el.textContent = tl('Loading…')
  const type = $('msgType').value
  const r = await api.vrchatMessages(type)
  if (!r.ok) { el.textContent = (r.error || 'failed') + ' - ' + tl('log in on the VRChat tab.'); return }
  el.innerHTML = r.messages.map(m => `<div class="row" style="margin:6px 0"><input type="text" class="msg-in" data-slot="${esc(m.slot)}" value="${esc(m.message || '')}" style="flex:1" /><button class="btn ghost msg-save" data-slot="${esc(m.slot)}" style="padding:4px 10px;font-size:.74rem">Save</button></div>`).join('') || tl('No message slots.')
  el.querySelectorAll('.msg-save').forEach(b => b.addEventListener('click', async () => {
    const inp = [...el.querySelectorAll('.msg-in')].find(x => x.dataset.slot === b.dataset.slot)
    if (!inp) return
    b.textContent = '…'
    const res = await api.vrchatUpdateMessage(type, b.dataset.slot, inp.value)
    b.textContent = res.ok ? '✓' : '✗'; setTimeout(() => { b.textContent = tl('Save') }, 1500)
  }))
}
$('msgType').addEventListener('change', loadMessages)
document.querySelector('[data-tab="messenger"]').addEventListener('click', loadMessages)

/* ---------------- Search + ID/URL loader + detail modals ---------------- */
async function doSearch () {
  const q = $('searchQuery').value.trim(); if (!q) return
  const type = $('searchType').value
  const el = $('searchResults'); el.textContent = tl('Searching…')
  if (type === 'friends') {
    const ql = q.toLowerCase()
    const all = [...(rbFriendsCache.online || []), ...(rbFriendsCache.offline || [])].filter(f => String(f.displayName || '').toLowerCase().includes(ql))
    el.innerHTML = all.length ? `<div class="card-grid">${all.map(f => `<div class="mini-card" data-kind="user" data-id="${esc(f.id)}" style="cursor:pointer"><img src="${imgAttr(f.image || 'assets/logo.png')}" referrerpolicy="no-referrer" loading="lazy" decoding="async" /><div style="min-width:0"><div class="nm">${esc(f.displayName)}</div><div class="muted" style="font-size:.72rem">${esc(fmtLocation(f.location))}</div></div></div>`).join('')}</div>` : tl('No matching friends (open the friends panel once to load them).')
    return
  }
  if (type === 'users') {
    const r = await api.vrchatSearchUsers(q)
    if (!r.ok) { el.textContent = r.error || tl('Search failed'); return }
    el.innerHTML = r.users.length ? `<div class="card-grid">${r.users.map(u => `<div class="mini-card" data-kind="user" data-id="${esc(u.id)}" style="cursor:pointer"><img src="${imgAttr(u.image || 'assets/logo.png')}" referrerpolicy="no-referrer" loading="lazy" decoding="async" /><div style="min-width:0"><div class="nm">${esc(u.displayName)}</div><div class="muted" style="font-size:.72rem">${esc(u.statusDescription || u.status || '')}</div></div></div>`).join('')}</div>` : tl('No users found.')
  } else if (type === 'worlds') {
    const r = await api.vrchatSearchWorlds(q)
    if (!r.ok) { el.textContent = r.error || tl('Search failed'); return }
    el.innerHTML = r.worlds.length ? `<div class="card-grid">${r.worlds.map(worldCard).join('')}</div>` : tl('No worlds found.')
  } else {
    const r = await api.vrchatSearchGroups(q)
    if (!r.ok) { el.textContent = r.error || tl('Search failed'); return }
    el.innerHTML = r.groups.length ? `<div class="card-grid">${r.groups.map(groupCard).join('')}</div>` : tl('No groups found.')
  }
}
$('searchBtn').addEventListener('click', doSearch)
$('searchQuery').addEventListener('keydown', e => { if (e.key === 'Enter') doSearch() })
// user result cards open the user modal
$('searchResults').addEventListener('click', e => { const c = e.target.closest('.mini-card[data-kind="user"]'); if (c) openUserModal(c.dataset.id) })

/* ---------------- History page ---------------- */
const HIST_ICON = { join: '➡️', leave: '⬅️', friend_add: '➕', friend_remove: '➖', name_change: '✏️', trust_change: '🛡️', world: '🌐', video: '🎬', portal: '🌀', alert: '🔔', group: '👥' }
function renderHeatmap (rows) {
  const el = $('histHeatmap'); if (!el) return
  const grid = Array.from({ length: 7 }, () => Array(24).fill(0))
  for (const r of rows) { const p = clockSync.wallParts(new Date(r.ts)); grid[p.dow][p.hour]++ }
  const max = Math.max(1, ...grid.flat())
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  let html = '<div class="um-sec">Activity heatmap</div><div style="display:grid;grid-template-columns:28px repeat(24,1fr);gap:2px;font-size:.58rem">'
  html += '<div></div>' + Array.from({ length: 24 }, (_, h) => `<div class="muted" style="text-align:center">${h % 6 === 0 ? h : ''}</div>`).join('')
  for (let d = 0; d < 7; d++) html += `<div class="muted">${days[d]}</div>` + grid[d].map(c => `<div title="${c} events" style="height:12px;border-radius:2px;background:rgba(34,197,94,${(0.1 + (c / max) * 0.9).toFixed(2)})"></div>`).join('')
  html += '</div>'
  el.innerHTML = html
}
async function loadHistory () {
  const el = $('histList'); el.textContent = tl('Loading…')
  api.historyList({ limit: 5000 }).then(renderHeatmap)
  const rows = await api.historyList({ type: $('histType').value || undefined, limit: 300 })
  if (!rows || !rows.length) { el.textContent = tl('No history yet - it fills as you use VRChat with the app open.'); return }
  el.innerHTML = rows.map(r => {
    const when = clockSync.format(new Date(r.ts), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    // Person-type rows: make the name clickable to open that user's profile.
    const isPerson = HIST_PERSON_TYPES.has(r.type) && r.name
    const nameHtml = isPerson
      ? `<b class="hist-user" data-name="${esc(r.name)}" data-at="${Number(r.ts) || 0}" title="View profile" style="cursor:pointer;text-decoration:underline dotted">${esc(r.name)}</b>`
      : `<b>${esc(r.name || r.type)}</b>`
    return `<div style="display:flex;gap:8px;padding:5px 0;border-top:1px solid var(--border)"><span>${HIST_ICON[r.type] || '•'}</span><div class="grow" style="min-width:0"><div>${nameHtml} <span class="muted">${esc(r.detail || '')}</span></div><div class="muted" style="font-size:.72rem">${when}${r.world ? ' · ' + esc(r.world) : ''}</div></div></div>`
  }).join('')
}
// History event types whose `name` is a person (so the name resolves to a profile).
const HIST_PERSON_TYPES = new Set(['join', 'leave', 'friend_add', 'friend_remove', 'name_change', 'trust_change', 'alert'])
// History only stores display names, not user ids — resolve the name via search,
// then open the profile (exact match preferred, else the first result).
async function openUserByName (name, anchorEl) {
  if (!name) return
  // Your own history knows the exact person, even after a rename or when the name was reused.
  const known = anchorEl?.dataset.id || await api.historyUserId(name, Number(anchorEl?.dataset.at) || 0).catch(() => '')
  if (known) { openUserModal(known); return }
  const old = anchorEl ? anchorEl.textContent : ''
  if (anchorEl) anchorEl.textContent = '…'
  try {
    const r = await api.vrchatSearchUsers(name)
    const users = (r && r.ok && r.users) || []
    const exact = users.find(u => String(u.displayName || '').toLowerCase() === String(name).toLowerCase())
    if (exact && exact.id) openUserModal(exact.id)
    else if (anchorEl) { anchorEl.textContent = old; anchorEl.title = tl('No VRChat user found by that name') }
  } catch (_) { /* ignore */ }
  finally { if (anchorEl && anchorEl.textContent === '…') anchorEl.textContent = old }
}
$('histList').addEventListener('click', e => {
  const u = e.target.closest('.hist-user')
  if (u && u.dataset.name) openUserByName(u.dataset.name, u)
})
// Reconstruct a user's previous display names from local name_change history.
// Each name_change event stores the new name and `was "<old>"` in its detail, so
// we walk the chain backwards from the current name. Returns ready-to-inject HTML.
async function pastNamesBlock (currentName) {
  if (!currentName) return ''
  let events = []
  try { events = await api.historyList({ type: 'name_change', limit: 5000 }) } catch (_) { return '' }
  const prevOf = new Map() // newName(lower) -> old name (most recent change kept)
  for (const e of (events || [])) {
    const m = /was\s+"(.+)"\s*$/.exec(e.detail || '')
    if (e.name && m) { const k = String(e.name).toLowerCase(); if (!prevOf.has(k)) prevOf.set(k, m[1]) }
  }
  const past = []; const seen = new Set(); let cur = String(currentName).toLowerCase()
  while (prevOf.has(cur) && !seen.has(cur) && past.length < 20) { seen.add(cur); const old = prevOf.get(cur); past.push(old); cur = String(old).toLowerCase() }
  if (!past.length) return ''
  return `<div class="um-sec">Previously known as</div><div class="row" style="flex-wrap:wrap;gap:6px">${past.map(n => `<span class="tagchip" title="Former display name">🏷️ ${esc(n)}</span>`).join('')}</div>`
}
$('histRefresh').addEventListener('click', loadHistory)
$('histType').addEventListener('change', loadHistory)
let histKeepDays = '0'
api.getSetting('historyKeepDays', 0).then(v => { histKeepDays = $('histKeep').value = String(v || 0) })
$('histKeep').addEventListener('change', async e => {
  const days = e.target.value; const label = e.target.selectedOptions[0].textContent
  if (days !== '0' && !await confirmDialog(tl('Keep only the last {time} of history? Older entries are deleted now and every time the app starts. This can\'t be undone. Terrors of Nowhere rounds are kept.', { time: label }))) { e.target.value = histKeepDays; return }
  const gone = await api.historyKeepDays(Number(days)); histKeepDays = days
  toast(gone ? `<b>${tl('{n} old entries deleted', { n: Number(gone) })}</b>` : `<b>${tl('Saved')}</b>`)
  loadHistory()
})
$('histClear').addEventListener('click', async () => { await api.historyClear(); loadHistory() })
$('histImport').addEventListener('click', async () => {
  setText('histList', tl('Importing from VRCX…'))
  const r = await api.historyImportVrcx()
  if (r.ok) {
    const extra = [r.duplicates ? `${r.duplicates} already imported` : '', r.droppedByCap ? `${r.droppedByCap} older ones over the ${r.cap}-event history limit` : ''].filter(Boolean).join(', ')
    setText('histList', `✅ Imported ${r.imported} VRCX events${extra ? ` (skipped ${extra})` : ''}.`)
    setTimeout(loadHistory, 2500)
  } else setText('histList', tl('Import failed: ') + (r.error || ''))
})
document.querySelector('[data-tab="history"]').addEventListener('click', loadHistory)

/* ---------------- Instances, timeline chart, players met ---------------- */
const fmtWhen = ts => clockSync.format(new Date(ts), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
const fmtSpan = ms => fmtDuration(Math.max(0, Math.round(ms / 1000)))
async function loadInstances () {
  const el = $('instList'); el.textContent = tl('Loading…')
  const rows = await api.instancesList({ search: $('instSearch').value.trim() || undefined, limit: 200 })
  if (!rows || !rows.length) { el.textContent = tl('No instances yet - they are recorded from the VRChat log while the app is open.'); return }
  el.innerHTML = rows.map(r => {
    const dur = (r.leftAt || Date.now()) - r.joinedAt
    return `<div class="inst-row" data-id="${Number(r.id)}" style="display:flex;gap:8px;padding:5px 0;border-top:1px solid var(--border);cursor:pointer"><span>${r.leftAt ? '🌐' : '🟢'}</span><div class="grow" style="min-width:0"><div><b>${esc(r.worldName || r.worldId)}</b> <span class="muted">${Number(r.players) || 0} players · ${fmtSpan(dur)}${r.leftAt ? '' : ' (now)'}</span></div><div class="muted" style="font-size:.72rem">${fmtWhen(r.joinedAt)}</div></div></div>`
  }).join('')
}
// Player timeline for one instance: one bar per stay, across the visit.
async function showInstanceTimeline (id) {
  const box = $('instTimeline'); box.textContent = tl('Loading timeline…')
  const t = await api.instanceTimeline(id)
  if (!t) { box.textContent = ''; return }
  const start = t.joinedAt; const end = Math.max(t.leftAt || Date.now(), start + 1000)
  const span = end - start
  const pct = v => (((Math.min(Math.max(v, start), end) - start) / span) * 100).toFixed(2)
  // one row per player, stays merged onto the same row
  const byName = new Map()
  for (const p of t.players) { if (!byName.has(p.name)) byName.set(p.name, []); byName.get(p.name).push(p) }
  const rowsHtml = [...byName].map(([name, stays]) => {
    const total = stays.reduce((a, s) => a + ((s.leftAt || end) - s.joinedAt), 0)
    const bars = stays.map(s => { const l = pct(s.joinedAt); const w = Math.max(0.6, pct(s.leftAt || end) - l); return `<div title="${esc(name)}: ${esc(fmtWhen(s.joinedAt))} → ${s.leftAt ? esc(fmtWhen(s.leftAt)) : 'now'}" style="position:absolute;left:${l}%;width:${w}%;top:3px;bottom:3px;border-radius:3px;background:var(--accent)"></div>` }).join('')
    return `<div style="display:grid;grid-template-columns:150px 1fr 60px;gap:8px;align-items:center;font-size:.76rem"><span class="hist-user" data-name="${esc(name)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer" title="${esc(name)}">${esc(name)}</span><div style="position:relative;height:16px;background:var(--border);border-radius:3px">${bars}</div><span class="muted">${fmtSpan(total)}</span></div>`
  }).join('')
  box.innerHTML = `<div class="um-sec">${esc(t.worldName || t.worldId)} - ${esc(fmtWhen(start))} → ${t.leftAt ? esc(fmtWhen(t.leftAt)) : 'now'} (${fmtSpan(span)})</div>` +
    `<div style="display:flex;flex-direction:column;gap:3px;max-height:420px;overflow:auto">${rowsHtml || '<span class="muted">No players recorded.</span>'}</div>`
}
async function loadPlayersMet () {
  const el = $('metList'); el.textContent = tl('Loading…')
  const rows = await api.playersMet({ search: $('metSearch').value.trim() || undefined, limit: 300 })
  if (!rows || !rows.length) { el.textContent = tl('Nobody yet - players are recorded from the VRChat log while the app is open.'); return }
  el.innerHTML = rows.map(r => `<div style="display:flex;gap:8px;padding:5px 0;border-top:1px solid var(--border)"><span>👤</span><div class="grow" style="min-width:0"><div><b class="hist-user" data-name="${esc(r.name)}" data-id="${esc(r.userId || '')}" style="cursor:pointer;text-decoration:underline dotted">${esc(r.name)}</b> <span class="muted">met ${Number(r.timesMet) || 0}× · ${fmtSpan(r.totalMs || 0)} together</span></div><div class="muted" style="font-size:.72rem">last seen ${esc(fmtWhen(r.lastSeen))}${r.lastWorld ? ' · ' + esc(r.lastWorld) : ''}</div></div></div>`).join('')
}
$('instRefresh').addEventListener('click', loadInstances)
$('instSearch').addEventListener('keydown', e => { if (e.key === 'Enter') loadInstances() })
$('instList').addEventListener('click', e => { const r = e.target.closest('.inst-row'); if (r) showInstanceTimeline(Number(r.dataset.id)) })
$('instTimeline').addEventListener('click', e => { const u = e.target.closest('.hist-user'); if (u && u.dataset.name) openUserByName(u.dataset.name, u) })
$('metRefresh').addEventListener('click', loadPlayersMet)
$('metSearch').addEventListener('keydown', e => { if (e.key === 'Enter') loadPlayersMet() })
$('metList').addEventListener('click', e => { const u = e.target.closest('.hist-user'); if (u && u.dataset.name) openUserByName(u.dataset.name, u) })
document.querySelector('[data-tab="history"]').addEventListener('click', () => { loadInstances(); loadPlayersMet() })
// "Last seen" block for the user modal (by user id, falling back to name).
async function lastSeenBlock (u) {
  if (!u || !u.id) return ''
  let r = []
  try { r = await api.playersMet({ userId: u.id, limit: 1 }); if (!r.length && u.displayName) r = await api.playersMet({ name: u.displayName, limit: 1 }) } catch (_) { return '' }
  const m = r[0]; if (!m) return ''
  return `<div class="um-sec">Met in VRChat</div><div class="muted" style="font-size:.8rem">${Number(m.timesMet) || 0}× · ${esc(fmtSpan(m.totalMs || 0))} together · last seen ${esc(fmtWhen(m.lastSeen))}${m.lastWorld ? ' in ' + esc(m.lastWorld) : ''}</div>`
}

/* ---------------- Friend Feed (live pipeline) ---------------- */
const FEED_ICON = { gps: '🌐', online: '🟢', offline: '⚫', status: '💬', avatar: '🧍', bio: '📝' }
const FEED_STATUS_DOT = { 'join me': '🔵', active: '🟢', 'ask me': '🟠', busy: '🔴' }
const PIPELINE_LABEL = { connected: '🟢 live', connecting: '🟡 connecting…', reconnecting: '🟡 reconnecting…', 'no-auth': '⚪ log into VRChat for the live feed', 'auth-failed': '🔴 VRChat login expired - log in again', stopped: '⚪ off', error: '🔴 error' }
function feedRowHtml (r) {
  const when = clockSync.format(new Date(r.ts), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  let what = ''
  if (r.type === 'gps') what = r.world ? `→ ${esc(r.world)}` : 'changed world'
  else if (r.type === 'online') what = 'came online'
  else if (r.type === 'offline') what = 'went offline'
  else if (r.type === 'status') what = `${FEED_STATUS_DOT[r.status || r.location] || ''} ${esc(r.detail || '')}`
  else if (r.type === 'avatar') what = 'changed avatar'
  else if (r.type === 'bio') what = `bio: ${esc(String(r.detail || '').slice(0, 140))}`
  return `<div style="display:flex;gap:8px;padding:5px 0;border-top:1px solid var(--border);align-items:center"><span>${FEED_ICON[r.type] || '•'}</span><div class="grow" style="min-width:0"><div><b class="hist-user" data-name="${esc(r.name || '')}" data-id="${esc(r.user_id || r.userId || '')}" style="cursor:pointer;text-decoration:underline dotted">${esc(r.name || '')}</b> <span class="muted">${what}</span></div><div class="muted" style="font-size:.72rem">${when}</div></div></div>`
}
async function loadFeed () {
  const el = $('feedList'); el.textContent = tl('Loading…')
  api.feedPipelineStatus().then(s => setText('feedPipeline', 'live feed: ' + (PIPELINE_LABEL[s] || s))).catch(() => {})
  const rows = await api.feedList({ type: $('feedType').value || undefined, search: $('feedSearch').value.trim() || undefined, limit: 400 })
  el.innerHTML = rows && rows.length ? rows.map(feedRowHtml).join('') : tl('No friend activity yet - log into VRChat and keep the app open.')
}
$('feedRefresh').addEventListener('click', loadFeed)
$('feedType').addEventListener('change', loadFeed)
$('feedSearch').addEventListener('keydown', e => { if (e.key === 'Enter') loadFeed() })
$('feedClear').addEventListener('click', async () => { await api.feedClear(); loadFeed() })
$('feedList').addEventListener('click', e => { const u = e.target.closest('.hist-user'); if (u && u.dataset.name) openUserByName(u.dataset.name, u) })
document.querySelector('[data-tab="feed"]').addEventListener('click', loadFeed)
api.on('vrchat:pipeline', ({ status }) => setText('feedPipeline', 'live feed: ' + (PIPELINE_LABEL[status] || status)))
// Prepend live rows while the Feed tab is open (if they match the filter).
// Friend alerts (main: modules/vrchat/friends/friendAlerts.js)
;(function setupFriendAlerts () {
  const read = () => ({
    enabled: $('friendAlertsEnable').checked,
    friends: $('friendAlertsList').value.split(/[\n,]/).map(s => s.trim()).filter(Boolean),
    online: $('friendAlertsOnline').checked,
    joinInstance: $('friendAlertsJoin').checked,
    desktop: $('friendAlertsDesktop').checked,
    hud: $('friendAlertsHud').checked
  })
  const pill = c => setPill('friendAlertsState', c.enabled && c.friends.length > 0, c.friends.length ? `${c.friends.length} watched` : 'on')
  api.getSetting('friendAlerts', {}).then(c => {
    $('friendAlertsEnable').checked = !!c.enabled
    $('friendAlertsList').value = (Array.isArray(c.friends) ? c.friends : []).join('\n')
    $('friendAlertsOnline').checked = c.online !== false
    $('friendAlertsJoin').checked = c.joinInstance !== false
    $('friendAlertsDesktop').checked = c.desktop !== false
    $('friendAlertsHud').checked = c.hud !== false
    pill(read())
  }).catch(() => {})
  const save = async () => { const c = read(); await api.saveSetting('friendAlerts', c); pill(c) }
  ;['friendAlertsEnable', 'friendAlertsList', 'friendAlertsOnline', 'friendAlertsJoin', 'friendAlertsDesktop', 'friendAlertsHud']
    .forEach(id => $(id).addEventListener('change', save))
  api.on('friend:alert', a => {
    toast(`<b>${a.kind === 'join' ? '🚪' : '🟢'} ${esc(a.title)}</b><br>${esc(a.body)}`)
    setText('friendAlertsOut', tl('Last alert: {title} · {time}', { title: a.title, time: clockSync.formatTime(new Date(a.at), { hour: '2-digit', minute: '2-digit' }) }))
  })
})()

api.on('vrchat:feed', e => {
  if (!$('feed').classList.contains('active')) return
  const t = $('feedType').value; const q = $('feedSearch').value.trim().toLowerCase()
  if (t && e.type !== t) return
  if (q && ![e.name, e.worldName, e.detail].some(v => String(v || '').toLowerCase().includes(q))) return
  const el = $('feedList'); if (!el.querySelector('div')) el.innerHTML = ''
  el.insertAdjacentHTML('afterbegin', feedRowHtml({ ...e, world: e.worldName }))
})

/* ---------------- Auto-Greeter ---------------- */
function greeterCfg () { return { enabled: $('greeterEnable').checked, mode: $('greeterMode').value, allow: $('greeterAllow').value.split(',').map(s => s.trim()).filter(Boolean) } }
function applyGreeter () { const c = greeterCfg(); api.saveSetting('greeter', c); api.greeterSet(c); setText('greeterOut', c.enabled ? tl('On - watching for friend requests.') : tl('Off')) }
;['greeterEnable', 'greeterMode', 'greeterAllow'].forEach(id => $(id).addEventListener('change', applyGreeter))
api.on('greeter:accepted', s => setText('greeterOut', '✅ Auto-accepted ' + (s.name || 'a request')))

function parseVrcId (s) {
  s = String(s || '').trim()
  let m
  if ((m = s.match(/usr_[0-9a-fA-F-]+/))) return { type: 'user', id: m[0] }
  if ((m = s.match(/wrld_[0-9a-fA-F-]+/))) return { type: 'world', id: m[0] }
  if ((m = s.match(/grp_[0-9a-fA-F-]+/))) return { type: 'group', id: m[0] }
  if ((m = s.match(/avtr_[0-9a-fA-F-]+/))) return { type: 'avatar', id: m[0] }
  return null
}
$('idLoadBtn').addEventListener('click', () => {
  const p = parseVrcId($('idLoadInput').value)
  if (!p) { setText('idLoadOut', tl('No usr_/wrld_/grp_ id found in that text.')); return }
  setText('idLoadOut', `Opening ${p.type}…`)
  if (p.type === 'user') openUserModal(p.id)
  else if (p.type === 'world') openWorldModal(p.id)
  else if (p.type === 'group') openGroupModal(p.id)
  else setText('idLoadOut', tl('Avatars of other users can’t be opened (VRChat API restricts them).'))
})
$('idLoadInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('idLoadBtn').click() })

function closeDetailModal () { $('detailModal').style.display = 'none' }
$('detailModalClose').addEventListener('click', closeDetailModal)
$('detailModal').addEventListener('click', e => { if (e.target === $('detailModal')) closeDetailModal() })
// Favorite / unfavorite buttons inside the detail modal
$('dmActions').addEventListener('click', async e => {
  const b = e.target.closest('[data-fav]'); if (!b) return
  const orig = b.textContent; b.textContent = '…'; b.disabled = true
  const r = b.dataset.fav === 'add' ? await api.vrchatAddFav(b.dataset.type || 'world', b.dataset.id) : await api.vrchatRemoveFav(b.dataset.id)
  b.disabled = false; b.textContent = r.ok ? tl('✓ Done') : '✗ ' + (r.error || 'failed')
  setTimeout(() => { b.textContent = orig }, 2500)
})
function dmInfo (rows) { return `<div class="um-sec">Info</div><div class="um-info">${rows.filter(r => r[1] !== '' && r[1] != null).map(r => `<div><span>${esc(r[0])}</span><b>${esc(r[1])}</b></div>`).join('')}</div>` }
// Local Favorites on avatars mirrors VRChat's own VRC+ gate on extra avatar favorite slots —
// free accounts can't use it, except the project owner's own paired device (checked against the
// KitsuNexus account role from cloudSync, never the VRChat account) which always gets it for
// testing/dev purposes.
async function canLocalFavAvatars () {
  // The cached role isOwner() reads is only refreshed periodically (main.js) — refresh it here
  // too so a stale/never-populated cache (e.g. right after pairing existed before this role
  // check did) doesn't wrongly deny the owner's own device.
  try { await api.cloudSyncRefreshMe() } catch (_) {}
  try { if (await api.cloudSyncIsOwner()) return true } catch (_) {}
  try { const me = await api.vrchatStatus(); return !!(me && me.ok && Array.isArray(me.user.tags) && me.user.tags.includes('system_supporter')) } catch (_) { return false }
}
// Shared Local Favorite button wiring for the world/avatar detail modal (#dmLocalFav).
// Local Favorites are independent of VRChat's own API — works for worlds/avatars regardless
// of official favorite status, and supports a personal note.
async function bindDmLocalFav (type, id, name, image) {
  const btn = $('dmLocalFav'); if (!btn) return
  const refresh = async () => {
    const fav = await api.localFavIsFavorited(type, id)
    btn.textContent = fav ? '★ Local Favorite' : '☆ Local Favorite'
    btn.classList.toggle('active', !!fav)
  }
  btn.onclick = async () => {
    const already = await api.localFavIsFavorited(type, id)
    if (already) {
      const list = await api.localFavList({ type })
      const row = (list || []).find(f => f.vrchat_id === id)
      if (row && await confirmDialog(tl('Remove "{name}" from Local Favorites?', { name: name || id }))) await api.localFavRemove(row.id)
    } else {
      if (type === 'avatar' && !(await canLocalFavAvatars())) { toast(`<b>${tl('VRC+ required')}</b><br>${tl('Local Favorites for avatars needs an active VRChat Plus subscription.')}`); return }
      const note = await promptDialog(tl('Note for "{name}" (optional)', { name: name || id }), '')
      if (note === null) return
      await api.localFavAdd({ type, vrchatId: id, displayName: name || '', imageUrl: image || '', note })
    }
    refresh()
  }
  refresh()
}
async function openWorldModal (id) {
  $('detailModal').style.display = 'flex'
  setText('dmName', tl('Loading…')); setText('dmSub', ''); $('dmActions').innerHTML = ''; $('dmBody').innerHTML = ''
  const r = await api.vrchatWorld(id)
  if (!r.ok) { setText('dmName', tl('Error')); $('dmBody').innerHTML = `<div class="muted">${esc(r.error)}</div>`; return }
  const w = r.world
  $('dmName').textContent = w.name || ' - '
  setText('dmSub', tl('World by ') + (w.authorName || '?'))
  $('dmImage').src = safeImageUrl(w.thumbnailImageUrl || w.imageUrl)
  $('dmBanner').style.backgroundImage = safeHttpUrl(w.imageUrl || w.thumbnailImageUrl) ? `url(${JSON.stringify(safeHttpUrl(w.imageUrl || w.thumbnailImageUrl))})` : ''
  $('dmActions').innerHTML = `<a class="btn" href="https://vrchat.com/home/world/${encodeURIComponent(w.id)}" target="_blank" rel="noopener noreferrer">Open on VRChat</a><button class="btn ghost" data-fav="add" data-type="world" data-id="${esc(w.id)}">⭐ Favorite</button><button class="btn ghost" data-fav="rm" data-id="${esc(w.id)}">✖ Unfavorite</button><button class="btn ghost" id="dmLocalFav">☆ Local Favorite</button>`
  bindDmLocalFav('world', w.id, w.name, w.thumbnailImageUrl || w.imageUrl || '')
  addChatShare({ type: 'world', id: w.id, name: w.name })
  $('dmBody').innerHTML = (w.description ? `<div class="um-bio">${esc(w.description)}</div>` : '') + dmInfo([
    ['Players', w.occupants || 0], ['Capacity', w.capacity || '?'], ['Visits', w.visits || 0],
    ['Favorites', w.favorites || 0], ['Status', w.releaseStatus || ''],
    ['Updated', w.updated_at ? clockSync.formatDate(new Date(w.updated_at)) : '']
  ]) +
    `<div class="um-sec">Create instance</div>
     <div class="row" style="flex-wrap:wrap;gap:8px">
       <select id="instAccess" style="max-width:150px"><option value="public">Public</option><option value="friends+">Friends+</option><option value="friends">Friends</option><option value="invite+">Invite+</option><option value="invite">Invite</option></select>
       <button class="btn" id="instCreate">Create + Self-invite</button>
       <button class="btn ghost" id="instInvite">Invite friends…</button>
     </div>
     <div class="muted" id="instOut" style="margin-top:6px;font-size:.78rem;word-break:break-all"></div>` + openInstances(w)
  bindWorldInstance(w.id)
  $('dmBody').querySelectorAll('.inst-join').forEach(b => b.addEventListener('click', async () => {
    b.disabled = true
    const res = await api.vrchatInviteSelf(`${w.id}:${b.dataset.inst}`)
    setText('instOut', res.ok ? tl('✅ Invite sent - accept it in VRChat.') : tl('Error: ') + (res.error || 'failed'))
    b.disabled = false
  }))
}
// The open instances VRChat lists for a world: [["12345~region(eu)", players], ...].
function openInstances (w) {
  const list = (Array.isArray(w.instances) ? w.instances : []).filter(i => Array.isArray(i) && typeof i[0] === 'string').sort((a, b) => (Number(b[1]) || 0) - (Number(a[1]) || 0))
  if (!list.length) return ''
  return `<div class="um-sec">Open instances (${list.length})</div>` + list.slice(0, 15).map(([id, players]) => {
    const region = (/~region\((\w+)\)/.exec(id) || [])[1] || 'us'
    return `<div class="row" style="justify-content:space-between;padding:3px 0"><span>#${esc(id.split('~')[0])} <span class="muted">${esc(region.toUpperCase())}${/~group\(/.test(id) ? ' · group' : ''}</span></span><span class="muted">${Number(players) || 0}/${Number(w.capacity) || '?'}</span><button class="btn ghost inst-join" data-inst="${esc(id)}" style="padding:3px 9px;font-size:.72rem">Invite me</button></div>`
  }).join('')
}
let lastInstance = null
function bindWorldInstance (worldId) {
  lastInstance = null
  $('instCreate').addEventListener('click', async () => {
    setText('instOut', tl('Creating instance…'))
    const r = await api.vrchatCreateInstance(worldId, $('instAccess').value)
    if (!r.ok) { setText('instOut', tl('Error: ') + (r.error || 'failed')); return }
    lastInstance = r
    await api.vrchatInviteSelf(r.location)
    setText('instOut', tl('✅ Created + self-invited. Link: {link}', { link: `https://vrchat.com/home/launch?worldId=${worldId}&instanceId=${encodeURIComponent(r.instanceId)}` }))
  })
  $('instInvite').addEventListener('click', async () => {
    let loc = lastInstance && lastInstance.location
    if (!loc) { const r = await api.vrchatCreateInstance(worldId, $('instAccess').value); if (!r.ok) { setText('instOut', tl('Error: ') + (r.error || 'failed')); return } lastInstance = r; loc = r.location }
    const ids = await pickFriends('Invite to instance')
    if (!ids.length) return
    setText('instOut', tl('Inviting {n}…', { n: ids.length }))
    let ok = 0
    for (const id of ids) { const res = await api.vrchatInvite(id, loc); if (res.ok) ok++ }
    setText('instOut', tl('✅ Invited {a}/{b}', { a: ok, b: ids.length }))
  })
}
async function openGroupModal (id) {
  $('detailModal').style.display = 'flex'
  setText('dmName', tl('Loading…')); setText('dmSub', ''); $('dmActions').innerHTML = ''; $('dmBody').innerHTML = ''
  const r = await api.vrchatGroup(id)
  if (!r.ok) { setText('dmName', tl('Error')); $('dmBody').innerHTML = `<div class="muted">${esc(r.error)}</div>`; return }
  const g = r.group
  $('dmName').textContent = g.name || ' - '
  setText('dmSub', (g.shortCode ? '@' + g.shortCode + ' · ' : '') + (g.memberCount || 0) + ' members')
  $('dmImage').src = safeImageUrl(g.iconUrl)
  $('dmBanner').style.backgroundImage = safeHttpUrl(g.bannerUrl) ? `url(${JSON.stringify(safeHttpUrl(g.bannerUrl))})` : ''
  $('dmActions').innerHTML = `<a class="btn" href="https://vrchat.com/home/group/${encodeURIComponent(g.id)}" target="_blank" rel="noopener noreferrer">Open on VRChat</a><button class="btn ghost" id="grpInvite">Invite people…</button><button class="btn ghost" id="grpMakeInst">Create instance…</button><button class="btn ghost" id="dmLocalFav">☆ Local Favorite</button>`
  // VRChat has no official "favorite group" API — Local Favorites is the only way to bookmark
  // a group (e.g. to quickly get back to groups you've recently joined).
  bindDmLocalFav('group', g.id, g.name, g.iconUrl || '')
  $('grpInvite').addEventListener('click', async () => {
    const ids = await pickFriends('Invite to ' + (g.name || 'group'))
    if (!ids.length) return
    let ok = 0
    for (const id of ids) { const r = await api.vrchatGroupInvite(g.id, id); if (r.ok) ok++ }
    setText('dmSub', tl('Invited {a}/{b} to the group', { a: ok, b: ids.length }))
  })
  $('grpMakeInst').addEventListener('click', () => makeGroupInstance(g))
  $('dmBody').innerHTML = (g.description ? `<div class="um-bio">${esc(g.description)}</div>` : '') + dmInfo([
    ['Members', g.memberCount || 0], ['Code', g.shortCode ? '@' + g.shortCode : ''],
    ['Privacy', g.privacy || ''], ['Created', g.createdAt ? clockSync.formatDate(new Date(g.createdAt)) : '']
  ]) +
    (g.myMember ? `<div class="um-sec">Your membership</div><div class="muted" style="font-size:.8rem">${(g.myMember.roleIds || []).length} role(s) · ${(g.myMember.permissions || []).length} permission(s)</div>` : '') +
    '<div id="grpModeration"></div>' +
    '<div class="um-sec">Members</div><div id="grpMembers" class="muted">Loading…</div>' +
    '<div class="um-sec">Roles</div><div id="grpRoles" class="muted">Loading…</div>' +
    '<div class="um-sec">Posts</div><div id="grpPosts" class="muted">Loading…</div><div class="um-sec">Gallery</div><div id="grpGallery" class="muted">Loading…</div>'
  groupModerationUi.render(g).catch(err => console.warn('group moderation:', err.message))
  loadGroupExtras(g.id)
}
const groupModerationUi = createGroupModerationUi({ api, confirmDialog, tl, formatTime: at => clockSync.format(new Date(at), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) })
// Build a quick world picker + access/region selectors and POST a group instance.
async function makeGroupInstance (g) {
  let ov = $('giOverlay')
  if (!ov) {
    ov = document.createElement('div')
    ov.id = 'giOverlay'; ov.className = 'modal'; ov.style.display = 'none'
    ov.innerHTML = `<div class="modal-box" style="max-width:520px">
      <div class="modal-head"><h3 style="margin:0">Create group instance</h3><button class="btn ghost" id="giClose">✕</button></div>
      <div style="padding:12px">
        <label>World</label>
        <input type="text" id="giWorld" placeholder="search your worlds / favourites, or paste wrld_… / a world URL" />
        <div id="giWorldList" class="card-grid" style="max-height:220px;overflow:auto;margin:6px 0"></div>
        <div class="grid cols-2">
          <div><label>Access</label><select id="giAccess"><option value="members">Group members</option><option value="plus">Group + (friends of members)</option><option value="public">Public</option></select></div>
          <div><label>Region</label><select id="giRegion"><option value="us">US West</option><option value="use">US East</option><option value="eu">Europe</option><option value="jp">Japan</option></select></div>
        </div>
        <div class="row" style="margin-top:10px"><button class="btn" id="giCreate">Create instance</button></div>
        <div class="muted" id="giOut" style="margin-top:6px;font-size:.8rem"></div>
      </div></div>`
    document.body.appendChild(ov)
    ov.addEventListener('click', e => { if (e.target === ov) ov.style.display = 'none' })
    $('giClose').addEventListener('click', () => { ov.style.display = 'none' })
  }
  ov.dataset.group = g.id
  $('giWorld').value = ''; setText('giOut', ''); $('giWorldList').innerHTML = '<div class="muted">Loading your worlds…</div>'
  let selectedWorld = ''
  ov.style.display = 'flex'

  const renderWorlds = list => {
    $('giWorldList').innerHTML = list.length
      ? list.map(w => `<div class="rb-friend gi-w" data-id="${esc(w.id)}" style="cursor:pointer"><img class="ava" src="${imgAttr(w.thumbnailImageUrl || w.imageUrl || 'assets/logo.png')}" referrerpolicy="no-referrer" loading="lazy" decoding="async" /><div class="meta grow"><div class="nm">${esc(w.name || w.id)}</div></div></div>`).join('')
      : '<div class="muted">No worlds - paste a world id/URL above.</div>'
    $('giWorldList').querySelectorAll('.gi-w').forEach(row => row.addEventListener('click', () => {
      selectedWorld = row.dataset.id; $('giWorld').value = row.querySelector('.nm').textContent
      $('giWorldList').querySelectorAll('.gi-w').forEach(r => (r.style.outline = ''))
      row.style.outline = '2px solid var(--accent)'
    }))
  }
  const [mine, favs] = await Promise.all([api.vrchatMyWorlds().catch(() => ({})), api.vrchatFavWorlds().catch(() => ({}))])
  const all = []
  if (mine && mine.ok) all.push(...mine.worlds)
  if (favs && favs.ok) for (const w of favs.worlds) if (!all.some(x => x.id === w.id)) all.push(w)
  renderWorlds(all)
  $('giWorld').oninput = () => {
    const q = $('giWorld').value.trim()
    const m = q.match(/wrld_[0-9a-fA-F-]+/)
    if (m) selectedWorld = m[0]
    renderWorlds(all.filter(w => (w.name || '').toLowerCase().includes(q.toLowerCase())))
  }
  $('giCreate').onclick = async () => {
    const typed = $('giWorld').value.match(/wrld_[0-9a-fA-F-]+/)
    const worldId = typed ? typed[0] : selectedWorld
    if (!worldId) { setText('giOut', tl('Pick or paste a world first.')); return }
    setText('giOut', tl('Creating…'))
    const r = await api.vrchatCreateGroupInstance(worldId, ov.dataset.group, $('giAccess').value, $('giRegion').value)
    if (r && r.ok) {
      setText('giOut', tl('✅ Instance created.'))
      if (r.location) { const m = r.location.match(/^(wrld_[^:]+):(.+)$/); if (m) api.vrchatInviteSelf(r.location) }
    } else setText('giOut', tl('Error: ') + ((r && r.error) || 'failed (need group-instance permission)'))
  }
}
async function loadGroupExtras (gid) {
  const mr = await api.vrchatGroupMembers(gid)
  if ($('grpMembers')) {
    $('grpMembers').innerHTML = (mr.ok && mr.members.length)
      ? `<div class="card-grid">${mr.members.map(m => `<div class="rb-friend" data-id="${esc(m.id)}" style="cursor:pointer"><img class="ava" src="${imgAttr(m.icon || 'assets/logo.png')}" referrerpolicy="no-referrer" loading="lazy" decoding="async" /><div class="meta grow"><div class="nm">${esc(m.name)}</div></div></div>`).join('')}</div>`
      : (mr.ok ? 'No members visible.' : esc(mr.error))
    $('grpMembers').querySelectorAll('.rb-friend').forEach(row => row.addEventListener('click', () => openUserModal(row.dataset.id)))
  }
  const rr = await api.vrchatGroupRoles(gid)
  if ($('grpRoles')) $('grpRoles').innerHTML = (rr.ok && rr.roles.length) ? rr.roles.map(r => `<span class="tagchip">${esc(r.name)}</span>`).join(' ') : (rr.ok ? tl('No roles.') : esc(rr.error))
  const pr = await api.vrchatGroupPosts(gid)
  if ($('grpPosts')) $('grpPosts').innerHTML = (pr.ok && pr.posts.length) ? pr.posts.map(p => `<div style="padding:5px 0;border-top:1px solid var(--border)"><b>${esc(p.title || 'Post')}</b><div class="muted" style="font-size:.78rem">${esc(p.text || '')}</div></div>`).join('') : tl('No posts.')
  const gal = await api.vrchatGroupGalleries(gid)
  if (gal.ok && gal.galleries.length) {
    const imgs = await api.vrchatGroupGalleryImages(gid, gal.galleries[0].id)
    if ($('grpGallery')) $('grpGallery').innerHTML = (imgs.ok && imgs.images.length) ? `<div class="card-grid">${imgs.images.map(u => `<img src="${imgAttr(u)}" referrerpolicy="no-referrer" loading="lazy" decoding="async" style="width:100%;height:110px;object-fit:cover;border-radius:8px" />`).join('')}</div>` : tl('No images.')
  } else if ($('grpGallery')) setText('grpGallery', tl('No galleries.'))
}

/* ---------------- rail clock + launch ---------------- */
function tickRailClock () { if ($('railClock')) $('railClock').textContent = clockSync.formatTime(new Date(), { hour: '2-digit', minute: '2-digit' }) }
tickRailClock(); setInterval(tickRailClock, 15000)
$('launchVrc').addEventListener('click', () => api.launchVRChat())

/* ---------------- notifications flyout (tabbed · unread badge) ---------------- */
const notifPanel = $('notifPanel')
let notifCache = [] // last fetched list (with read flags)
let notifTab = 'friendRequest'
// Bucket each notification into one of the four bell tabs.
function notifCat (n) {
  if (n.type === 'friendRequest') return 'friendRequest'
  if (/invite/i.test(n.type || '')) return 'invite' // invite, requestInvite, inviteResponse…
  if (n.type === 'group') return 'group'
  return 'vrchat'
}
$('notifBell').addEventListener('click', e => {
  e.stopPropagation()
  const show = notifPanel.style.display === 'none'
  notifPanel.style.display = show ? 'block' : 'none'
  if (show) loadNotifications().then(markNotifsReadOnView) // opening = reviewed → badge clears
})
document.addEventListener('click', e => {
  if (notifPanel.style.display !== 'none' && !notifPanel.contains(e.target) && !$('notifBell').contains(e.target)) notifPanel.style.display = 'none'
})
$('notifRefresh').addEventListener('click', loadNotifications)
if ($('notifRefreshPage')) $('notifRefreshPage').addEventListener('click', loadNotifications)
if ($('notifClearAll')) $('notifClearAll').addEventListener('click', async () => { await api.notifClear(); loadNotifications() })
if ($('notifMarkRead')) $('notifMarkRead').addEventListener('click', () => markAllNotifsRead(true))
if ($('notifMarkReadPage')) $('notifMarkReadPage').addEventListener('click', () => markAllNotifsRead(true))
document.querySelector('[data-tab="notify"]').addEventListener('click', loadNotifications)
document.querySelectorAll('#notifPanel .ntab').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('#notifPanel .ntab').forEach(x => x.classList.remove('active'))
  b.classList.add('active'); notifTab = b.dataset.ntab; renderNotifList()
}))

function setNotifCount (n) { const c = $('notifCount'); if (!c) return; if (n > 0) { c.style.display = 'flex'; c.textContent = n > 99 ? '99+' : String(n) } else c.style.display = 'none' }
async function refreshNotifBadge () { try { setNotifCount(await api.notifUnreadCount()) } catch (_) {} }
// Mark everything read. rerender=true also clears the "unread" highlight immediately
// (used by the buttons); on-view marking keeps highlights for the current glance.
async function markAllNotifsRead (rerender) {
  await api.notifMarkAllRead()
  notifCache.forEach(n => { n.read = 1 })
  setNotifCount(0)
  if (rerender) renderNotifList(); else updateNotifTabCounts()
}
function markNotifsReadOnView () { if (notifCache.some(n => !n.read)) markAllNotifsRead(false) }

function notifItemHtml (n) {
  const when = clockSync.format(new Date(n.ts || Date.now()), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  let title
  if (n.type === 'friendRequest') title = `Friend request from <b>${esc(n.sender)}</b>`
  else if (n.type === 'invite') title = `<b>${esc(n.sender)}</b> invited you${n.world ? ` to <b>${esc(n.world)}</b>` : ''}`
  else if (n.type === 'requestInvite') title = `<b>${esc(n.sender)}</b> requested an invite`
  else if (n.type === 'boop') title = `<b>${esc(n.sender)}</b> booped you 👉`
  else if (n.type === 'group') title = `📣 <b>${esc(n.sender || 'Group')}</b>`
  else title = `<b>${esc(n.sender || n.type)}</b> ${esc(n.message || '')}`
  const sub = (n.message && n.type !== 'friendRequest' && n.type !== 'boop') ? `<div class="muted" style="font-size:.74rem">${esc(n.message)}</div>` : ''
  const accept = n.type === 'friendRequest' ? `<button class="btn nf-accept" data-id="${esc(n.id)}" style="padding:3px 9px;font-size:.72rem">Accept</button>` : ''
  const link = safeHttpUrl(n.link)
  const join = link ? `<a class="btn nf-join" href="${esc(link)}" target="_blank" rel="noopener noreferrer" style="padding:3px 9px;font-size:.72rem">Join</a>` : ''
  const unread = n.read ? '' : 'border-left:3px solid var(--accent,#7c5cff);padding-left:7px;'
  return `<div class="notif-item" style="${unread}"><div class="grow">${title}${sub}<div class="when">${when}</div></div>${accept}${join}<button class="btn ghost nf-dismiss" data-id="${esc(n.id)}" title="Dismiss" style="padding:3px 8px;font-size:.72rem">×</button></div>`
}
function updateNotifTabCounts () {
  const cats = { friendRequest: 0, invite: 0, vrchat: 0, group: 0 }
  notifCache.forEach(n => { if (!n.read) cats[notifCat(n)]++ })
  document.querySelectorAll('#notifPanel .ntab').forEach(b => {
    const span = b.querySelector('.ntab-c'); if (span) span.textContent = cats[b.dataset.ntab] ? `(${cats[b.dataset.ntab]})` : ''
  })
}
function renderNotifList () {
  updateNotifTabCounts()
  const items = notifCache.filter(n => notifCat(n) === notifTab)
  if ($('notifList')) $('notifList').innerHTML = items.length ? items.map(notifItemHtml).join('') : '<div class="muted">Nothing here.</div>'
  if ($('notifPageList')) $('notifPageList').innerHTML = notifCache.length ? notifCache.map(notifItemHtml).join('') : '<div class="muted">No notifications.</div>'
}
async function loadNotifications () {
  notifCache = await api.notifList()
  renderNotifList()
  refreshNotifBadge()
}
// Delegated accept/dismiss for notification items (flyout + page).
document.addEventListener('click', async e => {
  const acc = e.target.closest('.nf-accept'); const dis = e.target.closest('.nf-dismiss')
  if (acc) { acc.disabled = true; acc.textContent = '…'; await api.notifAccept(acc.dataset.id); loadNotifications() }
  if (dis) { dis.disabled = true; await api.notifDismiss(dis.dataset.id); loadNotifications() }
})
api.on('notif:new', n => { toast(`<b>🔔 ${esc(n.sender || 'VRChat')}</b><br>${esc((n.type === 'invite' ? 'invited you' + (n.world ? ' to ' + n.world : '') : n.type === 'boop' ? 'booped you 👉' : n.type === 'friendRequest' ? 'friend request' : n.message || n.type))}`) })
api.on('notif:update', () => loadNotifications())

/* ---------------- right friends panel ---------------- */
const RB_COLOR = { 'join me': '#3b82f6', active: '#22c55e', 'ask me': '#f59e0b', busy: '#ef4444', offline: '#6b7280' }
let rbFriendsCache = { online: [], offline: [] }
let rbFriendsLoaded = false
let rbFriendsRequest = 0
let favFriendIds = new Set()
let favFriendGroups = {} // friend id -> favorite group name
let favGroupNames = {} // group name -> display name
let myUserId = ''
const rbCollapsed = { same: false, online: false, web: false, offline: true } // offline collapsed by default
function renderHomeFriendsOnline () {
  const count = rbFriendsLoaded && Array.isArray(rbFriendsCache.online)
    ? rbFriendsCache.online.length
    : null
  setText('homeFriendsOnline', count == null ? ' - ' : String(count))
  setText('rbOnlineBadge', count == null ? ' - online' : tl('{n} online', { n: count }))
  if ($('rbOnlineBadge')) $('rbOnlineBadge').title = count == null ? tl('Sign into VRChat to load friends') : `${count} online / ${count + rbFriendsCache.offline.length} friends (including website users)`
}
function resetFriendsCache () {
  rbFriendsCache = { online: [], offline: [] }
  rbFriendsLoaded = false
  rbFriendsRequest++
  favFriendIds = new Set(); favFriendGroups = {}; favGroupNames = {}; myUserId = ''
  renderHomeFriendsOnline()
  clearAccountPages()
}
// Pages fill themselves again when opened. Until then they must not show the previous account.
function clearAccountPages () {
  for (const id of ['myGroupsList', 'myContentBody', 'invGrid', 'msgList', 'eventGroups', 'eventList']) $(id).textContent = tl('Open this tab again to load it for this account.')
  if (favState.source === 'official') { favLoadSeq++; favState.selected.clear(); setText('favPageBody', tl('Open this tab again to load it for this account.')) }
  myContentLoad++
  notifCache = []
  for (const id of ['peStatusDesc', 'peBio', 'pePronouns', 'peBioLinks']) $(id).value = ''
  _bioLoaded = false; _profileEditorId = ''; _profileEditorLoad++
  renderOwnProfileImages({})
  closeDetailModal(); closeUserModal()
}
// VRCX-style state, derived from the API bucket (f.online) + location, NOT the
// unreliable `state` field: online = in a world, active = on the website, offline.
function rbFriendRow (f) {
  const st = friendState(f)
  const color = st === 'offline' ? '#6b7280' : (st === 'active' ? '#f59e0b' : (RB_COLOR[String(f.status || '').toLowerCase()] || '#22c55e'))
  const name = esc(f.displayName || '?')
  // fmtLocation returns safe HTML (the .wn world-name span, with its own escaping) —
  // do NOT re-escape it or the span shows up as literal text.
  const loc = st === 'active' ? tl('🌐 On the website') : (st === 'offline' ? tl('⚫ Offline') : fmtLocation(f.location))
  const ava = `<img class="ava" src="${imgAttr(f.image || 'assets/logo.png')}" referrerpolicy="no-referrer" loading="lazy" decoding="async" data-fallback="assets/logo.png" />`
  return `<div class="rb-friend" data-id="${esc(f.id)}">${ava}<span class="dot" style="background:${color}"></span><div class="meta grow"><div class="nm">${name} ${langBadges(f.languages)} ${rankPill(f.communityRank, { minTier: 5 })}</div><div class="lo">${loc}</div></div></div>`
}
function rbSection (key, title, friends) {
  if (!friends.length && key !== 'offline') return ''
  const collapsed = rbCollapsed[key]
  // Sidebar shows ALL friends in the group (no paging cap) — paging only lives on
  // the left-hand Friends menu.
  const rows = collapsed
    ? ''
    : (friends.map(rbFriendRow).join('') || '<div class="muted" style="padding:4px 6px;font-size:.78rem">' + esc(tl('None')) + '</div>')
  return `<div class="rb-group rb-toggle" data-grp="${esc(key)}">${collapsed ? '▸' : '▾'} ${esc(title)} - ${friends.length}</div>${rows}`
}
function renderRightbar () {
  const sections = friendSections({ ...rbFriendsCache, favorites: favFriendIds, groups: favFriendGroups, groupNames: favGroupNames, location: window.__myLocation || '', query: $('rbSearch').value || '' })
  $('rbFriends').innerHTML = sections.map(section => rbSection(section.key, section.key.startsWith('fav:') ? section.title : tl(section.title), section.friends)).join('')
  resolveWorldNames($('rbFriends'))
}
async function loadRightbar () {
  const request = ++rbFriendsRequest
  const loggedIn = await api.vrchatIsLoggedIn().catch(() => false)
  if (request !== rbFriendsRequest) return
  if (!loggedIn) {
    resetFriendsCache()
    setText('rbFriends', tl('Log in on the VRChat tab.'))
    return
  }
  // One reconciled call gets the WHOLE friend list (including the stragglers the
  // paginated buckets drop), then we split it online/offline ourselves.
  const [all, me, fav, favoriteGroups] = await Promise.all([
    api.vrchatAllFriends().catch(error => ({ ok: false, error: error.message })), api.vrchatStatus().catch(() => ({ ok: false })), api.vrchatFavFriendIds().catch(() => ({ ok: false })), api.vrchatFavGroups('friend').catch(() => ({ ok: false }))
  ])
  if (request !== rbFriendsRequest) return
  if (me && me.ok && me.user) {
    if (myUserId && myUserId !== me.user.id) { favFriendIds = new Set(); favFriendGroups = {}; favGroupNames = {}; rbFriendsCache = { online: [], offline: [] }; rbFriendsLoaded = false; renderHomeFriendsOnline() }
    myUserId = me.user.id || ''
    setName('rbName', me.user.displayName, ' - ')
    setName('rbStatus', me.user.statusDescription || me.user.status, '')
    const avatarUrl = me.user.userIcon || 'assets/vrchat.png'
    $('rbAvatar').src = safeImageUrl(avatarUrl)
    const sa = $('sidebarAvatar')
    if (sa) {
      sa.src = safeImageUrl(avatarUrl)
      sa.title = me.user.displayName || ''
      sa.style.display = ''
    }
  }
  if (all && all.ok) {
    // Trust the API's online/offline buckets (see getAllFriends) — not per-friend state.
    const friends = Array.isArray(all.friends) ? all.friends : []
    rbFriendsCache.online = Array.isArray(all.online) ? all.online : friends.filter(f => f.online)
    rbFriendsCache.offline = Array.isArray(all.offline) ? all.offline : friends.filter(f => !f.online)
    rbFriendsLoaded = true
    // Home usually renders before this API call finishes. Update its metric as
    // soon as the cache is populated, including a valid zero-friends result.
    renderHomeFriendsOnline()
  }
  if (fav.ok) { favFriendIds = new Set(fav.ids); favFriendGroups = fav.groups || {} }
  if (favoriteGroups.ok) favGroupNames = Object.fromEntries(favoriteGroups.groups.map(g => [g.name, g.displayName || g.name]))
  if (all && all.ok) renderRightbar()
  else $('rbFriends').textContent = (all && all.error) || tl('Could not load friends.')
}
$('rbSearch').addEventListener('input', debounce(renderRightbar, 150))
setInterval(loadRightbar, 120000)
$('rbFriends').addEventListener('click', e => {
  const toggle = e.target.closest('.rb-toggle')
  if (toggle) { const k = toggle.dataset.grp; rbCollapsed[k] = !rbCollapsed[k]; renderRightbar(); return }
  const row = e.target.closest('.rb-friend')
  if (row && row.dataset.id) openUserModal(row.dataset.id)
})
// Click your own profile header or sidebar avatar to open your full profile.
const rbProfileEl = document.querySelector('.rb-profile')
if (rbProfileEl) { rbProfileEl.style.cursor = 'pointer'; rbProfileEl.addEventListener('click', () => { if (myUserId) openUserModal(myUserId) }) }
const sidebarAvatarEl = $('sidebarAvatar')
if (sidebarAvatarEl) sidebarAvatarEl.addEventListener('click', () => { if (myUserId) openUserModal(myUserId) })

/* ---------------- user profile modal ---------------- */
function trustRank (tags) {
  tags = tags || []
  if (tags.includes('system_trust_veteran')) return { label: 'Trusted User', color: '#8b5cf6' }
  if (tags.includes('system_trust_trusted')) return { label: 'Known User', color: '#f59e0b' }
  if (tags.includes('system_trust_known')) return { label: 'User', color: '#22c55e' }
  if (tags.includes('system_trust_basic')) return { label: 'New User', color: '#3b82f6' }
  return { label: 'Visitor', color: '#9ca3af' }
}
function esc (s) { return escapeHtml(s) }
function imgAttr (url) { return esc(safeImageUrl(url)) }
// A colour from a server, for a style="" attribute: hex only, so it can't add other CSS.
function cssColor (value) { return /^#[0-9a-f]{3,8}$/i.test(String(value)) ? value : '#9ca3af' }
let umCurrentId = null
let umUser = null
let umLoadToken = 0
let umImageCleanup = null
function closeUserModal () {
  ++umLoadToken
  if (umImageCleanup) { umImageCleanup(); umImageCleanup = null }
  umCurrentId = null; umUser = null
  $('userModal').style.display = 'none'
}
$('userModalClose').addEventListener('click', closeUserModal)
$('userModal').addEventListener('click', e => { if (e.target === $('userModal')) closeUserModal() })
function umLocationLine (u) {
  if (u.location && u.location !== 'offline') return `📍 ${fmtLocation(u.location)}`
  return u.state === 'online' ? tl('🟢 Active on the website') : tl('⚫ Offline')
}
// Self-invite / copy-URL for a user's instance — only when it's a joinable
// (non-private) instance. Private instances just point to Request Invite.
function umJoinActions (u) {
  const i = parseLoc(u.location)
  if (!i.worldId) return ''
  if (i.private) return '<div class="muted" style="font-size:.74rem;margin-top:6px">🔒 In a private world - use Request Invite below.</div>'
  const url = `https://vrchat.com/home/launch?worldId=${i.worldId}&instanceId=${encodeURIComponent(i.instanceId)}`
  return `<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">
    <button class="btn ghost" id="umSelfInvite" data-loc="${esc(u.location)}" style="padding:4px 10px;font-size:.75rem">➡️ Invite me here</button>
    <button class="btn ghost" id="umCopyUrl" data-url="${esc(url)}" style="padding:4px 10px;font-size:.75rem">📋 Copy world URL</button>
  </div>`
}
async function openUserModal (id) {
  const token = ++umLoadToken
  if (umImageCleanup) { umImageCleanup(); umImageCleanup = null }
  umCurrentId = id; umUser = null
  $('userModal').style.display = 'flex'
  setText('umName', tl('Loading…'))
  setText('umStatusDesc', ''); $('umTags').innerHTML = ''; setText('umActionOut', '')
  $('umTabBody').innerHTML = '<div class="muted">Loading…</div>'
  $('umAvatar').onerror = null
  $('umAvatar').src = 'assets/logo.png'
  $('umBanner').style.backgroundImage = ''
  const r = await api.vrchatUser(id)
  if (token !== umLoadToken) return
  if (!r.ok) { setText('umName', tl('Error')); setText('umActionOut', r.error || tl('Could not load user')); $('umTabBody').innerHTML = ''; return }
  umUser = r.user
  const u = umUser
  $('umName').textContent = u.displayName || ' - '
  setText('umStatusDesc', u.statusDescription || u.status || '')
  umImageCleanup = loadProfileImages(u, {
    avatar: $('umAvatar'), banner: $('umBanner'), isCurrent: () => token === umLoadToken
  })
  const tr = trustRank(u.tags)
  const chips = [`<span class="tagchip" style="border-color:${tr.color};color:${tr.color}">${tr.label}</span>`]
  // KitsuNexus Community Rank, estimated from VRChat trust (shows Veteran/Legend
  // when earned). Only when the feature is enabled.
  if (ranksUi.enabled) {
    try {
      const cr = await api.ranksEstimate(u.tags, u.date_joined)
      const isOgShown = cr && (cr.key === 'veteran' || cr.key === 'legend')
      if (cr) { chips.push(`<span class="tagchip rank-pill${isOgShown ? ' rank-og' : ''}" title="Estimated from VRChat trust" style="border-color:${cssColor(cr.color)};color:${cssColor(cr.color)}">🏅 ${esc(cr.shortLabel)}</span>`); if (cr.vrcPlus) chips.push('<span class="tagchip" title="VRChat Plus supporter">✦ VRC+</span>') }
    } catch (_) {}
  }
  if (token !== umLoadToken) return
  if (u.last_platform) chips.push(`<span class="tagchip">${u.last_platform === 'standalonewindows' ? 'PC' : (u.last_platform === 'android' ? 'Quest' : esc(u.last_platform))}</span>`)
  if ((u.tags || []).includes('system_supporter')) chips.push('<span class="tagchip">VRC+</span>')
  if (u.ageVerified || (u.tags || []).includes('system_age_verified')) chips.push('<span class="tagchip">18+</span>')
  // Spoken languages, derived from the user's language_xxx tags → flag chips.
  const umLangs = (u.tags || []).filter(t => typeof t === 'string' && t.startsWith('language_')).map(t => t.slice(9))
  for (const c of umLangs) { const m = LANG_FLAG[c] || ['🌐', c.toUpperCase()]; chips.push(`<span class="tagchip" title="${esc(m[1])}">${m[0]} ${esc(m[1])}</span>`) }
  $('umTags').innerHTML = chips.join('')
  // KitsuNexus safety listing + Just B Club rank ("JBC VIP", "JBC Group Supporter", …) from
  // kitsunexus.nekosunevr.co.uk. Loaded after the rest so a slow server never holds the modal.
  api.safetyProfile(u.id, u.displayName).then(sp => {
    if (token !== umLoadToken || !sp) return
    if (sp.jbc && sp.jbc.rank) {
      const groups = (sp.jbc.groups || []).length ? ` · ${sp.jbc.groups.join(', ')}` : ''
      $('umTags').insertAdjacentHTML('beforeend', `<span class="tagchip jbc-tag" title="${esc('Just B Club ' + sp.jbc.rank + groups)}" style="border-color:#e8b923;color:#e8b923;font-weight:700">JBC ${esc(sp.jbc.rank)}</span>`)
    }
    if (sp.safety) {
      $('umTags').insertAdjacentHTML('afterbegin', `<span class="tagchip safety-tag" title="${esc('KitsuNexus safety list - ' + (sp.safety.reason || ''))}" style="border-color:#ff4d5e;color:#ff7a86;background:#ff4d5e22;font-weight:700">⚠ ${esc(sp.safety.label || 'Safety list')}</span>`)
    }
  }).catch(() => {})
  $('umAddFriend').textContent = u.isFriend ? tl('➖ Unfriend') : tl('➕ Add Friend')
  $('umAddFriend').classList.toggle('danger', !!u.isFriend)
  // On your OWN profile, hide friend/invite/boop actions (they don't apply to you).
  if (!myUserId) { try { const me = await api.vrchatStatus(); if (me && me.ok) myUserId = me.user.id } catch (_) {} }
  if (token !== umLoadToken) return
  const isMe = u.id === myUserId
  ;['umAddFriend', 'umFav', 'umLocalFav', 'umMoreBtn'].forEach(k => { $(k).style.display = isMe ? 'none' : '' })
  $('umMoreMenu').hidden = true
  _umBlocked = false; _umMuted = false
  setText('umBlock', tl('🚫 Block')); setText('umMute', tl('🔇 Mute'))
  if (!isMe) { refreshUmLocalFavBtn(); refreshUmFavBtn() }
  renderMTab('info')
}
async function renderMTab (tab) {
  // Only the profile modal's own tabs: Inventory ([data-inv]) and My Content ([data-ctab]) reuse the
  // .mtab style, and clearing their `active` class broke Inventory after any profile was opened.
  document.querySelectorAll('.mtab[data-mtab]').forEach(t => t.classList.toggle('active', t.dataset.mtab === tab))
  const body = $('umTabBody'); const u = umUser; if (!u) return
  if (tab === 'info') {
    const links = (u.bioLinks || []).filter(Boolean).map(l => { let h = l; try { h = new URL(l).hostname } catch (_) {} return `<a href="${esc(safeHttpUrl(l))}" target="_blank" class="btn ghost" style="padding:3px 10px;font-size:.74rem">🔗 ${esc(h)}</a>` }).join('')
    const badges = (u.badges || []).filter(b => b.badgeImageUrl).map(b => `<img class="badge-img" src="${imgAttr(b.badgeImageUrl)}" title="${esc(b.badgeName)}${b.badgeDescription ? ' - ' + esc(b.badgeDescription) : ''}" referrerpolicy="no-referrer" loading="lazy" decoding="async" />`).join('')
    const rows = [['Platform', u.last_platform === 'standalonewindows' ? 'PC' : (u.last_platform || ' - ')]]
    if (u.date_joined) rows.push(['Joined', u.date_joined])
    if (u.last_login) { try { rows.push(['Last login', clockSync.formatDate(new Date(u.last_login))]) } catch (_) {} }
    rows.push(['Age verified', u.ageVerified ? 'Yes' : 'No'])
    rows.push(['Avatar cloning', u.allowAvatarCopying ? 'On' : 'Off'])
    const trustLadder = (() => {
      const LEVELS = [
        { tag: null, label: 'Visitor', color: '#9ca3af' },
        { tag: 'system_trust_basic', label: 'New User', color: '#3b82f6' },
        { tag: 'system_trust_known', label: 'User', color: '#22c55e' },
        { tag: 'system_trust_trusted', label: 'Known User', color: '#f59e0b' },
        { tag: 'system_trust_veteran', label: 'Trusted User', color: '#8b5cf6' },
      ]
      const tags = u.tags || []; let cur = 0
      LEVELS.forEach((l, i) => { if (l.tag && tags.includes(l.tag)) cur = i })
      const steps = LEVELS.map((l, i) =>
        `<span style="padding:3px 9px;border-radius:20px;font-size:.72rem;font-weight:${i===cur?700:400};border:1.5px solid ${i===cur?l.color:'var(--border)'};color:${i===cur?l.color:'var(--muted)'};background:${i===cur?l.color+'22':'transparent'}">${i===cur?'●':'○'} ${l.label}</span>`
      ).join('<span class="muted" style="font-size:.7rem">›</span>')
      return `<div class="um-sec">Trust Level</div><div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin-bottom:8px">${steps}</div>`
    })()
    const noteBlock = (u.id !== myUserId)
      ? `<div class="um-sec">Your note</div><textarea id="umNote" rows="2" placeholder="Private note about this user">${esc(u.note || '')}</textarea><div class="row" style="margin-top:6px"><button class="btn ghost" id="umNoteSave" style="padding:4px 10px;font-size:.75rem">Save note</button><span class="muted" id="umNoteOut" style="font-size:.74rem"></span></div>`
      : ''
    // Previous display names, reconstructed from the local name-change history.
    const pastBlock = await pastNamesBlock(u.displayName)
    const seenBlock = (u.id !== myUserId) ? await lastSeenBlock(u) : ''
    body.innerHTML =
      `<div class="rb-card">${umLocationLine(u)}${umJoinActions(u)}</div>` +
      (u.bio ? `<div class="um-bio">${esc(u.bio)}</div>` : '') +
      (links ? `<div class="row" style="flex-wrap:wrap;gap:8px">${links}</div>` : '') +
      (badges ? `<div class="um-sec">Badges</div><div class="badge-grid">${badges}</div>` : '') +
      pastBlock +
      seenBlock +
      trustLadder +
      `<div class="um-sec">Info</div><div class="um-info">${rows.map(r => `<div><span>${esc(r[0])}</span><b>${esc(r[1])}</b></div>`).join('')}</div>` +
      (u.id !== myUserId && (u.bio || (u.bioLinks || []).length || u.pronouns) ? '<div class="row" style="margin-top:8px"><button class="btn ghost" id="umToDraft" style="padding:4px 10px;font-size:.75rem">Copy bio &amp; links into my profile editor</button></div>' : '') +
      noteBlock
    if ($('umToDraft')) $('umToDraft').addEventListener('click', () => copyProfileToDraft(u))
    resolveWorldNames(body) // fill in the world name for a joinable instance
    const ns = $('umNoteSave')
    if (ns) ns.addEventListener('click', async () => { setText('umNoteOut', tl('Saving…')); const r = await api.vrchatSetNote(u.id, $('umNote').value); setText('umNoteOut', r.ok ? '✅ Saved' : tl('Error: ') + (r.error || 'failed')) })
    const si = $('umSelfInvite')
    if (si) si.addEventListener('click', async () => { setText('umActionOut', tl('Inviting…')); const r = await api.vrchatInviteSelf(si.dataset.loc); setText('umActionOut', r && r.ok ? tl('✅ Invited yourself - accept it in VRChat') : tl('Error: ') + ((r && r.error) || 'failed')) })
    const cu = $('umCopyUrl')
    if (cu) cu.addEventListener('click', async () => { await api.clipboardWrite(cu.dataset.url); cu.textContent = tl('Copied ✓'); setTimeout(() => { cu.textContent = tl('📋 Copy world URL') }, 1500) })
    // Time-together / last-seen from local History (matched by display name).
    if (u.id !== myUserId) {
      api.historyList({ limit: 3000 }).then(rows => {
        const meets = (rows || []).filter(h => h.type === 'join' && h.name === u.displayName)
        if (meets.length && $('umTabBody')) {
          const last = clockSync.format(new Date(meets[0].ts), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
          const note = document.createElement('div'); note.className = 'muted'; note.style.cssText = 'font-size:.78rem;margin-top:6px'
          note.textContent = tl('🐾 Seen together {n}× · last {date}', { n: meets.length, date: last })
          $('umTabBody').appendChild(note)
        }
      })
    }
  } else if (tab === 'groups') {
    body.innerHTML = '<div class="muted">Loading groups…</div>'
    const r = await api.vrchatUserGroups(u.id)
    if (!r.ok) { body.innerHTML = `<div class="muted">${esc(r.error)}</div>`; return }
    if (!r.groups.length) { body.innerHTML = '<div class="muted">No groups.</div>'; return }
    const own = r.groups.filter(g => g.ownerId === u.id)
    const mem = r.groups.filter(g => g.ownerId !== u.id)
    let html = ''
    if (own.length) html += `<div class="mgroup">Own Groups - ${own.length}</div><div class="card-grid">${own.map(groupCard).join('')}</div>`
    if (mem.length) html += `<div class="mgroup">Groups - ${mem.length}</div><div class="card-grid">${mem.map(groupCard).join('')}</div>`
    body.innerHTML = html
  } else if (tab === 'content') {
    body.innerHTML = '<div class="muted">Loading worlds…</div>'
    const r = await api.vrchatUserWorlds(u.id)
    body.innerHTML = !r.ok ? `<div class="muted">${esc(r.error)}</div>` : (r.worlds.length ? `<div class="card-grid">${r.worlds.map(w => `<div class="mini-card"><img src="${imgAttr(w.image || 'assets/logo.png')}" referrerpolicy="no-referrer" loading="lazy" decoding="async" /><div style="min-width:0"><div class="nm">${esc(w.name)}</div><div class="muted" style="font-size:.72rem">👤 ${Number(w.visits) || 0} · ⭐ ${Number(w.favorites) || 0}</div></div></div>`).join('')}</div>` : '<div class="muted">No public worlds.</div>')
  } else if (tab === 'mutuals') {
    body.innerHTML = '<div class="modal-tabs" style="padding:0 0 10px"><button class="mtab active" data-msub="friends">Friends</button><button class="mtab" data-msub="groups">Groups</button></div><div id="umMutBody"></div>'
    body.querySelectorAll('[data-msub]').forEach(b => b.addEventListener('click', () => { body.querySelectorAll('[data-msub]').forEach(x => x.classList.toggle('active', x === b)); renderMutSub(b.dataset.msub) }))
    renderMutSub('friends')
  } else if (tab === 'favs') {
    if (umUser.id !== myUserId) { body.innerHTML = '<div class="muted">No public favorite worlds. (A user’s favorites are only visible if they’ve made them public.)</div>'; return }
    body.innerHTML = '<div class="muted">Loading favorites…</div>'
    const r = await api.vrchatFavWorlds()
    if (!r.ok) { body.innerHTML = `<div class="muted">${esc(r.error)}</div>`; return }
    if (!r.worlds.length) { body.innerHTML = '<div class="muted">No favorite worlds.</div>'; return }
    _pageState.favtab = 0
    renderPaged(body, r.worlds, 24, worldCard, 'favtab', 'card-grid')
  }
}
function worldCard (w) {
  return `<div class="mini-card" data-kind="world" data-id="${esc(w.id)}" style="cursor:pointer"><img src="${imgAttr(w.image || 'assets/logo.png')}" referrerpolicy="no-referrer" loading="lazy" decoding="async" /><div style="min-width:0"><div class="nm">${esc(w.name)}</div><div class="muted" style="font-size:.72rem">👤 ${Number(w.visits || w.occupants) || 0} · ⭐ ${Number(w.favorites) || 0}</div></div></div>`
}
function groupCard (g) {
  return `<div class="mini-card" data-kind="group" data-id="${esc(g.id)}" style="cursor:pointer"><img src="${imgAttr(g.icon || 'assets/logo.png')}" referrerpolicy="no-referrer" loading="lazy" decoding="async" /><div style="min-width:0"><div class="nm">${esc(g.name)}</div><div class="muted" style="font-size:.72rem">${g.members ? esc(g.members) + ' members' : (g.shortCode ? '@' + esc(g.shortCode) : '')}</div></div></div>`
}
// Any clickable world/group/avatar mini-card opens its detail modal.
document.addEventListener('click', e => {
  if (e.target.closest('button') || e.target.closest('a')) return // let buttons/links act
  const c = e.target.closest('.mini-card[data-id]')
  if (!c) return
  if (c.dataset.kind === 'world') openWorldModal(c.dataset.id)
  else if (c.dataset.kind === 'group') openGroupModal(c.dataset.id)
  else if (c.dataset.kind === 'avatar') openAvatarModal(c.dataset.id)
})
// The detail window's "Share in chat" button (modules/chat).
function addChatShare (card) {
  const b = document.createElement('button')
  b.className = 'btn ghost'; b.textContent = tl('💬 Share in chat')
  b.addEventListener('click', () => window.shareInChat(card))
  $('dmActions').append(b)
}
async function openAvatarModal (id) {
  $('detailModal').style.display = 'flex'
  setText('dmName', tl('Loading…')); setText('dmSub', ''); $('dmActions').innerHTML = ''; $('dmBody').innerHTML = ''
  const r = await api.vrchatAvatar(id)
  if (!r.ok) { setText('dmName', tl('Error')); $('dmBody').innerHTML = `<div class="muted">${esc(r.error)}</div>`; return }
  const a = r.avatar
  $('dmName').textContent = a.name || ' - '; setText('dmSub', tl('Avatar by ') + (a.author || '?'))
  $('dmImage').src = safeImageUrl(a.image); $('dmBanner').style.backgroundImage = safeHttpUrl(a.image) ? `url(${JSON.stringify(safeHttpUrl(a.image))})` : ''
  $('dmActions').innerHTML = `<button class="btn" id="avWear">Wear</button><button class="btn ghost" id="avFav">⭐ Favorite</button><button class="btn ghost" id="dmLocalFav">☆ Local Favorite</button>`
  $('avWear').addEventListener('click', async () => { setText('avWear', '…'); const w = await api.vrchatSelectAvatar(a.id); $('avWear').textContent = w.ok ? '✓ Worn' : '✗ ' + (w.error || '') })
  $('avFav').addEventListener('click', async () => { const f = await api.vrchatAddFav('avatar', a.id); setText('dmSub', f.ok ? tl('⭐ Favorited') : tl('Error: ') + (f.error || '')) })
  bindDmLocalFav('avatar', a.id, a.name, a.image || '')
  addChatShare({ type: 'avatar', id: a.id, name: a.name })
  $('dmBody').innerHTML = (a.description ? `<div class="um-bio">${esc(a.description)}</div>` : '') + dmInfo([
    ['Platforms', (a.platforms || []).map(p => p === 'standalonewindows' ? 'PC' : p === 'android' ? 'Quest' : p).join(', ') || ' - '],
    ['Performance', (a.performance || []).join(', ') || ' - '],
    ['Status', a.releaseStatus || ''], ['Updated', a.updated ? clockSync.formatDate(new Date(a.updated)) : '']
  ])
}
async function renderMutSub (sub) {
  const el = $('umMutBody'); if (!el || !umUser) return
  el.innerHTML = '<div class="muted">Loading…</div>'
  if (sub === 'friends') {
    const r = await api.vrchatMutuals(umUser.id)
    if (r.off) { el.innerHTML = '<div class="muted">This user has Shared Connections turned off.</div>'; return }
    if (!r.ok) { el.innerHTML = `<div class="muted">${esc(r.error)}</div>`; return }
    if (!r.friends.length) { el.innerHTML = '<div class="muted">No mutual friends.</div>'; return }
    _pageState.mutf = 0
    renderPaged(el, r.friends, 40, f => `<div class="rb-friend" data-id="${esc(f.id)}" style="cursor:pointer"><img class="ava" src="${imgAttr(f.image || 'assets/logo.png')}" referrerpolicy="no-referrer" loading="lazy" decoding="async" /><div class="meta grow"><div class="nm">${esc(f.displayName)}</div></div></div>`, 'mutf', '', c => c.querySelectorAll('.rb-friend').forEach(row => { row.onclick = () => openUserModal(row.dataset.id) }))
  } else {
    const [tg, mg] = await Promise.all([api.vrchatUserGroups(umUser.id), api.vrchatGroups()])
    if (!tg.ok) { el.innerHTML = `<div class="muted">${esc(tg.error)}</div>`; return }
    const mine = new Set((mg.ok ? mg.groups : []).map(g => g.id))
    const shared = tg.groups.filter(g => mine.has(g.id))
    if (!shared.length) { el.innerHTML = '<div class="muted">No mutual groups.</div>'; return }
    _pageState.mutg = 0
    renderPaged(el, shared, 24, groupCard, 'mutg', 'card-grid')
  }
}
document.querySelectorAll('.mtab[data-mtab]').forEach(t => t.addEventListener('click', () => renderMTab(t.dataset.mtab)))
// "⋯" overflow menu on the profile modal — tidy VRCX-style dropdown instead of a long button row.
$('umMoreBtn').addEventListener('click', e => { e.stopPropagation(); $('umMoreMenu').hidden = !$('umMoreMenu').hidden })
$('umMoreMenu').addEventListener('click', e => { if (e.target.closest('button')) $('umMoreMenu').hidden = true })
document.addEventListener('click', e => { if (!$('umMoreMenu').hidden && !e.target.closest('.um-more-wrap')) $('umMoreMenu').hidden = true })
$('umAddFriend').addEventListener('click', async () => {
  if (!umCurrentId || !umUser) return
  const isFriend = umUser.isFriend
  setText('umActionOut', isFriend ? tl('Removing friend…') : tl('Sending friend request…'))
  const r = isFriend ? await api.vrchatUnfriend(umCurrentId) : await api.vrchatFriendRequest(umCurrentId)
  if (r.ok && isFriend) { umUser.isFriend = false; setText('umAddFriend', tl('➕ Add Friend')); $('umAddFriend').classList.remove('danger') }
  setText('umActionOut', r.ok ? (isFriend ? tl('✅ Unfriended') : tl('✅ Friend request sent')) : tl('Error: ') + (r.error || 'failed'))
})
$('umInvite').addEventListener('click', async () => {
  if (!umCurrentId) return
  const myLoc = window.__myLocation || ''
  if (!myLoc) { setText('umActionOut', tl('You must be in a VRChat world to invite someone to your instance.')); return }
  setText('umActionOut', tl('Inviting…'))
  const r = await api.vrchatInvite(umCurrentId, myLoc)
  setText('umActionOut', r.ok ? tl('✅ Invite sent') : tl('Error: ') + (r.error || 'failed'))
})
$('umRequestInvite').addEventListener('click', async () => {
  if (!umCurrentId) return
  setText('umActionOut', tl('Requesting invite…'))
  const r = await api.vrchatRequestInvite(umCurrentId)
  setText('umActionOut', r.ok ? tl('✅ Invite requested') : tl('Error: ') + (r.error || 'failed'))
})
$('umBoop').addEventListener('click', async () => {
  if (!umCurrentId) return
  setText('umActionOut', 'Booping…')
  const r = await api.vrchatBoop(umCurrentId)
  setText('umActionOut', r.ok ? '👉 Booped!' : tl('Error: ') + (r.error || 'failed'))
})
async function refreshUmFavBtn () {
  if (!umCurrentId) return
  const r = await api.vrchatFavFriendIds()
  const fav = r.ok && r.ids.includes(umCurrentId)
  $('umFav').classList.toggle('active', !!fav)
  $('umFav').title = fav ? tl('Official VRChat Favorite (click to remove)') : tl('Official VRChat Favorite')
}
$('umFav').addEventListener('click', async () => {
  if (!umCurrentId) return
  const already = $('umFav').classList.contains('active')
  setText('umActionOut', already ? tl('Removing favorite…') : tl('Favoriting…'))
  const r = already ? await api.vrchatRemoveFav(umCurrentId) : await api.vrchatAddFav('friend', umCurrentId)
  setText('umActionOut', r.ok ? (already ? tl('☆ Removed from favorites') : tl('⭐ Added to favorites')) : tl('Error: ') + (r.error || 'failed'))
  if (r.ok) refreshUmFavBtn()
})
async function refreshUmLocalFavBtn () {
  if (!umCurrentId) return
  const r = await api.localFavIsFavorited('friend', umCurrentId)
  $('umLocalFav').textContent = r ? '★' : '☆'
  $('umLocalFav').classList.toggle('active', !!r)
}
$('umLocalFav').addEventListener('click', async () => {
  if (!umCurrentId || !umUser) return
  const already = await api.localFavIsFavorited('friend', umCurrentId)
  if (already) {
    const list = await api.localFavList({ type: 'friend' })
    const row = (list || []).find(f => f.vrchat_id === umCurrentId)
    if (row && await confirmDialog(tl('Remove "{name}" from Local Favorites?', { name: umUser.displayName || tl('this person') }))) {
      await api.localFavRemove(row.id)
      setText('umActionOut', tl('☆ Removed from Local Favorites'))
    }
  } else {
    const note = await promptDialog(tl('Note for "{name}" (optional)', { name: umUser.displayName || tl('this person') }), '')
    if (note === null) return
    await api.localFavAdd({ type: 'friend', vrchatId: umCurrentId, displayName: umUser.displayName || '', imageUrl: avatarUrls(umUser)[0] || '', note })
    setText('umActionOut', tl('★ Added to Local Favorites'))
  }
  refreshUmLocalFavBtn()
})
let _umBlocked = false; let _umMuted = false
$('umBlock').addEventListener('click', async () => {
  if (!umCurrentId) return
  setText('umActionOut', _umBlocked ? tl('Unblocking…') : tl('Blocking…'))
  const r = _umBlocked ? await api.vrchatUnmoderate(umCurrentId, 'block') : await api.vrchatModerate(umCurrentId, 'block')
  if (r.ok) { _umBlocked = !_umBlocked; $('umBlock').textContent = _umBlocked ? tl('✅ Unblock') : tl('🚫 Block') }
  setText('umActionOut', r.ok ? (_umBlocked ? tl('🚫 Blocked') : tl('Unblocked')) : tl('Error: ') + (r.error || 'failed'))
})
$('umMute').addEventListener('click', async () => {
  if (!umCurrentId) return
  setText('umActionOut', _umMuted ? tl('Unmuting…') : tl('Muting…'))
  const r = _umMuted ? await api.vrchatUnmoderate(umCurrentId, 'mute') : await api.vrchatModerate(umCurrentId, 'mute')
  if (r.ok) { _umMuted = !_umMuted; $('umMute').textContent = _umMuted ? tl('🔊 Unmute') : tl('🔇 Mute') }
  setText('umActionOut', r.ok ? (_umMuted ? tl('🔇 Muted') : tl('Unmuted')) : tl('Error: ') + (r.error || 'failed'))
})

/* ---------------- shared: confirm + friend picker ---------------- */
let _confirmResolve = null
function confirmDialog (text) {
  $('confirmText').textContent = text || tl('Are you sure?')
  $('confirmModal').style.display = 'flex'
  return new Promise(res => { _confirmResolve = res })
}
function _confirmEnd (v) { $('confirmModal').style.display = 'none'; if (_confirmResolve) _confirmResolve(v); _confirmResolve = null }
$('confirmYes').addEventListener('click', () => _confirmEnd(true))
$('confirmNo').addEventListener('click', () => _confirmEnd(false))
$('confirmModal').addEventListener('click', e => { if (e.target === $('confirmModal')) _confirmEnd(false) })

// Electron has no window.prompt — use a modal. Returns the string, or null if cancelled.
let _promptResolve = null
function promptDialog (text, defaultValue = '') {
  $('promptText').textContent = text || tl('Enter a value')
  $('promptInput').value = defaultValue
  $('promptModal').style.display = 'flex'
  setTimeout(() => { $('promptInput').focus(); $('promptInput').select() }, 30)
  return new Promise(res => { _promptResolve = res })
}
function _promptEnd (v) { $('promptModal').style.display = 'none'; if (_promptResolve) _promptResolve(v); _promptResolve = null }
$('promptOk').addEventListener('click', () => _promptEnd($('promptInput').value))
$('promptCancel').addEventListener('click', () => _promptEnd(null))
$('promptModal').addEventListener('click', e => { if (e.target === $('promptModal')) _promptEnd(null) })
$('promptInput').addEventListener('keydown', e => { if (e.key === 'Enter') _promptEnd($('promptInput').value); if (e.key === 'Escape') _promptEnd(null) })

/* ---------------- update available ---------------- */
// Minimal Markdown -> HTML for release notes (headings, bold, code, lists, links).
function mdToHtml (md) { return releaseNotesHtml(md) }
let _updateInfo = null
function showUpdate (info) {
  _updateInfo = info
  if (!$('updateModal')) return
  setText('updateText', tl('You\'re on v{a}. Version v{b} is available on GitHub.', { a: info.current, b: info.latest }))
  if ($('updateNotes')) {
    if (info.notes) { $('updateNotes').innerHTML = mdToHtml(info.notes); $('updateNotes').style.display = 'block' } else { $('updateNotes').style.display = 'none' }
  }
  $('updateModal').style.display = 'flex'
}
if ($('updateInstall')) $('updateInstall').addEventListener('click', async () => {
  if (!_updateInfo) return
  // No update asset was published for this platform on this release - fall
  // back to the manual open-in-browser behavior rather than failing outright.
  if (!_updateInfo.updateAssetUrl) {
    api.openExternal(_updateInfo.installerUrl || _updateInfo.url)
    $('updateModal').style.display = 'none'
    return
  }
  const btn = $('updateInstall')
  const laterBtn = $('updateLater')
  btn.disabled = true
  if (laterBtn) laterBtn.disabled = true
  if ($('updateProgressWrap')) $('updateProgressWrap').style.display = 'block'
  setText('updateProgressText', tl('Opening the updater - KitsuNexus will close, and a separate updater window will show download and install progress…'))
  try {
    // The standalone updater window takes it from here (download progress,
    // installing, relaunching) - this app quits itself right after this
    // call succeeds.
    await api.updateStart({ url: _updateInfo.updateAssetUrl, name: _updateInfo.updateAssetName, version: _updateInfo.latest })
  } catch (err) {
    setText('updateProgressText', tl('Update failed: {error}', { error: err.message }))
    btn.disabled = false
    if (laterBtn) laterBtn.disabled = false
  }
})
// "Remind me later" — just dismiss; it'll check again next launch.
if ($('updateLater')) $('updateLater').addEventListener('click', () => { if ($('updateModal')) $('updateModal').style.display = 'none' })
if ($('updateModal')) $('updateModal').addEventListener('click', e => { if (e.target === $('updateModal') && !$('updateInstall').disabled) $('updateModal').style.display = 'none' })
api.on('update:available', info => { if (info && info.available) showUpdate(info) })

/* ---------------- About page ---------------- */
// Open any element with data-ext="https://…" in the external browser.
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ext]'); if (!b) return
  e.preventDefault(); api.openExternal(b.dataset.ext)
})
let _aboutLoaded = false
async function loadAbout () {
  try { const v = await api.appVersion(); setText('aboutVersion', tl('version {n}', { n: v })) } catch (_) {}
  if (_aboutLoaded) return
  _aboutLoaded = true
  // Contributors (auto-detected from GitHub)
  try {
    const r = await api.appContributors()
    const el = $('aboutContributors'); if (el) {
      if (r && r.ok && r.contributors.length) {
        el.innerHTML = r.contributors.map(c => {
          const tip = c.commits > 0 ? `${c.commits} commits` : 'Collaborator'
          return `<a href="#" data-ext="${esc(safeHttpUrl(c.url))}" title="${esc(tip)}" style="display:inline-flex;align-items:center;gap:6px;margin:3px 8px 3px 0;text-decoration:none;color:var(--text)">` +
            `<img src="${imgAttr(c.avatar)}" referrerpolicy="no-referrer" style="width:22px;height:22px;border-radius:50%" data-fallback="remove"/> ${esc(c.login)}</a>`
        }).join('')
      } else el.textContent = tl('Could not load contributors.')
    }
  } catch (_) { if ($('aboutContributors')) setText('aboutContributors', tl('Could not load contributors.')) }

  // Named collaborations: commit co-author trailers + @author markers in the source.
  api.appCollaborations().then(r => {
    const el = $('aboutCollabs'); if (!el || !r || !r.ok) return
    const person = p => p.login
      ? `<a href="#" data-ext="${esc(safeHttpUrl('https://github.com/' + p.login))}" style="color:var(--text)">${esc(p.name)}</a>`
      : esc(p.name)
    const parts = []
    if (r.coAuthors.length) parts.push(`Co-authored commits with: ${r.coAuthors.map(p => `${person(p)} <span class="muted">(${esc(p.commits)})</span>`).join(', ')}`)
    if (r.authors.length) parts.push(`Credited in the code: ${r.authors.map(a => `${esc(a.name)} <span class="muted">(${a.files} file${a.files === 1 ? '' : 's'})</span>`).join(', ')}`)
    el.innerHTML = parts.join('<br>')
  }).catch(() => {})

  // Supporters (Patreon/Ko-fi, via linked Discord accounts on the linkup site)
  try {
    const r = await api.appSupporters()
    const el = $('aboutSupporters'); if (el) {
      const PLATFORM_LINK = { patreon: 'https://www.patreon.com/c/nekosunevr', kofi: 'https://ko-fi.com/nekosunevr' }
      const PLATFORM_LABEL = { patreon: 'Patreon supporter', kofi: 'Ko-fi supporter' }
      if (r && r.ok && r.supporters.length) {
        el.innerHTML = r.supporters.map(s => {
          const link = PLATFORM_LINK[s.platform] || 'https://linkup.nekosunevr.co.uk/'
          const tip = `${s.username || 'Anonymous'} · ${PLATFORM_LABEL[s.platform] || s.platform}`
          const avatar = s.avatarUrl || 'https://cdn.discordapp.com/embed/avatars/0.png'
          return `<a href="#" data-ext="${link}" title="${esc(tip)}" style="display:inline-flex;align-items:center;gap:6px;text-decoration:none;color:var(--text)">` +
            `<img src="${imgAttr(avatar)}" referrerpolicy="no-referrer" style="width:28px;height:28px;border-radius:50%" data-fallback="https://cdn.discordapp.com/embed/avatars/0.png"/></a>`
        }).join('')
      } else if (r && !r.ok) {
        el.innerHTML = ''
        console.warn('appSupporters failed:', r.error)
        setText('aboutSupporters', tl('Could not load supporters (offline?).'))
      } else {
        el.innerHTML = ''
        setText('aboutSupporters', tl('No supporters linked yet - be the first!'))
      }
    }
  } catch (_) { if ($('aboutSupporters')) setText('aboutSupporters', tl('Could not load supporters.')) }
}
// Update channel: stable (full releases) or nightly (pre-releases too). Both channels' newest
// versions are shown, detected from the GitHub release list.
async function checkForUpdatesNow () {
  const el = $('aboutUpdate'); if (el) el.textContent = tl('Checking…')
  const r = await api.updateCheck({ includeChannels: true })
  const ch = r && r.channels
  if (ch && $('aboutChannels')) {
    setText('aboutChannels', [
      `Stable: ${ch.stable ? 'v' + ch.stable : 'none yet'}`,
      `Nightly: ${ch.nightly ? 'v' + ch.nightly : 'no pre-release yet'}`,
      `You have: v${r.current}${r.currentIsNightly ? ' (nightly)' : ''}`
    ].join('  ·  '))
  }
  if (!r || !r.ok) { if (el) el.textContent = r && r.error ? tl('Could not check: {error}.', { error: r.error }) : tl('Could not check (offline?).'); return }
  if (r.available) { if (el) el.textContent = tl('🎉 v{n} is available!', { n: r.latest + (r.latestIsNightly ? ' (nightly)' : '') }); showUpdate(r); return }
  if (el) {
    el.textContent = r.channel === 'stable' && r.currentIsNightly
      ? `✓ You're on a nightly build (v${r.current}), newer than the latest stable. You'll get the next stable release when it's newer.`
      : `✓ You're up to date (v${r.current}).`
  }
}
if ($('aboutCheckUpdate')) $('aboutCheckUpdate').addEventListener('click', checkForUpdatesNow)
if ($('aboutUpdateChannel')) {
  api.getSetting('updateChannel', 'stable').then(v => { $('aboutUpdateChannel').value = v === 'nightly' ? 'nightly' : 'stable' })
  $('aboutUpdateChannel').addEventListener('change', async () => {
    await api.saveSetting('updateChannel', $('aboutUpdateChannel').value)
    checkForUpdatesNow()
  })
}
const aboutBtn = document.querySelector('[data-tab="about"]')
if (aboutBtn) aboutBtn.addEventListener('click', loadAbout)

let _pickerResolve = null
let _pickerSel = new Set()
async function pickFriends (title) {
  $('pickerTitle').textContent = title || tl('Invite friends')
  $('pickerModal').style.display = 'flex'; _pickerSel = new Set(); $('pickerSearch').value = ''
  setText('pickerList', tl('Loading…'))
  const r = await api.vrchatFriends(false)
  const friends = r.ok ? r.friends.slice().sort((a, b) => String(a.displayName).localeCompare(String(b.displayName))) : []
  const render = () => {
    const q = $('pickerSearch').value.toLowerCase()
    $('pickerList').innerHTML = friends.filter(f => !q || String(f.displayName).toLowerCase().includes(q)).map(f => `<label class="rb-friend" style="cursor:pointer"><input type="checkbox" class="pk" data-id="${esc(f.id)}" ${_pickerSel.has(f.id) ? 'checked' : ''} style="width:auto" /> <span class="nm">${esc(f.displayName)}</span></label>`).join('') || '<div class="muted">No online friends.</div>'
    $('pickerList').querySelectorAll('.pk').forEach(c => c.addEventListener('change', () => { c.checked ? _pickerSel.add(c.dataset.id) : _pickerSel.delete(c.dataset.id) }))
  }
  render(); $('pickerSearch').oninput = render
  return new Promise(res => { _pickerResolve = res })
}
function _pickerEnd (arr) { $('pickerModal').style.display = 'none'; if (_pickerResolve) _pickerResolve(arr); _pickerResolve = null }
$('pickerConfirm').addEventListener('click', () => _pickerEnd(Array.from(_pickerSel)))
$('pickerCancel').addEventListener('click', () => _pickerEnd([]))
$('pickerClose').addEventListener('click', () => _pickerEnd([]))
$('pickerModal').addEventListener('click', e => { if (e.target === $('pickerModal')) _pickerEnd([]) })

/* ---------------- profile editor (own) ---------------- */
let _bioLoaded = false // true once the bio has been fetched from VRChat
let _profileEditorId = ''
let _profileEditorLoad = 0
function renderOwnProfileImages (user) {
  $('peIconPreview').src = safeHttpUrl(user.iconUrl || user.userIcon) || 'assets/logo.png'
  $('peBannerPreview').src = safeHttpUrl(user.bannerUrl || user.bannerCustomUrl || user.profilePicOverride || user.currentAvatarImageUrl) || 'assets/logo.png'
}
async function loadProfileEditor () {
  const load = ++_profileEditorLoad
  _bioLoaded = false; _profileEditorId = ''
  const me = await api.vrchatOwnProfile().catch(error => ({ ok: false, error: error.message }))
  if (load !== _profileEditorLoad) return
  if (!me.ok) { setText('peOut', me.error || tl('Log in on the VRChat tab.')); return }
  _profileEditorId = me.user.id
  $('peStatus').value = me.user.status || 'active'
  $('peStatusDesc').value = me.user.statusDescription || ''
  if (me.user.bio != null) { $('peBio').value = me.user.bio; _bioLoaded = true }
  if (me.user.pronouns != null) $('pePronouns').value = me.user.pronouns
  $('peBioLinks').value = (me.user.bioLinks || []).join('\n')
  renderOwnProfileImages(me.user)
  setText('peOut', '')
}
$('peLoad').addEventListener('click', loadProfileEditor)
// Fills the editor only. Nothing reaches VRChat until you press its save button.
async function copyProfileToDraft (u) {
  if (!await confirmDialog(tl('Put the bio, links and pronouns of {name} into your profile editor? Nothing is sent to VRChat until you save there.', { name: u.displayName }))) return
  if (!_bioLoaded) await loadProfileEditor()
  if (!_bioLoaded) { setText('umActionOut', tl('Log in on the VRChat tab first.')); return }
  $('peBio').value = u.bio || ''
  $('peBioLinks').value = (u.bioLinks || []).filter(Boolean).slice(0, 3).join('\n')
  $('pePronouns').value = u.pronouns || ''
  setText('peOut', tl('Draft copied from {name}. Check it, then save - or Load to get yours back.', { name: u.displayName }))
  setText('umActionOut', tl('✅ Copied into your profile editor (not saved yet)'))
}
$('peSave').addEventListener('click', async () => {
  // Never send bio unless it was loaded first — sending an empty string wipes the bio.
  if (!_bioLoaded) {
    setText('peOut', tl('Please click "Load" first so your bio is fetched before saving.'))
    return
  }
  setText('peOut', tl('Saving…'))
  const bioLinks = $('peBioLinks').value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 3)
  const r = await api.vrchatUpdateProfile({ expectedUserId: _profileEditorId, status: $('peStatus').value, statusDescription: $('peStatusDesc').value, bio: $('peBio').value, pronouns: $('pePronouns').value, bioLinks })
  setText('peOut', r.ok ? tl('✅ Profile updated') : tl('Error: ') + (r.error || 'failed'))
})

/* ---------------- Managed image uploads (preview before applying) ---------------- */
let managedImagePreview = null
let managedImageBusy = false
async function closeManagedImagePreview () {
  if (managedImageBusy) return
  const old = managedImagePreview; managedImagePreview = null
  $('imageUploadModal').style.display = 'none'
  $('imageUploadPreview').removeAttribute('src')
  if (old) await api.vrchatImageDiscard(old.token)
}
async function chooseManagedImage (target, button, output) {
  if (managedImageBusy) return
  button.disabled = true
  try {
    await closeManagedImagePreview()
    setText(output, tl('Choose an image to preview…'))
    const result = await api.vrchatImageChoose(target)
    if (!result.ok) { setText(output, result.canceled ? '' : result.error || tl('Could not prepare image.')); return }
    managedImagePreview = { ...result, output }
    const label = { icon: 'Profile picture', banner: 'Profile banner', avatar: 'Avatar thumbnail', world: 'World thumbnail' }[result.kind]
    setText('imageUploadTitle', `Preview ${label.toLowerCase()}`)
    setText('imageUploadTarget', `${label} for ${result.name}`)
    $('imageUploadPreview').src = result.preview
    setText('imageUploadInfo', `${result.width} × ${result.height} PNG · ${Math.ceil(result.bytes / 1024)} KB · Centred crop`)
    setText('imageUploadOut', tl('Upload & apply saves this image to your VRChat account.'))
    setText('imageUploadApply', tl('Upload & apply'))
    $('imageUploadModal').style.display = 'flex'
    $('imageUploadApply').focus()
    setText(output, '')
  } catch (error) { setText(output, error.message) }
  finally { button.disabled = false }
}
$('peIconChoose').addEventListener('click', () => chooseManagedImage({ kind: 'icon' }, $('peIconChoose'), 'peImageOut'))
$('peBannerChoose').addEventListener('click', () => chooseManagedImage({ kind: 'banner' }, $('peBannerChoose'), 'peImageOut'))
$('peIconPreview').addEventListener('error', () => { if (!$('peIconPreview').src.endsWith('/assets/logo.png')) $('peIconPreview').src = 'assets/logo.png' })
$('peBannerPreview').addEventListener('error', () => { if (!$('peBannerPreview').src.endsWith('/assets/logo.png')) $('peBannerPreview').src = 'assets/logo.png' })
$('imageUploadCancel').addEventListener('click', closeManagedImagePreview)
$('imageUploadModal').addEventListener('click', event => { if (event.target === $('imageUploadModal')) closeManagedImagePreview() })
document.addEventListener('keydown', event => { if (event.key === 'Escape' && managedImagePreview) closeManagedImagePreview() })
$('imageUploadApply').addEventListener('click', async () => {
  if (!managedImagePreview || managedImageBusy) return
  const preview = managedImagePreview
  managedImageBusy = true
  $('imageUploadApply').disabled = $('imageUploadCancel').disabled = true
  setText('imageUploadOut', tl('Uploading and applying image…'))
  try {
    const result = await api.vrchatImageApply(preview.token)
    if (!result.ok) { setText('imageUploadOut', result.error || tl('Upload failed.')); setText('imageUploadApply', tl('Retry')); return }
    managedImageBusy = false
    await closeManagedImagePreview()
    setText(preview.output, tl('Image updated.'))
    if (['icon', 'banner'].includes(preview.kind)) {
      const me = await api.vrchatOwnProfile()
      if (me.ok) renderOwnProfileImages(me.user)
    } else {
      const kind = preview.kind === 'avatar' ? 'avatars' : 'worlds'
      if (document.querySelector('[data-ctab].active')?.dataset.ctab === kind) await loadMyContent(kind)
    }
  } catch (error) { setText('imageUploadOut', error.message) }
  finally { managedImageBusy = false; $('imageUploadApply').disabled = $('imageUploadCancel').disabled = false }
})

/* ---------------- bio prefabs ---------------- */
async function loadBioPresets () {
  const ps = await api.getSetting('bioPresets', [])
  $('peBioPreset').innerHTML = '<option value=""> - bio prefabs - </option>' + ps.map((p, i) => `<option value="${i}">${esc(p.name)}</option>`).join('')
}
$('peBioSave').addEventListener('click', async () => {
  const name = await promptDialog(tl('Bio prefab name:'))
  if (!name) return
  const ps = await api.getSetting('bioPresets', [])
  ps.push({ name, bio: $('peBio').value })
  await api.saveSetting('bioPresets', ps)
  loadBioPresets()
  setText('peOut', tl('💾 Saved bio prefab "{name}"', { name }))
})
$('peBioLoad').addEventListener('click', async () => {
  const i = $('peBioPreset').value; if (i === '') return
  const p = (await api.getSetting('bioPresets', []))[i]; if (!p) return
  $('peBio').value = p.bio || ''
  setText('peOut', tl('📋 Loaded "{name}" into the editor - Save profile to apply.', { name: p.name }))
})
$('peBioDel').addEventListener('click', async () => {
  const i = $('peBioPreset').value; if (i === '') return
  const ps = await api.getSetting('bioPresets', [])
  ps.splice(i, 1); await api.saveSetting('bioPresets', ps); loadBioPresets()
})

/* ---------------- status presets ---------------- */
async function loadStatusPresets () {
  const presets = await api.getSetting('statusPresets', [])
  $('pePreset').innerHTML = '<option value=""> - saved presets - </option>' + presets.map((p, i) => `<option value="${i}">${esc(p.name)}</option>`).join('')
}
$('pePresetSave').addEventListener('click', async () => {
  const name = await promptDialog(tl('Preset name:'))
  if (!name) return
  const presets = await api.getSetting('statusPresets', [])
  presets.push({ name, status: $('peStatus').value, desc: $('peStatusDesc').value })
  await api.saveSetting('statusPresets', presets)
  loadStatusPresets()
})
$('pePresetApply').addEventListener('click', async () => {
  const i = $('pePreset').value; if (i === '') return
  const p = (await api.getSetting('statusPresets', []))[i]; if (!p) return
  $('peStatus').value = p.status; $('peStatusDesc').value = p.desc || ''
  const r = await api.vrchatUpdateProfile({ status: p.status, statusDescription: p.desc || '' })
  setText('peOut', r.ok ? tl('✅ Applied "{name}"', { name: p.name }) : tl('Error: ') + (r.error || 'failed'))
})
$('pePresetDel').addEventListener('click', async () => {
  const i = $('pePreset').value; if (i === '') return
  const presets = await api.getSetting('statusPresets', [])
  presets.splice(i, 1); await api.saveSetting('statusPresets', presets); loadStatusPresets()
})

/* ---------------- media library ---------------- */
async function loadMedia () {
  const el = $('mediaGrid'); el.textContent = tl('Loading…')
  const r = await api.mediaPhotos()
  if (!r.ok) { el.textContent = tl('Error: ') + (r.error || tl('no photos')); return }
  if (!r.photos.length) { el.textContent = tl('No VRChat screenshots found.'); return }
  el.innerHTML = r.photos.map(p => `<div class="mini-card" data-path="${esc(p.path)}" style="cursor:pointer;flex-direction:column;align-items:stretch;padding:0;overflow:hidden"><img src="file:///${esc(p.path.replace(/\\/g, '/'))}" referrerpolicy="no-referrer" loading="lazy" decoding="async" style="width:100%;height:120px;object-fit:cover" /><div class="muted" style="font-size:.68rem;padding:4px 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.name)}</div></div>`).join('')
}
$('mediaRefresh').addEventListener('click', loadMedia)
$('mediaGrid').addEventListener('click', e => { const c = e.target.closest('[data-path]'); if (c) api.mediaOpen(c.dataset.path) })
document.querySelector('[data-tab="media"]').addEventListener('click', loadMedia)

/* ---------------- server status (online count) ---------------- */
async function loadOnlineCount () {
  try {
    const r = await api.vrchatOnline(); if (!r.ok) return
    let txt = `🌐 ${(r.total ?? r.count).toLocaleString()} total`
    if (r.steam != null) txt += ` · 🖥️ ${r.steam.toLocaleString()} Steam`
    if (r.quest != null) txt += ` · 🥽 ${r.quest.toLocaleString()} Quest`
    setText('onlineCount', txt)
  } catch (_) {}
}
setInterval(loadOnlineCount, 300000)

/* ---------------- configured start ---------------- */
$('startLaunch').addEventListener('click', async () => {
  const paths = $('startApps').value.split('\n').map(s => s.trim()).filter(Boolean)
  api.saveSetting('startApps', $('startApps').value)
  api.saveSetting('startWithVrc', $('startWithVrc').checked)
  setText('startOut', tl('Launching…'))
  const r = await api.appsLaunch(paths, $('startWithVrc').checked)
  setText('startOut', r.ok ? tl('✅ Launched {n} app(s)', { n: r.launched }) : tl('Error'))
})

/* ---------------- crash recovery + moderation list ---------------- */
$('autoRejoin').addEventListener('change', e => { api.saveSetting('autoRejoin', e.target.checked); api.setAutoRejoin(e.target.checked) })
async function loadModerations () {
  const el = $('modList'); el.textContent = tl('Loading…')
  const r = await api.vrchatModerations()
  if (!r.ok) { el.textContent = (r.error || 'failed') + ' - ' + tl('log in on the VRChat tab.'); return }
  if (!r.moderations.length) { el.textContent = tl('No blocked or muted users.'); return }
  _pageState.mod = 0
  renderPaged(el, r.moderations, 50, m => `<div class="row" style="justify-content:space-between;padding:3px 0"><span>${m.type === 'block' ? '🚫' : '🔇'} ${esc(m.targetName || m.targetUserId)}</span><button class="btn ghost mod-un" data-id="${esc(m.targetUserId)}" data-type="${esc(m.type)}" style="padding:3px 9px;font-size:.72rem">Remove</button></div>`, 'mod', '', c => c.querySelectorAll('.mod-un').forEach(b => { b.onclick = async () => { b.textContent = '…'; await api.vrchatUnmoderate(b.dataset.id, b.dataset.type); loadModerations() } }))
}
$('modRefresh').addEventListener('click', loadModerations)

/* ---------------- data export / import ---------------- */
const dataError = r => r.error === 'cancelled' ? 'Cancelled' : 'Error: ' + r.error
async function refreshDataUndo () { $('dataUndo').style.display = await api.dataUndoInfo() ? '' : 'none' }
refreshDataUndo()
$('dataExport').addEventListener('click', async () => {
  const includeSecrets = $('dataSecrets').checked
  if (includeSecrets && !await confirmDialog(tl('This file will contain your API keys and passwords as readable text. Anyone who gets the file can use them. Export anyway?'))) return
  const r = await api.dataExport({ includeSecrets })
  setText('dataOut', !r.ok ? dataError(r) : tl('✅ Saved to {path}', { path: r.path }) + (r.leftOut ? ' - ' + tl('{n} keys/passwords were left out', { n: r.leftOut }) : ''))
})
$('dataImport').addEventListener('click', async () => {
  const plan = await api.dataImport()
  if (!plan.ok) { setText('dataOut', dataError(plan)); return }
  if (!plan.changed.length && !plan.favorites && !plan.history) { setText('dataOut', tl('Nothing to import: your settings already match this backup.')); return }
  const names = plan.changed.slice(0, 12).join(', ') + (plan.changed.length > 12 ? `… (+${plan.changed.length - 12})` : '')
  const question = [
    tl('Restore this backup? It changes {n} settings: {names}. Keys missing from the backup keep their current value, and you can undo this.', { n: plan.changed.length, names: names || '-' }),
    (plan.favorites || plan.history) && tl('Its {a} Local Favorites and {b} history entries are added to yours; undo does not take these out.', { a: plan.favorites || 0, b: plan.history || 0 }),
    plan.createdAt && tl('Backup from {date}.', { date: clockSync.formatDate(new Date(plan.createdAt)) })
  ].filter(Boolean).join(' ')
  if (!await confirmDialog(question)) { setText('dataOut', tl('Cancelled')); return }
  const r = await api.dataImportApply()
  setText('dataOut', r.ok ? tl('✅ Imported - restart to apply.') : tl('Error: ') + r.error)
  refreshDataUndo()
})
$('dataUndo').addEventListener('click', async () => {
  const r = await api.dataImportUndo()
  setText('dataOut', r.ok ? tl('✅ Settings are back to before the import - restart to apply.') : tl('Error: ') + r.error)
  refreshDataUndo()
})

// ---- Custom widgets (main: modules/widgets) ----
async function drawWidgets () {
  const list = await api.widgetsList()
  const box = $('widgetsList'); box.replaceChildren()
  if (!list.length) { box.className = 'muted'; box.textContent = tl('No widgets yet. Add the example to see how one is made.'); return }
  box.className = ''
  for (const w of list) {
    const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid rgba(255,255,255,.08)'
    const info = document.createElement('div'); info.style.flex = '1'
    const name = document.createElement('strong'); name.textContent = w.name
    const more = document.createElement('div'); more.className = 'muted'; more.style.fontSize = '.72rem'
    const sees = w.error ? '' : w.permissions.length ? 'Sees: ' + w.permissions.join(' · ') : 'Sees no data'
    more.textContent = w.error ? '⚠ ' + w.error : [w.version && 'v' + w.version, w.author && 'by ' + w.author, sees, w.changed && tl('Files changed, needs your OK again')].filter(Boolean).join(' · ')
    info.append(name, more); row.append(info)
    if (!w.error) {
      const button = document.createElement('button'); button.className = 'btn ghost'; button.textContent = w.open ? tl('Close') : w.allowed ? tl('Open') : tl('Allow and open')
      button.addEventListener('click', async () => {
        if (!w.open && !w.allowed && !await confirmDialog([tl('Open "{name}"?', { name: w.author ? `${w.name} (${w.author})` : w.name }), w.permissions.length ? tl('It will see: {list}.', { list: w.permissions.map(p => tl(p)).join('; ') }) : tl('It will see none of your data.'), tl('It can\'t use the internet or your files.')].join(' '))) return
        const r = await api.widgetsSet({ id: w.id, on: !w.open, hash: w.hash })
        setText('widgetsOut', r.ok ? '' : 'Error: ' + r.error); drawWidgets()
      })
      row.append(button)
    }
    box.append(row)
  }
}
$('widgetsFolder').addEventListener('click', async () => { if (!await api.widgetsOpenFolder()) setText('widgetsOut', tl('The folder could not be opened')) })
$('widgetsExample').addEventListener('click', async () => { const r = await api.widgetsAddExample(); setText('widgetsOut', r.ok ? '' : r.error); drawWidgets() })
$('widgetsRefresh').addEventListener('click', drawWidgets)
api.on('widgets:update', drawWidgets)
drawWidgets()

// ---- Share packs (main: modules/backup/sharePack.js) ----
function packChecks (box, rows) {
  box.replaceChildren(...rows.map(r => {
    const label = document.createElement('label'); label.className = 'switch'; label.style.margin = '0'
    const input = document.createElement('input'); input.type = 'checkbox'; input.dataset.kind = r.id; input.checked = !!r.checked
    const text = document.createElement('span'); text.textContent = r.text
    label.append(input, text); return label
  }))
}
const packTicked = box => [...box.querySelectorAll('input:checked')].map(i => i.dataset.kind)
api.packKinds().then(kinds => packChecks($('packKinds'), kinds.map(k => ({ id: k.id, text: k.label }))))
$('packExport').addEventListener('click', async () => {
  const kinds = packTicked($('packKinds'))
  if (!kinds.length) { setText('packOut', tl('Tick what you want to share')); return }
  const r = await api.packExport({ title: $('packTitle').value, author: $('packAuthor').value, kinds })
  setText('packOut', r.ok ? tl('✅ Saved to {path}', { path: r.path }) : r.error === 'cancelled' ? tl('Cancelled') : tl('Error: ') + r.error)
})
$('packOpen').addEventListener('click', async () => {
  const r = await api.packOpen()
  const box = $('packPreview'); box.replaceChildren()
  if (!r.ok) { setText('packOut', r.error === 'cancelled' ? tl('Cancelled') : tl('Error: ') + r.error); return }
  setText('packOut', '')
  const name = r.author || 'no name given'
  const who = r.knownAs === null ? `First pack from this person (${name}). Anyone can type any name, so check the code with them: ${r.signer}`
    : `Same person as before${r.knownAs && r.knownAs !== r.author ? `, who then used the name "${r.knownAs}"` : ''} (${name}). Code: ${r.signer}`
  const title = document.createElement('b'); title.textContent = r.title
  const from = document.createElement('div'); from.className = 'muted'; from.style.cssText = 'font-size:.78rem;margin:4px 0'; from.textContent = who
  const parts = document.createElement('div'); parts.style.cssText = 'display:grid;gap:6px'
  packChecks(parts, r.parts.map(p => ({ id: p.kind, checked: p.kind !== 'theme', text: `${p.label}: ${p.kind === 'theme' ? p.sample[0] + ' (replaces yours)' : `${p.count} (${p.sample.join(' · ')}${p.count > p.sample.length ? ' …' : ''})`}` })))
  const use = document.createElement('button'); use.className = 'btn'; use.textContent = tl('Add the ticked parts'); use.style.marginTop = '8px'
  use.addEventListener('click', async () => {
    const kinds = packTicked(parts); if (!kinds.length) return
    const avatars = kinds.includes('avatars') && await canLocalFavAvatars()
    clearTimeout(presetSaveTimer)
    await api.saveSetting('presets', $('presetsText').value) // what is typed right now counts as yours
    const done = await api.packApply({ kinds, avatars })
    box.replaceChildren()
    if (!done.ok) { setText('packOut', tl('Error: ') + done.error); return }
    $('presetsText').value = await api.getSetting('presets', ''); composer.setPresets($('presetsText').value.split('\n'))
    loadStatusPresets()
    if (kinds.includes('theme')) {
      customAccent = { ...customAccent, ...await api.getSetting('customAccent', {}) }
      $('accentEnable').checked = customAccent.enabled; $('accentColor').value = customAccent.color
      $('themeSelect').value = await api.getSetting('uiTheme', 'auto'); applyTheme($('themeSelect').value)
    }
    setText('packOut', `✅ Added.${done.favorites ? ` ${done.favorites} Local Favorites are in the collection "${r.title}".` : ''}${kinds.includes('avatars') && !avatars ? ' Avatars were left out: Local Favorites for avatars needs VRC+.' : ''}`)
  })
  box.append(title, from, parts, use)
})

$('favExport').addEventListener('click', async () => {
  setText('favOut', tl('Fetching favorites…'))
  const [friends, worlds] = await Promise.all([api.vrchatFavFriendIds(), api.vrchatFavWorlds()])
  if (!friends.ok && !worlds.ok) { setText('favOut', tl('Log in on the VRChat tab first.')); return }
  const data = { exported: new Date().toISOString(), friends: friends.ok ? { ids: friends.ids, groups: friends.groups } : null, worlds: worlds.ok ? worlds.worlds : null }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a'); a.href = url; a.download = 'nekosune-favorites.json'; a.click()
  URL.revokeObjectURL(url)
  setText('favOut', tl('✅ Exported {a} friend favs + {b} world favs.', { a: friends.ok ? friends.ids.length : 0, b: worlds.ok ? worlds.worlds.length : 0 }))
})

$('favImport').addEventListener('click', () => {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json'
  inp.onchange = async () => {
    const file = inp.files[0]; if (!file) return
    setText('favOut', tl('Importing…'))
    let data; try { data = JSON.parse(await file.text()) } catch (_) { setText('favOut', tl('Invalid file.')); return }
    let added = 0, skipped = 0
    const delay = ms => new Promise(r => setTimeout(r, ms))
    if (data.worlds && Array.isArray(data.worlds)) {
      for (const w of data.worlds) { const r = await api.vrchatAddFav('world', w.id); r.ok ? added++ : skipped++; await delay(350) }
    }
    if (data.friends && Array.isArray(data.friends.ids)) {
      for (const id of data.friends.ids) { const r = await api.vrchatAddFav('friend', id); r.ok ? added++ : skipped++; await delay(350) }
    }
    setText('favOut', `✅ Imported ${added}${skipped ? ` (${skipped} skipped - already favorited or not found)` : ''}.`)
  }
  inp.click()
})

/* ---------------- Favorites page (official + Local Favorites) ---------------- */
const favState = { source: 'official', type: 'all', selected: new Set() }
// `id` is this row's own identity for selection/remove/edit actions (a Local Favorite's DB row
// id for local rows, same as vrchatId for official ones); `vrchatId` is the real VRChat id to
// open in a detail modal — those two differ for local rows, so "Open" must use vrchatId, not id.
function favCard ({ id, vrchatId, kind, name, image, note, collection, cloudBadge, removeAttr }) {
  const kindIcon = kind === 'world' ? '🌐' : kind === 'avatar' ? '🧍' : kind === 'group' ? '👥' : '👤'
  return `<div class="fav-card" data-fav-id="${esc(id)}">
    <div class="fav-thumb-wrap">
      <img src="${imgAttr(image || 'assets/logo.png')}" referrerpolicy="no-referrer" loading="lazy" decoding="async" />
      <span class="fav-kind">${kindIcon} ${esc(kind)}</span>
      ${cloudBadge ? `<span class="fav-kind" style="left:auto;right:26px;background:rgba(0,229,255,.25)" title="Also saved to Local Favorites">☁</span>` : ''}
      <input type="checkbox" class="fav-select" data-id="${esc(id)}" title="Select" />
    </div>
    <div class="fav-body">
      <div class="fav-name" title="${esc(name)}">${esc(name)}</div>
      ${note ? `<div class="fav-note" title="${esc(note)}">📝 ${esc(note)}</div>` : ''}
      ${collection ? `<div class="fav-collection">${esc(collection)}</div>` : ''}
      <div class="fav-actions">
        <button class="btn ghost fav-open" data-type="${esc(kind)}" data-id="${esc(vrchatId)}">Open</button>
        ${removeAttr}
      </div>
    </div>
  </div>`
}
function favLocalCard (f) {
  return favCard({
    id: f.id, vrchatId: f.vrchat_id, kind: f.type, name: f.display_name || f.vrchat_id, image: f.image_url, note: f.note, collection: f.collection,
    removeAttr: `<button class="btn ghost fav-edit-note" data-id="${esc(f.id)}">Edit</button><button class="btn danger fav-remove-local" data-id="${esc(f.id)}">Remove</button>`
  })
}
// `groupLabel` is VRChat's own favorite group/category for this item (e.g. "Group 1",
// "Worlds1") — carried over as the Local Favorite's "collection" if the user moves it to Cloud.
function favOfficialCard (f, type, inCloud, groupLabel) {
  return favCard({
    id: f.id, vrchatId: f.id, kind: type, name: f.name || f.id, image: f.image, note: '', collection: '', cloudBadge: inCloud,
    removeAttr: `<button class="btn ghost fav-move-cloud" data-type="${type}" data-id="${esc(f.id)}" data-name="${esc(f.name || f.id)}" data-image="${esc(f.image || '')}" data-group="${esc(groupLabel || '')}" title="Save to Local/Cloud Favorites and remove from VRChat's official list, to free up a favorite slot">☁ Move to Cloud</button><button class="btn danger fav-remove-official" data-id="${esc(f.id)}">Unfavorite</button>`
  })
}
function updateFavSelectionUi () {
  document.querySelectorAll('#favPageBody .fav-card').forEach(c => c.classList.toggle('selected', favState.selected.has(c.dataset.favId)))
  setText('favSelectedCount', tl('{n} selected', { n: favState.selected.size }))
  $('favSelectAll').checked = favState.selected.size > 0 && favState.selected.size === document.querySelectorAll('#favPageBody .fav-select').length
}
let favLoadSeq = 0
const favUserCache = {} // id -> { displayName, image } for favorited non-friends
const favUserTried = new Set()
async function loadFavoritesPage () {
  const request = ++favLoadSeq
  const body = $('favPageBody')
  const { source, type } = favState
  favState.selected.clear()
  $('favCollectionFilter').style.display = source === 'local' ? '' : 'none'
  $('favToolbar').style.display = ''
  $('favBulkRestore').style.display = source === 'local' ? '' : 'none'
  $('favBulkRemove').style.display = source === 'local' ? '' : 'none'
  $('favBulkMoveCloud').style.display = $('favCopyAll').style.display = source === 'official' ? '' : 'none'
  body.innerHTML = 'Loading…'
  const q = $('favSearchBox').value.trim().toLowerCase()
  const matches = name => !q || (name || '').toLowerCase().includes(q)
  if (source === 'local') {
    const collection = $('favCollectionFilter').value.trim()
    const rows = await api.localFavList({ type: type === 'all' ? undefined : type, collection: collection || undefined })
    const filtered = (rows || []).filter(f => matches(f.display_name || f.vrchat_id))
    if (!filtered.length) { body.innerHTML = '<div class="muted">No local favorites yet - add one below, or use "☆ Local Favorite" on a profile/world/avatar/group.</div>'; return }
    // Group by collection (like VRChat's own favorite categories) unless a specific
    // collection is already being filtered to.
    if (collection) { body.innerHTML = `<div class="fav-grid">${filtered.map(favLocalCard).join('')}</div>` } else {
      const byCollection = new Map()
      for (const f of filtered) { const c = f.collection || 'default'; if (!byCollection.has(c)) byCollection.set(c, []); byCollection.get(c).push(f) }
      body.innerHTML = [...byCollection.entries()].map(([c, list]) => `<div class="fav-group-label">${esc(c)} <span class="cnt">${list.length}</span></div><div class="fav-grid">${list.map(favLocalCard).join('')}</div>`).join('')
    }
    updateFavSelectionUi()
    return
  }
  // Group official favorites by VRChat's own favorite category (e.g. "Group 1/2/3",
  // "Worlds1/2/3") instead of dumping every friend/world/avatar into one flat list.
  async function groupLabels (kind) {
    try {
      const r = await api.vrchatFavGroups(kind)
      if (r.ok) return Object.fromEntries(r.groups.map(g => [g.name, g.displayName || g.name]))
    } catch (_) {}
    return {}
  }
  function renderGrouped (items) {
    const byGroup = new Map()
    for (const it of items) { const g = it.group || 'default'; if (!byGroup.has(g)) byGroup.set(g, []); byGroup.get(g).push(it) }
    return byGroup
  }
  // Cross-reference against Local Favorites so official cards can show a "☁" badge for
  // anything already saved locally (and therefore synced to Cloud, once enabled).
  let localKeys = new Set()
  try { localKeys = new Set((await api.localFavList({})).map(f => `${f.type}:${f.vrchat_id}`)) } catch (_) {}

  function renderGroupSection (kind, items, labels) {
    return [...renderGrouped(items).entries()].map(([g, list]) => {
      const label = labels[g] || g
      const cards = list.map(it => favOfficialCard(it, kind, localKeys.has(`${kind}:${it.id}`), label)).join('')
      return `<div class="fav-group-label">${esc(label)} <span class="cnt">${list.length}</span>
        <button class="btn ghost fav-move-group-cloud" data-type="${kind}" data-group="${esc(label)}" style="margin-left:auto;padding:2px 10px;font-size:.68rem;font-weight:600;text-transform:none;letter-spacing:0">☁ Move all to Cloud</button>
      </div><div class="fav-grid">${cards}</div>`
    }).join('')
  }

  const sections = []
  if (type === 'all' || type === 'friend') {
    const r = await api.vrchatFavFriendIds()
    if (r.ok && r.ids.length) {
      let nameMap = {}
      try { const af = await api.vrchatAllFriends(); if (af.ok) nameMap = Object.fromEntries(af.friends.map(f => [f.id, f])) } catch (_) {}
      // Favorited users who are no longer friends: show what's cached now, and look the
      // rest up in the background (capped, paced and cached in the main process), then
      // re-render once so they show a name instead of a raw ID.
      for (const id of r.ids) if (!nameMap[id] && favUserCache[id]) nameMap[id] = favUserCache[id]
      const lookup = r.ids.filter(id => !nameMap[id] && !favUserTried.has(id)).slice(0, 40)
      if (lookup.length) {
        lookup.forEach(id => favUserTried.add(id))
        api.vrchatUsersBasic(lookup).then(ub => {
          if (!ub || !ub.ok || !Object.keys(ub.users).length) return
          Object.assign(favUserCache, ub.users)
          if (request === favLoadSeq && favState.source === 'official') loadFavoritesPage()
        }).catch(() => {})
      }
      const labels = await groupLabels('friend')
      const items = r.ids.filter(id => matches((nameMap[id] || {}).displayName || id)).map(id => { const f = nameMap[id]; return { id, name: (f && f.displayName) || id, image: f ? f.image : '', group: (r.groups && r.groups[id]) || 'group_0' } })
      if (items.length) sections.push(['Friends', renderGroupSection('friend', items, labels)])
    }
  }
  if (type === 'all' || type === 'world') {
    const r = await api.vrchatFavWorlds()
    if (r.ok) {
      const items = r.worlds.filter(w => matches(w.name))
      const labels = await groupLabels('world')
      if (items.length) sections.push(['Worlds', renderGroupSection('world', items, labels)])
    }
  }
  if (type === 'all' || type === 'avatar') {
    const r = await api.vrchatFavAvatars()
    if (r.ok) {
      const items = r.avatars.filter(a => matches(a.name))
      const labels = await groupLabels('avatar')
      if (items.length) sections.push(['Avatars', renderGroupSection('avatar', items, labels)])
    }
  }
  if (request !== favLoadSeq) return // a newer load (tab/filter change) owns the page
  if (!sections.length) {
    body.innerHTML = type === 'group'
      ? '<div class="muted">VRChat has no official "favorite group" feature - switch to Local Favorites to bookmark groups.</div>'
      : '<div class="muted">No official favorites match (or not logged in on the VRChat tab).</div>'
    return
  }
  body.innerHTML = sections.map(([title, html]) => `<div class="um-sec">${esc(title)}</div>${html}`).join('')
}
$('favSourcePills').addEventListener('click', e => {
  const b = e.target.closest('.pill-btn'); if (!b) return
  favState.source = b.dataset.source
  document.querySelectorAll('#favSourcePills .pill-btn').forEach(p => p.classList.toggle('active', p === b))
  loadFavoritesPage()
})
$('favTypePills').addEventListener('click', e => {
  const b = e.target.closest('.pill-btn'); if (!b) return
  favState.type = b.dataset.type
  document.querySelectorAll('#favTypePills .pill-btn').forEach(p => p.classList.toggle('active', p === b))
  loadFavoritesPage()
})
$('favCollectionFilter').addEventListener('change', loadFavoritesPage)
let favSearchDebounce = null
$('favSearchBox').addEventListener('input', () => { clearTimeout(favSearchDebounce); favSearchDebounce = setTimeout(loadFavoritesPage, 250) })
$('favPageRefresh').addEventListener('click', loadFavoritesPage)
document.querySelector('.navbtn[data-tab="favorites"]').addEventListener('click', loadFavoritesPage)
$('favSelectAll').addEventListener('change', () => {
  const boxes = [...document.querySelectorAll('#favPageBody .fav-select')]
  if ($('favSelectAll').checked) boxes.forEach(b => favState.selected.add(b.dataset.id))
  else favState.selected.clear()
  updateFavSelectionUi()
})
$('favBulkRemove').addEventListener('click', async () => {
  if (!favState.selected.size) return
  if (!await confirmDialog(tl('Remove {n} selected Local Favorite(s)?', { n: favState.selected.size }))) return
  for (const id of favState.selected) await api.localFavRemove(id)
  loadFavoritesPage()
})
// Official → Cloud, for whatever's checked (in addition to the per-item/per-group buttons).
$('favBulkMoveCloud').addEventListener('click', async () => {
  if (!favState.selected.size) return
  const cards = [...favState.selected].map(id => document.querySelector(`#favPageBody .fav-card[data-fav-id="${CSS.escape(id)}"] .fav-move-cloud`)).filter(Boolean)
  if (!cards.length) return
  if (!await confirmDialog(tl('Move {n} selected favorite(s) to Local/Cloud Favorites and remove them from VRChat (frees up those slots)?', { n: cards.length }))) return
  $('favBulkMoveCloud').disabled = true
  let blocked = 0
  for (const c of cards) {
    const r = await moveOfficialToCloud(c.dataset.type, c.dataset.id, c.dataset.name, c.dataset.image, c.dataset.group)
    if (!r.ok) blocked++
    await new Promise(res => setTimeout(res, 350))
  }
  $('favBulkMoveCloud').disabled = false
  if (blocked) toast(`<b>${tl('VRC+ required')}</b><br>${tl('{n} avatar favorite(s) skipped.', { n: blocked })} ${tl('Local Favorites for avatars needs an active VRChat Plus subscription.')}`)
  loadFavoritesPage()
})
// Local/Cloud → back onto VRChat's official favorites ("restoring" a slot), for whatever's
// checked. Asks once per distinct type which VRChat favorite group/slot to use.
$('favBulkRestore').addEventListener('click', async () => {
  if (!favState.selected.size) return
  const rows = await api.localFavList({})
  const selectedRows = rows.filter(f => favState.selected.has(f.id))
  if (!selectedRows.length) return
  const types = [...new Set(selectedRows.map(f => f.type))]
  const groupByType = {}
  for (const type of types) {
    const r = await api.vrchatFavGroups(type)
    const names = r.ok ? r.groups.map(g => g.displayName || g.name).join(', ') : ''
    const defaultGroup = selectedRows.find(f => f.type === type)?.collection || ''
    const chosen = await promptDialog(tl('Which VRChat favorite group should these go into ({type})? {names}', { type, names }), defaultGroup)
    if (chosen === null) return
    groupByType[type] = chosen.trim() || undefined
  }
  if (!await confirmDialog(tl('Add {n} selected favorite(s) back to VRChat\'s official favorites?', { n: selectedRows.length }))) return
  $('favBulkRestore').disabled = true
  let added = 0, skipped = 0
  for (const f of selectedRows) {
    const r = await api.vrchatAddFav(f.type, f.vrchat_id, groupByType[f.type])
    r.ok ? added++ : skipped++
    await new Promise(res => setTimeout(res, 350))
  }
  $('favBulkRestore').disabled = false
  toast(`<b>${tl('Restored to VRChat')}</b><br>${tl('{n} added', { n: added })}${skipped ? ', ' + tl('{n} skipped (already favorited, or that group is full)', { n: skipped }) : ''}`)
  loadFavoritesPage()
})
$('favCopyAll').addEventListener('click', async () => {
  const cards = [...document.querySelectorAll('#favPageBody .fav-move-cloud')]
  const avatarsOk = await canLocalFavAvatars()
  const have = new Set((await api.localFavList({})).map(f => `${f.type}:${f.vrchat_id}`))
  let added = 0; let left = 0
  for (const { dataset: d } of cards) {
    if (have.has(`${d.type}:${d.id}`)) continue
    if (d.type === 'avatar' && !avatarsOk) { left++; continue }
    const r = await api.localFavAdd({ type: d.type, vrchatId: d.id, displayName: d.name, imageUrl: d.image, collection: d.group || 'default' })
    if (r.ok) added++
  }
  toast(`<b>${tl('{n} copied to Local Favorites', { n: added })}</b><br>${tl('{n} were already there.', { n: cards.length - added - left })}${left ? ' ' + tl('{n} avatars need VRC+.', { n: left }) : ''}`)
})
$('favPageBody').addEventListener('click', async e => {
  const sel = e.target.closest('.fav-select')
  if (sel) { if (sel.checked) favState.selected.add(sel.dataset.id); else favState.selected.delete(sel.dataset.id); updateFavSelectionUi(); return }
  const openBtn = e.target.closest('.fav-open')
  if (openBtn) { const { type, id } = openBtn.dataset; if (type === 'world') openWorldModal(id); else if (type === 'avatar') openAvatarModal(id); else if (type === 'group') openGroupModal(id); else openUserModal(id); return }
  const rmLocal = e.target.closest('.fav-remove-local')
  if (rmLocal) { if (await confirmDialog(tl('Remove this Local Favorite?'))) { await api.localFavRemove(rmLocal.dataset.id); loadFavoritesPage() } return }
  const editNote = e.target.closest('.fav-edit-note')
  if (editNote) {
    const rows = await api.localFavList({})
    const row = (rows || []).find(f => f.id === editNote.dataset.id)
    const note = await promptDialog(tl('Edit note'), row ? row.note || '' : '')
    if (note === null) return
    await api.localFavUpdate(editNote.dataset.id, { note })
    loadFavoritesPage()
    return
  }
  const rmOfficial = e.target.closest('.fav-remove-official')
  if (rmOfficial) {
    if (await confirmDialog(tl('Remove this official VRChat favorite?'))) {
      const r = await api.vrchatRemoveFav(rmOfficial.dataset.id)
      if (!r.ok) toast(`<b>${tl('Unfavorite failed')}</b><br>${esc(r.error || '')}`)
      loadFavoritesPage()
    }
  }
  const moveCloud = e.target.closest('.fav-move-cloud')
  if (moveCloud) {
    const { type, id, name, image, group } = moveCloud.dataset
    if (await confirmDialog(tl('Save "{name}" to Local/Cloud Favorites and remove it from VRChat\'s official favorites (frees up a favorite slot)?', { name }))) {
      const r = await moveOfficialToCloud(type, id, name, image, group)
      if (!r.ok) toast(`<b>${tl('VRC+ required')}</b><br>${tl('Local Favorites for avatars needs an active VRChat Plus subscription.')}`)
      loadFavoritesPage()
    }
    return
  }
  const moveGroupCloud = e.target.closest('.fav-move-group-cloud')
  if (moveGroupCloud) {
    const { type, group } = moveGroupCloud.dataset
    const cards = [...moveGroupCloud.closest('.fav-group-label').nextElementSibling.querySelectorAll('.fav-move-cloud')]
    if (!cards.length) return
    if (!await confirmDialog(tl('Move all {n} favorite(s) in "{name}" to Local/Cloud Favorites and remove them from VRChat (frees up those slots)?', { n: cards.length, name: group }))) return
    moveGroupCloud.disabled = true; moveGroupCloud.textContent = tl('Moving…')
    let blocked = 0
    for (const c of cards) {
      const r = await moveOfficialToCloud(c.dataset.type, c.dataset.id, c.dataset.name, c.dataset.image, c.dataset.group)
      if (!r.ok) blocked++
      await new Promise(res => setTimeout(res, 350)) // stay friendly to VRChat's rate limit
    }
    if (blocked) toast(`<b>${tl('VRC+ required')}</b><br>${tl('{n} avatar favorite(s) skipped.', { n: blocked })} ${tl('Local Favorites for avatars needs an active VRChat Plus subscription.')}`)
    loadFavoritesPage()
  }
})
async function moveOfficialToCloud (type, id, name, image, groupLabel) {
  if (type === 'avatar' && !(await canLocalFavAvatars())) return { ok: false, error: 'VRC+ required for avatars' }
  await api.localFavAdd({ type, vrchatId: id, displayName: name, imageUrl: image, note: `Moved from VRChat (${groupLabel || 'favorites'})`, collection: groupLabel || 'default' })
  await api.vrchatRemoveFav(id)
  return { ok: true }
}
$('favAddBtn').addEventListener('click', async () => {
  const type = $('favAddType').value
  const id = $('favAddId').value.trim()
  const note = $('favAddNote').value
  if (!id) { setText('favAddOut', tl('Enter an ID first.')); return }
  if (type === 'avatar' && !(await canLocalFavAvatars())) { setText('favAddOut', tl('VRC+ required: Local Favorites for avatars needs an active VRChat Plus subscription.')); return }
  setText('favAddOut', tl('Looking up…'))
  let displayName = id, imageUrl = ''
  try {
    if (type === 'world') { const r = await api.vrchatWorld(id); if (r.ok) { displayName = r.world.name; imageUrl = r.world.thumbnailImageUrl || r.world.imageUrl || '' } }
    else if (type === 'avatar') { const r = await api.vrchatAvatar(id); if (r.ok) { displayName = r.avatar.name; imageUrl = r.avatar.image || '' } }
    else if (type === 'group') { const r = await api.vrchatGroup(id); if (r.ok) { displayName = r.group.name; imageUrl = r.group.iconUrl || '' } }
    else { const r = await api.vrchatUser(id); if (r.ok) { displayName = r.user.displayName; imageUrl = r.user.userIcon || r.user.currentAvatarThumbnailImageUrl || '' } }
  } catch (_) {}
  const r = await api.localFavAdd({ type: type === 'friend' ? 'friend' : type, vrchatId: id, displayName, imageUrl, note })
  setText('favAddOut', r.ok ? tl('✅ Added "{name}" to Local Favorites', { name: displayName }) : tl('Error: ') + (r.error || 'failed'))
  if (r.ok) { $('favAddId').value = ''; $('favAddNote').value = ''; if ($('favSourceTab').value === 'local') loadFavoritesPage() }
})

/* ---------------- Local Favorites settings (storage path + backup) ---------------- */
async function refreshLocalFavPath () { setText('localFavPath', 'File: ' + (await api.localFavGetPath() || ' - ')) }
refreshLocalFavPath()
$('localFavChoosePath').addEventListener('click', async () => {
  const r = await api.localFavChoosePath()
  setText('localFavOut', r.ok ? tl('✅ Moved to ') + r.path : (r.error === 'cancelled' ? tl('Cancelled') : tl('Error: ') + r.error))
  if (r.ok) refreshLocalFavPath()
})
$('localFavExport').addEventListener('click', async () => {
  const r = await api.localFavExport()
  setText('localFavOut', r.ok ? tl('✅ Saved to ') + r.path : (r.error === 'cancelled' ? tl('Cancelled') : tl('Error: ') + r.error))
})
$('localFavImport').addEventListener('click', async () => {
  const r = await api.localFavImport()
  setText('localFavOut', r.ok ? tl('✅ Imported {n} favorite(s).', { n: r.imported }) : (r.error === 'cancelled' ? tl('Cancelled') : tl('Error: ') + r.error))
})

$('localFavIdsImport').addEventListener('click', async () => {
  const r = await api.localFavImportIds($('localFavIds').value, $('localFavIdsCollection').value, await canLocalFavAvatars())
  if (!r.ok) { setText('localFavOut', tl('Error: ') + r.error); return }
  if (!r.found) { setText('localFavOut', tl('No VRChat IDs in that text.')); return }
  setText('localFavOut', `✅ Added ${r.avatar} avatars, ${r.world} worlds and ${r.friend} people${r.skipped ? `, ${r.skipped} already here` : ''}.${r.needPlus ? ` ${r.needPlus} avatars were left out: Local Favorites for avatars needs VRC+.` : ''}`)
  $('localFavIds').value = ''
  loadFavoritesPage()
})
$('localFavCheck').addEventListener('click', async () => {
  const r = await api.localFavCheck(false)
  if (!r.ok) { setText('localFavOut', tl('Error: ') + r.error); return }
  const n = r.bad.length + r.duplicates.length
  if (!n) { setText('localFavOut', tl('✅ No problems in {n} favourites.', { n: r.total })); return }
  const names = [...r.bad, ...r.duplicates].slice(0, 8).map(x => x.name || x.id).join(', ')
  if (!await confirmDialog(tl('Found {a} with an ID that can\'t exist and {b} repeated: {names}. Remove them from Local Favorites?', { a: r.bad.length, b: r.duplicates.length, names: names + (n > 8 ? '…' : '') }))) { setText('localFavOut', tl('{n} problems found, nothing removed.', { n })); return }
  await api.localFavCheck(true)
  setText('localFavOut', tl('✅ Removed {n}.', { n }))
  loadFavoritesPage()
})
$('localFavImportVrcx').addEventListener('click', async () => {
  setText('localFavOut', tl('Importing from VRCX…'))
  const r = await api.localFavImportVrcx()
  setText('localFavOut', r.ok ? `✅ Imported ${r.imported} from VRCX (${r.avatar} avatars, ${r.world} worlds, ${r.friend} friends${r.skipped ? `, ${r.skipped} already here` : ''}).` : (r.error === 'cancelled' ? 'Cancelled' : 'Error: ' + r.error))
})

/* ---------------- Cloud Sync (optional, self-hosted kitsunexus-server) ---------------- */
let cloudSyncPollTimer = null
async function refreshCloudSyncUi () {
  const s = await api.cloudSyncStatus()
  refreshTonCloud()
  $('avatarRelayEnabled').checked = !!await api.getSetting('cloudSync.avatarRelayEnabled', false)
  clearInterval(cloudSyncPollTimer); cloudSyncPollTimer = null
  $('cloudSyncPairing').style.display = 'none'
  if (s.paired) {
    $('cloudSyncDisconnected').style.display = 'none'
    $('cloudSyncConnected').style.display = ''
    setText('cloudSyncServerLabel', '🔗 ' + s.baseUrl)
    $('cloudSyncEnabled').checked = !!s.enabled
    setText('cloudSyncStatusOut', s.lastSyncAt ? tl('Last synced {time}', { time: clockSync.formatDateTime(new Date(s.lastSyncAt)) }) : tl('Not synced yet.'))
    $('cloudSyncHistoryEnabled').checked = !!s.historyEnabled
    setText('cloudSyncHistoryOut', s.historyLastSyncAt ? tl('Last synced {time}', { time: clockSync.formatDateTime(new Date(s.historyLastSyncAt)) }) : tl('Not synced yet.'))
  } else {
    $('cloudSyncDisconnected').style.display = ''
    $('cloudSyncConnected').style.display = 'none'
  }
}
refreshCloudSyncUi()
api.getSetting('cloudSync.avatarRelayEnabled', false).then(value => { $('avatarRelayEnabled').checked = !!value })
api.avatarRelayStatus().then(state => setText('avatarRelayState', state.message))
api.on('avatarRelay:status', state => setText('avatarRelayState', state.message))
// Add-ons the paired server offers to this account: each gets a button in the side menu. Its page
// is drawn by the main process over #addonFrame, and knows nothing of what lies above it here.
const addonShown = { id: null, sent: '' }
function placeAddon () {
  const frame = $('addonFrame')
  let bounds = null
  if (addonShown.id && $('addonView').classList.contains('active')) {
    const top = frame.getBoundingClientRect().top + document.querySelector('.main').scrollTop
    frame.style.height = `${Math.max(240, window.innerHeight - top - 22)}px`
    const r = frame.getBoundingClientRect()
    // Step aside for a dialog or the notification list of the app itself.
    const free = [[0.5, 0.5], [0.95, 0.05]].every(([x, y]) => frame.contains(document.elementFromPoint(r.left + r.width * x, r.top + r.height * y)))
    if (free) bounds = { x: r.left, y: r.top, width: r.width, height: r.height }
  } else addonShown.id = null
  const style = getComputedStyle(document.documentElement)
  const look = bounds && Object.fromEntries(['bg', 'bg2', 'panel', 'panel2', 'border', 'text', 'muted', 'accent', 'accent2', 'good', 'bad'].map(k => [k, style.getPropertyValue('--' + k).trim()]))
  if (look) look.light = document.documentElement.dataset.theme === 'light'
  const key = JSON.stringify([addonShown.id, bounds, look])
  if (key !== addonShown.sent) { addonShown.sent = key; api.addonsShow(addonShown.id, bounds, look) }
}
function openAddon (btn) {
  document.querySelectorAll('.navbtn.active, .tabpanel.active').forEach(el => el.classList.remove('active'))
  btn.classList.add('active'); $('addonView').classList.add('active')
  document.querySelector('.main').scrollTop = 0
  $('pageTitle').textContent = btn.querySelector('.lbl').textContent
  addonShown.id = btn.dataset.addon
  placeAddon()
}
setInterval(() => { if (addonShown.id) placeAddon() }, 150)
window.addEventListener('resize', () => { if (addonShown.id) placeAddon() })
document.querySelector('.sidebar').addEventListener('click', () => { if (addonShown.id) placeAddon() }) // another page was chosen
function showAddons (list) {
  if (addonShown.id && !list.some(a => a.id === addonShown.id)) document.querySelector('.navbtn[data-tab="home"]').click()
  const label = document.createElement('div')
  label.className = 'navlabel'; label.textContent = tl('Add-ons')
  $('addonsNav').replaceChildren(...(list.length ? [label] : []), ...list.map(a => {
    const btn = document.createElement('button')
    btn.className = 'navbtn'; btn.dataset.addon = a.id
    btn.classList.toggle('active', a.id === addonShown.id)
    const ico = document.createElement('span'); ico.className = 'ico has-img'
    // As an image an SVG can't run anything. The app's own puzzle piece when it brings none.
    ico.style.backgroundImage = `url("${a.icon ? 'data:image/svg+xml,' + encodeURIComponent(a.icon) : 'assets/icons/tools.png'}")`
    const lbl = document.createElement('span'); lbl.className = 'lbl'; lbl.textContent = a.title
    btn.append(ico, lbl)
    btn.addEventListener('click', () => openAddon(btn))
    return btn
  }))
  addonShown.sent = '' // a renewed add-on has to be placed again
}
api.on('addons:changed', showAddons)
api.addonsShow(null, null) // after a reload nothing may be left lying over the page
api.addonsList().then(showAddons)
window.addEventListener('focus', () => api.addonsLook())

/* ---------------- Cloud Sync: Terrors of Nowhere ---------------- */
async function refreshTonCloud () {
  const s = await api.tonCloudStatus()
  $('tonCloudEnabled').checked = s.enabled
  setText('tonCloudOut', s.lastSyncAt ? tl('Last synced {time}', { time: clockSync.formatDateTime(new Date(s.lastSyncAt)) }) : tl('Not synced yet.'))
}
async function runTonCloud (action) {
  setText('tonCloudOut', tl('Syncing…'))
  const r = await action()
  setText('tonCloudOut', r.ok ? tl('✅ Synced - {a} pushed, {b} pulled.', { a: r.pushed, b: r.pulled }) : tl('Error: ') + (r.error === 'outdated' ? tl('This server can’t store Terrors of Nowhere data yet. It needs an update.') : r.error))
}
$('tonCloudEnabled').addEventListener('change', e => e.target.checked ? runTonCloud(() => api.tonCloudSetEnabled(true)) : api.tonCloudSetEnabled(false).then(refreshTonCloud))
$('tonCloudNow').addEventListener('click', () => runTonCloud(() => api.tonCloudSync()))
$('tonCloudRestore').addEventListener('click', () => { $('tonCloudEnabled').checked = true; runTonCloud(() => api.tonCloudRestore()) })
api.on('ton:cloudPulled', debounce(async () => { await loadTonUnlocks(); renderTonBoard(); loadTonPlayer(); loadTonSaves(); loadTonRoundHistory() }, 300))
$('avatarRelayEnabled').addEventListener('change', event => api.saveSetting('cloudSync.avatarRelayEnabled', event.target.checked))
$('cloudSyncConnect').addEventListener('click', async () => {
  const url = $('cloudSyncUrl').value.trim()
  if (!url) return
  $('cloudSyncConnect').disabled = true
  const r = await api.cloudSyncStartPairing(url, 'KitsuNexus Desktop')
  $('cloudSyncConnect').disabled = false
  if (!r.ok) { setText('cloudSyncPairOut', tl('Error: ') + r.error); return }
  $('cloudSyncPairing').style.display = ''
  setText('cloudSyncCode', r.code)
  setText('cloudSyncPairOut', tl('Waiting for you to enter this on {url}…', { url: url + '/pair' }))
  // Clicking Connect again (it's re-enabled while waiting) used to start a
  // second loop and orphan the first. Each loop cleared the *shared* variable,
  // not itself, so the old one polled every 3 s for the rest of the session.
  // Stop any previous loop, have each loop stop only itself, and skip a tick
  // while the previous poll is still in flight.
  if (cloudSyncPollTimer) clearInterval(cloudSyncPollTimer)
  let polling = false
  const timer = setInterval(async () => {
    if (polling) return
    polling = true
    const stop = () => { clearInterval(timer); if (cloudSyncPollTimer === timer) cloudSyncPollTimer = null }
    try {
      const p = await api.cloudSyncPollPairing()
      if (cloudSyncPollTimer !== timer) { stop(); return } // superseded by a newer Connect
      if (!p.ok) { setText('cloudSyncPairOut', tl('Error: ') + p.error); stop(); return }
      if (p.expired) { setText('cloudSyncPairOut', tl('Code expired - click Connect… to try again.')); stop(); return }
      if (p.paired) {
        stop()
        await refreshCloudSyncUi()
        await refreshTwitchCloudUi()
        updateBoosterStatus('force')
      }
    } catch (err) {
      setText('cloudSyncPairOut', tl('Error: ') + (err && err.message ? err.message : err)); stop()
    } finally { polling = false }
  }, 3000)
  cloudSyncPollTimer = timer
})
$('cloudSyncEnabled').addEventListener('change', async e => { await api.cloudSyncSetEnabled(e.target.checked) })
$('cloudSyncNowBtn').addEventListener('click', async () => {
  setText('cloudSyncStatusOut', tl('Syncing…'))
  const r = await api.cloudSyncNow()
  setText('cloudSyncStatusOut', r.ok ? tl('✅ Synced - {a} pushed, {b} pulled.', { a: r.pushed, b: r.pulled }) : tl('Error: ') + r.error)
  refreshCloudSyncUi()
})
$('cloudSyncDisconnectBtn').addEventListener('click', async () => {
  if (!await confirmDialog(tl('Disconnect from this server? Local Favorites stay on this device either way.'))) return
  await api.cloudSyncDisconnect()
  clearInterval(twitchLinkPollTimer)
  twitchLinkPollTimer = null
  await refreshCloudSyncUi()
  await refreshTwitchCloudUi()
  updateBoosterStatus('force')
})
$('cloudSyncHistoryEnabled').addEventListener('change', async e => { await api.cloudSyncSetHistoryEnabled(e.target.checked) })
$('cloudSyncHistoryNowBtn').addEventListener('click', async () => {
  setText('cloudSyncHistoryOut', tl('Syncing…'))
  const r = await api.cloudSyncHistoryNow()
  setText('cloudSyncHistoryOut', r.ok ? tl('✅ Synced - {a} pushed, {b} pulled.', { a: r.pushed, b: r.pulled }) : tl('Error: ') + r.error)
  refreshCloudSyncUi()
})

/* ---------------- toasts + group alerts ---------------- */
function toast (html, ms = 6000) {
  const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = html
  $('toastWrap').appendChild(t)
  setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300) }, ms)
}
// Recoverable errors should not block the renderer with a native OK dialog.
// Keep the message visible long enough to read, and escape server error text.
function notifyIssue (message) {
  toast(esc(String(message || tl('Something went wrong.'))), 12000)
}
api.on('alert:group', s => { toast(`<b>📣 ${tl('Group post')}</b><br>${esc(s.title || '')}${s.text ? '<br>' + esc(String(s.text).slice(0, 120)) : ''}`); refreshNotifBadge() })

api.on('discord:update', s => {
  discordConnected = !!s.connected
  setPill('discordState', s.connected, s.voiceAuthorized ? 'voice' : 'on')
  // persist the access token so we don't re-authorize on every launch
  if (s.accessToken && s.accessToken !== discordAccessToken) {
    discordAccessToken = s.accessToken
    api.saveSetting('discord', currentDiscordCfg())
  }
  if (!s.connected) { if (s.error) setText('discordOut', tl('Error: ') + s.error); return }
  const bits = []
  if (s.inVoice) bits.push(`🔊 ${s.channelName} (${s.userCount})`)
  else bits.push('not in voice')
  if (s.selfMute) bits.push('🔇 muted')
  if (s.selfDeaf) bits.push('🔈 deafened')
  if (s.speaking) bits.push('🗣 speaking')
  setText('discordOut', bits.join(' · '))
  composer.update({
    discordChannel: s.inVoice ? s.channelName : '',
    discordUsers: s.userCount || 0,
    discordMute: !!s.selfMute, discordDeaf: !!s.selfDeaf
  })
})

/* ---------------- overlay (hosted by kitsunexus-server — Settings ▸ Cloud Sync must be paired) ---------------- */
// Style/box-background are just query params (?style=...&bg=...) on the server's overlay URL —
// nothing to save server-side for them, so changing either just rebuilds the shown URL.
function overlayUrlWithParams (baseUrl) {
  if (!baseUrl) return ''
  const style = $('overlayStyleSelect').value
  const bg = $('overlayBgSelect').value
  const params = new URLSearchParams()
  if (style && style !== 'default') params.set('style', style)
  if (bg && bg !== 'solid') params.set('bg', bg)
  const qs = params.toString()
  return qs ? `${baseUrl}?${qs}` : baseUrl
}
async function refreshOverlayUi () {
  if (!(await api.cloudSyncStatus()).paired) {
    $('overlayNotPaired').style.display = ''
    $('overlayPaired').style.display = 'none'
    return
  }
  $('overlayNotPaired').style.display = 'none'
  $('overlayPaired').style.display = ''
  setText('overlayStatus', tl('Loading your overlay URL…'))
  const r = await api.cloudSyncOverlayUrl()
  if (!r.ok) { setText('overlayStatus', tl('Error: ') + r.error); return }
  applyOverlay(r.url)
}
function applyOverlay (baseUrl) {
  const url = overlayUrlWithParams(baseUrl)
  $('overlayUrlInput').value = url
  $('overlayPreview').src = url || 'about:blank'
  setText('overlayStatus', tl('Add this URL as an OBS Browser Source. Updates every few seconds while KitsuNexus is running.'))
}
$('overlayStyleSelect').addEventListener('change', () => { api.saveSetting('overlayStyle', $('overlayStyleSelect').value); refreshOverlayUi() })
$('overlayBgSelect').addEventListener('change', () => { api.saveSetting('overlayBoxBg', $('overlayBgSelect').value); refreshOverlayUi() })
$('overlayCopyUrl').addEventListener('click', async () => {
  if (!$('overlayUrlInput').value) return
  await navigator.clipboard.writeText($('overlayUrlInput').value)
  toast(tl('Overlay URL copied.'))
})
document.querySelector('.navbtn[data-tab="overlay"]').addEventListener('click', refreshOverlayUi)

/* ---------------- boot ---------------- */
// Startup auto-start (Settings → Startup). Each item reuses the feature's own
// start control and saved settings; failures are reported, not fatal.
async function runAutoStart (as = {}) {
  const wanted = Object.keys(as).filter(k => k.startsWith('auto') && k !== 'autoMinimized' && k !== 'autoDelay' && as[k])
  if (!wanted.length) return
  const delay = Math.max(0, Math.min(120, Number(as.autoDelay) || 0))
  if (delay) { setText('autoStartOut', tl('Auto-start in {n}s…', { n: delay })); await new Promise(r => setTimeout(r, delay * 1000)) }
  const done = []; const failed = []
  const step = async (key, label, fn) => {
    if (!as[key]) return
    try { const r = await fn(); if (r === false) failed.push(`${label} (not set up)`); else done.push(label) } catch (err) { failed.push(`${label} (${err.message || err})`) }
  }
  const fireToggle = id => { if (!$(id).checked) { $(id).checked = true; $(id).dispatchEvent(new Event('change')) } }
  await step('autoDiscord', 'Discord', () => { if (!$('discordAppId').value) return false; $('discordStart').click() })
  await step('autoHeartrate', 'Heart rate', () => { if (!($('hrProvider').value === 'device' || $('pulsoidToken').value || $('hyperateDevice').value)) return false; $('hrStart').click() })
  await step('autoStats', 'Component stats', () => fireToggle('enableStats'))
  await step('autoNet', 'Network stats', () => fireToggle('enableNet'))
  await step('autoWindow', 'Window activity', () => fireToggle('enableWindow'))
  await step('autoTon', 'Terrors of Nowhere', () => fireToggle('enableTon'))
  await step('autoTikTokFollowers', 'TikTok', () => { if (!$('tiktokUser').value.trim()) return false; api.tiktokFollowersStart($('tiktokUser').value) })
  await step('autoTwitch', 'Twitch', () => $('twitchConnect').click())
  await step('autoKick', 'Kick', () => { if (!$('kickSlug').value.trim()) return false; $('kickConnect').click() })
  await step('autoChatbox', 'Chatbox', () => { if (!composerRunning) $('composerToggle').click() })
  await step('autoDesktopHud', 'Desktop HUD', async () => { const st = await api.hudStatus(); if (!st.running) await api.hudShow(); await refreshDesktopHud() })
  await step('autoConfiguredStart', 'Configured Start apps', () => { if (!$('startApps').value.trim() && !$('startWithVrc').checked) return false; $('startLaunch').click() })
  // setLive() reports problems (no API key, mic denied) by staying not-live
  // with an error, rather than throwing - check, so the status line is honest.
  await step('autoAssistant', 'Voice assistant', async () => { const c = ensureJarvisAssistant(); if (!c.live) await c.setLive(true); if (!c.live) throw new Error(c.error || 'could not start listening') })
  await step('autoStt', 'Speech-to-Text', async () => { const c = ensureDesktopStt(); if (!c.live) await c.setLive(true); if (!c.live) throw new Error(c.error || 'could not start listening') })
  await step('autoOcr', 'OCR screen translate', async () => { const c = ensureOcrTranslate(); if (!c.enabled) { await c.configure(await saveOcrConfig()); const s = await c.start(); if (!s.enabled) throw new Error(s.error || 'could not start') } })
  setText('autoStartOut', [done.length ? '✓ Auto-started: ' + done.join(', ') : '', failed.length ? '✗ Not started: ' + failed.join(', ') : ''].filter(Boolean).join('  ·  '))
}

async function init () {
  await loadAudioDevices()

  // Restore sidebar button order (Issue #2). Uses a placeholder approach so
  // non-navbtn elements (labels, clock, brand) keep their original DOM positions.
  // The saved order is applied inside each heading's group only: refilling slots
  // across the whole sidebar used to leave buttons under headings that didn't
  // describe them (and older saves from before a regrouping still would).
  const savedSidebarOrder = await api.getSetting('sidebarOrder', null)
  if (Array.isArray(savedSidebarOrder) && savedSidebarOrder.length) {
    const sidebar = document.querySelector('.sidebar')
    const allBtns = [...sidebar.querySelectorAll('.navbtn[data-tab]')]
    const mergedOrder = mergeSidebarOrder(savedSidebarOrder, allBtns.map(b => b.dataset.tab))
    if (mergedOrder.join('|') !== savedSidebarOrder.join('|')) api.saveSetting('sidebarOrder', mergedOrder)
    const groupKeys = []; const groups = new Map()
    for (const btn of allBtns) {
      const key = sidebarGroupOf(btn)
      if (!groups.has(key)) { groups.set(key, []); groupKeys.push(key) }
      groups.get(key).push(btn.dataset.tab)
    }
    const byTab = new Map(allBtns.map(b => [b.dataset.tab, b]))
    const sorted = orderWithinGroups(groupKeys.map(k => groups.get(k)), mergedOrder).flat().map(tab => byTab.get(tab))
    // Replace each navbtn slot with a comment placeholder, then swap in sorted buttons.
    const placeholders = allBtns.map(btn => { const ph = document.createComment('nb'); btn.replaceWith(ph); return ph })
    placeholders.forEach((ph, i) => ph.replaceWith(sorted[i]))
  }

  // restore settings
  $('portInput').value = await api.getSetting('oscPort', 9000); setOscPort(getSendPort())
  $('receiverPortInput').value = await api.getSetting('receiverPort', 9001)
  $('oscReceiveNetwork').value = await api.getSetting('oscReceiveNetwork', 'auto')
  setOscReceiveNetwork($('oscReceiveNetwork').value)
  const savedExtraOscTargets = await api.getSetting('extraOscTargets', [])
  $('extraOscTargets').value = oscTargetsToText(savedExtraOscTargets)
  await applyExtraOscTargets(savedExtraOscTargets)
  setText('extraOscTargetsOut', savedExtraOscTargets.length ? tl('Mirroring OSC to {n} extra target(s).', { n: savedExtraOscTargets.length }) : tl('Only the primary OSC send port is used.'))
  const savedExtraOscReceivers = await api.getSetting('extraOscReceivers', [])
  $('extraOscReceivers').value = oscPortsToText(savedExtraOscReceivers)
  setExtraOscReceiverPorts(savedExtraOscReceivers)
  setText('extraOscReceiversOut', savedExtraOscReceivers.length ? tl('Listening on {n} extra receive port(s).', { n: savedExtraOscReceivers.length }) : tl('Only the primary receive port is used.'))
  $('enableReceive').checked = await api.getSetting('receiveEnabled', false)
  await restoreRealisticLeash()
  await restoreOscDigitalClock()
  await restoreOscQr()
  await restoreShazamOsc()
  for (const name of ['gain', 'lowBoost', 'bassBoost', 'midBoost', 'trebleBoost']) {
    const def = { gain: 2.0, lowBoost: 2.6, bassBoost: 3.0, midBoost: 2.0, trebleBoost: 3.4 }[name]
    const v = await api.getSetting(name, def); $(name + 'Slider').value = v; setText(name + 'Value', v)
  }
  katEnabled = await api.getSetting('katNowPlayingEnabled', false); $('enableKatNowPlaying').checked = katEnabled
  const savedKatSyncParams = await api.getSetting('katSyncParams', 0)
  if ([0, 4, 8, 16].includes(savedKatSyncParams)) {
    $('katSyncParamsMode').value = String(savedKatSyncParams)
  } else {
    $('katSyncParamsMode').value = 'custom'
    $('katSyncParamsCustom').value = savedKatSyncParams
    $('katSyncParamsCustom').style.display = ''
  }
  $('nowPlayingBarStyle').value = await api.getSetting('nowPlayingBarStyle', 'bars')
  initNowPlayingSources()
  chatboxNpEnabled = await api.getSetting('chatboxNowPlayingEnabled', false); $('enableChatboxNowPlaying').checked = chatboxNpEnabled

  const avatarScalingEnabled = await api.getSetting('avatarScalingEnabled', false)
  $('avatarScalingEnable').checked = avatarScalingEnabled
  const asSafety = await api.getSetting('avatarScalingSafety', true)
  $('avatarScalingSafety').checked = asSafety
  $('avatarScalingSaveWorlds').checked = await api.getSetting('avatarScalingSaveWorlds', false)
  const asSmoothing = await api.getSetting('avatarScalingSmoothing', 50)
  $('avatarScalingSmoothing').value = asSmoothing
  setText('avatarScalingSmoothingVal', asSmoothing)
  const asScale = await api.getSetting('avatarScalingScale', 1)
  $('avatarScalingSlider').value = avatarScaleToSlider(asScale)
  $('avatarScalingValue').value = formatAvatarScale(asScale)
  const savedHotkeys = await api.getSetting('avatarScalingHotkeys', { keyUp: null, keyDown: null })
  avatarScalingHotkeys.keyUp = savedHotkeys.keyUp
  avatarScalingHotkeys.keyDown = savedHotkeys.keyDown
  if (savedHotkeys.keyUp) $('avatarScalingKeyUp').textContent = vkName(savedHotkeys.keyUp)
  if (savedHotkeys.keyDown) $('avatarScalingKeyDown').textContent = vkName(savedHotkeys.keyDown)
  $('presetsText').value = await api.getSetting('presets', DEFAULT_PRESETS.join('\n'))
  composer.setPresets($('presetsText').value.split('\n'))
  composer.setRotationPosition(await api.getSetting('rotationPos', 'top'))
  $('rotationPos').value = composer.rotationPosition
  $('rotateInterval').value = await api.getSetting('rotateInterval', 4000)
  composer.setClockFormat(await api.getSetting('chatClockFormat', 'auto'))
  $('chatClockFormat').value = composer.clockFormat
  buildModeGrid(await api.getSetting('chatModes', null))
  updatePreview()
  chatHistory = await api.getSetting('chatHistory', [])
  renderChatHistory()
  updateHoldStatus()

  // restore + auto-start the stat pollers that were left enabled
  if (await api.getSetting('statsEnabled', false)) { $('enableStats').checked = true; setPill('statsState', true, 'on'); api.statsStart(5000) }
  if (await api.getSetting('netEnabled', false)) { $('enableNet').checked = true; setPill('netState', true, 'on'); api.netStart({ intervalMs: 5000 }) }
  if (await api.getSetting('windowEnabled', false)) { $('enableWindow').checked = true; setPill('winState', true, 'on'); api.windowStart() }
  if (await api.getSetting('vrEnabled', false)) { $('enableVr').checked = true; api.vrStart() }
  { const wt = await api.getSetting('windowShowTitle', false); $('winShowTitle').checked = wt; composer.setWindowShowTitle(wt) }
  if ($('tonPort')) $('tonPort').value = await api.getSetting('tonPort', 11398)
  if (await api.getSetting('tonEnabled', false)) { $('enableTon').checked = true; setPill('tonState', true, 'on'); tonStarted = true; api.tonStart({ port: tonPortVal() }) }
  $('tiktokUser').value = await api.getSetting('tiktokUser', '')
  $('tiktokSignKey').value = await api.getSetting('tiktokSignKey', '')
  $('kickSlug').value = await api.getSetting('kickSlug', '')
  let tw = await api.getSetting('oauth.twitch', null)
  if (!tw) {
    tw = await api.getSetting('twitch', {})
    if (Object.keys(tw).length) await api.saveSetting('oauth.twitch', tw)
  }
  $('twitchLogin').value = tw.login || ''
  $('twitchClientId').value = tw.clientId || DEFAULT_TWITCH_CLIENT_ID
  $('twitchClientSecret').value = tw.clientSecret || ''
  $('twitchToken').value = tw.token || ''
  twitchRefreshToken = tw.refreshToken || ''
  twitchServerManaged = !!tw.serverManaged
  setTwitchTokenState()
  await refreshTwitchCloudUi()
  await restoreTwitchInteractive(true)
  try {
    const rdir = await api.oauthTwitchRedirect()
    if ($('docsTwitchRedirect')) $('docsTwitchRedirect').textContent = rdir
    if ($('oauthTwitchRedirect') && !twitchServerManaged) $('oauthTwitchRedirect').textContent = rdir
  } catch (_) {}
  $('pulsoidToken').value = await api.getSetting('pulsoidToken', '')
  $('hrProvider').value = await api.getSetting('hrProvider', 'pulsoid')
  const hy = await api.getSetting('hyperate', {})
  $('hyperateKey').value = hy.apiKey || ''
  $('hyperateDevice').value = hy.deviceId || ''
  const bridge = await api.getSetting('hrDeviceBridge', {})
  $('hrBridgePort').value = bridge.port || 7392
  $('hrRelayPulsoid').checked = !!bridge.relayToPulsoid
  $('hrRelayToken').value = bridge.relayToken || ''
  $('hrBleAutoReconnect').checked = await api.getSetting('hrBleAutoReconnect', true)
  const gmansAutomatic = await api.getSetting('hrGmansAutomatic', { enabled: false, intervalMinutes: 5 })
  $('hrGmansAutomatic').checked = !!gmansAutomatic.enabled
  $('hrGmansAutoInterval').value = Math.max(1, Math.min(255, Number(gmansAutomatic.intervalMinutes) || 5))
  $('hrGmansBackgroundWake').checked = await api.getSetting('hrGmansBackgroundWake', false)
  const hrProfiles = await api.getSetting('hrOscProfiles', { vrcosc: true, bekoLegacy: false, heartEchoes: true, akaryu: true, akaryuMaxBpm: 200 })
  $('hrOscVrcosc').checked = hrProfiles.vrcosc !== false
  $('hrOscBekoLegacy').checked = hrProfiles.bekoLegacy === true
  $('hrOscHeartEchoes').checked = hrProfiles.heartEchoes !== false
  $('hrOscAkaryu').checked = hrProfiles.akaryu !== false
  $('hrOscAkaryuMax').value = Math.max(40, Math.min(255, Number(hrProfiles.akaryuMaxBpm) || 200))
  $('hrBridgeEndpoint').textContent = `http://127.0.0.1:${$('hrBridgePort').value}/heart-rate`
  syncHrFields()
  refreshBleRememberedDevices()
  try { renderHrSessions(await api.hrSessions()) } catch (_) {}
  const dc = await api.getSetting('discord', {})
  discordAccessToken = dc.accessToken || ''
  // Refresh the read-only Discord Application ID from kitsunexus-server.
  // Never trust an older value persisted in the local settings file.
  DEFAULT_DISCORD_APP_ID = await api.discordAppId()
  if (dc.clientId !== DEFAULT_DISCORD_APP_ID) {
    dc.clientId = DEFAULT_DISCORD_APP_ID
    await api.saveSetting('discord', dc) // persist so it sticks + auto-start uses it
  }
  $('discordAppId').value = DEFAULT_DISCORD_APP_ID
  $('discordSecret').value = dc.clientSecret || ''
  $('discordRP').checked = dc.enableRichPresence !== false
  $('discordVoice').checked = !!dc.enableVoice
  $('discordVoiceOsc').checked = dc.sendVoiceStateOsc !== false
  $('discordMuteOsc').checked = dc.sendMuteDeafenOsc !== false
  $('discordVrcStatus').value = dc.vrcStatus || 'active'
  $('discordShowWorld').checked = dc.showWorld !== false
  $('discordVrcProfile').value = dc.vrcProfileUrl || ''
  $('discordShowHr').checked = dc.showHeartRate !== false
  $('discordShowNp').checked = dc.showNowPlaying !== false
  try { const w = await api.vrcGet(); if (w && w.inWorld && w.worldName) setText('discordWorldOut', tl('World: {name}', { name: w.worldName })) } catch (_) {}

  // Auto-AFK restore
  const af = await api.getSetting('afk', {})
  $('afkEnable').checked = !!af.enabled
  $('afkThreshold').value = af.thresholdSec || 120
  $('afkToChatbox').checked = af.toChatbox !== false
  $('afkMessage').value = af.message || '💤 AFK since {time} ({mins}m)'
  $('afkBackMessage').value = af.backMessage || '👋 Back!'
  if (af.enabled) api.afkStart({ thresholdSec: af.thresholdSec || 120 })

  // Photo auto-upload starts in the main process (photoUploader); its card loads its own state.

  // Screenshot Metadata restore (main process already started the watcher at
  // launch if this was enabled - just reflect the checkbox state here)
  const smEnabled = await api.getSetting('screenshotMetadata', false)
  if ($('screenshotMetaEnable')) {
    $('screenshotMetaEnable').checked = !!smEnabled
    if (smEnabled) setText('screenshotMetaOut', tl('Watching for new VRChat photos…'))
  }

  // Configured Start + presets + server status
  $('startApps').value = await api.getSetting('startApps', '')
  $('startWithVrc').checked = await api.getSetting('startWithVrc', false)
  $('autoRejoin').checked = await api.getSetting('autoRejoin', false)
  loadStatusPresets()
  loadBioPresets()
  loadOnlineCount()

  // VRChat account restore
  $('vrcUser').value = await api.getSetting('vrcUser', '')
  const vrcLoggedIn = await api.vrchatIsLoggedIn()
  const vrcAuto = await api.getSetting('vrcAutoStatus', false)
  $('vrcAutoStatus').checked = !!vrcAuto
  $('discordVrcStatus').disabled = !!vrcAuto
  if (vrcLoggedIn) { setAcctState(true, 'Session restored'); if (vrcAuto) api.vrchatAutoStatus(true); loadRightbar(); loadNotifications() } else setAcctState(false, 'Not logged in')

  // Weather restore
  const wx = await api.getSetting('weather', {})
  $('weatherCity').value = wx.city || ''
  $('weatherUnits').value = wx.units || 'celsius'
  $('weatherEnable').checked = !!wx.enabled
  if (wx.enabled && wx.city) { setPill('weatherState', true, 'on'); api.weatherStart({ city: wx.city, units: wx.units }) }

  // Discord bot + OSC Apps controls restore
  $('botToken').value = await api.getSetting('discordBotToken', '')
  const bcfg = await api.getSetting('discordBot', {})
  $('botUserId').value = bcfg.userId || ''
  $('botAppId').value = bcfg.appId || ''
  $('botMode').value = await api.getSetting('discordBotMode', 'own')
  syncBotModeUI()
  // Left blank = use the official NekoSuneVR-hosted backend (main.js falls
  // back to DEFAULT_NEKOSUNE_BACKEND_URL); only self-hosters need to fill this in.
  $('nekosuneBackendUrl').value = await api.getSetting('nekosuneBackendUrl', '')
  refreshDiscordIdentityStatus()
  $('spotiOscEnable').checked = await api.getSetting('spotiOscEnable', false)
  $('discordOscEnable').checked = await api.getSetting('discordOscEnable', false)
  $('spotiJamUrl').value = await api.getSetting('oscApps.spotiJamUrl', '')
  sendParam(DISCORD_OSC_METADATA, $('discordOscEnable').checked, 'bool')
  sendParam(SPOTI_OSC_METADATA, $('spotiOscEnable').checked, 'bool')
  sendParam('/avatar/parameters/SpotiOSC/Enabled', $('spotiOscEnable').checked, 'bool')
  setPill('discordOscState', $('discordOscEnable').checked, $('discordOscEnable').checked ? 'waiting' : 'off', 'off')
  setPill('spotiOscState', $('spotiOscEnable').checked, 'on', 'off')
  if ($('spotiOscEnable').checked) refreshNowPlaying()

  // Friend Den + Event Scout restore
  trackedGroups = await api.getSetting('eventGroups', [])
  $('friendAuto').checked = await api.getSetting('friendAuto', true)
  syncFriendAuto()

  // Auto-Greeter restore
  const gr = await api.getSetting('greeter', {})
  $('greeterEnable').checked = !!gr.enabled
  $('greeterMode').value = gr.mode || 'all'
  $('greeterAllow').value = (gr.allow || []).join(', ')
  if (gr.enabled) api.greeterSet(gr)

  await setupAiProviders()
  await setupTranslator()
  $('liveTypingTranslate').checked = await api.getSetting('liveTypingTranslate', false)
  $('overlayStyleSelect').value = await api.getSetting('overlayStyle', 'default')
  $('overlayBgSelect').value = await api.getSetting('overlayBoxBg', 'solid')
  { const ea = await api.getSetting('essAudioReactive', false); essAudioReactive = ea; if ($('essAudio')) $('essAudio').checked = ea }

  if ($('enableReceive').checked) startOscReceiver(getRecvPort(), (a, args) => logLine(`IN  ${a} ${args.join(',')}`))
  if (katEnabled) startKat()
  if (avatarScalingEnabled) startAvatarScaling()
  try { await refreshOverlayUi() } catch (_) {}

  // ---- Startup / auto-start ----
  const as = await api.getSetting('autostart', {})
  const AUTO_IDS = ['autoMinimized', 'autoDiscord', 'autoHeartrate', 'autoStats', 'autoNet', 'autoWindow', 'autoTon', 'autoTikTokFollowers', 'autoTwitch', 'autoKick',
    'autoChatbox', 'autoDesktopHud', 'autoAssistant', 'autoStt', 'autoOcr', 'autoConfiguredStart']
  AUTO_IDS.forEach(id => { $(id).checked = !!as[id] })
  $('autoDelay').value = Math.max(0, Math.min(120, Number(as.autoDelay) || 0))
  try { $('autoLaunch').checked = await api.getLaunchOnLogin() } catch (_) {}

  const saveAutostart = () => {
    const out = {}
    AUTO_IDS.forEach(id => { out[id] = $(id).checked })
    out.autoDelay = Math.max(0, Math.min(120, Number($('autoDelay').value) || 0))
    api.saveSetting('autostart', out)
  }
  AUTO_IDS.forEach(id => $(id).addEventListener('change', saveAutostart))
  $('autoDelay').addEventListener('change', saveAutostart)
  $('autoLaunch').addEventListener('change', e => api.setLaunchOnLogin(e.target.checked))

  // Drive the existing controls so saved tokens/IDs are reused (no manual clicks).
  // Runs in the background (after the optional delay) and reports what
  // actually started, so it's visible whether auto-start worked.
  runAutoStart(as).catch(err => setText('autoStartOut', tl('Auto-start error: {error}', { error: err.message || err })))

  refreshNowPlaying()
}

// ---- AI provider pickers (IntelliChat + Jarvis own/backup) ----
// One reusable picker: providers grouped by cost tier, "get a free key" link,
// models loaded from the provider (OpenRouter's free models flagged), and a
// connection test. Element ids are `${prefix}Provider`, `${prefix}BaseUrl`,
// `${prefix}Model`, `${prefix}Key` - the IntelliChat picker keeps the old
// aiProvider/aiBaseUrl/aiModel/aiKey ids other features read.
let aiProviderCatalog = null
let aiTierLabels = null
async function aiCatalog () {
  if (!aiProviderCatalog) {
    aiProviderCatalog = await api.aiProviders()
    aiTierLabels = await api.aiTiers().catch(() => ({}))
  }
  return aiProviderCatalog
}
async function mountAiPicker (container, prefix, onChange) {
  const providers = await aiCatalog()
  const box = typeof container === 'string' ? $(container) : container
  const order = ['free', 'free-key', 'local', 'gateway', 'paid', 'custom']
  const groups = order.map(tier => {
    const items = Object.entries(providers).filter(([, p]) => (p.tier || 'custom') === tier)
    if (!items.length) return ''
    return `<optgroup label="${esc(aiTierLabels[tier] || tier)}">${items.map(([k, p]) => `<option value="${esc(k)}">${esc(p.label)}</option>`).join('')}</optgroup>`
  }).join('')
  box.innerHTML = `
    <label>Provider</label>
    <select id="${prefix}Provider">${groups}</select>
    <div class="muted" id="${prefix}Note" style="font-size:.75rem;margin-top:4px"></div>
    <label style="margin-top:8px">Base URL (OpenAI-compatible)</label>
    <input type="text" id="${prefix}BaseUrl" placeholder="https://…/v1" />
    <div class="grid cols-2" style="margin-top:8px">
      <div><label>Model</label><input type="text" id="${prefix}Model" list="${prefix}ModelList" placeholder="model id" /><datalist id="${prefix}ModelList"></datalist></div>
      <div><label>API key</label><input type="password" id="${prefix}Key" placeholder="key (blank if not needed)" /></div>
    </div>
    <div class="row" style="margin-top:8px">
      <button class="btn ghost" id="${prefix}LoadModels">Load models</button>
      <label class="switch" style="margin:0"><input type="checkbox" id="${prefix}FreeOnly"> Free models only</label>
      <button class="btn ghost" id="${prefix}Test">Test</button>
    </div>
    <div class="muted" id="${prefix}Out" style="font-size:.75rem;margin-top:4px"></div>`
  const el = id => $(prefix + id)
  let models = []
  const renderNote = () => {
    const p = providers[el('Provider').value] || {}
    const parts = []
    if (p.note) parts.push(esc(p.note))
    if (p.keyUrl) parts.push(`<a href="#" data-keyurl="${esc(p.keyUrl)}">Get a ${p.tier === 'paid' ? '' : 'free '}key ↗</a>`)
    if (p.tier === 'local' || p.tier === 'gateway') parts.push('Runs on your PC / server: start it first.')
    if (!p.needsKey && p.tier !== 'custom') parts.push('No key needed.')
    el('Note').innerHTML = parts.join(' · ')
    el('Note').querySelectorAll('a[data-keyurl]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); api.openExternal(a.dataset.keyurl) }))
    el('BaseUrl').disabled = !!p.locked
    el('Model').disabled = !!p.locked
  }
  const renderModels = () => {
    const list = el('FreeOnly').checked ? models.filter(m => m.free) : models
    el('ModelList').innerHTML = list.slice(0, 500).map(m => `<option value="${esc(m.id)}">${m.free ? '★ free' : ''}${m.name ? ' ' + esc(m.name) : ''}</option>`).join('')
  }
  const get = () => ({ provider: el('Provider').value, baseUrl: el('BaseUrl').value.trim(), model: el('Model').value.trim(), key: el('Key').value.trim() })
  const changed = () => { if (onChange) onChange(get()) }
  el('Provider').addEventListener('change', () => {
    const p = providers[el('Provider').value]
    if (p && el('Provider').value !== 'custom') { el('BaseUrl').value = p.baseUrl; el('Model').value = p.model }
    models = []; renderModels(); renderNote(); setText(prefix + 'Out', ''); changed()
  })
  ;['BaseUrl', 'Model', 'Key'].forEach(id => el(id).addEventListener('change', changed))
  el('FreeOnly').addEventListener('change', renderModels)
  el('LoadModels').addEventListener('click', async () => {
    setText(prefix + 'Out', tl('Loading models…'))
    const r = await api.aiListModels(get()).catch(err => ({ ok: false, error: err.message }))
    if (!r.ok) { setText(prefix + 'Out', tl('Could not load models: ') + r.error); return }
    models = r.models
    const free = models.filter(m => m.free).length
    renderModels()
    setText(prefix + 'Out', free ? tl('{n} models ({free} free ★) - pick one in the Model box.', { n: models.length, free }) : tl('{n} models - pick one in the Model box.', { n: models.length }))
  })
  el('Test').addEventListener('click', async () => {
    setText(prefix + 'Out', tl('Testing…'))
    const r = await api.aiTest(get()).catch(err => ({ ok: false, error: err.message }))
    setText(prefix + 'Out', r.ok ? tl('✅ Works ({ms} ms): "{reply}"', { ms: r.ms, reply: r.reply }) : `❌ ${r.error}`)
  })
  return {
    get,
    set (cfg = {}) {
      const key = cfg.provider && providers[cfg.provider] ? cfg.provider : 'pollinations'
      el('Provider').value = key
      el('BaseUrl').value = cfg.baseUrl || providers[key].baseUrl || ''
      el('Model').value = cfg.model || providers[key].model || ''
      el('Key').value = cfg.key || ''
      renderNote()
    }
  }
}

async function setupAiProviders () {
  const main = await mountAiPicker('aiPickerMain', 'ai', cfg => api.saveSetting('ai', cfg))
  const providers = await aiCatalog()
  main.set(await api.getSetting('ai', { provider: 'openai', baseUrl: providers.openai.baseUrl, model: providers.openai.model, key: '' }))
  await setupAssistantAi()
}
async function saveAi () {
  await api.saveSetting('ai', { provider: $('aiProvider').value, baseUrl: $('aiBaseUrl').value, model: $('aiModel').value, key: $('aiKey').value })
}

// Jarvis: same AI as IntelliChat, or its own; plus an optional backup that
// main tries when the first fails (assistantAiConfigs in main.js).
async function setupAssistantAi () {
  const saved = await api.getSetting('assistantAi', {})
  const state = { mode: saved.mode === 'own' ? 'own' : 'shared', primary: saved.primary || {}, backup: saved.backup || {} }
  const save = () => api.saveSetting('assistantAi', state)
  const own = await mountAiPicker('aiPickerAssistant', 'asstAi', cfg => { state.primary = cfg; save() })
  const backup = await mountAiPicker('aiPickerBackup', 'asstAiBk', cfg => { state.backup = { ...cfg, enabled: $('assistantAiBackupEnable').checked }; save() })
  own.set(state.primary.provider ? state.primary : { provider: 'groq' })
  backup.set(state.backup.provider ? state.backup : { provider: 'pollinations' })
  $('assistantAiMode').value = state.mode
  $('assistantAiBackupEnable').checked = !!state.backup.enabled
  const show = () => {
    $('aiPickerAssistant').style.display = state.mode === 'own' ? '' : 'none'
    $('aiPickerBackup').style.display = $('assistantAiBackupEnable').checked ? '' : 'none'
  }
  show()
  $('assistantAiMode').addEventListener('change', () => { state.mode = $('assistantAiMode').value; if (state.mode === 'own') state.primary = own.get(); show(); save() })
  $('assistantAiBackupEnable').addEventListener('change', () => { state.backup = { ...backup.get(), enabled: $('assistantAiBackupEnable').checked }; show(); save() })
}

const TRANSLATOR_ROWS = {
  libretranslate_custom: ['translatorEndpointRow', 'translatorKeyRow'],
  libretranslate_com: ['translatorKeyRow'],
  lingva: ['translatorEndpointRow'],
  apertium: ['translatorEndpointRow'],
  yandex: ['translatorKeyRow'],
  deepl: ['translatorKeyRow', 'translatorDeeplTypeRow'],
  google: ['translatorKeyRow'],
  microsoft: ['translatorKeyRow', 'translatorRegionRow'],
  amazon: ['translatorKeyRow', 'translatorSecretRow', 'translatorRegionRow'],
  papago: ['translatorKeyRow', 'translatorSecretRow'],
  baidu: ['translatorKeyRow', 'translatorSecretRow'],
  lara: ['translatorKeyRow', 'translatorSecretRow'],
  ai: ['translatorAiRow']
}
// Providers with two credentials: what their sites call the first (API key box) and second one.
const TRANSLATOR_CREDENTIALS = {
  amazon: ['Access key ID', 'Secret access key'],
  papago: ['Client ID', 'Client Secret'],
  baidu: ['APP ID', 'Secret key'],
  lara: ['Access Key ID', 'Access Key Secret']
}
const TRANSLATOR_REGION_HINTS = {
  microsoft: "(the Translator resource's location, e.g. westeurope; blank for global)",
  amazon: '(e.g. eu-west-1; blank = us-east-1)'
}
const TRANSLATOR_NOTES = {
  amazon: 'AWS console → IAM: create a user that may only use "translate:TranslateText" (plus "comprehend:DetectDominantLanguage" for auto-detect) and make an access key for it. Don\'t use your root account\'s key.',
  papago: 'Naver Cloud Platform → AI·Application → Papago Translation. Very good for Korean and Japanese; covers 13 languages.',
  baidu: 'fanyi-api.baidu.com → general text translation. Sign-up needs a Chinese Baidu account.',
  lara: 'laratranslate.com → API credentials. From the makers of ModernMT, which it replaces.',
  google_free: 'Free, no key. Rate-limited after bursts; KitsuNexus then falls back to the other free services automatically.',
  mymemory: 'Free, no key (about 5,000 characters a day). The language is detected first, since MyMemory itself cannot auto-detect.',
  deepl: 'Free key: 500,000 characters/month (keys ending in ":fx"). Best quality for European languages.',
  microsoft: 'Free tier (F0): 2 million characters/month. Azure portal → create a Translator resource → Keys and Endpoint.',
  google: 'Google Cloud Translation API key (free tier: 500,000 characters/month).',
  ai: 'Translates with your AI provider; good with slang and names.',
  libretranslate_com: 'Paid key from libretranslate.com.',
  libretranslate_custom: 'Your own LibreTranslate server (e.g. docker run -p 5000:5000 libretranslate/libretranslate).',
  lingva: 'Your own Lingva server (a private Google Translate front-end).',
  apertium: 'Free, no key, open source (apertium.org). Only some language pairs - with English: Spanish, Catalan, Galician, Esperanto, Basque, Welsh, Serbo-Croatian, Icelandic, Macedonian. Leave the URL as is, or point it at your own APy server (docker, port 2737).',
  yandex: 'Yandex Cloud Translate: create a service account with the ai.translate.user role and an API key for it (console.yandex.cloud). Strong for Russian and Eastern European languages.'
}
function updateTranslatorRows () {
  const provider = $('translatorProvider').value
  const visible = new Set(TRANSLATOR_ROWS[provider] || [])
  ;['translatorEndpointRow', 'translatorKeyRow', 'translatorSecretRow', 'translatorDeeplTypeRow', 'translatorRegionRow', 'translatorAiRow'].forEach(id => {
    if ($(id)) $(id).style.display = visible.has(id) ? '' : 'none'
  })
  const names = TRANSLATOR_CREDENTIALS[provider]
  $('translatorApiKey').placeholder = names ? names[0] : 'key'
  $('translatorApiSecret').placeholder = names ? names[1] : 'secret'
  setText('translatorSecretLabel', names ? names[1] : 'Secret')
  setText('translatorRegionHint', TRANSLATOR_REGION_HINTS[provider] || '')
  setText('translatorProviderNote', TRANSLATOR_NOTES[provider] || '')
}
async function setupTranslator () {
  const providers = await api.translateProviders()
  const tiers = await api.translateTiers().catch(() => ({}))
  const providerSel = $('translatorProvider')
  providerSel.innerHTML = ''
  for (const tier of ['free', 'free-key', 'paid', 'selfhost']) {
    const items = Object.entries(providers).filter(([, p]) => (p.tier || 'free') === tier)
    if (!items.length) continue
    const g = document.createElement('optgroup'); g.label = tiers[tier] || tier
    items.forEach(([key, p]) => g.appendChild(new Option(p.label, key)))
    providerSel.appendChild(g)
  }
  const sourceSel = $('translatorSource')
  const targetSel = $('translatorTarget')
  LANGUAGES.forEach(({ code, name }) => {
    sourceSel.appendChild(new Option(name, code))
    targetSel.appendChild(new Option(name, code))
    ;['translatorTarget2', 'translatorTarget3', 'liveTypingLang'].forEach(id => $(id).appendChild(new Option(name, code)))
  })

  const saved = await api.getSetting('translator', {
    provider: 'google_free', endpoint: '', apiKey: '', apiType: 'auto', region: '',
    sourceLang: 'auto', targetLang: 'en', useAiGrammarFix: false
  })
  $('translatorProvider').value = providers[saved.provider] ? saved.provider : 'google_free'
  $('translatorEndpoint').value = saved.endpoint || providers[$('translatorProvider').value]?.endpoint || ''
  $('translatorApiKey').value = saved.apiKey || ''
  $('translatorApiSecret').value = saved.apiSecret || ''
  $('translatorDeeplType').value = saved.apiType || 'auto'
  if ($('translatorRegion')) $('translatorRegion').value = saved.region || ''
  $('translatorSource').value = saved.sourceLang || 'auto'
  $('translatorTarget').value = $('liveTypingLang').value = saved.targetLang || 'en'
  const also = Array.isArray(saved.alsoTo) ? saved.alsoTo : []
  $('translatorTarget2').value = also[0] || ''; $('translatorTarget3').value = also[1] || ''
  // The same setting, reachable while typing.
  $('liveTypingLang').addEventListener('change', () => { $('translatorTarget').value = $('liveTypingLang').value; saveTranslator() })
  $('translatorAiGrammarFix').checked = !!saved.useAiGrammarFix
  updateTranslatorRows()

  $('translatorProvider').addEventListener('change', async () => {
    const p = providers[$('translatorProvider').value]
    if (p && p.endpoint !== undefined) $('translatorEndpoint').value = p.endpoint || ''
    updateTranslatorRows()
    await saveTranslator()
  })
  ;['translatorEndpoint', 'translatorApiKey', 'translatorApiSecret', 'translatorDeeplType', 'translatorSource', 'translatorTarget', 'translatorTarget2', 'translatorTarget3', 'translatorAiGrammarFix', 'translatorRegion']
    .forEach(id => $(id).addEventListener('change', saveTranslator))
}
async function saveTranslator () {
  $('liveTypingLang').value = $('translatorTarget').value
  await api.saveSetting('translator', {
    provider: $('translatorProvider').value,
    endpoint: $('translatorEndpoint').value,
    apiKey: $('translatorApiKey').value,
    apiSecret: $('translatorApiSecret').value,
    apiType: $('translatorDeeplType').value, region: $('translatorRegion') ? $('translatorRegion').value.trim() : '',
    sourceLang: $('translatorSource').value,
    targetLang: $('translatorTarget').value,
    alsoTo: ['translatorTarget2', 'translatorTarget3'].map(id => $(id).value).filter(Boolean),
    useAiGrammarFix: $('translatorAiGrammarFix').checked
  })
  // Invalidate cached settings so the next translation uses the new values
  _translatorCache = null
}
// Translate text using the saved Translator settings. Falls back to the
// original text on any failure (network, missing key, bad endpoint, ...)
// so a broken translator config never blocks the feature calling this.
// Settings are cached to avoid an IPC round-trip on every keystroke.
let _translatorCache = null
let _translatorCacheTime = 0
const TRANSLATOR_CACHE_TTL = 5000 // refresh settings at most every 5 s

// Auto-translate for OCR / speech-to-text: always auto-detects the language,
// translates into the feature's own target, returns '' when the text is
// already in that language (nothing to translate), and can show the result
// on the desktop / VR HUD.
async function autoTranslate (text, { target = 'en', overlay = false, source = '' } = {}) {
  const t = (await api.getSetting('translator', null)) || {}
  const provider = t.provider || 'google_free'
  try {
    const r = await api.translate({
      provider,
      endpoint: t.endpoint,
      apiKey: t.apiKey,
      apiSecret: t.apiSecret,
      apiType: t.apiType,
      region: t.region,
      source: 'auto',
      target,
      aiSettings: provider === 'ai' ? { baseUrl: $('aiBaseUrl').value, apiKey: $('aiKey').value, model: $('aiModel').value } : null,
      text
    })
    if (!r || r.sameLanguage) return ''
    const out = String(r.translatedText || '').trim()
    if (!out || out === String(text).trim()) return ''
    if (overlay) api.hudTranslation({ source, from: r.detectedSourceLang || '', to: target, original: text, text: out }).catch(() => {})
    return out
  } catch (err) {
    console.warn('auto-translate:', err.message)
    return ''
  }
}
async function translateWithSettings (text) {
  const now = Date.now()
  if (!_translatorCache || (now - _translatorCacheTime) > TRANSLATOR_CACHE_TTL) {
    _translatorCache = await api.getSetting('translator', null)
    _translatorCacheTime = now
  }
  const t = _translatorCache
  if (!t || !t.provider) return text
  const one = async target => {
    const result = await api.translate({
      provider: t.provider,
      endpoint: t.endpoint,
      apiKey: t.apiKey,
      apiSecret: t.apiSecret,
      apiType: t.apiType,
      region: t.region,
      source: t.sourceLang,
      target,
      useAiGrammarFix: t.useAiGrammarFix,
      aiSettings: (t.useAiGrammarFix || t.provider === 'ai') ? { baseUrl: $('aiBaseUrl').value, apiKey: $('aiKey').value, model: $('aiModel').value } : null,
      text
    })
    return String(result?.translatedText || '').trim()
  }
  // Several languages go out as "Hello / Bonjour / Hallo". One that fails is left out.
  const targets = [...new Set([t.targetLang, ...(Array.isArray(t.alsoTo) ? t.alsoTo : [])])]
  const done = await Promise.allSettled(targets.map(one))
  const lines = [...new Set(done.filter(r => r.status === 'fulfilled' && r.value).map(r => r.value))]
  return lines.join(' / ') || text
}

/* ---------------- text-to-speech ---------------- */
// One entry per engine: its settings row element (null if it has none, e.g.
// TikTok needs no config here) and a map of { ttsSpeak() opt name -> element
// id }. Driven generically so adding an engine only means adding one entry
// here (+ the matching HTML row + the ttsProviders.js function) instead of
// touching load/save/build-options logic in four different places.
const TTS_ENGINE_FIELDS = {
  sapi: { row: 'ttsSapiRow', fields: { voice: 'ttsSapiVoice', rate: 'ttsSapiRate' } },
  tiktok: { row: 'ttsTiktokRow', fields: { voice: 'ttsTiktokVoice', proxyUrl: 'ttsTiktokProxy' } },
  elevenlabs: { row: 'ttsElevenRow', fields: { apiKey: 'ttsElevenKey', voiceId: 'ttsElevenVoiceId' } },
  openai: { row: 'ttsOpenaiRow', fields: { apiKey: 'ttsOpenaiKey', model: 'ttsOpenaiModel', voice: 'ttsOpenaiVoice' } },
  google: { row: 'ttsGoogleRow', fields: { apiKey: 'ttsGoogleKey', languageCode: 'ttsGoogleLang', voiceName: 'ttsGoogleVoice' } },
  azure: { row: 'ttsAzureRow', fields: { apiKey: 'ttsAzureKey', region: 'ttsAzureRegion', voiceName: 'ttsAzureVoice' } },
  polly: { row: 'ttsPollyRow', fields: { accessKeyId: 'ttsPollyAccessKey', secretAccessKey: 'ttsPollySecretKey', region: 'ttsPollyRegion', voiceId: 'ttsPollyVoiceId', engine: 'ttsPollyEngine' } },
  ibmwatson: { row: 'ttsIbmRow', fields: { apiKey: 'ttsIbmKey', region: 'ttsIbmRegion', instanceId: 'ttsIbmInstance', voice: 'ttsIbmVoice' } },
  deepgram: { row: 'ttsDeepgramRow', fields: { apiKey: 'ttsDeepgramKey', model: 'ttsDeepgramModel' } },
  voiceforge: { row: 'ttsVoiceforgeRow', fields: { apiKey: 'ttsVoiceforgeKey', voice: 'ttsVoiceforgeVoice' } },
  uberduck: { row: 'ttsUberduckRow', fields: { apiKey: 'ttsUberduckKey', apiSecret: 'ttsUberduckSecret', voiceId: 'ttsUberduckVoice' } },
  ttsmonster: { row: 'ttsMonsterRow', fields: { apiKey: 'ttsMonsterKey', voiceId: 'ttsMonsterVoice' } },
  glados: { row: 'ttsGladosRow', fields: { endpoint: 'ttsGladosEndpoint' } },
  moonbase: { row: 'ttsMoonbaseRow', fields: { endpoint: 'ttsMoonbaseEndpoint', voice: 'ttsMoonbaseVoice' } },
  selfhosted: { row: 'ttsSelfHostedRow', fields: { endpoint: 'ttsSelfHostedEndpoint' } },
  googletranslate: { row: 'ttsGoogleTranslateRow', fields: { languageCode: 'ttsGtLang' } },
  openaicompat: { row: 'ttsOpenaiCompatRow', fields: { baseUrl: 'ttsOcBaseUrl', apiKey: 'ttsOcKey', model: 'ttsOcModel', voice: 'ttsOcVoice', format: 'ttsOcFormat' } }
}
const TTS_NUMERIC_FIELDS = new Set(['ttsSapiRate'])

// More TTS engines (main: ttsProviders.js). Their settings rows are generated
// from this spec at load time (before setupTts reads saved values), instead of
// eight more hand-written blocks in index.html.
const TTS_GENERATED = {
  streamelements: { label: 'StreamElements (Brian etc., free account token)', hint: 'Without a token only already-cached phrases (like "hello") play; new text needs your JWT token: StreamElements dashboard → your account / channel settings → "Show secrets" (free account). 206 voices (Polly, Google, Azure) are listed in the Voice box.', fields: [['apiKey', 'JWT token', 'password'], ['voice', 'Voice', 'text', 'Brian', 'list']] },
  geminitts: { label: 'Google Gemini TTS (free tier key)', hint: 'Free key at aistudio.google.com/apikey. Voices: Kore, Puck, Charon, Fenrir, Aoede, Leda, Orus, Zephyr…', fields: [['apiKey', 'API key', 'password'], ['model', 'Model', 'text', 'gemini-2.5-flash-preview-tts'], ['voice', 'Voice', 'text', 'Kore']] },
  unrealspeech: { label: 'Unreal Speech (free monthly allowance)', hint: 'Free key at unrealspeech.com. Voices: Sierra, Dan, Will, Scarlett, Liv, Amy, Eric, Brian…', fields: [['apiKey', 'API key', 'password'], ['voice', 'Voice', 'text', 'Sierra']] },
  cartesia: { label: 'Cartesia Sonic (cloud)', hint: 'Voice = a voice id copied from play.cartesia.ai.', fields: [['apiKey', 'API key', 'password'], ['voice', 'Voice id', 'text', ''], ['model', 'Model', 'text', 'sonic-2']] },
  fishaudio: { label: 'Fish Audio (cloud)', hint: 'Voice = a model/reference id from fish.audio (blank = default voice).', fields: [['apiKey', 'API key', 'password'], ['voice', 'Voice (reference id)', 'text', ''], ['model', 'Model (optional)', 'text', '']] },
  speechify: { label: 'Speechify (cloud)', hint: 'Voices: george, henry, carly, kristy, oliver…', fields: [['apiKey', 'API key', 'password'], ['voice', 'Voice id', 'text', 'george']] },
  murf: { label: 'Murf AI (cloud)', hint: 'Voice ids look like en-US-natalie, en-UK-hazel…', fields: [['apiKey', 'API key', 'password'], ['voice', 'Voice id', 'text', 'en-US-natalie']] },
  rime: { label: 'Rime (cloud)', hint: 'Key at app.rime.ai. Voices are listed at docs.rime.ai; the language must be one that voice speaks. 1,000 characters at most.', fields: [['apiKey', 'API key', 'password'], ['voice', 'Voice', 'text', 'astra'], ['language', 'Language', 'text', 'en']] },
  inworld: { label: 'Inworld TTS (cloud)', hint: 'Copy the Base64 key from the Inworld Portal exactly as shown. 2,000 characters at most.', fields: [['apiKey', 'API key (Base64)', 'password'], ['voice', 'Voice', 'text', 'Ashley'], ['model', 'Model', 'text', 'inworld-tts-2']] },
  minimax: { label: 'MiniMax Speech (cloud)', hint: 'Key at platform.minimax.io. Voice = a voice id from its voice list.', fields: [['apiKey', 'API key', 'password'], ['voice', 'Voice id', 'text', 'English_expressive_narrator'], ['model', 'Model', 'text', 'speech-2.8-turbo']] },
  sarvam: { label: 'Sarvam Bulbul (cloud, Indian languages)', hint: 'Key at dashboard.sarvam.ai. Language like hi-IN, ta-IN, te-IN, bn-IN, mr-IN, gu-IN, kn-IN, ml-IN, pa-IN or en-IN. 2,500 characters at most.', fields: [['apiKey', 'API key', 'password'], ['voice', 'Voice', 'text', 'shubh'], ['language', 'Language', 'text', 'en-IN'], ['model', 'Model', 'text', 'bulbul:v3']] },
  fishspeech: { label: 'Fish Speech server (self-hosted, voice cloning)', hint: 'Run the API server from github.com/fishaudio/fish-speech (default port 8080). Voice = the id of a reference you added to the server (blank = its default voice).', fields: [['endpoint', 'Server URL', 'text', 'http://localhost:8080'], ['voice', 'Voice (reference id)', 'text', ''], ['apiKey', 'API key (only if you set one)', 'password']] },
  gtts: { label: 'gTTS - Google Translate voice with accents & slow mode (free, no key)', hint: 'The free voice the gTTS Python library uses. Accent picks the Google domain: com = US, co.uk = British, com.au = Australian, ca = Canadian, co.in = Indian, ie = Irish, co.za = South African; com.br / pt for Portuguese, com.mx / es for Spanish, fr / ca for French. Speed: normal or slow.', fields: [['languageCode', 'Language', 'text', 'en', 'list'], ['accent', 'Accent (Google domain)', 'text', 'com', 'list'], ['speed', 'Speed', 'text', 'normal', 'list']] },
  xtts: { label: 'XTTS v2 - xtts-api-server (self-hosted, voice cloning)', hint: 'Run xtts-api-server (github.com/daswer123/xtts-api-server, default port 8020). Speaker = a WAV name in its speakers folder (that is the voice it clones; "female" / "male" come with it) - the box lists them once the server is reachable. Languages: en es fr de it pt pl tr ru nl cs ar zh-cn ja hu ko hi.', fields: [['endpoint', 'Server URL', 'text', 'http://localhost:8020'], ['voice', 'Speaker (WAV name)', 'text', 'female', 'list'], ['language', 'Language', 'text', 'en', 'list']] },
  voicerss: { label: 'VoiceRSS (free key, 350 requests/day)', hint: 'Free key at voicerss.org (350 requests a day). Language like en-us, en-gb, de-de, ja-jp; Voice like Linda, Amy, Mary, John (blank = the language\'s default); Speed -10 … 10.', fields: [['apiKey', 'API key', 'password'], ['languageCode', 'Language', 'text', 'en-us', 'list'], ['voice', 'Voice (optional)', 'text', ''], ['speed', 'Speed (-10 … 10)', 'text', '0']] },
  voicestudio: { label: 'VoiceStudio (self-hosted, voice cloning & design)', hint: 'Run VoiceStudio (github.com/debpalash/VoiceStudio, default port 3900). Voice = one of your VoiceStudio voice profiles (blank = the engine\'s default voice); Engine = omnivoice, voxcpm2, cosyvoice, kittentts, indextts2… (blank = whichever engine is active in VoiceStudio). Both boxes list what your VoiceStudio has once it is reachable. The API key is only needed when VoiceStudio runs on another machine.', fields: [['endpoint', 'Server URL', 'text', 'http://localhost:3900'], ['voice', 'Voice profile', 'text', '', 'list'], ['model', 'Engine (optional)', 'text', '', 'list'], ['language', 'Language (optional, e.g. en)', 'text', ''], ['speed', 'Speed (0.25 – 4)', 'text', '1'], ['apiKey', 'API key (remote only)', 'password']] },
  edgetts: { label: 'Edge TTS voices - openai-edge-tts (self-hosted, 400+ neural voices)', hint: 'Microsoft Edge\'s free neural voices through openai-edge-tts, which you run: docker run -d -p 5050:5050 travisvn/openai-edge-tts:latest. Voice = any Edge voice (en-US-AvaNeural, en-GB-SoniaNeural, ja-JP-NanamiNeural…) - the box lists them all once the server is reachable. API key = the API_KEY it was started with (blank = its default "your_api_key_here"). rvc-python also defaults to port 5050: run one of them on another port (e.g. -p 5055:5050) if you use both.', fields: [['endpoint', 'Server URL', 'text', 'http://localhost:5050'], ['voice', 'Voice', 'text', 'en-US-AvaNeural', 'list'], ['speed', 'Speed (0.25 – 4)', 'text', '1'], ['apiKey', 'API key', 'password']] },
  pipertts_api: { label: 'Piper TTS API - piper-tts-api (self-hosted)', hint: 'github.com/azim-charaniya/piper-tts-api (default port 17100). Voice = a key from its engines/piper_tts.py: en_us, en_gb (en_us_female has a typo in its file path there). To add your own Piper voice, add it to that list and put the .onnx + .onnx.json in its voices folder - or use the "Piper HTTP server" engine, which loads any voice file directly. Length scale: 1 = normal, higher = slower.', fields: [['endpoint', 'Server URL', 'text', 'http://localhost:17100'], ['voice', 'Voice key', 'text', 'en_us', 'list'], ['speakerId', 'Speaker id (multi-speaker voices)', 'text', ''], ['lengthScale', 'Length scale', 'text', '1']] },
  coqui: { label: 'Coqui TTS server (self-hosted, XTTS / VITS)', hint: 'Run "tts-server --model_name …" (default port 5002). Speaker / language only for multi-speaker or multilingual models.', fields: [['endpoint', 'Server URL', 'text', 'http://localhost:5002'], ['voice', 'Speaker id (optional)', 'text', ''], ['language', 'Language id (optional)', 'text', '']] },
  piper: { label: 'Piper HTTP server (self-hosted)', hint: 'Run "python -m piper.http_server -m en_GB-alan-medium" (default port 5000). Fast, light, fully offline.', fields: [['endpoint', 'Server URL', 'text', 'http://localhost:5000'], ['voice', 'Voice (optional)', 'text', '']] },
  marytts: { label: 'MaryTTS (self-hosted)', hint: 'Default port 59125. Locale like en_US / en_GB / de.', fields: [['endpoint', 'Server URL', 'text', 'http://localhost:59125'], ['voice', 'Voice (optional)', 'text', 'cmu-slt-hsmm'], ['language', 'Locale', 'text', 'en_US']] }
}
;(function injectGeneratedTtsRows () {
  const engineSel = $('ttsEngine')
  const anchor = $('ttsSelfHostedRow')
  if (!engineSel || !anchor) return
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1)
  for (const [engine, spec] of Object.entries(TTS_GENERATED)) {
    if (![...engineSel.options].some(o => o.value === engine)) engineSel.appendChild(new Option(spec.label, engine))
    const rowId = `ttsGen${cap(engine)}Row`
    const fields = {}
    const inputs = spec.fields.map(([key, label, type, placeholder, list]) => {
      const id = `ttsGen${cap(engine)}${cap(key)}`
      fields[key] = id
      const dl = list ? ` list="${id}List"` : ''
      return `<div><label>${esc(label)}</label><input type="${type}" id="${id}"${dl} placeholder="${esc(placeholder || '')}" />${list ? `<datalist id="${id}List"></datalist>` : ''}</div>`
    }).join('')
    const row = document.createElement('div')
    row.id = rowId; row.style.marginTop = '8px'; row.style.display = 'none'
    row.innerHTML = `<div class="grid cols-2">${inputs}</div><div class="muted" style="font-size:.72rem;margin-top:4px">${esc(spec.hint)}</div>`
    anchor.parentNode.insertBefore(row, anchor)
    TTS_ENGINE_FIELDS[engine] = { row: rowId, fields }
  }
  // gTTS / XTTS suggestion lists.
  const fillList = (id, values) => { const dl = $(id); if (dl) dl.replaceChildren(...values.map(v => new Option(v, v))) }
  fillList('ttsGenGttsLanguageCodeList', ['en', 'es', 'fr', 'de', 'it', 'pt', 'pt-BR', 'nl', 'pl', 'ru', 'uk', 'tr', 'ja', 'ko', 'zh-CN', 'zh-TW', 'hi', 'ar', 'sv', 'da', 'no', 'fi', 'cs', 'el', 'he', 'id', 'th', 'vi'])
  fillList('ttsGenGttsAccentList', ['com', 'co.uk', 'com.au', 'ca', 'co.in', 'ie', 'co.za', 'com.ng', 'us', 'com.br', 'pt', 'com.mx', 'es', 'fr'])
  fillList('ttsGenGttsSpeedList', ['normal', 'slow'])
  fillList('ttsGenXttsLanguageList', ['en', 'es', 'fr', 'de', 'it', 'pt', 'pl', 'tr', 'ru', 'nl', 'cs', 'ar', 'zh-cn', 'ja', 'hu', 'ko', 'hi'])
  // XTTS speakers come from the server itself (its speakers folder).
  const loadXttsSpeakers = () => {
    const url = ($('ttsGenXttsEndpoint') && $('ttsGenXttsEndpoint').value.trim()) || 'http://localhost:8020'
    api.ttsXttsSpeakers(url).then(r => { if (r && r.ok && r.speakers.length) fillList('ttsGenXttsVoiceList', r.speakers) }).catch(() => {})
  }
  if ($('ttsGenXttsEndpoint')) $('ttsGenXttsEndpoint').addEventListener('change', loadXttsSpeakers)
  fillList('ttsGenPipertts_apiVoiceList', ['en_us', 'en_gb', 'en_us_female'])
  fillList('ttsGenVoicerssLanguageCodeList', ['en-us', 'en-gb', 'en-au', 'en-ca', 'en-in', 'en-ie', 'de-de', 'fr-fr', 'fr-ca', 'es-es', 'es-mx', 'it-it', 'pt-br', 'pt-pt', 'nl-nl', 'pl-pl', 'ru-ru', 'ja-jp', 'ko-kr', 'zh-cn', 'zh-tw', 'sv-se', 'da-dk', 'nb-no', 'fi-fi', 'tr-tr', 'ar-sa', 'hi-in'])
  // Edge voices come from the openai-edge-tts server.
  const loadEdgeVoices = () => {
    const url = ($('ttsGenEdgettsEndpoint') && $('ttsGenEdgettsEndpoint').value.trim()) || 'http://localhost:5050'
    const key = $('ttsGenEdgettsApiKey') ? $('ttsGenEdgettsApiKey').value : ''
    api.ttsEdgeVoices(url, key).then(r => {
      const dl = $('ttsGenEdgettsVoiceList')
      if (dl && r && r.ok && r.voices.length) dl.replaceChildren(...r.voices.map(v => new Option(`${v.language} · ${v.gender}`, v.name)))
    }).catch(() => {})
  }
  ;['ttsGenEdgettsEndpoint', 'ttsGenEdgettsApiKey'].forEach(id => { if ($(id)) $(id).addEventListener('change', loadEdgeVoices) })
  if ($('ttsGenEdgettsVoice')) $('ttsGenEdgettsVoice').addEventListener('focus', loadEdgeVoices)
  // VoiceStudio: voice profiles and installed engines come from the server.
  const loadVoiceStudio = () => {
    const url = ($('ttsGenVoicestudioEndpoint') && $('ttsGenVoicestudioEndpoint').value.trim()) || 'http://localhost:3900'
    const key = $('ttsGenVoicestudioApiKey') ? $('ttsGenVoicestudioApiKey').value : ''
    api.ttsVoiceStudioLists(url, key).then(r => {
      if (!r || !r.ok) return
      const vl = $('ttsGenVoicestudioVoiceList')
      if (vl) vl.replaceChildren(...r.voices.map(v => new Option(`${v.name}${v.language ? ' · ' + v.language : ''}`, v.id)))
      fillList('ttsGenVoicestudioModelList', r.engines)
    }).catch(() => {})
  }
  ;['ttsGenVoicestudioEndpoint', 'ttsGenVoicestudioApiKey'].forEach(id => { if ($(id)) $(id).addEventListener('change', loadVoiceStudio) })
  ;['ttsGenVoicestudioVoice', 'ttsGenVoicestudioModel'].forEach(id => { if ($(id)) $(id).addEventListener('focus', loadVoiceStudio) })
  if ($('ttsGenXttsVoice')) $('ttsGenXttsVoice').addEventListener('focus', loadXttsSpeakers)
  // StreamElements' voice list is public: fill the Voice box with all of them.
  api.ttsStreamElementsVoices().then(r => {
    const dl = $('ttsGenStreamelementsVoiceList')
    if (!dl || !r || !r.voices) return
    dl.innerHTML = r.voices.map(v => `<option value="${esc(v.id)}">${esc(`${v.name !== v.id ? v.name + ' · ' : ''}${v.language || v.languageCode} · ${v.gender} · ${v.provider}`)}</option>`).join('')
  }).catch(() => {})
})()
// Group the TTS engine list by what it costs (like the AI provider picker).
// Plans change, so these are a guide - each provider's site has the details.
const TTS_TIERS = [
  ['Free - no key', ['sapi', 'googletranslate', 'gtts', 'tiktok']],
  ['Free tier - free account / key', ['voicerss', 'streamelements', 'geminitts', 'unrealspeech', 'elevenlabs', 'azure', 'google', 'ibmwatson']],
  ['Free trial / starter credits', ['deepgram', 'polly', 'cartesia', 'fishaudio', 'speechify', 'murf', 'ttsmonster', 'rime', 'inworld', 'sarvam']],
  ['Paid', ['openai', 'voiceforge', 'uberduck', 'minimax']],
  ['Self-hosted - free, on your PC / server', ['openaicompat', 'voicestudio', 'edgetts', 'xtts', 'fishspeech', 'coqui', 'piper', 'pipertts_api', 'marytts', 'selfhosted', 'glados', 'moonbase']]
]
;(function groupTtsEngines () {
  const sel = $('ttsEngine')
  if (!sel) return
  const current = sel.value
  const byValue = new Map([...sel.options].map(o => [o.value, o]))
  const used = new Set()
  const groups = TTS_TIERS.map(([label, engines]) => {
    const g = document.createElement('optgroup'); g.label = label
    for (const e of engines) { const o = byValue.get(e); if (o) { g.appendChild(o); used.add(e) } }
    return g
  })
  // Anything not classified yet still shows, under "Other".
  const rest = [...byValue.entries()].filter(([v]) => !used.has(v))
  if (rest.length) { const g = document.createElement('optgroup'); g.label = 'Other'; rest.forEach(([, o]) => g.appendChild(o)); groups.push(g) }
  sel.replaceChildren(...groups.filter(g => g.children.length))
  if (current) sel.value = current
})()
// Presets for the OpenAI-compatible TTS engine (self-hosted voice servers + cloud).
// Model/voice are the servers' documented defaults; '' = use the server's default.
const TTS_OC_PRESETS = {
  kokoro: { baseUrl: 'http://localhost:8880/v1', model: 'kokoro', voice: 'af_bella', key: '' },
  orpheus: { baseUrl: 'http://localhost:5005/v1', model: 'orpheus', voice: 'tara', format: 'wav', key: '' },
  chatterbox: { baseUrl: 'http://localhost:4123/v1', model: 'chatterbox', voice: '', key: '' },
  chatterboxserver: { baseUrl: 'http://localhost:8004/v1', model: 'chatterbox', voice: 'Abigail.wav', key: '' },
  alltalk: { baseUrl: 'http://localhost:7851/v1', model: 'tts-1', voice: 'alloy', key: '' },
  speaches: { baseUrl: 'http://localhost:8000/v1', model: 'speaches-ai/Kokoro-82M-v1.0-ONNX', voice: 'af_heart', key: '' },
  openedai: { baseUrl: 'http://localhost:8000/v1', model: 'tts-1', voice: 'alloy', key: '' },
  localai: { baseUrl: 'http://localhost:8080/v1', model: '', voice: '', key: '' },
  groq: { baseUrl: 'https://api.groq.com/openai/v1', model: '', voice: '', key: null },
  openai: { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini-tts', voice: 'alloy', key: null }
}
if ($('ttsOcPreset')) {
  $('ttsOcPreset').addEventListener('change', () => {
    const p = TTS_OC_PRESETS[$('ttsOcPreset').value]
    if (!p) return
    $('ttsOcBaseUrl').value = p.baseUrl
    $('ttsOcModel').value = p.model
    $('ttsOcVoice').value = p.voice
    $('ttsOcFormat').value = p.format || 'mp3' // Orpheus-FastAPI only makes WAV
    if (p.key === '') $('ttsOcKey').value = '' // local servers need no key; cloud keeps what you typed
    ;['ttsOcBaseUrl', 'ttsOcModel', 'ttsOcVoice', 'ttsOcFormat', 'ttsOcKey'].forEach(id => $(id).dispatchEvent(new Event('change')))
  })
}
// Field ids of every engine, including the generated rows above.
const TTS_ALL_FIELD_IDS = [...new Set(Object.values(TTS_ENGINE_FIELDS).flatMap(e => Object.values(e.fields)))]

function updateTtsRows () {
  const engine = $('ttsEngine').value
  const activeRow = TTS_ENGINE_FIELDS[engine]?.row
  Object.values(TTS_ENGINE_FIELDS).forEach(e => { if (e.row) $(e.row).style.display = e.row === activeRow ? '' : 'none' })
}
async function setupTts () {
  const saved = await api.getSetting('tts', { engine: 'sapi', outputDeviceId: '', values: {} })
  // An engine saved by an older version may be gone (LMNT and Hume closed): use the built-in voice.
  const engineGone = !!saved.engine && ![...$('ttsEngine').options].some(o => o.value === saved.engine)
  $('ttsEngine').value = engineGone ? 'sapi' : (saved.engine || 'sapi')
  TTS_ALL_FIELD_IDS.forEach(id => { if (saved.values?.[id] != null) $(id).value = saved.values[id] })
  updateTtsRows()

  try {
    const voices = await api.ttsSapiVoices()
    $('ttsSapiVoice').innerHTML = ''
    voices.forEach(v => $('ttsSapiVoice').appendChild(new Option(v, v)))
    if (saved.values?.ttsSapiVoice) $('ttsSapiVoice').value = saved.values.ttsSapiVoice
  } catch (_) {}

  try {
    const voices = await api.tiktokVoices()
    $('ttsTiktokVoice').innerHTML = ''
    voices.forEach(v => $('ttsTiktokVoice').appendChild(new Option(v.label, v.apiName)))
    if (saved.values?.ttsTiktokVoice) $('ttsTiktokVoice').value = saved.values.ttsTiktokVoice
  } catch (_) {}

  await refreshTtsOutputDevices()
  if (saved.outputDeviceId) $('ttsOutputDevice').value = saved.outputDeviceId
  $('ttsMonitor').checked = !!saved.monitor
  $('ttsMonitor').addEventListener('change', saveTts)
  updateTtsRouteHint()
  $('ttsOutputDevice').addEventListener('change', updateTtsRouteHint)
  $('ttsEngine').addEventListener('change', updateTtsRouteHint)
  $('ttsRouteToMic').addEventListener('click', routeTtsToVrchatMic)

  $('ttsEngine').addEventListener('change', async () => { updateTtsRows(); await saveTts() })
  ;[...TTS_ALL_FIELD_IDS, 'ttsOutputDevice'].forEach(id => $(id).addEventListener('change', saveTts))
  if (engineGone) await saveTts()
}
async function refreshTtsOutputDevices () {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices()
    const sel = $('ttsOutputDevice')
    const current = sel.value
    sel.innerHTML = '<option value="">System default</option>'
    devices.filter(d => d.kind === 'audiooutput').forEach(d => sel.appendChild(new Option(d.label || d.deviceId, d.deviceId)))
    if ([...sel.options].some(o => o.value === current)) sel.value = current
  } catch (_) {}
}
async function saveTts () {
  const values = {}
  TTS_ALL_FIELD_IDS.forEach(id => { values[id] = $(id).value })
  await api.saveSetting('tts', { engine: $('ttsEngine').value, outputDeviceId: $('ttsOutputDevice').value, monitor: $('ttsMonitor').checked, values })
}

// ---- TTS → VRChat mic ----
// Windows can't turn one app's audio output into another app's microphone
// without a virtual audio device (a driver the user installs themselves, e.g.
// VB-CABLE or VoiceMeeter). Once one exists, TTS can be played into its
// playback side, and VRChat uses its recording side as the mic.
// label of the playback ("input") side -> what to pick in VRChat as the mic.
const VIRTUAL_CABLES = [
  { re: /CABLE(-[A-D])? Input/i, mic: label => label.replace(/Input/i, 'Output') },
  { re: /VoiceMeeter (AUX |VAIO3 )?Input/i, mic: label => label.replace(/Input/i, 'Output') },
  { re: /Hi-Fi Cable Input/i, mic: () => 'Hi-Fi Cable Output' },
  // Virtual Audio Cable (VAC): playback and recording sides share the line's name.
  { re: /\(Virtual Audio Cable\)/i, mic: label => label },
  { re: /Virtual (Audio )?Cable|VB-Audio|Line \d+ \(Virtual/i, mic: () => 'the matching virtual cable output/recording device' }
]
const cableFor = label => VIRTUAL_CABLES.find(c => c.re.test(String(label || '')))
function updateTtsRouteHint () {
  const sel = $('ttsOutputDevice'); if (!sel) return
  const label = sel.selectedOptions[0] ? sel.selectedOptions[0].textContent : ''
  const cable = cableFor(label)
  const lines = []
  if (cable) {
    const mic = cable.mic(/\(Virtual Audio Cable\)/i.test(label) ? label : label.replace(/\s*\(.*\)\s*$/, ''))
    lines.push(`✅ TTS goes into "${label}". In VRChat, set Microphone to "${mic}".`)
    if (!$('ttsMonitor').checked) lines.push('You will not hear it yourself unless "Also play on my speakers" is on.')
  }
  if ($('ttsEngine').value === 'sapi' && sel.value) lines.push('⚠️ Windows built-in (SAPI) plays through Windows directly and ignores this device - pick another engine to route it.')
  setText('ttsRouteOut', lines.join('\n'))
}
async function routeTtsToVrchatMic () {
  await refreshTtsOutputDevices()
  const sel = $('ttsOutputDevice')
  const opt = [...sel.options].find(o => o.value && cableFor(o.textContent))
  if (!opt) {
    setText('ttsRouteOut', 'No virtual audio cable found. Install one (for example VB-CABLE, free, from vb-audio.com), restart KitsuNexus, then click this again.\nKitsuNexus never installs drivers for you.')
    return
  }
  sel.value = opt.value
  if (!$('ttsMonitor').checked) $('ttsMonitor').checked = true
  await saveTts()
  updateTtsRouteHint()
}
// Speak text using the saved TTS settings. Returns quietly on failure (the
// callers - Live Typing, the assistant, etc. - shouldn't crash if TTS isn't
// configured or a request fails).
// ---- RVC voice conversion for TTS (main: modules/ai/rvcClient.js) ----
// Any audio the browser can decode (MP3, OGG, WAV…) → 16-bit mono WAV, base64, for RVC.
async function audioToWavBase64 (base64, mime) {
  if (/wav/i.test(mime || '')) return base64
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0))
  const ctx = new AudioContext()
  let buf
  try { buf = await ctx.decodeAudioData(bytes.buffer) } finally { ctx.close().catch(() => {}) }
  const len = buf.length; const rate = buf.sampleRate; const chans = buf.numberOfChannels
  const pcm = new Int16Array(len)
  for (let i = 0; i < len; i++) {
    let v = 0
    for (let c = 0; c < chans; c++) v += buf.getChannelData(c)[i]
    v = Math.max(-1, Math.min(1, v / chans))
    pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff
  }
  const out = new DataView(new ArrayBuffer(44 + pcm.length * 2))
  const str = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)) }
  str(0, 'RIFF'); out.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVE'); str(12, 'fmt ')
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true); out.setUint32(24, rate, true)
  out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, pcm.length * 2, true)
  for (let i = 0; i < pcm.length; i++) out.setInt16(44 + i * 2, pcm[i], true)
  let bin = ''
  const u8 = new Uint8Array(out.buffer)
  for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000))
  return btoa(bin)
}
async function rvcSettings () { return (await api.getSetting('ttsRvc', null)) || {} }
// Returns the RVC-converted audio, or the original when RVC is off or fails.
async function applyRvc (result, rvc) {
  if (!rvc.enabled || !result?.audio) return result
  try {
    const audio = await audioToWavBase64(result.audio, result.mime)
    const r = await api.rvcConvert({ endpoint: rvc.endpoint, model: rvc.model, pitch: rvc.pitch, method: rvc.method, indexRate: rvc.indexRate, protect: rvc.protect, audio })
    if (r && r.ok) { setText('rvcOut', ''); return { audio: r.audio, mime: r.mime } }
    setText('rvcOut', tl('⚠ RVC: {error} - played the normal voice', { error: (r && r.error) || 'failed' }))
  } catch (err) { setText('rvcOut', tl('⚠ RVC: {error} - played the normal voice', { error: err.message })) }
  return result
}

async function speakWithSettings (text) {
  const t = await api.getSetting('tts', null)
  if (!t || !t.engine) return
  try {
    const fieldMap = TTS_ENGINE_FIELDS[t.engine]?.fields || {}
    const opts = { engine: t.engine, text }
    Object.entries(fieldMap).forEach(([optKey, elId]) => {
      const raw = t.values?.[elId]
      opts[optKey] = TTS_NUMERIC_FIELDS.has(elId) ? (parseInt(raw, 10) || 0) : raw
    })

    const rvc = await rvcSettings()
    // With RVC on, the Windows voice renders to audio instead of playing directly.
    if (rvc.enabled && t.engine === 'sapi') opts.toWav = true
    let result = await api.ttsSpeak(opts)
    if (result?.playedLocally) return // SAPI already played through the OS directly
    if (!result?.audio) return
    result = await applyRvc(result, rvc)
    const audioEl = $('ttsEngineAudio')
    if (typeof audioEl.setSinkId === 'function') {
      // '' = system default (also resets a device chosen earlier this session).
      try { await audioEl.setSinkId(t.outputDeviceId || '') } catch (_) {}
    }
    const src = `data:${result.mime || 'audio/mpeg'};base64,${result.audio}`
    audioEl.src = src
    // Monitor copy on the default device, so you can hear TTS that's being
    // sent into a virtual cable (VRChat mic).
    if (t.monitor && t.outputDeviceId) {
      const mon = new Audio(src)
      mon.volume = 0.8
      mon.play().catch(() => {})
    }
    await audioEl.play().catch(() => {})
  } catch (_) {}
}
;(function setupRvc () {
  if (!$('rvcBox')) return
  const ids = { enabled: 'rvcEnabled', endpoint: 'rvcEndpoint', model: 'rvcModel', pitch: 'rvcPitch', method: 'rvcMethod', indexRate: 'rvcIndexRate', protect: 'rvcProtect' }
  const read = () => ({
    enabled: $('rvcEnabled').checked, endpoint: $('rvcEndpoint').value.trim(), model: $('rvcModel').value.trim(),
    pitch: Number($('rvcPitch').value) || 0, method: $('rvcMethod').value,
    indexRate: Number($('rvcIndexRate').value), protect: Number($('rvcProtect').value)
  })
  const show = c => { setPill('rvcState', !!c.enabled && !!c.model, c.model ? `on · ${c.model}` : 'on', 'off'); if ($('rvcBox') && c.enabled) $('rvcBox').open = true }
  async function loadModels () {
    setText('rvcOut', tl('Asking the RVC server for its models…'))
    const r = await api.rvcModels($('rvcEndpoint').value.trim() || 'http://localhost:5050')
    if (!r.ok) { setText('rvcOut', tl('⚠ {error} - is rvc-python running?', { error: r.error })); return }
    $('rvcModelList').replaceChildren(...r.models.map(m => new Option(m, m)))
    setText('rvcOut', r.models.length ? tl('{n} model(s): {names}', { n: r.models.length, names: r.models.join(', ') }) : tl('The server has no models yet - put one in its rvc_models folder.'))
    if (!$('rvcModel').value && r.models.length === 1) { $('rvcModel').value = r.models[0]; save() }
  }
  async function save () { const c = read(); await api.saveSetting('ttsRvc', c); show(c) }
  api.getSetting('ttsRvc', {}).then(c => {
    c = c || {}
    $('rvcEnabled').checked = !!c.enabled
    $('rvcEndpoint').value = c.endpoint || ''
    $('rvcModel').value = c.model || ''
    $('rvcPitch').value = Number.isFinite(c.pitch) ? c.pitch : 0
    $('rvcMethod').value = c.method || 'rmvpe'
    $('rvcIndexRate').value = Number.isFinite(c.indexRate) ? c.indexRate : 0.5
    $('rvcProtect').value = Number.isFinite(c.protect) ? c.protect : 0.33
    show(c)
  })
  Object.values(ids).forEach(id => $(id).addEventListener('change', save))
  $('rvcRefresh').addEventListener('click', e => { e.preventDefault(); loadModels() })
  $('rvcEndpoint').addEventListener('change', loadModels)
})()
$('ttsEngineTestSpeak').addEventListener('click', async () => {
  const text = $('ttsEngineTestText').value.trim()
  if (!text) return
  setText('ttsEngineStatus', tl('Speaking…'))
  await speakWithSettings(text)
  setText('ttsEngineStatus', tl('Done'))
})

/* ---------------- desktop speech-to-text ---------------- */
let desktopStt = null
const STT_ROWS = { cloud: ['sttCloudRow'], local: ['sttLocalRow'] }
function updateSttRows () {
  const engine = $('sttEngine').value
  const visible = new Set(STT_ROWS[engine] || [])
  ;['sttCloudRow', 'sttLocalRow'].forEach(id => { $(id).style.display = visible.has(id) ? '' : 'none' })
}
let sttTranslateCfg = null
function ensureDesktopStt () {
  if (desktopStt) return desktopStt
  desktopStt = new DesktopSttController({
    transcribeCloud: opts => api.sttTranscribeCloud(opts),
    transcribeLocal: opts => api.sttTranscribeLocal(opts),
    translate: text => {
      const c = sttTranslateCfg || {}
      if (c.autoTranslate === false) return translateWithSettings(text)
      return autoTranslate(text, { target: c.target || 'en', overlay: c.toOverlay !== false, source: 'stt' })
    },
    sendChatboxMessage,
    setTyping: on => sendParam('/chatbox/typing', on, 'bool'),
    speakText: speakWithSettings,
    onUpdate: renderSttState
  })
  return desktopStt
}
function renderSttState (s) {
  setText('sttStatus', s.status + (s.error ? ` - ${s.error}` : ''))
  setText('sttLastText', s.lastText ? tl('Heard: "{text}"', { text: s.lastText }) + `${s.lastTranslated ? ` → "${s.lastTranslated}"` : ''}` : '')
  $('sttToggle').textContent = s.live ? tl('Stop listening') : tl('Start listening')
}
const STT_PROVIDER_HINTS = {
  openai: 'platform.openai.com/api-keys. Model: whisper-1, gpt-4o-mini-transcribe, gpt-4o-transcribe.',
  groq: 'Free key at console.groq.com. Model: whisper-large-v3 or whisper-large-v3-turbo.',
  mistral: 'Free-tier key at console.mistral.ai. Voxtral is very accurate and cheap.',
  deepgram: 'Key at console.deepgram.com (free starting credit). Model: nova-3, nova-2.',
  elevenlabs: 'Key at elevenlabs.io (free tier). Model: scribe_v2.',
  together: 'Key at api.together.ai.',
  deepinfra: 'Key at deepinfra.com.',
  assemblyai: 'Key at assemblyai.com. The clip is uploaded and then checked until it is done, so captions arrive a few seconds later than with Groq or Deepgram. Model can stay blank.',
  revai: 'Access token at rev.ai. Upload-and-wait, so slower than live services. Pick the source language: without one, Rev.ai assumes English.',
  speechmatics: 'Key at portal.speechmatics.com (EU server). Pick the source language if you can: its auto-detect is unreliable on short clips.',
  azure: 'Azure portal → your Speech resource → Keys and Endpoint: copy a key and the Endpoint URL. Auto-detect works.',
  google: 'Google Cloud console → enable Speech-to-Text → create an API key. Pick the source language; on Auto it only tries English, Japanese, Spanish and German.',
  whisper_cpp: 'Run whisper.cpp\'s "whisper-server -m models/ggml-base.bin" (default port 8080). The model is chosen when you start it; clips are converted to WAV for you.',
  selfhosted: 'Any OpenAI-compatible speech server you run: Speaches / faster-whisper-server (docker run -p 8000:8000 ghcr.io/speaches-ai/speaches, URL http://localhost:8000/v1), LocalAI, VoiceStudio (http://localhost:3900/v1). Key only if your server wants one.',
  whisper_asr: 'github.com/ahmetoner/whisper-asr-webservice: docker run -p 9000:9000 onerahmet/openai-whisper-asr-webservice. The model is chosen when you start the server.'
}
let _sttProviders = null
async function sttProviders () { return _sttProviders || (_sttProviders = await api.sttCloudProviders()) }
async function updateSttCloudFields () {
  const all = await sttProviders()
  const p = all[$('sttCloudProvider').value] || all.openai
  $('sttCloudUrlBox').style.display = p.selfHosted || p.needsUrl ? '' : 'none'
  $('sttCloudBaseUrl').placeholder = p.baseUrl || 'https://your-resource.cognitiveservices.azure.com'
  $('sttCloudModel').placeholder = p.model || (p.selfHosted ? tl('(set on the server)') : '(provider default)')
  $('sttCloudKey').placeholder = p.keyOptional ? tl('only if your server needs one') : 'key'
  setText('sttCloudHint', STT_PROVIDER_HINTS[$('sttCloudProvider').value] || '')
}
async function saveSttConfig () {
  const cloudProviders = await sttProviders()
  const provider = cloudProviders[$('sttCloudProvider').value] || cloudProviders.openai
  await updateSttCloudFields()
  const cfg = {
    engine: $('sttEngine').value,
    cloudProvider: $('sttCloudProvider').value,
    cloudBaseUrl: ((provider.selfHosted || provider.needsUrl) && $('sttCloudBaseUrl').value.trim()) || provider.baseUrl,
    cloudModel: $('sttCloudModel').value.trim() || provider.model,
    cloudBaseUrlInput: $('sttCloudBaseUrl').value.trim(),
    cloudModelInput: $('sttCloudModel').value.trim(),
    cloudApiKey: $('sttCloudKey').value,
    localModel: $('sttLocalModel').value,
    sourceLang: $('sttSourceLang').value,
    clipSeconds: parseInt($('sttClipSeconds').value, 10) || 6,
    toChatbox: $('sttToChatbox').checked,
    speakTranslation: $('sttSpeakTranslation').checked,
    target: $('sttTarget').value || 'en',
    autoTranslate: $('sttAutoTranslate').checked,
    toOverlay: $('sttToOverlay').checked
  }
  sttTranslateCfg = cfg
  await api.saveSetting('desktopStt', cfg)
  ensureDesktopStt().configure({ ...cfg, cloudApiKey: cfg.cloudApiKey })
  applyPtt(false) // where a recording goes may have changed
  return cfg
}
async function setupDesktopStt () {
  const saved = await api.getSetting('desktopStt', {
    engine: 'cloud', cloudProvider: 'openai', cloudApiKey: '', localModel: 'tiny',
    sourceLang: 'auto', clipSeconds: 6, toChatbox: false, speakTranslation: false
  })
  $('sttEngine').value = saved.engine || 'cloud'
  // Provider list comes from main (modules/ai/speechToText.js STT_CLOUD_PROVIDERS).
  const sttAll = await sttProviders()
  $('sttCloudProvider').replaceChildren(...Object.entries(sttAll).map(([id, p]) => new Option(p.label, id)))
  $('sttCloudProvider').value = sttAll[saved.cloudProvider] ? saved.cloudProvider : 'openai'
  $('sttCloudKey').value = saved.cloudApiKey || ''
  $('sttCloudBaseUrl').value = saved.cloudBaseUrlInput || ''
  $('sttCloudModel').value = saved.cloudModelInput || ''
  $('sttLocalModel').value = saved.localModel || 'tiny'
  $('sttClipSeconds').value = saved.clipSeconds || 6
  $('sttToChatbox').checked = !!saved.toChatbox
  $('sttSpeakTranslation').checked = !!saved.speakTranslation
  LANGUAGES.forEach(({ code, name }) => $('sttSourceLang').appendChild(new Option(name, code)))
  $('sttSourceLang').value = saved.sourceLang || 'auto'
  LANGUAGES.forEach(({ code, name }) => $('sttTarget').appendChild(new Option(name, code)))
  $('sttTarget').value = saved.target || 'en'
  $('sttAutoTranslate').checked = saved.autoTranslate !== false
  $('sttToOverlay').checked = saved.toOverlay !== false
  updateSttRows()
  await saveSttConfig()

  $('sttEngine').addEventListener('change', async () => { updateSttRows(); await saveSttConfig() })
  ;['sttCloudProvider', 'sttCloudKey', 'sttCloudBaseUrl', 'sttCloudModel', 'sttLocalModel', 'sttSourceLang', 'sttClipSeconds', 'sttToChatbox', 'sttSpeakTranslation', 'sttTarget', 'sttAutoTranslate', 'sttToOverlay']
    .forEach(id => $(id).addEventListener('change', saveSttConfig))
}
// Medium/Large/Turbo are multi-GB first-time downloads - without this, a
// first transcription attempt with one of them selected just looks hung.
api.on('stt:downloadProgress', data => {
  if (!$('sttLocalProgressWrap')) return
  const pct = Number.isFinite(data?.progress) ? Math.min(100, Math.round(data.progress)) : 0
  $('sttLocalProgressWrap').style.display = 'block'
  $('sttLocalProgressBar').style.width = `${pct}%`
  const mb = v => (v / 1e6).toFixed(1)
  setText('sttLocalProgressText', data?.total ? tl('Downloading {name}…', { name: data.file || 'model' }) + ` ${pct}% (${mb(data.loaded || 0)} / ${mb(data.total)} MB)` : tl('Downloading {name}…', { name: data?.file || 'model' }))
  if (pct >= 100) setTimeout(() => { if ($('sttLocalProgressWrap')) $('sttLocalProgressWrap').style.display = 'none' }, 2000)
})
$('sttToggle').addEventListener('click', async () => {
  const c = ensureDesktopStt()
  await c.setLive(!c.live)
})

/* ---------------- push-to-talk translation ---------------- */
let pttCfg = { enabled: false, consent: '', key: 0, micDeviceId: '', language: 'auto', target: 'en', toChatbox: true, speak: false }
const pushToTalk = new PushToTalk({
  getStream: id => navigator.mediaDevices.getUserMedia({ audio: id ? { deviceId: { exact: id } } : true }),
  createRecorder: stream => new MediaRecorder(stream, MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? { mimeType: 'audio/webm;codecs=opus' } : undefined),
  transcribe: (chunks, type, language) => ensureDesktopStt().transcribeBlob(new Blob(chunks, { type: type || 'audio/webm' }), language),
  translate: text => autoTranslate(text, { target: pttCfg.target, source: 'ptt' }),
  send: text => sendChatboxMessage(text.slice(0, 144), false),
  speak: speakWithSettings,
  setTyping: on => sendParam('/chatbox/typing', on, 'bool'),
  onUpdate: s => {
    setText('pttStatus', s.status)
    if (s.heard) setText('pttLast', tl('You said: "{text}"', { text: s.heard }) + `${s.translated ? ` → "${s.translated}"` : ''}`)
  }
})
const pttDestination = () => consentFor(sttTranslateCfg)
function showPttConsent () {
  const local = (sttTranslateCfg || {}).engine === 'local'
  setText('pttConsentText', [tl('I allow KitsuNexus to use my microphone while I hold the key.'), local ? tl('The recording stays on this PC.') : tl('The recording is sent to {name}.', { name: $('sttCloudProvider').selectedOptions[0]?.textContent || tl('the cloud service above') }), tl('It is never saved.')].join(' '))
}
async function applyPtt (save = true) {
  showPttConsent()
  $('pttConsent').checked = pttCfg.consent === pttDestination()
  pushToTalk.configure({ ...pttCfg, destination: pttDestination() })
  await api.pttSetKey(pushToTalk.allowed() ? pttCfg.key : 0)
  setText('pttKey', pttCfg.key ? vkName(pttCfg.key) : tl('No key chosen'))
  setText('pttStatus', !pttCfg.enabled ? tl('Off') : !$('pttConsent').checked ? tl('Tick the microphone box to use it') : !pttCfg.key ? tl('Choose a key') : tl('Ready: hold {key} and speak', { key: vkName(pttCfg.key) }))
  if (save) await api.saveSetting('pushToTalk', pttCfg)
}
async function setupPushToTalk () {
  pttCfg = { ...pttCfg, ...await api.getSetting('pushToTalk', {}) }
  for (const { code, name } of LANGUAGES) { $('pttLanguage').append(new Option(name, code)); $('pttTarget').append(new Option(name, code)) }
  try {
    const mics = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId !== 'default' && d.deviceId !== 'communications')
    $('pttMic').append(...mics.map((d, i) => new Option(d.label || `Microphone ${i + 1}`, d.deviceId)))
  } catch (_) {}
  $('pttEnabled').checked = pttCfg.enabled; $('pttMic').value = pttCfg.micDeviceId; $('pttLanguage').value = pttCfg.language; $('pttTarget').value = pttCfg.target
  $('pttToChatbox').checked = pttCfg.toChatbox; $('pttSpeak').checked = pttCfg.speak
  for (const id of ['pttEnabled', 'pttConsent', 'pttMic', 'pttLanguage', 'pttTarget', 'pttToChatbox', 'pttSpeak']) {
    $(id).addEventListener('change', () => {
      pttCfg = { ...pttCfg, enabled: $('pttEnabled').checked, consent: $('pttConsent').checked ? pttDestination() : '', micDeviceId: $('pttMic').value, language: $('pttLanguage').value, target: $('pttTarget').value || 'en', toChatbox: $('pttToChatbox').checked, speak: $('pttSpeak').checked }
      applyPtt()
    })
  }
  $('pttRecord').addEventListener('click', async () => {
    $('pttRecord').disabled = true; setText('pttStatus', tl('Press the key you want to hold…'))
    const r = await api.avatarScalingRecordKey()
    $('pttRecord').disabled = false
    if (!r || r.error) { setText('pttStatus', (r && r.error) || tl('No key pressed')); return }
    pttCfg.key = r.vk
    applyPtt()
  })
  await applyPtt(false)
}
api.on('ptt:key', down => { if (down) pushToTalk.down(); else pushToTalk.up() })

/* ---------------- OCR screen translate ---------------- */
let ocrTranslate = null
let ocrTranslateCfg = null
function ensureOcrTranslate () {
  if (ocrTranslate) return ocrTranslate
  ocrTranslate = new OcrTranslateController({
    recognize: (lang, image) => api.ocrRecognize(lang, image),
    // VRC+ gift banners read on screen -> HUD card.
    onGift: g => { api.hudGift({ name: g.name, detail: g.detail }).catch(() => {}) },
    getExcludeRects: (w, h) => api.ocrOwnWindowRects(w, h),
    getGameRect: (w, h) => api.ocrGameRect(w, h),
    // Positioned labels for the on-screen translation overlay.
    onOverlay: payload => {
      const c = ocrTranslateCfg || {}
      if (payload.stopped || c.screenLabels === false) { api.translateOverlayHide().catch(() => {}); return }
      api.translateOverlayShow({ ...payload, inCapture: !!c.labelsInCapture, ttlMs: (c.intervalMs || 3000) * 2 + 1000 }).catch(() => {})
    },
    translate: text => {
      const c = ocrTranslateCfg || {}
      if (c.autoTranslate === false) return translateWithSettings(text)
      return autoTranslate(text, { target: c.target || 'en', overlay: c.toOverlay !== false, source: 'ocr' })
    },
    sendChatboxMessage,
    onUpdate: renderOcrState
  })
  return ocrTranslate
}
function renderOcrState (s) {
  setText('ocrStatus', s.status + (s.error ? ` - ${s.error}` : ''))
  setText('ocrLastText', s.lastText ? `Read: "${s.lastText}"${s.lastTranslated ? ` → "${s.lastTranslated}"` : ''}` : '')
  $('ocrToggle').textContent = s.enabled ? tl('Stop reading') : tl('Start reading')
}
async function saveOcrConfig () {
  const cfg = {
    tesseractLang: $('ocrLang').value,
    intervalMs: parseInt($('ocrInterval').value, 10) || 3000,
    toChatbox: $('ocrToChatbox').checked,
    target: $('ocrTarget').value || 'en',
    region: $('ocrRegion').value || 'full',
    autoTranslate: $('ocrAutoTranslate').checked,
    toOverlay: $('ocrToOverlay').checked,
    screenLabels: $('ocrScreenLabels').checked,
    labelsInCapture: $('ocrLabelsInCapture').checked,
    textStyle: $('ocrTextStyle').value || 'light',
    vrchatOnly: $('ocrVrchatOnly').checked
  }
  if (!cfg.screenLabels) api.translateOverlayHide().catch(() => {})
  ocrTranslateCfg = cfg
  await api.saveSetting('ocrTranslate', cfg)
  if (ocrTranslate) ocrTranslate.configure(cfg)
  return cfg
}
async function setupOcrTranslate () {
  const saved = await api.getSetting('ocrTranslate', { tesseractLang: 'fast_latin', intervalMs: 3000, toChatbox: false, target: 'en', region: 'full', autoTranslate: true, toOverlay: true })
  LANGUAGES.forEach(({ code, name }) => $('ocrTarget').appendChild(new Option(name, code)))
  $('ocrLang').value = saved.tesseractLang || 'fast_latin'
  $('ocrInterval').value = saved.intervalMs || 3000
  $('ocrToChatbox').checked = !!saved.toChatbox
  $('ocrTarget').value = saved.target || 'en'
  $('ocrRegion').value = saved.region || 'full'
  $('ocrAutoTranslate').checked = saved.autoTranslate !== false
  $('ocrToOverlay').checked = saved.toOverlay !== false
  $('ocrScreenLabels').checked = saved.screenLabels !== false
  $('ocrLabelsInCapture').checked = !!saved.labelsInCapture
  $('ocrTextStyle').value = saved.textStyle === 'any' ? 'any' : 'light'
  $('ocrVrchatOnly').checked = saved.vrchatOnly !== false
  ocrTranslateCfg = { ...saved }
  ;['ocrLang', 'ocrInterval', 'ocrToChatbox', 'ocrTarget', 'ocrRegion', 'ocrAutoTranslate', 'ocrToOverlay', 'ocrScreenLabels', 'ocrTextStyle', 'ocrVrchatOnly'].forEach(id => $(id).addEventListener('change', saveOcrConfig))
}
$('ocrToggle').addEventListener('click', async () => {
  const c = ensureOcrTranslate()
  if (c.enabled) c.stop(); else { await c.configure(await saveOcrConfig()); await c.start() }
})

/* ---------------- voice assistant ---------------- */
let jarvisAssistant = null
function ensureJarvisAssistant () {
  if (jarvisAssistant) return jarvisAssistant
  jarvisAssistant = new JarvisAssistant({
    transcribeCloud: opts => api.sttTranscribeCloud(opts),
    transcribeLocal: opts => api.sttTranscribeLocal(opts),
    interpretCommand: opts => api.assistantInterpret(opts),
    summarizeSearch: opts => api.assistantSummarizeSearch(opts),
    searchWeb: opts => api.assistantSearchWeb(opts),
    getWeather: () => api.weatherGet(),
    speakText: speakWithSettings,
    // vrchatFriends() (offline=false) returns friend objects with NO `online`
    // field at all - that flag only gets set by the reconciled all-friends
    // call, which fetches both the online and offline buckets and tags each
    // one accordingly. Using the wrong one here means f.online is always
    // undefined, so "who's online" always came back empty regardless of who
    // was actually online.
    getFriends: async () => { const r = await api.vrchatAllFriends(); return r?.friends || [] },
    getMyLocation: () => api.vrcGet(),
    resolveWorldName: async id => { const r = await api.vrchatWorldName(id); return typeof r === 'string' ? r : (r?.name || r?.worldName || '') },
    getStatus: () => api.vrchatStatus(),
    updateStatus: fields => api.vrchatUpdateProfile(fields),
    invite: (id, instanceId) => api.vrchatInvite(id, instanceId),
    saveClip: opts => api.assistantSaveClip(opts),
    uploadClip: opts => api.assistantUploadClip(opts),
    onUpdate: renderAssistantState
  })
  return jarvisAssistant
}
function renderAssistantState (s) {
  let statusLine = s.status + (s.error ? ` - ${s.error}` : '')
  if (s.live && s.config?.enableReplayBuffer) statusLine += s.replayActive ? ' · 🔴 instant-replay recording' : ' · ⚠ instant-replay not capturing'
  setText('assistantStatus', statusLine)
  setText('assistantHeard', s.lastHeard ? tl('Heard: "{text}"', { text: s.lastHeard }) + `${s.lastReply ? ` → "${s.lastReply}"` : ''}` : '')
  $('assistantToggle').textContent = s.live ? tl('Stop listening') : tl('Start listening')
}
async function refreshAssistantMicDevices () {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices()
    const sel = $('assistantMicDevice')
    const current = sel.value
    sel.innerHTML = '<option value="">System default</option>'
    devices.filter(d => d.kind === 'audioinput').forEach(d => sel.appendChild(new Option(d.label || d.deviceId, d.deviceId)))
    if ([...sel.options].some(o => o.value === current)) sel.value = current
  } catch (_) {}
}
async function saveAssistantConfig () {
  const sttCfg = await api.getSetting('desktopStt', {})
  const aiCfg = await api.getSetting('ai', {})
  const cfg = {
    wakeWord: $('assistantWakeWord').value.trim() || 'nova',
    micDeviceId: $('assistantMicDevice').value,
    clipSeconds: parseInt($('assistantClipSeconds').value, 10) || 4,
    vadThreshold: parseFloat($('assistantMicSensitivity').value) || 0.015,
    trustedFriends: $('assistantTrustedFriends').value.split(',').map(s => s.trim()).filter(Boolean),
    enableReplayBuffer: $('assistantEnableReplay').checked,
    replayMinutes: parseInt($('assistantReplayMinutes').value, 10) || 5,
    sosWebhook: $('assistantSosWebhook').value.trim(),
    searchProvider: $('assistantSearchProvider').value,
    searxngEndpoint: $('assistantSearxngEndpoint').value.trim() || 'https://search.nekosunevr.co.uk/api/search',
    engine: sttCfg.engine || 'cloud',
    cloudProvider: sttCfg.cloudProvider || '',
    cloudBaseUrl: sttCfg.cloudBaseUrl || '',
    cloudApiKey: sttCfg.cloudApiKey || '',
    cloudModel: sttCfg.cloudModel || '',
    localModel: sttCfg.localModel || 'tiny',
    aiBaseUrl: aiCfg.baseUrl || '',
    aiApiKey: aiCfg.key || '',
    aiModel: aiCfg.model || ''
  }
  await api.saveSetting('assistant', cfg)
  ensureJarvisAssistant().configure(cfg)
  return cfg
}
function updateAssistantSearchRows () {
  $('assistantSearxngRow').style.display = $('assistantSearchProvider').value === 'searxng' ? '' : 'none'
}
async function setupAssistant () {
  const saved = await api.getSetting('assistant', {
    wakeWord: 'nova', micDeviceId: '', clipSeconds: 4, trustedFriends: [],
    enableReplayBuffer: false, replayMinutes: 5, sosWebhook: '',
    searchProvider: 'searxng', searxngEndpoint: 'https://search.nekosunevr.co.uk/api/search'
  })
  $('assistantWakeWord').value = saved.wakeWord || 'nova'
  $('assistantClipSeconds').value = saved.clipSeconds || 4
  $('assistantMicSensitivity').value = String(saved.vadThreshold || 0.015)
  $('assistantTrustedFriends').value = (saved.trustedFriends || []).join(', ')
  $('assistantEnableReplay').checked = !!saved.enableReplayBuffer
  $('assistantReplayMinutes').value = String(saved.replayMinutes || 5)
  $('assistantSosWebhook').value = saved.sosWebhook || ''
  $('assistantSearchProvider').value = saved.searchProvider || 'searxng'
  // Configs saved with the old default instance move to NekoSune Search.
  const oldSearchDefaults = ['https://searxng.nekosunevr.co.uk/', 'https://searxng.nekosunevr.co.uk']
  const savedSearch = String(saved.searxngEndpoint || '').trim()
  $('assistantSearxngEndpoint').value = (!savedSearch || oldSearchDefaults.includes(savedSearch)) ? 'https://search.nekosunevr.co.uk/api/search' : savedSearch
  updateAssistantSearchRows()
  await refreshAssistantMicDevices()
  if (saved.micDeviceId) $('assistantMicDevice').value = saved.micDeviceId
  await saveAssistantConfig()
  $('assistantSearchProvider').addEventListener('change', async () => { updateAssistantSearchRows(); await saveAssistantConfig() })
  ;['assistantWakeWord', 'assistantMicDevice', 'assistantClipSeconds', 'assistantMicSensitivity', 'assistantTrustedFriends', 'assistantEnableReplay', 'assistantReplayMinutes', 'assistantSosWebhook', 'assistantSearxngEndpoint']
    .forEach(id => $(id).addEventListener('change', saveAssistantConfig))
}
$('assistantToggle').addEventListener('click', async () => {
  const c = ensureJarvisAssistant()
  await c.setLive(!c.live)
})
$('assistantSosButton').addEventListener('click', async () => {
  await ensureJarvisAssistant().triggerSos()
})

init()
setupTts()
setupDesktopStt().then(setupPushToTalk)
setupOcrTranslate()

// ── FumikoEcho easter egg ─────────────────────────────────────────────────────
;(function () {
  console.log(
    '%c  🦊 KitsuNexus  ',
    'background:#1a0033;color:#c084fc;font-size:16px;font-weight:bold;padding:6px 14px;border-radius:8px;border:2px solid #7c3aed'
  )
  console.log(
    '%cBuilt by NekoSuneVR · Contributions by FumikoEcho (contact@fumikoecho.ca)',
    'color:#9b59b6;font-size:11px'
  )
  console.log(
    '%c↑↑↓↓←→←→BA for a secret 🐾',
    'color:#6b7280;font-size:10px'
  )

  const KONAMI = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a']
  let kIdx = 0
  document.addEventListener('keydown', e => {
    if (e.key === KONAMI[kIdx]) {
      kIdx++
      if (kIdx === KONAMI.length) {
        kIdx = 0
        $('fumikoModal').style.display = 'flex'
      }
    } else {
      kIdx = e.key === KONAMI[0] ? 1 : 0
    }
  })
  $('fumikoClose').addEventListener('click', () => { $('fumikoModal').style.display = 'none' })
  $('fumikoModal').addEventListener('click', e => { if (e.target === $('fumikoModal')) $('fumikoModal').style.display = 'none' })
})()
setupAssistant()

// ─── Home dashboard ───────────────────────────────────────────────────────────
// ── Home news helpers ─────────────────────────────────────────────────────────

let _newsLastFetchedAt = 0

function renderHomeNews (nr) {
  const el = $('homeNews')
  if (!el) return
  if (nr && nr.ok && Array.isArray(nr.news) && nr.news.length) {
    _newsLastFetchedAt = nr.ts || Date.now()
    updateNewsAge()
    el.className = ''
    el.innerHTML = (nr.cached
      ? '<div class="news-cached-note">Showing cached news - couldn\'t reach hello.vrchat.com just now.</div>'
      : '') +
      nr.news.map(n => {
        const dateStr = n.date
          ? clockSync.format(new Date(n.date), { year: 'numeric', month: 'short', day: 'numeric' })
          : ''
        return `<div class="news-item" data-url="${esc(n.link)}">
          <div style="min-width:0">
            <div class="news-title">${esc(n.title)}</div>
            ${n.description ? `<div class="news-desc">${esc(n.description)}</div>` : ''}
            <div class="news-date">${dateStr}</div>
          </div>
        </div>`
      }).join('')
    el.querySelectorAll('.news-item[data-url]').forEach(item => {
      item.addEventListener('click', () => { if (item.dataset.url) api.openExternal(item.dataset.url) })
    })
  } else {
    el.className = 'muted'
    el.innerHTML = 'Could not load news. <button class="btn ghost" id="homeNewsRetryBtn" style="font-size:.75rem;padding:2px 8px;margin-left:4px">Retry</button>'
    const retryBtn = $('homeNewsRetryBtn')
    if (retryBtn) retryBtn.addEventListener('click', refreshHomeNews)
  }
}

async function refreshHomeNews () {
  const el = $('homeNews')
  const btn = $('homeNewsRefresh')
  if (btn) btn.disabled = true
  if (el) { el.className = 'muted'; el.textContent = tl('Refreshing…') }
  try {
    const nr = await api.vrchatNews()
    renderHomeNews(nr)
  } catch (_) { renderHomeNews(null) }
  if (btn) btn.disabled = false
}

function updateNewsAge () {
  const el = $('homeNewsAge')
  if (!el || !_newsLastFetchedAt) return
  const mins = Math.floor((Date.now() - _newsLastFetchedAt) / 60000)
  el.textContent = mins < 1 ? tl('just now') : tl('{n}m ago', { n: mins })
}

// Tick the "X ago" label every minute so it stays accurate
setInterval(updateNewsAge, 60000)

// Background push from main process — runs every 5 minutes automatically
api.on('home:newsUpdate', result => renderHomeNews(result))

// Wire refresh button (runs once; button persists in DOM for the session)
document.addEventListener('click', e => {
  if (e.target && e.target.id === 'homeNewsRefresh') refreshHomeNews()
})

/* ---------------- Home dashboards (customizable widgets) ---------------- */
// Built-in Home blocks are tagged data-widget in index.html; "live" widgets show one
// of the chatbox composer's live lines (the same data the chatbox uses).
const DASH_LIVE = {
  nowplaying: { title: '🎵 Now Playing', key: 'nowPlaying', empty: 'Nothing playing.' },
  heart: { title: '❤️ Heart Rate', key: 'heartRate', empty: 'Heart rate not connected (Integrations → Heart Rate).' },
  pc: { title: '🖥 PC', key: 'stats', empty: ' - ' },
  network: { title: '📶 Network', key: 'network', empty: ' - ' },
  world: { title: '🌍 Current World', key: 'world', empty: 'Not in a world.' },
  weather: { title: '🌦 Weather', key: 'weather', empty: 'Weather is off (Integrations → Weather).' },
  ton: { title: '👻 Terrors of Nowhere', key: 'ton', empty: 'No ToN data yet.' },
  discord: { title: '💜 Discord Voice', key: 'discord', empty: 'Not in a voice channel.' },
  streams: { title: '📡 Streams', keys: ['twitch', 'tiktok', 'kick'], empty: 'No streaming platforms connected.' }
}
const DASH_TITLES = { hero: '👋 Welcome', metrics: '📊 Online counts', quick: '🚀 Quick Access', worlds: '🌍 Recently Visited Worlds', news: '📰 VRChat News' }
for (const [id, w] of Object.entries(DASH_LIVE)) DASH_TITLES[id] = w.title
let dashState = null
let dashEditing = false
;(function initDashboards () {
  const host = $('homeWidgets'); if (!host) return
  for (const [id, w] of Object.entries(DASH_LIVE)) {
    const el = document.createElement('div')
    el.className = 'card'; el.dataset.widget = id; el.hidden = true
    el.innerHTML = `<h3>${esc(w.title)}</h3><div class="dash-live-text" style="font-size:.95rem"> - </div>`
    host.appendChild(el)
  }
  const widgetEl = id => host.querySelector(`:scope > [data-widget="${id}"]`)
  const catalog = [...host.querySelectorAll(':scope > [data-widget]')].map(el => el.dataset.widget)
  const save = () => api.saveSetting('homeDashboards', dashState)
  function render () {
    const board = activeBoard(dashState)
    $('dashSelect').innerHTML = dashState.boards.map(b => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('')
    $('dashSelect').value = dashState.active
    // Order: the board's widgets first (in its order), hidden ones after.
    const shown = new Set(board.widgets)
    for (const id of [...board.widgets, ...catalog.filter(c => !shown.has(c))]) {
      const el = widgetEl(id); if (!el) continue
      host.appendChild(el)
      el.hidden = !shown.has(id)
      el.querySelector(':scope > .dash-ctl')?.remove()
      if (dashEditing && shown.has(id)) {
        const ctl = document.createElement('div'); ctl.className = 'dash-ctl'
        ctl.innerHTML = `<button class="btn ghost" data-dash="up" data-w="${esc(id)}" title="Move up">↑</button><button class="btn ghost" data-dash="down" data-w="${esc(id)}" title="Move down">↓</button><button class="btn danger" data-dash="hide" data-w="${esc(id)}" title="Remove from this dashboard">✖</button>`
        el.appendChild(ctl)
      }
    }
    $('dashEditTools').style.display = dashEditing ? 'inline-flex' : 'none'
    $('dashEdit').textContent = dashEditing ? tl('✓ Done') : tl('✎ Customize')
    $('dashDelete').disabled = dashState.boards.length <= 1
    $('dashAddWidget').innerHTML = '<option value="">+ Add widget…</option>' + catalog.filter(c => !shown.has(c)).map(c => `<option value="${esc(c)}">${esc(DASH_TITLES[c] || c)}</option>`).join('')
    if (!board.widgets.length) host.setAttribute('data-empty', '1'); else host.removeAttribute('data-empty')
    renderLive()
  }
  function renderLive () {
    const board = activeBoard(dashState)
    for (const id of board.widgets) {
      const w = DASH_LIVE[id]; if (!w) continue
      const text = (w.keys || [w.key]).map(k => composer.lineFor(k)).filter(Boolean).join('\n')
      const el = widgetEl(id)?.querySelector('.dash-live-text')
      if (el) { el.textContent = text || w.empty; el.style.whiteSpace = 'pre-line'; el.classList.toggle('muted', !text) }
    }
  }
  const change = next => { dashState = next; save(); render() }
  api.getSetting('homeDashboards', null).then(saved => { dashState = normalizeDashboards(saved, catalog); render() })
  $('dashSelect').addEventListener('change', e => change({ ...dashState, active: e.target.value }))
  $('dashEdit').addEventListener('click', () => { dashEditing = !dashEditing; render() })
  $('dashNew').addEventListener('click', async () => {
    const name = await promptDialog(tl('Name for the new dashboard'), 'Dashboard ' + (dashState.boards.length + 1))
    if (name) change(addBoard(dashState, name, []))
  })
  $('dashRename').addEventListener('click', async () => {
    const board = activeBoard(dashState)
    const name = await promptDialog(tl('Rename dashboard'), board.name)
    if (name) change(updateBoard(dashState, board.id, () => ({ name: name.trim().slice(0, 40) || board.name })))
  })
  $('dashDelete').addEventListener('click', async () => {
    if (dashState.boards.length <= 1) return
    if (await confirmDialog(tl('Delete the "{name}" dashboard?', { name: activeBoard(dashState).name }))) change(removeBoard(dashState, dashState.active))
  })
  $('dashAddWidget').addEventListener('change', e => {
    const id = e.target.value; if (!id) return
    const board = activeBoard(dashState)
    change(updateBoard(dashState, board.id, b => ({ widgets: [...b.widgets, id] })))
  })
  host.addEventListener('click', e => {
    const b = e.target.closest('[data-dash]'); if (!b) return
    const board = activeBoard(dashState); const id = b.dataset.w
    if (b.dataset.dash === 'hide') change(updateBoard(dashState, board.id, x => ({ widgets: x.widgets.filter(w => w !== id) })))
    else change(updateBoard(dashState, board.id, x => ({ widgets: moveWidget(x.widgets, id, b.dataset.dash === 'up' ? -1 : 1) })))
  })
  // Live widgets refresh every 2 s, only while Home is on screen.
  setInterval(() => { if (dashState && $('home') && $('home').classList.contains('active')) renderLive() }, 2000)
})()

// ─────────────────────────────────────────────────────────────────────────────

async function loadHome () {
  // Welcome hero
  try {
    const me = await api.vrchatStatus()
    if (me && me.ok && me.user) {
      const u = me.user
      setName('homeName', u.displayName, 'KitsuNexus')
      const st = [u.status, u.statusDescription].filter(Boolean).join(' · ')
      setName('homeStatusLine', st, tl('Online in VRChat'))
      const ava = $('homeAvatar')
      if (ava && (u.userIcon || u.currentAvatarThumbnailImageUrl)) {
        ava.src = u.userIcon || u.currentAvatarThumbnailImageUrl
      }
    }
  } catch (_) {}

  // VRChat online count
  try {
    const oc = await api.vrchatOnline()
    if (oc && oc.ok) {
      if (oc.total) setText('homeVrcOnline', Number(oc.total).toLocaleString())
      if (oc.steam != null && oc.quest != null) {
        setText('homeVrcPlatforms', `${Number(oc.steam).toLocaleString()} · ${Number(oc.quest).toLocaleString()}`)
      }
    }
  } catch (_) {}

  // Friends online count from cache. loadRightbar() also calls this after its
  // asynchronous API request completes, so Home cannot get stuck on the dash.
  renderHomeFriendsOnline()

  // Recent worlds from history
  try {
    const hist = await api.historyList({ type: 'world', limit: 200 })
    const el = $('homeRecentWorlds')
    if (el && Array.isArray(hist) && hist.length) {
      const seen = new Set()
      const worlds = hist.filter(h => h.name && !seen.has(h.name) && seen.add(h.name)).slice(0, 8)
      el.className = ''
      el.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px'
      el.innerHTML = worlds.map(w =>
        `<span style="background:var(--panel2);border:1px solid var(--border);border-radius:8px;padding:5px 10px;font-size:.8rem;font-weight:600">${esc(w.name)}</span>`
      ).join('')
    }
  } catch (_) {}

  // VRChat news — renderHomeNews handles display; background poller keeps it fresh
  try {
    const nr = await api.vrchatNews()
    renderHomeNews(nr)
  } catch (_) { renderHomeNews(null) }

  // "More news" link
  const newsMore = $('homeNewsMore')
  if (newsMore) newsMore.addEventListener('click', () => api.openExternal('https://hello.vrchat.com/blog'), { once: true })
}

document.querySelectorAll('.home-quickbtn[data-goto]').forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = document.querySelector(`[data-tab="${btn.dataset.goto}"]`)
    if (tab) tab.click()
    // Some buttons lead to one card on a page with several.
    const card = btn.dataset.card && $(btn.dataset.card)
    if (card) requestAnimationFrame(() => card.scrollIntoView({ block: 'start' }))
  })
})

document.querySelector('[data-tab="home"]').addEventListener('click', loadHome)
setTimeout(loadHome, 600)

// ─── Background system ────────────────────────────────────────────────────────
const BG_PRESETS = [
  { key: 'aurora',  label: 'Aurora',   css: 'linear-gradient(135deg,#040d1a 0%,#061e3a 30%,#093038 60%,#04081a 100%)' },
  { key: 'neon',    label: 'Neon',     css: 'linear-gradient(135deg,#0a0014 0%,#1a003a 40%,#3a0060 70%,#0a0014 100%)' },
  { key: 'sakura',  label: 'Sakura',   css: 'linear-gradient(135deg,#14010a 0%,#2d0520 45%,#18002a 75%,#0a0014 100%)' },
  { key: 'ocean',   label: 'Ocean',    css: 'linear-gradient(160deg,#010810 0%,#011428 40%,#001a38 70%,#010810 100%)' },
  { key: 'forest',  label: 'Forest',   css: 'linear-gradient(135deg,#010a03 0%,#021a08 35%,#012010 65%,#010a03 100%)' },
  { key: 'gold',    label: 'Gold',     css: 'linear-gradient(135deg,#0c0a01 0%,#251c04 40%,#1c1402 70%,#0c0a01 100%)' },
  { key: 'void',    label: 'Void',     css: 'radial-gradient(ellipse at 20% 20%,#0f0520 0%,#020108 60%,#000 100%)' },
  { key: 'dusk',    label: 'Dusk',     css: 'linear-gradient(160deg,#0a0014 0%,#180828 30%,#0a1830 60%,#030612 100%)' },
]

let _bgCfg = { type: 'none' }

function applyBackground (cfg) {
  const layer = $('bgLayer')
  if (!layer) return
  _bgCfg = cfg || { type: 'none' }
  if (_bgCfg.type === 'none') {
    layer.style.backgroundImage = 'none'
    document.body.classList.remove('has-custom-bg')
    return
  }
  document.body.classList.add('has-custom-bg')
  const opacity = ((_bgCfg.opacity ?? 35) / 100).toFixed(2)
  const blur = `${_bgCfg.blur ?? 8}px`
  if (_bgCfg.type === 'preset') {
    const p = BG_PRESETS.find(x => x.key === _bgCfg.value)
    layer.style.backgroundImage = p ? p.css : 'none'
  } else {
    layer.style.backgroundImage = `url("file:///${encodeURI(_bgCfg.value.replace(/\\/g, '/')).replace(/#/g, '%23').replace(/\?/g, '%3F')}")`
  }
  layer.style.opacity = opacity
  layer.style.filter = `blur(${blur})`
}

function saveBgConfig (cfg) {
  api.saveSetting('bgConfig', cfg)
  applyBackground(cfg)
}

function showBgPanel (src) {
  ;['bgPresetPanel', 'bgCustomPanel', 'bgPhotoPanel'].forEach(id => { if ($(id)) $(id).style.display = 'none' })
  const map = { preset: 'bgPresetPanel', custom: 'bgCustomPanel', photo: 'bgPhotoPanel' }
  if (map[src] && $(map[src])) $(map[src]).style.display = 'block'
  const sliders = $('bgSliders')
  if (sliders) sliders.style.display = src !== 'none' ? 'block' : 'none'
}

// Load saved background on startup
api.getSetting('bgConfig', null).then(cfg => {
  if (cfg && cfg.type) {
    applyBackground(cfg)
    // Restore UI state
    document.querySelectorAll('.bg-type-btn').forEach(b => b.classList.toggle('active', b.dataset.src === cfg.type))
    showBgPanel(cfg.type)
    if (cfg.type !== 'none') {
      const opEl = $('bgOpacity'), blEl = $('bgBlur')
      if (opEl && cfg.opacity != null) { opEl.value = cfg.opacity; setText('bgOpacityVal', cfg.opacity + '%') }
      if (blEl && cfg.blur != null) { blEl.value = cfg.blur; setText('bgBlurVal', cfg.blur + 'px') }
    }
    if (cfg.type === 'preset') {
      document.querySelectorAll('.bg-preset').forEach(b => b.classList.toggle('active', b.dataset.key === cfg.value))
    }
    if (cfg.type === 'custom' && cfg.value) {
      setName('bgCustomName', cfg.value.split(/[\\/]/).pop())
    }
  }
})

// Build preset grid
;(function () {
  const grid = $('bgPresetGrid')
  if (!grid) return
  BG_PRESETS.forEach(p => {
    const btn = document.createElement('div')
    btn.className = 'bg-preset'
    btn.dataset.key = p.key
    btn.title = p.label
    btn.style.background = p.css
    btn.innerHTML = `<span>${p.label}</span>`
    btn.addEventListener('click', () => {
      document.querySelectorAll('.bg-preset').forEach(b => b.classList.remove('active'))
      btn.classList.add('active')
      saveBgConfig({ type: 'preset', value: p.key, opacity: parseInt($('bgOpacity').value, 10), blur: parseInt($('bgBlur').value, 10) })
    })
    grid.appendChild(btn)
  })
})()

// Source type buttons
document.querySelectorAll('.bg-type-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.bg-type-btn').forEach(b => b.classList.remove('active'))
    btn.classList.add('active')
    const src = btn.dataset.src
    showBgPanel(src)
    if (src === 'none') saveBgConfig({ type: 'none' })
  })
})

// Custom file picker
if ($('bgPickFile')) {
  $('bgPickFile').addEventListener('click', () => {
    const inp = document.createElement('input')
    inp.type = 'file'
    inp.accept = 'image/*'
    inp.onchange = () => {
      const file = inp.files[0]
      const filePath = file ? window.electronHost.pathForFile(file) : ''
      if (!filePath) return
      setName('bgCustomName', file.name)
      saveBgConfig({ type: 'custom', value: filePath, opacity: parseInt($('bgOpacity').value, 10), blur: parseInt($('bgBlur').value, 10) })
    }
    inp.click()
  })
}

// VRChat photos
if ($('bgLoadPhotos')) {
  $('bgLoadPhotos').addEventListener('click', async () => {
    setText('bgLoadPhotos', tl('Loading…'))
    const r = await api.mediaPhotos()
    setText('bgLoadPhotos', tl('Load VRChat photos'))
    const grid = $('bgPhotoGrid')
    if (!r || !r.ok || !r.photos || !r.photos.length) {
      grid.innerHTML = '<span class="muted" style="font-size:.8rem;grid-column:1/-1">No photos found in your VRChat photos folder.</span>'
      return
    }
    grid.innerHTML = r.photos.slice(0, 48).map(p =>
      `<div class="bg-photo" data-path="${esc(p.path)}" title="${esc(p.name)}"><img src="file:///${esc(p.path.replace(/\\/g, '/'))}" referrerpolicy="no-referrer" loading="lazy" decoding="async" /></div>`
    ).join('')
    grid.querySelectorAll('.bg-photo').forEach(el => {
      el.addEventListener('click', () => {
        grid.querySelectorAll('.bg-photo').forEach(b => b.classList.remove('active'))
        el.classList.add('active')
        saveBgConfig({ type: 'photo', value: el.dataset.path, opacity: parseInt($('bgOpacity').value, 10), blur: parseInt($('bgBlur').value, 10) })
      })
    })
  })
}

// Opacity + blur sliders — apply visually immediately, persist debounced
if ($('bgOpacity')) {
  const persistBgOpacity = debounce(v => { if (_bgCfg.type !== 'none') { const cfg = { ..._bgCfg, opacity: v }; applyBackground(cfg); api.saveSetting('bgConfig', cfg) } }, 300)
  $('bgOpacity').addEventListener('input', e => {
    const v = parseInt(e.target.value, 10)
    setText('bgOpacityVal', v + '%')
    if (_bgCfg.type !== 'none') applyBackground({ ..._bgCfg, opacity: v })
    persistBgOpacity(v)
  })
}
if ($('bgBlur')) {
  const persistBgBlur = debounce(v => { if (_bgCfg.type !== 'none') { const cfg = { ..._bgCfg, blur: v }; applyBackground(cfg); api.saveSetting('bgConfig', cfg) } }, 300)
  $('bgBlur').addEventListener('input', e => {
    const v = parseInt(e.target.value, 10)
    setText('bgBlurVal', v + 'px')
    if (_bgCfg.type !== 'none') applyBackground({ ..._bgCfg, blur: v })
    persistBgBlur(v)
  })
}

// Clear button
if ($('bgClear')) {
  $('bgClear').addEventListener('click', () => {
    document.querySelectorAll('.bg-type-btn').forEach(b => b.classList.toggle('active', b.dataset.src === 'none'))
    showBgPanel('none')
    saveBgConfig({ type: 'none' })
  })
}

/* ------------------------------------------------------------------ */
/* VRChat Quick Launch — multi-profile simultaneous VRChat launching   */
/* ------------------------------------------------------------------ */
let qlProfiles = []

function qlSaveProfiles () {
  api.saveSetting('quickLaunchProfiles', qlProfiles)
  qlSyncOscPorts().catch(err => console.warn('[quickLaunch] OSC port sync failed:', err.message))
}

function qlProfileRowHtml (p) {
  const { inPort, outPort } = oscPortsForProfileId(p.id)
  return `<div class="ql-profile-row" data-id="${esc(p.id)}">
    <div class="row" style="flex-wrap:wrap;gap:8px;align-items:center">
      <input type="checkbox" class="ql-sel" ${p.selected ? 'checked' : ''} title="Include in Launch selected">
      <input type="number" class="ql-id" value="${esc(p.id)}" min="0" max="50" title="Profile number (--profile=N)">
      <input type="text" class="ql-desc" value="${esc(p.desc || '')}" placeholder="Description" style="flex:1;min-width:120px">
      <label class="ql-flag"><input type="checkbox" class="ql-vr" ${p.vr ? 'checked' : ''}> VR</label>
      <span class="ql-flag" title="OSC ports for this profile - VRChat receives on the first, sends on the second">OSC ${inPort}→${outPort}</span>
      <button class="btn" style="padding:6px 10px" data-action="launch">Launch</button>
      <button class="btn danger" style="padding:6px 10px" data-action="remove">✖</button>
    </div>
    <div class="row" style="flex-wrap:wrap;gap:12px;margin-top:8px">
      <label class="ql-flag"><input type="checkbox" class="ql-debuggui" ${p.debugGui ? 'checked' : ''}> Debug GUI</label>
      <label class="ql-flag"><input type="checkbox" class="ql-sdklog" ${p.sdkLog ? 'checked' : ''}> SDK log</label>
      <label class="ql-flag"><input type="checkbox" class="ql-udonlog" ${p.udonLog ? 'checked' : ''}> UDON log</label>
      <label class="ql-flag">Max FPS <input type="number" class="ql-fps" value="${esc(p.maxFps || '')}" min="0"></label>
      <label class="ql-flag" title="MIDI input for this profile (VRChat's --midi launch option; part of the device name is enough)">MIDI <input type="text" class="ql-midi" list="qlMidiDevices" value="${esc(p.midi || '')}" placeholder="device" style="width:130px"></label>
      <input type="text" class="ql-custom" value="${esc(p.customArgs || '')}" placeholder="Custom parameters" style="flex:1;min-width:150px">
    </div>
    <div class="muted ql-row-out" style="margin-top:6px;font-size:.76rem"></div>
  </div>`
}

function qlRenderProfiles () {
  const el = $('qlProfiles')
  if (!el) return
  el.innerHTML = qlProfiles.length ? qlProfiles.map(qlProfileRowHtml).join('') : '<div class="muted" style="font-size:.8rem">No profiles yet - add one below.</div>'
}

// Pulls a row's current field values back into its backing profile object
// (identified by the row's stable data-id, not the editable profile-number
// input) so Launch/Launch-all/Remove always act on what's on screen.
function qlReadRow (rowEl) {
  const backingId = rowEl.dataset.id
  const p = qlProfiles.find(x => String(x.id) === String(backingId))
  if (!p) return null
  p.selected = rowEl.querySelector('.ql-sel').checked
  const newId = parseInt(rowEl.querySelector('.ql-id').value, 10)
  if (Number.isFinite(newId)) p.id = newId
  p.desc = rowEl.querySelector('.ql-desc').value
  p.vr = rowEl.querySelector('.ql-vr').checked
  p.debugGui = rowEl.querySelector('.ql-debuggui').checked
  p.sdkLog = rowEl.querySelector('.ql-sdklog').checked
  p.udonLog = rowEl.querySelector('.ql-udonlog').checked
  p.maxFps = rowEl.querySelector('.ql-fps').value
  p.midi = rowEl.querySelector('.ql-midi').value.trim()
  p.customArgs = rowEl.querySelector('.ql-custom').value
  return p
}

function qlReadInstanceInfo () {
  return {
    mode: $('qlInstMode').value,
    worldId: $('qlInstWorldId').value.trim(),
    location: $('qlInstLocation').value.trim(),
    access: $('qlInstAccess').value
  }
}

// Mirrors every non-default profile's OSC ports (see oscPortsForProfileId —
// profile 0 always matches this app's own primary send/receive ports, so
// only profiles 1+ need mirroring) into the Settings → OSC "extra targets"/
// "extra receivers" lists, so chatbox/AudioLink/avatar-param OSC reaches
// every simultaneously-launched VRChat instance, not just the default one.
// Tracks exactly what it last added (quickLaunchOscManaged) so it can
// cleanly add/remove its own entries as profiles change without touching
// anything the user configured by hand on the OSC settings page.
async function qlSyncOscPorts () {
  const derivedTargets = []
  const derivedReceivers = []
  for (const p of qlProfiles) {
    if ((Number(p.id) || 0) === 0) continue
    const { inPort, outPort } = oscPortsForProfileId(p.id)
    derivedTargets.push({ host: '127.0.0.1', port: inPort })
    derivedReceivers.push(outPort)
  }

  const prevManaged = await api.getSetting('quickLaunchOscManaged', { targets: [], receivers: [] })
  const savedTargets = await api.getSetting('extraOscTargets', [])
  const savedReceivers = await api.getSetting('extraOscReceivers', [])

  const keepTargets = savedTargets.filter(t => !prevManaged.targets.some(m => m.host === t.host && m.port === t.port))
  const keepReceivers = savedReceivers.filter(port => !prevManaged.receivers.includes(port))

  const mergedTargets = [...keepTargets, ...derivedTargets.filter(dt => !keepTargets.some(kt => kt.host === dt.host && kt.port === dt.port))]
  const mergedReceivers = [...new Set([...keepReceivers, ...derivedReceivers])]

  await applyExtraOscTargets(mergedTargets)
  await api.saveSetting('extraOscTargets', mergedTargets)
  if ($('extraOscTargets')) $('extraOscTargets').value = oscTargetsToText(mergedTargets)
  setText('extraOscTargetsOut', mergedTargets.length ? tl('Mirroring OSC to {n} extra target(s).', { n: mergedTargets.length }) : tl('Only the primary OSC send port is used.'))

  setExtraOscReceiverPorts(mergedReceivers)
  await api.saveSetting('extraOscReceivers', mergedReceivers)
  if ($('extraOscReceivers')) $('extraOscReceivers').value = oscPortsToText(mergedReceivers)
  setText('extraOscReceiversOut', mergedReceivers.length ? tl('Listening on {n} extra receive port(s).', { n: mergedReceivers.length }) : tl('Only the primary receive port is used.'))

  await api.saveSetting('quickLaunchOscManaged', { targets: derivedTargets, receivers: derivedReceivers })
}

function qlUpdateInstFieldsVisibility () {
  const mode = $('qlInstMode').value
  $('qlInstWorldId').style.display = mode === 'create' ? '' : 'none'
  $('qlInstLocation').style.display = mode === 'join' ? '' : 'none'
  $('qlInstAccess').style.display = mode === 'create' ? '' : 'none'
}

function qlRefreshExePath (r) {
  if (r && r.ok) {
    $('qlExePath').value = r.path
    setText('qlExeOut', r.isOverride ? tl('Using manually selected path.') : "Auto-detected from VRChat's registered launch handler.")
  } else {
    $('qlExePath').value = ''
    setText('qlExeOut', tl('Not found - VRChat may not be installed, or use Browse to set the path manually.'))
  }
}

if ($('qlProfiles')) {
  api.getSetting('quickLaunchProfiles', []).then(saved => {
    qlProfiles = Array.isArray(saved) ? saved : []
    qlRenderProfiles()
    qlSyncOscPorts().catch(err => console.warn('[quickLaunch] OSC port sync failed:', err.message))
  })
  api.quickLaunchResolveExe().then(qlRefreshExePath)
  qlUpdateInstFieldsVisibility()

  $('qlInstMode').addEventListener('change', qlUpdateInstFieldsVisibility)

  // MIDI device suggestions for the per-profile MIDI box (Web MIDI input names).
  if (navigator.requestMIDIAccess) {
    navigator.requestMIDIAccess().then(access => {
      const names = [...new Set([...access.inputs.values()].map(i => i.name).filter(Boolean))]
      $('qlMidiDevices').innerHTML = names.map(n => `<option value="${esc(n)}"></option>`).join('')
    }).catch(() => {})
  }

  // Window layout (auto-tile).
  api.quickLaunchDisplays().then(async list => {
    const sel = $('qlTileDisplay')
    sel.innerHTML = list.map(d => `<option value="${d.index}">${esc(d.label)}</option>`).join('')
    sel.value = String(await api.getSetting('quickLaunchTileDisplay', 0))
    if (!sel.value && list.length) sel.value = '0'
  }).catch(() => {})
  api.getSetting('quickLaunchAutoTile', false).then(v => { $('qlAutoTile').checked = !!v })
  $('qlTileDisplay').addEventListener('change', e => api.saveSetting('quickLaunchTileDisplay', Number(e.target.value) || 0))
  $('qlAutoTile').addEventListener('change', e => api.saveSetting('quickLaunchAutoTile', e.target.checked))
  const qlTileReport = r => setText('qlTileOut', r && r.ok ? tl('✅ Tiled {n} VRChat window(s).', { n: r.moved }) : `✗ ${(r && r.error) || tl('Could not tile')}`)
  $('qlTileNow').addEventListener('click', async () => { setText('qlTileOut', tl('Tiling…')); qlTileReport(await api.quickLaunchTile()) })
  api.on('quickLaunch:tiled', qlTileReport)

  $('qlAutoDetect').addEventListener('click', async () => {
    setText('qlExeOut', tl('Detecting…'))
    qlRefreshExePath(await api.quickLaunchResolveExe())
  })

  $('qlBrowseExe').addEventListener('click', async () => {
    const r = await api.quickLaunchBrowseExe()
    if (r.ok) qlRefreshExePath({ ok: true, path: r.path, isOverride: true })
  })

  $('qlAddProfile').addEventListener('click', () => {
    const usedIds = new Set(qlProfiles.map(p => p.id))
    let nextId = 0
    while (usedIds.has(nextId)) nextId++
    qlProfiles.push({ id: nextId, desc: '', vr: false, debugGui: false, sdkLog: false, udonLog: false, maxFps: '', midi: '', customArgs: '', selected: true })
    qlSaveProfiles()
    qlRenderProfiles()
  })

  $('qlLaunchAll').addEventListener('click', async () => {
    document.querySelectorAll('#qlProfiles .ql-profile-row').forEach(qlReadRow)
    qlSaveProfiles()
    const selected = qlProfiles.filter(p => p.selected)
    if (!selected.length) { setText('qlLaunchOut', tl('No profiles selected.')); return }
    setText('qlLaunchOut', tl('Launching {n} profile(s)…', { n: selected.length }))
    const r = await api.quickLaunchLaunchAll(selected, qlReadInstanceInfo())
    if (!r.ok) { setText('qlLaunchOut', '✗ ' + (r.error || 'failed')); return }
    const okCount = r.results.filter(x => x.ok).length
    const failMsgs = r.results.filter(x => !x.ok).map(x => `profile ${x.id}: ${x.error}`)
    setText('qlLaunchOut', tl('✅ Launched {a}/{b}', { a: okCount, b: selected.length }) + (failMsgs.length ? ` - ${failMsgs.join('; ')}` : ''))
  })

  $('qlProfiles').addEventListener('change', e => {
    const row = e.target.closest('.ql-profile-row')
    if (row) { qlReadRow(row); qlSaveProfiles() }
  })

  $('qlProfiles').addEventListener('click', async e => {
    const btn = e.target.closest('button[data-action]')
    if (!btn) return
    const row = btn.closest('.ql-profile-row')
    const p = qlReadRow(row)
    if (!p) return
    if (btn.dataset.action === 'remove') {
      qlProfiles = qlProfiles.filter(x => x !== p)
      qlSaveProfiles()
      qlRenderProfiles()
      return
    }
    if (btn.dataset.action === 'launch') {
      const out = row.querySelector('.ql-row-out')
      out.textContent = tl('Launching…')
      qlSaveProfiles()
      const r = await api.quickLaunchLaunch(p, qlReadInstanceInfo())
      out.textContent = r.ok ? tl('✅ Launched (pid {pid})', { pid: r.pid }) : `✗ ${r.error || 'failed'}`
    }
  })
}

$('desktopHudEdit').addEventListener('click', async () => {
  try {
    const result = await api.hudEdit()
    setText('desktopHudOut', result.ok ? tl('HUD editor opened. Escape returns to VRChat.') : result.inputError || tl('Could not open HUD editor'))
  } catch (error) { setText('desktopHudOut', String(error.message || error)) }
})

/* ---------------- Start apps with VRChat (auto-launch) ---------------- */
function renderAutoLaunch (apps) {
  const el = $('alList'); if (!el) return
  if (!apps || !apps.length) { el.textContent = tl('No programs yet.'); return }
  el.innerHTML = apps.map(a => {
    const name = String(a.path || '').split(/[\\/]/).pop()
    const opt = (v, label) => `<option value="${v}"${a.mode === v ? ' selected' : ''}>${label}</option>`
    return `<div class="al-row" data-id="${esc(a.id)}" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:6px 0;border-top:1px solid var(--border)">
      <label class="switch" title="Enabled"><input type="checkbox" class="al-enabled"${a.enabled !== false ? ' checked' : ''}></label>
      <div class="grow" style="min-width:160px"><b>${esc(name)}</b><div class="muted" style="font-size:.7rem;overflow:hidden;text-overflow:ellipsis" title="${esc(a.path)}">${esc(a.path)}</div></div>
      <select class="al-mode" style="max-width:120px">${opt('always', 'Always')}${opt('vr', 'VR only')}${opt('desktop', 'Desktop only')}</select>
      <input type="text" class="al-args" placeholder="arguments" value="${esc((a.args || []).map(x => /\s/.test(x) ? `"${x}"` : x).join(' '))}" style="max-width:160px">
      <label class="switch" title="Close it when VRChat exits (programs started from a shortcut can't be closed)"><input type="checkbox" class="al-close"${a.closeWithVRChat ? ' checked' : ''}> close with VRChat</label>
      <button class="btn ghost al-test" title="Start it now">▶</button>
      <button class="btn danger al-remove" title="Remove">✕</button>
    </div>`
  }).join('')
}
async function loadAutoLaunch () { try { renderAutoLaunch(await api.autoLaunchList()) } catch (_) {} }
$('alAdd').addEventListener('click', async () => renderAutoLaunch(await api.autoLaunchAdd()))
$('alList').addEventListener('change', async e => {
  const row = e.target.closest('.al-row'); if (!row) return
  const id = row.dataset.id
  if (e.target.classList.contains('al-enabled')) renderAutoLaunch(await api.autoLaunchUpdate(id, { enabled: e.target.checked }))
  else if (e.target.classList.contains('al-close')) renderAutoLaunch(await api.autoLaunchUpdate(id, { closeWithVRChat: e.target.checked }))
  else if (e.target.classList.contains('al-mode')) renderAutoLaunch(await api.autoLaunchUpdate(id, { mode: e.target.value }))
  else if (e.target.classList.contains('al-args')) renderAutoLaunch(await api.autoLaunchUpdate(id, { args: e.target.value }))
})
$('alList').addEventListener('click', async e => {
  const row = e.target.closest('.al-row'); if (!row) return
  if (e.target.closest('.al-remove')) renderAutoLaunch(await api.autoLaunchRemove(row.dataset.id))
  else if (e.target.closest('.al-test')) api.autoLaunchTest(row.dataset.id)
})
api.on('autolaunch:log', m => setText('alLog', String(m || '')))
document.querySelector('[data-tab="quicklaunch"]').addEventListener('click', loadAutoLaunch)

/* ---------------- VRChat server status banner (status.vrchat.com) ---------------- */
function renderVrcServerStatus (st) {
  const el = $('vrcStatusBanner'); if (!el) return
  if (!st || st.ok) { el.style.display = 'none'; return }
  const what = [...(st.components || []), ...(st.incidents || [])]
  el.style.borderLeftColor = st.indicator === 'critical' || st.indicator === 'major' ? '#ef4444' : '#f59e0b'
  el.innerHTML = `<b>⚠️ VRChat: ${esc(st.description || tl('Service issue'))}</b>${what.length ? `<div class="muted" style="font-size:.78rem;margin-top:2px">${esc(what.join(', '))}</div>` : ''}`
  el.style.display = ''
}
$('vrcStatusBanner').addEventListener('click', () => api.openExternal ? api.openExternal('https://status.vrchat.com') : window.open('https://status.vrchat.com'))
api.on('vrcServerStatus', renderVrcServerStatus)
api.vrcServerStatusGet().then(renderVrcServerStatus).catch(() => {})

/* ---------------- Face & Hand Tracking (webcam -> OSC) ---------------- */
const FT_SMOOTH = [{ label: 'off', minCutoff: 10, beta: 0 }, { label: 'low', minCutoff: 4, beta: 0.5 }, { label: 'medium', minCutoff: 1.5, beta: 0.3 }, { label: 'high', minCutoff: 0.8, beta: 0.1 }, { label: 'max', minCutoff: 0.3, beta: 0.05 }]
const FT_GESTURE = ['neutral', 'fist', 'open', 'point', 'victory', 'rock', 'gun', 'thumbs up']
const FT_STATE = { stopped: 'off', starting: 'starting…', running: 'running', error: 'error' }
let ftLast = null
async function ftLoadCameras () {
  const sel = $('ftCamera'); if (!sel) return
  let devs = []
  try { devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput') } catch (_) {}
  const cur = (ftLast && ftLast.camera && ftLast.camera.deviceId) || ''
  sel.innerHTML = '<option value="">Default camera</option>' + devs.map((d, i) => `<option value="${esc(d.deviceId)}">${esc(d.label || 'Camera ' + (i + 1))}</option>`).join('')
  sel.value = devs.some(d => d.deviceId === cur) ? cur : ''
  ftProbeCamera(sel.value)
}
// What the selected camera supports (MediaStreamTrack.getCapabilities()).
// While tracking runs, the tracker window reports it (no second camera open).
const ftCamCaps = new Map() // deviceId ('' = default) -> { caps, label }
let ftProbing = null
async function ftProbeCamera (deviceId) {
  const t = ftLast && ftLast.tracker
  if (ftLast && ftLast.running && t && t.caps && (!deviceId || deviceId === t.deviceId)) { ftCamCaps.set(deviceId, { caps: t.caps, label: t.camera }); ftFillModes(); return }
  if (ftCamCaps.has(deviceId)) { ftFillModes(); return }
  if (ftProbing === deviceId) return
  ftProbing = deviceId
  setText('ftCamInfo', tl('Reading camera…'))
  let stream = null
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: deviceId ? { deviceId: { exact: deviceId } } : true })
    const track = stream.getVideoTracks()[0]
    const k = track && track.getCapabilities ? track.getCapabilities() : {}
    ftCamCaps.set(deviceId, { caps: { width: k.width, height: k.height, frameRate: k.frameRate }, label: track ? track.label : '' })
  } catch (err) {
    ftCamCaps.set(deviceId, { caps: null, label: '', error: (err && err.name === 'NotReadableError') ? 'camera is busy in another app' : (err && err.message) || 'camera unavailable' })
  } finally {
    if (stream) stream.getTracks().forEach(tr => tr.stop())
    ftProbing = null
  }
  ftFillModes()
}
// Fill Resolution / FPS with only the modes this camera has, plus Auto.
function ftFillModes () {
  const M = window.KnCameraModes; if (!M) return
  const cam = (ftLast && ftLast.camera) || {}
  const deviceId = $('ftCamera').value || ''
  const info = ftCamCaps.get(deviceId) || { caps: null }
  const caps = info.caps
  const auto = M.autoMode(caps)
  const resList = M.resolutionsFor(caps)
  const fpsList = M.fpsFor(caps)
  const curRes = cam.width ? `${cam.width}x${cam.height}` : 'auto'
  let resHtml = `<option value="auto">Auto - ${auto.width}×${auto.height} (recommended)</option>` + resList.map(r => `<option value="${r.width}x${r.height}">${esc(M.label(r))}</option>`).join('')
  if (curRes !== 'auto' && !resList.some(r => `${r.width}x${r.height}` === curRes)) resHtml += `<option value="${esc(curRes)}">${esc(curRes.replace('x', '×'))} (not reported by this camera)</option>`
  let fpsHtml = `<option value="0">Auto - ${auto.fps} fps</option>` + fpsList.map(f => `<option value="${f}">${f} fps</option>`).join('')
  if (cam.fps && !fpsList.includes(cam.fps)) fpsHtml += `<option value="${esc(cam.fps)}">${esc(cam.fps)} fps (not reported by this camera)</option>`
  if (document.activeElement !== $('ftRes')) { $('ftRes').innerHTML = resHtml; $('ftRes').value = curRes }
  if (document.activeElement !== $('ftFps')) { $('ftFps').innerHTML = fpsHtml; $('ftFps').value = String(cam.fps || 0) }
  ftCamInfoText()
}
function ftCamInfoText () {
  const cam = (ftLast && ftLast.camera) || {}
  const t = (ftLast && ftLast.tracker) || {}
  const info = ftCamCaps.get($('ftCamera').value || '') || {}
  const caps = info.caps
  const max = caps && caps.width && caps.width.max ? `up to ${caps.width.max}×${caps.height.max}${caps.frameRate && caps.frameRate.max ? ` @ ${Math.round(caps.frameRate.max)} fps` : ''}` : ''
  let text = info.error ? `⚠️ Couldn't read this camera's modes (${info.error}) - showing common ones.` : max ? `This camera supports ${max}.` : ''
  if (ftLast && ftLast.running && t.width) {
    const want = cam.width ? `${cam.width}×${cam.height}` : 'Auto'
    const got = `${t.width}×${t.height}${t.frameRate ? ' @ ' + t.frameRate + ' fps' : ''}`
    const differs = cam.width && (cam.width !== t.width || cam.height !== t.height)
    text += ` Now running at ${got}${differs ? ` (asked for ${want}; the camera picked its closest mode)` : ''}.`
  }
  if (cam.width && cam.width > 1280) text += ' Higher than 720p doesn\'t improve tracking much - it mainly costs CPU.'
  setText('ftCamInfo', text.trim() || ' - ')
}
function ftBar (label, v, signed) {
  const n = Math.max(signed ? -1 : 0, Math.min(1, Number(v) || 0))
  const left = signed ? (n < 0 ? 50 + n * 50 : 50) : 0; const width = signed ? Math.abs(n) * 50 : n * 100
  return `<span class="muted">${esc(label)}</span><div style="position:relative;height:10px;background:var(--border);border-radius:5px;overflow:hidden"><div style="position:absolute;left:${left}%;width:${width}%;top:0;bottom:0;background:var(--accent)"></div></div>`
}
function ftRender (s) {
  if (!s) return
  ftLast = s
  const t = s.tracker || {}
  setText('ftState', s.running ? (FT_STATE[t.state] || t.state || 'running') : (t.state === 'error' ? 'error' : tl('off')))
  setText('ftOut', t.state === 'error' ? '⚠️ ' + (t.error || tl('Error')) : s.running ? `${t.camera ? '📷 ' + t.camera + ' · ' : ''}${t.width ? t.width + '×' + t.height : ''}` : 'Stopped')
  const hands = s.hands || {}
  const tk = s.tracker || {}; const tm = tk.ms || {}
  const perf = tk.ms ? ` · ${tk.gpu === false ? 'CPU' : 'GPU'} · ${tm.frame || 0} ms/frame (face ${tm.face || 0}, hands ${tm.hands || 0}, body ${tm.pose || 0}${tm.tongue ? `, tongue ${tm.tongue}` : ''})` : ''
  setText('ftStats', s.running ? `${s.fps || 0} fps · face ${s.face ? '✅' : ' - '} · hands ${hands.Left ? 'L' : '–'}${hands.Right ? 'R' : '–'} · ${s.sent || 0} values sent${perf}` : 'Not running')
  const v = s.values || {}
  let bars = ''
  if (s.face) bars += ftBar('Jaw open', v.JawOpen) + ftBar('Smile L / R', ((v.SmileLeft || 0) + (v.SmileRight || 0)) / 2) + ftBar('Eye open L', v.EyeOpenLeft) + ftBar('Eye open R', v.EyeOpenRight) + ftBar('Brow up', v.BrowUp) + ftBar('Pucker', v.Pucker) + (tk.ms && tk.ms.tongue ? ftBar('Tongue out', v.TongueOut) : '') + ftBar('Look X', v.EyeX, true) + ftBar('Head yaw', v.HeadYaw, true)
  for (const side of ['Left', 'Right']) {
    const c = (s.curls || {})[side]; if (!c) continue
    bars += `<span class="muted"><b>${side} hand</b></span><span class="muted">${esc(FT_GESTURE[c.gesture] || '')}</span>`
    for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) bars += ftBar(`${f}`, c[f])
  }
  $('ftBars').innerHTML = bars
  const a = s.avatar
  $('ftAvatar').innerHTML = a
    ? `<b>${esc(a.name || a.id)}</b><br>${a.fullFaceTracking ? 'Avatar uses its own face tracking - no FT parameters sent.<br>' : ''}${Number(s.faceParams) || 0} face parameters · ${Number(s.handParams) || 0} hand parameters${s.nativeEyes && (s.nativeEyes.gaze || s.nativeEyes.lid) ? ' · VRChat native eye tracking' : ''}`
    : 'No avatar yet - change or reset your avatar in VRChat (with OSC on).'
  const m = s.models || {}
  $('ftModels').innerHTML = ['face', 'hand', 'pose', 'tongue'].map(k => `<div class="row" style="gap:6px;align-items:center;margin-top:4px"><span style="min-width:90px">${{ face: '🙂 Face', hand: '✋ Hands', pose: '🧍 Body', tongue: '👅 Tongue' }[k]}</span><span class="muted">${m[k] && m[k].ready ? `✅ ready (${(m[k].size / 1048576).toFixed(1)} MB)` : 'not downloaded'}</span><button class="btn ghost ft-dl" data-kind="${k}" style="margin-left:auto;padding:3px 8px;font-size:.75rem">${m[k] && m[k].ready ? 'Re-download' : 'Download'}</button><button class="btn ghost ft-import" data-kind="${k}" style="padding:3px 8px;font-size:.75rem">From file…</button></div>`).join('')
  if (tk.tongueError) $('ftModels').insertAdjacentHTML('beforeend', `<div class="muted" style="margin-top:4px">⚠️ Tongue: ${esc(tk.tongueError)}</div>`)
  const c = s.config || {}
  ftRenderBody(s)
  if ($('ftJumpSens') && document.activeElement !== $('ftJumpSens') && c.jumpSensitivity) $('ftJumpSens').value = c.jumpSensitivity
  if (document.activeElement !== $('ftBodySource')) $('ftBodySource').value = c.bodySource || 'camera'
  $('ftKinectSeated').checked = !!c.kinectSeated
  $('ftKinectRow').style.display = c.bodySource === 'kinect' ? '' : 'none'
  const kn = s.kinect
  const knText = !kn ? 'Starts with tracking. Needs the Kinect for Windows Runtime 1.8 and the Kinect\'s power adapter.'
    : kn.state === 'running' ? `Kinect running${kn.mode === 'seated' ? ' (seated)' : ''} · ${kn.fps || 0} fps · ${kn.person ? 'you are tracked ✅' : 'step in front of the Kinect'}`
      : kn.state === 'building' ? 'Preparing the Kinect bridge (first time only)…'
        : kn.state === 'error' ? '⚠️ ' + (kn.error || 'Kinect error')
          : kn.state === 'waiting' ? '⏳ ' + (kn.note || 'Waiting for the Kinect…')
            : (kn.note || 'Kinect stopped')
  setText('ftKinectOut', knText)
  for (const [id, key] of [['ftBody', 'body'], ['ftBodyTrackers', 'bodyTrackers'], ['ftBodyParams', 'bodyParams'], ['ftJump', 'jump'], ['ftFace', 'face'], ['ftTongue', 'tongue'], ['ftEyes', 'eyes'], ['ftHead', 'head'], ['ftHands', 'hands'], ['ftNativeEyes', 'nativeEyes'], ['ftLeaveStatusToggles', 'leaveStatusToggles'], ['ftMirror', 'mirror'], ['ftSendAll', 'sendAll']]) if ($(id) && document.activeElement !== $(id)) $(id).checked = !!c[key]
  if (document.activeElement !== $('ftIntensity')) { $('ftIntensity').value = c.intensity || 1; setText('ftIntensityV', Number(c.intensity || 1).toFixed(1)) }
  const smooth = FT_SMOOTH.findIndex(p => p.minCutoff === c.minCutoff && p.beta === c.beta)
  if (smooth >= 0 && document.activeElement !== $('ftSmooth')) { $('ftSmooth').value = smooth; setText('ftSmoothV', FT_SMOOTH[smooth].label) }
  const cam = s.camera || {}
  // tracker reported this camera's capabilities: use them for the lists
  const tr = s.tracker || {}
  if (s.running && tr.caps) ftCamCaps.set($('ftCamera').value || '', { caps: tr.caps, label: tr.camera })
  ftFillModes()
  if (document.activeElement !== $('ftGpu')) $('ftGpu').checked = !!s.gpuSetting
  $('ftAutoStart').checked = !!cam.autoStart
  const gpuNote = s.gpuSetting === !!s.hwAccel ? '' : (s.gpuSetting ? '↻ Restart KitsuNexus to start using the graphics card.' : '↻ Restart KitsuNexus to switch the graphics card off again.')
  $('ftGpuNote').textContent = gpuNote; $('ftGpuNote').style.display = gpuNote ? '' : 'none'
  $('ftHandsN').value = cam.handsEveryN || 1; setText('ftHandsNV', cam.handsEveryN || 1)
  $('ftPoseN').value = cam.poseEveryN || 1; setText('ftPoseNV', cam.poseEveryN || 1)
  if (document.activeElement !== $('ftHeight')) { $('ftHeight').value = c.height || 1.7; setText('ftHeightV', Number(c.height || 1.7).toFixed(2)) }
  const parts = c.trackerParts || {}
  document.querySelectorAll('#ftParts input[data-part]').forEach(i => { i.checked = !!parts[i.dataset.part] })
  if (s.calibrating) setText('ftCalOut', tl('⏳ Calibrating - hold still…'))
  else if (s.calibrated && $('ftCalOut').textContent === tl('⏳ Calibrating - hold still…')) setText('ftCalOut', tl('✅ Calibrated'))
  else if (!$('ftCalOut').textContent) setText('ftCalOut', s.calibrated ? tl('✅ Calibrated') : tl('Not calibrated'))
}
function ftRenderBody (s) {
  const c = s.config || {}; const b = s.body
  if (!c.body) { setText('ftBodyStats', tl('Body tracking off')); $('ftBodyBars').innerHTML = ''; return }
  if (!s.running) { setText('ftBodyStats', tl('Not running')); $('ftBodyBars').innerHTML = ''; return }
  if (!b || !b.detected) { setText('ftBodyStats', tl('No body in view - step back from the camera')); $('ftBodyBars').innerHTML = ''; return }
  setText('ftBodyStats', `Body ✅ · legs ${b.legsVisible ? '✅' : ' - (out of view)'}${c.bodyTrackers ? ' · trackers: ' + (b.trackers.length ? b.trackers.join(', ') : 'none') : ''}${c.bodyParams ? ` · ${Number(s.bodyParams) || 0} BT params on avatar` : ''}${c.jump ? ` · jumps: ${Number(s.jumps) || 0}` : ''}`)
  const v = b.values || {}
  let bars = ''
  for (const [label, key, signed] of [['L leg fwd', 'BT/LeftUpperLegX', true], ['R leg fwd', 'BT/RightUpperLegX', true], ['L knee', 'BT/LeftKnee'], ['R knee', 'BT/RightKnee'], ['Crouch', 'BT/Crouch'], ['Lean fwd', 'BT/SpineBend', true], ['Lean side', 'BT/SpineSide', true], ['L arm up', 'BT/LeftUpperArmZ', true], ['R arm up', 'BT/RightUpperArmZ', true]]) {
    if (key in v) bars += ftBar(label, v[key], signed)
  }
  $('ftBodyBars').innerHTML = bars
}
for (const [id, key] of [['ftBody', 'body'], ['ftBodyTrackers', 'bodyTrackers'], ['ftBodyParams', 'bodyParams'], ['ftJump', 'jump']]) $(id).addEventListener('change', e => ftCfg({ [key]: e.target.checked }))
$('ftJumpSens').addEventListener('change', e => ftCfg({ jumpSensitivity: e.target.value }))
$('ftBodySource').addEventListener('change', e => ftCfg({ bodySource: e.target.value }))
$('ftKinectSeated').addEventListener('change', e => ftCfg({ kinectSeated: e.target.checked }))
$('ftParts').addEventListener('change', e => { const i = e.target.closest('input[data-part]'); if (i) ftCfg({ trackerParts: { [i.dataset.part]: i.checked } }) })
$('ftHeight').addEventListener('input', e => setText('ftHeightV', Number(e.target.value).toFixed(2)))
$('ftHeight').addEventListener('change', e => ftCfg({ height: Number(e.target.value) }))
$('ftPoseN').addEventListener('input', e => setText('ftPoseNV', e.target.value))
$('ftPoseN').addEventListener('change', e => ftCam({ poseEveryN: Number(e.target.value) }))
async function ftRefresh () { try { ftRender(await api.trackingStatus()) } catch (_) {} }
const ftCfg = patch => api.trackingConfig(patch).then(ftRender)
for (const [id, key] of [['ftFace', 'face'], ['ftTongue', 'tongue'], ['ftEyes', 'eyes'], ['ftHead', 'head'], ['ftHands', 'hands'], ['ftNativeEyes', 'nativeEyes'], ['ftLeaveStatusToggles', 'leaveStatusToggles'], ['ftMirror', 'mirror'], ['ftSendAll', 'sendAll']]) $(id).addEventListener('change', e => ftCfg({ [key]: e.target.checked }))
$('ftIntensity').addEventListener('input', e => setText('ftIntensityV', Number(e.target.value).toFixed(1)))
$('ftIntensity').addEventListener('change', e => ftCfg({ intensity: Number(e.target.value) }))
$('ftSmooth').addEventListener('input', e => setText('ftSmoothV', FT_SMOOTH[e.target.value].label))
$('ftSmooth').addEventListener('change', e => { const p = FT_SMOOTH[e.target.value]; ftCfg({ minCutoff: p.minCutoff, beta: p.beta }) })
const ftCam = patch => api.trackingCamera(patch).then(ftRender)
$('ftCamera').addEventListener('change', async e => { await ftCam({ deviceId: e.target.value }); ftProbeCamera(e.target.value) })
$('ftRes').addEventListener('change', e => { const v = e.target.value; if (v === 'auto') ftCam({ width: 0, height: 0 }); else { const [w, h] = v.split('x').map(Number); ftCam({ width: w, height: h }) } })
$('ftFps').addEventListener('change', e => ftCam({ fps: Number(e.target.value) }))
$('ftGpu').addEventListener('change', e => ftCam({ gpu: e.target.checked }))
$('ftAutoStart').addEventListener('change', e => ftCam({ autoStart: e.target.checked }))
$('ftHandsN').addEventListener('input', e => setText('ftHandsNV', e.target.value))
$('ftHandsN').addEventListener('change', e => ftCam({ handsEveryN: Number(e.target.value) }))
$('ftCamRefresh').addEventListener('click', () => { ftCamCaps.clear(); ftLoadCameras() })
$('ftStart').addEventListener('click', async () => {
  setText('ftOut', tl('Starting…'))
  const r = await api.trackingStart()
  if (!r.ok) setText('ftOut', '⚠️ ' + (r.error || tl('Could not start')))
  ftRefresh()
})
$('ftStop').addEventListener('click', async () => { await api.trackingStop(); $('ftPreview').removeAttribute('src'); ftRefresh() })
$('ftCalibrate').addEventListener('click', async () => { if (!(ftLast && ftLast.running)) { setText('ftCalOut', tl('Start tracking first')); return } setText('ftCalOut', tl('⏳ Calibrating - hold still…')); await api.trackingCalibrate(2) })
$('ftCalReset').addEventListener('click', async () => { setText('ftCalOut', tl('Not calibrated')); ftRender(await api.trackingResetCalibration()) })
// Single-expression calibration: refreshed while its section is open.
function ftRenderShapes (list) {
  const want = $('ftShapeFilter').value.trim().toLowerCase()
  const rows = list.filter(s => s.name.toLowerCase().includes(want))
  const el = $('ftShapeList')
  const key = rows.map(s => s.name).join()
  if (el.dataset.key !== key) {
    el.dataset.key = key
    el.innerHTML = rows.map(s => `<div class="row" data-shape="${esc(s.name)}" style="gap:6px;align-items:center;padding:2px 0;flex-wrap:nowrap"><span style="flex:1;overflow:hidden;text-overflow:ellipsis">${esc(s.name)}</span><span class="muted ft-sv" style="width:74px;text-align:right"></span>${[['neutral', 'Rest'], ['max', 'Full'], ['reset', '↺']].map(([w, t]) => `<button class="btn ghost" data-what="${w}" style="padding:2px 8px;font-size:.72rem" aria-label="${w === 'reset' ? 'Reset' : t} ${esc(s.name)}">${t}</button>`).join('')}</div>`).join('')
  }
  rows.forEach((s, i) => { const row = el.children[i]; row.querySelector('.ft-sv').textContent = `${s.raw.toFixed(2)} → ${s.value.toFixed(2)}`; row.querySelector('[data-what="reset"]').disabled = !s.custom })
}
async function ftRefreshShapes () {
  if (!$('ftShapes').open || $('ftShapes').offsetParent === null) return
  const list = await api.trackingShapes().catch(() => [])
  if (!list.length) setText('ftShapeOut', tl('Start tracking and show your face to the camera.'))
  else if ($('ftShapeOut').textContent === tl('Start tracking and show your face to the camera.')) setText('ftShapeOut', '')
  ftRenderShapes(list)
}
setInterval(ftRefreshShapes, 400)
$('ftShapeFilter').addEventListener('input', ftRefreshShapes)
$('ftShapeList').addEventListener('click', async e => {
  const b = e.target.closest('button[data-what]'); if (!b) return
  const name = b.closest('[data-shape]').dataset.shape
  const r = await api.trackingCalibrateShape(name, b.dataset.what)
  setText('ftShapeOut', r.ok ? `✅ ${name}: ${{ neutral: 'rest', max: 'full', reset: 'reset' }[b.dataset.what]} saved` : r.error)
  if (r.ok) ftRenderShapes(r.shapes)
})
$('ftReloadAvatar').addEventListener('click', async () => ftRender(await api.trackingReloadAvatar()))
$('ftUnityTool').addEventListener('click', async () => {
  const r = await api.trackingOpenUnityTool()
  $('ftUnityToolOut').textContent = r && r.ok ? "Opened - copy the KitsuNexusTracking folder into your avatar project's Assets (see README.md)." : ("Couldn't open it: " + ((r && r.error) || tl('unknown error')))
})
$('ftModels').addEventListener('click', async e => {
  const dl = e.target.closest('.ft-dl'); const im = e.target.closest('.ft-import')
  if (dl) { dl.disabled = true; dl.textContent = tl('Downloading…'); const r = await api.trackingDownloadModel(dl.dataset.kind); if (!r.ok) setText('ftOut', '⚠️ ' + r.error); ftRefresh() }
  if (im) { const r = await api.trackingImportModel(im.dataset.kind); if (!r.ok && r.error !== 'cancelled') setText('ftOut', '⚠️ ' + r.error); ftRefresh() }
})
api.on('tracking:modelProgress', ({ kind, progress }) => { const b = document.querySelector(`.ft-dl[data-kind="${kind}"]`); if (b) b.textContent = tl('Downloading… {n}%', { n: Math.round(progress * 100) }) })
api.on('tracking:status', s => { if ($('facetracking').classList.contains('active')) ftRender(s); else ftLast = s })
api.on('tracking:preview', img => { if ($('facetracking').classList.contains('active')) $('ftPreview').src = img })
// Preview frames only while this tab is open.
document.querySelectorAll('.navbtn').forEach(b => b.addEventListener('click', () => api.trackingPreview(b.dataset.tab === 'facetracking')))
document.querySelector('[data-tab="facetracking"]').addEventListener('click', () => { ftRefresh(); ftLoadCameras() })
