const { app, BrowserWindow, ipcMain, Tray, Menu, shell, dialog, clipboard, nativeImage, protocol, desktopCapturer, safeStorage } = require('electron')
const path = require('path')
const fs = require('fs')
const { spawn, execFile } = require('child_process')
const axios = require('./modules/diagnostics/lazyAxios')
app.setName('KitsuNexus')
// discord-rpc (unmaintained since 2020) bundles node-fetch 2 -> whatwg-url -> tr46, which loads
// Node's deprecated built-in `punycode` and prints DEP0040 on every Rich Presence start. It is
// harmless and there is no newer discord-rpc to move to, so only that one code is filtered;
// every other warning still prints through Node's default handler.
{
  const defaultWarningHandlers = process.listeners('warning')
  process.removeAllListeners('warning')
  process.on('warning', warning => {
    if (warning && warning.code === 'DEP0040') return
    for (const handler of defaultWarningHandlers) handler(warning)
  })
}
// Every main-process request without its own User-Agent identifies as
// "KitsuNexus/<version> (+GitHub link)" so servers can recognise/whitelist the app.
const { USER_AGENT } = require('./modules/diagnostics/userAgent')
require('./modules/diagnostics/userAgent').installDefaultUserAgent() // axios gets it in lazyAxios.js
// A duplicate launch must exit before initializing collectors or windows.
const isPrimaryInstance = app.requestSingleInstanceLock()
if (!isPrimaryInstance) { app.quit(); process.exit(0) }
const { writeRuntimeError } = require('./modules/diagnostics/runtimeErrors')
// The main window has no Node, so its own modules are served to it (must run before 'ready').
const pageModules = require('./modules/security/pageModules')
pageModules.registerScheme(protocol, ['kn-widget'])
function recordRuntimeError (kind, err) {
  console.error(`[${kind}]`, err)
  writeRuntimeError(app.getPath('userData'), kind, err)
}
// Catch unexpected asynchronous errors early, including those thrown while
// other modules initialize. Preserve details on disk for intermittent faults.
process.on('uncaughtException', err => recordRuntimeError('uncaughtException', err))
process.on('unhandledRejection', err => recordRuntimeError('unhandledRejection', err))
const settings = require('./settings')
// Pages see a stand-in for each saved key; only the calls that need a key get the real one.
const { createSecretSettings, isLoginSetting } = require('./modules/security/secretSettings')
const secretSettings = createSecretSettings(settings)
secretSettings.wrap(ipcMain)
// Discard server-issued access tokens written to disk by older builds.
if (settings.get('oauth.twitch', {})?.serverManaged) settings.set('oauth.twitch', {})
const { createCommunityBooster } = require('./modules/integrations/discord/communityBooster')
const { safeHttpUrl } = require('./modules/security/rendererContent')

// ffmpeg-static's own path points inside app.asar when packaged, which can't
// be executed directly - asarUnpack (package.json build config) places the
// real binary alongside it under app.asar.unpacked, so redirect there.
// Resolved lazily (not at module load) since app.isPackaged isn't safe to
// read before Electron has fully initialized the main process.
function getFfmpegBinPath () {
  const p = require('ffmpeg-static')
  return app.isPackaged ? p.replace('app.asar', 'app.asar.unpacked') : p
}

const { getNowPlaying, getSpotifyLive, setPreferredSource, getPreferredSource, getSources } = require('./modules/media/nowPlaying')
const lyrics = require('./modules/media/lyrics')

const { startComponentStats, stopComponentStats } = require('./modules/stats/componentStats')
const { startNetworkStats, stopNetworkStats } = require('./modules/stats/networkStats')
const { startPulsoid, stopPulsoid } = require('./modules/heartrate/providers/pulsoid/client')
const { startHyperate, stopHyperate } = require('./modules/heartrate/providers/hyperate/client')
const { startDeviceBridge, stopDeviceBridge, submitDeviceBpm } = require('./modules/heartrate/devices/bridge')
const pulsoidOAuth = require('./modules/heartrate/providers/pulsoid/oauth')
const hrAnalytics = require('./modules/heartrate/core/analytics')
const hrOsc = require('./modules/heartrate/osc/profiles')
const { startWindowActivity, stopWindowActivity } = require('./modules/activity/windowActivity')
const { startAfk, stopAfk } = require('./modules/activity/afkModule')
const { connectTikTok, disconnectTikTok, startTikTokFollowers, stopTikTokFollowers } = require('./modules/live/tiktokModule')
const { startTwitch, stopTwitch, getTwitchState } = require('./modules/live/twitch/followers')
const { startKick, stopKick } = require('./modules/live/kickModule')
const { getTikTokTtsAudio, TIKTOK_VOICES } = require('./modules/live/tiktokTts')
const { intelliRewrite, AI_PROVIDERS } = require('./modules/ai/intelliChat')
const aiProviders = require('./modules/ai/aiProviders')
const { translateText, TRANSLATE_PROVIDERS, TRANSLATE_TIER_LABELS } = require('./modules/ai/translateProviders')
const { speak, listSapiVoices, listStreamElementsVoices, TTS_PROVIDERS } = require('./modules/ai/ttsProviders')
const { transcribeCloud, transcribeLocal, configureModelsDir, STT_CLOUD_PROVIDERS, STT_LOCAL_MODELS } = require('./modules/ai/speechToText')
const { interpretCommand, summarizeSearchResults } = require('./modules/ai/assistantBrain')
const { searchWeb } = require('./modules/ai/webSearch')
const i18n = require('./modules/i18n/i18n')
const { loginTwitch, TWITCH_REDIRECT } = require('./modules/oauth/providers/twitch')
const { loginDiscordIdentity } = require('./modules/oauth/providers/discordIdentity')
const twitchInteractive = require('./modules/live/twitch/interactive')
const { startDiscord, stopDiscord, updateActivity, setVrcContext, setExtraOscTargets: setDiscordExtraOscTargets, getVrcContextSnapshot, getDiscordUserId } = require('./modules/integrations/discord/discord')
const { startStatusPush, stopStatusPush } = require('./modules/integrations/discord/statusPush')
// KitsuNexus backend (feature/discord-backend-server, deployed separately)
// for the Discord Activity panel + official shared bot — holds the bot
// token/OAuth secret, never this app. Defaults to the official NekoSuneVR
// deployment, but users may point this at their own
// self-hosted instance instead (see #nekosuneBackendUrl in index.html), since
// a self-hoster runs their own backend with their own bot/OAuth app entirely;
// the desktop Rich Presence ID comes from that server's public config endpoint.
const DEFAULT_NEKOSUNE_BACKEND_URL = 'https://kitsunexus.nekosunevr.co.uk'
function getNekosuneBackendUrl () {
  return String(settings.get('nekosuneBackendUrl', '') || '').trim() || DEFAULT_NEKOSUNE_BACKEND_URL
}
const { startVrcWorld, stopVrcWorld, getVrcWorld, setEventListener: setVrcWorldEventListener, setLineListener: setVrcWorldLineListener } = require('./modules/vrchat/world/vrchatWorld')
const { startVrBattery, stopVrBattery, createLowBatteryWatch } = require('./modules/vrchat/vr/vrBattery')
const crypto = require('crypto')
const vrchatApi = require('./modules/vrchat/api/vrchatApi')
const { detectVrMode } = require('./modules/vrchat/tools/vrMode')
const vrchatClient = require('./modules/vrchat/api/vrchatClient')
const { createAccounts } = require('./modules/vrchat/api/accounts')
const { useAccountSettings } = require('./modules/vrchat/api/accountSettings')
const { createGroupModeration } = require('./modules/vrchat/groups/groupModeration')
const settingsBackup = require('./modules/backup/settingsBackup')
const { createImageUploadManager } = require('./modules/vrchat/api/imageUploadManager')
const imageUploads = createImageUploadManager({
  api: vrchatApi,
  nativeImage: require('electron').nativeImage,
  chooseFile: async () => {
    const result = await dialog.showOpenDialog(mainWindow, { title: 'Choose a VRChat image', properties: ['openFile'], filters: [{ name: 'Images (PNG / JPEG)', extensions: ['png', 'jpg', 'jpeg'] }] })
    return result.canceled ? null : result.filePaths[0]
  }
})
function imageUploadSender (event) {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) throw new Error('Image management is only available in the main app.')
  return event.sender.id
}
ipcMain.handle('vrchat:imageChoose', (event, { kind, id } = {}) => imageUploads.choose(imageUploadSender(event), kind, id))
ipcMain.handle('vrchat:imageApply', (event, token) => imageUploads.apply(imageUploadSender(event), token))
ipcMain.handle('vrchat:imageDiscard', (event, token) => { imageUploads.discard(imageUploadSender(event), token); return { ok: true } })
ipcMain.handle('vrchat:ownProfile', async () => {
  const me = await vrchatApi.fetchUser()
  if (!me.ok) return me
  const profile = await vrchatApi.getPublicProfile(me.user.id)
  return profile.ok ? { ok: true, user: { ...me.user, ...profile.profile, id: me.user.id, pronouns: me.user.pronouns ?? profile.profile.pronouns } } : profile
})
const { createPipeline } = require('./modules/vrchat/api/pipeline')
const { createFriendFeed } = require('./modules/vrchat/friends/friendFeed')
const { createAutoLauncher } = require('./modules/vrchat/launcher/autoLaunch')
const { createServerStatus } = require('./modules/vrchat/status/serverStatus')
const { createTrackingEngine } = require('./modules/vrchat/tracking/trackingEngine')
const { createKinect } = require('./modules/vrchat/tracking/kinect')
const { createModelStore, MODELS: TRACKING_MODELS } = require('./modules/vrchat/tracking/models')
const { createTrackerWindow } = require('./modules/vrchat/tracking/trackerWindow')
const { startWeather, stopWeather, getWeather } = require('./modules/weather/weatherModule')
const {
  startBot, stopBot, setMute: botSetMute, setDeaf: botSetDeaf, inviteUrl,
  startOfficialBot, stopOfficialBot, setMuteOfficial, setDeafOfficial
} = require('./modules/integrations/discord/discordBot')
const soundpad = require('./modules/integrations/media/soundpadModule')
const { pressMediaKey } = require('./modules/vrchat/osc/mediaKeys')
const keyHookPs = require('./modules/vrchat/osc/keyHookPs')
const { vkName } = require('./modules/vrchat/osc/vkCodes')
const vrcTools = require('./modules/vrchat/tools/vrcTools')
const screenshotMetadata = require('./modules/vrchat/tools/screenshotMetadata')
const pawprints = require('./modules/vrchat/tools/pawprints')
const gamelog = require('./modules/history/gamelog')
// Photo auto-upload to Discord (Nekumi / NekoSune Community / webhooks) — port of
// VRCHAT_AUTO_UPLOAD_DISCORD, replacing the old single-webhook Photo Relay.
const { createPhotoUploader } = require('./modules/integrations/media/photoUploader')
// Upload keys and webhook URLs are secrets: encrypted for this Windows user (safeStorage =
// DPAPI on Windows). 'plain:' is only used where the OS offers no encryption.
function protectSecret (text) {
  try { if (safeStorage.isEncryptionAvailable()) return 'v1:' + safeStorage.encryptString(String(text)).toString('base64') } catch (_) {}
  return 'plain:' + String(text)
}
function unprotectSecret (stored) {
  const s = String(stored || '')
  if (s.startsWith('v1:')) { try { return safeStorage.decryptString(Buffer.from(s.slice(3), 'base64')) } catch (_) { return '' } }
  return s.startsWith('plain:') ? s.slice(6) : ''
}
const photoUploader = createPhotoUploader({
  getConfig: () => settings.get('photoUpload', {}),
  saveConfig: cfg => settings.set('photoUpload', cfg),
  protect: protectSecret,
  unprotect: unprotectSecret,
  getPhotosDir: () => require('./modules/vrchat/tools/vrcTools').resolvePhotosDir(),
  // KitsuNexus metadata is embedded first when that feature is on; otherwise VRCX / VRChat's own.
  readMetadata: async file => {
    if (screenshotMetadata.isEnabled()) { const m = await screenshotMetadata.embedForFile(file).catch(() => null); if (m) return m }
    try { const m = screenshotMetadata.readMetadata(file); return m && (m.source || (m.world && m.world.id)) ? m : null } catch (_) { return null }
  },
  historyPath: path.join(app.getPath('userData'), 'KitsuNexus-photo-uploads.json'),
  onEvent: e => push('photoUpload:event', e)
})
// CPU temperature without running KitsuNexus as admin: LibreHardwareMonitor does the admin
// part (one UAC prompt, or none once its start-up task is registered), KitsuNexus reads its
// local web server. See modules/stats/hardwareMonitor.js.
const hardwareMonitor = require('./modules/stats/hardwareMonitor').createHardwareMonitor({
  baseDir: path.join(app.getPath('userData'), 'LibreHardwareMonitor'),
  readState: () => require('./modules/stats/hwSources').lhmState()
})
ipcMain.handle('hwmon:status', () => hardwareMonitor.status())
ipcMain.handle('hwmon:install', async () => { const r = await hardwareMonitor.install(); if (r.ok && settings.get('hwmon.startAfterInstall', true)) r.start = await hardwareMonitor.start(); return r })
ipcMain.handle('hwmon:start', () => hardwareMonitor.start())
ipcMain.handle('hwmon:stop', () => hardwareMonitor.stop())
ipcMain.handle('hwmon:restartElevated', () => hardwareMonitor.restartElevated())
ipcMain.handle('hwmon:setAutoStart', (e, on) => hardwareMonitor.setAutoStart(!!on))
// One-time move of the old Photo Relay webhook into the new destination list.
function migratePhotoRelay () {
  const old = settings.get('photoRelay', null)
  if (!old || settings.get('photoUpload', null)) return
  const webhook = String(old.webhook || '').trim()
  settings.set('photoUpload', { enabled: !!old.enabled && !!webhook, includeMetadata: true, includePlayers: true, destinations: [] })
  if (webhook) { try { photoUploader.addDestination({ kind: 'webhook', name: 'Discord webhook', key: webhook }) } catch (err) { console.warn('[photo upload] migrate webhook:', err.message) } }
  settings.delete('photoRelay')
}
const avatarDb = require('./modules/vrchat/avatars/avatarDb')
const avatarSearch = avatarDb.createAvatarSearch()
const crashGuard = require('./modules/vrchat/tools/crashGuard')
const quickLaunch = require('./modules/vrchat/launcher/quickLaunch')
const vrOverlay = require('./modules/vr/overlay/vrOverlayController')
const hudWindow = require('./modules/vr/overlay/hudWindow')
const hudData = require('./modules/vr/overlay/hudData')
const hudHotkeys = require('./modules/vr/overlay/hudHotkeys')
const translateOverlay = require('./modules/vr/overlay/translateOverlay')
const joinAlertWindow = require('./modules/vr/overlay/joinAlertWindow')
const { createJoinSafetyAlerts } = require('./modules/vrchat/world/joinSafetyAlerts')
const { createMassLeaveAlerts } = require('./modules/vrchat/world/massLeaveAlerts')
// Alerts are raised in English; this puts them in the app's language (modules/i18n/alertText.js).
const alertText = text => require('./modules/i18n/alertText').translateAlert(i18n.getPhrases(settings.get('uiLanguage', 'en')), text)
joinAlertWindow.setTranslator(alertText)
const massLeaveAlerts = createMassLeaveAlerts({
  enabled: () => settings.get('massLeaveAlertsEnabled', true),
  notify: alert => joinAlertWindow.show(alert)
})
ipcMain.handle('mass-leave:test', () => {
  joinAlertWindow.show({ kind: 'mass-leave', priority: true, title: 'Possible lobby crash (test)', name: '6 players left at once', detail: 'More than 5 left within 1 second. Cause unconfirmed.' })
  return { ok: true }
})
const joinSafetyAlerts = createJoinSafetyAlerts({
  api: vrchatApi,
  getAccount: () => vrchatClient.getCurrentUserId(),
  enabled: () => settings.get('joinAlertsEnabled', true),
  notify: alert => joinAlertWindow.show({ ...alert, kind: 'join-safety' })
})
let joinAlertPoll = null
// KitsuNexus safety alerts: IP grabbers in video players / world string+image downloads, and
// the official server's child-safety / crasher lists (players, avatars, groups). Desktop
// popup over the game for critical/high, plus the VR HUD activity feed. See
// modules/security/kitsunexusSafety.js — talks only to https://kitsunexus.nekosunevr.co.uk.
const { createKitsuNexusSafety } = require('./modules/security/kitsunexusSafety')
let safetyHudSeq = 0
const kitsunexusSafety = createKitsuNexusSafety({
  getPairing: () => ({ baseUrl: settings.get('cloudSync.baseUrl', ''), token: settings.get('cloudSync.token', '') }),
  getOptions: () => ({
    enabled: settings.get('safetyAlertsEnabled', true),
    ipGrabber: settings.get('ipGrabberAlertsEnabled', true),
    lists: settings.get('safetyListAlertsEnabled', true),
    jbcTags: settings.get('jbcTagsEnabled', true)
  }),
  getAccountId: () => vrchatClient.getCurrentUserId() || getVrcWorld().userId || '',
  cachePath: path.join(app.getPath('userData'), 'KitsuNexus-safety-cache.json'),
  notify: alert => {
    // Raw-IP media is often a legitimate stream: HUD feed only, no popup.
    if (alert.severity !== 'warning' && settings.get('safetyAlertsPopup', true)) {
      joinAlertWindow.show({ kind: 'kitsunexus-safety', priority: alert.severity === 'critical', severity: alert.severity, title: alert.title, name: alert.name, detail: alert.detail })
    }
    hudWindow.broadcast({ safetyAlert: { id: Date.now() * 100 + (safetyHudSeq++ % 100), at: alert.at, severity: alert.severity, name: alertText(String(alert.title || '')).replace(/^⚠\s*/, '').slice(0, 160), detail: `${alertText(alert.name)} - ${alertText(alert.detail)}`.slice(0, 200) } })
    push('safety:alert', alert)
  }
})
// Optional (off by default) avatar-ID contributor for public avatar search databases, same
// providers as VRC-LOG. See modules/vrchat/avatars/avatarUploader.js.
const { createAvatarUploader } = require('./modules/vrchat/avatars/avatarUploader')
const avatarUploader = createAvatarUploader({
  getOptions: () => settings.get('avatarUpload', {}),
  getRpcUserId: () => getDiscordUserId(),
  userAgent: USER_AGENT,
  cachePath: path.join(app.getPath('userData'), 'KitsuNexus-avatar-upload-cache.json')
})
setVrcWorldLineListener((line, meta) => {
  kitsunexusSafety.scanLine(line, meta)
  if (line.includes('avtr_')) avatarUploader.add(line)
})
// Avatar ids other players wear aren't in VRChat's log; its analytics queue
// (%TEMP%\VRChat\VRChatmplitude.cache) pairs some with the wearer. Safety checks it
// locally; the optional uploader sends only the avatar ids it contains.
const { createAmplitudeWatcher } = require('./modules/security/amplitudeWatcher')
const amplitudeWatcher = createAmplitudeWatcher({
  enabled: () => (settings.get('safetyAlertsEnabled', true) && settings.get('safetyListAlertsEnabled', true)) || settings.get('avatarUpload', {}).enabled === true,
  onEvents: events => {
    kitsunexusSafety.scanAmplitudeEvents(events)
    avatarUploader.add(JSON.stringify(events))
  }
})
setInterval(() => { avatarUploader.tick().catch(() => {}) }, 30000).unref?.()
app.on('before-quit', () => { avatarUploader.flushAll().catch(() => {}) })
ipcMain.handle('avatarUpload:status', () => avatarUploader.status())
ipcMain.handle('avatarUpload:flush', async () => { await avatarUploader.flushAll(); return avatarUploader.status() })
ipcMain.handle('safety:status', () => kitsunexusSafety.status())
ipcMain.handle('safety:refresh', async () => { await kitsunexusSafety.refresh({ force: true }); return kitsunexusSafety.status() })
ipcMain.handle('safety:profile', (e, { userId, displayName } = {}) => kitsunexusSafety.profile(userId, displayName).catch(err => ({ safety: null, jbc: null, error: err.message })))
ipcMain.handle('safety:test', () => {
  joinAlertWindow.show({ kind: 'kitsunexus-safety', priority: true, severity: 'critical', title: '⚠ IP grabber detected (test)', name: 'Video player', detail: 'grabify.link is a known IP grabber. Your IP may be logged if it loads.' })
  hudWindow.broadcast({ safetyAlert: { id: Date.now() * 100 + (safetyHudSeq++ % 100), at: Date.now(), severity: 'critical', name: alertText('IP grabber detected (test)'), detail: `${alertText('Video player')} - ${alertText('grabify.link is a known IP grabber. Your IP may be logged if it loads.')}` } })
  return { ok: true }
})
ipcMain.handle('join-alert:test', () => {
  joinAlertWindow.show({ kind: 'join-safety', title: 'Test join notification', name: 'Example player', detail: 'Staff / blocked-player alerts appear here.' })
  return { ok: true }
})
const { createFriendAlerts } = require('./modules/vrchat/friends/friendAlerts')
const osClock = require('./modules/time/osClock')
const clockSync = require('./modules/time/clockSync')
app.on('before-quit', () => { hudWindow.hideDesktop(); hudWindow.closeVrSurface(); settings.flush() })
const { LocalHistory } = require('./modules/vrchat/history/localHistory')
let localHistory = null
let historyPrevious = { world: '', players: new Set(), portalSeq: null }
function historyStore () {
  if (!localHistory) {
    const loaded = new LocalHistory(path.join(app.getPath('userData'), 'vrc-local-history.json'), { retentionDays: settings.get('hudHistoryRetentionDays', 30), limit: 1000 })
    loaded.load()
    localHistory = loaded
  }
  return localHistory
}
function recordWorldHistory (w) {
  if (!settings.get('hudHistoryEnabled', false)) { historyPrevious = { world: '', players: new Set(), portalSeq: null }; return }
  const world = w?.inWorld ? String(w.worldId || w.worldName || '') : ''
  const players = new Set(Array.isArray(w?.players) ? w.players.filter(x => typeof x === 'string').slice(0, 80) : [])
  try {
    if (world && world !== historyPrevious.world) historyStore().add({ kind: 'world', worldId: String(w.worldId || ''), instanceId: String(w.instanceId || ''), name: String(w.worldName || '') })
    if (world) for (const name of players) if (!historyPrevious.players.has(name)) historyStore().add({ kind: 'encounter', worldId: String(w.worldId || ''), instanceId: String(w.instanceId || ''), name })
    if (world && w.portalSeq != null && historyPrevious.portalSeq != null && w.portalSeq !== historyPrevious.portalSeq) historyStore().add({ kind: 'portal', worldId: String(w.worldId || ''), name: String(w.lastPortal || '') })
  } catch (error) { console.warn('[History] Failed to record local event:', error.message) }
  historyPrevious = { world, players, portalSeq: w?.portalSeq ?? null }
}
const worldSnapshotExport = require('./modules/vrchat/world/worldSnapshotExport')
const { startTon, stopTon, getTonState, getTonRaw } = require('./modules/integrations/ton/tonModule')
const tonOsc = require('./modules/integrations/ton/tonOsc')
const osc = require('./modules/vrchat/osc/oscModule')
let oscRelayWanted = false
osc.receiveThrough(on => { if (oscRelayWanted !== on) { oscRelayWanted = on; push('osc:relayWanted', on) } })
const fromMainWindow = event => !!mainWindow && !mainWindow.isDestroyed() && event.sender === mainWindow.webContents
ipcMain.handle('osc:relayWanted', event => fromMainWindow(event) && oscRelayWanted)
ipcMain.on('osc:relay', (event, address, args) => {
  if (oscRelayWanted && fromMainWindow(event) && typeof address === 'string') osc.deliverOsc(address, Array.isArray(args) ? args : [])
})
const tonData = require('./modules/integrations/ton/tonData')
const tonSaveCodec = require('./modules/integrations/ton/tonSaveCodec')
const tonUnlockDecoder = require('./modules/integrations/ton/tonUnlockDecoder')
const { startTonLog, stopTonLog, getTonLogState } = require('./modules/integrations/ton/tonLogReader')
const tonLifetime = require('./modules/integrations/ton/tonLifetime')
const updater = require('./modules/integrations/maintenance/updater')
const { getDiscordAppId } = require('./modules/integrations/maintenance/serverConfig')
const tonManager = require('./modules/integrations/ton/tonManager')
const vrNotify = require('./modules/integrations/maintenance/vrNotify')
const ranks = require('./modules/ranks')
const localFavoritesDb = require('./modules/favorites/localFavoritesDb')
const { installLazyStore } = require('./modules/diagnostics/lazyStore')
const pendingInstanceEvents = []
installLazyStore(gamelog, () => gamelog.init(app.getPath('userData')), {
  writes: ['log', 'logFeed'],
  onReady: () => { pendingInstanceEvents.splice(0).forEach(event => gamelog.instanceEvent(event)); gamelog.pruneOlderThan(settings.get('historyKeepDays', 0)) }
})
installLazyStore(localFavoritesDb, () => localFavoritesDb.init(settings.get('favorites.dbPath') || localFavoritesDb.defaultPath(app.getPath('userData'))))
function historyHandle (channel, handler, passive = false) {
  ipcMain.handle(channel, async (...args) => {
    const file = path.join(app.getPath('userData'), 'KitsuNexus-history.sqlite')
    if (!passive || gamelog.isLoading() || fs.existsSync(file) || fs.existsSync(file + '.bak')) await gamelog.ensure()
    return handler(...args)
  })
}
function favoritesHandle (channel, handler, passive = false) {
  ipcMain.handle(channel, async (...args) => {
    const file = settings.get('favorites.dbPath') || localFavoritesDb.defaultPath(app.getPath('userData'))
    if (!passive || localFavoritesDb.isLoading() || fs.existsSync(file) || fs.existsSync(file + '.bak')) await localFavoritesDb.ensure()
    return handler(...args)
  })
}
let waitingForLazyStores = false
app.on('before-quit', event => {
  if (waitingForLazyStores || (!gamelog.isLoading() && !localFavoritesDb.isLoading())) return
  event.preventDefault(); waitingForLazyStores = true
  Promise.allSettled([gamelog.flushPending(), localFavoritesDb.flushPending()]).finally(() => { gamelog.close(); localFavoritesDb.close(); app.quit() })
})
const cloudSync = require('./modules/favorites/cloudSync')
const avatarRelay = require('./modules/favorites/avatarRelay').createAvatarRelay({
  getConfig: () => cloudSync.relayConfig(),
  api: { isLoggedIn: () => vrchatApi.isLoggedIn(), fetchUser: () => vrchatApi.fetchUser(), currentUserId: () => vrchatClient.getCurrentUserId(), selectAvatar: (id, guard) => vrchatApi.selectAvatar(id, guard) },
  onStatus: state => push('avatarRelay:status', state)
})
ipcMain.handle('avatarRelay:status', () => avatarRelay.status())
// Chat with other people on the paired server. Off until the user joins on one of its pages.
const chatClient = require('./modules/chat/chatClient').createChatClient({
  getConfig: () => ({ ...cloudSync.relayConfig(), enabled: settings.get('chat.enabled') === true }),
  onEvent: packet => push('chat:event', packet),
  onStatus: status => push('chat:status', status)
})
const chatState = () => ({ status: chatClient.status(), hello: chatClient.hello(), paired: cloudSync.isPaired(), site: cloudSync.status().baseUrl })
ipcMain.handle('chat:state', event => fromMainWindow(event) ? chatState() : null)
ipcMain.handle('chat:join', (event, on) => {
  if (!fromMainWindow(event)) return null
  settings.set('chat.enabled', on === true); chatClient.reconcile()
  return chatState()
})
ipcMain.handle('chat:request', (event, op, data) => fromMainWindow(event) ? chatClient.request(String(op), { ...data }) : { ok: false, error: 'Not allowed' })
// The server gets only the id and name of the VRChat account, never its login.
ipcMain.handle('chat:linkVrchat', async (event, on) => {
  if (!fromMainWindow(event)) return { ok: false, error: 'Not allowed' }
  if (!on) return chatClient.request('link', { vrchatId: null })
  const me = await vrchatApi.fetchUser()
  if (!me.ok) return { ok: false, error: 'Log in on the VRChat tab first.' }
  const r = await chatClient.request('link', { vrchatId: me.user.id, name: me.user.displayName })
  staffRecognition.reset()
  return r
})
// Which VRChat friends are in the chat.
ipcMain.handle('chat:findFriends', async event => {
  if (!fromMainWindow(event)) return { ok: false, error: 'Not allowed' }
  const all = await vrchatApi.getAllFriends()
  if (!all.ok) return { ok: false, error: 'Log in on the VRChat tab first.' }
  const ids = [...new Set([...(all.friends || []), ...(all.online || []), ...(all.offline || [])].map(f => f.id))]
  const people = []
  for (let i = 0; i < ids.length && i < 2250; i += 150) { // 15 requests: the server allows 20 a minute
    const r = await chatClient.request('find', { ids: ids.slice(i, i + 150) })
    if (!r.ok) return r
    people.push(...r.people)
  }
  return { ok: true, people }
})
// Somebody called you: shown in VR (XSOverlay or OVR Toolkit) or as a Windows notification.
ipcMain.handle('chat:ping', (event, title, body) => {
  if (!fromMainWindow(event)) return false
  vrNotify.notify(String(title).slice(0, 80), String(body).slice(0, 200), 'auto').catch(() => {})
  return true
})
// Saves a picture somebody shared. Only VRChat's own files, like the server checks too.
ipcMain.handle('chat:savePicture', async (event, url, name) => {
  if (!fromMainWindow(event) || !/^https:\/\/api\.vrchat\.cloud\/api\/1\/(file|image)\/file_[\w-]+\/[\w/]+$/.test(url || '')) return { ok: false, error: 'Not allowed' }
  const image = await vrchatApi.imageData(url)
  const type = image.ok && /^data:image\/(png|jpeg|webp|gif);base64,/.exec(image.data)
  if (!type) return { ok: false, error: image.error || 'This isn’t a picture.' }
  const extension = type[1] === 'jpeg' ? 'jpg' : type[1]
  const file = String(name || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 60) || 'VRChat picture'
  const r = await dialog.showSaveDialog(mainWindow, { defaultPath: path.join(app.getPath('pictures'), `${file}.${extension}`), filters: [{ name: extension.toUpperCase(), extensions: [extension] }] })
  if (r.canceled || !r.filePath) return { ok: false, cancelled: true }
  try { await fs.promises.writeFile(r.filePath, Buffer.from(image.data.slice(type[0].length), 'base64')); return { ok: true } } catch (err) { return { ok: false, error: err.message } }
})
ipcMain.handle('chat:myWorld', () => { const w = getVrcWorld(); return { ok: !!(w.inWorld && w.worldId && w.instanceId), worldId: w.worldId, instanceId: w.instanceId, worldName: w.worldName || 'VRChat world' } })
const avatarLocker = require('./modules/avatarlocker/avatarLockerModule')
const ruskLaserdome = require('./modules/integrations/osc/laserdome/ruskLaserdome')
const { recognizeAudio, getProviderStatus } = require('./modules/integrations/osc/recognition/songRecognition')

// The UI is lightweight; GPU compositing just wastes power. This drops the
// "GPU Very high" usage to near zero. Must be called before app is ready.
// Exception: "Use graphics card for tracking" (Face, Hands & Body). Without hardware
// acceleration WebGL falls back to Chromium's software GPU (SwiftShader), which makes
// MediaPipe's GPU mode slower than its CPU mode (~700 ms/frame measured), so face/hand/
// body tracking needs the real GPU. Read once at startup; changing it needs a restart.
// Default for people who never touched the new switch: on if they already use tracking
// with "Use GPU" (the old checkbox, which was on by default), off for everyone else.
const trackingCam = settings.get('faceTracking.camera', null)
const HW_ACCEL_DEFAULT = !!(trackingCam && trackingCam.gpu !== false)
const HW_ACCEL = settings.get('gpuAcceleration', HW_ACCEL_DEFAULT) === true
if (!HW_ACCEL) app.disableHardwareAcceleration()

function configurePortableMode () {
  const portableRoot = process.env.NEKOSUNE_PORTABLE_DIR ||
    (app.isPackaged ? path.dirname(process.execPath) : '')
  if (!portableRoot) return
  const marker = path.join(portableRoot, 'portable')
  const dataDir = path.join(portableRoot, 'Data')
  if (!fs.existsSync(marker) && !fs.existsSync(dataDir)) return
  fs.mkdirSync(dataDir, { recursive: true })
  app.setPath('userData', dataDir)
}

configurePortableMode()

// Linux desktops (GNOME/KDE) default to Wayland now, where Chromium's screen/
// window capture (desktopCapturer, used by OSCQR/ShazamOSC/VRChat-window
// capture below) needs PipeWire explicitly enabled - without it, capture can
// hang indefinitely waiting on a portal that's never offered instead of
// failing fast. Both switches are no-ops under X11/Windows/Mac.
if (process.platform === 'linux') {
  app.commandLine.appendSwitch('enable-features', 'WebRTCPipeWireCapturer')
  app.commandLine.appendSwitch('ozone-platform-hint', 'auto')
}

let mainWindow
let lastRendererCrash = 0
let rendererCrashRetries = 0
let lastRendererError = ''
let lastRendererErrorAt = 0
ipcMain.on('diagnostic:rendererError', (event, details) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents ||
      event.senderFrame !== mainWindow.webContents.mainFrame) return
  if (!details || !['error', 'unhandledRejection'].includes(details.kind)) return
  const message = String(details.message || '').slice(0, 2000)
  const signature = `${details.kind}:${message}`
  if (signature === lastRendererError && Date.now() - lastRendererErrorAt < 30000) return
  lastRendererError = signature
  lastRendererErrorAt = Date.now()
  writeRuntimeError(app.getPath('userData'), `renderer:${details.kind}`, message)
})
app.on('child-process-gone', (_event, details) => {
  if (details.reason !== 'clean-exit') {
    writeRuntimeError(app.getPath('userData'), 'child-process-gone',
      `${details.type || 'unknown'}: ${details.reason}, exitCode=${details.exitCode}`)
  }
})
let communityBooster
function getCommunityBooster () {
  if (!communityBooster) {
    // The old LinkUp device flow saved a dedicated bearer token here. It is
    // obsolete after migrating to paired KitsuNexus server credentials.
    try { fs.unlinkSync(path.join(app.getPath('userData'), 'community-booster-session.json')) } catch (err) {
      if (err.code !== 'ENOENT') console.warn('[community-booster] obsolete credential cleanup failed:', err.message)
    }
    communityBooster = createCommunityBooster({
      getPairing: () => ({
        baseUrl: settings.get('cloudSync.baseUrl', ''),
        token: settings.get('cloudSync.token', '')
      })
    })
  }
  return communityBooster
}
let tray
let bleSelectCallback = null
let blePairingCallback = null
let bleReconnectTarget = null
const bleScanDevices = new Map()
let oscAppsCaptureSourceId = ''

// desktopCapturer.getSources() can hang indefinitely on Linux under Wayland
// when the PipeWire/xdg-desktop-portal screen-cast backend isn't available
// (no portal offered, nothing ever resolves or rejects) - unlike a normal
// failure, that leaves the awaiting IPC handler stuck forever, which is what
// actually froze the whole app ("Not Responding"), not just the visible
// "Failed to get sources" error. Race it against a timeout so it always
// settles one way or the other.
function getDesktopSourcesSafe (opts, timeoutMs = 6000) {
  return Promise.race([
    desktopCapturer.getSources(opts),
    new Promise((_, reject) => setTimeout(() => reject(new Error('Timed out waiting for the screen/window capture list (no permission from the desktop compositor?)')), timeoutMs))
  ])
}

function cacheBleDevice (device) {
  if (!device?.deviceId) return
  const stored = settings.get('hrBleCachedDevices', [])
  const cached = (Array.isArray(stored) ? stored : []).filter(item => item && item.id !== device.deviceId)
  cached.unshift({ id: device.deviceId, name: device.deviceName || 'Unnamed BLE device', lastSeenAt: Date.now() })
  settings.set('hrBleCachedDevices', cached.slice(0, 20))
}

function bleDebugPath () { return path.join(app.getPath('userData'), 'ble-debug.log') }
function appendBleDebug (entry) {
  try {
    const file = bleDebugPath()
    try {
      if (fs.existsSync(file) && fs.statSync(file).size > 1024 * 1024) fs.renameSync(file, `${file}.old`)
    } catch (_) { /* best-effort rotation */ }
    fs.appendFileSync(file, `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`)
  } catch (err) { console.warn('BLE debug log:', err.message) }
}

// Only ever allow ONE instance — prevents the process count ballooning if the
// app (or its installer/shortcut) is launched more than once.
if (isPrimaryInstance) {
  app.on('second-instance', () => {
    if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.show(); mainWindow.focus() }
  })
}

// Forward a module event into the renderer over a named channel.
function push (channel, payload) {
  if (channel === 'hr:update') {
    const bpm = Number(payload?.bpm)
    hudWindow.broadcast({ heart: Number.isFinite(bpm) && bpm > 0 ? `${bpm} BPM` : 'Not connected' })
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload)
  }
}

// Electron only loads .ico tray/window icons on Windows; Linux and macOS need a PNG.
const APP_ICON_PATH = path.join(__dirname, process.platform === 'win32' ? 'assets/icon.ico' : 'assets/app-icon/nekosuneapps-app-icon.png')
// Add-ons the paired server offers to this account (modules/addons/addonHost.js).
let addonOscOff = null
const addonEvents = require('./modules/addons/addonWindow').createAddonEvents(wanted => {
  if (wanted.has('osc') && !addonOscOff) addonOscOff = osc.addOscListener((address, args) => addonEvents.emit('osc', { address, value: args[0] }))
  else if (!wanted.has('osc') && addonOscOff) { addonOscOff(); addonOscOff = null }
})
const addonDir = path.join(app.getPath('userData'), 'addons')
const addonWindows = require('./modules/addons/addonWindow').createAddonHostFactory({
  WebContentsView: require('electron').WebContentsView,
  getWindow: () => mainWindow,
  session: require('electron').session,
  safeStorage,
  globalShortcut: require('electron').globalShortcut,
  dir: addonDir,
  events: addonEvents,
  sendParam: (name, value) => osc.sendParam(`/avatar/parameters/${name}`, value, typeof value === 'boolean' ? 'bool' : 'float'),
  setWristStop: callback => vrOverlay.setStopButton(callback),
  normalizeAccelerator: hudHotkeys.normalizeAccelerator,
  version: app.getVersion()
})
const addons = require('./modules/addons/addonHost').createAddonHost({
  getPairing: () => ({ baseUrl: settings.get('cloudSync.baseUrl', ''), token: settings.get('cloudSync.token', '') }),
  dir: addonDir,
  makeHost: addonWindows.makeHost,
  onChange: () => push('addons:changed', addons.list())
})
ipcMain.handle('addons:list', event => fromMainWindow(event) ? addons.list() : [])
ipcMain.on('addons:look', event => { if (fromMainWindow(event)) addons.look() })
ipcMain.on('addons:show', (event, id, bounds, look) => { if (fromMainWindow(event)) addons.show(id, bounds, look) })
ipcMain.handle('addons:call', addonWindows.handleCall)

function createTray () {
  try {
    tray = new Tray(APP_ICON_PATH)
  } catch (err) {
    // Some Linux desktops have no tray at all. Keep starting up without one, and
    // stop hiding the window on minimize so it can always be brought back.
    tray = null
    console.warn('tray unavailable:', err.message)
    return
  }
  const contextMenu = Menu.buildFromTemplate([
    { label: 'Show KitsuNexus', click: () => mainWindow.show() },
    { label: 'Quit', click: () => app.quit() }
  ])
  tray.setToolTip('KitsuNexus')
  tray.setContextMenu(contextMenu)
  tray.on('click', () => mainWindow.show())
}

function createWindow () {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 760,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0b0b14',
    autoHideMenuBar: true,
    icon: APP_ICON_PATH,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false, // the preload itself opens the OSC sockets
      preload: path.join(__dirname, 'preload.js'),
      backgroundThrottling: false
    }
  })

  mainWindow.loadFile('index.html')
  const imageSenderId = mainWindow.webContents.id
  mainWindow.webContents.on('did-start-navigation', (_event, _url, isInPlace, isMainFrame) => { if (isMainFrame && !isInPlace) imageUploads.discard(imageSenderId) })
  mainWindow.webContents.once('destroyed', () => imageUploads.discard(imageSenderId))

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    writeRuntimeError(app.getPath('userData'), 'render-process-gone',
      `${details.reason}, exitCode=${details.exitCode}`)
    if (!['crashed', 'oom', 'abnormal-exit'].includes(details.reason)) return
    if (Date.now() - lastRendererCrash > 60000) rendererCrashRetries = 0
    lastRendererCrash = Date.now()
    if (++rendererCrashRetries > 1) return // Avoid an endless crash/reload loop.
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()) {
        mainWindow.reload()
      }
    }, 1000)
  })

  // Keep the window (and its preload API) on the packaged local document.
  // Server Discord linking always uses the user's external browser.
  // Links with target="_blank" (bio links, "Open on VRChat", docs) go there too; http(s) only.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    const link = safeHttpUrl(url)
    if (link) shell.openExternal(link).catch(() => {})
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', event => { event.preventDefault() })
  mainWindow.webContents.on('will-attach-webview', event => { event.preventDefault() })

  // OSCQR, ShazamOSC, desktop STT/OCR and the SOS instant-replay buffer all
  // share this one handler (Electron only allows one per session), so there
  // is never an OS picker shown - we pick the source ourselves. An explicit
  // user selection (oscAppsCaptureSourceId, set via the capture-source
  // picker in Settings) always wins. Otherwise capture a whole SCREEN, not
  // the VRChat window specifically - Chromium's window-level capture on
  // Windows uses GDI/BitBlt, which can't see hardware-accelerated
  // DirectX/Vulkan swapchain content and returns solid black for exactly the
  // kind of window a game renders into. Full-screen/monitor capture goes
  // through the Desktop Duplication API instead, which composites whatever
  // the GPU actually drew, so it's the only reliable way to capture VRChat.
  // (If VRChat is on a second monitor, use the manual capture-source picker
  // in Settings to choose that screen explicitly.)
  mainWindow.webContents.session.setDisplayMediaRequestHandler(async (request, callback) => {
    try {
      const sources = await getDesktopSourcesSafe({ types: ['screen', 'window'] })
      const selected = sources.find(source => source.id === oscAppsCaptureSourceId) ||
        sources.find(source => source.id.startsWith('screen:')) || sources[0]
      // Remember what's being captured, so on-screen translation labels can be
      // mapped from frame pixels onto the right screen / window.
      if (selected) translateOverlay.setCaptureSource(selected)
      callback(selected ? { video: selected, audio: request.audioRequested ? 'loopback' : undefined } : {})
    } catch (err) {
      console.warn('Display media request failed:', err.message)
      callback({})
    }
  }, { useSystemPicker: true })

  // Electron does not display Chromium's Bluetooth chooser. Keep the request
  // open while forwarding discoveries to our Heart Rate device list.
  mainWindow.webContents.on('select-bluetooth-device', (event, devices, callback) => {
    event.preventDefault()
    bleSelectCallback = callback
    for (const device of devices || []) {
      bleScanDevices.set(device.deviceId, {
        id: device.deviceId,
        name: device.deviceName || 'Unnamed BLE device',
        source: 'nearby'
      })
    }
    push('hr:bleDevices', [...bleScanDevices.values()])
    if (bleReconnectTarget) {
      const match = (devices || []).find(device =>
        device.deviceId === bleReconnectTarget.id ||
        (!!bleReconnectTarget.name && device.deviceName === bleReconnectTarget.name))
      if (match) {
        cacheBleDevice(match)
        bleReconnectTarget = null
        bleSelectCallback = null
        callback(match.deviceId)
      }
    }
  })

  mainWindow.webContents.session.setBluetoothPairingHandler((details, callback) => {
    blePairingCallback = callback
    push('hr:blePairing', {
      deviceId: details.deviceId,
      deviceName: bleScanDevices.get(details.deviceId)?.name || '',
      pairingKind: details.pairingKind,
      pin: details.pin || ''
    })
  })

  // Honor "Start minimized to tray": only reveal the window if not opted in.
  const startMinimized = !!settings.get('autostart', {}).autoMinimized
  // Without a tray icon there is no way to reopen a hidden window, so ignore
  // "start minimized to tray" and leave minimize as a normal minimize.
  mainWindow.once('ready-to-show', () => { if (!startMinimized || !tray) mainWindow.show() })

  mainWindow.on('minimize', event => {
    if (!tray) return
    event.preventDefault()
    mainWindow.hide()
  })
  mainWindow.on('restore', () => mainWindow.show())
  // backgroundThrottling:false keeps document.hidden false forever, so the page
  // can't tell it's in the tray. Tell it, so decorative animations stop drawing.
  const sendVisibility = hidden => { if (!mainWindow.isDestroyed()) mainWindow.webContents.send('app:visibility', { hidden }) }
  mainWindow.on('hide', () => sendVisibility(true))
  mainWindow.on('minimize', () => sendVisibility(true))
  mainWindow.on('show', () => sendVisibility(false))
  mainWindow.on('restore', () => sendVisibility(false))
  // Lets the page pause its decorations while a game / VR has focus (Settings option).
  mainWindow.on('blur', () => { if (!mainWindow.isDestroyed()) mainWindow.webContents.send('app:focus', { focused: false }) })
  mainWindow.on('focus', () => { if (!mainWindow.isDestroyed()) mainWindow.webContents.send('app:focus', { focused: true }) })

  vrOverlay.init(mainWindow, state => push('vrOverlay:status', state))

  createTray()
}

app.whenReady().then(async () => {
  pageModules.serve(protocol, __dirname)
  try { updater.ensureExternalUpdater() } catch (err) { console.warn('updater bootstrap:', err.message) }
  // Downloaded Whisper models land under userData (always writable without
  // elevation), not @huggingface/transformers's own node_modules-relative
  // default - see speechToText.js for why that default broke on a
  // per-machine install.
  configureModelsDir(app.getPath('userData'))
  setPreferredSource(settings.get('nowPlayingSource', '')) // restore the chosen media source
  // Settings still pointing at the removed NekoSuneVR Ollama / LibreTranslate
  // servers move to free working providers (Pollinations / Google free).
  try {
    const { migrateAiConfig } = aiProviders
    const { migrateTranslatorConfig } = require('./modules/ai/translateProviders')
    const ai = migrateAiConfig(settings.get('ai', null)); if (ai.changed) settings.set('ai', ai.cfg)
    const asst = settings.get('assistantAi', null)
    if (asst && typeof asst === 'object') {
      const p = migrateAiConfig(asst.primary); const b = migrateAiConfig(asst.backup)
      if (p.changed || b.changed) settings.set('assistantAi', { ...asst, primary: p.cfg, backup: b.cfg })
    }
    const tr = migrateTranslatorConfig(settings.get('translator', null)); if (tr.changed) settings.set('translator', tr.cfg)
  } catch (err) { console.warn('settings migration:', err.message) }
  createWindow()
  avatarRelay.start()
  chatClient.reconcile()
  // Keep every clock in step with Windows' own timezone/DST rules (Electron's
  // bundled tzdata predates the 2026 Canadian changes - see clockSync.js).
  clockSync.setOverrideTimeZone(settings.get('clock.overrideTimeZone', ''))
  osClock.start({
    powerMonitor: require('electron').powerMonitor,
    onUpdate: info => { for (const w of BrowserWindow.getAllWindows()) { try { if (!w.isDestroyed()) w.webContents.send('time:osClock', info) } catch (_) {} } }
  })
  if (process.argv.includes('--desktop-hud')) {
    hudWindow.showDesktop({ ...settings.get('hudDesktopBounds', {}), ...settings.get('hudDesktopOptions', {}), clickThrough: false })
    const widgetArgument = process.argv.find(value => value.startsWith('--hud-widgets='))
    if (widgetArgument) hudWindow.openWidgets(widgetArgument.slice('--hud-widgets='.length).split(','))
  }
  // Track the current VRChat world from its log; feed it to the renderer and
  // (when connected) into the Discord presence.
  // Instance-history events can arrive before the history DB has loaded (the
  // world tracker replays the current log right away), so queue until ready.
  setVrcWorldEventListener(e => {
    massLeaveAlerts.handle(e)
    if (e.type === 'instance' || e.type === 'left') joinAlertWindow.dismiss('mass-leave')
    if (gamelog.isReady()) gamelog.instanceEvent(e)
    else {
      if (pendingInstanceEvents.length < 20000) pendingInstanceEvents.push(e)
      if (!e.replay) gamelog.ensure().catch(error => console.warn('history:', error.message))
    }
  })
  // Local Favorites — independent of VRChat's own /favorites API; path is user-configurable
  // (Settings > Favorites), defaulting next to the other local DBs.
  // History and Local Favorites open on meaningful activity or feature access.
  // Cloud Sync — no-ops unless the user has paired a device and enabled it in Settings.
  // refreshMe() keeps the cached KitsuNexus account role (cloudSync.role) current — it's what
  // canLocalFavAvatars() in renderer.js checks to let the project owner's own device skip the
  // VRC+ gate. Without refreshing it here too, that role is only ever set once at pairing time,
  // so it stays blank (and the owner bypass silently never fires) for anyone who paired before
  // a relaunch, or before this role check even existed.
  if (cloudSync.isPaired()) cloudSync.refreshMe().catch(() => {})
  addons.refresh()
  if (cloudSync.isPaired()) syncTwitchFromServer().catch(() => {})
  setInterval(() => {
    if (cloudSync.isPaired() || twitchSession) syncTwitchFromServer().catch(() => {})
  }, 60000)
  setInterval(() => {
    const s = cloudSync.status()
    if (s.paired) cloudSync.refreshMe().catch(() => {})
    if (s.paired && s.enabled) cloudSync.syncNow().catch(() => {})
    if (s.paired && s.historyEnabled) cloudSync.syncWorldHistory().catch(() => {})
    if (s.paired && tonCloud.enabled()) tonCloud.sync()
  }, 300000)
  // OBS overlay now lives server-side (kitsunexus-server's public /overlay/<id> page) instead
  // of a local HTTP server — this just keeps it fed. 5s (not the 5min interval above) so the
  // overlay doesn't look stuck between song changes; it's a no-op besides one POST when paired.
  setInterval(() => {
    if (cloudSync.isPaired()) cloudSync.pushOverlay(getNowPlaying).catch(() => {})
  }, 5000)
  // Community Ranks (KitsuNexus OG ranks) — only spin up the store when the
  // master toggle is on. Dormant DB is retained when off (it just isn't loaded).
  if (settings.get('communityRanks', {}).enabled) {
    ranks.setStaffPoints(settings.get('communityRanks.staffPoints', 0))
    ranks.init(app.getPath('userData'))
      .then(ok => { if (ok) setTimeout(refreshSelfRank, 18000) }) // stagger after VRChat pollers
      .catch(err => console.warn('ranks init:', err.message))
  }
  tonData.init(app.getPath('userData')) // load/refresh the offline ToN reference cache
  tonManager.init(app.getPath('userData'))
  osc.setOscReceiveNetwork(settings.get('oscReceiveNetwork', 'auto'))
  osc.setExtraOscTargets(settings.get('extraOscTargets', []))
  setDiscordExtraOscTargets(settings.get('extraOscTargets', []))
  // Resume the Activity status push if the user already logged in with
  // Discord in a previous session — no need to log in again every launch.
  const savedDiscordSession = settings.get('discordSessionToken', '')
  if (savedDiscordSession) startStatusPush(getNekosuneBackendUrl(), savedDiscordSession, getVrcContextSnapshot, handleStatusPushUnauthorized)
  // Restore the ToN Tablet OSC proxy (sends avatar params on each ToN update).
  if (settings.get('tonOscEnabled', false)) { osc.setOscPort(settings.get('oscPort', 9000)); tonOsc.setEnabled(true) }
  const savedRusk = settings.get('oscApps.ruskLaserdome', {})
  if (savedRusk.enabled) ruskLaserdome.start({ ...savedRusk, oscPort: settings.get('oscPort', 9000) }, state => push('oscApps:ruskUpdate', state))
  // Auto-launch ToNSaveManager in the background on app start (downloads it first if missing).
  if (settings.get('tonAutoManager', false)) tonManager.ensureRunning().then(r => { if (r && r.ok) push('tonmgr:status', { installed: true, running: true }) }).catch(() => {})
  if (settings.get('screenshotMetadata', false)) screenshotMetadata.start()
  amplitudeWatcher.start()
  migratePhotoRelay()
  photoUploader.start()
  setTimeout(() => { hardwareMonitor.startIfAutomatic().catch(() => {}) }, 4000)
  applyHudHotkeys()
  customWidgets = createCustomWidgets()
  customWidgets.startSaved()
  startVrcWorld(w => {
    massLeaveAlerts.update(w)
    joinSafetyAlerts.update(w)
    kitsunexusSafety.updateWorld(w)
    recordWorldHistory(w)
    push('vrc:world', worldForWindows(w))
    hudWindow.broadcast({
      activityEvents: w.activityEvents || [],
      activitySequence: w.activitySequence || 0,
      session: w.inWorld ? String(w.worldName || 'In VRChat') : 'Not in world',
      sessionInfo: hudData.sessionInfo(w),
      status: w.inWorld ? 'In a world' : 'Not in VRChat',
      players: Array.isArray(w.players) ? w.players.slice(0, 80).map(name => String(name).slice(0, 64)) : []
    })
    setVrcContext(worldPresenceContext(w))
    pawprints.setWorld(w.inWorld ? w.worldName : '')
    logWorldDiff(w)
    if (w.lastVideo && w.lastVideo !== lastVideoLogged) { lastVideoLogged = w.lastVideo; gamelog.log('video', '🎬 Video', w.lastVideo, w.worldName) }
    if (w.portalSeq && w.portalSeq !== lastPortalSeq) { lastPortalSeq = w.portalSeq; gamelog.log('portal', w.lastPortal || 'Portal', w.lastPortalDetail || 'Portal activity', w.worldName) }
  })
  autoLauncher.start()
  // Also catch login after entering a world, and retry transient API failures.
  joinAlertPoll = setInterval(() => { const w = getVrcWorld(); joinSafetyAlerts.update(w); kitsunexusSafety.updateWorld(w) }, 3000)
  joinAlertPoll.unref?.()
  vrcServerStatus.start()
  if (settings.get('faceTracking.camera.autoStart', false)) startTracking().catch(() => {})
  crashGuard.start({ enabled: settings.get('autoRejoin', false), getLocation: () => { const w = getVrcWorld(); return (w.inWorld && w.worldId && w.instanceId) ? `${w.worldId}:${w.instanceId}` : '' } })
  setInterval(() => pawprints.tickCommit(), 60000)
  let hudMediaBusy = false
  let hudLastMedia = null
  let hudTrackEnd = null
  const updateHudMedia = async () => {
    const demand = hudWindow.collectionState()
    if (hudMediaBusy || !(demand.music || demand.lyrics)) return
    hudMediaBusy = true
    try {
      const now = await getNowPlaying()
      hudLastMedia = now && typeof now === 'object' && now.found ? now : null
      if (!hudWindow.collectionState().music || demand.revision !== hudWindow.collectionState().revision) return
      const track = typeof now === 'string' ? now : [now?.artist, now?.title].filter(Boolean).join(' - ')
      hudWindow.broadcast({ music: track || 'No track', track: hudData.trackInfo(now) })
      // Look again just after this track should end, so the next one isn't up to 15 s late.
      clearTimeout(hudTrackEnd)
      const left = hudLastMedia && hudLastMedia.durationMs > 0 && /playing/i.test(hudLastMedia.status || '') ? hudLastMedia.durationMs - lyrics.positionNow(hudLastMedia) : 0
      if (left > 0 && left < 15000) { hudTrackEnd = setTimeout(updateHudMedia, left + 1200); hudTrackEnd.unref?.() }
    } catch (_) { if (hudWindow.collectionState().music && demand.revision === hudWindow.collectionState().revision) hudWindow.broadcast({ music: 'No track', track: null }) }
    finally { hudMediaBusy = false }
  }
  setInterval(updateHudMedia, 15000)
  updateHudMedia() // persist ongoing world time
  // HUD lyrics widget: look up the current track's synced lyrics (LRCLIB) and send the
  // line being sung, worked out from the last now-playing position. Idle unless the
  // widget is on; only sends when the line changes.
  let hudLyricKey = ''; let hudLyricText = null
  setInterval(async () => {
    if (!hudWindow.collectionState().lyrics) { hudLyricKey = ''; hudLyricText = null; return }
    const media = hudLastMedia
    const key = media ? JSON.stringify([media.artist, media.title]) : ''
    if (!media) { if (hudLyricText !== '') { hudLyricText = ''; hudWindow.broadcast({ lyrics: 'No track playing' }) } return }
    if (key !== hudLyricKey) { hudLyricKey = key; hudLyricText = null }
    const found = await lyrics.fetchLyrics(media)
    if (key !== hudLyricKey) return
    let text
    if (!found) text = 'No lyrics found for this track'
    else if (found.lines.length) { const l = lyrics.lineAt(found.lines, lyrics.positionNow(media)); text = [l.current || '♪', l.next].filter(Boolean).join('\n') }
    else text = found.plain.split(/\r?\n/).slice(0, 4).join('\n')
    if (text !== hudLyricText) { hudLyricText = text; hudWindow.broadcast({ lyrics: text }) }
  }, 1000).unref?.()
  // HUD FPS tile: VRChat's frame rate as measured by RivaTuner (MSI Afterburner), if it runs.
  const gameFps = require('./modules/stats/rtssFps').createFpsReader()
  let hudFps = null
  setInterval(() => {
    const shown = hudWindow.state().running || vrOverlay.isRunning() || customWidgets?.wants('fps')
    const value = shown ? gameFps.read() : null
    const fps = value === null ? null : Math.round(value)
    if (fps !== hudFps) { hudFps = fps; hudWindow.broadcast({ fps }) }
  }, 1000).unref?.()
  // Stagger the pollers so they don't all hit the API at once on launch.
  setTimeout(startFriendDiff, 8000)
  setTimeout(startNotifPoll, 14000)
  setTimeout(startGroupAlerts, 22000)
  // Check the KitsuNexus server for a newer release and notify the renderer.
  setTimeout(async () => {
    const info = await checkAndCacheUpdate()
    if (info && info.ok && info.available) push('update:available', info)
  }, 4000)
  // Background VRChat news poller — staggered so it doesn't hit the network
  // at the same time as the update check and friend pollers on startup.
  setTimeout(startNewsPoller, 10000)
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

// Electron 42 crashes on the way out if a camera or screen capture is still closing. The windows
// are gone by now, so give the captures a moment to end and then leave.
app.on('will-quit', event => { event.preventDefault(); setTimeout(() => app.exit(0), 400) })

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})

app.on('before-quit', () => {
  addons.stop()
  avatarRelay.stop()
  chatClient.stop()
  clearInterval(joinAlertPoll)
  joinSafetyAlerts.stop()
  massLeaveAlerts.stop()
  joinAlertWindow.clear()
  if (bleSelectCallback) { const callback = bleSelectCallback; bleSelectCallback = null; callback('') }
  if (blePairingCallback) { const callback = blePairingCallback; blePairingCallback = null; callback({ confirmed: false }) }
  stopComponentStats(); stopNetworkStats(); stopPulsoid(); stopHyperate(); stopDeviceBridge(); stopWindowActivity(); stopTon()
  disconnectTikTok(); stopTwitch(); twitchInteractive.stop(false); stopKick(); stopDiscord(); stopVrBattery(); stopVrcWorld(); stopAfk()
  stopWeather(); stopVrcStatusPoll(); stopBot(); stopOfficialBot(); stopStatusPush(); pawprints.tickCommit(); stopFriendDiff(); pipeline.stop(); autoLauncher.stop(); vrcServerStatus.stop(); stopTracking(); trackerWin.destroy(); friendFeed.flush(); stopGreeter(); gamelog.close(); photoUploader.stop(); stopGroupAlerts(); stopNotifPoll(); crashGuard.stop(); stopTonLog(); ranks.close(); screenshotMetadata.stop(); screenshotMetadata.flushCache(); try { require('./modules/integrations/osc/ocr/ocrEngine').shutdown() } catch (_) {} try { translateOverlay.hide() } catch (_) {} localFavoritesDb.close()
  ruskLaserdome.stop(false)
  if (unsubHotkeyHold) { unsubHotkeyHold(); unsubHotkeyHold = null }
  stopHotkeyTick()
  stopPttKey()
  customWidgets?.closeAll()
  vrOverlay.stop()
  hudWindow.hideDesktop()
  hudWindow.closeVrSurface()
})

/* ------------------------------------------------------------------ */
/* Generic settings + now playing (carried from OSCAudiolink)          */
/* ------------------------------------------------------------------ */
ipcMain.handle('getSetting', (e, key, def) => secretSettings.read(key, def))
ipcMain.handle('time:osClock', () => osClock.current())
ipcMain.handle('time:refresh', async () => (await osClock.refresh()) || osClock.current())
ipcMain.handle('saveSetting', (e, key, value) => {
  if (typeof key !== 'string' || isLoginSetting(key)) return
  // The server pairing is made in the main process; a page must not point it somewhere else.
  if (/^(?:cloudSync|discordSessionToken)(?:\.|$)/.test(key) && key !== 'cloudSync.avatarRelayEnabled') return
  // The website owns Twitch credentials for paired installs.
  if (key === 'oauth.twitch' && cloudSync.isPaired()) return { serverManaged: true }
  settings.set(key, secretSettings.incoming(key, value))
  if (key === 'cloudSync.avatarRelayEnabled') avatarRelay.reconcile()
  if (key === 'joinAlertsEnabled') { joinSafetyAlerts.reset(); joinAlertWindow.dismiss('join-safety'); joinSafetyAlerts.update(getVrcWorld()) }
  if (key === 'massLeaveAlertsEnabled') { massLeaveAlerts.reset(); joinAlertWindow.dismiss('mass-leave'); massLeaveAlerts.update(getVrcWorld()) }
  if (['safetyAlertsEnabled', 'ipGrabberAlertsEnabled', 'safetyListAlertsEnabled', 'jbcTagsEnabled', 'safetyAlertsPopup'].includes(key)) {
    kitsunexusSafety.reset(); joinAlertWindow.dismiss('kitsunexus-safety')
    kitsunexusSafety.refresh({ force: true }).then(() => kitsunexusSafety.updateWorld(getVrcWorld())).catch(() => {})
  }
  if (key === 'uiLanguage') for (const w of BrowserWindow.getAllWindows()) { try { if (!w.isDestroyed()) w.webContents.send('i18n:changed') } catch (_) {} }
  if (key === 'clock.overrideTimeZone') {
    const tz = clockSync.setOverrideTimeZone(value)
    for (const w of BrowserWindow.getAllWindows()) { try { if (!w.isDestroyed()) w.webContents.send('time:override', tz) } catch (_) {} }
  }
  return value
})
// The bridge returns display-only snapshots. Credentials and raw grants never
// pass through generic settings, OSC, overlays, chatbox, or renderer IPC.
function requireBoosterFrame (event) {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents ||
      event.senderFrame !== mainWindow.webContents.mainFrame) {
    throw new Error('Community Booster requests must come from the app window')
  }
}
ipcMain.handle('booster:status', async (e, force) => { requireBoosterFrame(e); return getCommunityBooster().refresh(force === true) })
ipcMain.handle('booster:openAccount', async e => {
  requireBoosterFrame(e)
  const baseUrl = settings.get('cloudSync.baseUrl', '')
  if (!cloudSync.isPaired()) return false
  const { serverOrigin } = require('./modules/integrations/discord/communityBooster')
  await shell.openExternal(new URL('/settings/discord', serverOrigin(baseUrl)).toString())
  return true
})
ipcMain.handle('getOscPort', () => settings.get('oscPort', 9000))
ipcMain.on('updateOscPort', (e, port) => settings.set('oscPort', port))
ipcMain.on('updateOscTargets', (e, targets) => {
  const value = Array.isArray(targets) ? targets : []
  osc.setExtraOscTargets(value)
  setDiscordExtraOscTargets(value)
  settings.set('extraOscTargets', value)
})
ipcMain.handle('osc:setReceiveNetwork', (e, mode) => {
  const value = mode === 'lan' || mode === 'local' ? mode : 'auto'
  settings.set('oscReceiveNetwork', value)
  osc.setOscReceiveNetwork(value)
  return value
})
ipcMain.handle('saveOscPort', (e, port) => { settings.set('oscPort', port); return port })
ipcMain.handle('getNowPlaying', () => getNowPlaying())
ipcMain.handle('nowPlaying:spotifyLive', () => getSpotifyLive())
ipcMain.handle('nowPlaying:sources', () => ({ sources: getSources(), preferred: getPreferredSource() }))
ipcMain.handle('nowPlaying:setSource', (e, value) => { setPreferredSource(value); settings.set('nowPlayingSource', String(value || '')); return getPreferredSource() })
// Overlay page itself is hosted by kitsunexus-server now (routes/overlay.js there) — this just
// asks it for this account's URL. Requires being paired (Settings > Cloud Sync).
ipcMain.handle('cloudsync:overlayUrl', () => cloudSync.getOverlayUrl())

/* NekoAvatarLocker: signed ownership vault + OSC feature gates */
ipcMain.handle('locker:getState', () => avatarLocker.getState())
ipcMain.handle('locker:importOwnership', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Import avatar ownership package',
    filters: [{ name: 'NekoAvatarLocker ownership', extensions: ['nalown', 'json'] }],
    properties: ['openFile']
  })
  return result.canceled || !result.filePaths[0] ? avatarLocker.getState() : avatarLocker.importOwnershipFile(result.filePaths[0])
})
ipcMain.handle('locker:exportOwnership', async (event, avatarId) => {
  const vault = avatarLocker.getState()
  const record = vault.avatars.find(item => item.ownershipPackage.license.avatarId === avatarId)
  if (!record) throw new Error(`Avatar not found: ${avatarId}`)
  const safeName = String(record.ownershipPackage.license.avatarName || 'ownership').replace(/[<>:"/\\|?*]/g, '_')
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Export avatar ownership package',
    defaultPath: `${safeName}.nalown`,
    filters: [{ name: 'NekoAvatarLocker ownership', extensions: ['nalown'] }]
  })
  return result.canceled || !result.filePath ? vault : avatarLocker.exportOwnershipFile(avatarId, result.filePath)
})
ipcMain.handle('locker:signOwnershipTemplate', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select ownership template to sign',
    filters: [{ name: 'NekoAvatarLocker template', extensions: ['nalown', 'json'] }],
    properties: ['openFile']
  })
  return result.canceled || !result.filePaths[0] ? null : avatarLocker.signOwnershipTemplate(result.filePaths[0])
})
ipcMain.handle('locker:setUnlock', (event, avatarId, mode, groupIds) => avatarLocker.setUnlock(String(avatarId || ''), mode, groupIds))
ipcMain.handle('locker:updateOscSettings', (event, value) => avatarLocker.updateOscSettings(value))
ipcMain.handle('locker:resetVault', () => avatarLocker.resetVault())
ipcMain.handle('locker:legacyStatus', () => ({ available: !!avatarLocker.findLegacyVaultPath() }))
ipcMain.handle('locker:importLegacyVault', () => avatarLocker.importLegacyVault())
ipcMain.handle('locker:openUserData', () => shell.openPath(avatarLocker.getVaultFolder()))

/* OSC companion integrations */
ipcMain.handle('oscApps:ruskGet', () => ({ ...ruskLaserdome.getState(), saved: settings.get('oscApps.ruskLaserdome', {}) }))
ipcMain.handle('oscApps:ruskStart', (event, options) => {
  const value = { ...(options || {}), enabled: true }
  settings.set('oscApps.ruskLaserdome', value)
  return ruskLaserdome.start({ ...value, oscPort: settings.get('oscPort', 9000) }, state => push('oscApps:ruskUpdate', state))
})
ipcMain.handle('oscApps:ruskStop', () => {
  const value = { ...settings.get('oscApps.ruskLaserdome', {}), enabled: false }
  settings.set('oscApps.ruskLaserdome', value)
  return ruskLaserdome.stop()
})
ipcMain.handle('oscApps:twitchInteractiveGet', () => ({
  ...twitchInteractive.getState(),
  saved: settings.get('oscApps.twitchInteractive', {})
}))
ipcMain.handle('oscApps:twitchInteractiveStart', async (event, options) => {
  const value = { ...(options || {}), enabled: true }
  settings.set('oscApps.twitchInteractive', value)
  if (cloudSync.isPaired()) {
    const synced = await syncTwitchFromServer()
    if (!synced.ok || !synced.connected) return { running: false, error: synced.error || 'Link Twitch on your KitsuNexus dashboard first.' }
  }
  const twitch = currentTwitchConfig()
  if (cloudSync.isPaired() && !twitch.token) return { running: false, error: 'Twitch is not linked on this server.' }
  return twitchInteractive.start({ ...value, ...twitch }, osc.sendParam, state => push('oscApps:twitchInteractiveUpdate', state))
})
ipcMain.handle('oscApps:twitchInteractiveStop', () => {
  settings.set('oscApps.twitchInteractive', { ...settings.get('oscApps.twitchInteractive', {}), enabled: false })
  return twitchInteractive.stop()
})
ipcMain.handle('oscApps:recognizeSong', (event, request = {}) => recognizeAudio({
  audio: Buffer.from(String(request.audioBase64 || ''), 'base64'),
  token: request.token,
  provider: request.provider,
  acrHost: request.acrHost,
  acrAccessKey: request.acrAccessKey,
  acrAccessSecret: request.acrAccessSecret
}))
ipcMain.handle('oscApps:recognitionProviders', () => getProviderStatus())
ipcMain.handle('oscApps:captureSources', async () => {
  try {
    const sources = await getDesktopSourcesSafe({ types: ['screen', 'window'], thumbnailSize: { width: 0, height: 0 }, fetchWindowIcons: false })
    return { selected: oscAppsCaptureSourceId, sources: sources.map(source => ({ id: source.id, name: source.name })) }
  } catch (err) {
    return { selected: oscAppsCaptureSourceId, sources: [], error: err.message }
  }
})
ipcMain.handle('oscApps:selectCaptureSource', (event, sourceId) => {
  oscAppsCaptureSourceId = String(sourceId || '')
  return oscAppsCaptureSourceId
})

/* ------------------------------------------------------------------ */
/* Component stats                                                     */
/* ------------------------------------------------------------------ */
ipcMain.handle('stats:start', (e, intervalMs) => {
  startComponentStats(s => push('stats:update', s), intervalMs)
  return true
})
ipcMain.handle('stats:stop', () => { stopComponentStats(); return true })

/* Network stats */
ipcMain.handle('net:start', (e, opts) => {
  startNetworkStats(s => push('net:update', s), opts || {})
  return true
})
ipcMain.handle('net:stop', () => { stopNetworkStats(); return true })

/* ------------------------------------------------------------------ */
/* Heart rate (Pulsoid + HypeRate + local device bridges)             */
/* ------------------------------------------------------------------ */
let hrProvider = 'pulsoid'
let hrOscProfiles = { ...hrOsc.DEFAULTS }
let hrMonitoringActive = false

let hrLastBpm = 0
let hrBeatTimer = null
let hrPulseTimer = null
let hrBeatToggle = false

// Drive isHRBeat (a brief pulse) + HeartBeatToggle (alternates) once per beat,
// re-reading hrLastBpm each tick so the rhythm tracks the latest reading.
function scheduleHrBeat () {
  if (hrBeatTimer) { clearTimeout(hrBeatTimer); hrBeatTimer = null }
  if (!hrLastBpm || hrLastBpm <= 0) return
  const interval = Math.max(250, Math.round(60000 / hrLastBpm)) // floor guards against absurd BPM
  hrBeatTimer = setTimeout(() => {
    hrBeatToggle = !hrBeatToggle
    hrOsc.sendBeat(osc.sendParam, hrOscProfiles, true, hrBeatToggle)
    if (hrPulseTimer) clearTimeout(hrPulseTimer)
    hrPulseTimer = setTimeout(() => hrOsc.sendBeat(osc.sendParam, hrOscProfiles, false), Math.min(150, Math.floor(interval / 2)))
    scheduleHrBeat()
  }, interval)
}

function stopHrBeat () {
  if (hrBeatTimer) { clearTimeout(hrBeatTimer); hrBeatTimer = null }
  if (hrPulseTimer) { clearTimeout(hrPulseTimer); hrPulseTimer = null }
  hrOsc.sendBeat(osc.sendParam, hrOscProfiles, false)
}

// Wrap the provider listener so every reading also feeds analytics + Discord.
function onHr (s) {
  push('hr:update', s)
  addonEvents.emit('heart', { bpm: Number(s.bpm) || 0 })
  hrAnalytics.record(s.bpm)
  const online = !!(s.online && s.bpm)
  hrOsc.sendStatus(osc.sendParam, hrOscProfiles, { active: hrMonitoringActive, connected: online })
  if (online) {
    setVrcContext({ hrBpm: s.bpm })
    hrOsc.sendReading(osc.sendParam, hrOscProfiles, s.bpm, s.avg)
    hrLastBpm = s.bpm
    if (!hrBeatTimer) scheduleHrBeat() // start the beat loop; it reschedules itself off hrLastBpm
  } else {
    setVrcContext({ hrBpm: 0 })
    hrOsc.sendReading(osc.sendParam, hrOscProfiles, 0)
    hrLastBpm = 0
    stopHrBeat()
  }
}

function stopHr () {
  stopPulsoid(); stopHyperate(); stopDeviceBridge()
  const summary = hrAnalytics.end()
  if (summary) push('hr:sessions', hrAnalytics.list())
  setVrcContext({ hrBpm: 0 })
  hrMonitoringActive = false
  hrLastBpm = 0
  stopHrBeat()
  hrBeatToggle = false
  hrOsc.sendBeat(osc.sendParam, hrOscProfiles, false, false)
  hrOsc.sendReading(osc.sendParam, hrOscProfiles, 0)
  hrOsc.sendStatus(osc.sendParam, hrOscProfiles, { active: false, connected: false })
}

// cfg: { provider:'pulsoid'|'hyperate'|'device', token, apiKey, deviceId,
//        bridgePort, relayToPulsoid, relayToken, oscProfiles }
ipcMain.handle('hr:start', async (e, cfg) => {
  cfg = cfg || {}
  stopHr()
  hrOscProfiles = hrOsc.options(cfg.oscProfiles)
  hrMonitoringActive = true
  hrBeatToggle = false
  osc.setOscPort(settings.get('oscPort', 9000)) // mirror BPM to the configured OSC port
  hrOsc.sendBeat(osc.sendParam, hrOscProfiles, false, false)
  hrOsc.sendStatus(osc.sendParam, hrOscProfiles, { active: true, connected: false })
  hrProvider = ['hyperate', 'device'].includes(cfg.provider) ? cfg.provider : 'pulsoid'
  hrAnalytics.begin(hrProvider)
  if (hrProvider === 'hyperate') startHyperate(cfg.apiKey, cfg.deviceId, onHr)
  else if (hrProvider === 'device') {
    const result = await startDeviceBridge({
      port: cfg.bridgePort,
      relayEnabled: cfg.relayToPulsoid,
      relayToken: cfg.relayToken
    }, onHr)
    if (!result.ok) {
      hrAnalytics.end()
      hrMonitoringActive = false
      hrOsc.sendStatus(osc.sendParam, hrOscProfiles, { active: false, connected: false })
    }
    return result
  }
  else startPulsoid(cfg.token, onHr)
  return { ok: true }
})
ipcMain.handle('hr:stop', () => { stopHr(); return true })
ipcMain.handle('hr:sessions', () => hrAnalytics.list())
ipcMain.handle('hr:clearSessions', () => { hrAnalytics.clear(); return true })
ipcMain.handle('hr:bleSelect', (e, deviceId) => {
  if (!bleSelectCallback || !bleScanDevices.has(String(deviceId || ''))) return false
  const selected = bleScanDevices.get(String(deviceId))
  if (selected) cacheBleDevice({ deviceId: selected.id, deviceName: selected.name })
  const callback = bleSelectCallback
  bleSelectCallback = null
  callback(String(deviceId))
  return true
})
ipcMain.handle('hr:bleCancel', () => {
  if (bleSelectCallback) { const callback = bleSelectCallback; bleSelectCallback = null; callback('') }
  bleScanDevices.clear()
  bleReconnectTarget = null
  return true
})
ipcMain.on('hr:blePrepareReconnect', (e, target) => {
  bleReconnectTarget = target && target.id ? { id: String(target.id), name: String(target.name || '') } : null
})
ipcMain.handle('hr:bleCached', () => {
  const cached = settings.get('hrBleCachedDevices', [])
  return Array.isArray(cached) ? cached : []
})
ipcMain.handle('hr:bleDebug', (e, eventName, details) => {
  appendBleDebug({ event: String(eventName || 'event'), details: details && typeof details === 'object' ? details : {} })
  return true
})
ipcMain.handle('hr:bleOpenDebug', async () => {
  const file = bleDebugPath()
  if (!fs.existsSync(file)) appendBleDebug({ event: 'log-created', details: {} })
  shell.showItemInFolder(file)
  return file
})
ipcMain.handle('hr:blePairingResponse', (e, response) => {
  if (!blePairingCallback) return false
  const callback = blePairingCallback
  blePairingCallback = null
  callback(response || { confirmed: false })
  return true
})
ipcMain.handle('hr:bleReading', (e, bpm, measuredAt) => submitDeviceBpm(bpm, measuredAt))
ipcMain.handle('hr:pulsoidAuthorize', async () => {
  const session = await pulsoidOAuth.beginDeviceAuthorization()
  await shell.openExternal(session.verificationUri)
  const token = await pulsoidOAuth.waitForDeviceToken(session)
  settings.set('pulsoidToken', token.accessToken)
  return { ok: true, ...pulsoidOAuth.publicConfig(), accessToken: secretSettings.standIn('pulsoidToken') }
})
ipcMain.handle('hr:pulsoidKeys', async () => {
  await shell.openExternal('https://pulsoid.net/ui/keys')
  return true
})

/* ------------------------------------------------------------------ */
/* Window activity                                                     */
/* ------------------------------------------------------------------ */
ipcMain.handle('window:start', () => {
  startWindowActivity(s => push('window:update', s))
  return true
})
ipcMain.handle('window:stop', () => { stopWindowActivity(); return true })

/* ------------------------------------------------------------------ */
/* ToNSaveManager (Terrors of Nowhere tracker)                         */
/* ------------------------------------------------------------------ */
// Encountered terrors / maps — the "how many you've bumped into" tally, persisted.
const tonSeenTerrors = new Set(settings.get('tonSeenTerrors', []))
const tonSeenMaps = new Set(settings.get('tonSeenMaps', []))
// Manually-marked + live auto-unlocked entries (ToN broadcasts achievement unlocks
// over the WS as TRACKER { event:"achievement" }).
const tonUnlockAch = new Set(settings.get('tonUnlockAch', []))
const tonUnlockItems = new Set(settings.get('tonUnlockItems', []))
const tonUnlockRounds = new Set(settings.get('tonUnlockRounds', []))
let tonSeenSaveTimer = null
// Resolve a notification icon for a ToN achievement/terror from the cached art
// (local downloaded file if present, else the remote URL — the lib handles both).
function tonArtIcon (cat, name) {
  try {
    const c = tonData.get()
    const list = cat === 'terror' ? (c.terrors || []) : (c.achievements || [])
    const e = list.find(x => x.name === name) || list.find(x => x.name && x.name.toLowerCase() === String(name).toLowerCase())
    if (!e) return null
    if (e.icon && c.iconDir) { const p = path.join(c.iconDir, e.icon); if (fs.existsSync(p)) return p }
    return e.img || null
  } catch (_) { return null }
}
function tonRecordSeen (s) {
  let changed = false
  if (s.roundActive && s.terror && s.terror !== '???' && !tonSeenTerrors.has(s.terror)) {
    tonSeenTerrors.add(s.terror); changed = true
    if (settings.get('tonNotify', true) && settings.get('tonNotifyTerrors', false)) vrNotify.notify('👹 New Terror Encountered', s.terror, settings.get('tonNotifyMode', 'auto'), tonArtIcon('terror', s.terror))
  }
  if (s.map && !tonSeenMaps.has(s.map)) { tonSeenMaps.add(s.map); changed = true }
  if (changed) {
    clearTimeout(tonSeenSaveTimer)
    tonSeenSaveTimer = setTimeout(() => {
      settings.set('tonSeenTerrors', [...tonSeenTerrors]); settings.set('tonSeenMaps', [...tonSeenMaps])
      tonCloud.touch()
    }, 3000)
  }
}
let tonWsConnected = false
function onTonUpdate (s) { tonWsConnected = !!s.connected; tonRecordSeen(s); if (tonOsc.isEnabled()) tonOsc.apply(s); push('ton:update', s) }

// Persist a finished round to the offline history and push it live.
function tonLogRound (rec) {
  gamelog.log('ton_round', rec.roundType || 'Round',
    JSON.stringify({ terror: rec.terror, map: rec.map, result: rec.result, dur: rec.durationSec }), rec.map || '', '', '', rec.at)
  tonCloud.touch()
}
function tonOnRound (rec) {
  tonLogRound(rec)
  push('ton:round', rec)
  addonEvents.emit('round', { result: rec.result })
}
// Rounds played before KitsuNexus was opened, read from VRChat's log at startup.
async function tonCatchUpRounds (rounds) {
  await gamelog.ensure()
  const stored = gamelog.list({ type: 'ton_round', limit: 1000 }).map(r => r.ts)
  const missing = missingRounds(rounds, stored, settings.get('tonHistoryClearedAt', 0))
  if (!missing.length) return
  missing.forEach(tonLogRound)
  push('ton:round', missing[missing.length - 1])
}
// A captured save code (from ToNSaveManager OR the VRChat log): back it up AND
// auto-decode the achievements it contains, marking them on the board. This is how
// achievements stay current without ToNSaveManager — the save code is the source.
// Lifetime totals from the newest save code (used when ToNSaveManager isn't connected).
let tonSaveLifetime = settings.get('tonSaveLifetime', null)
function tonUpdateLifetime (code, at) {
  try {
    const lt = tonLifetime.lifetimeFromDecode(tonUnlockDecoder.decode(code), at)
    if (!lt || (tonSaveLifetime && tonSaveLifetime.at > lt.at)) return
    tonSaveLifetime = lt
    settings.set('tonSaveLifetime', lt)
  } catch (_) { /* decode is best-effort */ }
}
// Current ToN state for the renderer: ToNSaveManager when connected, otherwise the
// VRChat-log state with lifetime totals from the newest save code.
function tonCurrentState () {
  if (tonWsConnected) return getTonState()
  return tonLifetime.mergeLogState(getTonLogState(), tonSaveLifetime)
}
// Save codes the log already held when it was first read (app started mid-session,
// or VRChat restarted): keep every one not backed up yet, then decode the newest.
function tonCatchUpSaves (list) {
  tonLoadSaves()
  const known = new Set(tonSaves.map(x => x.code))
  let added = 0
  for (const { code, at } of list) {
    if (!tonSaveCodec.isSaveCode(code) || known.has(code)) continue
    if (tonAddSave(code, at)) { known.add(code); added++ }
  }
  const newest = list[list.length - 1]
  if (newest) tonHandleSaveCode(newest.code, { at: newest.at, backup: false })
  if (added) push('ton:save', { ts: tonSaves[0].ts, length: tonSaves[0].code.length, caughtUp: added })
}

function tonHandleSaveCode (code, { at, backup = true } = {}) {
  const rec = backup ? tonAddSave(code) : null
  tonUpdateLifetime(code, at || Date.now())
  try {
    const boardNames = (tonData.get().achievements || []).map(a => a.name)
    const dec = tonUnlockDecoder.decodeAchievements(code, { boardNames })
    if (dec && dec.ok && Array.isArray(dec.matched) && dec.matched.length) {
      let added = 0
      dec.matched.forEach(n => { if (!tonUnlockAch.has(n)) { tonUnlockAch.add(n); added++ } })
      if (added) { settings.set('tonUnlockAch', [...tonUnlockAch]); tonCloud.touch(); push('ton:unlocksUpdated', { added, unlocked: dec.unlockedCount }) }
    }
  } catch (_) { /* decode is best-effort */ }
  if (rec) push('ton:save', { ts: rec.ts, length: code.length })
}

ipcMain.handle('ton:start', (e, opts) => {
  startTon(onTonUpdate, {
    ...(opts || {}),
    onRound: tonOnRound,
    // Live achievement unlock from the game — mark it, persist, alert, tell renderer.
    onAchievement: name => {
      if (!tonUnlockAch.has(name)) { tonUnlockAch.add(name); settings.set('tonUnlockAch', [...tonUnlockAch]); tonCloud.touch() }
      push('ton:achievement', name)
      if (settings.get('tonNotify', true)) vrNotify.notify('🏆 ToN Achievement Unlocked', name, settings.get('tonNotifyMode', 'auto'), tonArtIcon('ach', name))
    },
    onSave: tonHandleSaveCode
  })
  // Always read the VRChat log too (ToNSaveManager optional): captures save codes and,
  // when the WebSocket isn't connected, drives the live round/map/death state.
  startTonLog({
    onSave: code => tonHandleSaveCode(code),
    onCatchUpSaves: tonCatchUpSaves,
    onCatchUpRounds: rounds => { tonCatchUpRounds(rounds).catch(err => console.warn('ToN round catch-up:', err.message)) },
    onRound: rec => { if (!tonWsConnected) tonOnRound(rec) },
    onUpdate: s => { if (!tonWsConnected) { tonRecordSeen(s); push('ton:update', tonLifetime.mergeLogState(s, tonSaveLifetime)) } }
  })
  return true
})
ipcMain.handle('ton:stop', () => { stopTon(); stopTonLog(); return true })
ipcMain.handle('ton:get', () => tonCurrentState())

/* ToN Tablet avatar OSC proxy (core params → ToN_ avatar parameters) */
ipcMain.handle('tonOsc:get', () => ({ enabled: tonOsc.isEnabled(), params: tonOsc.preview(getTonState()) }))
ipcMain.handle('tonOsc:set', (e, on) => {
  osc.setOscPort(settings.get('oscPort', 9000)) // main has its own OSC socket; match the configured port
  tonOsc.setEnabled(!!on)
  settings.set('tonOscEnabled', !!on)
  if (on) { tonOsc.resync(); tonOsc.apply(getTonState()) }
  return { enabled: tonOsc.isEnabled(), params: tonOsc.preview(getTonState()) }
})
// Force a full re-send (e.g. after an avatar reload).
ipcMain.handle('tonOsc:resync', () => { osc.setOscPort(settings.get('oscPort', 9000)); tonOsc.resync(); return tonOsc.apply(getTonState()) })
// Raw recent WebSocket messages — for verifying the id mappings in-game.
ipcMain.handle('tonOsc:raw', () => getTonRaw())
historyHandle('ton:history', (e, limit) => gamelog.list({ type: 'ton_round', limit: limit || 200 }).map(r => {
  let d = {}; try { d = JSON.parse(r.detail || '{}') } catch (_) {}
  return { ts: r.ts, roundType: r.name, terror: d.terror || '', map: d.map || r.world || '', result: d.result || '', durationSec: d.dur || 0 }
}), true)

// Offline ToN reference cache (achievements + terrors, scraped from terror.moe).
ipcMain.handle('ton:data', () => tonData.get())
ipcMain.handle('ton:dataRefresh', async () => {
  const c = await tonData.refresh()
  return { achievements: c.achievements.length, terrors: c.terrors.length, fetchedAt: c.fetchedAt }
})
ipcMain.handle('ton:seen', () => ({ terrors: [...tonSeenTerrors], maps: [...tonSeenMaps] }))
ipcMain.handle('app:openExternal', async (e, url) => {
  const trustedUrl = safeHttpUrl(url)
  if (!trustedUrl) return false
  await shell.openExternal(trustedUrl)
  return true
})
let verifiedUpdateAsset = null
async function checkAndCacheUpdate (e, opts = {}) {
  const result = await updater.check(app.getVersion(), getNekosuneBackendUrl(), undefined, { channel: settings.get('updateChannel', 'stable'), includeChannels: !!(opts && opts.includeChannels) })
  verifiedUpdateAsset = result?.ok && result.available && result.updateAssetUrl
    ? { url: result.updateAssetUrl, name: result.updateAssetName, version: result.latest, digest: result.updateAssetDigest }
    : null
  return result
}
ipcMain.handle('update:check', checkAndCacheUpdate)
ipcMain.handle('app:version', () => app.getVersion())
ipcMain.handle('app:contributors', () => updater.contributors())
// Named collaborations: Co-Authored-By trailers (GitHub commits API) + `@author`
// markers in the app's own source. Cached for the session; About loads it once.
let collabCache = null
ipcMain.handle('app:collaborations', async () => {
  if (collabCache) return collabCache
  const collab = require('./modules/integrations/maintenance/collaborators')
  const markers = collab.scanAuthorMarkers([path.join(__dirname, 'main.js'), path.join(__dirname, 'renderer.js'), path.join(__dirname, 'modules')])
  let coAuthors = []; let error = ''
  try {
    const { data } = await axios.get('https://api.github.com/repos/NekoSuneProjects/KitsuNexus/commits?per_page=100', {
      timeout: 12000, headers: { Accept: 'application/vnd.github+json', 'User-Agent': USER_AGENT }
    })
    if (Array.isArray(data)) coAuthors = collab.parseCoAuthors(data.map(c => c && c.commit && c.commit.message))
  } catch (err) { error = err.message }
  const result = { ok: true, coAuthors, authors: markers, error }
  if (!error) collabCache = result
  return result
})

// Public, unauthenticated supporters list (Patreon/Ko-fi via linked Discord
// accounts) for the About page - see NekoSuneLinkupSite's
// api/publicSupporters.js. Fetched from main to avoid the renderer's CORS
// restrictions; fails soft (empty list) if the linkup site is unreachable.
ipcMain.handle('app:supporters', async () => {
  try {
    const { data } = await axios.get('https://linkup.nekosunevr.co.uk/api/supporters', { timeout: 10000 })
    return { ok: true, supporters: Array.isArray(data?.supporters) ? data.supporters : [] }
  } catch (err) {
    return { ok: false, supporters: [], error: err.message }
  }
})

// Launches the standalone updater helper (updater/ - its own little Electron
// app with its own branded window) and quits - the helper owns the whole
// download + install + relaunch flow from here, since it has to run outside
// this app's own files to be able to replace them. See updater.js for how
// it's located per platform / dev vs packaged.
ipcMain.handle('update:startUpdate', async (e, { url, name, version } = {}) => {
  if (!url) throw new Error('No update file to download')
  if (!verifiedUpdateAsset || url !== verifiedUpdateAsset.url || name !== verifiedUpdateAsset.name || version !== verifiedUpdateAsset.version) {
    throw new Error('Update asset is not from the latest verified release check')
  }
  try {
    await updater.startUpdate({
      ...verifiedUpdateAsset,
      appRootDir: __dirname,
      isPackaged: app.isPackaged,
      execPath: process.execPath,
      pid: process.pid
    }, () => app.quit())
    return true
  } catch (err) {
    throw new Error(`Could not start the update: ${err.message}`)
  }
})

// VR overlay (experimental, Windows + SteamVR only): wrist bar + widget panels
// + VR join alerts. See modules/vr/overlay/vrOverlayController.js and openvrApi.js
// for what is/isn't verified (no headset was available while building it).
hudWindow.setBoundsCallback(bounds => {
  settings.set('hudDesktopBounds', bounds)
})
hudWindow.setOptionsCallback(options => settings.set('hudDesktopOptions', options))
ipcMain.handle('hud:show', (_event, options) => {
  const bounds = settings.get('hudDesktopBounds', {})
  hudWindow.showDesktop({ ...bounds, ...settings.get('hudDesktopOptions', {}), ...options })
  const world = getVrcWorld()
  const sendInitial = () => hudWindow.broadcast({
    session: world?.inWorld ? String(world.worldName || 'In VRChat') : 'Not in world',
    sessionInfo: hudData.sessionInfo(world),
    status: world?.inWorld ? 'In a world' : 'Not in VRChat',
    players: Array.isArray(world?.players) ? world.players.slice(0, 80).map(String) : []
  })
  setTimeout(sendInitial, 700)
  return hudWindow.state()
})
ipcMain.handle('hud:edit', () => {
  if (!hudWindow.state().running) hudWindow.showDesktop({ ...settings.get('hudDesktopBounds', {}), ...settings.get('hudDesktopOptions', {}) })
  const ok = hudWindow.openEditor()
  return { ok, ...hudWindow.state() }
})
ipcMain.handle('hud:hide', () => { hudWindow.hideDesktop(); return hudWindow.state() })
ipcMain.handle('hud:config', (_event, options) => { hudWindow.configureDesktop(options); return hudWindow.state() })
ipcMain.handle('hud:status', () => hudWindow.state())
// Shortcuts and pop-out widgets, set from Overlay -> Desktop HUD.
function hudHotkeyState () {
  const keys = hudHotkeys.resolveHotkeys(settings.get('hudHotkeys', {}))
  const problems = new Set(hudWindow.state().hotkeyProblems || [])
  return Object.keys(hudHotkeys.ACTIONS).map(action => ({ action, name: hudHotkeys.ACTIONS[action], label: hudHotkeys.label(keys[action]), unavailable: problems.has(action) }))
}
function applyHudHotkeys () {
  hudWindow.setHotkeys(hudHotkeys.resolveHotkeys(settings.get('hudHotkeys', {})), {
    onToggle: () => {
      if (hudWindow.state().running) hudWindow.hideDesktop()
      else hudWindow.showDesktop({ ...settings.get('hudDesktopBounds', {}), ...settings.get('hudDesktopOptions', {}) })
      push('hud:changed', {})
    }
  })
}
ipcMain.handle('hud:settings', () => ({ hotkeys: hudHotkeyState(), widgets: hudWindow.widgetList(), running: hudWindow.state().running }))
ipcMain.handle('hud:setHotkey', (_event, { action, keys } = {}) => {
  try {
    settings.set('hudHotkeys', hudHotkeys.changeHotkey(settings.get('hudHotkeys', {}), String(action || ''), String(keys || '')))
    applyHudHotkeys()
    return { ok: true, hotkeys: hudHotkeyState() }
  } catch (err) { return { ok: false, error: err.message, hotkeys: hudHotkeyState() } }
})
ipcMain.handle('hud:resetHotkeys', () => { settings.delete('hudHotkeys'); applyHudHotkeys(); return { ok: true, hotkeys: hudHotkeyState() } })
ipcMain.handle('hud:setWidget', (_event, { widget, open, opacity } = {}) => hudWindow.setWidget(String(widget || ''), { open, opacity }))
ipcMain.handle('hud:moveToDisplay', (_event, index) => hudWindow.moveToDisplay(index))
ipcMain.handle('hud:displays', () => {
  const { screen } = require('electron')
  const primary = screen.getPrimaryDisplay().id
  return screen.getAllDisplays().map((d, i) => ({ index: i, label: `${d.label || 'Screen ' + (i + 1)} - ${d.size.width}×${d.size.height}${d.id === primary ? ' (main)' : ''}` }))
})
ipcMain.handle('hud:exportWorld', async (_event, format = 'json') => {
  if (!['json', 'csv'].includes(format)) return { ok: false, error: 'Unsupported format' }
  const data = worldSnapshotExport.snapshot(getVrcWorld())
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Export local VRChat world snapshot',
    defaultPath: 'KitsuNexus-world-snapshot.' + format,
    filters: [{ name: format.toUpperCase(), extensions: [format] }]
  })
  if (result.canceled || !result.filePath) return { ok: false, cancelled: true }
  const output = format === 'csv' ? worldSnapshotExport.toCsv(data) : JSON.stringify(data, null, 2)
  await fs.promises.writeFile(result.filePath, output, { encoding: 'utf8', flag: 'w' })
  return { ok: true, message: 'Saved world snapshot' }
})
ipcMain.handle('hud:history', async (event, request = {}) => {
  if (!hudWindow.ownsSender(event.sender)) return { ok: false, error: 'Untrusted HUD sender' }
  try {
    const op = String(request?.op || 'list')
    if (op === 'enabled') {
      settings.set('hudHistoryEnabled', request.enabled === true)
      historyPrevious = { world: '', players: new Set(), portalSeq: null }
      return { ok: true }
    }
    if (op === 'retention') {
      historyStore().configure({ retentionDays: request.days })
      settings.set('hudHistoryRetentionDays', Number(request.days))
      return { ok: true }
    }
    if (op === 'list') return { ok: true, retentionDays: settings.get('hudHistoryRetentionDays', 30), enabled: settings.get('hudHistoryEnabled', false), events: historyStore().list() }
    if (op === 'clear') { historyStore().clear(); return { ok: true, events: [] } }
    if (op === 'export') {
      const format = request.format
      if (!['csv', 'json'].includes(format)) throw new Error('Unsupported export format')
      const result = await dialog.showSaveDialog({ title: 'Export local encounter history', defaultPath: 'KitsuNexus-history.' + format, filters: [{ name: format.toUpperCase(), extensions: [format] }] })
      if (result.canceled || !result.filePath) return { ok: false, cancelled: true }
      const output = format === 'csv' ? historyStore().exportCsv() : JSON.stringify({ schemaVersion: 1, events: historyStore().list() }, null, 2)
      await fs.promises.writeFile(result.filePath, output, { encoding: 'utf8', mode: 0o600 })
      return { ok: true }
    }
    return { ok: false, error: 'Unsupported history operation' }
  } catch (error) { return { ok: false, error: error.message } }
})
ipcMain.handle('hud:action', async (event, payload = {}) => {
  // Only a HUD surface may call this privileged bridge.
  const sender = event.sender
  if (!sender || sender.isDestroyed() || !sender.getURL().startsWith('file://') ||
      !sender.getURL().includes('/hud.html')) return { ok: false, error: 'Untrusted HUD sender' }
  const type = String(payload.type || '')
  if (['playpause', 'next', 'previous'].includes(type)) {
    try { await pressMediaKey(type); return { ok: true, message: 'Media key sent' } }
    catch (err) { return { ok: false, error: err.message } }
  }
  if (type === 'toggleChatbox') {
    const enabled = !settings.get('hudOscChatboxEnabled', true)
    settings.set('hudOscChatboxEnabled', enabled)
    return { ok: true, message: enabled ? 'Quick chat enabled' : 'Quick chat disabled' }
  }
  const text = String(payload.text || '').trim().slice(0, 2000)
  if (!text) return { ok: false, error: 'Enter a message first' }
  if (type === 'send') {
    if (!settings.get('hudOscChatboxEnabled', true)) return { ok: false, error: 'Quick chat is disabled' }
    osc.sendChatboxMessage(text.slice(0, 144), false)
    return { ok: true, message: 'Sent to VRChat chatbox (144-character limit)' }
  }
  if (type === 'translate') {
    try {
      // Uses the Translator settings (the NekoSuneVR LibreTranslate this used to
      // be hard-wired to was taken down); Google's free endpoint by default.
      const t = settings.get('translator', {}) || {}
      const output = await translateText({ provider: t.provider || 'google_free', endpoint: t.endpoint, apiKey: t.apiKey, apiSecret: t.apiSecret, apiType: t.apiType, region: t.region,
        source: 'auto', target: String(payload.target || 'en').slice(0, 12), text })
      return { ok: true, translatedText: String(output.translatedText || '').slice(0, 2000), message: 'Translated - review before sending' }
    } catch (err) { return { ok: false, error: err.message } }
  }
  return { ok: false, error: 'Unknown quick action' }
})


ipcMain.handle('vrOverlay:isAvailable', () => vrOverlay.isAvailable())
ipcMain.handle('vrOverlay:start', async () => {
  try {
    await vrOverlay.start()
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})
ipcMain.handle('vrOverlay:stop', () => { vrOverlay.stop(); return true })
ipcMain.handle('vrOverlay:layout', (event, request) => event.sender === mainWindow?.webContents ? vrOverlay.layout(request) : { ok: false, error: 'Not allowed' })
ipcMain.handle('vrOverlay:resetPlayspace', () => { vrOverlay.resetPlayspace(); return true })
ipcMain.handle('vrOverlay:isRunning', () => vrOverlay.isRunning())
// From the VR overlay's own pages: wrist-bar buttons, and widget panels reporting
// their content height. vrPanelManager checks which page sent each one.
ipcMain.handle('vr:wrist-action', (event, request) => vrOverlay.handleWristAction(event.sender, request))
ipcMain.on('vr:panel-size', (event, size) => { vrOverlay.handlePanelSize(event.sender, size) })
// Controller simulator window (vrSimulator.html); vrOverlay only accepts it from that window.
ipcMain.handle('vr:sim', (event, request) => vrOverlay.handleSim(event.sender, request))

// Hand frame (modules/vr/handsFrame). The main window's page runs the mode and sends the
// result card here; it's shown in VR when the overlay is on.
ipcMain.handle('handsFrame:result', (event, card = {}) => {
  if (event.sender !== mainWindow?.webContents) return false
  const clean = v => String(v || '').slice(0, 600)
  return vrOverlay.showCard({ title: clean(card.title), name: clean(card.name), detail: clean(card.detail) })
})
// Ask AI about a framed picture. Needs a model that accepts images (e.g. GPT-4o-mini,
// Gemini, Claude); text-only models answer with an error that is shown to the user.
// The page names the kind of folder and a file name; where that is on disk is decided here.
ipcMain.handle('handsFrame:save', async (event, { folder, name, png } = {}) => {
  if (!/^KitsuNexus_Frame_[\d_-]{10,30}\.png$/.test(String(name))) throw new Error('Invalid picture name.')
  const data = Buffer.from(png instanceof Uint8Array ? png : [])
  if (data.length < 8 || data.length > 64 * 1024 * 1024 || data.readUInt32BE(0) !== 0x89504e47) throw new Error('That is not a PNG picture.')
  const now = new Date()
  const dir = folder === 'vrchat'
    ? path.join(app.getPath('pictures'), 'VRChat', `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)
    : path.join(app.getPath('pictures'), 'KitsuNexus', 'Frames')
  await fs.promises.mkdir(dir, { recursive: true })
  await fs.promises.writeFile(path.join(dir, name), data)
  return name
})
ipcMain.handle('handsFrame:askAi', async (event, { image, question } = {}) => {
  if (event.sender !== mainWindow?.webContents) return { ok: false, error: 'Not allowed' }
  if (typeof image !== 'string' || !image.startsWith('data:image/png;base64,') || image.length > 12 * 1024 * 1024) return { ok: false, error: 'Bad picture' }
  try {
    const r = await aiProviders.chatWithFallback([settings.get('ai', null)], {
      messages: [
        { role: 'system', content: 'You describe pictures taken inside VRChat for the user. Be brief and friendly. Never guess who a real person is.' },
        { role: 'user', content: [{ type: 'text', text: String(question || 'What is in this picture?').slice(0, 500) }, { type: 'image_url', image_url: { url: image } }] }
      ],
      maxTokens: 300,
      timeout: 45000
    })
    return { ok: true, text: String(r.text || '').trim() }
  } catch (err) {
    return { ok: false, error: err.explained || err.message }
  }
})
// Try a mode from the desktop, no VR needed: the middle half of VRChat's window
// (or the main screen if VRChat isn't open) goes through the same path as a VR frame.
ipcMain.handle('handsFrame:test', async (event, mode) => {
  if (event.sender !== mainWindow?.webContents) return { ok: false, error: 'Not allowed' }
  try {
    const { screen } = require('electron')
    const { captureVrchatRegion } = require('./modules/vr/handsFrame/handsFrameService')
    let reader = null
    const readGameWindow = () => { try { reader ||= require('./modules/vr/overlay/gameWindow').createReader(); return reader([], true) } catch (_) { return null } }
    const { image, foundVrchat, fallback } = await captureVrchatRegion({ x: 0.25, y: 0.25, w: 0.5, h: 0.5 }, { desktopCapturer, screen, readGameWindow })
    mainWindow.webContents.send('handsFrame:shot', { mode: String(mode || 'photo'), dataUrl: image.toDataURL(), picturesDir: app.getPath('pictures'), source: 'test' })
    return { ok: true, foundVrchat, fallback }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})

// Achievements auto-unlock from the live WS feed; all categories are click-to-toggle.
const tonSetFor = cat => ({ achievements: tonUnlockAch, items: tonUnlockItems, rounds: tonUnlockRounds, terrors: tonSeenTerrors, locations: tonSeenMaps }[cat])
const tonKeyFor = cat => ({ achievements: 'tonUnlockAch', items: 'tonUnlockItems', rounds: 'tonUnlockRounds', terrors: 'tonSeenTerrors', locations: 'tonSeenMaps' }[cat])
ipcMain.handle('ton:unlocks', () => ({
  achievements: [...tonUnlockAch], items: [...tonUnlockItems], rounds: [...tonUnlockRounds],
  terrors: [...tonSeenTerrors], locations: [...tonSeenMaps]
}))
ipcMain.handle('ton:toggleUnlock', (e, { category, key } = {}) => {
  const set = tonSetFor(category); if (!set || !key) return false
  if (set.has(key)) set.delete(key); else set.add(key)
  settings.set(tonKeyFor(category), [...set])
  tonCloud.touch()
  return set.has(key)
})

// Dated backups of the game's save code (captured from the WS SAVED event).
let tonSaves = null
function tonSavesFile () { return path.join(app.getPath('userData'), 'ton-saves.json') }
function tonLoadSaves () { if (tonSaves) return; try { tonSaves = JSON.parse(fs.readFileSync(tonSavesFile(), 'utf8')) } catch (_) { tonSaves = [] } }
function tonStoreSaves () {
  tonSaves.sort((a, b) => b.ts - a.ts)
  if (tonSaves.length > 200) tonSaves.length = 200 // keep the 200 most recent backups
  try { fs.writeFileSync(tonSavesFile(), JSON.stringify(tonSaves)) } catch (err) { console.warn('ton-saves write:', err.message) }
}
function tonAddSave (code, at) {
  code = String(code || '').trim(); if (!code) return null
  tonLoadSaves()
  if (tonSaves[0] && tonSaves[0].code === code) return null // skip consecutive identical saves
  // ts doubles as the backup's id, so keep it unique; `at` (from the log line) lets
  // caught-up backups keep their real time, and the list stays newest-first.
  let ts = Number.isFinite(at) && at > 0 ? at : Date.now()
  while (tonSaves.some(x => x.ts === ts)) ts++
  const rec = { ts, code }
  tonSaves.push(rec)
  tonStoreSaves()
  tonCloud.touch()
  return rec
}
// Backup of all this on the paired server (modules/integrations/ton/tonCloudSync.js).
const TON_CATEGORIES = ['achievements', 'items', 'rounds', 'terrors', 'locations']
const tonCloud = require('./modules/integrations/ton/tonCloudSync').createTonCloudSync({
  settings,
  pairing: () => ({ baseUrl: cloudSync.status().baseUrl, token: settings.get('cloudSync.token', ''), key: cloudSync.pairingKey() }),
  pushInParts: cloudSync.pushInParts,
  onUnpaired: () => cloudSync.disconnect(),
  store: {
    ready: async () => { await gamelog.ensure(); tonLoadSaves() },
    marks: () => Object.fromEntries(TON_CATEGORIES.map(c => [c, [...tonSetFor(c)]])),
    changeMarks (add, remove) {
      let changed = false
      for (const c of TON_CATEGORIES) {
        if (!add[c].length && !remove[c].length) continue
        const set = tonSetFor(c)
        for (const n of remove[c]) set.delete(n)
        for (const n of add[c]) set.add(n)
        settings.set(tonKeyFor(c), [...set]); changed = true
      }
      if (changed) push('ton:cloudPulled')
    },
    saves: () => tonSaves,
    addSaves (list) {
      const known = new Set(tonSaves.map(s => s.code)); let added = 0
      for (const { ts, code } of list) {
        if (known.has(code) || !tonSaveCodec.isSaveCode(code)) continue
        let id = ts
        while (tonSaves.some(x => x.ts === id)) id++
        known.add(code); tonSaves.push({ ts: id, code }); added++
      }
      if (!added) return 0
      tonStoreSaves()
      tonUpdateLifetime(tonSaves[0].code, tonSaves[0].ts)
      push('ton:cloudPulled')
      return added
    },
    roundsAfter: id => gamelog.listRoundsAfter(id),
    addRounds (list) { const added = gamelog.mergeRounds(list); if (added) push('ton:cloudPulled'); return added }
  }
})
ipcMain.handle('ton:saves', () => { tonLoadSaves(); return tonSaves.map(s => ({ ts: s.ts, length: (s.code || '').length, preview: (s.code || '').slice(0, 24) })) })
ipcMain.handle('ton:saveCode', (e, ts) => { tonLoadSaves(); const s = tonSaves.find(x => x.ts === ts); return s ? s.code : '' })
ipcMain.handle('ton:savesClear', () => { tonSaves = []; try { fs.writeFileSync(tonSavesFile(), '[]') } catch (_) {} return true })

// Reset all of the app's tracked ToN progress: board unlocks (every category),
// terrors/maps seen, and round history. Optionally also the save-code backups.
// Note: lifetime stats (rounds/deaths/…) live in ToNSaveManager + the game and
// repopulate from the WS on connect — the app can't wipe those.
historyHandle('ton:resetAll', (e, opts = {}) => {
  for (const s of [tonUnlockAch, tonUnlockItems, tonUnlockRounds, tonSeenTerrors, tonSeenMaps]) s.clear()
  settings.set('tonUnlockAch', []); settings.set('tonUnlockItems', []); settings.set('tonUnlockRounds', [])
  settings.set('tonSeenTerrors', []); settings.set('tonSeenMaps', [])
  let rounds = 0
  try { rounds = gamelog.list({ type: 'ton_round', limit: 1000 }).length; gamelog.clearType('ton_round') } catch (_) {}
  settings.set('tonHistoryClearedAt', Date.now()) // VRChat's log still has them: don't read them back in
  let saves = 0
  if (opts.saves) { tonLoadSaves(); saves = tonSaves.length; tonSaves = []; try { fs.writeFileSync(tonSavesFile(), '[]') } catch (_) {} }
  return { ok: true, rounds, saves, cloudOff: tonCloud.stopAndForget() }
})

// Import a manually-pasted save code (e.g. from ToNSaveManager or another PC) and
// keep it alongside the auto-captured backups. Validates it looks like a real code.
ipcMain.handle('ton:saveImport', (e, code) => {
  const clean = tonSaveCodec.sanitize(code)
  if (!clean) return { ok: false, error: 'empty' }
  if (!tonSaveCodec.isSaveCode(clean)) return { ok: false, error: 'not a save code' }
  tonLoadSaves()
  const dup = !!(tonSaves[0] && tonSaves[0].code === clean)
  const rec = tonAddSave(clean) // null if identical to the most-recent backup
  return { ok: true, duplicate: dup, length: clean.length, ts: rec ? rec.ts : (tonSaves[0] && tonSaves[0].ts) }
})
// Resolve a code from { ts } (a stored backup) or { code } (a raw string).
function tonResolveCode (arg) {
  if (arg && typeof arg === 'object') {
    if (arg.code) return tonSaveCodec.sanitize(arg.code)
    if (arg.ts) { tonLoadSaves(); const s = tonSaves.find(x => x.ts === Number(arg.ts)); return s ? s.code : '' }
  }
  return typeof arg === 'string' ? tonSaveCodec.sanitize(arg) : ''
}
// Decode the achievement unlocks from a save (reverse-engineered — for preview/verify).
ipcMain.handle('ton:decodeUnlocks', (e, { ts, code } = {}) => {
  const c = tonResolveCode(code ? { code } : { ts })
  if (!c) return { ok: false, error: 'not found' }
  const boardNames = (tonData.get().achievements || []).map(a => a.name)
  return tonUnlockDecoder.decodeAchievements(c, { boardNames })
})
// Apply confirmed achievement names to the board (user-gated catch-up, not a guess).
ipcMain.handle('ton:applyUnlocks', (e, { names } = {}) => {
  if (!Array.isArray(names) || !names.length) return { ok: false, error: 'nothing to apply' }
  let added = 0
  names.forEach(n => { if (n && !tonUnlockAch.has(n)) { tonUnlockAch.add(n); added++ } })
  if (added) { settings.set('tonUnlockAch', [...tonUnlockAch]); tonCloud.touch() }
  return { ok: true, added, total: names.length }
})
ipcMain.handle('app:clipboardImage', (e, dataUrl) => {
  if (!/^data:image\/(?:png|jpeg);base64,/.test(String(dataUrl))) return false
  const image = nativeImage.createFromDataURL(dataUrl)
  if (image.isEmpty()) return false
  clipboard.writeImage(image)
  return true
})
ipcMain.handle('app:clipboard', (e, text) => { clipboard.writeText(String(text || '')); return true })

// Manage the ToNSaveManager app itself (download / run / stop / update in background).
ipcMain.handle('tonmgr:status', () => tonManager.status())
ipcMain.handle('tonmgr:install', () => tonManager.install())
ipcMain.handle('tonmgr:update', () => tonManager.update())
ipcMain.handle('tonmgr:start', () => tonManager.start())
ipcMain.handle('tonmgr:stop', () => tonManager.stop())
ipcMain.handle('tonmgr:setAuto', (e, on) => { settings.set('tonAutoManager', !!on); return true })
ipcMain.handle('tonmgr:getAuto', () => settings.get('tonAutoManager', false))

// VR / desktop alerts for ToN achievements & unlocks (vrnotications).
ipcMain.handle('tonNotify:get', () => ({
  enabled: settings.get('tonNotify', true),
  mode: settings.get('tonNotifyMode', 'auto'),
  terrors: settings.get('tonNotifyTerrors', false)
}))
ipcMain.handle('tonNotify:set', (e, cfg = {}) => {
  if ('enabled' in cfg) settings.set('tonNotify', !!cfg.enabled)
  if ('mode' in cfg) settings.set('tonNotifyMode', cfg.mode)
  if ('terrors' in cfg) settings.set('tonNotifyTerrors', !!cfg.terrors)
  return true
})
ipcMain.handle('tonNotify:test', () => {
  const logo = path.join(__dirname, 'assets', 'logo.png')
  return vrNotify.notify('🏆 KitsuNexus', 'ToN alerts are working!', settings.get('tonNotifyMode', 'auto'), fs.existsSync(logo) ? logo : null)
})
ipcMain.handle('tonNotify:detect', () => vrNotify.detect())

// Export / import the player's ToN data (stats + encounters + round history).
historyHandle('ton:export', async () => {
  const r = await dialog.showSaveDialog({ defaultPath: 'ton-player-data.json', filters: [{ name: 'JSON', extensions: ['json'] }] })
  if (r.canceled || !r.filePath) return { ok: false, error: 'cancelled' }
  try {
    const payload = {
      app: 'KitsuNexus', kind: 'ton-player-data', version: 1, exportedAt: Date.now(),
      stats: getTonState(),
      seenTerrors: [...tonSeenTerrors],
      seenMaps: [...tonSeenMaps],
      unlockAch: [...tonUnlockAch],
      saves: (tonLoadSaves(), tonSaves),
      history: gamelog.list({ type: 'ton_round', limit: 5000 })
    }
    fs.writeFileSync(r.filePath, JSON.stringify(payload, null, 2))
    return { ok: true, path: r.filePath }
  } catch (err) { return { ok: false, error: err.message } }
})
historyHandle('ton:import', async () => {
  const r = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] })
  if (r.canceled || !r.filePaths[0]) return { ok: false, error: 'cancelled' }
  try {
    const data = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8'))
    if (Array.isArray(data.seenTerrors)) data.seenTerrors.forEach(t => tonSeenTerrors.add(t))
    if (Array.isArray(data.seenMaps)) data.seenMaps.forEach(m => tonSeenMaps.add(m))
    if (Array.isArray(data.unlockAch)) data.unlockAch.forEach(a => tonUnlockAch.add(a))
    settings.set('tonSeenTerrors', [...tonSeenTerrors]); settings.set('tonSeenMaps', [...tonSeenMaps]); settings.set('tonUnlockAch', [...tonUnlockAch])
    // Merge save backups (skip duplicates by timestamp).
    if (Array.isArray(data.saves)) {
      tonLoadSaves()
      const have = new Set(tonSaves.map(s => s.ts))
      data.saves.forEach(s => { if (s && s.ts && s.code && !have.has(s.ts)) tonSaves.push({ ts: s.ts, code: String(s.code) }) })
      tonSaves.sort((a, b) => b.ts - a.ts); if (tonSaves.length > 200) tonSaves.length = 200
      try { fs.writeFileSync(tonSavesFile(), JSON.stringify(tonSaves)) } catch (_) {}
    }
    // Merge round history (skip exact duplicates by timestamp+type).
    if (Array.isArray(data.history)) {
      const existing = new Set(gamelog.list({ type: 'ton_round', limit: 5000 }).map(e => e.ts))
      data.history.forEach(h => { if (h && h.ts && !existing.has(h.ts)) gamelog.log('ton_round', h.name || 'Round', h.detail || '{}', h.world || '', '', '', Number(h.ts)) })
    }
    tonCloud.touch()
    return { ok: true, terrors: tonSeenTerrors.size, maps: tonSeenMaps.size }
  } catch (err) { return { ok: false, error: err.message } }
})

/* ------------------------------------------------------------------ */
/* TikTok live (followers)                                             */
/* ------------------------------------------------------------------ */
ipcMain.handle('tiktok:connect', (e, payload) => {
  const username = typeof payload === 'string' ? payload : payload?.username
  const signApiKey = typeof payload === 'object' ? payload?.signApiKey : ''
  connectTikTok(username, s => push('tiktok:update', s), signApiKey)
  return true
})
ipcMain.handle('tiktok:disconnect', () => { disconnectTikTok(); return true })

/* TikTok followers without being live (reads public profile) */
ipcMain.handle('tiktok:followers:start', (e, username) => {
  startTikTokFollowers(username, s => push('tiktok:followers', s))
  return true
})
ipcMain.handle('tiktok:followers:stop', () => { stopTikTokFollowers(); return true })

/* TikTok TTS */
ipcMain.handle('tiktok:voices', () => TIKTOK_VOICES)
ipcMain.handle('tiktok:tts', async (e, { text, voice }) => {
  const buf = await getTikTokTtsAudio(text, voice)
  return buf ? buf.toString('base64') : null
})

/* ------------------------------------------------------------------ */
/* Twitch (followers)                                                  */
/* ------------------------------------------------------------------ */
ipcMain.handle('twitch:start', async (e, cfg) => {
  if (cloudSync.isPaired()) {
    const synced = await syncTwitchFromServer()
    if (!synced.ok || !synced.connected) return { ok: false, error: synced.error || 'Link Twitch on your KitsuNexus dashboard first.' }
    cfg = currentTwitchConfig()
  }
  twitchTokenInUse = String(cfg?.token || '').trim()
  await startTwitch(cfg, cloudSync.isPaired() ? emitServerTwitchUpdate : emitLocalTwitchUpdate)
  return true
})
ipcMain.handle('twitch:stop', () => { stopTwitch(); return true })

/* ------------------------------------------------------------------ */
/* Kick.com (followers)                                                */
/* ------------------------------------------------------------------ */
ipcMain.handle('kick:start', (e, slug) => {
  startKick(slug, s => push('kick:update', s))
  return true
})
ipcMain.handle('kick:stop', () => { stopKick(); return true })

/* ------------------------------------------------------------------ */
/* IntelliChat (multi-provider)                                        */
/* ------------------------------------------------------------------ */
ipcMain.handle('ai:rewrite', (e, opts) => intelliRewrite(opts))
ipcMain.handle('ai:providers', () => AI_PROVIDERS)

/* ------------------------------------------------------------------ */
/* Avatar Scaling - global hotkeys (main process only; the OSC         */
/* controller itself lives in the renderer alongside KAT)              */
/* ------------------------------------------------------------------ */
let unsubHotkeyHold = null
const hotkeyHeld = { up: false, down: false }
let hotkeyTickTimer = null

function startHotkeyTick () {
  if (hotkeyTickTimer) return
  hotkeyTickTimer = setInterval(() => {
    if (hotkeyHeld.up) push('avatarScaling:scaleTick', { dir: 1 })
    if (hotkeyHeld.down) push('avatarScaling:scaleTick', { dir: -1 })
  }, 50)
}

function stopHotkeyTick () {
  if (hotkeyTickTimer) { clearInterval(hotkeyTickTimer); hotkeyTickTimer = null }
}

ipcMain.handle('avatarScaling:recordKey', () => {
  return new Promise(resolve => {
    let done = false
    const finish = (result) => {
      if (done) return
      done = true
      unsub()
      clearTimeout(timer)
      clearTimeout(healthCheck)
      resolve(result)
    }
    const unsub = keyHookPs.subscribe(evt => {
      if (evt.t !== 'down') return
      finish({ vk: evt.vk, name: vkName(evt.vk) })
    })
    // If the hook process never actually comes up (blocked by antivirus, a
    // restrictive PowerShell execution policy, etc.) this used to just sit
    // silent until the 8s timeout and report a generic "no key captured",
    // which looked identical to "recording is broken". Surface the real
    // reason instead once it's had a couple seconds to start.
    const healthCheck = setTimeout(() => {
      if (done || keyHookPs.isRunning()) return
      finish({ error: keyHookPs.getLastError() || "The keyboard hook didn't start - check that PowerShell scripts aren't blocked (antivirus or execution policy) and try again." })
    }, 2500)
    const timer = setTimeout(() => finish(null), 8000)
  })
})

ipcMain.handle('avatarScaling:setHotkeys', (e, { keyUp, keyDown } = {}) => {
  if (unsubHotkeyHold) { unsubHotkeyHold(); unsubHotkeyHold = null }
  stopHotkeyTick()
  hotkeyHeld.up = false
  hotkeyHeld.down = false
  if (!keyUp && !keyDown) return true

  unsubHotkeyHold = keyHookPs.subscribe(evt => {
    if (evt.vk === keyUp) hotkeyHeld.up = (evt.t === 'down')
    else if (evt.vk === keyDown) hotkeyHeld.down = (evt.t === 'down')
    if (hotkeyHeld.up || hotkeyHeld.down) startHotkeyTick()
    else stopHotkeyTick()
  })
  return true
})

// Push-to-talk: the page only hears about the one key the user picked, and only its up/down.
let pttOff = null
function stopPttKey () { if (pttOff) { pttOff(); pttOff = null } }
ipcMain.handle('ptt:setKey', (e, vk) => {
  stopPttKey()
  const key = Number(vk)
  if (!Number.isInteger(key) || key < 1 || key > 254) return false
  let down = false
  pttOff = keyHookPs.subscribe(evt => {
    if (evt.vk !== key || (evt.t === 'down') === down) return
    down = evt.t === 'down'
    push('ptt:key', down)
  })
  return true
})
ipcMain.handle('avatarScaling:clearHotkeys', () => {
  if (unsubHotkeyHold) { unsubHotkeyHold(); unsubHotkeyHold = null }
  stopHotkeyTick()
  hotkeyHeld.up = false
  hotkeyHeld.down = false
  return true
})

/* ------------------------------------------------------------------ */
/* Translator (DeepL / Google / LibreTranslate + optional AI grammar   */
/* pre-pass, reusing the IntelliChat provider settings)                */
/* ------------------------------------------------------------------ */
ipcMain.handle('translate:run', async (e, opts = {}) => {
  let text = String(opts.text || '')
  if (opts.useAiGrammarFix && opts.aiSettings) {
    try {
      text = await intelliRewrite({ ...opts.aiSettings, mode: 'spellcheck', text })
    } catch (_) {
      // fall back to the original text if the grammar-fix pass fails
    }
  }
  // Failures come back as data, not a throw: Electron prints a full stack for every rejected
  // handler, and OCR / speech-to-text can ask several times a second. preload.js turns
  // `__error` back into a thrown Error, so callers' try/catch still work. One short line per
  // kind of error per minute is still logged here.
  try {
    return await translateText({ ...opts, text })
  } catch (err) {
    const msg = String(err && err.message || err)
    const kind = msg.replace(/\d+(\.\d+)*/g, '#').slice(0, 80)
    const now = Date.now()
    if (!translateWarned.has(kind) || now - translateWarned.get(kind) > 60000) { translateWarned.set(kind, now); console.warn('[translate]', msg) }
    return { __error: msg }
  }
})
const translateWarned = new Map()
ipcMain.handle('translate:providers', () => TRANSLATE_PROVIDERS)
ipcMain.handle('translate:tiers', () => TRANSLATE_TIER_LABELS)
// OCR runs here in the main process (see modules/integrations/osc/ocr/ocrEngine.js for why).
const ocrEngine = require('./modules/integrations/osc/ocr/ocrEngine')
ipcMain.handle('translateOverlay:show', async (e, payload) => { try { return await translateOverlay.show(payload) } catch (err) { return { ok: false, error: err.message } } })
ipcMain.handle('translateOverlay:hide', () => { translateOverlay.hide(); return true })
ipcMain.handle('ocr:gameRect', async (e, { frameWidth, frameHeight } = {}) => { try { return await translateOverlay.gameFrameRect(frameWidth, frameHeight) } catch (_) { return null } })
// Areas OCR must not read: KitsuNexus's own on-top windows, plus every other window lying
// on top of VRChat (real z-order) — otherwise Discord / browser / app text over the game
// was translated as if it were in VRChat.
ipcMain.handle('ocr:ownWindowRects', async (e, { frameWidth, frameHeight } = {}) => {
  const own = await translateOverlay.ownWindowFrameRects(frameWidth, frameHeight).catch(() => [])
  let above = []
  try { above = await translateOverlay.occluderFrameRects(frameWidth, frameHeight) } catch (err) { console.warn('[ocr] windows above VRChat:', err.message) }
  return [...own, ...above]
})
// VRC+ gifts read off the screen by OCR -> HUD card.
let hudGiftSeq = 0
ipcMain.handle('hud:gift', (e, g = {}) => {
  hudWindow.broadcast({ gift: { id: Date.now() * 100 + (hudGiftSeq++ % 100), at: Date.now(), name: String(g.name || '').slice(0, 160), detail: String(g.detail || '').slice(0, 200) } })
  return true
})
ipcMain.handle('ocr:recognize', async (e, { lang, image } = {}) => {
  ocrEngine.setCacheDir(app.getPath('userData'))
  try { return { ok: true, ...(await ocrEngine.recognize(lang, image)) } } catch (err) { return { ok: false, error: err.message } }
})
// OCR / speech-to-text translations shown on the desktop + VR HUD.
let hudTranslationSeq = 0
ipcMain.handle('hud:translation', (e, t = {}) => {
  const text = String(t.text || '').slice(0, 400)
  if (!text) return false
  hudWindow.broadcast({ translation: { id: Date.now() * 100 + (hudTranslationSeq++ % 100), at: Date.now(), source: String(t.source || '').slice(0, 20), from: String(t.from || '').slice(0, 10), to: String(t.to || '').slice(0, 10), original: String(t.original || '').slice(0, 400), text } })
  return true
})

/* ------------------------------------------------------------------ */
/* i18n                                                                 */
/* ------------------------------------------------------------------ */
ipcMain.handle('i18n:languages', () => i18n.listLanguages())
ipcMain.handle('i18n:strings', (e, lang) => i18n.getStrings(lang))
ipcMain.handle('i18n:phrases', (e, lang) => i18n.getPhrases(lang))

/* ------------------------------------------------------------------ */
/* Text-to-speech (SAPI / TikTok / ElevenLabs / self-hosted)           */
/* ------------------------------------------------------------------ */
ipcMain.handle('tts:speak', (e, opts) => speak(opts))
// RVC voice conversion for TTS output (rvc-python API server). See modules/ai/rvcClient.js.
let rvcClient = null
const getRvc = () => rvcClient || (rvcClient = require('./modules/ai/rvcClient').createRvcClient())
ipcMain.handle('rvc:models', async (e, endpoint) => { try { return { ok: true, models: await getRvc().listModels(endpoint) } } catch (err) { return { ok: false, error: err.message, models: [] } } })
ipcMain.handle('rvc:convert', async (e, opts = {}) => { try { return { ok: true, ...(await getRvc().convert(opts)) } } catch (err) { return { ok: false, error: err.message } } })
// Speaker names an xtts-api-server has, for the XTTS Speaker box. Only http(s) URLs.
ipcMain.handle('tts:xttsSpeakers', async (e, endpoint) => {
  try {
    const u = new URL(String(endpoint || 'http://localhost:8020'))
    if (!/^https?:$/.test(u.protocol)) throw new Error('Server URL must start with http:// or https://')
    return { ok: true, speakers: await require('./modules/ai/ttsProviders').listXttsSpeakers(u.href) }
  } catch (err) { return { ok: false, error: err.message, speakers: [] } }
})
// Edge voices an openai-edge-tts server offers, for its Voice box.
ipcMain.handle('tts:edgeVoices', async (e, { endpoint, apiKey } = {}) => {
  try {
    const u = new URL(String(endpoint || 'http://localhost:5050'))
    if (!/^https?:$/.test(u.protocol)) throw new Error('Server URL must start with http:// or https://')
    return { ok: true, voices: await require('./modules/ai/ttsProviders').listEdgeTtsVoices(u.href, apiKey) }
  } catch (err) { return { ok: false, error: err.message, voices: [] } }
})
// VoiceStudio voice profiles + installed engines, for its Voice / Engine boxes.
ipcMain.handle('tts:voiceStudioLists', async (e, { endpoint, apiKey } = {}) => {
  try {
    const u = new URL(String(endpoint || 'http://localhost:3900'))
    if (!/^https?:$/.test(u.protocol)) throw new Error('Server URL must start with http:// or https://')
    return { ok: true, ...(await require('./modules/ai/ttsProviders').listVoiceStudio(u.href, apiKey)) }
  } catch (err) { return { ok: false, error: err.message, voices: [], engines: [] } }
})
ipcMain.handle('tts:streamElementsVoices', async () => { try { return { ok: true, voices: await listStreamElementsVoices() } } catch (err) { return { ok: false, error: err.message, voices: [] } } })
ipcMain.handle('tts:providers', () => TTS_PROVIDERS)
ipcMain.handle('tts:sapiVoices', () => listSapiVoices())

/* ------------------------------------------------------------------ */
/* Speech-to-text (cloud OpenAI/Groq + local Whisper via transformers) */
/* ------------------------------------------------------------------ */
// Recorded clip (WebM/Opus) -> 16 kHz mono WAV, for speech services that can't read WebM.
function clipToWav (bytes) {
  return new Promise((resolve, reject) => {
    const child = execFile(getFfmpegBinPath(), ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-vn', '-ac', '1', '-ar', '16000', '-f', 's16le', 'pipe:1'],
      { windowsHide: true, encoding: 'buffer', maxBuffer: 64 * 1024 * 1024, timeout: 30000 }, (err, stdout, stderr) => {
        if (err) reject(new Error(`Could not convert the clip to WAV: ${String(stderr || '').trim().slice(-200) || err.message}`))
        else resolve(require('./modules/ai/ttsProviders').pcmToWav(stdout, 16000))
      })
    child.stdin.on('error', () => {}) // ffmpeg closing early is reported through the callback
    child.stdin.end(bytes)
  })
}
ipcMain.handle('stt:transcribeCloud', (e, opts) => transcribeCloud(opts, undefined, { toWav: clipToWav }))
ipcMain.handle('stt:transcribeLocal', (e, opts) => transcribeLocal({
  ...opts,
  // Functions can't cross the IPC boundary from the renderer, so the
  // progress callback is built here and forwarded as an event instead -
  // matters most for medium/large/turbo, which are 1-3GB downloads on
  // first use and would otherwise look like a silent hang.
  onProgress: data => { if (data?.status === 'progress') push('stt:downloadProgress', data) }
}))
ipcMain.handle('stt:cloudProviders', () => STT_CLOUD_PROVIDERS)
ipcMain.handle('stt:localModels', () => STT_LOCAL_MODELS)

/* ------------------------------------------------------------------ */
/* Voice assistant command interpretation (wake-word body -> action)   */
/* ------------------------------------------------------------------ */
// Jarvis AI: its own provider (or the shared IntelliChat one) plus an optional
// backup tried when the first fails (free tiers rate-limit). Read from
// settings on every call - Jarvis used to copy the AI settings once, so
// changing the provider later did nothing until a Jarvis setting was saved.
function assistantAiConfigs (opts = {}) {
  const shared = settings.get('ai', {})
  const own = settings.get('assistantAi', {})
  const toCfg = c => ({ baseUrl: c.baseUrl || '', apiKey: c.key || c.apiKey || '', model: c.model || '' })
  const list = []
  if (own.mode === 'own' && own.primary && own.primary.baseUrl) list.push(toCfg(own.primary))
  else if (shared.baseUrl) list.push(toCfg(shared))
  else if (opts.aiBaseUrl || opts.baseUrl) list.push({ baseUrl: opts.aiBaseUrl || opts.baseUrl, apiKey: opts.aiApiKey || opts.apiKey || '', model: opts.aiModel || opts.model || '' })
  if (own.backup && own.backup.enabled && own.backup.baseUrl) list.push(toCfg(own.backup))
  // Nothing configured at all: free no-key providers, tried in order.
  if (!list.length) {
    for (const k of ['pollinations', 'ovh']) {
      const p = aiProviders.AI_PROVIDERS[k]
      if (p) list.push({ baseUrl: p.baseUrl, apiKey: '', model: p.model })
    }
  }
  return list
}
ipcMain.handle('assistant:interpret', (e, opts = {}) => interpretCommand({ text: opts.text, configs: assistantAiConfigs(opts) }))
ipcMain.handle('assistant:summarizeSearch', (e, opts = {}) => summarizeSearchResults({ ...opts, configs: assistantAiConfigs(opts) }))
ipcMain.handle('ai:listModels', (e, cfg = {}) => aiProviders.listModels({ baseUrl: cfg.baseUrl, apiKey: cfg.key || cfg.apiKey }))
ipcMain.handle('ai:test', (e, cfg = {}) => aiProviders.testConnection({ baseUrl: cfg.baseUrl, apiKey: cfg.key || cfg.apiKey, model: cfg.model }))
ipcMain.handle('ai:tiers', () => aiProviders.TIER_LABELS)
ipcMain.handle('assistant:searchWeb', (e, { query, provider, endpoint } = {}) => searchWeb(query, { provider, endpoint }))

function runFfmpeg (args) {
  return new Promise((resolve, reject) => {
    execFile(getFfmpegBinPath(), args, { windowsHide: true }, (err, stdout, stderr) => {
      if (err) reject(new Error(String(stderr || '').trim().slice(-400) || err.message))
      else resolve()
    })
  })
}

// GPU encoders this ffmpeg build might support, checked in order (Nvidia,
// then Intel Quick Sync, then AMD) - having the encoder compiled in doesn't
// guarantee matching hardware/drivers actually exist on this machine, so
// each candidate is confirmed with a throwaway 1-frame encode, not just a
// name match against `ffmpeg -encoders`. Result is cached for the process
// lifetime so this probe only ever runs once.
const GPU_ENCODERS = [
  { codec: 'h264_nvenc', args: ['-preset', 'p4', '-cq', '23'] },
  { codec: 'h264_qsv', args: ['-global_quality', '23'] },
  { codec: 'h264_amf', args: ['-quality', 'speed'] }
]
let detectedEncoderPromise = null

function encodeArgsFor (encoder, outFile) {
  if (!encoder) return ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-c:a', 'aac', '-movflags', '+faststart', outFile]
  return ['-c:v', encoder.codec, ...encoder.args, '-c:a', 'aac', '-movflags', '+faststart', outFile]
}

async function detectGpuEncoder () {
  if (!detectedEncoderPromise) {
    detectedEncoderPromise = (async () => {
      for (const encoder of GPU_ENCODERS) {
        try {
          await runFfmpeg(['-y', '-f', 'lavfi', '-i', 'color=black:size=64x64:duration=0.1', '-c:v', encoder.codec, ...encoder.args, '-f', 'null', '-'])
          return encoder
        } catch (_) { /* not available on this machine, try the next */ }
      }
      return null
    })()
  }
  return detectedEncoderPromise
}

// Saves an SOS instant-replay clip to ~/Videos/KitsuNexus (created if
// missing), alongside any Discord-webhook upload the assistant also does.
// The renderer records segments as mp4/h264+aac when the system's Chromium
// build exposes a hardware encoder for it (the normal case on Windows), only
// falling back to webm/vp8 on older systems without one. Segments still need
// stitching into one file (see jarvisAssistant.js's segment-rotation replay
// buffer for why), but when they're already mp4 that's a plain stream-copy
// remux - no re-encoding, negligible CPU/GPU - not a full transcode.
// Any real transcode that IS needed (webm source, or a stream-copy that
// failed) prefers a detected GPU encoder before falling back to CPU libx264.
const savedClips = new Set() // only clips saved this session can be uploaded
ipcMain.handle('assistant:uploadClip', async (e, { file, webhook, minutes } = {}) => {
  if (!savedClips.has(file)) throw new Error('Unknown clip')
  return require('./modules/vrchat/assistant/clipUpload').uploadClip({ file, webhook, minutes, ffmpegPath: getFfmpegBinPath() })
})
ipcMain.handle('assistant:saveClip', async (e, { segments } = {}) => {
  if (!Array.isArray(segments) || !segments.length) throw new Error('No clip data was captured')

  const dir = path.join(app.getPath('videos'), 'KitsuNexus')
  fs.mkdirSync(dir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const tmpDir = path.join(app.getPath('temp'), `nekosune-clip-${stamp}`)
  fs.mkdirSync(tmpDir, { recursive: true })

  try {
    const isMp4 = segments.every(seg => /mp4/i.test(seg.mime || ''))
    const partExt = isMp4 ? 'mp4' : 'webm'
    const partFiles = segments.map((seg, i) => {
      const p = path.join(tmpDir, `part${i}.${partExt}`)
      fs.writeFileSync(p, Buffer.from(seg.base64 || seg, 'base64'))
      return p
    })

    const outFile = path.join(dir, `sos-clip-${stamp}.mp4`)
    const copyArgs = ['-c', 'copy', '-movflags', '+faststart', outFile]

    const inputArgs = partFiles.length === 1
      ? ['-i', partFiles[0]]
      : (() => {
          const listFile = path.join(tmpDir, 'concat.txt')
          fs.writeFileSync(listFile, partFiles.map(p => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'))
          return ['-f', 'concat', '-safe', '0', '-i', listFile]
        })()

    const transcode = async () => {
      const gpu = await detectGpuEncoder()
      try {
        await runFfmpeg(['-y', ...inputArgs, ...encodeArgsFor(gpu, outFile)])
      } catch (gpuErr) {
        if (!gpu) throw gpuErr
        await runFfmpeg(['-y', ...inputArgs, ...encodeArgsFor(null, outFile)])
      }
    }

    if (isMp4) {
      try {
        // Segments from one continuous capture stream share codec/
        // resolution, so stream-copy normally just works - transcode is
        // only a fallback for the rare case something about them didn't
        // line up.
        await runFfmpeg(['-y', ...inputArgs, ...copyArgs])
      } catch (_) {
        await transcode()
      }
    } else {
      await transcode()
    }

    savedClips.add(outFile)
    return outFile
  } catch (err) {
    throw new Error(`Could not save clip: ${err.message}`)
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch (_) {}
  }
})

/* ------------------------------------------------------------------ */
/* Shared OAuth providers                                              */
/* ------------------------------------------------------------------ */
ipcMain.handle('oauth:twitchRedirect', () => TWITCH_REDIRECT)
ipcMain.handle('oauth:twitchLogin', async (e, { clientId, clientSecret, scopes }) => {
  if (cloudSync.isPaired()) return { ok: false, error: 'Twitch is managed by your paired KitsuNexus server. Link it on the dashboard.' }
  try {
    const tokens = await loginTwitch(clientId, clientSecret, scopes)
    settings.set('oauth.twitch', { ...settings.get('oauth.twitch', {}), token: tokens.accessToken, refreshToken: tokens.refreshToken || '' })
    return { ok: true, accessToken: secretSettings.standIn('oauth.twitch.token'), refreshToken: tokens.refreshToken ? secretSettings.standIn('oauth.twitch.refreshToken') : '' }
  } catch (err) { return { ok: false, error: err.message } }
})

/* ------------------------------------------------------------------ */
/* Discord RPC                                                         */
/* ------------------------------------------------------------------ */
ipcMain.handle('discord:appId', () => getDiscordAppId(getNekosuneBackendUrl()))
ipcMain.handle('discord:start', async (e, cfg) => {
  const oscPort = settings.get('oscPort', 9000)
  // Always use the server's public default with an offline fallback; never
  // accept an arbitrary renderer-supplied Application ID.
  const discordAppId = await getDiscordAppId(getNekosuneBackendUrl())
  const r = await startDiscord({ ...(cfg || {}), clientId: discordAppId, oscPort, extraOscTargets: settings.get('extraOscTargets', []) }, ({ accessToken, ...state }) => {
    // Kept so the next launch doesn't ask Discord again.
    if (accessToken && accessToken !== settings.get('discord.accessToken')) settings.set('discord.accessToken', accessToken)
    push('discord:update', { ...state, ...(accessToken ? { accessToken: secretSettings.standIn('discord.accessToken') } : {}) })
  })
  // Seed the presence with the world we've already detected.
  const w = getVrcWorld()
  setVrcContext(worldPresenceContext(w))
  return r
})
ipcMain.handle('discord:stop', async () => { await stopDiscord(); return true })
ipcMain.handle('discord:activity', (e, activity) => { updateActivity(activity); return true })
// Live VRChat status / world-visibility changes from the Discord card.
ipcMain.handle('discord:vrc', (e, ctx) => { setVrcContext(ctx || {}); return true })
ipcMain.handle('discord:live', (e, ctx) => { setVrcContext(ctx || {}); return true }) // { nowPlaying, hrBpm }
ipcMain.handle('vrc:get', () => worldForWindows(getVrcWorld()))

/* ------------------------------------------------------------------ */
/* Discord identity login (official bot + Activity status push)        */
/* ------------------------------------------------------------------ */
// Called when statusPush gets a 401 back - the session token is dead and will never start
// working again on its own, so clear it and tell the renderer instead of leaving the app
// silently retrying (and logging "rejected: 401") every 20s until someone notices.
function handleStatusPushUnauthorized () {
  settings.set('discordSessionToken', '')
  push('discord:sessionExpired')
}

ipcMain.handle('oauth:discordLogin', async () => {
  try {
    const backendUrl = getNekosuneBackendUrl()
    const { sessionToken } = await loginDiscordIdentity(backendUrl)
    settings.set('discordSessionToken', sessionToken)
    startStatusPush(backendUrl, sessionToken, getVrcContextSnapshot, handleStatusPushUnauthorized)
    return { ok: true }
  } catch (err) { return { ok: false, error: err.message } }
})
ipcMain.handle('oauth:discordLogout', async () => {
  settings.set('discordSessionToken', '')
  stopStatusPush()
  await stopOfficialBot()
  return true
})
// UI-only status check - never sends the session token itself to the renderer.
ipcMain.handle('oauth:discordLoginStatus', () => !!settings.get('discordSessionToken', ''))

/* ------------------------------------------------------------------ */
/* VRChat account - auto status detection                              */
/* ------------------------------------------------------------------ */
let vrcStatusTimer = null
async function applyVrcStatus () {
  if (vrchatApi.isRateLimited()) return
  const r = await vrchatApi.fetchUser()
  if (r.ok && r.user) {
    push('vrchat:account', { ok: true, displayName: r.user.displayName, status: r.user.status, statusDescription: r.user.statusDescription })
    setVrcContext({ vrcStatus: vrchatApi.mapStatus(r.user.status) })
  } else {
    push('vrchat:account', { ok: false, needs2fa: r.needs2fa, error: r.error })
  }
}
function startVrcStatusPoll () { stopVrcStatusPoll(); applyVrcStatus(); vrcStatusTimer = setInterval(applyVrcStatus, 60000) }
function stopVrcStatusPoll () { if (vrcStatusTimer) { clearInterval(vrcStatusTimer); vrcStatusTimer = null } }

// Friend changes are found by comparing with a saved list, which belongs to one account.
function claimFriendSnapshot (userId) {
  if (!userId) return
  const owner = settings.get('friendSnapshotOwner', '')
  if (owner && owner !== userId) { friendFeed.reset(); lastFriendDiff = 0 }
  if (owner !== userId) settings.set('friendSnapshotOwner', userId)
}
function onVrchatLogin (r) {
  if (!r || !r.ok || r.needs2fa || !r.user) return r
  claimFriendSnapshot(r.user.id)
  useAccountSettings(settings, r.user.id)
  vrchatAccounts.refreshSaved()
  pipeline.start()
  if (notifTimer) startNotifPoll() // this account's notifications now, not in a minute
  return r
}
function beforeVrchatAccountChange () {
  if (mainWindow && !mainWindow.isDestroyed()) imageUploads.discard(mainWindow.webContents.id)
  groupModeration.stop()
  pipeline.stop()
  vrchatApi.clearAccountData()
  if (gamelog.isReady()) { gamelog.reconcileNotifs([]); push('notif:update') }
}
const vrchatAccounts = createAccounts({
  settings,
  core: vrchatClient,
  api: vrchatApi,
  encryptionAvailable: () => { try { return safeStorage.isEncryptionAvailable() } catch (_) { return false } },
  protect: protectSecret,
  unprotect: unprotectSecret
})
const groupModeration = createGroupModeration({ core: vrchatClient, onProgress: p => push('vrchat:groupModProgress', p) })
ipcMain.handle('vrchat:login', async (e, { username, password }) => onVrchatLogin(await vrchatApi.login(username, password)))
ipcMain.handle('vrchat:verify2fa', async (e, { code, method }) => onVrchatLogin(await vrchatApi.verify2fa(code, method)))
ipcMain.handle('vrchat:accounts', () => vrchatAccounts.list())
ipcMain.handle('vrchat:accountSave', () => vrchatAccounts.saveCurrent())
ipcMain.handle('vrchat:accountForget', (e, id) => vrchatAccounts.forget(String(id || '')))
ipcMain.handle('vrchat:accountSwitch', async (e, id) => {
  const r = await vrchatAccounts.switchTo(String(id || ''), beforeVrchatAccountChange)
  if (r.ok) return onVrchatLogin(r)
  if (r.restored) pipeline.start()
  return r
})
// Keep this login saved and go back to the login form for another account.
ipcMain.handle('vrchat:accountAdd', async () => {
  const r = await vrchatAccounts.saveCurrent()
  if (!r.ok) return r
  beforeVrchatAccountChange(); stopVrcStatusPoll(); vrchatApi.logout()
  return vrchatAccounts.list()
})
ipcMain.handle('vrchat:groupAccess', (e, groupId) => groupModeration.access(groupId))
ipcMain.handle('vrchat:groupModList', (e, { groupId, what, offset } = {}) => groupModeration.list(groupId, what, offset))
ipcMain.handle('vrchat:groupModAct', (e, request) => groupModeration.act(request))
ipcMain.handle('vrchat:groupModStop', () => groupModeration.stop())
ipcMain.handle('vrchat:status', () => vrchatApi.fetchUser())
ipcMain.handle('vrchat:isLoggedIn', () => vrchatApi.isLoggedIn())
// Logging out also removes this account from the saved ones: no login is left behind.
ipcMain.handle('vrchat:logout', () => { const id = vrchatClient.getCurrentUserId(); beforeVrchatAccountChange(); vrchatApi.logout(); if (id) vrchatAccounts.forget(id); stopVrcStatusPoll(); return true })
historyHandle('feed:list', (e, opts) => gamelog.listFeed(opts || {}), true)

/* VRChat server status (status.vrchat.com): banner on Home + an alert when it
   degrades / recovers (not on the first check, unless it's already degraded). */
const vrcServerStatus = createServerStatus({
  onChange: (cur, prev) => {
    push('vrcServerStatus', cur)
    if (!settings.get('vrcServerStatusAlerts', true)) return
    const mode = settings.get('tonNotifyMode', 'auto')
    const what = [...cur.components, ...cur.incidents].slice(0, 4).join(', ')
    if (!cur.ok && (!prev || prev.ok || prev.indicator !== cur.indicator)) vrNotify.notify('⚠️ VRChat service issue', `${cur.description}${what ? ' - ' + what : ''}`, mode).catch(() => {})
    else if (cur.ok && prev && !prev.ok) vrNotify.notify('✅ VRChat is back to normal', 'All Systems Operational', mode).catch(() => {})
  }
})
ipcMain.handle('vrcServerStatus:get', () => vrcServerStatus.current())

/* ------------------------------------------------------------------ */
/* Face & hand tracking over OSC (built-in VRCFaceTracking-style)      */
/* One webcam stream feeds both the face and the hand model in a       */
/* hidden, network-blocked window; results become VRCFT v2 + HT/       */
/* avatar parameters and native VRChat eye tracking.                    */
/* ------------------------------------------------------------------ */
// width/height/fps 0 = Auto (720p @ 30, or the closest mode the camera has)
const CAMERA_DEFAULTS = { deviceId: '', width: 0, height: 0, fps: 0, gpu: true, handsEveryN: 1, poseEveryN: 1, autoStart: false }
const trackingEngine = createTrackingEngine({
  send: msgs => osc.sendMessages(msgs),
  loadSettings: k => settings.get(`faceTracking.${k}`),
  saveSettings: (k, v) => settings.set(`faceTracking.${k}`, v)
})
let trackingModels = null
const getTrackingModels = () => trackingModels || (trackingModels = createModelStore(path.join(app.getPath('userData'), 'tracking-models')))
let trackerState = { state: 'stopped' }
let trackingRunning = false
let trackingPreview = false
let trackingOscUnsub = null
let trackingStatusTimer = null
const trackerWin = createTrackerWindow({
  onFrame: f => { if (trackingRunning) trackingEngine.onFrame(f) },
  onStatus: s => {
    if (trackerState.state === 'error' && s.state === 'stopped') return // keep the error visible after the auto-stop
    trackerState = s.state === 'starting' ? { ...s } : { ...trackerState, ...s }
    if (s.state === 'error') stopTracking({ keepError: true })
    pushTrackingStatus()
  },
  onPreview: img => { if (trackingPreview) push('tracking:preview', img) }
})
const getCameraSettings = () => ({ ...CAMERA_DEFAULTS, ...(settings.get('faceTracking.camera', {}) || {}) })
// Kinect v1 body source (created on first use: it compiles a small bridge on this PC).
let kinect = null
function getKinect () {
  if (!kinect) kinect = createKinect({ dataDir: app.getPath('userData'), onFrame: f => { if (trackingRunning) trackingEngine.onKinectFrame(f) }, onStatus: () => pushTrackingStatus(), log: (...a) => console.log(...a) })
  return kinect
}
function trackingStatus () {
  return { ...trackingEngine.status(), running: trackingRunning, tracker: trackerState, kinect: kinect ? kinect.status() : null, models: getTrackingModels().status(), camera: getCameraSettings(), hwAccel: HW_ACCEL, gpuSetting: settings.get('gpuAcceleration', HW_ACCEL_DEFAULT) === true }
}
function pushTrackingStatus () { push('tracking:status', trackingStatus()) }

async function startTracking () {
  const cfg = trackingEngine.getConfig()
  const cam = getCameraSettings()
  const wantFace = cfg.face || cfg.eyes || cfg.head
  const models = {}
  const store = getTrackingModels()
  try {
    if (wantFace) models.face = store.load('face')
    if (cfg.hands) models.hand = store.load('hand')
    // Kinect as the body source: no webcam pose model needed
    if (cfg.body && cfg.bodySource !== 'kinect') models.pose = store.load('pose')
  } catch (err) { return { ok: false, error: err.code === 'ENOENT' ? 'Download the tracking models first' : err.message, needModels: true } }
  // The tongue model is an extra: without it, or if it can't be read, the rest still runs.
  if (cfg.face && cfg.tongue && store.status().tongue.ready) {
    try {
      models.tongue = store.load('tongue')
      models.ortWasm = await fs.promises.readFile(path.join(__dirname, 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm'))
    } catch (err) { delete models.tongue; console.warn('tongue tracking:', err.message) }
  }
  const kinectBody = !!(cfg.body && cfg.bodySource === 'kinect')
  if (!models.face && !models.hand && !models.pose && !kinectBody) return { ok: false, error: 'Turn on face, hand or body tracking first' }
  osc.setOscPort(settings.get('oscPort', 9000))
  if (!trackingOscUnsub) trackingOscUnsub = osc.addOscListener((address, args) => trackingEngine.onOsc(address, args))
  if (!trackingEngine.status().avatar) trackingEngine.loadNewestAvatar()
  trackingRunning = true
  trackerState = { state: 'starting' }
  // GPU mode only with real hardware acceleration; otherwise MediaPipe's CPU (WASM/XNNPACK)
  // path, which is far faster than the software-emulated GPU.
  if (models.face || models.hand || models.pose) await trackerWin.start({ ...cam, gpu: !!cam.gpu && HW_ACCEL, models, face: !!models.face, hands: !!models.hand, pose: !!models.pose, mirror: cfg.mirror, preview: trackingPreview })
  else { trackerWin.stop(); trackerState = { state: 'running', note: 'Webcam off - Kinect body only' } }
  if (kinectBody) getKinect().start({ seated: !!cfg.kinectSeated }).catch(e => console.warn('kinect:', e.message))
  else if (kinect) kinect.stop()
  clearInterval(trackingStatusTimer); trackingStatusTimer = setInterval(pushTrackingStatus, 500)
  pushTrackingStatus()
  return { ok: true }
}
function stopTracking (opts = {}) {
  const was = trackingRunning
  trackingRunning = false
  clearInterval(trackingStatusTimer); trackingStatusTimer = null
  trackerWin.stop()
  if (kinect) kinect.stop()
  if (was) trackingEngine.stop()
  if (trackingOscUnsub) { trackingOscUnsub(); trackingOscUnsub = null }
  if (!opts.keepError) trackerState = { state: 'stopped' }
  pushTrackingStatus()
  return true
}
ipcMain.handle('tracking:status', () => trackingStatus())
ipcMain.handle('tracking:start', () => startTracking())
ipcMain.handle('tracking:stop', () => stopTracking())
const neededModels = c => [(c.face || c.eyes || c.head) && 'face', c.face && c.tongue && 'tongue', c.hands && 'hand', c.body && (c.bodySource === 'kinect' ? (c.kinectSeated ? 'kinect-seated' : 'kinect') : 'pose')].filter(Boolean).join(',')
ipcMain.handle('tracking:config', async (e, patch = {}) => {
  const before = neededModels(trackingEngine.getConfig())
  const cfg = trackingEngine.setConfig(patch || {})
  // A model was switched on/off while running: restart so it's (un)loaded.
  if (trackingRunning && neededModels(cfg) !== before) {
    const r = await startTracking()
    if (!r.ok) { stopTracking(); trackerState = { state: 'error', error: r.error } }
    return trackingStatus()
  }
  trackerWin.update({ face: cfg.face || cfg.eyes || cfg.head, hands: cfg.hands, pose: cfg.body && cfg.bodySource !== 'kinect', mirror: cfg.mirror })
  return trackingStatus()
})
// Camera settings (device, resolution, fps, GPU, hands every N frames, auto-start).
ipcMain.handle('tracking:camera', async (e, patch = {}) => {
  const cur = getCameraSettings(); const n = { ...cur }
  if (typeof patch.deviceId === 'string') n.deviceId = patch.deviceId.slice(0, 200)
  // 0 = Auto; otherwise up to 4K / 120 fps (whatever the camera reports)
  for (const [k, lo, hi] of [['width', 160, 7680], ['height', 120, 4320], ['fps', 1, 240]]) if (Number.isFinite(patch[k])) n[k] = patch[k] === 0 ? 0 : Math.round(Math.min(hi, Math.max(lo, patch[k])))
  for (const [k, lo, hi] of [['handsEveryN', 1, 4], ['poseEveryN', 1, 4]]) if (Number.isFinite(patch[k])) n[k] = Math.round(Math.min(hi, Math.max(lo, patch[k])))
  if ((n.width === 0) !== (n.height === 0)) { n.width = 0; n.height = 0 } // resolution is Auto as a pair
  for (const k of ['gpu', 'autoStart']) if (typeof patch[k] === 'boolean') n[k] = patch[k]
  // the GPU checkbox also decides hardware acceleration at the next start
  if (typeof patch.gpu === 'boolean') settings.set('gpuAcceleration', patch.gpu)
  settings.set('faceTracking.camera', n)
  // new camera / resolution / fps while running: reopen the camera with it
  if (trackingRunning && ['deviceId', 'width', 'height', 'fps'].some(k => n[k] !== cur[k])) startTracking().catch(() => {})
  return trackingStatus()
})
ipcMain.handle('tracking:preview', (e, on) => { trackingPreview = !!on; trackerWin.update({ preview: trackingPreview }); return true })
ipcMain.handle('tracking:calibrate', (e, seconds) => { trackingEngine.startCalibration(Math.min(10, Math.max(1, Number(seconds) || 2))); return true })
// Avatar parameter viewer: listens only while it is switched on.
let paramMonitor = null; let paramMonitorOff = null
ipcMain.handle('oscParams:watch', (e, on) => {
  if (!on) { if (paramMonitorOff) paramMonitorOff(); paramMonitorOff = null; return false }
  const { findAvatarConfig, findNewestAvatarConfig } = require('./modules/vrchat/tracking/avatarConfig')
  if (!paramMonitor) paramMonitor = require('./modules/vrchat/osc/oscParamMonitor').createOscParamMonitor({ findAvatarConfig, sendParam: osc.sendParam })
  if (!paramMonitorOff) {
    paramMonitorOff = osc.addOscListener((address, args) => paramMonitor.onOsc(address, args))
    paramMonitor.use(findNewestAvatarConfig())
  }
  return true
})
ipcMain.handle('oscParams:list', () => paramMonitor ? paramMonitor.list() : { avatar: null, rows: [] })
ipcMain.handle('oscParams:set', (e, address, value) => {
  if (!paramMonitor || !paramMonitorOff) return { ok: false, error: 'Start watching first.' }
  osc.setOscPort(settings.get('oscPort', 9000))
  return paramMonitor.write(String(address), value)
})
ipcMain.handle('tracking:shapes', () => trackingEngine.shapes())
ipcMain.handle('tracking:calibrateShape', (e, name, what) => trackingEngine.calibrateShape(String(name), String(what)))
ipcMain.handle('tracking:resetCalibration', () => { trackingEngine.resetCalibration(); return trackingStatus() })
ipcMain.handle('tracking:reloadAvatar', () => { trackingEngine.loadNewestAvatar(); return trackingStatus() })
// Unity avatar setup tool (unity/KitsuNexusTracking) - shipped as an extra resource in builds.
ipcMain.handle('tracking:openUnityTool', async () => {
  const dir = app.isPackaged
    ? path.join(process.resourcesPath, 'unity', 'KitsuNexusTracking')
    : path.join(__dirname, 'unity', 'KitsuNexusTracking')
  if (!fs.existsSync(dir)) return { ok: false, error: 'Unity tool folder not found: ' + dir }
  const err = await shell.openPath(dir)
  return err ? { ok: false, error: err } : { ok: true, path: dir }
})
ipcMain.handle('tracking:downloadModel', async (e, kind) => {
  if (!Object.hasOwn(TRACKING_MODELS, kind)) return { ok: false, error: 'Unknown model' }
  const r = await getTrackingModels().download(kind, p => push('tracking:modelProgress', { kind, progress: p }))
  if (r.ok && kind === 'tongue' && trackingRunning) await startTracking() // pick it up right away
  pushTrackingStatus()
  return r
})
ipcMain.handle('tracking:importModel', async (e, kind) => {
  if (!Object.hasOwn(TRACKING_MODELS, kind)) return { ok: false, error: 'Unknown model' }
  const r = await dialog.showOpenDialog(mainWindow, { title: `Choose ${{ face: 'face_landmarker.task', hand: 'hand_landmarker.task', pose: 'pose_landmarker_full.task', tongue: 'tongue_detector.onnx' }[kind]}`, properties: ['openFile'], filters: [{ name: 'Tracking model', extensions: [kind === 'tongue' ? 'onnx' : 'task'] }] })
  if (r.canceled || !r.filePaths[0]) return { ok: false, error: 'cancelled' }
  const res = getTrackingModels().importFile(kind, r.filePaths[0])
  pushTrackingStatus()
  return res
})
ipcMain.handle('vrcServerStatus:refresh', () => vrcServerStatus.poll())

/* Auto-launch apps with VRChat. Paths are only added via this file picker, so
   the renderer can't make the app spawn an arbitrary path. */
const AUTO_LAUNCH_MODES = new Set(['always', 'vr', 'desktop'])
const getAutoLaunchApps = () => { const a = settings.get('autoLaunchApps', []); return Array.isArray(a) ? a : [] }
const autoLauncher = createAutoLauncher({ getApps: getAutoLaunchApps, detectMode: detectVrMode, onLog: m => push('autolaunch:log', m) })
ipcMain.handle('autolaunch:list', () => getAutoLaunchApps())
ipcMain.handle('autolaunch:add', async () => {
  const r = await dialog.showOpenDialog(mainWindow, { title: 'Choose a program to start with VRChat', properties: ['openFile'], filters: [{ name: 'Programs & shortcuts', extensions: ['exe', 'lnk', 'url', 'bat', 'cmd'] }, { name: 'All files', extensions: ['*'] }] })
  if (r.canceled || !r.filePaths || !r.filePaths[0]) return getAutoLaunchApps()
  const apps = getAutoLaunchApps()
  apps.push({ id: crypto.randomUUID(), path: r.filePaths[0], args: [], mode: 'always', closeWithVRChat: true, enabled: true })
  settings.set('autoLaunchApps', apps)
  return apps
})
// Only toggles/options can change here - never the path.
ipcMain.handle('autolaunch:update', (e, id, patch = {}) => {
  const apps = getAutoLaunchApps().map(a => {
    if (a.id !== id) return a
    const n = { ...a }
    if (typeof patch.enabled === 'boolean') n.enabled = patch.enabled
    if (typeof patch.closeWithVRChat === 'boolean') n.closeWithVRChat = patch.closeWithVRChat
    if (AUTO_LAUNCH_MODES.has(patch.mode)) n.mode = patch.mode
    if (typeof patch.args === 'string') n.args = (patch.args.match(/"[^"]*"|\S+/g) || []).map(x => x.replace(/^"|"$/g, '')).slice(0, 32)
    return n
  })
  settings.set('autoLaunchApps', apps)
  return apps
})
ipcMain.handle('autolaunch:remove', (e, id) => { const apps = getAutoLaunchApps().filter(a => a.id !== id); settings.set('autoLaunchApps', apps); return apps })
ipcMain.handle('autolaunch:test', (e, id) => { const a = getAutoLaunchApps().find(x => x.id === id); if (a) autoLauncher.launchNow(a.mode === 'always' ? '' : a.mode); return !!a })
historyHandle('instances:list', (e, opts) => gamelog.listInstances(opts || {}), true)
historyHandle('instances:timeline', (e, id) => gamelog.instanceTimeline(id), true)
// Players you've shared instances with (yourself excluded).
historyHandle('history:userIdForName', (e, name, at) => gamelog.userIdForName(name, at), true)
historyHandle('instances:playersMet', (e, opts) => gamelog.playersMet({ ...(opts || {}), excludeName: getVrcWorld().userDisplayName || undefined }), true)
historyHandle('feed:clear', () => { gamelog.clearFeed(); return true })
ipcMain.handle('feed:pipelineStatus', () => pipeline.status())
ipcMain.handle('vrchat:autostatus', (e, on) => { if (on) startVrcStatusPoll(); else stopVrcStatusPoll(); return true })

/* Friend Den / Event Scout / Pawprints / Auto-Greeter (VRChat API) */
ipcMain.handle('vrchat:friends', () => vrchatApi.getFriends())
// Complete friend list (online + offline + reconciled stragglers) - see getAllFriends.
ipcMain.handle('vrchat:allFriends', () => vrchatApi.getAllFriends())
ipcMain.handle('vrchat:groups', () => vrchatApi.getMyGroups())
ipcMain.handle('vrchat:groupEvents', (e, groupId) => vrchatApi.getGroupEvents(groupId))
ipcMain.handle('vrchat:notifications', () => vrchatApi.getNotifications())
ipcMain.handle('vrchat:acceptFriend', (e, id) => vrchatApi.acceptFriendRequest(id))
ipcMain.handle('vrchat:user', (e, id) => vrchatApi.getUser(id))
ipcMain.handle('vrchat:usersBasic', (e, ids) => vrchatApi.getUsersBasic(ids))
ipcMain.handle('vrchat:friendRequest', (e, id) => vrchatApi.sendFriendRequest(id))
ipcMain.handle('vrchat:requestInvite', (e, { id, slot } = {}) => vrchatApi.requestInvite(id, slot))
ipcMain.handle('vrchat:unfriend', (e, id) => vrchatApi.unfriend(id))
ipcMain.handle('vrchat:invite', (e, { id, instanceId, slot } = {}) => vrchatApi.inviteUser(id, instanceId, slot))
ipcMain.handle('vrchat:userGroups', (e, id) => vrchatApi.getUserGroups(id))
ipcMain.handle('vrchat:userWorlds', (e, id) => vrchatApi.getUserWorlds(id))
ipcMain.handle('vrchat:mutuals', (e, id) => vrchatApi.getMutualFriends(id))
ipcMain.handle('vrchat:favWorlds', () => vrchatApi.getFavoriteWorlds())
ipcMain.handle('vrchat:favGroups', (e, type) => vrchatApi.getFavoriteGroups(type))
ipcMain.handle('vrchat:boop', (e, { id, emojiId } = {}) => vrchatApi.sendBoop(id, emojiId))
ipcMain.handle('vrchat:myAvatars', () => vrchatApi.getMyAvatars())
ipcMain.handle('vrchat:myWorlds', () => vrchatApi.getMyWorlds())
ipcMain.handle('vrchat:addFav', (e, { type, id } = {}) => vrchatApi.addFavorite(type, id))
ipcMain.handle('vrchat:removeFav', (e, id) => vrchatApi.removeFavorite(id))
ipcMain.handle('vrchat:searchUsers', (e, q) => vrchatApi.searchUsers(q))
ipcMain.handle('vrchat:searchWorlds', (e, q) => vrchatApi.searchWorlds(q))
ipcMain.handle('vrchat:searchGroups', (e, q) => vrchatApi.searchGroups(q))
ipcMain.handle('vrchat:world', (e, id) => vrchatApi.getWorld(id))
ipcMain.handle('vrchat:worldName', (e, id) => vrchatApi.getWorldName(id))
ipcMain.handle('vrchat:group', (e, id) => vrchatApi.getGroup(id))
ipcMain.handle('vrchat:updateProfile', async (e, fields) => {
  const r = await vrchatApi.updateProfile(fields || {})
  // Immediately sync Discord RPC when status changes - don't wait for the 60s poll.
  if (r.ok && fields && fields.status) setVrcContext({ vrcStatus: vrchatApi.mapStatus(fields.status) })
  return r
})
ipcMain.handle('vrchat:selectAvatar', (e, id) => vrchatApi.selectAvatar(id))
ipcMain.handle('vrchat:deleteAvatar', (e, id) => vrchatApi.deleteAvatar(id))
ipcMain.handle('vrchat:createInstance', (e, { worldId, access, region } = {}) => vrchatApi.createInstance(worldId, access, region))
ipcMain.handle('vrchat:inviteSelf', (e, location) => vrchatApi.inviteSelf(location))
ipcMain.handle('vrchat:createGroupInstance', (e, { worldId, groupId, access, region } = {}) => vrchatApi.createGroupInstance(worldId, groupId, access, region))
ipcMain.handle('vrchat:groupInvite', (e, { groupId, userId } = {}) => vrchatApi.groupInvite(groupId, userId))
ipcMain.handle('vrchat:setNote', (e, { userId, note } = {}) => vrchatApi.setNote(userId, note))
ipcMain.handle('vrchat:moderate', (e, { userId, type } = {}) => vrchatApi.moderate(userId, type))
ipcMain.handle('vrchat:unmoderate', (e, { userId, type } = {}) => vrchatApi.unmoderate(userId, type))
ipcMain.handle('vrchat:favFriendIds', () => vrchatApi.getFavoriteFriendIds())
ipcMain.handle('vrchat:favAvatars', () => vrchatApi.getFavoriteAvatars())

// Local Favorites - app-local, independent of VRChat's own favorites API. Can hold
// non-friends and arbitrary notes; see modules/favorites/localFavoritesDb.js.
favoritesHandle('localfav:list', (e, opts) => localFavoritesDb.list(opts || {}), true)
favoritesHandle('localfav:add', (e, entry) => localFavoritesDb.add(entry || {}))
favoritesHandle('localfav:update', (e, { id, ...fields } = {}) => localFavoritesDb.update(id, fields))
favoritesHandle('localfav:remove', (e, id) => localFavoritesDb.remove(id))
favoritesHandle('localfav:isFavorited', (e, { type, vrchatId } = {}) => localFavoritesDb.isFavorited(type, vrchatId), true)
ipcMain.handle('localfav:getPath', () => localFavoritesDb.getPath() || settings.get('favorites.dbPath') || localFavoritesDb.defaultPath(app.getPath('userData')))
const favoritesFile = () => require('./modules/favorites/favoritesFile')
// Pasted ids, links or CSV text: adds what isn't there yet, changes nothing that is.
favoritesHandle('localfav:importIds', (e, { text, collection, avatars } = {}) => {
  const ids = favoritesFile().parseIds(String(text || '').slice(0, 5e6))
  const counts = { avatar: 0, world: 0, friend: 0, skipped: 0, needPlus: 0 }
  for (const { type, vrchatId } of ids) {
    if (type === 'avatar' && avatars !== true) { counts.needPlus++; continue }
    if (localFavoritesDb.isFavorited(type, vrchatId)) { counts.skipped++; continue }
    const r = localFavoritesDb.add({ type, vrchatId, collection: String(collection || '').trim().slice(0, 80) || 'default' })
    if (r.ok) counts[type]++
  }
  return { ok: true, found: ids.length, ...counts }
})
favoritesHandle('localfav:check', (e, remove) => {
  const { bad, duplicates, total } = favoritesFile().check(localFavoritesDb.list())
  if (remove === true) for (const r of [...bad, ...duplicates]) localFavoritesDb.remove(r.id)
  return { ok: true, total, removed: remove === true, bad: bad.map(r => ({ type: r.type, id: r.vrchat_id, name: r.display_name })), duplicates: duplicates.map(r => ({ type: r.type, id: r.vrchat_id, name: r.display_name })) }
})
favoritesHandle('localfav:export', async () => {
  const r = await dialog.showSaveDialog({ defaultPath: 'KitsuNexus-local-favorites.json', filters: [{ name: 'JSON', extensions: ['json'] }, { name: 'CSV (spreadsheet)', extensions: ['csv'] }] })
  if (r.canceled || !r.filePath) return { ok: false, error: 'cancelled' }
  try {
    const csv = /\.csv$/i.test(r.filePath)
    fs.writeFileSync(r.filePath, csv ? favoritesFile().toCsv(localFavoritesDb.list()) : JSON.stringify(localFavoritesDb.exportAll(), null, 2))
    return { ok: true, path: r.filePath }
  } catch (err) { return { ok: false, error: err.message } }
})
// Import VRCX's local favourites: uses the default VRCX database if it exists,
// otherwise asks for VRCX.sqlite3.
favoritesHandle('localfav:importVrcx', async () => {
  let p = path.join(app.getPath('appData'), 'VRCX', 'VRCX.sqlite3')
  if (!fs.existsSync(p)) {
    const r = await dialog.showOpenDialog(mainWindow, { title: 'Find VRCX.sqlite3 (usually %AppData%\\VRCX)', properties: ['openFile'], filters: [{ name: 'VRCX database', extensions: ['sqlite3', 'sqlite', 'db'] }] })
    if (r.canceled || !r.filePaths[0]) return { ok: false, error: 'cancelled' }
    p = r.filePaths[0]
  }
  try { return localFavoritesDb.importVrcx(fs.readFileSync(p)) } catch (err) { return { ok: false, error: err.message } }
})
favoritesHandle('localfav:import', async () => {
  const r = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] })
  if (r.canceled || !r.filePaths[0]) return { ok: false, error: 'cancelled' }
  try {
    const data = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8'))
    return localFavoritesDb.importAll(data)
  } catch (err) { return { ok: false, error: err.message } }
})
// Cloud Sync - optional, opt-in sync of Local Favorites against a self-hosted
// kitsunexus-server instance. See modules/favorites/cloudSync.js.
ipcMain.handle('cloudsync:status', () => cloudSync.status())
ipcMain.handle('cloudsync:startPairing', (e, { baseUrl, deviceName } = {}) => cloudSync.startPairing(baseUrl, deviceName))
ipcMain.handle('cloudsync:pollPairing', async () => {
  const result = await cloudSync.pollPairing()
  if (result.paired) {
    kitsunexusSafety.refresh({ force: true }).catch(() => {})
    avatarRelay.reconcile()
    chatClient.reconcile()
    addons.refresh()
    stopTwitch()
    twitchInteractive.stop(false)
    await syncTwitchFromServer()
  }
  return result
})
ipcMain.handle('cloudsync:disconnect', () => {
  const result = cloudSync.disconnect()
  settings.set('chat.enabled', false) // another server is another chat
  staffRecognition.reset(); ranks.setStaffPoints(0)
  avatarRelay.reconcile()
  chatClient.reconcile()
  addons.refresh()
  clearServerTwitch()
  return result
})
ipcMain.handle('cloudsync:setEnabled', (e, enabled) => cloudSync.setEnabled(enabled))
ipcMain.handle('cloudsync:syncNow', () => cloudSync.syncNow())
ipcMain.handle('cloudsync:setHistoryEnabled', (e, enabled) => cloudSync.setHistoryEnabled(enabled))
ipcMain.handle('cloudsync:syncHistoryNow', () => cloudSync.syncWorldHistory())
ipcMain.handle('tonCloud:status', () => tonCloud.status())
ipcMain.handle('tonCloud:setEnabled', (e, on) => { tonCloud.setEnabled(!!on); return on ? tonCloud.sync() : { ok: true } })
ipcMain.handle('tonCloud:sync', () => tonCloud.sync())
ipcMain.handle('tonCloud:restore', () => { tonCloud.setEnabled(true); return tonCloud.restore() })
ipcMain.handle('cloudsync:isOwner', () => cloudSync.isOwner())
ipcMain.handle('cloudsync:refreshMe', () => cloudSync.refreshMe())

// Server access tokens exist only in the main process. Local OAuth settings
// remain available when the user unpairs; server credentials never enter them.
let twitchSession = null
let twitchSyncPending = null
let twitchSyncKey = ''
let twitchSyncEpoch = 0
function currentTwitchConfig () {
  if (!cloudSync.isPaired()) return settings.get('oauth.twitch', settings.get('twitch', {}))
  return twitchSession?.pairingKey === cloudSync.pairingKey() ? twitchSession : {}
}
function clearServerTwitch () {
  // Invalidate requests already in flight, including when no session was
  // installed yet. An unlink must never be undone by a late GET response.
  twitchSyncEpoch++
  if (!twitchSession) return
  twitchSession = null
  stopTwitch()
  twitchInteractive.stop(false)
  push('twitch:update', { connected: false, followers: 0 })
  push('oscApps:twitchInteractiveUpdate', twitchInteractive.getState())
  push('cloudsync:twitchUpdate', { connected: false })
}
// Twitch renews its access token while running: keep the new pair here, not in the page.
// Only if the saved token is still the one in use: you may have logged in again, or forgotten it.
let twitchTokenInUse = ''
function emitLocalTwitchUpdate (state) {
  const { token, refreshToken, ...publicState } = state
  const saved = settings.get('oauth.twitch', {})
  if (token && token !== twitchTokenInUse) {
    if (twitchTokenInUse && saved.token === twitchTokenInUse) settings.set('oauth.twitch', { ...saved, token, refreshToken: refreshToken || saved.refreshToken || '' })
    twitchTokenInUse = token
  }
  push('twitch:update', publicState)
}
function emitServerTwitchUpdate (state) {
  const { token, refreshToken, ...publicState } = state
  push('twitch:update', publicState)
}
async function syncTwitchFromServer () {
  // If pairing changes during a request, let that request settle, then fetch
  // the new account instead of reusing a result for the previous pairing.
  if (twitchSyncPending) {
    if (twitchSyncKey !== cloudSync.pairingKey()) return twitchSyncPending.then(() => syncTwitchFromServer())
    return twitchSyncPending
  }
  twitchSyncKey = cloudSync.pairingKey()
  twitchSyncPending = (async () => {
    if (!cloudSync.isPaired()) {
      clearServerTwitch()
      return { ok: false, error: 'Pair with a server first.' }
    }
    const pairingKey = cloudSync.pairingKey()
    if (twitchSession && twitchSession.pairingKey !== pairingKey) clearServerTwitch()
    const epoch = twitchSyncEpoch
    const result = await cloudSync.twitchCredentials()
    if (epoch !== twitchSyncEpoch) return { ok: false, error: 'Twitch sync was superseded.' }
    if (!result.ok) {
      if (pairingKey !== cloudSync.pairingKey()) clearServerTwitch()
      return result
    }
    if (result.pairingKey !== cloudSync.pairingKey()) {
      clearServerTwitch()
      return { ok: false, error: 'Device pairing changed while syncing Twitch.' }
    }
    if (!result.connected) {
      clearServerTwitch()
      return result
    }
    const before = twitchSession
    twitchSession = {
      pairingKey, login: result.login, clientId: result.clientId,
      token: result.accessToken, clientSecret: '', refreshToken: ''
    }
    if (!before || before.login !== twitchSession.login || before.pairingKey !== pairingKey) {
      push('cloudsync:twitchUpdate', { connected: true, login: twitchSession.login })
    }
    if (before && (before.token !== twitchSession.token || before.login !== twitchSession.login)) {
      if (getTwitchState().running) {
        await startTwitch(twitchSession, emitServerTwitchUpdate)
      }
      if (twitchInteractive.getState().running) {
        try {
          await twitchInteractive.start({ ...settings.get('oscApps.twitchInteractive', {}), ...twitchSession },
            osc.sendParam, state => push('oscApps:twitchInteractiveUpdate', state))
        } catch (err) { console.warn('[twitch] interactive reconnect:', err.message) }
      }
    }
    return result
  })().finally(() => { twitchSyncPending = null })
  return twitchSyncPending
}

ipcMain.handle('cloudsync:twitchCredentials', async () => {
  const { accessToken, pairingKey, ...result } = await syncTwitchFromServer()
  return result
})
ipcMain.handle('cloudsync:twitchUnlink', async () => {
  const result = await cloudSync.unlinkTwitch()
  if (result.ok) clearServerTwitch()
  return result
})

// Let the user relocate the local-favorites DB file (e.g. onto a synced drive).
favoritesHandle('localfav:choosePath', async () => {
  const r = await dialog.showSaveDialog({ defaultPath: localFavoritesDb.getPath() || 'KitsuNexus-favorites.sqlite', filters: [{ name: 'SQLite DB', extensions: ['sqlite'] }] })
  if (r.canceled || !r.filePath) return { ok: false, error: 'cancelled' }
  try {
    const oldPath = localFavoritesDb.getPath()
    if (oldPath && fs.existsSync(oldPath) && oldPath !== r.filePath) fs.copyFileSync(oldPath, r.filePath)
    await localFavoritesDb.init(r.filePath)
    settings.set('favorites.dbPath', r.filePath)
    return { ok: true, path: r.filePath }
  } catch (err) { return { ok: false, error: err.message } }
})
ipcMain.handle('vrchat:messages', (e, type) => vrchatApi.getMessages(type))
ipcMain.handle('vrchat:updateMessage', (e, { type, slot, message } = {}) => vrchatApi.updateMessage(type, slot, message))
ipcMain.handle('vrchat:groupGalleries', (e, id) => vrchatApi.getGroupGalleries(id))
ipcMain.handle('vrchat:groupGalleryImages', (e, { groupId, galleryId } = {}) => vrchatApi.getGroupGalleryImages(groupId, galleryId))
ipcMain.handle('vrchat:groupPosts', (e, id) => vrchatApi.getGroupPosts(id))
ipcMain.handle('vrchat:avatar', (e, id) => vrchatApi.getAvatar(id))
ipcMain.handle('vrchat:groupMembers', (e, id) => vrchatApi.getGroupMembers(id))
ipcMain.handle('vrchat:groupRoles', (e, id) => vrchatApi.getGroupRoles(id))
ipcMain.handle('vrchat:moderations', () => vrchatApi.getModerations())
ipcMain.handle('vrchat:inventory', (e, tag) => vrchatApi.getInventory(tag))
ipcMain.handle('vrchat:prints', () => vrchatApi.getPrints())
ipcMain.handle('vrchat:image', (e, url) => vrchatApi.imageData(url))
const avatarSources = () => [...avatarDb.DEFAULT_PROVIDERS, ...avatarDb.customProviders(settings.get('avatarProviders', []))]
ipcMain.handle('avatars:search', (e, { sources, query, page } = {}) => avatarSearch.search(avatarSources().filter(p => Array.isArray(sources) && sources.includes(p.id)), query, page))
ipcMain.handle('avatars:sources', () => avatarSources().map(({ id, name, site, custom }) => ({ id, name, site: site || '', custom: !!custom })))
ipcMain.handle('avatars:addSource', (e, url) => {
  const address = String(url || '').trim()
  const error = avatarDb.providerProblem(address)
  if (error) return { ok: false, error }
  const saved = settings.get('avatarProviders', [])
  const list = Array.isArray(saved) ? saved : []
  if (!list.some(p => p && p.url === address)) settings.set('avatarProviders', [...list, { name: new URL(address.replace('{query}', 'x').replace('{page}', '1')).hostname, url: address }])
  return { ok: true, id: 'custom:' + address }
})
ipcMain.handle('avatars:removeSource', (e, id) => { settings.set('avatarProviders', settings.get('avatarProviders', []).filter(p => p && 'custom:' + p.url !== id)); return true })
ipcMain.handle('app:setAutoRejoin', (e, on) => { crashGuard.setEnabled(!!on); settings.set('autoRejoin', !!on); return true })
ipcMain.handle('pawprints:list', () => pawprints.list())
ipcMain.handle('pawprints:clear', () => { pawprints.clear(); return true })

/* ------------------------------------------------------------------ */
/* History / game-log (SQLite via sql.js)                              */
/* ------------------------------------------------------------------ */
let lastPlayers = new Set()
let playersPrimed = false
let lastWorldLogged = ''
let lastWorldIdLogged = ''
// Discord presence context for the current world: name/links, media, instance
// type (for privacy), player count + world capacity (party "N of M") and
// VR/Desktop mode. Capacity needs the VRChat API (only fetched when logged in);
// VR mode is read from VRChat.exe's command line once per instance.
// `occupants` = everyone in this world across all its instances (VRChat API), for the chatbox
// {worldtotal} token; refreshed every 5 minutes while you stay (getWorld is cached for 5 min).
const _presenceWorld = { worldId: '', capacity: 0, occupants: 0, fetchedAt: 0, platformFor: '', platform: '' }
const WORLD_STATS_REFRESH_MS = 5 * 60 * 1000
// World state plus the API-only numbers, as sent to windows ('vrc:world').
function worldForWindows (w) { return { ...w, capacity: w.inWorld ? _presenceWorld.capacity : 0, worldOccupants: w.inWorld ? _presenceWorld.occupants : 0 } }
function worldPresenceContext (w) {
  const inst = w.inWorld && w.worldId ? vrchatApi.parseInstance(`${w.worldId}:${w.instanceId}`) : { type: '' }
  const changed = w.inWorld && w.worldId && w.worldId !== _presenceWorld.worldId
  if (changed) { _presenceWorld.worldId = w.worldId; _presenceWorld.capacity = 0; _presenceWorld.occupants = 0; _presenceWorld.fetchedAt = 0 }
  if (w.inWorld && w.worldId && Date.now() - _presenceWorld.fetchedAt > WORLD_STATS_REFRESH_MS) {
    _presenceWorld.fetchedAt = Date.now()
    const wid = w.worldId
    Promise.resolve(vrchatApi.isLoggedIn()).then(ok => ok ? vrchatApi.getWorld(wid) : null).then(r => {
      if (!r || !r.ok || _presenceWorld.worldId !== wid) return
      _presenceWorld.capacity = Number(r.world.capacity) || 0
      _presenceWorld.occupants = Number(r.world.occupants) || 0
      setVrcContext({ capacity: _presenceWorld.capacity })
      push('vrc:world', worldForWindows(getVrcWorld()))
    }).catch(() => { _presenceWorld.fetchedAt = 0 })
  }
  const location = w.inWorld ? `${w.worldId}:${w.instanceId}` : ''
  if (location && location !== _presenceWorld.platformFor) {
    _presenceWorld.platformFor = location
    detectVrMode(mode => { _presenceWorld.platform = mode; setVrcContext({ platform: mode }) })
  }
  return {
    worldName: w.inWorld ? w.worldName : '', joinUrl: w.joinUrl, worldUrl: w.worldUrl, profileUrl: w.profileUrl,
    worldMedia: w.inWorld ? w.media : null,
    instanceType: inst.type || '',
    // Opaque party id (hash) so the raw instance id/nonce isn't sent to Discord.
    instanceKey: location ? crypto.createHash('sha256').update(location).digest('hex').slice(0, 32) : '',
    playerCount: w.inWorld && Array.isArray(w.players) ? w.players.length : 0,
    capacity: w.inWorld ? _presenceWorld.capacity : 0,
    platform: w.inWorld ? _presenceWorld.platform : ''
  }
}

let lastVideoLogged = ''
let lastPortalSeq = 0
let worldEnteredAt = 0
function logWorldDiff (w) {
  if (!w) return
  if (!w.inWorld) {
    if (lastWorldLogged && worldEnteredAt) { gamelog.log('world', lastWorldLogged, `Left after ${Math.round((Date.now() - worldEnteredAt) / 60000)}m`, lastWorldLogged, lastWorldIdLogged) }
    lastPlayers = new Set(); playersPrimed = false; lastWorldLogged = ''; lastWorldIdLogged = ''; worldEnteredAt = 0; return
  }
  if (w.worldName && w.worldName !== lastWorldLogged) {
    if (lastWorldLogged && worldEnteredAt) gamelog.log('world', lastWorldLogged, `Left after ${Math.round((Date.now() - worldEnteredAt) / 60000)}m`, lastWorldLogged, lastWorldIdLogged)
    lastWorldLogged = w.worldName; lastWorldIdLogged = w.worldId || ''; worldEnteredAt = Date.now()
    gamelog.log('world', w.worldName, 'Entered instance', w.worldName, w.worldId, w.groupId)
  }
  const cur = new Set(w.players || [])
  if (!playersPrimed) { lastPlayers = cur; playersPrimed = true; return }
  for (const p of cur) if (!lastPlayers.has(p)) gamelog.log('join', p, 'joined', w.worldName)
  for (const p of lastPlayers) if (!cur.has(p)) gamelog.log('leave', p, 'left', w.worldName)
  lastPlayers = cur
}

// Friend feed + friend log (VRCX-style). One snapshot shared by the live
// pipeline websocket and the 2-minute full-list poll, persisted in settings so
// adds/removes/renames/trust changes made while the app was closed are caught.
// Feed → optional alerts for chosen friends (online / joining your instance).
const friendAlerts = createFriendAlerts({
  getConfig: () => settings.get('friendAlerts', {}),
  getMyLocation: () => { const w = getVrcWorld(); return (w.inWorld && w.worldId && w.instanceId) ? `${w.worldId}:${w.instanceId}` : '' },
  notify: raised => {
    const alert = { ...raised, title: alertText(raised.title), body: alertText(raised.body) }
    push('friend:alert', alert)
    if (alert.hud) hudWindow.broadcast({ friendAlert: { id: alert.id, at: alert.at, kind: alert.kind, name: alert.name, detail: alert.body } })
    // Native Windows toast, unless the app window is already in front.
    const focused = mainWindow && !mainWindow.isDestroyed() && mainWindow.isFocused()
    if (alert.desktop && !focused) {
      try {
        const { Notification } = require('electron')
        if (Notification.isSupported()) {
          const n = new Notification({ title: alert.title, body: alert.body, silent: false })
          n.on('click', () => { if (mainWindow && !mainWindow.isDestroyed()) { mainWindow.show(); mainWindow.focus() } })
          n.show()
        }
      } catch (err) { console.warn('friend alert toast:', err.message) }
    }
  }
})
const friendFeed = createFriendFeed({
  loadSnapshot: () => settings.get('friendSnapshot', null),
  saveSnapshot: snap => settings.set('friendSnapshot', snap),
  resolveWorldName: async worldId => { const r = await vrchatApi.getWorldName(worldId); return r && r.ok ? r.name : '' },
  onFeed: e => { gamelog.logFeed(e); push('vrchat:feed', e); try { friendAlerts.handleFeed(e) } catch (err) { console.warn('friend alerts:', err.message) } },
  onFriendLog: e => { gamelog.log(e.type, e.name, e.detail, ''); push('vrchat:friendLog', e) }
})
const pipeline = createPipeline({
  getToken: () => (vrchatApi.isLoggedIn() ? vrchatClient.getAuthToken() : ''),
  userAgent: `KitsuNexus/${app.getVersion()} nekosunevr@nekosunevr.co.uk`,
  onEvent: (type, content) => {
    if (/^friend-/.test(type)) friendFeed.handlePipeline(type, content)
    if (type === 'friend-add' || type === 'friend-delete') vrchatApi.invalidate('friends:all')
  },
  onStatus: s => push('vrchat:pipeline', { status: s })
})

let friendDiffTimer = null
let lastFriendDiff = 0
async function pollFriendDiff () {
  if (!vrchatApi.isLoggedIn() || vrchatApi.isRateLimited()) return
  // The pipeline websocket already delivers friend online/offline/location/add/remove live,
  // so while it's connected the full re-list (several paged requests) only runs every
  // 10 minutes as a safety net instead of every 2.
  if (pipeline.status() === 'connected' && Date.now() - lastFriendDiff < 600000) return
  lastFriendDiff = Date.now()
  // Always fetch fresh: the paginated buckets can silently miss friends mid-transition,
  // causing spurious unfriend/refriend events. getAllFriends() reconciles against the
  // authoritative auth/user.friends id array so the list is stable and complete.
  vrchatApi.invalidate('friends:all')
  const epoch = vrchatClient.accountEpoch()
  const r = await vrchatApi.getAllFriends()
  if (!r.ok || epoch !== vrchatClient.accountEpoch()) return
  claimFriendSnapshot(vrchatClient.getCurrentUserId())
  friendFeed.reconcile(r.friends || [])
  // Make sure the live feed is up once we know we're logged in.
  if (pipeline.status() === 'stopped' || pipeline.status() === 'auth-failed') pipeline.start()
}
function startFriendDiff () { stopFriendDiff(); pollFriendDiff(); friendDiffTimer = setInterval(pollFriendDiff, 120000) }
function stopFriendDiff () { if (friendDiffTimer) { clearInterval(friendDiffTimer); friendDiffTimer = null } }

ipcMain.handle('vrchat:apiStats', () => vrchatApi.getApiStats())
historyHandle('history:list', (e, opts) => gamelog.list(opts || {}), true)
historyHandle('history:keepDays', (e, days) => {
  const n = [0, 30, 90, 180, 365].includes(Number(days)) ? Number(days) : 0
  settings.set('historyKeepDays', n)
  return gamelog.pruneOlderThan(n)
})
historyHandle('history:clear', () => { gamelog.clear(); return true })
historyHandle('history:log', (e, { type, name, detail, world } = {}) => { gamelog.log(type, name, detail, world); return true })
historyHandle('history:importVrcx', (e, customPath) => {
  const p = customPath || path.join(app.getPath('appData'), 'VRCX', 'VRCX.sqlite3')
  return gamelog.importVrcx(p)
})

/* ------------------------------------------------------------------ */
/* Auto-Greeter - auto-accept friend requests                          */
/* ------------------------------------------------------------------ */
let greeterTimer = null
let greeterCfg = { enabled: false, mode: 'all', allow: [] }
async function pollGreeter () {
  if (!greeterCfg.enabled || !vrchatApi.isLoggedIn()) return
  const r = await vrchatApi.getNotifications()
  if (!r.ok) return
  for (const n of r.notifications) {
    if (n.type !== 'friendRequest') continue
    const who = String(n.senderUsername || '').toLowerCase()
    const allowed = greeterCfg.mode === 'all' || greeterCfg.allow.some(a => a && (who.includes(a) || n.senderUserId === a))
    if (!allowed) continue
    const res = await vrchatApi.acceptFriendRequest(n.id)
    if (res.ok) { gamelog.log('friend_add', n.senderUsername || 'someone', 'Auto-accepted request', ''); push('greeter:accepted', { name: n.senderUsername || 'someone' }) }
  }
}
function stopGreeter () { if (greeterTimer) { clearInterval(greeterTimer); greeterTimer = null } }
ipcMain.handle('greeter:set', (e, cfg = {}) => {
  greeterCfg = {
    enabled: !!cfg.enabled,
    mode: cfg.mode === 'list' ? 'list' : 'all',
    allow: (cfg.allow || []).map(s => String(s).toLowerCase().trim()).filter(Boolean)
  }
  stopGreeter()
  if (greeterCfg.enabled) { pollGreeter(); greeterTimer = setInterval(pollGreeter, 60000) }
  return true
})
ipcMain.handle('app:launchVRChat', () => { shell.openExternal('steam://rungameid/438100'); return true })

/* ------------------------------------------------------------------ */
/* VRChat Quick Launch - multi-profile simultaneous VRChat launching   */
/* ------------------------------------------------------------------ */
// A manually-set path (via Browse) always wins; otherwise auto-detect via
// the registered "vrchat" protocol handler (see quickLaunch.js) each time,
// since the user could move/reinstall VRChat between sessions.
async function resolveQuickLaunchExe () {
  const override = settings.get('quickLaunchExePath', '')
  if (override && fs.existsSync(override)) return override
  return quickLaunch.detectExePath()
}

// Builds the vrchat:// launch URI for a Quick Launch profile's chosen
// instance mode - Create makes one fresh instance via the existing VRChat
// API wrapper (shared by every profile in the same launch-all batch so they
// all land together), Join reuses a pasted location string, Local/None pass
// no instance arg at all.
async function buildQuickLaunchInstanceUri (instanceInfo) {
  if (!instanceInfo || instanceInfo.mode === 'none' || instanceInfo.mode === 'local') return null
  let location = instanceInfo.location || ''
  if (instanceInfo.mode === 'create') {
    if (!instanceInfo.worldId) throw new Error('No world ID set for instance creation')
    const r = await vrchatApi.createInstance(instanceInfo.worldId, instanceInfo.access, instanceInfo.region)
    if (!r.ok) throw new Error(r.error || 'Failed to create instance')
    location = r.location
  }
  return location ? `vrchat://launch?ref=vrchat.com&id=${encodeURIComponent(location)}` : null
}

ipcMain.handle('quickLaunch:resolveExe', async () => {
  const p = await resolveQuickLaunchExe()
  return { ok: !!p, path: p || '', isOverride: !!settings.get('quickLaunchExePath', '') }
})

ipcMain.handle('quickLaunch:browseExe', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select VRChat executable (start_protected_game.exe)',
    filters: [{ name: 'Executable', extensions: ['exe'] }],
    properties: ['openFile']
  })
  if (result.canceled || !result.filePaths[0]) return { ok: false }
  settings.set('quickLaunchExePath', result.filePaths[0])
  return { ok: true, path: result.filePaths[0] }
})

ipcMain.handle('quickLaunch:launch', async (e, { profile, instanceInfo } = {}) => {
  try {
    const exePath = await resolveQuickLaunchExe()
    if (!exePath) throw new Error('VRChat executable not found - set the path in Quick Launch first.')
    const uri = await buildQuickLaunchInstanceUri(instanceInfo)
    const result = quickLaunch.launch(exePath, profile, uri)
    return { ok: true, ...result }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})

ipcMain.handle('quickLaunch:launchAll', async (e, { profiles, instanceInfo } = {}) => {
  try {
    const exePath = await resolveQuickLaunchExe()
    if (!exePath) throw new Error('VRChat executable not found - set the path in Quick Launch first.')
    // Resolved once so every selected profile in this batch joins the same
    // instance, rather than each spawning its own fresh Create-mode instance.
    const uri = await buildQuickLaunchInstanceUri(instanceInfo)
    const results = await quickLaunch.launchAll(exePath, profiles || [], () => uri)
    const launched = results.filter(r => r.ok).length
    if (launched && settings.get('quickLaunchAutoTile', false)) qlAutoTileWhenReady(launched)
    return { ok: true, results }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})

// Auto-layout: tile the open VRChat windows on the chosen display's work area.
// Electron reports display areas in DIPs; SetWindowPos wants physical pixels.
function qlTileArea () {
  const { screen } = require('electron')
  const displays = screen.getAllDisplays()
  const idx = Number(settings.get('quickLaunchTileDisplay', 0)) || 0
  const display = displays[idx] || screen.getPrimaryDisplay()
  const area = display.workArea
  return process.platform === 'win32' ? screen.dipToScreenRect(null, area) : area
}
function qlTileNow () {
  try { return require('./modules/vrchat/launcher/windowLayout').tileVrchatWindows(qlTileArea()) } catch (err) { return { ok: false, error: err.message } }
}
// VRChat windows appear well after the process starts; wait (up to 2 minutes) until
// as many as were launched are open, then tile once and report to the renderer.
let qlTileTimer = null
function qlAutoTileWhenReady (expected) {
  if (qlTileTimer) clearInterval(qlTileTimer)
  const started = Date.now()
  const layout = require('./modules/vrchat/launcher/windowLayout')
  qlTileTimer = setInterval(() => {
    let count = 0
    try { count = layout.findVrchatWindows().length } catch (_) {}
    if (count >= expected || Date.now() - started > 120000) {
      clearInterval(qlTileTimer); qlTileTimer = null
      // Give the last window a moment to finish creating its swapchain before moving it.
      setTimeout(() => push('quickLaunch:tiled', count ? qlTileNow() : { ok: false, error: 'No VRChat windows appeared.' }), 3000)
    }
  }, 2000)
}
ipcMain.handle('quickLaunch:tile', () => qlTileNow())
ipcMain.handle('quickLaunch:displays', () => {
  const { screen } = require('electron')
  return screen.getAllDisplays().map((d, i) => ({ index: i, label: `${d.label || 'Display ' + (i + 1)} - ${d.size.width}×${d.size.height}${d.id === screen.getPrimaryDisplay().id ? ' (main)' : ''}` }))
})

/* ------------------------------------------------------------------ */
/* Media library / server status / configured start / data + alerts    */
/* ------------------------------------------------------------------ */
ipcMain.handle('media:photos', () => { try { return { ok: true, photos: vrcTools.listPhotos(300) } } catch (e) { return { ok: false, error: e.message } } })
ipcMain.handle('media:open', (e, p) => { shell.openPath(p); return true })

ipcMain.handle('vrchat:online', () => vrchatApi.getOnlineCount())

// Fetches and parses the VRChat blog RSS feed once. Split out so the handler
// below can retry it on transient failure before falling back to cache.
async function fetchVrchatNewsOnce () {
  const { DOMParser } = require('@xmldom/xmldom')
  const { data } = await axios.get('https://hello.vrchat.com/blog?format=rss', {
    timeout: 15000,
    responseType: 'text',
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) KitsuNexus/1.0' }
  })
  const doc = new DOMParser({
    onError: (level, msg) => console.warn(`[vrchat:news] xml ${level}:`, msg)
  }).parseFromString(data, 'text/xml')
  const items = Array.from(doc.getElementsByTagName('item')).slice(0, 20)
  return items.map(item => {
    const get = tag => { const el = item.getElementsByTagName(tag)[0]; return el ? el.textContent.trim() : '' }
    const raw = get('description').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    return { title: get('title'), link: get('link'), description: raw.slice(0, 200), date: get('pubDate') }
  })
}

// Merges incoming news items with the persisted cache, deduped by link,
// sorted newest-first, capped at 30. Call before returning to renderer so
// the list grows over time rather than resetting to whatever the RSS shows
// on each fetch.
function mergeAndCacheNews (incoming) {
  const existing = settings.get('vrchatNewsCache', [])
  const byLink = new Map()
  for (const item of existing) if (item.link) byLink.set(item.link, item)
  for (const item of incoming) if (item.link) byLink.set(item.link, item)
  const merged = [...byLink.values()]
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
    .slice(0, 30)
  settings.set('vrchatNewsCache', merged)
  return merged
}

// On-demand IPC — called by renderer on tab open / manual refresh.
ipcMain.handle('vrchat:news', async () => {
  try {
    let news
    try {
      news = await fetchVrchatNewsOnce()
    } catch (firstErr) {
      await new Promise(resolve => setTimeout(resolve, 800))
      news = await fetchVrchatNewsOnce()
    }
    const merged = mergeAndCacheNews(news)
    return { ok: true, news: merged, ts: Date.now() }
  } catch (e) {
    console.error('[vrchat:news] failed after retry:', e.message)
    const cached = settings.get('vrchatNewsCache', [])
    if (cached.length) return { ok: true, news: cached, cached: true, ts: Date.now() }
    return { ok: false, error: e.message, news: [] }
  }
})

// Background poller — runs every 5 minutes, merges new items into the cache,
// and pushes the result to the renderer so the home tab updates automatically
// without the user having to refresh or re-open the tab.
function startNewsPoller () {
  const poll = async () => {
    try {
      const news = await fetchVrchatNewsOnce()
      const merged = mergeAndCacheNews(news)
      push('home:newsUpdate', { ok: true, news: merged, ts: Date.now() })
    } catch (e) {
      console.warn('[home:news] background poll failed:', e.message)
      const cached = settings.get('vrchatNewsCache', [])
      if (cached.length) push('home:newsUpdate', { ok: true, news: cached, cached: true, ts: Date.now() })
    }
  }
  poll()
  setInterval(poll, 5 * 60 * 1000)
}

// Configured Start — launch companion apps (and optionally VRChat).
ipcMain.handle('apps:launch', (e, { paths, withVrchat } = {}) => {
  let launched = 0
  for (const p of (paths || [])) {
    if (!p) continue
    try { spawn(p, [], { detached: true, stdio: 'ignore' }).unref(); launched++ } catch (err) { console.warn('launch failed:', p, err.message) }
  }
  if (withVrchat) shell.openExternal('steam://rungameid/438100')
  return { ok: true, launched }
})

// Data export / import (settings + history) via file dialogs.
async function exportableFavorites () {
  const file = settings.get('favorites.dbPath') || localFavoritesDb.defaultPath(app.getPath('userData'))
  if (!localFavoritesDb.isReady() && !fs.existsSync(file) && !fs.existsSync(file + '.bak')) return []
  await localFavoritesDb.ensure()
  return localFavoritesDb.list()
}
historyHandle('data:export', async (e, { includeSecrets = false } = {}) => {
  const r = await dialog.showSaveDialog({ defaultPath: 'KitsuNexus-backup.json', filters: [{ name: 'JSON', extensions: ['json'] }] })
  if (r.canceled || !r.filePath) return { ok: false, error: 'cancelled' }
  try {
    const { file, removed } = settingsBackup.createBackup(settings.all(), gamelog.exportEvents(), { favorites: await exportableFavorites(), includeSecrets: includeSecrets === true, appVersion: app.getVersion() })
    fs.writeFileSync(r.filePath, JSON.stringify(file, null, 2))
    return { ok: true, path: r.filePath, leftOut: removed.length }
  } catch (err) { return { ok: false, error: err.message } }
})
// Import in two steps: read the file and say what would change, then apply it.
let pendingRestore = null
const restoreUndoPath = () => path.join(app.getPath('userData'), 'before-restore.bin')
ipcMain.handle('data:import', async () => {
  pendingRestore = null
  const r = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] })
  if (r.canceled || !r.filePaths[0]) return { ok: false, error: 'cancelled' }
  try {
    const backup = settingsBackup.readBackup(fs.readFileSync(r.filePaths[0], 'utf8'))
    const plan = settingsBackup.planRestore(settings.all(), backup.settings)
    pendingRestore = backup
    return { ok: true, createdAt: backup.createdAt, changed: plan.changed, favorites: backup.favorites.length, history: backup.history.length }
  } catch (err) { return { ok: false, error: err.message } }
})
// Each top-level setting is replaced whole. Keys are escaped because set() reads dots as a path.
const escapeKey = k => k.replace(/\./g, '\\.')
const applySettings = values => { for (const [k, v] of Object.entries(values)) { if (v === undefined) settings.delete(escapeKey(k)); else settings.set(escapeKey(k), v) } }
ipcMain.handle('data:importApply', async () => {
  if (!pendingRestore) return { ok: false, error: 'Choose a backup file first' }
  const { settings: incoming, favorites, history } = pendingRestore; pendingRestore = null
  const before = settings.all()
  const { next, changed } = settingsBackup.planRestore(before, incoming)
  const old = Object.fromEntries(changed.map(k => [k, before[k]]))
  try {
    // The undo copy stays on this PC and is encrypted, because it can hold API keys.
    if (changed.length) fs.writeFileSync(restoreUndoPath(), protectSecret(JSON.stringify({ values: old, added: changed.filter(k => before[k] === undefined) })))
    applySettings(next)
    settings.flush()
    let added = 0
    if (favorites.length) {
      await localFavoritesDb.ensure()
      added = localFavoritesDb.importAll({ favorites }).imported || 0
    }
    let events = 0
    if (history.length) { await gamelog.ensure(); events = gamelog.importEvents(history) }
    return { ok: true, changed: changed.length, favorites: added, history: events }
  } catch (err) { applySettings(old); return { ok: false, error: err.message } }
})
ipcMain.handle('data:undoInfo', () => fs.existsSync(restoreUndoPath()))
ipcMain.handle('data:importUndo', () => {
  try {
    const undo = JSON.parse(unprotectSecret(fs.readFileSync(restoreUndoPath(), 'utf8')))
    applySettings(undo.values)
    applySettings(Object.fromEntries(undo.added.map(k => [k, undefined])))
    settings.flush()
    fs.unlinkSync(restoreUndoPath())
    return { ok: true }
  } catch (err) { return { ok: false, error: err.code === 'ENOENT' ? 'There is no import to undo' : err.message } }
})

// Custom widgets (modules/widgets): other people's HTML in locked-down windows.
let customWidgets = null
function createCustomWidgets () {
  const { session, net } = require('electron')
  return require('./modules/widgets/widgetWindows').createWidgets({
    BrowserWindow, session, net, settings, hud: hudWindow, root: path.join(app.getPath('userData'), 'widgets'), example: path.join(__dirname, 'modules/widgets/example'), onChange: () => push('widgets:update')
  })
}
ipcMain.handle('widgets:list', () => customWidgets ? customWidgets.list() : [])
ipcMain.handle('widgets:set', (e, { id, on, hash } = {}) => customWidgets ? customWidgets.set(id, { on: on === true, hash }) : { ok: false, error: 'Still starting' })
ipcMain.handle('widgets:addExample', () => { try { return customWidgets.addExample() } catch (err) { return { ok: false, error: err.message } } })
ipcMain.handle('widgets:openFolder', async () => { fs.mkdirSync(customWidgets.root, { recursive: true }); return (await shell.openPath(customWidgets.root)) === '' })

// Share packs (modules/backup/sharePack.js): signed, data only.
const sharePack = () => require('./modules/backup/sharePack')
let openPack = null
function packKey () {
  const saved = unprotectSecret(settings.get('sharePackSignKey', ''))
  if (saved) return saved
  const key = sharePack().createKey()
  settings.set('sharePackSignKey', protectSecret(key))
  return key
}
ipcMain.handle('pack:kinds', () => Object.entries(sharePack().KINDS).map(([id, k]) => ({ id, label: k.label })))
ipcMain.handle('pack:export', async (e, { title, author, kinds } = {}) => {
  try {
    const text = sharePack().createPack({ title, author, kinds: Array.isArray(kinds) ? kinds : [], source: { settings, favorites: await exportableFavorites() }, privateKey: packKey() })
    const r = await dialog.showSaveDialog({ defaultPath: 'KitsuNexus-share.knpack', filters: [{ name: 'KitsuNexus share pack', extensions: ['knpack'] }] })
    if (r.canceled || !r.filePath) return { ok: false, error: 'cancelled' }
    fs.writeFileSync(r.filePath, text)
    return { ok: true, path: r.filePath }
  } catch (err) { return { ok: false, error: err.message } }
})
ipcMain.handle('pack:open', async () => {
  openPack = null
  const r = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'KitsuNexus share pack', extensions: ['knpack'] }] })
  if (r.canceled || !r.filePaths[0]) return { ok: false, error: 'cancelled' }
  try {
    if (fs.statSync(r.filePaths[0]).size > 2e6) throw new Error('This file is too big to be a share pack')
    const pack = sharePack().readPack(fs.readFileSync(r.filePaths[0], 'utf8'))
    openPack = pack
    const known = settings.get('sharePackSigners', {})[pack.signer]
    return { ok: true, title: pack.title, author: pack.author, createdAt: pack.createdAt, signer: pack.signer, knownAs: known === undefined ? null : known, parts: sharePack().summary(pack.items) }
  } catch (err) { return { ok: false, error: err.message } }
})
ipcMain.handle('pack:apply', async (e, { kinds, avatars } = {}) => {
  if (!openPack) return { ok: false, error: 'Open a share pack first' }
  const pack = openPack; openPack = null
  const use = (Array.isArray(kinds) ? kinds : []).filter(k => k !== 'avatars' || avatars === true)
  try {
    sharePack().applySettings(settings, pack.items, use)
    let favorites = 0
    const wanted = [['worlds', 'world'], ['avatars', 'avatar']].filter(([k]) => use.includes(k) && pack.items[k])
    if (wanted.length) await localFavoritesDb.ensure()
    for (const [kind, type] of wanted) {
      for (const x of pack.items[kind]) {
        if (!localFavoritesDb.isFavorited(type, x.id) && localFavoritesDb.add({ type, vrchatId: x.id, displayName: x.name, collection: pack.title }).ok) favorites++
      }
    }
    settings.set('sharePackSigners', { ...settings.get('sharePackSigners', {}), [pack.signer]: pack.author })
    return { ok: true, favorites }
  } catch (err) { return { ok: false, error: err.message } }
})

// Group alerts — poll watched groups' posts AND events, log new ones + toast.
let alertTimer = null
const lastPostByGroup = {}
const lastEventByGroup = {}
async function pollGroupAlerts () {
  if (!vrchatApi.isLoggedIn() || vrchatApi.isRateLimited()) return
  const groups = settings.get('eventGroups', [])
  const epoch = vrchatClient.accountEpoch()
  for (const gid of groups) {
    if (epoch !== vrchatClient.accountEpoch()) return // these are the previous account's groups
    const r = await vrchatApi.getGroupPosts(gid)
    if (r.ok && r.posts.length) {
      const newest = r.posts[0]
      if (lastPostByGroup[gid] && lastPostByGroup[gid] !== newest.id) {
        await gamelog.ensure()
        gamelog.log('group', newest.title || 'Group post', newest.text || '', gid)
        gamelog.upsertNotif({ id: 'grouppost_' + newest.id, ts: Date.now(), type: 'group', sender: newest.title || 'Group post', message: newest.text || '' })
        push('alert:group', { groupId: gid, title: '📣 ' + (newest.title || 'Group post'), text: newest.text })
        push('notif:update')
      }
      lastPostByGroup[gid] = newest.id
    }
    const ev = await vrchatApi.getGroupEvents(gid)
    if (ev.ok && ev.events.length) {
      const ne = ev.events[0]
      if (lastEventByGroup[gid] && lastEventByGroup[gid] !== ne.id) {
        await gamelog.ensure()
        gamelog.log('group', ne.title || 'Group event', 'New event', gid)
        gamelog.upsertNotif({ id: 'groupevent_' + ne.id, ts: Date.now(), type: 'group', sender: '📅 ' + (ne.title || 'Event'), message: ne.description || 'New event' })
        push('alert:group', { groupId: gid, title: '📅 New event: ' + (ne.title || ''), text: ne.description || '' })
        push('notif:update')
      }
      lastEventByGroup[gid] = ne.id
    }
  }
}
function startGroupAlerts () { stopGroupAlerts(); pollGroupAlerts(); alertTimer = setInterval(pollGroupAlerts, 300000) }
function stopGroupAlerts () { if (alertTimer) { clearInterval(alertTimer); alertTimer = null } }
ipcMain.handle('alerts:groupsRefresh', () => { startGroupAlerts(); return true })

// Notifications — poll, parse, cache in SQLite (persist until dismissed), toast new.
let notifTimer = null
function parseNotif (n) {
  let det = n.details
  if (typeof det === 'string') { try { det = JSON.parse(det) } catch (_) { det = {} } }
  det = det || {}
  let link = ''
  if (det.worldId) link = `https://vrchat.com/home/launch?worldId=${det.worldId}` + (det.instanceId ? `&instanceId=${encodeURIComponent(det.instanceId)}` : '')
  return { id: n.id, ts: Date.parse(n.created_at) || Date.now(), type: n.type || 'notification', sender: n.senderUsername || det.senderUsername || '', message: n.message || det.inviteMessage || '', world: det.worldName || '', link }
}
function notifText (p) {
  switch (p.type) {
    case 'friendRequest': return 'sent a friend request'
    case 'invite': return 'invited you' + (p.world ? ' to ' + p.world : '')
    case 'requestInvite': return 'requested an invite'
    case 'requestInviteResponse': return 'responded to your invite request'
    case 'inviteResponse': return 'responded to your invite'
    case 'boop': return 'booped you 👉'
    default: return p.message || p.type
  }
}
async function pollNotifications () {
  if (!vrchatApi.isLoggedIn() || vrchatApi.isRateLimited()) return
  const epoch = vrchatClient.accountEpoch()
  const r = await vrchatApi.getNotifications()
  if (!r.ok || epoch !== vrchatClient.accountEpoch()) return
  const historyFile = path.join(app.getPath('userData'), 'KitsuNexus-history.sqlite')
  if (!r.notifications.length && !gamelog.isReady() && !fs.existsSync(historyFile) && !fs.existsSync(historyFile + '.bak')) return
  await gamelog.ensure()
  if (epoch !== vrchatClient.accountEpoch()) return
  const activeIds = []
  for (const n of r.notifications) {
    const p = parseNotif(n)
    if (p.id) activeIds.push(p.id)
    if (gamelog.upsertNotif(p)) push('notif:new', p)
  }
  gamelog.reconcileNotifs(activeIds)
  push('notif:update')
}
function startNotifPoll () { stopNotifPoll(); pollNotifications(); notifTimer = setInterval(pollNotifications, 60000) }
function stopNotifPoll () { if (notifTimer) { clearInterval(notifTimer); notifTimer = null } }
historyHandle('notif:list', () => gamelog.listNotifs(), true)
historyHandle('notif:dismiss', async (e, id) => { await vrchatApi.hideNotification(id); gamelog.removeNotif(id, 'dismissed'); return true })
historyHandle('notif:accept', async (e, id) => { const r = await vrchatApi.acceptFriendRequest(id); if (r.ok) gamelog.removeNotif(id, 'accepted'); return r })
historyHandle('notif:clear', () => { gamelog.clearNotifs(); return true })
historyHandle('notif:unreadCount', () => gamelog.unreadNotifCount(), true)
historyHandle('notif:markAllRead', () => { gamelog.markAllNotifsRead(); return true })

/* ------------------------------------------------------------------ */
/* Weather                                                             */
/* ------------------------------------------------------------------ */
ipcMain.handle('weather:start', (e, opts) => { startWeather(opts || {}, s => push('weather:update', s)); return true })
ipcMain.handle('weather:stop', () => { stopWeather(); return true })
ipcMain.handle('weather:get', () => getWeather())

/* ------------------------------------------------------------------ */
/* Discord BOT (voice state + DiscordOSC mute/deafen)                  */
/* ------------------------------------------------------------------ */
ipcMain.handle('bot:start', (e, cfg) => startBot(cfg || {}, s => push('bot:update', s)))
ipcMain.handle('bot:stop', async () => { await stopBot(); return true })
ipcMain.handle('bot:setMute', (e, m) => botSetMute(m))
ipcMain.handle('bot:setDeaf', (e, d) => botSetDeaf(d))
ipcMain.handle('bot:invite', (e, appId) => inviteUrl(appId))

// Official KitsuNexus bot mode — no token, backed by the KitsuNexus backend
// (server/) instead of a local discord.js gateway client. Requires having
// logged in via oauth:discordLogin first (session token in settings).
ipcMain.handle('bot:startOfficial', () => {
  const sessionToken = settings.get('discordSessionToken', '')
  return startOfficialBot({ backendBaseUrl: getNekosuneBackendUrl(), sessionToken }, s => push('bot:update', s))
})
ipcMain.handle('bot:stopOfficial', async () => { await stopOfficialBot(); return true })
ipcMain.handle('bot:setMuteOfficial', (e, m) => setMuteOfficial(getNekosuneBackendUrl(), settings.get('discordSessionToken', ''), m))
ipcMain.handle('bot:setDeafOfficial', (e, d) => setDeafOfficial(getNekosuneBackendUrl(), settings.get('discordSessionToken', ''), d))
// Lets renderer resolve the effective backend URL (default or self-hosted
// override) without duplicating DEFAULT_NEKOSUNE_BACKEND_URL client-side.
ipcMain.handle('nekosune:getBackendUrl', () => getNekosuneBackendUrl())

/* ------------------------------------------------------------------ */
/* Soundpad                                                            */
/* ------------------------------------------------------------------ */
ipcMain.handle('soundpad:cmd', async (e, { action, index } = {}) => {
  try {
    switch (action) {
      case 'play': await soundpad.playSound(index); break
      case 'stop': await soundpad.stopSound(); break
      case 'next': await soundpad.nextSound(); break
      case 'previous': await soundpad.previousSound(); break
      case 'random': await soundpad.randomSound(); break
      case 'pause': await soundpad.togglePause(); break
      default: return { ok: false, error: 'Unknown action' }
    }
    return { ok: true }
  } catch (err) { return { ok: false, error: err.message } }
})
// VoxBoard: choose a sound file for a trigger (played by the renderer).
ipcMain.handle('voxboard:pickSound', async () => {
  const r = await dialog.showOpenDialog(mainWindow, { title: 'Choose a sound', properties: ['openFile'], filters: [{ name: 'Audio', extensions: ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'webm'] }] })
  return r.canceled || !r.filePaths[0] ? null : r.filePaths[0]
})
ipcMain.handle('soundpad:list', async () => {
  try { return { ok: true, list: await soundpad.getSoundList() } } catch (err) { return { ok: false, error: err.message } }
})

/* ------------------------------------------------------------------ */
/* Media keys (SpotiOSC)                                               */
/* ------------------------------------------------------------------ */
ipcMain.handle('media:key', (e, action) => pressMediaKey(action).then(() => ({ ok: true })).catch(err => ({ ok: false, error: err.message })))

// Photo Relay (VRChat screenshots -> Discord webhook)
ipcMain.handle('photoUpload:state', () => photoUploader.state())
ipcMain.handle('photoUpload:setOptions', (e, o = {}) => {
  const cur = settings.get('photoUpload', {})
  const next = { ...cur }
  for (const k of ['enabled', 'includeMetadata', 'includePlayers']) if (typeof o[k] === 'boolean') next[k] = o[k]
  settings.set('photoUpload', next)
  photoUploader.start()
  return photoUploader.state()
})
ipcMain.handle('photoUpload:addDestination', (e, d) => { try { return { ok: true, destination: photoUploader.addDestination(d || {}) } } catch (err) { return { ok: false, error: err.message } } })
ipcMain.handle('photoUpload:updateDestination', (e, { id, patch } = {}) => { try { return { ok: true, destination: photoUploader.updateDestination(id, patch || {}) } } catch (err) { return { ok: false, error: err.message } } })
ipcMain.handle('photoUpload:removeDestination', (e, id) => photoUploader.removeDestination(id))
ipcMain.handle('photoUpload:acceptRules', (e, id) => { try { return { ok: true, destination: photoUploader.acceptRules(id) } } catch (err) { return { ok: false, error: err.message } } })
ipcMain.handle('photoUpload:test', (e, id) => photoUploader.testDestination(id))
// Import the standalone uploader's destination (URL and ids only, never its key). Looks in that
// app's own data folder first, then asks for the file.
ipcMain.handle('photoUpload:import', async () => {
  let file = path.join(app.getPath('appData'), 'NekoSuneVR', 'VRCX Image Discord Uploader', 'settings.json')
  if (!fs.existsSync(file)) {
    const r = await dialog.showOpenDialog(mainWindow, { title: 'Choose the uploader’s settings.json', properties: ['openFile'], filters: [{ name: 'Uploader settings', extensions: ['json'] }] })
    if (r.canceled || !r.filePaths[0]) return { ok: false, cancelled: true }
    file = r.filePaths[0]
  }
  try {
    if ((await fs.promises.stat(file)).size > 20 * 1024 * 1024) throw new Error('That file is too large to be the uploader’s settings')
    return { ok: true, ...photoUploader.importDestination(await fs.promises.readFile(file, 'utf8')) }
  } catch (err) { return { ok: false, error: err.message } }
})
ipcMain.handle('photoUpload:checkPosted', async (e, files) => {
  const list = (Array.isArray(files) ? files : []).filter(f => typeof f === 'string' && /\.png$/i.test(f) && screenshotMetadata.isInPhotosDir(f))
  try { return { ok: true, ...(await photoUploader.checkPosted(list)) } } catch (err) { return { ok: false, posted: {}, errors: [], error: err.message } }
})
// Manual upload from the Screenshot Gallery — only files inside the VRChat photos folder.
ipcMain.handle('photoUpload:uploadFile', async (e, file) => {
  if (typeof file !== 'string' || !/\.png$/i.test(file) || !screenshotMetadata.isInPhotosDir(file)) return { ok: false, error: 'Only VRChat photos can be uploaded' }
  try { const entry = await photoUploader.uploadFile(file); return entry ? { ok: entry.success, entry, error: entry.error } : { ok: false, error: 'Nothing was uploaded' } } catch (err) { return { ok: false, error: err.message } }
})

// Screenshot metadata (VRCX-compatible world/instance/players embedded into new screenshots)
// Screenshot gallery: list photos with the metadata embedded in them (ours,
// VRCX's or VRChat's own XMP), thumbnails, open / show in folder. Paths from
// the renderer are only accepted inside the VRChat photos folder.
let screenshotCacheReady = false
function screenshotCache () {
  if (!screenshotCacheReady) { screenshotMetadata.setCacheFile(path.join(app.getPath('userData'), 'screenshot-meta-cache.json')); screenshotCacheReady = true }
}
ipcMain.handle('screenshots:list', async (e, opts = {}) => {
  screenshotCache()
  try {
    return { ok: true, ...(await screenshotMetadata.listScreenshots(opts, (done, total) => push('screenshots:progress', { done, total }))) }
  } catch (err) { return { ok: false, error: err.message } }
})
const thumbCache = new Map() // path|mtime -> dataURL
ipcMain.handle('screenshots:thumb', async (e, filePath, mtimeMs) => {
  if (!screenshotMetadata.isInPhotosDir(filePath)) return ''
  const key = `${filePath}|${mtimeMs}`
  if (thumbCache.has(key)) return thumbCache.get(key)
  try {
    const { nativeImage } = require('electron')
    const img = await nativeImage.createThumbnailFromPath(filePath, { width: 320, height: 180 })
    const url = img.isEmpty() ? '' : img.toDataURL()
    if (thumbCache.size > 400) thumbCache.clear()
    thumbCache.set(key, url)
    return url
  } catch (_) { return '' }
})
ipcMain.handle('screenshots:open', (e, filePath) => { if (screenshotMetadata.isInPhotosDir(filePath)) return shell.openPath(filePath); return 'Not a VRChat screenshot' })
ipcMain.handle('screenshots:reveal', (e, filePath) => { if (screenshotMetadata.isInPhotosDir(filePath)) shell.showItemInFolder(filePath); return true })
ipcMain.handle('screenshotMetadata:set', (e, enabled) => {
  settings.set('screenshotMetadata', !!enabled)
  if (enabled) screenshotMetadata.start(); else screenshotMetadata.stop()
  return true
})

/* ------------------------------------------------------------------ */
/* VRChat maintenance tools (external/file-based — no game injection)  */
/* ------------------------------------------------------------------ */
ipcMain.handle('vrctools:ytdlp', () => vrcTools.updateYtDlp())
ipcMain.handle('vrctools:cacheSize', () => vrcTools.cacheSize())
ipcMain.handle('vrctools:clearCache', () => vrcTools.clearCache())
ipcMain.handle('vrctools:openFolder', (e, which) => {
  const p = vrcTools.folderPath(which)
  if (p) shell.openPath(p)
  return p
})

// VRChat registry backup / restore (HKCU\Software\VRChat\VRChat only).
let vrcRegistry = null
function getVrcRegistry () {
  if (!vrcRegistry) {
    const { createVrcRegistry } = require('./modules/vrchat/tools/vrcRegistry')
    vrcRegistry = createVrcRegistry({
      dir: path.join(app.getPath('userData'), 'registry-backups'),
      isVrchatRunning: () => new Promise(resolve => {
        require('child_process').execFile('tasklist', ['/FI', 'IMAGENAME eq VRChat.exe', '/NH'], { windowsHide: true, timeout: 10000 },
          (err, out) => resolve(!err && /VRChat\.exe/i.test(out || '')))
      })
    })
  }
  return vrcRegistry
}
ipcMain.handle('vrcRegistry:list', () => ({ supported: getVrcRegistry().supported(), backups: getVrcRegistry().list() }))
ipcMain.handle('vrcRegistry:backup', () => getVrcRegistry().backup())
ipcMain.handle('vrcRegistry:restore', (e, name) => getVrcRegistry().restore(name))
ipcMain.handle('vrcRegistry:delete', (e, name) => getVrcRegistry().remove(name))
ipcMain.handle('vrcRegistry:openFolder', () => {
  const dir = getVrcRegistry().dir
  fs.mkdirSync(dir, { recursive: true })
  shell.openPath(dir)
  return dir
})

/* ------------------------------------------------------------------ */
/* Startup / auto-launch                                               */
/* ------------------------------------------------------------------ */
ipcMain.handle('app:setLaunchOnLogin', (e, enabled) => {
  try {
    app.setLoginItemSettings({ openAtLogin: !!enabled, args: [] })
  } catch (err) { console.warn('setLoginItemSettings failed:', err.message) }
  return true
})
ipcMain.handle('app:getLaunchOnLogin', () => {
  try { return app.getLoginItemSettings().openAtLogin } catch (_) { return false }
})

/* ------------------------------------------------------------------ */
/* VR gear battery                                                     */
/* ------------------------------------------------------------------ */
const lowBattery = createLowBatteryWatch()
ipcMain.handle('vr:start', () => {
  startVrBattery(s => {
    push('vr:update', s)
    if (!settings.get('vrBatteryWarn', true)) return
    for (const d of lowBattery.update(s.devices, Math.min(50, Math.max(5, Number(settings.get('vrBatteryLevel', 20)) || 20)) / 100)) {
      const name = { hmd: 'Headset', left: 'Left controller', right: 'Right controller', tracker: 'Tracker' }[d.role] || d.name || 'A VR device'
      Promise.resolve(vrNotify.notify('🔋 Low VR battery', `${name}: ${Math.round(d.battery * 100)}% left`, settings.get('tonNotifyMode', 'auto'))).catch(() => {})
    }
  })
  return true
})
ipcMain.handle('vr:stop', () => { stopVrBattery(); return true })

/* ------------------------------------------------------------------ */
/* Auto-AFK                                                            */
/* ------------------------------------------------------------------ */
ipcMain.handle('afk:start', (e, opts) => { startAfk(opts || {}, s => push('afk:update', s)); return true })
ipcMain.handle('afk:stop', () => { stopAfk(); return true })

/* ------------------------------------------------------------------ */
/* Community Ranks — KitsuNexus OG ranks (Veteran / Legend), opt-in  */
/* These are independent community ranks, NOT official VRChat ranks.   */
/* ------------------------------------------------------------------ */
const ranksCfg = () => settings.get('communityRanks', { enabled: false, ogMode: true })
// Sync the local user's facts from VRChat + history, then recompute their rank.
async function refreshSelfRank () {
  if (!ranks.isReady()) return null
  // syncSelf()'s returned user carries derived, not-persisted-as-columns stats (_activeYears,
  // _autoEvents from local history) — pass it straight into recompute() so those actually reach
  // collectStats(); recompute() re-fetching the user itself would silently lose them.
  let user = null
  try { user = await ranks.syncSelf() } catch (err) { console.warn('ranks sync:', err.message) }
  const payload = ranks.recompute(ranks.localNsaId(), { ogMode: ranksCfg().ogMode !== false, user })
  // Push to kitsunexus-server if paired — this is what backs the real cross-user leaderboard
  // and Discord Community Rank role sync there; a no-op (cloudSync.pushRank just errors
  // harmlessly) when not paired, same as the overlay push.
  if (payload && cloudSync.isPaired()) {
    cloudSync.pushRank(payload.rank.key, payload.score, payload.rank.tier).catch(() => {})
  }
  return payload
}
// Staff members of the paired server in your world: a point each, once a day.
const staffRecognition = require('./modules/ranks/staffRecognition').createStaffRecognition({
  request: met => cloudSync.staffRecognition(met),
  getWorld: () => getVrcWorld(),
  onPoints: (points, added) => {
    const changed = points !== settings.get('communityRanks.staffPoints', 0)
    if (changed) settings.set('communityRanks.staffPoints', points)
    ranks.setStaffPoints(points)
    if (added) push('ranks:staffMet', added)
    if (changed) refreshSelfRank().then(r => push('ranks:update', r)).catch(() => {})
  }
})
setInterval(() => { if (ranksCfg().enabled && cloudSync.isPaired()) staffRecognition.tick().catch(err => console.warn('staff recognition:', err.message)) }, 60000).unref()
// Ensure the store is up when the feature is toggled on at runtime (not just boot).
async function ensureRanksReady () {
  if (ranks.isReady()) return true
  if (!ranksCfg().enabled) return false
  return ranks.init(app.getPath('userData')).catch(() => false)
}

// Estimate a community rank from any user's VRChat trust tags + join date (pure;
// works even when the feature is off — the renderer decides whether to display it).
ipcMain.handle('ranks:estimate', (e, { tags, dateJoined } = {}) =>
  ranks.engine.estimateFromTags(tags || [], { ogMode: ranksCfg().ogMode !== false, joinYear: ranks.engine.joinYearOf(dateJoined) }))
ipcMain.handle('ranks:config', () => ranksCfg())
ipcMain.handle('ranks:setConfig', async (e, cfg = {}) => {
  const cur = ranksCfg()
  const next = { ...cur, ...cfg, enabled: !!(cfg.enabled ?? cur.enabled), ogMode: !!(cfg.ogMode ?? cur.ogMode) }
  settings.set('communityRanks', next)
  if (next.enabled) { await ensureRanksReady(); await refreshSelfRank(); push('ranks:update', ranks.getRank(ranks.localNsaId(), { ogMode: next.ogMode })) }
  return next
})
// Current stored rank for the local user (no recompute unless first run).
ipcMain.handle('ranks:get', async () => {
  if (!(await ensureRanksReady())) return { enabled: false }
  return ranks.getRank(ranks.localNsaId(), { ogMode: ranksCfg().ogMode !== false }) || { enabled: true, rank: null }
})
// Force a fresh sync + recompute (the "Refresh my rank" button).
ipcMain.handle('ranks:refresh', async () => {
  if (!(await ensureRanksReady())) return { enabled: false }
  const r = await refreshSelfRank()
  push('ranks:update', r)
  return r
})
// Server-side leaderboard when paired — the local one (modules/ranks/rankDb.js's leaderboard())
// can only ever have this one install's own single row, so it's not a real leaderboard at all
// once a server is available; falls back to that local-only list when not paired to one.
ipcMain.handle('ranks:leaderboard', async (e, limit) => {
  if (cloudSync.isPaired()) {
    const r = await cloudSync.getLeaderboard(limit)
    if (r.ok) return r.entries.map((row, i) => ({ position: i + 1, displayName: row.displayName, rank: row.rankKey, score: row.finalScore }))
  }
  if (!(await ensureRanksReady())) return []
  return ranks.leaderboard(limit)
})
// Log a contribution for the local user (enters as 'pending' until verified).
ipcMain.handle('ranks:contribution', async (e, { type, description, evidenceUrl } = {}) => {
  if (!(await ensureRanksReady())) return { ok: false, error: 'disabled' }
  const user = ranks.db.getUser(ranks.localNsaId()) || (await ranks.syncSelf())
  if (!user) return { ok: false, error: 'no user' }
  const points = require('./modules/ranks/rankApi').CONTRIB_POINTS[type]
  if (points == null) return { ok: false, error: 'unknown type' }
  const id = ranks.db.addContribution(user.id, { type, points, description, evidenceUrl, status: 'pending' })
  return { ok: true, id, status: 'pending', provisionalPoints: points }
})
ipcMain.handle('ranks:history', async () => {
  if (!(await ensureRanksReady())) return []
  const user = ranks.db.getUser(ranks.localNsaId())
  return user ? ranks.db.history(user.id, 50) : []
})
