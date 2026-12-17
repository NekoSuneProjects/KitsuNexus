// preload.js
// The main window's page runs without Node (contextIsolation on). It gets exactly two
// objects: window.electronAPI (fixed calls to the main process, below) and
// window.electronHost (modules/security/pageHost.js: OSC sockets, zoom, calculator).
// Never add a free-form channel, path or require() to either.
const { contextBridge, ipcRenderer, webFrame, webUtils } = require('electron')
const { createPageHost } = require('./modules/security/pageHost')

// Errors from timers and asynchronous UI handlers do not reach the Electron main process
// exception listeners, so they are written to disk without opening OS dialogs. The page
// reports its own (renderer.js); these two cover code running here in the preload.
const reportError = (kind, message) => ipcRenderer.send('diagnostic:rendererError', { kind: String(kind).slice(0, 40), message: String(message || '').slice(0, 2000) })
window.addEventListener('error', event => { if (event.error) reportError('preloadError', event.error.stack || event.error) })
window.addEventListener('unhandledrejection', event => reportError('preloadUnhandledRejection', event.reason?.stack || event.reason))

// The main process can't open VRChat's port a second time, so this window passes messages on
// while something there listens (osc.receiveThrough in oscModule.js).
{
  const osc = require('./modules/vrchat/osc/oscModule')
  let stop = null
  const relay = on => {
    if (on && !stop) stop = osc.addOscListener((address, args) => ipcRenderer.send('osc:relay', address, args))
    else if (!on && stop) { stop(); stop = null }
  }
  ipcRenderer.on('osc:relayWanted', (_event, on) => relay(on === true))
  ipcRenderer.invoke('osc:relayWanted').then(on => relay(on === true)).catch(() => {})
}

contextBridge.exposeInMainWorld('electronHost', createPageHost({ webFrame, webUtils }))
contextBridge.exposeInMainWorld('electronAPI', {
  reportRendererError: (kind, message) => reportError(kind === 'error' ? 'error' : 'unhandledRejection', message),
  avatarRelayStatus: () => ipcRenderer.invoke('avatarRelay:status'),
  testJoinAlert: () => ipcRenderer.invoke('join-alert:test'),
  testMassLeaveAlert: () => ipcRenderer.invoke('mass-leave:test'),
  // KitsuNexus safety alerts + Just B Club tags (modules/security/kitsunexusSafety.js)
  safetyStatus: () => ipcRenderer.invoke('safety:status'),
  safetyRefresh: () => ipcRenderer.invoke('safety:refresh'),
  safetyProfile: (userId, displayName) => ipcRenderer.invoke('safety:profile', { userId, displayName }),
  testSafetyAlert: () => ipcRenderer.invoke('safety:test'),
  // Optional avatar-ID uploader (modules/vrchat/avatars/avatarUploader.js)
  avatarUploadStatus: () => ipcRenderer.invoke('avatarUpload:status'),
  avatarUploadFlush: () => ipcRenderer.invoke('avatarUpload:flush'),
  // generic
  getSetting: (key, def) => ipcRenderer.invoke('getSetting', key, def),
  saveSetting: (key, value) => ipcRenderer.invoke('saveSetting', key, value),
  addonsList: () => ipcRenderer.invoke('addons:list'),
  addonsLook: () => ipcRenderer.send('addons:look'),
  addonsShow: (id, bounds, look) => ipcRenderer.send('addons:show', id, bounds, look),
  chatState: () => ipcRenderer.invoke('chat:state'),
  chatJoin: on => ipcRenderer.invoke('chat:join', on),
  chatRequest: (op, data) => ipcRenderer.invoke('chat:request', op, data),
  chatMyWorld: () => ipcRenderer.invoke('chat:myWorld'),
  chatLinkVrchat: on => ipcRenderer.invoke('chat:linkVrchat', on),
  chatPing: (title, body) => ipcRenderer.invoke('chat:ping', title, body),
  chatFindFriends: () => ipcRenderer.invoke('chat:findFriends'),
  chatSavePicture: (url, name) => ipcRenderer.invoke('chat:savePicture', url, name),
  boosterStatus: (force = false) => ipcRenderer.invoke('booster:status', force),
  boosterOpenAccount: () => ipcRenderer.invoke('booster:openAccount'),
  getOscPort: () => ipcRenderer.invoke('getOscPort'),
  updateOscPort: port => ipcRenderer.send('updateOscPort', port),
  updateOscTargets: targets => ipcRenderer.send('updateOscTargets', targets),
  setOscReceiveNetwork: mode => ipcRenderer.invoke('osc:setReceiveNetwork', mode),

  // now playing / overlay (overlay page itself is hosted by kitsunexus-server — see cloudSyncOverlayUrl below)
  getNowPlaying: () => ipcRenderer.invoke('getNowPlaying'),
  nowPlayingSpotifyLive: () => ipcRenderer.invoke('nowPlaying:spotifyLive'),
  nowPlayingSources: () => ipcRenderer.invoke('nowPlaying:sources'),
  nowPlayingSetSource: value => ipcRenderer.invoke('nowPlaying:setSource', value),

  // component + network stats
  statsStart: ms => ipcRenderer.invoke('stats:start', ms),
  statsStop: () => ipcRenderer.invoke('stats:stop'),
  netStart: opts => ipcRenderer.invoke('net:start', opts),
  netStop: () => ipcRenderer.invoke('net:stop'),

  // heart rate (Pulsoid, HypeRate, or generic local device bridge)
  hrStart: cfg => ipcRenderer.invoke('hr:start', cfg),
  hrStop: () => ipcRenderer.invoke('hr:stop'),
  hrSessions: () => ipcRenderer.invoke('hr:sessions'),
  hrClearSessions: () => ipcRenderer.invoke('hr:clearSessions'),
  hrPulsoidAuthorize: () => ipcRenderer.invoke('hr:pulsoidAuthorize'),
  hrPulsoidKeys: () => ipcRenderer.invoke('hr:pulsoidKeys'),
  hrBleSelect: deviceId => ipcRenderer.invoke('hr:bleSelect', deviceId),
  hrBleCancel: () => ipcRenderer.invoke('hr:bleCancel'),
  hrBlePrepareReconnect: target => ipcRenderer.send('hr:blePrepareReconnect', target),
  hrBleCached: () => ipcRenderer.invoke('hr:bleCached'),
  hrBleDebug: (eventName, details) => ipcRenderer.invoke('hr:bleDebug', eventName, details),
  hrBleOpenDebug: () => ipcRenderer.invoke('hr:bleOpenDebug'),
  hrBlePairingResponse: response => ipcRenderer.invoke('hr:blePairingResponse', response),
  hrBleReading: (bpm, measuredAt) => ipcRenderer.invoke('hr:bleReading', bpm, measuredAt),

  // NekoAvatarLocker ownership vault + VRChat OSC feature gates
  lockerGetState: () => ipcRenderer.invoke('locker:getState'),
  lockerImportOwnership: () => ipcRenderer.invoke('locker:importOwnership'),
  lockerExportOwnership: avatarId => ipcRenderer.invoke('locker:exportOwnership', avatarId),
  lockerSignOwnershipTemplate: () => ipcRenderer.invoke('locker:signOwnershipTemplate'),
  lockerSetUnlock: (avatarId, mode, groupIds) => ipcRenderer.invoke('locker:setUnlock', avatarId, mode, groupIds),
  lockerUpdateOscSettings: settings => ipcRenderer.invoke('locker:updateOscSettings', settings),
  lockerResetVault: () => ipcRenderer.invoke('locker:resetVault'),
  lockerLegacyStatus: () => ipcRenderer.invoke('locker:legacyStatus'),
  lockerImportLegacyVault: () => ipcRenderer.invoke('locker:importLegacyVault'),
  lockerOpenUserData: () => ipcRenderer.invoke('locker:openUserData'),

  // OSC companion integrations
  oscAppsRuskGet: () => ipcRenderer.invoke('oscApps:ruskGet'),
  oscAppsRuskStart: options => ipcRenderer.invoke('oscApps:ruskStart', options),
  oscAppsRuskStop: () => ipcRenderer.invoke('oscApps:ruskStop'),
  oscAppsTwitchInteractiveGet: () => ipcRenderer.invoke('oscApps:twitchInteractiveGet'),
  oscAppsTwitchInteractiveStart: options => ipcRenderer.invoke('oscApps:twitchInteractiveStart', options),
  oscAppsTwitchInteractiveStop: () => ipcRenderer.invoke('oscApps:twitchInteractiveStop'),
  oscAppsRecognizeSong: request => ipcRenderer.invoke('oscApps:recognizeSong', request),
  oscAppsRecognitionProviders: () => ipcRenderer.invoke('oscApps:recognitionProviders'),
  oscAppsCaptureSources: () => ipcRenderer.invoke('oscApps:captureSources'),
  oscAppsSelectCaptureSource: sourceId => ipcRenderer.invoke('oscApps:selectCaptureSource', sourceId),

  // window activity
  windowStart: () => ipcRenderer.invoke('window:start'),
  windowStop: () => ipcRenderer.invoke('window:stop'),

  // ToNSaveManager (Terrors of Nowhere)
  tonStart: opts => ipcRenderer.invoke('ton:start', opts),
  tonStop: () => ipcRenderer.invoke('ton:stop'),
  tonGet: () => ipcRenderer.invoke('ton:get'),
  tonOscGet: () => ipcRenderer.invoke('tonOsc:get'),
  tonOscSet: on => ipcRenderer.invoke('tonOsc:set', on),
  tonOscResync: () => ipcRenderer.invoke('tonOsc:resync'),
  tonOscRaw: () => ipcRenderer.invoke('tonOsc:raw'),
  tonHistory: limit => ipcRenderer.invoke('ton:history', limit),
  tonData: () => ipcRenderer.invoke('ton:data'),
  tonDataRefresh: () => ipcRenderer.invoke('ton:dataRefresh'),
  tonSeen: () => ipcRenderer.invoke('ton:seen'),
  tonExport: () => ipcRenderer.invoke('ton:export'),
  tonImport: () => ipcRenderer.invoke('ton:import'),
  tonUnlocks: () => ipcRenderer.invoke('ton:unlocks'),
  tonToggleUnlock: (category, key) => ipcRenderer.invoke('ton:toggleUnlock', { category, key }),
  tonSaves: () => ipcRenderer.invoke('ton:saves'),
  tonSaveCode: ts => ipcRenderer.invoke('ton:saveCode', ts),
  tonSavesClear: () => ipcRenderer.invoke('ton:savesClear'),
  tonResetAll: opts => ipcRenderer.invoke('ton:resetAll', opts),
  tonSaveImport: code => ipcRenderer.invoke('ton:saveImport', code),
  tonDecodeUnlocks: arg => ipcRenderer.invoke('ton:decodeUnlocks', arg),
  tonApplyUnlocks: arg => ipcRenderer.invoke('ton:applyUnlocks', arg),
  clipboardWriteImage: dataUrl => ipcRenderer.invoke('app:clipboardImage', dataUrl),
  clipboardWrite: text => ipcRenderer.invoke('app:clipboard', text),
  openExternal: url => ipcRenderer.invoke('app:openExternal', url),
  updateCheck: opts => ipcRenderer.invoke('update:check', opts),
  discordAppId: () => ipcRenderer.invoke('discord:appId'),
  updateStart: opts => ipcRenderer.invoke('update:startUpdate', opts),
  hudShow: options => ipcRenderer.invoke('hud:show', options),
  hudHide: () => ipcRenderer.invoke('hud:hide'),
  hudMoveToDisplay: index => ipcRenderer.invoke('hud:moveToDisplay', index),
  hudDisplays: () => ipcRenderer.invoke('hud:displays'),
  hudConfigure: options => ipcRenderer.invoke('hud:config', options),
  hudEdit: () => ipcRenderer.invoke('hud:edit'),
  hudSettings: () => ipcRenderer.invoke('hud:settings'),
  hudSetHotkey: (action, keys) => ipcRenderer.invoke('hud:setHotkey', { action, keys }),
  hudResetHotkeys: () => ipcRenderer.invoke('hud:resetHotkeys'),
  hudSetWidget: (widget, options) => ipcRenderer.invoke('hud:setWidget', { ...options, widget }),
  hudStatus: () => ipcRenderer.invoke('hud:status'),
  hudExportWorld: format => ipcRenderer.invoke('hud:exportWorld', format),
  vrOverlayIsAvailable: () => ipcRenderer.invoke('vrOverlay:isAvailable'),
  vrOverlayStart: () => ipcRenderer.invoke('vrOverlay:start'),
  vrOverlayStop: () => ipcRenderer.invoke('vrOverlay:stop'),
  vrOverlayLayout: request => ipcRenderer.invoke('vrOverlay:layout', request),
  vrOverlayResetPlayspace: () => ipcRenderer.invoke('vrOverlay:resetPlayspace'),
  vrOverlayIsRunning: () => ipcRenderer.invoke('vrOverlay:isRunning'),
  appVersion: () => ipcRenderer.invoke('app:version'),
  // Windows' own current UTC offset (see modules/time/clockSync.js)
  timeOsClock: () => ipcRenderer.invoke('time:osClock'),
  timeRefresh: () => ipcRenderer.invoke('time:refresh'),
  appContributors: () => ipcRenderer.invoke('app:contributors'),
  appCollaborations: () => ipcRenderer.invoke('app:collaborations'),
  appSupporters: () => ipcRenderer.invoke('app:supporters'),

  // Manage the ToNSaveManager app (download/run/stop/update)
  tonMgrStatus: () => ipcRenderer.invoke('tonmgr:status'),
  tonMgrInstall: () => ipcRenderer.invoke('tonmgr:install'),
  tonMgrUpdate: () => ipcRenderer.invoke('tonmgr:update'),
  tonMgrStart: () => ipcRenderer.invoke('tonmgr:start'),
  tonMgrStop: () => ipcRenderer.invoke('tonmgr:stop'),
  tonMgrSetAuto: on => ipcRenderer.invoke('tonmgr:setAuto', on),
  tonMgrGetAuto: () => ipcRenderer.invoke('tonmgr:getAuto'),

  // ToN VR/desktop alerts
  tonNotifyGet: () => ipcRenderer.invoke('tonNotify:get'),
  tonNotifySet: cfg => ipcRenderer.invoke('tonNotify:set', cfg),
  tonNotifyTest: () => ipcRenderer.invoke('tonNotify:test'),
  tonNotifyDetect: () => ipcRenderer.invoke('tonNotify:detect'),

  // tiktok
  tiktokConnect: (user, signApiKey) => ipcRenderer.invoke('tiktok:connect', { username: user, signApiKey }),
  tiktokDisconnect: () => ipcRenderer.invoke('tiktok:disconnect'),
  tiktokFollowersStart: user => ipcRenderer.invoke('tiktok:followers:start', user),
  tiktokFollowersStop: () => ipcRenderer.invoke('tiktok:followers:stop'),
  tiktokVoices: () => ipcRenderer.invoke('tiktok:voices'),
  tiktokTts: (text, voice) => ipcRenderer.invoke('tiktok:tts', { text, voice }),

  // twitch
  twitchStart: cfg => ipcRenderer.invoke('twitch:start', cfg),
  twitchStop: () => ipcRenderer.invoke('twitch:stop'),

  // kick
  kickStart: slug => ipcRenderer.invoke('kick:start', slug),
  kickStop: () => ipcRenderer.invoke('kick:stop'),

  // shared OAuth providers
  oauthTwitchLogin: (clientId, clientSecret, scopes) => ipcRenderer.invoke('oauth:twitchLogin', { clientId, clientSecret, scopes }),
  oauthTwitchRedirect: () => ipcRenderer.invoke('oauth:twitchRedirect'),

  // ai
  aiRewrite: opts => ipcRenderer.invoke('ai:rewrite', opts),
  aiProviders: () => ipcRenderer.invoke('ai:providers'),
  aiListModels: cfg => ipcRenderer.invoke('ai:listModels', cfg),
  aiTest: cfg => ipcRenderer.invoke('ai:test', cfg),
  aiTiers: () => ipcRenderer.invoke('ai:tiers'),

  // avatar scaling hotkeys (global keyboard hook lives in main)
  pttSetKey: vk => ipcRenderer.invoke('ptt:setKey', vk),
  avatarScalingRecordKey: () => ipcRenderer.invoke('avatarScaling:recordKey'),
  avatarScalingSetHotkeys: keys => ipcRenderer.invoke('avatarScaling:setHotkeys', keys),
  avatarScalingClearHotkeys: () => ipcRenderer.invoke('avatarScaling:clearHotkeys'),

  // translator
  translate: opts => ipcRenderer.invoke('translate:run', opts).then(r => { if (r && r.__error) throw new Error(r.__error); return r }),
  translateTiers: () => ipcRenderer.invoke('translate:tiers'),
  hudTranslation: t => ipcRenderer.invoke('hud:translation', t),
  ocrRecognize: (lang, image) => ipcRenderer.invoke('ocr:recognize', { lang, image }),
  // Hand frame (VR): result cards, Ask AI with the picture, desktop test capture
  handsFrameSave: (folder, name, png) => ipcRenderer.invoke('handsFrame:save', { folder, name, png }),
  handsFrameResult: card => ipcRenderer.invoke('handsFrame:result', card),
  handsFrameAskAi: (image, question) => ipcRenderer.invoke('handsFrame:askAi', { image, question }),
  handsFrameTest: mode => ipcRenderer.invoke('handsFrame:test', mode),
  translateOverlayShow: payload => ipcRenderer.invoke('translateOverlay:show', payload),
  translateOverlayHide: () => ipcRenderer.invoke('translateOverlay:hide'),
  hudGift: g => ipcRenderer.invoke('hud:gift', g),
  ocrOwnWindowRects: (frameWidth, frameHeight) => ipcRenderer.invoke('ocr:ownWindowRects', { frameWidth, frameHeight }),
  ocrGameRect: (frameWidth, frameHeight) => ipcRenderer.invoke('ocr:gameRect', { frameWidth, frameHeight }),
  translateProviders: () => ipcRenderer.invoke('translate:providers'),

  // i18n
  i18nLanguages: () => ipcRenderer.invoke('i18n:languages'),
  i18nStrings: lang => ipcRenderer.invoke('i18n:strings', lang),
  i18nPhrases: lang => ipcRenderer.invoke('i18n:phrases', lang),

  // text-to-speech
  ttsSpeak: opts => ipcRenderer.invoke('tts:speak', opts),
  ttsStreamElementsVoices: () => ipcRenderer.invoke('tts:streamElementsVoices'),
  ttsXttsSpeakers: endpoint => ipcRenderer.invoke('tts:xttsSpeakers', endpoint),
  ttsVoiceStudioLists: (endpoint, apiKey) => ipcRenderer.invoke('tts:voiceStudioLists', { endpoint, apiKey }),
  ttsEdgeVoices: (endpoint, apiKey) => ipcRenderer.invoke('tts:edgeVoices', { endpoint, apiKey }),
  rvcModels: endpoint => ipcRenderer.invoke('rvc:models', endpoint),
  rvcConvert: opts => ipcRenderer.invoke('rvc:convert', opts),
  ttsProviders: () => ipcRenderer.invoke('tts:providers'),
  ttsSapiVoices: () => ipcRenderer.invoke('tts:sapiVoices'),

  // speech-to-text
  sttTranscribeCloud: opts => ipcRenderer.invoke('stt:transcribeCloud', opts),
  sttTranscribeLocal: opts => ipcRenderer.invoke('stt:transcribeLocal', opts),
  sttCloudProviders: () => ipcRenderer.invoke('stt:cloudProviders'),
  sttLocalModels: () => ipcRenderer.invoke('stt:localModels'),

  // voice assistant
  assistantInterpret: opts => ipcRenderer.invoke('assistant:interpret', opts),
  assistantUploadClip: opts => ipcRenderer.invoke('assistant:uploadClip', opts),
  assistantSaveClip: opts => ipcRenderer.invoke('assistant:saveClip', opts),
  assistantSummarizeSearch: opts => ipcRenderer.invoke('assistant:summarizeSearch', opts),
  assistantSearchWeb: opts => ipcRenderer.invoke('assistant:searchWeb', opts),

  // discord
  discordStart: cfg => ipcRenderer.invoke('discord:start', cfg),
  discordStop: () => ipcRenderer.invoke('discord:stop'),
  discordActivity: a => ipcRenderer.invoke('discord:activity', a),
  discordVrc: ctx => ipcRenderer.invoke('discord:vrc', ctx),
  discordLive: ctx => ipcRenderer.invoke('discord:live', ctx),

  // discord identity login (official bot + Activity status push)
  discordIdentityLogin: () => ipcRenderer.invoke('oauth:discordLogin'),
  discordIdentityLogout: () => ipcRenderer.invoke('oauth:discordLogout'),
  discordIdentityStatus: () => ipcRenderer.invoke('oauth:discordLoginStatus'),

  // vrchat world
  vrcGet: () => ipcRenderer.invoke('vrc:get'),

  // vrchat account (auto status)
  vrchatLogin: (username, password) => ipcRenderer.invoke('vrchat:login', { username, password }),
  vrchatVerify2fa: (code, method) => ipcRenderer.invoke('vrchat:verify2fa', { code, method }),
  vrchatStatus: () => ipcRenderer.invoke('vrchat:status'),
  vrchatIsLoggedIn: () => ipcRenderer.invoke('vrchat:isLoggedIn'),
  vrchatLogout: () => ipcRenderer.invoke('vrchat:logout'),
  vrchatAutoStatus: on => ipcRenderer.invoke('vrchat:autostatus', on),
  vrchatFriends: () => ipcRenderer.invoke('vrchat:friends'),
  vrchatAllFriends: () => ipcRenderer.invoke('vrchat:allFriends'),
  vrchatGroups: () => ipcRenderer.invoke('vrchat:groups'),
  vrchatGroupEvents: groupId => ipcRenderer.invoke('vrchat:groupEvents', groupId),
  vrchatNotifications: () => ipcRenderer.invoke('vrchat:notifications'),
  vrchatAcceptFriend: id => ipcRenderer.invoke('vrchat:acceptFriend', id),
  vrchatUser: id => ipcRenderer.invoke('vrchat:user', id),
  vrchatUsersBasic: ids => ipcRenderer.invoke('vrchat:usersBasic', ids),
  vrchatFriendRequest: id => ipcRenderer.invoke('vrchat:friendRequest', id),
  vrchatRequestInvite: (id, slot) => ipcRenderer.invoke('vrchat:requestInvite', { id, slot }),
  vrchatUnfriend: id => ipcRenderer.invoke('vrchat:unfriend', id),
  vrchatInvite: (id, instanceId, slot) => ipcRenderer.invoke('vrchat:invite', { id, instanceId, slot }),
  vrchatUserGroups: id => ipcRenderer.invoke('vrchat:userGroups', id),
  vrchatUserWorlds: id => ipcRenderer.invoke('vrchat:userWorlds', id),
  vrchatMutuals: id => ipcRenderer.invoke('vrchat:mutuals', id),
  vrchatFavWorlds: () => ipcRenderer.invoke('vrchat:favWorlds'),
  vrchatFavGroups: type => ipcRenderer.invoke('vrchat:favGroups', type),
  vrchatBoop: (id, emojiId) => ipcRenderer.invoke('vrchat:boop', { id, emojiId }),
  vrchatMyAvatars: () => ipcRenderer.invoke('vrchat:myAvatars'),
  vrchatMyWorlds: () => ipcRenderer.invoke('vrchat:myWorlds'),
  vrchatAddFav: (type, id) => ipcRenderer.invoke('vrchat:addFav', { type, id }),
  vrchatRemoveFav: id => ipcRenderer.invoke('vrchat:removeFav', id),
  vrchatSearchUsers: q => ipcRenderer.invoke('vrchat:searchUsers', q),
  vrchatSearchWorlds: q => ipcRenderer.invoke('vrchat:searchWorlds', q),
  vrchatSearchGroups: q => ipcRenderer.invoke('vrchat:searchGroups', q),
  vrchatWorld: id => ipcRenderer.invoke('vrchat:world', id),
  vrchatWorldName: id => ipcRenderer.invoke('vrchat:worldName', id),
  vrchatGroup: id => ipcRenderer.invoke('vrchat:group', id),
  vrchatUpdateProfile: fields => ipcRenderer.invoke('vrchat:updateProfile', fields),
  vrchatOwnProfile: () => ipcRenderer.invoke('vrchat:ownProfile'),
  vrchatImageChoose: target => ipcRenderer.invoke('vrchat:imageChoose', target),
  vrchatImageApply: token => ipcRenderer.invoke('vrchat:imageApply', token),
  vrchatImageDiscard: token => ipcRenderer.invoke('vrchat:imageDiscard', token),
  vrchatSelectAvatar: id => ipcRenderer.invoke('vrchat:selectAvatar', id),
  vrchatDeleteAvatar: id => ipcRenderer.invoke('vrchat:deleteAvatar', id),
  vrchatCreateInstance: (worldId, access, region) => ipcRenderer.invoke('vrchat:createInstance', { worldId, access, region }),
  vrchatInviteSelf: location => ipcRenderer.invoke('vrchat:inviteSelf', location),
  vrchatCreateGroupInstance: (worldId, groupId, access, region) => ipcRenderer.invoke('vrchat:createGroupInstance', { worldId, groupId, access, region }),
  vrchatGroupInvite: (groupId, userId) => ipcRenderer.invoke('vrchat:groupInvite', { groupId, userId }),
  vrchatSetNote: (userId, note) => ipcRenderer.invoke('vrchat:setNote', { userId, note }),
  vrchatModerate: (userId, type) => ipcRenderer.invoke('vrchat:moderate', { userId, type }),
  vrchatUnmoderate: (userId, type) => ipcRenderer.invoke('vrchat:unmoderate', { userId, type }),
  vrchatFavFriendIds: () => ipcRenderer.invoke('vrchat:favFriendIds'),
  vrchatFavAvatars: () => ipcRenderer.invoke('vrchat:favAvatars'),
  localFavList: opts => ipcRenderer.invoke('localfav:list', opts),
  localFavAdd: entry => ipcRenderer.invoke('localfav:add', entry),
  localFavUpdate: (id, fields) => ipcRenderer.invoke('localfav:update', { id, ...fields }),
  localFavRemove: id => ipcRenderer.invoke('localfav:remove', id),
  localFavIsFavorited: (type, vrchatId) => ipcRenderer.invoke('localfav:isFavorited', { type, vrchatId }),
  localFavGetPath: () => ipcRenderer.invoke('localfav:getPath'),
  localFavExport: () => ipcRenderer.invoke('localfav:export'),
  localFavImportIds: (text, collection, avatars) => ipcRenderer.invoke('localfav:importIds', { text, collection, avatars }),
  localFavCheck: remove => ipcRenderer.invoke('localfav:check', remove),
  localFavImport: () => ipcRenderer.invoke('localfav:import'),
  localFavImportVrcx: () => ipcRenderer.invoke('localfav:importVrcx'),
  localFavChoosePath: () => ipcRenderer.invoke('localfav:choosePath'),
  cloudSyncStatus: () => ipcRenderer.invoke('cloudsync:status'),
  cloudSyncStartPairing: (baseUrl, deviceName) => ipcRenderer.invoke('cloudsync:startPairing', { baseUrl, deviceName }),
  cloudSyncPollPairing: () => ipcRenderer.invoke('cloudsync:pollPairing'),
  cloudSyncDisconnect: () => ipcRenderer.invoke('cloudsync:disconnect'),
  cloudSyncSetEnabled: enabled => ipcRenderer.invoke('cloudsync:setEnabled', enabled),
  cloudSyncNow: () => ipcRenderer.invoke('cloudsync:syncNow'),
  cloudSyncSetHistoryEnabled: enabled => ipcRenderer.invoke('cloudsync:setHistoryEnabled', enabled),
  tonCloudStatus: () => ipcRenderer.invoke('tonCloud:status'),
  tonCloudSetEnabled: on => ipcRenderer.invoke('tonCloud:setEnabled', on),
  tonCloudSync: () => ipcRenderer.invoke('tonCloud:sync'),
  tonCloudRestore: () => ipcRenderer.invoke('tonCloud:restore'),
  cloudSyncHistoryNow: () => ipcRenderer.invoke('cloudsync:syncHistoryNow'),
  cloudSyncIsOwner: () => ipcRenderer.invoke('cloudsync:isOwner'),
  cloudSyncRefreshMe: () => ipcRenderer.invoke('cloudsync:refreshMe'),
  cloudSyncTwitchCredentials: () => ipcRenderer.invoke('cloudsync:twitchCredentials'),
  cloudSyncTwitchUnlink: () => ipcRenderer.invoke('cloudsync:twitchUnlink'),
  cloudSyncOverlayUrl: () => ipcRenderer.invoke('cloudsync:overlayUrl'),
  vrchatMessages: type => ipcRenderer.invoke('vrchat:messages', type),
  vrchatUpdateMessage: (type, slot, message) => ipcRenderer.invoke('vrchat:updateMessage', { type, slot, message }),
  vrchatGroupGalleries: id => ipcRenderer.invoke('vrchat:groupGalleries', id),
  vrchatGroupGalleryImages: (groupId, galleryId) => ipcRenderer.invoke('vrchat:groupGalleryImages', { groupId, galleryId }),
  vrchatGroupPosts: id => ipcRenderer.invoke('vrchat:groupPosts', id),
  vrchatAvatar: id => ipcRenderer.invoke('vrchat:avatar', id),
  vrchatAccounts: () => ipcRenderer.invoke('vrchat:accounts'),
  vrchatAccountSave: () => ipcRenderer.invoke('vrchat:accountSave'),
  vrchatAccountAdd: () => ipcRenderer.invoke('vrchat:accountAdd'),
  vrchatAccountForget: id => ipcRenderer.invoke('vrchat:accountForget', id),
  vrchatAccountSwitch: id => ipcRenderer.invoke('vrchat:accountSwitch', id),
  vrchatGroupAccess: id => ipcRenderer.invoke('vrchat:groupAccess', id),
  vrchatGroupModList: (groupId, what, offset) => ipcRenderer.invoke('vrchat:groupModList', { groupId, what, offset }),
  vrchatGroupModAct: request => ipcRenderer.invoke('vrchat:groupModAct', request),
  vrchatGroupModStop: () => ipcRenderer.invoke('vrchat:groupModStop'),
  vrchatGroupMembers: id => ipcRenderer.invoke('vrchat:groupMembers', id),
  vrchatGroupRoles: id => ipcRenderer.invoke('vrchat:groupRoles', id),
  vrchatModerations: () => ipcRenderer.invoke('vrchat:moderations'),
  vrchatInventory: tag => ipcRenderer.invoke('vrchat:inventory', tag),
  vrchatPrints: () => ipcRenderer.invoke('vrchat:prints'),
  vrchatImage: url => ipcRenderer.invoke('vrchat:image', url),
  avatarsSearch: (sources, query, page) => ipcRenderer.invoke('avatars:search', { sources, query, page }),
  avatarsSources: () => ipcRenderer.invoke('avatars:sources'),
  avatarsAddSource: url => ipcRenderer.invoke('avatars:addSource', url),
  avatarsRemoveSource: id => ipcRenderer.invoke('avatars:removeSource', id),
  setAutoRejoin: on => ipcRenderer.invoke('app:setAutoRejoin', on),
  pawprintsList: () => ipcRenderer.invoke('pawprints:list'),
  pawprintsClear: () => ipcRenderer.invoke('pawprints:clear'),

  // history / game-log
  historyList: opts => ipcRenderer.invoke('history:list', opts),
  historyKeepDays: days => ipcRenderer.invoke('history:keepDays', days),
  historyClear: () => ipcRenderer.invoke('history:clear'),
  historyLog: ev => ipcRenderer.invoke('history:log', ev),
  historyImportVrcx: p => ipcRenderer.invoke('history:importVrcx', p),
  // live friend feed
  feedList: opts => ipcRenderer.invoke('feed:list', opts),
  feedClear: () => ipcRenderer.invoke('feed:clear'),
  feedPipelineStatus: () => ipcRenderer.invoke('feed:pipelineStatus'),
  // face & hand tracking
  trackingStatus: () => ipcRenderer.invoke('tracking:status'),
  trackingStart: () => ipcRenderer.invoke('tracking:start'),
  trackingStop: () => ipcRenderer.invoke('tracking:stop'),
  trackingConfig: patch => ipcRenderer.invoke('tracking:config', patch),
  trackingCamera: patch => ipcRenderer.invoke('tracking:camera', patch),
  trackingPreview: on => ipcRenderer.invoke('tracking:preview', on),
  trackingCalibrate: seconds => ipcRenderer.invoke('tracking:calibrate', seconds),
  oscParamsWatch: on => ipcRenderer.invoke('oscParams:watch', on),
  oscParamsList: () => ipcRenderer.invoke('oscParams:list'),
  oscParamsSet: (address, value) => ipcRenderer.invoke('oscParams:set', address, value),
  trackingShapes: () => ipcRenderer.invoke('tracking:shapes'),
  trackingCalibrateShape: (name, what) => ipcRenderer.invoke('tracking:calibrateShape', name, what),
  trackingResetCalibration: () => ipcRenderer.invoke('tracking:resetCalibration'),
  trackingReloadAvatar: () => ipcRenderer.invoke('tracking:reloadAvatar'),
  trackingOpenUnityTool: () => ipcRenderer.invoke('tracking:openUnityTool'),
  trackingDownloadModel: kind => ipcRenderer.invoke('tracking:downloadModel', kind),
  trackingImportModel: kind => ipcRenderer.invoke('tracking:importModel', kind),
  // VRChat server status
  vrcServerStatusGet: () => ipcRenderer.invoke('vrcServerStatus:get'),
  vrcServerStatusRefresh: () => ipcRenderer.invoke('vrcServerStatus:refresh'),
  // auto-launch apps with VRChat
  autoLaunchList: () => ipcRenderer.invoke('autolaunch:list'),
  autoLaunchAdd: () => ipcRenderer.invoke('autolaunch:add'),
  autoLaunchUpdate: (id, patch) => ipcRenderer.invoke('autolaunch:update', id, patch),
  autoLaunchRemove: id => ipcRenderer.invoke('autolaunch:remove', id),
  autoLaunchTest: id => ipcRenderer.invoke('autolaunch:test', id),
  // instance history / players met
  instancesList: opts => ipcRenderer.invoke('instances:list', opts),
  instanceTimeline: id => ipcRenderer.invoke('instances:timeline', id),
  historyUserId: (name, at) => ipcRenderer.invoke('history:userIdForName', name, at),
  playersMet: opts => ipcRenderer.invoke('instances:playersMet', opts),

  // notifications (cached)
  notifList: () => ipcRenderer.invoke('notif:list'),
  notifDismiss: id => ipcRenderer.invoke('notif:dismiss', id),
  notifAccept: id => ipcRenderer.invoke('notif:accept', id),
  notifClear: () => ipcRenderer.invoke('notif:clear'),
  notifUnreadCount: () => ipcRenderer.invoke('notif:unreadCount'),
  notifMarkAllRead: () => ipcRenderer.invoke('notif:markAllRead'),

  // auto-greeter
  greeterSet: cfg => ipcRenderer.invoke('greeter:set', cfg),

  // photo relay
  // LibreHardwareMonitor helper for CPU temperatures (modules/stats/hardwareMonitor.js)
  hwmonStatus: () => ipcRenderer.invoke('hwmon:status'),
  hwmonInstall: () => ipcRenderer.invoke('hwmon:install'),
  hwmonStart: () => ipcRenderer.invoke('hwmon:start'),
  hwmonStop: () => ipcRenderer.invoke('hwmon:stop'),
  hwmonRestartElevated: () => ipcRenderer.invoke('hwmon:restartElevated'),
  hwmonSetAutoStart: on => ipcRenderer.invoke('hwmon:setAutoStart', on),
  // Photo auto-upload (modules/integrations/media/photoUploader.js). Keys go in, never come back out.
  photoUploadState: () => ipcRenderer.invoke('photoUpload:state'),
  photoUploadSetOptions: o => ipcRenderer.invoke('photoUpload:setOptions', o),
  photoUploadAddDestination: d => ipcRenderer.invoke('photoUpload:addDestination', d),
  photoUploadUpdateDestination: (id, patch) => ipcRenderer.invoke('photoUpload:updateDestination', { id, patch }),
  photoUploadRemoveDestination: id => ipcRenderer.invoke('photoUpload:removeDestination', id),
  photoUploadAcceptRules: id => ipcRenderer.invoke('photoUpload:acceptRules', id),
  photoUploadTest: id => ipcRenderer.invoke('photoUpload:test', id),
  photoUploadImport: () => ipcRenderer.invoke('photoUpload:import'),
  photoUploadCheckPosted: files => ipcRenderer.invoke('photoUpload:checkPosted', files),
  photoUploadFile: file => ipcRenderer.invoke('photoUpload:uploadFile', file),
  screenshotMetadataSet: enabled => ipcRenderer.invoke('screenshotMetadata:set', enabled),
  screenshotsList: opts => ipcRenderer.invoke('screenshots:list', opts),
  screenshotsThumb: (p, mtimeMs) => ipcRenderer.invoke('screenshots:thumb', p, mtimeMs),
  screenshotsOpen: p => ipcRenderer.invoke('screenshots:open', p),
  screenshotsReveal: p => ipcRenderer.invoke('screenshots:reveal', p),
  launchVRChat: () => ipcRenderer.invoke('app:launchVRChat'),
  mediaPhotos: () => ipcRenderer.invoke('media:photos'),
  mediaOpen: p => ipcRenderer.invoke('media:open', p),
  vrchatOnline: () => ipcRenderer.invoke('vrchat:online'),
  vrchatApiStats: () => ipcRenderer.invoke('vrchat:apiStats'),
  vrchatNews: () => ipcRenderer.invoke('vrchat:news'),
  appsLaunch: (paths, withVrchat) => ipcRenderer.invoke('apps:launch', { paths, withVrchat }),
  quickLaunchResolveExe: () => ipcRenderer.invoke('quickLaunch:resolveExe'),
  quickLaunchBrowseExe: () => ipcRenderer.invoke('quickLaunch:browseExe'),
  quickLaunchLaunch: (profile, instanceInfo) => ipcRenderer.invoke('quickLaunch:launch', { profile, instanceInfo }),
  quickLaunchLaunchAll: (profiles, instanceInfo) => ipcRenderer.invoke('quickLaunch:launchAll', { profiles, instanceInfo }),
  quickLaunchTile: () => ipcRenderer.invoke('quickLaunch:tile'),
  quickLaunchDisplays: () => ipcRenderer.invoke('quickLaunch:displays'),
  widgetsList: () => ipcRenderer.invoke('widgets:list'),
  widgetsSet: opts => ipcRenderer.invoke('widgets:set', opts),
  widgetsAddExample: () => ipcRenderer.invoke('widgets:addExample'),
  widgetsOpenFolder: () => ipcRenderer.invoke('widgets:openFolder'),
  packKinds: () => ipcRenderer.invoke('pack:kinds'),
  packExport: opts => ipcRenderer.invoke('pack:export', opts),
  packOpen: () => ipcRenderer.invoke('pack:open'),
  packApply: opts => ipcRenderer.invoke('pack:apply', opts),
  dataExport: opts => ipcRenderer.invoke('data:export', opts),
  dataImportApply: () => ipcRenderer.invoke('data:importApply'),
  dataUndoInfo: () => ipcRenderer.invoke('data:undoInfo'),
  dataImportUndo: () => ipcRenderer.invoke('data:importUndo'),
  dataImport: () => ipcRenderer.invoke('data:import'),

  // weather
  weatherStart: opts => ipcRenderer.invoke('weather:start', opts),
  weatherStop: () => ipcRenderer.invoke('weather:stop'),
  weatherGet: () => ipcRenderer.invoke('weather:get'),

  // discord bot (voice + DiscordOSC)
  botStart: cfg => ipcRenderer.invoke('bot:start', cfg),
  botStop: () => ipcRenderer.invoke('bot:stop'),
  botSetMute: m => ipcRenderer.invoke('bot:setMute', m),
  botSetDeaf: d => ipcRenderer.invoke('bot:setDeaf', d),
  botInvite: appId => ipcRenderer.invoke('bot:invite', appId),

  // discord bot — official KitsuNexus bot mode (no token, backend-backed)
  officialBotStart: () => ipcRenderer.invoke('bot:startOfficial'),
  officialBotStop: () => ipcRenderer.invoke('bot:stopOfficial'),
  officialBotSetMute: m => ipcRenderer.invoke('bot:setMuteOfficial', m),
  officialBotSetDeaf: d => ipcRenderer.invoke('bot:setDeafOfficial', d),
  getNekosuneBackendUrl: () => ipcRenderer.invoke('nekosune:getBackendUrl'),

  // soundpad
  soundpadCmd: (action, index) => ipcRenderer.invoke('soundpad:cmd', { action, index }),
  soundpadList: () => ipcRenderer.invoke('soundpad:list'),
  voxboardPickSound: () => ipcRenderer.invoke('voxboard:pickSound'),

  // media keys (SpotiOSC)
  mediaKey: action => ipcRenderer.invoke('media:key', action),

  // vrchat maintenance tools
  vrcToolsYtDlp: () => ipcRenderer.invoke('vrctools:ytdlp'),
  vrcToolsCacheSize: () => ipcRenderer.invoke('vrctools:cacheSize'),
  vrcToolsClearCache: () => ipcRenderer.invoke('vrctools:clearCache'),
  vrcToolsOpenFolder: which => ipcRenderer.invoke('vrctools:openFolder', which),
  vrcRegistryList: () => ipcRenderer.invoke('vrcRegistry:list'),
  vrcRegistryBackup: () => ipcRenderer.invoke('vrcRegistry:backup'),
  vrcRegistryRestore: name => ipcRenderer.invoke('vrcRegistry:restore', name),
  vrcRegistryDelete: name => ipcRenderer.invoke('vrcRegistry:delete', name),
  vrcRegistryOpenFolder: () => ipcRenderer.invoke('vrcRegistry:openFolder'),

  // startup / auto-launch
  setLaunchOnLogin: enabled => ipcRenderer.invoke('app:setLaunchOnLogin', enabled),
  getLaunchOnLogin: () => ipcRenderer.invoke('app:getLaunchOnLogin'),

  // auto-afk
  afkStart: opts => ipcRenderer.invoke('afk:start', opts),
  afkStop: () => ipcRenderer.invoke('afk:stop'),

  // vr
  vrStart: () => ipcRenderer.invoke('vr:start'),
  vrStop: () => ipcRenderer.invoke('vr:stop'),

  // community ranks (KitsuNexus OG ranks — Veteran/Legend, opt-in)
  ranksConfig: () => ipcRenderer.invoke('ranks:config'),
  ranksEstimate: (tags, dateJoined) => ipcRenderer.invoke('ranks:estimate', { tags, dateJoined }),
  ranksSetConfig: cfg => ipcRenderer.invoke('ranks:setConfig', cfg),
  ranksGet: () => ipcRenderer.invoke('ranks:get'),
  ranksRefresh: () => ipcRenderer.invoke('ranks:refresh'),
  ranksLeaderboard: limit => ipcRenderer.invoke('ranks:leaderboard', limit),
  ranksContribution: payload => ipcRenderer.invoke('ranks:contribution', payload),
  ranksHistory: () => ipcRenderer.invoke('ranks:history'),

  // event subscription (main -> renderer)
  on: (channel, cb) => { ipcRenderer.on(channel, (_e, payload) => cb(payload)) }
})
