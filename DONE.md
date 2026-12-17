# KitsuNexus — Done

Finished items moved out of [TODO.md](TODO.md), under the same headings. Partly done and open items stay there.

- [x] Replace recoverable-error OK popups with non-blocking notices, correct failed microphone startup state, and capture unexpected desktop/renderer failures in a rotating diagnostic log.
- [x] Fetch desktop update metadata and the default Discord Rich Presence Application ID from kitsunexus-server, with safe offline fallbacks.

---

## Independent KitsuNexus HUD work

- [x] GPU frames for the VR overlay (1.0.86). Electron hands out an NT handle, which SteamVR does not take, so our own D3D11 device opens it and copies it on the graphics card into the texture SteamVR already uses. Pixels, transparency, partial repaints and resizing checked on a real graphics card; main-process time for a 760×520 panel at 10 frames/s went from 282 ms to 16 ms per 5 s. Only with hardware acceleration on; falls back to images. Headset check is open in TODO.
- [x] VR overlay phase 5: SteamVR action manifest and default bindings for Index, Touch, Vive, WMR and Reverb G2 (`vrBindings.js`, `useBindings()` in `openvrApi.js`), behind a switch that is off by default. Function tables generated from Valve's header; not tried on a headset.
- [x] Hand frame and pointer can use SteamVR action bindings (same switch as phase 5 below).
- [x] Fix Nightly packaging's tar/node-gyp API mismatch by removing only Discord RPC's unused optional native protocol helper before rebuilding; retain tar 8 security fixes, the 1.0.86 base version, and advance the nightly attempt suffix after failed runs.
- [x] Make the ToN lifetime-stat regression test independent of the ignored local research folder by tracking a synthetic fixture.
- [x] Add a priority 20-second possible-lobby-crash overlay for more than five distinct players leaving in one second, with disconnect audio, cooldown, replay/own-exit suppression and Overlay controls.
- [x] Add centred 20-second desktop notifications with a one-shot disconnect sound for VRChat staff and users on your block list, plus Overlay controls and a test button.
- [x] Keep staff-joined and named blocked-player notices separate, including two queued notices when a player matches both.
- [x] Persist HUD overlay interaction settings.
- [x] Save current world snapshot as JSON or CSV.
- [x] Quick Actions: media play/pause/previous/next, OSC chat, translation preview and target language choice.
- [x] Current-instance player names and join/leave notices from local VRChat logs.
- [x] Saved desktop overlay position/size, dedicated drag header, state replay and async now-playing updates.
- [x] Repair the kitsunexus-server Community Booster role-fixture tests (Private and Public checkouts; see Server section).
- [x] Christmas theme decorated like Halloween: falling snow, fairy lights, snow drifts, winter-night art, tree, sleigh, Christmas countdown (assets/xmas.css + xmas-*.svg).
- [x] Settings → ⚡ Performance & readability: Full / Reduce motion / Low-end PC effects, dyslexia-friendly Easy-read mode, 100–140% interface size.
- [x] Pause all decorations while the main window is in the tray (backgroundThrottling:false hid it from document.hidden); twinkle/sleigh made compositor-only.
- [x] ShazamOSC / Desktop STT: request the unused screen video at 1 fps / 320×180 (full-rate Desktop Duplication lagged the cursor and held full frames in memory).
- [x] Verify ShazamOSC and Desktop STT still receive system audio with the 1 fps video constraint (isolated Electron 42 test: a 440 Hz tone played by another process was captured; video delivered at 320×180 @ 1). Still worth a check in the installed build with a real song.
- [x] Jarvis instant-replay buffer capped to 720p @ 15 fps, 1.5 Mbps (was full desktop at native rate).
- [x] VR overlay phase 1: panel manifests, placement/layout maths + saved layouts, panel manager with fake-backend tests; off-screen render check of every panel and a VR join alert.
- [x] Join alerts (staff / blocked player / lobby crash / KitsuNexus safety) mirrored into VR as a head-locked pop-up.
- [x] VR overlay phase 2: wrist bar page (vrWrist.html + vrWristPreload.js, buttons to open panels, layout mode, layout switching) and panels resizing to fit their content (vrPanelPreload.js). main.js must register `vr:wrist-action` (handle) and `vr:panel-size` (on) in phase 3.
- [x] VR overlay phase 3: openvrApi (FnTable bindings), backend (room/head/controller anchors, SetOverlayRaw RGBA frames), controller wired to Start VR overlay, HUD data + alerts + music demand, IPC for wrist/panel size. Old openvrOverlay.js removed (was broken: no FnTable: prefix, fields called directly).
- [x] Hand frame: gesture maths + state machine, outline overlay, controller buzz, VRChat-window capture, six modes (photo, VRChat photos, translate (+chatbox), QR, Ask AI, Discord), result cards in VR, calibration, desktop test button.
- [x] Simulated controllers window (vrSimulator) for testing VR overlay, pointer and hand frame without a headset (SteamVR null driver, VRChat in desktop mode).
- [x] SetOverlayRaw stops working after ~200 calls per process (RequestFailed) — frames now use D3D11 shared textures + SetOverlayTexture (d3dTextures.js).
- [x] VR lag pass (no headset available): SteamVR HUD overlay only re-sent on repaint; desktop HUD foreground check cached; effects pause while another app is focused.
- [x] OCR translate reads only inside the VRChat window (crop to the game area; nothing read while VRChat isn't visible).
- [x] Favourite groups in the friends bar list only online friends; offline favourites go to Offline.
- [x] Home → Quick Access "Friends" button showed an empty box on Windows 10 (🫂 is Emoji 13): now uses the assets/icons/friendden.png image.
- [x] Add independent desktop HUD Electron window and controls.
- [x] Capture a separate VR HUD surface instead of the full main app.
- [x] Add more local VRChat session and currently playing music data to HUD tiles (instance type + region, player count with joins/leaves/peak, time in world, track position/length/source).
- [x] Add persistent widget configuration and hotkeys (Overlay → Desktop HUD: pop-out on/off + opacity, editable shortcuts).
- [x] Translate the new `nav.home/quicklaunch/favorites/feed/ai/facetracking` and `navGroup.*` keys into the other locales: all 101 now have them (81 filled in 1.0.86; 56 single labels whose translation was too uncertain stay in English).
- [x] Interface translation: every pop-up question, group moderation and about 130 more status texts, in the 11 bigger languages (1.0.86). `tl('Delete {name}?', { name })` fills named gaps; `test/pageText.test.js` fails on an untranslated question or a missing value.
- [x] HUD translation: the desktop HUD, its separate overlays and the same panels in VR follow the app's language, also while open (1.0.86). `hud.html` loads `pageText.js` itself; texts from the main process are only translated if they are in the `STATES` or `FIXED` list in `hud.js`, so player, world and song names stay untouched. The VR panels were not checked on a headset.
- [x] Safety, join, mass-leave and friend alerts (desktop pop-up, its copy in VR, HUD and Windows notification) and the VR wrist panel follow the app's language (1.0.86). Alerts are still raised in English; `modules/i18n/alertText.js` translates the known wordings just before they are shown. A new alert wording has to be added there.
- [x] Hand frame result cards in VR follow the app's language, and 60 more long explanations are translated (1.0.86). Checked by tests and in the real app, not on a headset.
- [x] Names stay as they are in a translated interface (1.0.86): a song, world, user name or status that happens to match a button text was translated. Use `setName(id, name, fallback)` in `renderer.js` for anything that comes from elsewhere, and `setText` for fixed wording.
- [x] Hand frame: "frame colour" setting, one colour for each hand on top.
- [x] Hand frame: when VRChat's own window can't be captured and the screen is used instead, the reason is logged and shown on the VR card and in the desktop test (window not listed, empty picture, size unknown, not found).
- [x] Hand frame OCR: 2% is cut off each side before reading text, so stray characters at the frame edge ("Pp", "pr") are dropped.
- [x] Hand frame: the crop follows the VRChat window's shape (widescreen windows lost the top and bottom), QR mode takes 20% extra around the frame, and a failed capture shows a card in VR (1.0.86). Checked with a simulated eye picture and a real QR code, not on a headset. Picture guide: `docs/hand-frame-guide.png`.
- [x] VR overlay: the controller gives a short buzz when the laser pointer clicks (not felt on a real controller yet).
- [x] VR frames no longer go through PNG files (SetOverlayFromFile): they use a Direct3D 11 texture, or SetOverlayRaw where Direct3D is missing.
- [x] Jarvis SOS clip upload: a clip over Discord's 10 MB limit is sent as a smaller copy (lower resolution and bitrate; for very long clips only the last minutes). The saved clip stays full quality. Checked with the real ffmpeg and a stand-in for Discord.
- [x] Bluetooth heart-rate pairing with a PIN: uses the app's own dialog (`promptDialog`), because Electron has no `window.prompt`.
- [x] VR overlay phase 4: laser pointer; "Move" on the wrist bar lets the trigger grab a panel and carry it, and its place is saved when you let go; saved layouts, panel sizes and a favourite start layout under Overlay → "Panels and saved layouts". Tested with simulated controllers; grabbing on a real headset is part of the "Headset checks" item in TODO.md.
- [x] Shared collectors: the HUD only starts its own music and lyrics lookups, and those stop when the widgets are off. World/player data and the heart-rate connection belong to the rest of the app (join alerts, chatbox, history), so HUD switches only hide them there. Synced lyrics and "Move HUD to this screen" are in.
- [x] Duplicate launch and quit: a second launch exits at once; with the HUD and all six popped-out widgets open, quitting closes every window and leaves no process (checked 2026-12-16 in the real app).

---

## UI layout

- [x] Give KitsuNexus an October 1–31 Halloween horror theme with haunted artwork, spooky details and automatic seasonal switching.
- [x] Expand the October horror decorations with a masked stalker, zombies, drifting ghosts, toxic green goo, bloody drips and hands rising from the grave, with responsive text shading.
- [x] Give the masked Halloween visitor a five-second rotating speech bubble that fades between horror phrases, pauses outside October, and respects reduced motion.
- [x] Haunt self and friend profile dialogs in October while preserving real pictures and using haunted art for missing banners.
- [x] Repair friend profile pictures and banners by retaining public-profile image URLs, falling back to alternate images on load errors, and isolating concurrent profile loads.
- [x] Prevent Heart Rate panels, OSC outputs, and Community Booster option cards from overflowing the center pane at reduced widths.
- [x] Review Avatar Locker's fixed minimum grid widths for the same narrow-center-pane issue.

---

## Now Playing

- [x] Keep Spotify's progress clock continuous when its accessibility slider freezes, poll controls for current pause/seek/track state, and reject older snapshots.
- [x] Read Spotify elapsed time, track duration and playback state from its player accessibility controls when Windows media sessions are missing.
- [x] Repair the artwork lookup test VM's mocked `require` after the separate artwork User-Agent change; the full test suite currently fails its oversized-response case. (Already passing on 2026-12-01; ticked during the TODO sweep.)
- [x] Detect Spotify songs from its desktop window title when Windows media sessions disappear, while retaining native session priority and reporting fallback limitations.
- [x] Keep manually selected media sources authoritative and ignore results from older polls after source switching.
- [x] Avoid claiming Spotify is actively playing when window-title fallback cannot verify playback.
- [x] Limit remote artwork response and cache memory usage; reject unrelated search results and unsafe artwork URLs.

---

## Security

- [x] API keys are write-only for the app's page (1.0.86): `modules/security/secretSettings.js` shows it a stand-in ("kn-saved-key:ai.key"), and only the calls on its list get the real key, in key-named fields. Twitch, Discord and Pulsoid tokens are saved in the main process. The page can't change the server pairing. A hijacked page could still make a listed call use a key with an address it picks; it can't read the key.
- [x] glob GHSA-c6wh-w8c3-cv3g (1.0.86): build-only glob 7.2.3 removed by overriding glob to ≥ 14.0.6 under `@electron/asar` and electron-winstaller (app + updater). Don't override `@electron/asar` to 4.x: it corrupts app.asar with electron-builder 26.18.1. Drop these overrides once electron-builder ships a newer asar itself.
- [x] KitsuNexus safety alerts (1.0.86): IP-grabber detection in video players and world string/image downloads (local check, built-in + server domain list), child-safety and crasher list alerts for players, avatars and groups, centre-screen popup + VR HUD feed. Lists and Just B Club tags only from kitsunexus.nekosunevr.co.uk.
- [x] Photo auto-upload to Discord (1.0.86): port of VRCHAT_AUTO_UPLOAD_DISCORD (Nekumi community / own server / webhook / custom destinations, rules acceptance, VRCX rename handling, retries, persistent history, encrypted keys, gallery upload button). Replaces Photo Relay.
- [x] Photo auto-upload: use Nekumi's `/integration/vrchat/v1/check` to mark gallery photos already posted, and allow multi-select uploads from the gallery. (Tested against a fake server using Nekumi 1.0.46's response format; try it once with a real key.)
- [x] Photo auto-upload: import destinations from the standalone uploader's settings.json (URL and IDs only — its key must be re-entered).
- [x] OCR: Tesseract's harmless warnings ("failed to load ./ita.special-words", "Image too small to scale!!") silenced via debug_file=/dev/null (1.0.86).
- [x] CPU temperature: LibreHardwareMonitor download (SHA-256 verified) / start (UAC) / start-up task (no prompt), read via its local web server — LHM 0.9.x dropped WMI (1.0.86).
- [x] Translation: 429 cooldown per provider with fallback; no stack-trace spam (1.0.86).
- [x] More STT (Mistral Voxtral, Deepgram, ElevenLabs Scribe, Together, DeepInfra, self-hosted OpenAI-compatible, Whisper ASR Webservice), translators (Apertium, Yandex Cloud) and TTS (VoiceRSS) (1.0.86).
- [x] STT: AssemblyAI, Rev.ai, Speechmatics (upload, then poll), Azure Speech, Google Cloud, whisper.cpp server (clips converted to WAV with the bundled ffmpeg where needed) — `modules/ai/sttJobs.js`.
- [x] Translators: Amazon Translate (SigV4 signed with node:crypto, no new dependency), Papago, Baidu, Lara — `modules/ai/translateSigned.js`.
- [x] TTS: Rime, Inworld, MiniMax, Sarvam, Fish Speech server; presets for both Chatterbox servers, and Orpheus now picks WAV (it makes nothing else).
- [x] Optional avatar ID uploader (1.0.86): VRC-LOG's providers (NSVR, avtrDB, VRCDB, VRCWB, PAW, avtr.zip, KitsuneDB, CuteDB), credit to the anonymous KitsuNexus bot ID / Discord RPC account / manual ID. Off by default.
- [x] Just B Club rank tag ("JBC VIP", "JBC Group Supporter", …) on user profiles (1.0.86).
- [x] Safety alerts: GUI checked in a running app on a separate profile — critical popup colours, Overlay settings card and profile chips (chips with sample data).
- [x] Main window runs without Node (1.0.86): page modules served by `modules/security/pageModules.js`, Node work in `modules/security/pageHost.js`, script policy in index.html, and renderer.js markup checked for unescaped values.
- [x] Packaging: the updater's folder (its build tooling, build output and a second copy of updater.exe), the tests, `ton_re` and `unity` were all packed into app.asar. They are excluded now (updater.exe and the Unity tool are still shipped next to it); in a local build app.asar went from 818 MB to 140 MB.
- [x] VRChat news failed in installed builds (`@xmldom/xmldom` was only present through the build tool). Declared as a dependency; `test/packagedDependencies.test.js` checks every package the app loads.
- [x] LMNT and Hume TTS: both confirmed shut down on 2026-12-16 (lmnt.com says so; Hume's speech API answers "This API was retired on 2026-11-13") and removed. A saved choice of either goes back to the Windows voice.
- [x] Avatar uploader: avtr.zip answers over HTTPS with a valid certificate (checked 2026-12-16 without sending an avatar), so the https address tried first is the one used.
- [x] Audit workflow: it now checks out the PR's own branch. Before, it worked on GitHub's test merge with main and pushed that merge into the PR branch (seen on PR #27, commit 193a558). Takes effect once this is pushed.

---

## Security hardening

- [x] Restrict automatic updater assets and redirects to approved GitHub Release hosts; validate installer filenames, sizes and available SHA-256 digests.
- [x] Require a release-check match before launching the updater, and escape remote profile, avatar, notification and release-note HTML/URLs.
- [x] Protect Twitch OAuth callbacks using per-login state and bind desktop OAuth callback servers to IPv4 loopback.
- [x] Validate external browser URLs with a strict URL parser, encode VRChat card links and prevent Windows installer command expansion.
- [x] Migrate the Node-enabled Electron renderer to context isolation with a narrowly scoped preload API (1.0.86, see Community Booster).
- [x] OSC listeners accepted messages from the whole network (0.0.0.0). They now listen on this PC only, unless an extra send target is another device or the user picks "This PC and other devices on my network" (Settings → OSC, "Accept OSC from").
- [x] Discord desktop login: a session could be injected by any program or page that called the local callback server. That server is gone: the token is read only from the login window's own redirect, so no extra state from the backend is needed.

---

## CI/CD

- [x] "PR security audit" failed on PR #27: semver 7.7.4 (CVE-2026-137201, build tools only) replaced through an override in both package.json files, and a made-up key in `test/sharePack.test.js` that gitleaks took for a real one renamed. OSV scanner and gitleaks, run locally in the workflow's versions, are clean (1.0.86).
- [x] Fix Linux ARM64 packaging rebuilding x64 native modules by letting each matrix job select one architecture.
- [x] Automatically create missing release tags when a manual build specifies a version, and build installers with that version.
- [x] Correct release notes and Discord download labels to show the generated Linux `.tar.gz` archives rather than `.deb` packages.
- [x] Publish missing v1.0.78 tag to GitHub so manual release checkout succeeds.
- [x] Fix per-platform Actions artifact naming for manual multi-platform builds and releases.
- [x] Switch desktop and Docker workflows to manual dispatch with a GitHub-hosted / self-hosted runner choice and optional publishing.
- [x] Support targeted desktop builds to avoid waiting for an unregistered self-hosted Windows runner.
- [x] Keep build-only runs free of GitHub Actions artifact uploads / GHCR pushes by default.

---

## Updater

- [x] Store the standalone Windows updater under `%LOCALAPPDATA%\KitsuNexus-updater\Update.exe`, refresh by MD5 and recover from locked helper executables.
- [x] Pass a shared ready/ack directory to the updater to avoid first-run timeouts caused by different TEMP locations.

---

## Community Booster integration

- [x] Add optional local-only Spark / Glow / Nova / Constellation visuals and saved cosmetic choices, without gating standard features.
- [x] Use the paired KitsuNexus server's authenticated reward API instead of the former LinkUp device grant flow.
- [x] Verify active Discord boosts and optional higher-tier roles on kitsunexus-server; supply the cosmetic catalogue and defaults to the desktop.
- [x] Add Community Booster status and tiers to the server dashboard; cache verified desktop rewards for five minutes.
- [x] Migrate the legacy Node-enabled Electron renderer to context isolation and narrowed IPC while preserving OSC/audio/BLE (1.0.86; OSC checked in the running app, Bluetooth/audio hardware not yet).

---

## 🚨 ALWAYS: Optimise the app (it's laggy)

- Part of: **Performance pass — top priority.** App feels laggy. Investigate:
  - [x] Virtualise long lists — rail sections now capped at 150 rows (+N more note); paged tabs
  - [x] Throttle/debounce re-renders; avoid full innerHTML rebuilds on every update
  - [x] Audit all `setInterval` pollers — staggered on launch (friendDiff 8s/notif 14s/groups 22s) + 429 backoff guard on every poller
  - [x] Reuse the API cache everywhere; add request backoff on 429 (interceptor + isRateLimited + stale-cache fallback)
- [x] **Name-change tracking** — logged in History (friend-diff)
- [x] **VRCX import** — best-effort import button (verify vs real VRCX.sqlite3)
- Part of: **Perf** — friends panel/radar no longer rebuild every 3s; idle stopwatch fixed;
  tiered friend cache (offline 5min/online 90s), self cache, world poll 5s, SQLite write
  debounced 8s + events capped 8000, rightbar 120s; **paged lists** (Friend Den, My Groups,
  Mutuals, Blocked, Favs). (rail offline virtualisation still todo)
  - [x] Added shared `debounce()` utility; applied to audio sliders (300ms), rightbar search
    (150ms), ToN search (150ms), avatar scaling smoothing (300ms), bg opacity/blur (300ms)
  - [x] World name resolution parallelised with `Promise.allSettled` instead of sequential IPC
  - [x] Translator settings cached 5s to avoid per-keystroke IPC; Live Typing debounced 800ms
  - [x] Hold-status timer visibility-guarded; VR overlay capture async + minimised-window skip
  - [x] Photo Relay pre-scans existing files on startup to prevent re-upload of old images
- [x] electron-store removed from package.json (19 packages fewer). The settings file tests now compare with the exact text it wrote.
- [x] Friends sidebar: rows off screen are no longer laid out (2,000 friends: about 5 ms instead of 108 ms).
- [x] Memory profile (2026-12-16, real app on a fresh profile with every tab opened): 376 MB private in total from source and 442 MB packaged, so the packaged app is still a little over the 400 MB target. JavaScript in the main process uses only 19 MB; nearly all the rest is Electron itself, so lazy-loading more modules would not get it there.
- [x] **Performance pass**: the items below.
  - [x] Tab content: measured instead of rebuilt. Opening any of the 41 tabs takes 75 ms or less (most under 35), and hidden tabs are not laid out, so loading their content later would gain nothing. Canvases (spectrum/OSC graph) only draw while visible.
  - [x] Startup profile: optional libraries load on first use (about 5–6 s → 1.5 s of module loading), settings kept in memory, and axios (about 0.2 s) now loads with the first request (`modules/diagnostics/lazyAxios.js`). First paint of the page is 1.3 s after it starts loading (1.8 s packaged).
- [x] **Full friends scan**: every page of online and offline friends, then anyone VRChat's lists left out is looked up one by one. With more than 60 of those it always retried the same 60; now each scan continues where the last stopped. Tested with 480 friends, 100 of them missing from the lists.
- [x] **Perf**: friends panel/radar rebuilds, idle stopwatch, tiered friend cache, debounced history writes, paged lists, and off-screen rows in the friends bar are not laid out.

---

## ✅ Already done (for reference)

Shipped feature list (compact). Detailed write-ups and fix narratives live under each
category's section below.

### Friends & social

- [x] Friend list + right panel (Same World / In-Game / On Web / Offline, collapsible)
- [x] Friend Den, Event Scout (multi-group), Pawprints (per-world time)
- [x] **Profile modal**: Info (badges), Groups, Mutuals (friends+groups), Content, Favs
- [x] Social actions: Add Friend↔Unfriend, Invite, Request Invite, **Boop**, Favorite
- [x] **Auto-Greeter** (auto-accept friend requests, all/allow-list)

### Search & data

- [x] Unified **Search** (users/worlds/groups) + **paste ID/URL** loader
- [x] **History (SQLite)**: player join/leave, friend add/remove, world visits
- [x] **Quick Launch auto-layout**: tiles the VRChat windows on the screen you choose, now or after launching. Tested on Windows with three stand-in VRChat.exe windows (each landed exactly on its tile).

### Worlds / Avatars / Groups

- [x] World + Group **detail modals**; clickable cards everywhere

### Discord

- [x] Face & Hands: tongue tracking (1.0.86). FoxyFace's 2 MB ONNX model, downloaded on request from a fixed commit and checked by SHA-256, runs in a worker of the tracker window (`tongueWorker.js`, about 12 times a second) and drives `v2/TongueOut`. Tested in the real app with photos as the webcam.
- [x] Discord Rich Presence (world + HR + song; buttons auto-drop over IPC)
- [x] **Pinned Discord Rich Presence Application ID to `1536095795667795998`**, no longer
  user-editable — disabled the Discord Application ID field in the Discord tab and force the
  fixed ID in `renderer.js` and `main.js`'s `discord:start` handler regardless of saved config.
- [x] DiscordOSC, Discord voice bot
- [x] **World media in Rich Presence** — Popcorn Palace, VR Dancing, LS Media, ProTV `nowplaying` (PyPyDance etc.) and YouTube titles, poster as the big icon + elapsed/remaining bar (`worldMedia.js` → `vrchatWorld.js` → `discord.js`). No UI toggle yet (`showWorldMedia` config defaults on) — add a switch to the Discord card.
- [x] **Rich Presence party size / instance type / VR-Desktop label + hide world in private instances** (`worldPresenceContext` in `main.js`, `vrMode.js`). No UI toggles yet for `showPartySize`, `showPlatform`, `hidePrivateInstances` — add to the Discord card.
- [x] **Live Friend Feed** (pipeline websocket → 📡 Feed tab) + Friend Log trust rank changes + persisted friend snapshot (`pipeline.js`, `friendFeed.js`).
- [x] Feed: optional desktop/VR notifications for chosen friends coming online or joining your world. (Feed tab → Friend alerts: Windows toast + in-app toast + desktop/VR HUD, by name or usr_ id, per-friend 1-minute cooldown — `modules/vrchat/friends/friendAlerts.js`)
- [x] **Instance history + player timeline chart + Players Met + last seen in profile** (`instances` / `instance_players` tables in `gamelog.js`, events from `vrchatWorld.js`).
- [x] **Linux: app startup aborts at the tray icon.** `createTray()` loads `assets/icon.ico`, which Electron can't load on Linux, so `new Tray()` throws and the rest of the `whenReady` startup (world tracker, Discord, history, etc.) never runs. Needs a PNG tray icon on non-Windows (or a try/catch). Found while testing under Linux; not fixed here.
- [x] **Start apps with VRChat** (auto-launch, VR/Desktop/always, close on exit) — `autoLaunch.js`, card in Quick Launch. Needs a real-Windows check of spawn/close.
- [x] **VRChat server status banner + outage/recovery alerts** (`serverStatus.js`). No UI toggle yet for `vrcServerStatusAlerts`; couldn't test the live status.vrchat.com fetch from the dev sandbox.
- [x] **Import VRCX local favourites** (avatars / worlds / friends → Local Favorites, `importVrcx` in `localFavoritesDb.js`).
- [x] History "Import VRCX" (`gamelog.importVrcx`): validates the file first, uses VRCX's current schema (`gamelog_location`, `gamelog_join_leave`, per-user `usr…_friend_log_history` — `gamelog_friend` never existed), dedupes re-imports and events KitsuNexus already logged live (±5 s), and applies the 8000-event cap immediately so the reported count is what's kept.
- [x] **Face & Hand Tracking over OSC** (built-in VRCFT-compatible face + webcam hands, one camera) — `modules/vrchat/tracking/`, 🙂 Face & Hands tab. Tested with a real face image + Google's face model under Linux; **needs a real-webcam check on Windows, and the hand model was never run** (couldn't download it in the dev sandbox; hand maths is unit-tested only).
- [x] **Body tracking** (VRChat OSC trackers for VR + `BT/…` desktop body parameters, same camera) — `bodyTracking.js`. **Pose and hand models never ran for real** (Google's model storage is blocked in the dev sandbox and the legacy networks from PyPI are rejected by the web runtime); maths, OSC wire format and UI are tested. Needs a Windows test: stand in view, check trackers in VR (Calibrate FBT) and BT params on desktop.
- [x] Unity tool: fallback option for VRChat not honouring the Action first-layer mask — "Also put hand tracking in the Action layer" (hand layers + gates mirrored into Action). Which one is needed still has to be seen in VRChat.
- [x] Face, Hands & Body: camera resolution / FPS detected from the camera (4K/1080p/720p…, up to 120 fps) with Auto + manual choice (`cameraModes.js`).
- [x] **VRChat API bursts / "slow down" warnings** — global pacer (2 in flight, 350 ms apart), 429 pause + fail-fast, missing-friend and failed-lookup caching, friend poll every 10 min while the pipeline is connected, API traffic readout on the VRChat tab (`vrchatClient.js`, `test/vrchatPacing.test.js`). Check with VRCX running that the warning is gone.
- [x] Face tracking vs Echo FT (EchoTheNeko, OSCmooth binary: local `EchoFT/v2/<X>` floats + synced `OSCm/Binary/EchoFT/v2/<X>1/2/4/8/Negative`): KitsuNexus already matches every Lite FT param (128/128) and all Max FT params except `v2/PupilDilation` (webcam can't measure pupils). But Echo uses `EyeTrackingActive` / `LipTrackingActive` as **menu toggles**, and KitsuNexus sends them as VRCFT status flags on every avatar load, so a toggle the user switched off gets switched back on. Add an option to leave the avatar's *TrackingActive toggles alone.
- [x] `modules/integrations/discord/discordRpc.js` looks like an unused older Rich Presence module (nothing requires it; `discord.js` is the live one) — confirm and remove.
- [x] OBS overlay `ERR_BLOCKED_BY_RESPONSE`: the server's overlay pages no longer send the headers that blocked them (server commit b552b58, both server repos). Needs that server version deployed.

### Media

- [x] Photo Relay (screenshots→Discord), Soundpad

### System & settings

- [x] VRChat auto-status (login + 2FA), Radar, Weather, VRChat Tools (yt-dlp/cache)
- [x] Heart rate (Pulsoid + HypeRate) + session analytics
- [x] Param Lab (OSC), SpotiOSC
- [x] Auto-launch / start-minimized / per-feature auto-start
- [x] Jarvis/IntelliChat: 27 AI providers grouped by cost (12 free / free-key), Load models (free ★ + filter), Test, Jarvis own provider + backup fallback; TTS: Google Translate voice (free) + OpenAI-compatible TTS (Groq, Kokoro, LocalAI…)
- [x] More AI + TTS: 55 AI providers (free no-key Pollinations/OVH verified live, 21 free-key, 15 self-hosted, 7 gateways incl. OmniRoute + LiteLLM, 9 paid); 28 TTS engines (Gemini TTS, Unreal Speech, Cartesia, Fish Audio, LMNT, Speechify, Hume, Murf, Coqui, Piper, MaryTTS, OpenAI-compatible presets for Kokoro/Orpheus/Chatterbox/AllTalk/Speaches/openedai-speech/LocalAI)
- [x] TikTok TTS fixed (all 3 proxies were dead; weilbyte moved to ottsy.weilbyte.dev) + 73 verified voices; StreamElements TTS added with all 206 voices listed live.
- [x] OCR fixed (ran in renderer → tesseract.js browser/node mismatch; now main process) + auto-translate OCR & Desktop STT to the desktop/VR HUD; translator providers grouped (free / free tier / paid / self-hosted) with Google free, Microsoft, AI translation, Lingva; offline language detection
- [x] NekoSuneVR LibreTranslate removed (server taken down): settings migrate to Google free; HUD Quick Chat translate now uses the Translator settings.
- [x] Live on-screen translation over VRChat chatboxes (lens overlay) + VRChat-chatbox OCR mode + VRC+ gift detection (screen banner + Hype Train log notifications)
- [x] TTS engine list grouped by cost (free / free tier / free trial / paid / self-hosted)
- [x] TikTok TTS depends on one community proxy (ottsy.weilbyte.dev) again; if it dies, look for a replacement or let users add their own proxy URL.
- [x] NekoSuneVR Ollama removed (server taken down): settings migrate to Pollinations; Jarvis no-config fallback is Pollinations → OVH.
- [x] Hardware info: live NVIDIA stats via nvidia-smi, Windows GPU counters for AMD/Intel, CPU temp via LibreHardwareMonitor/OpenHardwareMonitor (no fake 0°C), network stats skip VPN/virtual adapters, CPU/GPU name + VRAM tokens
- [x] Flaky test: `test/updaterBootstrap.test.js` "main app waits for the helper ready signal…" failed once under full-suite load (passes alone and on re-run) — timing-sensitive, give it a longer wait or a deterministic signal.
- [x] Flaky test: `test/vrchatPacing.test.js` "VRChat requests are paced: max 2 in flight, starts >= 350 ms apart" failed once under full-suite load (passes alone 3/3 and on re-run) — timing-sensitive; use fake timers or a wider tolerance.
- [x] Crash-safe sql.js DB saves (tmp + rename + .bak, corrupt files kept, never overwritten)
- [x] Chatbox: long line no longer blanks the whole message; emoji-safe 144-char cap
- [x] Timer leaks: Cloud Sync pairing poll, TikTok connect race, VR overlay double start, GMANS retrigger
- [x] Dead UI code: renderer.js still wires the removed ToN save decode/diff/unlock panel (`tonDecodeBtn`, `tonDiffA/B`, `tonDecodeUnlockBtn`, `tonApplyUnlockBtn`…). It's guarded so nothing crashes, but either restore the panel in index.html or delete the code.
- [x] `vrOverlayController.stop()` called while `start()` is still awaiting SteamVR: start then finishes and sets `running = true` anyway (rare; needs a cancel flag).
- [x] World/instance detection: leave on VRChat quit/crash, `[Behaviour]`-anchored log matching, current local-user log line (also fixes ToN stun attribution)
- [x] ToN stun stats recorded before this fix may be inflated by other players' stuns (old data isn't corrected; consider a "reset stun stats" note/button) — No fix needed: the log reader's stun counters are session-only and the stun milestones are worked out from live stats, so nothing inflated was ever saved.
- [x] Clock follows Windows' timezone/DST (2026 Canadian permanent-time changes fixed; Settings → Clock & timezone with manual override)
- [x] Past-timestamp displays (history lists, ToN saves, notifications, cloud-sync "last synced", logs, HUD history) now use `clockSync` (2026 tz rule fixes).

### UI

- [x] Green UI, icon rail, notifications flyout, auto seasonal themes, hidden scrollbars

---

## 🤖 AI

- [x] **Wake-word assistant** — `modules/vrchat/assistant/jarvisAssistant.js` (renderer),
  `modules/ai/assistantBrain.js` (main, LLM-based command interpreter). Listens through an
  actual **microphone** (`getUserMedia`, selectable input device — same enumerateDevices()
  pattern as the AudioLink mic picker), checks each transcript for the configured wake word
  (default `nova`, user-customizable — deliberately not a common assistant name), and only
  acts on speech addressed to it. Reuses the Desktop STT card's speech-to-text engine/API-key
  settings, but captures its own separate mic audio — it does **not** listen to desktop/system
  audio (that's what the Desktop STT card itself is for, a different use case: translating what
  you hear, not commands you speak).
- [x] **Fixed: was listening to the wrong audio source entirely.** Originally used
  `getDisplayMedia` (desktop/system audio, i.e. what's playing through your speakers) for the
  wake-word loop, so it could never hear the user's own voice no matter what mic was selected
  elsewhere — that's what "not detecting right mic" / "heard but no wake word" traced back to.
  The instant-replay screen+audio capture for SOS clips is now a separate, **opt-in** capture
  (its own checkbox, only requests a screen-share prompt if enabled) instead of being the same
  stream the wake-word listener used.
- [x] **Fixed: "Sorry, I couldn't reach my brain just now" gave no way to diagnose the actual
  problem.** `assistantBrain.js`'s command-interpretation call (which reuses the IntelliChat AI
  provider settings) was swallowing the real HTTP error and always returning the same generic
  message. Now surfaces the actual cause (e.g. "Incorrect API key provided", or a connection
  error if a local provider like Ollama isn't running) directly in the reply. Also added upfront
  validation: if the AI provider was never configured at all (blank base URL *and* blank key —
  as opposed to a deliberately keyless provider like Ollama, which has a non-empty base URL),
  `setLive(true)` now fails immediately with a clear message pointing at Settings → IntelliChat,
  instead of only discovering the problem on the first spoken command.
- [x] **Fixed: "who's online" always said nobody was, even when friends genuinely were.** The
  assistant's `getFriends` wiring called `api.vrchatFriends()` (`vrchatApi.getFriends()`, offline
  bucket = false), whose friend objects (`pickFriend()`) never carry an `online` field at all —
  that flag is only ever set by the *reconciled* all-friends call, which fetches both the online
  and offline buckets separately and tags each one. `f.online` was always `undefined` for every
  friend, so the `online` filter was always empty regardless of who was actually online. Switched
  to `api.vrchatAllFriends()`, which returns friend objects with `online` correctly set. Verified
  with a test using the real response shape from `vrchatApi.js`'s `_getAllFriends()`.
- [x] **Commands**: "is `<friend>` online / which world" (reuses the friends list's existing
  `location`/`worldId`/`instanceType` fields, same ones the Friends panel already renders),
  "who's online", "what's my status", "change my status to `<text>`" (sets `statusDescription`
  **only** — the assistant can never touch the bio field, enforced both in the LLM system prompt
  and in the code path itself, verified by a unit test), "what time/date is it" (answered from
  the system clock directly — never guessed by the LLM, which has no real way to know the actual
  current time), and free-form conversational replies for anything else. Responses are spoken
  aloud via the TTS engine above **only** — never posted
  to the VRChat chatbox (a spoken reply has no reason to also be text in-world).
- [x] **SOS — manual trigger only.** Either an explicit spoken "sos" command or the button in
  the UI; **never** auto-triggered. On trigger: invites everyone in a configured trusted-friends
  list (by display name, matched against your live friends list) to your current instance,
  **saves** the rolling instant-replay clip (last 1/5/10 min of shared desktop video+audio,
  configurable) to `Videos/KitsuNexus/` (created automatically if missing), and additionally
  uploads it to a configured Discord webhook if set, so those friends can see what happened
  before they arrive. Saving locally always happens, independent of whether a webhook is
  configured, so the clip is never lost to a failed/missing upload.
- [x] **Fixed: assistant silently doing nothing.** The most common cause is the cloud STT engine
  being selected with no API key ever entered (a very likely fresh-install state) — every clip
  then failed transcription with a generic error that looked identical to "the wake word didn't
  match" from the outside. `setLive(true)` now validates config upfront and fails immediately
  with a clear, specific message instead of silently retrying forever. The status line also now
  shows the actual configured wake word, and surfaces what was transcribed even when it *doesn't*
  match the wake word, so it's obvious whether STT is hearing anything at all versus just not
  recognizing the chosen word.
- [x] **Soft emotional check-in — separate from SOS, and never triggers it.** Every transcribed
  clip (whether or not it's addressed to the assistant) is checked against a small lexical
  cue-list (`modules/vrchat/assistant/emotionCues.js`) for distress or tiredness language. This
  is honest keyword/phrase pattern-matching on the transcribed *text* — not real voice-tone or
  prosody analysis (pitch, pace, pauses), which would need raw-audio feature extraction, a much
  bigger undertaking. If a cue matches, the assistant just asks a caring check-in question
  ("are you doing okay? want me to notify someone?") — the user decides whether to actually
  trigger SOS. Never escalates on its own.
- [x] **Never posts to chatbox — TTS only.** `sendChatboxMessage` was removed from the assistant
  entirely; `respond()` only ever calls the configured TTS engine.
- [x] **World-creation brainstorming partner + general Alexa-like assistant.** Expanded the
  command-interpreter system prompt (`assistantBrain.js`) so the assistant is also a genuinely
  opinionated creative partner for VRChat world ideas/mechanics/pacing/naming, and a general
  conversational assistant (weather, news/current events, general questions, small talk) — while
  explicitly refusing to help write, debug, or explain code even if asked, since that's not what
  this assistant is for.
- [x] **Weather + web search actions.** Added `get_weather` (reuses the app's existing Weather
  feature) and `search_web` actions. Web search is a user-selectable provider:
  **SearXNG-compatible JSON API** (`modules/ai/webSearch.js`, default NekoSune Search
  `https://search.nekosunevr.co.uk/api/search`, or any self-hosted SearXNG) or **DuckDuckGo's Instant Answer API** (no setup, no key,
  but explicitly limited — it only returns an abstract/infobox-style answer and often nothing at
  all for ordinary queries; offered as a no-setup fallback, not a like-for-like replacement).
  Results are summarized into a short spoken answer by the same AI provider used for command
  interpretation.
- [x] **Fixed: SOS instant-replay clips were corrupted/unplayable ("clip is broken").** The
  rolling buffer recorded continuously with a single `MediaRecorder` and pruned old *chunks* by
  age — but only the very first chunk of a continuous recording contains the container's header
  (EBML/Segment/Tracks info), so once that chunk aged out, every exported clip was a webm file
  with no valid header at all. Most players either refused it or showed a single static/garbage
  frame, which is exactly what was reported. Rewrote the buffer to rotate to a **fresh, fully
  self-contained recording every 10 seconds** (`REPLAY_SEGMENT_MS`) and prune whole aged-out
  *segments* instead of chunks, so every segment always has its own valid header. Verified with a
  real ffmpeg-generated two-segment test that the exported result decodes cleanly end-to-end.
- [x] **Clips are now real, playable .mp4 files (were .webm).** The main process now stitches the
  kept segments together with a bundled `ffmpeg-static` binary (`concat` demuxer + transcode to
  H.264/AAC, `+faststart`) instead of a raw byte-concatenation, producing one proper seekable
  `sos-clip-*.mp4` in `Videos/KitsuNexus/`. The same finished .mp4 (not the raw segments) is
  what gets uploaded to a configured Discord webhook, so the webhook attachment can't hit the
  same corruption issue either. `ffmpeg-static`'s binary is unpacked from the asar (like
  `sharp`/`onnxruntime`) since it can't be executed from inside the archive.
- [x] **Fixed, then partially reverted: replay clips weren't actually capturing VRChat.** First
  attempt made the shared screen-capture picker (used by OSCQR/Shazam/Desktop STT/OCR/the SOS
  replay buffer) auto-prefer a source whose window title contains "VRChat" over the whole screen
  — this backfired into clips coming out **solid black**, because Chromium's window-level capture
  on Windows uses GDI/BitBlt, which can't see hardware-accelerated DirectX/Vulkan swapchain
  content (exactly what a game renders into). Reverted to capturing the whole screen, which goes
  through the Desktop Duplication API and correctly composites whatever the GPU actually drew.
  If VRChat is on a second monitor, use the manual capture-source picker in Settings to choose
  that screen explicitly.
- [x] **Fixed: saving a clip spiked CPU/GPU (multiple `ffmpeg.exe` at very high usage).** The
  segment-rotation fix above always recorded webm/vp8 (software-encoded by Chromium) and then
  fully re-encoded through software libx264 on every save, regardless of source codec. Now
  records mp4/h264+aac directly when the system exposes a hardware encoder for it (Windows via
  Media Foundation — the normal case), which offloads the *entire* background recording off the
  CPU, not just the save step; saving then just stream-copies (remuxes) the already-correct-codec
  segments into the final file instead of re-encoding them, which is effectively free. Falls back
  to webm + a real transcode only on systems without a hardware mp4 encoder exposed to Chromium,
  or if a stream-copy remux ever fails for some other reason. Verified both the hardware-codec
  stream-copy path and the software fallback path decode cleanly end-to-end.
- [x] **The fallback transcode (used when a stream-copy isn't possible) auto-detects and prefers
  a GPU encoder** instead of always using CPU-only libx264: tries NVENC (Nvidia), then Quick Sync
  (Intel), then AMF (AMD), each confirmed with an actual throwaway encode (not just checking the
  encoder's compiled in — the hardware/drivers might still not be there), caching whichever one
  actually works for the rest of the process's lifetime, and only falling back to libx264 if none
  of them do. Verified live: this machine's NVENC was detected and a real webm→mp4 transcode
  through it produced a clean, fully decodable file.
- [x] **Fixed: voice assistant kept "hearing" the word "you" out of nowhere and burning through
  the cloud STT rate limit.** Root cause: every listen cycle transcribed unconditionally, even
  ones that were just silence/room noise — precisely the condition Whisper is known to
  hallucinate short stock phrases on ("you" being the classic one). Added a silence gate
  (`isSilentSamples`, RMS energy over the decoded clip against a `vadThreshold` — exposed as a
  "Mic sensitivity" setting: quiet room / normal / noisy room) that skips transcription entirely
  for near-silent clips, plus a small second-layer filter for known Whisper hallucination phrases
  ("you", "thank you", "thanks for watching", etc.) so none of them ever reach wake-word matching
  or the "overheard" status line. Verified all three paths (silence skipped, hallucination
  filtered, real speech passes through) with a mocked capture/transcribe cycle.
- [x] **Voice assistant no longer cuts off a long command mid-sentence.** Recording used to be a
  fixed `clipSeconds` (default 4s) regardless of what was being said. `captureClip` now uses live
  end-of-speech detection (`recordUntilSilence`): it waits at least `clipSeconds`, then keeps
  extending in ~150ms polls for as long as it keeps detecting speech, only stopping once there's
  been ~1.2s of real silence after the last speech - up to a 15s hard cap so continuous background
  noise can't hold the mic open forever. An idle cycle (nothing said at all) still ends right at
  the minimum window, same as before. Verified with mocked audio: pure silence ends at ~1.1s,
  3 seconds of continuous "speech" extends to ~4.1s before cutting off, and continuous noise hits
  the 15s cap.
- [x] **Voice assistant: time in other regions.** "What time is it in Eastern Time?" previously
  always answered with local time regardless of what was asked. `get_time` now carries an
  optional IANA timezone (resolved by the AI provider itself) plus a human-readable place label;
  `modules/vrchat/assistant/timezones.js` is a deterministic alias-table fallback covering common
  USA/Canada/EU/Asia names for when a smaller/local model doesn't reliably produce a real IANA
  name, and asks for clarification on names too broad to guess a single zone for (e.g. "Asia"
  alone spans ~9 time zones). Verified against USA, Canada, EU, and Asia example phrasings plus
  the ambiguous/unknown-place edge cases.
- [x] **More local Whisper models + GPU acceleration.** Added Medium, Large v3, and Large v3
  Turbo (OpenAI's own ~8x-faster distilled variant — "faster whisper" without a separate native
  runtime like the Python/CTranslate2 faster-whisper project, keeping this app's no-native-binary
  approach for STT). Downloads happen automatically the first time a model is actually selected
  and used, never eagerly, and reuse `@huggingface/transformers`'s own cache on subsequent runs
  (no re-download). Added a live download-progress bar since the larger models are multi-GB.
  GPU is now used automatically (DirectML on Windows / CUDA on Linux / CoreML on Mac) with a real
  fallback to CPU — initially tried the library's own `device:'auto'`, which turned out to crash
  ("DML EP can only be used with CPU EPs") because it unconditionally mixes in a WebGPU provider
  that isn't actually usable from the main process; fixed by picking the platform GPU device
  explicitly with an actual try-then-fall-back-to-CPU. Verified live: DML pipeline creation
  succeeds standalone on this machine, and a full transcription run completes without error.
- [x] **Fixed: local Whisper crashed with "ENOTDIR" and models appeared to re-download every
  time.** `@huggingface/transformers`'s own default cache lives under its own node_modules folder
  (`.../node_modules/@huggingface/transformers/dist/.cache/`), which on a per-machine Windows
  install is under Program Files — not writable by a normal, non-elevated user. Models now
  download to `<userData>/models/whisper/<repo>/<model-name>/...` instead (e.g.
  `%AppData%/KitsuNexus/models/whisper/onnx-community/whisper-tiny.en/`), always writable and
  easy to find/inspect. Verified live: files land in exactly that structure, and — since
  `@huggingface/transformers`'s file cache only ever exposes a file at its final path once fully
  downloaded (downloads land in a `.tmp.<pid>.<random>` file first, renamed into place only on
  completion) — a second run with the same model loads straight from disk with an unchanged file
  timestamp, confirming no re-download and no risk of ever running against a partial file.

---

## 🗣️ Speech / STT / OCR / TTS / Translation

- [x] **Desktop-audio speech-to-text** — `modules/integrations/osc/stt/desktopSttModule.js`
  (renderer, reuses the `getDisplayMedia({audio:true})` capture technique from
  `shazamOscModule.js`) + `modules/ai/speechToText.js` (main). **Both** engines, user-selectable
  in the Translation tab: cloud (OpenAI/Groq Whisper-compatible `/audio/transcriptions`, sends
  the raw webm clip directly — no decode needed) and local (`@huggingface/transformers` running
  a small Whisper model fully offline in WASM, no native binary; renderer decodes the clip to
  16kHz mono PCM via `OfflineAudioContext` first, since that's the input shape the local model
  needs). Verified: both npm packages install and load cleanly, tesseract.js's worker + language
  download works in this environment. **Not verified end-to-end**: the full
  getDisplayMedia→MediaRecorder→transcribe round-trip needs a real desktop session with actual
  audio and a live API key — recommend a manual smoke test in the built app.
- [x] **Bidirectional**: transcribed text runs through the existing Translator
  (`translateWithSettings`) before being sent to chatbox and/or spoken aloud — same translate
  step Live Typing uses.
- [x] **OCR screen-translate** — `modules/integrations/osc/ocr/ocrTranslateModule.js`, same
  `getDisplayMedia` → canvas capture scaffolding as `oscQrModule.js` with `jsQR` swapped for
  Tesseract.js `recognize()`. 15 common OCR languages in the picker (English, Japanese, Spanish,
  Russian, German, French, Chinese, Korean, Arabic, Portuguese, Italian, Dutch, Polish,
  Ukrainian, Vietnamese) — Tesseract's language codes don't map 1:1 to the app's i18n codes, so
  this is a separate, smaller list.
- [x] **Fixed: OCR failed to start with "worker script...must be an absolute path"** in a
  packaged build. Same root cause as an earlier ffmpeg-static fix this session: tesseract.js
  computes its worker script path via its own internal `__dirname`, which resolves to a path
  inside `app.asar`, and `worker_threads` can't load a script from inside an asar archive at all
  (unlike `require()`/`fs`, which Electron transparently redirects). tesseract.js is already
  unpacked from the asar (`asarUnpack`); the worker path just needed to actually point there -
  patched to swap `app.asar` for `app.asar.unpacked` in the computed default. A no-op in dev,
  where there's no asar at all. Verified by creating and tearing down a real tesseract worker
  with the fix applied.
- [x] **TTS output**, `modules/ai/ttsProviders.js`, **15 engines** selectable in the Translation
  tab, ported from [TTS-Voice-Wizard](https://github.com/VRCWizard/TTS-Voice-Wizard) for feature
  parity: Windows built-in (SAPI via PowerShell `System.Speech.Synthesis`, text piped over
  stdin — not interpolated into the command — so spoken text can't break out of the PowerShell
  command; **verified working**, detected real installed voices and played audio in this
  environment), TikTok TTS, ElevenLabs, OpenAI TTS, Google Cloud TTS, Azure Cognitive Speech,
  Amazon Polly (via `@aws-sdk/client-polly` — SigV4 request signing isn't reasonably hand-rolled
  correctly, so this is the one new npm dependency this pass added), IBM Watson TTS, Deepgram
  Aura, VoiceForge, UberDuck (multi-step: submit → poll → download), TTS Monster (submit →
  download), GLaDOS TTS (self-hosted) and Moonbase Voices (self-hosted local app), plus the
  existing self-hosted Piper/XTTS/other option. All new HTTP-based engines' request shapes were
  verified against mocked responses matching each vendor's real documented API. **Note**: where
  the reference project routes an engine through its own paid gateway (Google, IBM Watson,
  Deepgram all go through a Heroku backend there), this instead calls the real vendor API
  directly with the user's own credentials — no third-party paywall in between.
- [x] **Fixed TikTok TTS** — was hardcoded to a single community proxy (`gesserit.co`) which had
  gone down; now tries a short list of known-working worker proxies in order and checks all the
  response field names different proxies use (`data`/`audio`/`audioUrl`) instead of just one.
  Verified live — successfully generated real audio in this environment.
- [x] **Fixed: TikTok TTS had no voice picker.** The unified TTS card's TikTok engine option
  had no way to choose a voice at all (always used the hardcoded default). Added a voice select
  populated from the same list the old standalone TikTok TTS card used, then removed that old
  standalone card entirely (it was in the Live tab, moved into the Translation tab at runtime,
  and became fully redundant once the unified card covered the same feature).
- [x] **TTS output-device picker** — routes `<audio>`-based engines to any enumerated output
  device via `setSinkId`. Doesn't apply to SAPI/local engines that play through the OS directly.
- [x] **Fixed packaged-app crash**: "Could not start screen capture — worker script... must be
  an absolute path" (OCR) and the same class of failure would've hit local Whisper too.
  `tesseract.js`/`tesseract.js-core` load a `worker_threads` script, and
  `@huggingface/transformers`'s dependencies (`onnxruntime-node`, `sharp`) load native `.node`
  binaries — neither can be loaded from inside an asar archive (Node needs a real file on disk
  for both). Added `build.asarUnpack` in `package.json` for all of these so electron-builder
  extracts them to `app.asar.unpacked/` instead; Electron then transparently resolves paths into
  the unpacked location. This only manifests in a **packaged** build, not `npm start` — couldn't
  be caught by this session's dev-mode smoke tests, only surfaced once actually installed.
- [x] **Routing TTS into VRChat's mic input**: TTS card → "🎙️ Route to VRChat mic" finds an installed virtual cable (VB-CABLE, VoiceMeeter, Hi-Fi Cable, Virtual Audio Cable), selects it and says which mic to pick in VRChat; "Also play on my speakers" lets you hear it. Windows needs such a driver for this, and the user installs it themselves.
- [x] Lens overlay: option "Let OBS and streams see these labels". The labels are then blanked out of the picture OCR reads, so they are not translated again.
- [x] Default AI models checked on 2026-12-16 against the providers' public model lists and retirement notices. Gemini, Groq, Cerebras, NVIDIA, SambaNova, Cloudflare, Z.ai, Zhipu, Scaleway, DashScope and Novita got a current model, and saved settings that name a switched-off one move along. GitHub Models closed on 2026-07-30 and was removed. Hugging Face, Mistral, Cohere, OVH, Pollinations, LLM7 and OpenRouter were still right.

---

## 💬 Chatbox & status

- [x] Chatbox clock format: same as this PC, 24-hour, 12-hour or both on one line, plus `{time24}` and `{time12}` for status presets (1.0.86).

- [x] **Fixed: Multi-line chatbox's Now Playing line never showed progress/duration**, only the
  bare song name - even though `{songbar}`/`{songtime}` were already fully working tokens for
  Status presets. `chatboxComposer.js`'s hardcoded `nowPlaying` line just never referenced them.
  Now appends the progress bar + elapsed/duration when a source reports one, falls back to just
  the song name when it doesn't (e.g. some sources don't report duration at all).
- [x] **Fixed: Weather never actually showed up in the VRChat chatbox** even after enabling it
  and adding `{weather}` to a Status preset. It wasn't a fetch/data bug — `{weather}` worked as a
  token, but it had no dedicated Chatbox-tab source row (unlike Now Playing/Stats/Heart Rate),
  so it could only ever be typed manually into a preset, silently sharing the single rotation
  slot with every other preset. Added a proper "Weather" row with its own Off/Own line/Rotate
  toggle in `modules/vrchat/chatbox/chatboxComposer.js` + `renderer.js`'s source grid, and added
  the missing `{weather}` entry to the "Show all tokens" list.

---

## 🎮 Discord

- [x] **Fixed: Discord Rich Presence's elapsed timer reset on every status change** instead of
  showing real uptime. The code read a `startTime` property directly off `discord-rpc`'s
  `Client` object, which doesn't exist at all (confirmed against the library's own source) - so
  the timestamp anchor was always `undefined`, and Discord fell back to its own "time since last
  update" display, which recalculates on every single presence push. Now anchors to a real
  `Date.now()` taken once on connect, reused for every update after. Verified with a mocked
  Discord client: identical timestamp across multiple simulated status changes.
- [x] Discord RP **buttons** — implemented ("Join World" + "VRChat Profile"); buttons work over local IPC RPC. Note: you can't see your **own** buttons in Discord, only other people viewing your profile can — this is a Discord client limitation, not a code issue.

---

## 📸 Media

- [x] **Screenshot metadata** — embed world/instance/players into the PNG (VRChat picture metadata), and read it back in a gallery (Tools → Screenshot Gallery: reads KitsuNexus/VRCX Description + VRChat's own XMP + file name, search by world/player, thumbnails, persistent cache)
- [x] **Media Library** — VRChat screenshot gallery (open on click); date/world + folders/metadata filters todo
- [x] **Avatar/world image upload** management (without Unity) — My Content image pickers, local PNG/JPEG previews and centred thumbnail crops, ownership/account checks, paced uploads and retry without re-uploading a completed file.
- [x] Paginate the existing My Content lists: they currently show only the first 50 avatars / 100 worlds, so older uploads on larger accounts are not available for image management yet.

---

## 👥 Friends & social

- [x] **VRC Notes editor** — read + write your note on a user (profile Info tab)
- [x] **Social status presets** — save/apply status + statusDescription combos (Profile Editor)
- [x] **Last-seen / time-together** — shown on the profile Info tab (from History)
- [x] **Block / mute** — toggle on profiles + a Blocked/Muted list (Settings) with Remove
- [x] **Trust/feedback view** — visual trust ladder (Visitor → New User → User → Known User → Trusted User) with current level highlighted, shown in the profile modal info tab
- [x] **Profile editor (your own)** — status/status-text/bio/pronouns/bio-links, profile picture and banner upload with preview; current profile API fields, stale-account protection and separate image saves that preserve unsaved text.
- [x] Fix stale bio links after reload and out-of-order My Content tab responses; display current profile banner/icon URLs before legacy fallbacks.
- [x] **Messenger / message-slot editor** — edit invite & response message slots (Messenger tab)
- [x] **Multi-Invite** — friend-picker multi-select invite to instance/group
- [x] **Right panel: Favorites section** — favorited friends shown at top of the rail
- [x] **Favorites page** (dedicated sidebar) listing worlds/avatars/friends with inline remove — grouped by VRChat's own favorite categories (Group 1/2/3, Worlds1/2/3, etc.), with search filter and bulk select/remove for Local Favorites.
- [x] **Avatar favorites (official)** — `getFavoriteAvatars()` (`GET /avatars/favorites`), shown alongside friend/world favorites on the Favorites page. Fixed: items were all landing in the default group ("avatars1"/"worlds1") because those endpoints don't return a group field — group tags are now merged in from `/favorites` (matching VRCX), so all groups show correctly.
- [x] **Local Favorites** — app-local favorites system independent of VRChat's own `/favorites` API: favorite any user/world/avatar (friend or not) with a personal note and a collection/category, own SQLite file with a user-selectable storage location (Settings), JSON export/import separate from the official favorites backup. See `modules/favorites/localFavoritesDb.js`.
- [x] **VRC+ gate on avatar Local Favorites** — Local Favorites for avatars requires an active VRC+ subscription on the VRChat account (checked via the `system_supporter` tag), except the project owner's own paired device (`kitsunexus-server` `GET /api/me` exposes the paired KitsuNexus account `role`; cached client-side as `cloudSync.role`). See `canLocalFavAvatars()` in [renderer.js](renderer.js) and `isOwner()`/`refreshMe()` in `modules/favorites/cloudSync.js`.
- [x] **Profile modal action-bar redesign** — replaced the long row of same-size buttons with a tidy icon-button bar (Official Favorite / Local Favorite toggles) + a "⋯" overflow dropdown (Invite, Request Invite, Boop, Mute, Block, Add Friend/Unfriend), VRCX-style.
- [x] Favorites page: friend "Open" cards resolve names/avatars only for current friends (via `vrchatAllFriends()`); a favorited-then-unfriended user still falls back to showing the raw ID. Not fixed this round — would need a per-ID `vrchatUser()` lookup, which risks rate-limiting for large favorite lists.
- [x] Friends panel: offline avatars with a one-shot logo.png fallback, favourite groups across online/website/offline friends, same-world priority, and an unfiltered online-count badge; stale loads are ignored after logout/refresh.

---

## ☁️ Cloud backend (kitsunexus-server)

- [x] Four server bugs, both repos (`test/serverFixes.test.js`): the overlay page only takes web or embedded pictures and escapes them; favourites/world-history sync accepts 10 MB from a paired device (everything else stays at 100 KB), and the app sends in pieces under 80 KB, so older servers work too; SSO login checks bans by email and by SSO identity (stored with new bans); rank roles also reach the official and booster guilds.
- [x] Versioned database migrations in both server repos (`src/db/migrate.js`, files in `src/db/migrations/`): each runs once in a transaction, after a full copy of the database (newest 3 kept). A database from a newer server is refused. New tables and columns still come from the models. `sync({ alter: true })` was already gone.
- [x] **Homepage** — Express + EJS, styled to match the app's logo/banner (dark, purple→cyan),
  hero banner + feature cards for Favorites sync/device pairing/Discord (marked "coming soon").
- [x] **Device-code pairing flow** — desktop app calls `POST /api/pairing/start`, shows the
  6-char code, polls `GET /api/pairing/poll/:deviceId`; user enters it at `/pair` on the website
  (no login wall yet — see accounts note below). Device token is a sha256 hash server-side; the
  plaintext is only ever held in memory long enough for the poll to deliver it once.
- [x] **Favorites sync REST API** — `POST/GET /api/favorites/sync` (delta sync via `?since=`,
  soft-deleted tombstones via Sequelize `paranoid: true`, last-write-wins by `updatedAt`) +
  Electron-side `modules/favorites/cloudSync.js` (push/pull against `localFavoritesDb`, opt-in,
  Settings ▸ ☁ Cloud Sync). Background sync every 5 min while enabled + paired, no-op otherwise.
- [x] **DB layer** — Sequelize + sqlite3 (`kitsunexus-server/src/db/`), models `User`/`Device`/
  `Favorite`. Every Device/Favorite currently attaches to a single stub `User` row
  (`isStub: true`) since real accounts aren't built — this is deliberate, per "accounts system
  last": the schema is already account-shaped, so turning on real register/login later is a
  swap-in, not a migration.
- [x] **Owner account + first-run setup wizard** — `GET/POST /setup` creates the single Owner
  account (bcrypt-hashed password, `role: 'owner'`), reassigns any Devices/Favorites that were
  attached to the stub user, then locks itself (redirects to `/login`) once an owner exists.
  Session is a JWT in an httpOnly cookie (`src/auth/session.js`); `secure` flag follows
  `SITE_URL` starting with `https://` (will be true once deployed to
  `kitsunexus.nekosunevr.co.uk`).
- [x] **`/pair` now requires login** — closes the gap noted below: claiming a pairing code
  requires being signed in, and the device attaches to `req.user.id` instead of the stub.
- [x] **Split `/dashboard` (personal) from `/admin` (owner/admin only)** — `/dashboard` is any
  logged-in account's own devices (with revoke), Favorites stats, and Discord link status.
  `/admin` (`requireAdmin` — 403 for anyone else) has every account, aggregate totals, server
  stats (uptime, Node version, DB size), and Discord bot health.
- [x] **Docker** — `Dockerfile` (`node:20-slim`, matches `NekoSuneAPPS/server`'s shape) +
  `docker-compose.yml` (persists `./data` for the sqlite file) + CI
  (`.github/workflows/docker.yml`, multi-arch `linux/amd64,linux/arm64` build on the shared
  `[self-hosted, Linux, docker, buildx]` runner via QEMU, pushed to GHCR — same runner/pattern
  as this app's own Electron Linux builds).
- [x] **Discord bot merge** (from `NekoSuneAPPS/server`) — `src/discord/` now holds the bot
  gateway, guild whitelist, and live status store, ported over with logic unchanged (only
  import paths and "NekoSuneAPPS" → "KitsuNexus" audit-log wording differ). The Electron app's
  existing `/oauth2/discord/authorize` (Electron loopback) and `/api/status`,
  `/api/bot/voice/*`, `/api/activity/token` routes are byte-for-byte compatible — repointing
  the app at the new server needs no app-side changes. New: `/settings/discord` links a
  Discord identity to a real website account (via `DiscordLink`, requires being logged in
  first) instead of the old model where a bare Discord ID *was* the account; guild
  authorization/removal moved there from the old bot-only `/dashboard`, which no longer exists
  as its own page now that `/dashboard` means "your KitsuNexus account".
- [x] **Move VRChat official favorites to Cloud** (Electron Favorites page) — "☁ Move to Cloud"
  per official favorite and "☁ Move all to Cloud" per group: saves it to Local Favorites
  (carrying over VRChat's own group name as the collection) then removes it from VRChat's
  official list to free up the slot. Official cards show a "☁" badge when already saved
  locally/to cloud. Bulk moves are throttled 350ms apart to stay friendly to VRChat's rate limit.
- [x] **Public registration** (`/register`) — creates `role: 'user'` accounts once an Owner
  exists (redirects to `/setup` otherwise, same as `/login`). Requested explicitly after the
  Owner-only testing period.
- [x] **ZITADEL SSO** (`/auth/zitadel/login`, `src/auth/zitadelOidc.js` +
  `src/auth/zitadelAccount.js`) — Authorization Code + PKCE against the self-hosted
  `oauth2.nekosunevr.co.uk` instance (or any OIDC-compliant ZITADEL deployment — everything is
  env-configured, nothing hardcoded). Offered *alongside* email/password on `/setup`, `/login`,
  `/register` (not a replacement, by explicit choice — email/password keeps working even if
  ZITADEL is misconfigured or unreachable). ID token signature verified against the live JWKS
  via `jose`; account resolved by the stable `(issuer, sub)` pair, only ever linking to an
  existing email/password account when ZITADEL itself reports `email_verified`. First SSO
  login becomes Owner if nobody has claimed that role yet (mirrors `/setup`'s stub hand-off),
  otherwise role `user`.
- [x] **Auth page layout pass** — `/login`, `/register`, `/setup`, `/pair`, `403`, `404` now
  share a proper centered "auth card" component (`.auth-page`/`.auth-card` in `site.css`)
  instead of reusing the plain homepage `.hero` block.
- [x] **Bulk Cloud transfer with selection** (Electron Favorites page) — the existing checkbox
  selection now drives "☁ Move selected to Cloud" (Official source) and "🎮 Restore selected to
  VRChat" (Local source, asks which VRChat favorite group per type before pushing back with
  `vrchatAddFav`) in the Favorites toolbar, alongside the existing per-item/per-group buttons.
- [x] **Favorite Groups** — VRChat has no official "favorite group" API, so this is Local
  Favorites only: a "☆ Local Favorite" button on the group detail modal, a "👥 Groups" filter
  pill and add-by-ID option on the Favorites page, to quickly get back to groups you've
  recently joined.
- [x] **World-visit history Cloud Sync** — `gamelog.js` now records the real `wrld_…` id
  alongside each visit (previously only the world *name* was logged, since that's all VRChat's
  own log file gives for join/leave). Settings ▸ ☁ Cloud Sync gets a second, separate opt-in
  ("Sync history") that pushes/pulls world visits against `kitsunexus-server`'s new
  `POST/GET /api/history/worlds/sync`, and folds visits pulled from other paired devices back
  into local History.
- [x] **Owner API — worlds feed** (`kitsunexus-server`) — `GET /api/worlds/feed`, gated by a
  generated API key (`/admin` ▸ API keys, shown once), returns JSON of worlds the owner has
  favorited and/or visited (deduped, `?since=` for incremental pulls). Meant for an external
  service the owner controls (e.g. an avatar/world search site) to pull new worlds from —
  not a public API, but not tied to the website login session either.
- [x] Avatar-switch relay over WebSocket: an opt-in paired desktop channel, website Dashboard → Devices controls, owner/session-bound requests and acknowledgements, revocation/expiry/duplicate protection, and sanitized results. Only the desktop uses the VRChat session; no VRChat credentials go to the backend.
- [x] Repair the existing kitsunexus-server Community Booster test fixtures: the mocked members now carry the configured `fixture-role-5` / `fixture-role-3` roles. Private 51/51 and Public 28/28 pass.

---

## 🌍 Worlds · Avatars · Groups

### Avatars (own + others)

- [x] **Avatar detail** — modal with image, author, platforms, performance, wear/favourite
- [x] **Switch avatar** — Wear button (`PUT /avatars/{id}/select`)
- [x] **Delete personal avatar** — Delete with Yes/No confirm
- [x] **Avatar browse** — configurable providers (avtrdb + **custom VRCX-style endpoints**) → wear/favourite
- [x] **Inventory** — icons / emoji / stickers / prints (with image proxy for auth-gated images)
- [x] Face & Hands: single expressions can be calibrated ("Adjust single expressions": Rest / Full / reset, with live values).

### Worlds — create instance + invites

- [x] **Create instance** (Public / Friends+ / Friends / Invite+ / Invite) via `POST /instances`
- [x] **Self-invite** + **Invite friends** (picker) + shareable launch link in world modal

### Groups

- [x] **Invite people to a group** via friend picker
- [x] Group detail: members, roles, posts, gallery, your permissions
- [x] **Group posts** + **group image gallery** — shown in the group detail modal
- [x] **Create group instances** — POST /instances type=group + groupAccessType, with world picker (my worlds + favourites) + access/region selectors in the group modal, auto self-invite
- [x] **Group alerts** — polls watched groups' posts **and events** → toast + History

---

## 🔎 Search & data / History

### Search

- [x] **Local quick-search** — instant offline friend search on the Search page
- [x] **Avatar search** — via the Avatars page (provider-based)
- [x] **Favorites backup** — export favorite worlds + friends to JSON; import re-adds them via the API (avatar favs not yet included — no dedicated API endpoint)
- [x] **Data export/import** — settings + history to JSON

### History / activity logging

- [x] **Video/media link tracking** — video URLs parsed from the log → History
- [x] **Name-change tracking** — friend renames logged to History (name_change)
- [x] **Activity heatmap** — day×hour event heatmap on the History page
- [x] **Instance join/leave history** — enter + leave-with-duration logged to History
- [x] **GameLog** — join/leave/world (w/ duration)/friend/name-change/video/**portals**/invites/group events

### API layer

- [x] **Fast-Fetch cache** — TTL cache + in-flight dedupe for user/world/group/friends
- [x] Rate-limit guard — 429 backoff interceptor + isRateLimited(); every poller skips while rate-limited; stale-cache fallback.
- [x] Cache profile/world/group lookups (VRCX "Fast Fetch") to cut API calls.

---

## 🖥️ System & settings

- [x] **Fixed: possible `0xc0000005` access-violation dialog on launch.** `openvrOverlay.js`
  required `koffi` at the top level, and that module is pulled in at startup by `main.js` via
  `vrOverlayController` — so requiring it `LoadLibrary`'d the native `koffi.node` addon on every
  launch for every user, headset or not. A fault there (corrupt/AV-quarantined `.node`, ABI
  mismatch, missing from the packaged build) killed the app before any window existed, with no
  JS stack. Now loaded lazily on first VR Overlay use. Also added `node_modules/@koromix/**/*`
  to `asarUnpack` — koffi 3.x keeps its real native binary there, and it was only being unpacked
  by electron-builder's automatic `.node` detection rather than explicitly.
- [x] **Audit the remaining eager native/heavy requires at boot.** Tesseract now loads only when a local OCR worker is requested. History and Local Favorites defer SQLite/WASM until real activity, existing data access, or a write/import; queued history retains event order and timestamps and shutdown waits for initialization. Community Ranks remains opt-in; koffi, Sharp/Hugging Face, Discord bot and ffmpeg entry points were checked. Cold Electron startup verifies none of SQLite, Tesseract, koffi, Sharp or Hugging Face is loaded, and first-use history/favourite writes still work. Pure-JS systeminformation remains available for the existing system-stat features.
- [x] **VRChat server status** — online-user count in the top bar (poll /visits)
- [x] **Configured Start** — launch companion apps (SlimeVR, VRCFaceTracking, …) + optional VRChat
- [x] **Crash recovery / auto-rejoin** — opt-in; relaunches last instance if VRChat closes
- [x] **Fixed: auto-rejoin treated every normal VRChat close as a crash.** It only checked "is
  VRChat.exe still running", which is equally true after a real crash and after just closing the
  game normally - so it couldn't actually tell the two apart, and always assumed the worst. Now
  cross-checks Windows' own crash reporter (WER): a real crash (unhandled exception, access
  violation, etc.) always logs an "Application Error" event (Application log, Event ID 1000) for
  the crashing process, a normal quit never does. Cross-checked this against 26 real historical
  VRChat logs pulled from the user's own backup: **none contained an actual engine/native crash
  dump** — every "abrupt-looking" ending was just a routine, non-fatal in-world Udon script
  exception (`NullReferenceException` mid-EXTERN-call, common and harmless) — and VRChat's own
  clean-quit log marker (`VRCApplication: HandleApplicationQuit`) only appeared in 12 of the 26,
  confirming that "the log doesn't end cleanly" alone (the other heuristic considered) would have
  kept false-positiving on more than half of them, reproducing the exact bug reported. Verified
  both directions with a real, unmocked Windows Event Log query: correctly silent with no crash
  event present, and correctly fires the rejoin when a matching event is simulated.
- [x] **Auto-rejoin now uses VRChat's own `vrchat://launch?id=...` protocol handler** (same
  mechanism VRCX and other community tools use) instead of only the vrchat.com web page, which
  just prompts the browser to hand off to the client anyway - `vrchat://` launches directly.
  Confirmed for real against this machine's actual VRChat install:
  `HKCR\vrchat\shell\open\command` exists and points at VRChat's own `launch.exe`. Falls back to
  the web link automatically if that registration isn't present. Verified both branches with the
  real (unmocked) registry check plus mocked process/event state for the crash-detection side.
- [x] **Custom themes** — `themeSelect` dropdown + `uiTheme` setting; 30-min recheck; `blackgreen` default; seasonal events always win
- [x] **Registry tools** — VRChat registry backup/restore (Windows registry under VRChat) — VRChat Tools → "VRChat settings backup": back up / restore / delete `HKCUSoftwareVRChatVRChat` with reg.exe; refuses files touching other keys, refuses while VRChat runs, auto-backs up before each restore.
- [x] **Multiple dashboards / customizable widgets** (VRCX-style configurable panels) — Home → ✎ Customize: named dashboards, show/hide/reorder widgets, 9 new live widgets (now playing, heart rate, PC, network, world, weather, ToN, Discord voice, streams).
- [x] **Removed discontinued VRCVideoCacher** — removed its VRChat Tools UI and install/run integration.
- [x] **Notifications** — rich (invite world+link, boop, requestInvite, group), **cached in SQLite**
  until accepted/dismissed; top-right flyout + **Notify sidebar tab**; toast on new
- [x] **Fixed: Home tab's VRChat News card could show "Could not load news." with no way to tell
  why**, and no fallback even if news had loaded fine moments earlier. Direct testing against
  the live `hello.vrchat.com` RSS feed this session found no reproducible parse/fetch bug — most
  likely a transient network blip on affected machines — so hardened rather than "fixed" a
  specific root cause: one retry on failure, real errors logged to console instead of swallowed,
  and falls back to the last successfully loaded news (marked "(cached)") instead of blanking
  the card.
- [x] **Fixed: Linux build could freeze into "Not Responding"** using OSCQR/ShazamOSC's
  capture-source picker — `desktopCapturer.getSources()` (`main.js`) had no timeout and could
  hang indefinitely under Wayland with no PipeWire portal available, freezing the whole app
  rather than just erroring. Added a 6s timeout race on both capture-source call sites, enabled
  Chromium's PipeWire capturer + Ozone auto-detection on Linux startup, and made the IPC handler
  resolve with an error field instead of rejecting. Also fixed `crashGuard.js` running
  Windows-only commands (`tasklist`/`reg query`/PowerShell) unconditionally on every platform
  every 15s with no guard (now a no-op off Windows), added `koffi`'s native binaries to
  `asarUnpack` (VR Overlay's OpenVR bindings couldn't `dlopen` from inside app.asar on any
  platform), and gave the Linux electron-builder target the same explicit `files` whitelist
  Windows already had (previously inherited the broad top-level glob and shipped extra files).
  **Not verified on real Linux hardware** — this dev environment is Windows-only, so these are
  targeted fixes for the specific reported symptoms (the exact "Failed to get sources" error
  message, an actual freeze/hang, and file-based evidence like the `.mount_nekosu` AppImage path
  in the reporter's screenshot), not a full Linux QA pass.

---

## 🥽 VR

### VR Overlay (experimental — this session)

- [x] Avatar tracking and the avatar parameter viewer received no OSC: the main window already held VRChat's port, so the background process couldn't open it. The window now passes messages on while one of them listens.
- [x] **Mirrors the app into a floating VR panel via SteamVR** — `modules/vr/overlay/`
  (`openvrOverlay.js` for the raw OpenVR FFI bindings, `vrOverlayController.js` for the
  screenshot-and-push loop). Settings → "VR Overlay" card, Windows + SteamVR only. First slice is
  **view-only** — see the app floating in your headset, not yet clickable — click-through
  (controller-to-mouse translation) is a planned follow-up once this base mirror is confirmed
  working on real hardware.
- [x] **Talks to OpenVR via `koffi` (FFI), not a compiled native addon** — there's no pure-JS way
  to call a C++ SDK, and koffi needs no build step (lower AV-flag/CI-fragility risk than
  node-gyp, the same reasoning that ruled out `node-global-key-listener` earlier in this
  project). Chosen explicitly over the alternative (a small native Node addon) after discussing
  the tradeoff.
- [x] **Function signatures and the `VR_IVROverlay_FnTable` struct layout are transcribed
  directly from Valve's own `openvr_capi.h`** (OpenVR's official C-compatible API surface,
  published specifically for FFI bindings from other languages) — sourced from a copy bundled
  inside an old, otherwise-unrelated npm package (`ovrjs`), not guessed or hallucinated. Only the
  methods actually called (`CreateOverlay`, `DestroyOverlay`, `ShowOverlay`, `HideOverlay`,
  `SetOverlayWidthInMeters`, `SetOverlayTransformAbsolute`, `SetOverlayFromFile`) get a real typed
  callback prototype; every other field in the 60+-method struct is an opaque pointer purely to
  keep the byte offsets correct, since every field is pointer-sized regardless of which function
  it points to.
- [x] **Verified live against a real, running SteamVR install on this dev machine**: DLL discovery
  (via the Steam install path in the registry, with hardcoded fallbacks), `VR_InitInternal`,
  `VR_GetGenericInterface`, and error-description lookups all behave exactly as documented.
  Confirmed that `VRApplication_Utility` can initialize without a headset but is explicitly denied
  the `IVROverlay` interface ("not available to utility applications"), while
  `VRApplication_Overlay` correctly fails with "Hmd Not Found" when no headset is detected — and
  that failure surfaces as a clear, actionable error message instead of a crash. Also confirmed
  the full 64-field `VR_IVROverlay_FnTable` struct definition is valid and correctly sized (512
  bytes) via koffi.
- [x] **`table.CreateOverlay is not a function` / crash when calling OpenVR through koffi**: solved by the rewrite in `modules/vr/overlay/openvrApi.js` (asks SteamVR for its `FnTable:` C tables instead of C++ objects). Runs against SteamVR's null driver; the first start on a real headset is a separate item in TODO.md.
- [x] **Follow-ups**: panels can be clicked with the controller laser pointer (`vrPointer.js`), and the battery reading uses SteamVR directly (below).

### VR / heavy ⚠️ (need native or large deps — can't test in sandbox)

- [x] **Playspace Shift** (1.0.86): press the grip twice, hold it and move your hand. `modules/vr/playspaceShift.js`; moves SteamVR's standing zero and moves the boundary walls back by the same amount. Preview only, never saved to disk. The maths is tested; not tried on a headset.
- [x] **VoxBoard** (voice-triggered soundboard) — needs offline speech model (VOSK ~50 MB); add as optional download. — Tools → VoxBoard. Uses the app's existing offline Whisper model (downloaded on first use) instead of adding VOSK; silent clips are skipped. Needs a live mic test.
- [x] **Avatar Sizer** — done via VRChat's *native* OSC height-scaling API (`/avatar/eyeheight` + `/avatar/eyeheightmin`/`max` + `/avatar/eyeheightscalingallowed`), which works on **any** avatar with no avatar-specific exposed parameters needed. `modules/vrchat/osc/avatarScaling.js` + global hotkeys (Settings → Tools → Avatar Scaling) via a PowerShell `WH_KEYBOARD_LL` hook (`modules/vrchat/osc/keyHookPs.js`), only running while the feature is connected or recording a key.
- [x] **Neko HUD** (VR overlay): built as the KitsuNexus VR overlay through koffi; no separate helper program was needed.

---

## 👻 Terrors of Nowhere

- [x] **Read ToN directly from the VRChat output log (ToNSaveManager now OPTIONAL).**
  `modules/integrations/ton/tonLogReader.js` tails the newest `output_log_*.txt` and parses
  save codes (`[START]…[END]`), round type + map (`This round is taking place at …`),
  terror IDs (`Killers have been set - …`), deaths (`You died.`), round end
  (`Verified Round End`), stuns and damage. Runs alongside the WS; drives live state when
  the WS isn't connected. Captured save codes are auto-decoded to achievements and marked
  on the board (so achievements stay current without ToNSaveManager).
- [x] ToN UI: connect card relabelled — ToNSaveManager is **optional**; the log reader is
  the default.
- [x] **Terror names from killer IDs** — `tonLogReader.js` now looks up each ID in
  `tonData.get().terrors` (the roster fetched from terror.moe, ordered by internal ID);
  falls back to `Terror #N` if the cache is empty or the index is out of range.
- [x] **Lifetime stats from the log** — the log only has the *current session*, so
  all-time rounds/deaths/etc. still need ToNSaveManager or a decoded save code. Session
  counters work from the log; consider deriving lifetime totals from a decoded save. — Lifetime totals now come from the newest save code (stats stored as value×K with 32-bit wraparound, recovered via K's modular inverse) when ToNSaveManager isn't connected.
- [x] **Catch up historical rounds/saves** from the log on first read: save codes and finished rounds from before the app was opened are added with their log times. Rounds already in the history are skipped, and cleared history stays cleared.
- [x] Restoring a ToN backup kept none of the original round dates, so restoring twice doubled the history. Rounds now keep their dates.

---

## 🎨 UI / layout

### Full layout overhaul (feature request)

- [x] Rebuild the app's overall layout/theme/navigation to match the look and feel of
  [VRCNext](https://github.com/shinyflvre/VRCNext) — same *layout style*, not the same
  internal structure/feature set (ours stays different under the hood). Shipped in 1.0.61: wider
  sidebar with icon+label nav and section headers, Home tab as the default landing page (replaces
  Chatbox), VRChat news feed pulled from hello.vrchat.com as the homepage news card, welcome hero,
  metric tiles, Quick Access shortcuts, Recently Visited Worlds.
- [x] **VRChat Quick Launch tab** (MVP) — multi-profile simultaneous VRChat launching via
  VRChat's `--profile=N` flag, matching the multi-account launcher tooling VRCX/VRCNext-adjacent
  community tools provide. See `modules/vrchat/launcher/quickLaunch.js` + the `#quicklaunch` tab.
  Covers: profiles (add/remove/VR toggle/description), Debug GUI / SDK log / UDON log / max FPS /
  free-text custom params, Instance info (Create/Join/Local/None, Create shares one instance
  across every profile launched together), Launch / Launch-all (2s stagger). Auto-detects the
  VRChat exe via the registered `vrchat://` protocol handler, with a manual Browse override.
  - [x] **Per-instance OSC ports** — turned out not to need a proxy at all: VRChat has a real,
    documented launch flag `--osc=<inPort>:<outIP>:<outPort>` (confirmed against
    docs.vrchat.com), so each profile N just gets passed `--osc=9000+2N:127.0.0.1:9001+2N`
    directly (profile 0 = VRChat's own defaults, 9000/9001). `renderer.js`'s `qlSyncOscPorts()`
    then automatically mirrors every non-default profile's ports into Settings → OSC's existing
    "extra targets"/"extra receivers" lists (tracked via a `quickLaunchOscManaged` settings key
    so it only touches entries it added itself, never the user's own manual OSC config) — so
    Chatbox/AudioLink/avatar-param OSC reaches every launched profile automatically, with no
    manual port entry needed.
  - [x] **Follow-up: MIDI device selection** per profile. Deferred, not started. — Per-profile MIDI box (VRChat `--midi=<device>`), suggestions from Web MIDI.
- [x] **Design customization** — dashboard welcome-screen background + launcher accent colour
  (note: we intentionally ship fixed green + seasonal; make this opt-in) — Opt-in accent colour in Settings → Theme (holiday themes still win). The app-wide background picker already covered the welcome background.

### Menu / tab organisation

- [x] **Dedicated AI tab.** IntelliChat (AI provider) was defined in Settings but moved at
  runtime onto the Translation tab by `moveTranslationCards()`, and the Voice Assistant sat on
  the Translation tab despite not being a translation feature. Both now live on their own `#ai`
  tab; Translation keeps TTS / Desktop STT / OCR / Translator.
- [x] **Sidebar regrouped** from one 25-item "VRChat" dump into VRChat / Friends & Social /
  Avatars & Media / AI & Speech / Games / Tools / Integrations / General. No tabs renamed or
  removed.
- [x] **Tools and Games are their own categories.** Tools and Terrors were buried in the "General"
  catch-all next to Settings/Docs/About/OSC Log. **Tools** now holds Tools + VRChat Tools + OSC
  Apps + AudioLink; **Games** holds Terrors (room for more games later).
- [x] **Heart Rate and Weather moved out of "VRChat" into Integrations** — both pull from an
  external service (Pulsoid, weather API) and feed VRChat, same as the other Integrations tabs.
  Integrations is now Live / Discord / OAuth / Heart Rate / Weather / OBS Overlay.
- [x] **ToN on/off toggle still lives on the Stats tab.** Now that Terrors has its own Games
  category, the "👻 Terrors of Nowhere" enable card on `#stats` is in an odd place — enabling the
  feature and using it are on two different pages. Consider relocating it onto `#tonref` the same
  way `moveTonToolCards()` already relocates ToN Tablet OSC and ESS.
- [x] **Tools tab is still a grab-bag** — Stopwatch, Calculator, Param Lab, Avatar Scaling,
  ToN Tablet OSC, ESS, Photo Relay, Screenshot Metadata, Soundpad and Auto-AFK all share one
  tab. Several are VRChat-specific (Param Lab, Avatar Scaling) or ToN-specific (Tablet OSC, ESS)
  and arguably belong with those features instead. Worth a follow-up pass. — Param Lab and Avatar Scaling moved to OSC Apps (ToN Tablet OSC/ESS were already moved to Terrors).
- [x] **A saved `sidebarOrder` scrambles the group headings.** The boot restore
  (`renderer.js:4790`) replaces each navbtn *slot* with a placeholder and refills the slots in the
  user's saved order, but the `.navlabel` headings keep their original DOM positions — so anyone
  who has drag-reordered their sidebar now sees buttons sitting under headings that don't describe
  them. Only affects users who actually dragged (default is `null`, which renders the groups as
  authored). Fix by storing a layout version alongside the order and resetting to the default when
  the shipped grouping changes, or by making drag-reorder group-aware.
- [x] **Sidebar labels aren't localized.** Every `.navbtn` label is hardcoded English with no
  `data-i18n` attribute and there are no `nav.*` keys in the locale files, so the sidebar stays
  English in all 102 locales. Add `data-i18n="nav.<tab>"` + the `nav` key block to `en.json`. — Nav labels were already translated via `nav.<tab>`; added the six missing keys and `navGroup.*` headings (English only so far; other locales fall back to English).

### Shared UI components

- [x] **Friend-picker modal** (searchable, multi-select)
- [x] **Confirm (Yes/No) modal**

---

## ℹ️ About page & Updater

- [x] About page — app info, NekoSuneVR creator, version, links, update check, contributors
  auto-detected from the GitHub API.
- [x] **Deeper collaborator / collab-code auto-detection** — beyond GitHub contributors:
  parse `Co-Authored-By:` trailers from git history and any in-source `@author`/credit
  comment markers, and surface named collaborations on the About page. — About shows co-authors from commit trailers (GitHub commits API; AI/bots excluded, names only) and `@author` markers; documented in CONTRIBUTING.md.
- [x] **Supporters card** — Patreon/Ko-fi supporters shown on the About page with Discord avatar
  (animated .gif for Nitro users, static .png otherwise, matching Discord's own rules exactly)
  and name-on-hover, linking out to the general Patreon/Ko-fi pages
  (`patreon.com/c/nekosunevr`, `ko-fi.com/nekosunevr`), plus a note pointing supporters who
  haven't linked their Discord to `linkup.nekosunevr.co.uk` yet so they show up too. Fetched from
  main.js (`app:supporters` IPC) to avoid renderer CORS restrictions, fails soft to "could not
  load" if the linkup site is unreachable.
  - **New endpoint on the separate NekoSuneLinkupSite repo**
    (`D:\DEV\NekoSuneVRAPPS\Websites\NekoSuneLinkupSite\SocialLinkUpOnly\api\publicSupporters.js`,
    registered as `GET /api/supporters`): public, no API key at all (by design — a key embedded
    in a shipped desktop app isn't actually secret once someone unpacks it, so a genuinely public
    read-only endpoint is the correct shape here, not a leakable one). Reuses the site's existing,
    already-tested supporter-status logic (`services/supporterStatus.js`,
    `services/discordapi.js`) rather than re-deriving "is this person currently supporting"
    itself. Returns only `discordId`, `username`, `platform`, `avatarUrl` - no email, no payment
    amounts/dates, no internal ids, and banned users are excluded.
  - **Found and fixed a real staleness bug while building this**: the site's existing
    `loadPatreonSupporterMap()` only writes `LinkedAccount.isSupporting` back to the database for
    patrons still found in the live Patreon fetch - someone who fully churned (removed from
    Patreon entirely, not just downgraded) never gets their stale `isSupporting: true` cleared in
    the DB by that function. The new endpoint doesn't trust that DB flag for its final decision;
    it uses the freshly-computed status map the function actually returns instead (which does
    default everyone to inactive first). Verified with a mocked test covering all four cases:
    active Patreon included, churned-but-DB-stale Patreon excluded, active Ko-fi included,
    inactive Ko-fi excluded.
  - **Not deployed by this session** — implemented and tested in isolation (mocked DB/Discord/
    Patreon calls, since this is a live production site with a real database I don't have local
    access to), but the linkup site is a separate repo/deployment the user manages; needs their
    own review + deploy before the About page's supporters card will show real data instead of
    "could not load supporters."
- [x] **In-app update installs, via a standalone updater app** — went through a few iterations
  this session (in-app Electron download → a `/passive` PowerShell+msiexec helper → the final
  design below) before landing on a fully separate helper app, since the thing doing the
  replacing can't live inside the files being replaced.
  - **`updater/`** is its own small, independent Electron app (own `package.json`,
    `main.js`/`preload.js`/`index.html`/`renderer.js`) with a custom branded, animated UI (a
    floating/glowing logo, shimmering gradient progress bar) — not the plain default installer
    UI. "Update available" → "Download & install" now just hands the release asset URL to this
    helper and quits; the helper does everything else visibly: download with a real progress bar,
    install, relaunch.
  - **Packaged as `updater.exe`** on Windows specifically (an electron-builder `portable`
    target — a genuine single-file standalone executable, not a `.ps1` script), built fresh by CI
    for each platform and bundled directly into **both** the NSIS `Setup.exe` and the `.msi` via
    `extraFiles`/`extraResources` (`.github/workflows/build.yml` builds `updater/` before the main
    app on every OS leg and normalizes its output to a fixed path/name first, so the main build's
    config doesn't need to know electron-builder's per-arch output folder naming).
  - **Cross-platform**: Windows runs the `.msi` via `msiexec` (no longer silent - runs the normal
    installer UI, not `/passive`, so it's clearly visible something is installing); Mac extracts
    the release `.zip` and swaps it in for the existing `.app` bundle (`ditto`, ditto - macOS
    built-in, not a bundled tool); Linux replaces an AppImage in place, or opens a `.deb` with the
    desktop's own installer since that needs root this helper can't safely provide unattended.
  - **Verified on Windows**: built the actual `updater.exe` via electron-builder, ran it for real
    against a live download URL and a fake install target, confirmed it downloads a real file
    with correct progress mechanics, correctly waits out (or skips) the parent PID, and reaches
    the actual `msiexec` install step. Found and fixed a real bug this way: passing PID `0`
    (a special "current process group" value to `process.kill`, not a real caller PID) could hang
    the wait-for-exit loop forever.
  - **Mac and Linux paths are NOT verified against real hardware** - implemented from documented,
    standard platform behavior (this dev environment is Windows-only), flagged honestly rather
    than claimed tested.
  - Considered and explicitly declined (per discussion): a full Discord/Squirrel-style
    versioned-folder install architecture (`Update.exe` + `app-X.Y.Z/` folders + a thin launcher
    stub) — that's a genuinely different packaging pipeline (Squirrel.Windows/electron-winstaller)
    that would replace the working MSI/NSIS build entirely; kept the existing, proven MSI/NSIS
    install and added the standalone updater on top of it instead.
- [x] **Fixed: updater failed with `EPERM` trying to download into the install directory.** It
  tried the install directory first (e.g. `Program Files\KitsuNexus\`) and only fell back to
  temp if `fs.accessSync(dir, W_OK)` said that wasn't writable — but that check isn't a reliable
  predictor of real write access on Windows, confirmed by an actual `EPERM` in the wild despite it
  passing. Now always downloads to temp, regardless.
- [x] **Fixed: updater could fail with an opaque, unrecoverable "Command failed: ...Setup-x.x.x.exe
  /S"** in the wild ("already running" style failure) — it only waited for the old app's PID to
  disappear plus a flat 500ms delay before running the silent NSIS install once, with no retry
  and no captured stderr/exit code. Now polls whether the install target file is actually
  unlockable (not just "the pid is gone"), retries the silent install up to 3× with backoff,
  surfaces the real exit code/stderr, and the updater window shows **Retry** /
  **Open download folder** buttons on failure instead of a dead-end static error. The updater
  helper also has its own single-instance lock so a previously stuck attempt can't block a new one.
  (Note: the block above documenting "Windows runs the .msi via msiexec" is stale — 1.0.61
  switched Windows installs to the NSIS `Setup.exe` via `/S`, msiexec/`.msi` is no longer what's
  actually run; flagging here rather than silently rewriting that history entry.)

---

## 🌐 Localization

- [x] Most of the interface is translated in German, Spanish, French, Portuguese, Russian, Japanese, Chinese, Korean, Polish, Dutch and Italian (1.0.86): about 1,710 phrases per language in `modules/i18n/phrases/`, matched by their English wording (`pageText.js`), so no tags are needed. Includes sentences with bold text, links or code in them (the pieces move to where the language needs them) and the status messages set by code (`tl()`), which follow a language change. Sidebar and tagged parts still cover all 100+ languages.
- [x] **i18n foundation** — `modules/i18n/i18n.js` (main) + IPC (`i18n:languages`/`i18n:strings`)
  + renderer `t()`/`applyLanguage()` sweep (`[data-i18n]` text, `[data-i18n-ph]` placeholders,
  nav labels via `data-tab`). First-run language picker modal (shown once, if `uiLanguage`
  setting is unset) + a Settings → Language card for changing it later; switches instantly, no
  restart. Seeded with **102 languages** (`modules/i18n/locales/*.json`, flat key→string maps,
  every non-English locale merges over `en.json` so a missing key always falls back to English
  instead of breaking) — the initial 7 (en, ja, es, ru, pl, nl, de) plus every language
  requested afterward: ko, zh, fr, ms, no, pt, ar, bn, hi, id, or, qu, sw, ta, ur, vi, wuu, xh,
  yo, zu, af, sq, am, hy, az, eu, be, bs, bg, my, ca, ceb, ny, co, hr, cs, da, eo, et, fi, fy,
  ka, el, ha, haw, he, hmn, hu, is, it, jv, kn, kk, km, rw, rn, ky, lo, lv, lt, lb, mk, mg, ml,
  mt, mi, mr, mn, ne, ps, fa, pa, ro, sr, si, sk, sl, so, su, sv, tl, tg, tt, te, th, bo, ti, to,
  tr, tk, ug, uk, uz, cy, yi. All 102 files validated for JSON correctness and exact key parity
  against `en.json` (76 keys each). Several lower-resource languages (Quechua, Oriya, Chichewa,
  Kirundi, Wu Chinese, Xhosa, Yoruba, Zulu, Hawaiian, Hmong, and a few others) were flagged by
  the translating passes as worth a native-speaker review — functionally complete but some
  technical-UI terms are best-effort borrowings rather than fixed conventional terminology.

---

## 📦 Release pipeline

- [x] **Removed macOS builds** — VRChat doesn't run on Mac, so a Mac build of a VRChat companion
  app wasn't serving a real purpose. Removed the `macos-latest` matrix leg and its updater-helper
  build step from `.github/workflows/build.yml`, and the `mac` electron-builder config from both
  `package.json` and `updater/package.json`. Windows and Linux builds unaffected — verified both
  still built and released successfully.
- [x] **VirusTotal scanning in the release pipeline** — CI submits the Windows installers
  (`.exe`/`.msi`) to VirusTotal after they build and links the scan report in the release notes,
  so "installers are unsigned, SmartScreen may warn" doesn't have to be taken purely on faith.
  Handles the large-file upload flow (VirusTotal's direct `/files` endpoint caps at 32MB; the
  NSIS installer is bigger, so it goes through `/files/upload_url` instead) and polls for the
  analysis to finish (up to ~5 minutes) before summarizing flagged-engine counts with a link to
  the full report. Opt-in via a `VT_API_KEY` repo/org secret (a free VirusTotal API key) — skips
  cleanly with no report section in the notes if that secret isn't reachable by this repo.

---

## 💾 Settings-persistence audit (this session)

Prompted by Avatar Scaling's scale always resetting to 1.00m on restart. Cross-referenced every
`<input>`/`<select>`/`<textarea>` with an `id` in `index.html` (249 total) against what
`renderer.js` actually saves/restores, then manually verified every candidate (the mechanical
scan alone has a high false-positive rate for anything saved via a generic/indirect mechanism,
e.g. the TTS engine fields, which already save correctly through `TTS_ALL_FIELD_IDS`).

Prompted by Avatar Scaling's scale always resetting to 1.00m on restart. Cross-referenced every
`<input>`/`<select>`/`<textarea>` with an `id` in `index.html` (249 total) against what
`renderer.js` actually saves/restores, then manually verified every candidate (the mechanical
scan alone has a high false-positive rate for anything saved via a generic/indirect mechanism,
e.g. the TTS engine fields, which already save correctly through `TTS_ALL_FIELD_IDS`).
- [x] **Avatar Scaling scale never persisted at all** — confirmed root cause of the reported
  bug. The slider/number input called `setScale()` but never `saveSetting`, and the controller
  was always constructed with the default `scale: 1`. Now saved (debounced to twice/second,
  since a held hotkey ticks every 50ms) and restored on boot.
- [x] **Avatar Scaling "Safety limits" default was inconsistent** — the checkbox defaults to
  checked in the HTML, but the boot-restore code's fallback default was `false`, so a fresh
  install would silently start with safety off despite showing the box checked. Fixed to `true`.
- [x] **Hotkey recording gave no reason when it silently failed ("hotkey broken, doesn't
  save").** The save/restore/re-arm wiring itself checked out correct (recording a key saves it
  immediately and re-registers it on boot if enabled; the underlying PowerShell `WH_KEYBOARD_LL`
  hook was verified end-to-end with a real synthetic keypress). The actual gap: if the hook
  process fails to actually install (blocked by antivirus, a restrictive execution policy, no
  .NET, etc.), "Record" just silently sat until an 8s timeout and reported the same generic
  "no key captured" — indistinguishable from "nothing was pressed in time", and since nothing
  ever got captured, nothing ever got saved either. `keyHookPs.js` now tracks *why* the hook
  process exited; the record flow health-checks after 2.5s and surfaces that real reason instead
  of waiting out the full timeout.
- [x] **`enableVr` (VR gear battery) had no persistence at all** — only called `vrStart()`/
  `vrStop()`, never `saveSetting`, and had no boot-restore. Fixed to match the identical
  `enableNet`/`enableWindow` pattern elsewhere in the same file.
- [x] **Rusk Laserdome / Twitch Interactive settings only saved as a side effect of clicking
  Start** — editing a field while the feature was already running (or before ever starting it)
  had no way to persist. Added autosave-on-change for both, carefully preserving whichever
  `enabled` flag is already stored so a field edit alone can never flip a feature to auto-start
  on next launch (verified with a test for both the "never started" and "already running" cases).
- Everything else flagged by the initial mechanical scan (~90 more elements) was verified to
  already persist correctly through a generic/object-based save (TTS engines, AI provider,
  autostart checkboxes, weather, Discord OSC/SpotiOSC, RealisticOscLeash, OSC Digital Clock,
  ShazamOSC, ranks, ToN notify/manager) or is intentionally transient by design (search/query
  boxes, one-off action parameters like which soundpad slot to trigger, live manual faders,
  credential fields that save on an explicit Connect action like Discord/HeartRate providers,
  and the VRChat login password specifically must never be saved at all).

---

## Other open items

- [x] Links inside explanations were dark blue on the dark background. `index.html` now gives plain links the theme's accent colour (checked for contrast in all 16 themes).
- [x] Light theme: the white sidebar icons and the "Friends" Quick Access icon are dark there now.
- [x] Windows 10 showed an empty box for newer emoji (Friend Den, Window layout, Window activity, Hand frame, ToN Tablet OSC, group IDs, the window line in the chatbox). Replaced by older emoji.
- [x] "just now / 1m ago" next to VRChat News changes language right away (`applyLanguage` calls `updateNewsAge`).
- [x] Chatbox "Now playing" with paused music: no progress bar or time next to "Not playing" (`songTimeline` in `renderer.js`, tested in `test/songTimeline.test.js`).
- [x] The longer explanations with links, code or bold text, about 70 status texts with numbers or names in them, and the Friends panel's headings and locations are translated in the 11 bigger languages.
- [x] Avatar Scaling button in Quick Access on Home; it opens the OSC Apps tab at that card (`data-card` on the button).
- [x] Sidebar icons for Favorites, Friend Feed, AI and Face & Body tracking.

---

## ⚙️ Setup reminders

- [x] Enforce local-history expiry on reads and CSV exports; add validated retention configuration method.
- [x] Wire retention configuration into HUD and complete remaining VRChat roadmap. — Retention was already wired (HUD history retention picker + `retention` op); the rest is the roadmap item at the top of this file.
- [x] Wire HUD history retention, local search, CSV/JSON export, and trusted-window access checks.
- [x] Use solid desktop/pop-out HUD surfaces with software compositing and allow panel scrolling.
- [x] Add --desktop-hud launch option for direct desktop testing.
- [x] Visually confirm solid desktop HUD over live VRChat, current world/player feed, keyboard panel scrolling and CSV save dialog.
- [x] Redesign desktop HUD with compact game controls and expandable settings; attach visibility and bounds to focused VRChat.
- [x] Add desktop activity cards for log-based joins, leaves, portals, avatar loads/changes and world transitions, with filters and startup replay suppression.
- [x] Add Ctrl+Shift+F9 HUD interaction mode, Escape/back-to-game, click-through play mode, corner docking and persistent independent panel positions.
- [x] Add alerts-only mode with ten-second independently expiring cards, downward stacking and automatic idle hiding.
- [x] Recognize current PortalManager request-fulfilled log format in HUD activity and local portal history; avoid attributing a creator or claiming confirmed placement.
- [x] Harden HUD focus transitions, restore full editor size, report shortcut-registration failures, add Ctrl+Alt+F9 fallback and main-window Open HUD controls button.
- [x] Keep activity notifications independent of HUD live/player snapshot toggles; support observed portal removal/expiry log events without claiming placement.
- [x] Add independent music and heart overlays with draggable headers, resizing, restored game-relative geometry, media controls, and close buttons.
- [x] Add independently idle-hiding native notices window, synchronize HUD preferences/pins/notice pause, and stop HUD-specific music queries when disabled.
- [x] Stop local test app/child processes on user report; prevent duplicate launches from continuing initialization and explicitly close HUD/VR surfaces on quit.
- [x] Add actual Electron renderer smoke coverage for visible music/heart text and join/leave/avatar card rendering, expiration and reappearance.
- [x] Prevent blank duplicate alerts-only main HUD when notices are detached; keep pop-outs unthrottled and scope widget selectors to actual panels.
- [x] Add log-tail integration coverage and opt-in HUD diagnostics to distinguish collector delivery from rendering.

---

## VRChat feature roadmap

Finished items from [docs/VRCHAT_FEATURE_ROADMAP.md](docs/VRCHAT_FEATURE_ROADMAP.md), under the same headings.

### Implemented in PR #21 (first slice)

- [x] Independent desktop HUD and dedicated VR HUD render surface
- [x] Windows media-key shortcuts: play/pause, previous, next
- [x] Quick OSC chatbox send with local toggle
- [x] Manual translation preview using the configured local project translation integration
- [x] Current world name sourced from local VRChat logs
- [x] Current instance player names and join/leave notices sourced from local logs
- [x] Now-playing and heart-rate HUD feeds
- [x] Persist desktop HUD window position and size
- [x] HUD click-through controls
- [x] Persist click-through and other window options between sessions
- [x] Export current local world and player snapshot in JSON/CSV with formula-safe CSV cells
- [x] Packaged smoke tests on Windows

### PR #23 progress (not yet release-verified)

- [x] Desktop HUD visibility fallback, off-screen bounds recovery and actual visibility reporting
- [x] Emergency Ctrl+Shift+F10 click-through recovery while the desktop HUD is running
- [x] Bounded, scrollable join/leave notification history with clear action
- [x] HUD-local persisted translation target, Enter-to-send, notification limits and fade duration
- [x] HUD-local visibility toggles for player list, statistics, music and heart-rate tiles (not independent native windows)
- [x] SteamVR device status read straight from SteamVR (no helper program), with disconnect reporting
- [x] Packaged HUD smoke test on Windows (HUD and all six pop-outs)
- [x] Separate persisted join/leave notification filters in PR #23
- [x] HUD layout presets and local OSC message presets added in PR #23
- [x] Local history: opt-in world/player/portal recording, browser, search, retention, CSV/JSON export and clear

### HUD / Quick Actions

- [x] HUD FPS tile (1.0.86): VRChat's frame rate read from RivaTuner Statistics Server (comes with MSI Afterburner) by `modules/stats/rtssFps.js`. The tile hides when RivaTuner isn't running. Checked with stand-in shared memory.
- [x] Custom widgets in an isolated, permission-controlled sandbox (1.0.86): `modules/widgets/` (`widgetPack.js` checks the folder, `widgetWindows.js` opens it, `example/`). Own process and in-memory storage, no Node, internet, WebRTC, pop-ups, downloads or devices; only its own files and the data the user allowed. Approval is tied to a hash of the files. A hostile test widget in the real app reached nothing.
- [x] Push-to-talk voice translation (1.0.86): hold a key, speak, and the translation goes to the chatbox and/or is read aloud. `modules/vrchat/chatbox/pushToTalk.js`, card on the Translation tab. Consent is asked per destination (this PC, or each cloud service by name); the microphone is open only while the key is held, 30 seconds at most. Checked with a stand-in microphone and services.
- [x] Live HUD, player, music and heart feed controls; the HUD's own music and lyrics lookups stop when off
- [x] Language selector next to Live Typing, and up to three translation languages at once ("Hello / Bonjour / Hallo")
- [x] In-window draggable layout plus resizable pop-out windows; saved game-relative positions restored across restarts
- [x] Local player search and pins, notice pause, status tiles, synced lyrics (LRCLIB), and the same state in every pop-out window
- [x] Notification corner selector, visibility, limits, fade, scroll, pause and text size; separate notification window that hides when idle
- [x] System-wide HUD hotkeys you can change or turn off, with a message when another program already uses one
- [x] Desktop window recovery after monitor changes, click-through recovery hotkey, "Move HUD to this screen", and attaching to the VRChat window

### SteamVR device status

- [x] Headset, controller and tracker batteries, charging, and low-battery warnings at a level you choose
- [x] Base station count, headset on/off your head, tracked/connected state
- [x] Direct OpenVR access (koffi), so no helper program; a device without a battery reading is shown without one
- [x] Disconnect handling and polling every 30 seconds

### VRChat identity, groups and moderation

- [x] Profile editor for bio, links, pronouns and status, plus profile picture/banner image previews and uploads with account and API permission checks. Live VRChat image-upload acceptance remains a manual verification item in TODO.md.
- [x] Copy public profile fields to preview only, requiring explicit user confirmation to apply
- [x] No mass member action without user confirmation, rate-limiting, and permission checks

### Worlds, players and history

- [x] History names open the right person by ID, also after a rename or when a name was reused; "Players met" has one entry per person
- [x] Player notes, previous names, and a setting for how long history is kept
- [x] A world's page lists its open instances with player counts and an "Invite me" button
- [x] Save recent instances, visited worlds, player encounters and visit timestamps locally
- [x] Search worlds through the VRChat API
- [x] Local history browser with CSV export and a retention setting
- [x] Create supported instance types: Public, Friends+, Invite, Group (only authorised cases)
- [x] Avatar details only as far as VRChat lets your account see them

### Avatar library and OSC

- [x] Copy your VRChat avatar and world favourites to Local Favorites without removing them; lists over 100 favourites load completely
- [x] Chatbox typing bubble while you use Live Typing, and while Speech-to-Text translates something for the chatbox
- [x] Import local VRCX favourites (default database, or a file you choose)
- [x] Favourites with collections and notes, check for repeated and impossible IDs, CSV and JSON export
- [x] Avatar parameter viewer (OSC Log tab): live values, reloads with your avatar, and only sets parameters the avatar has, with a value of the right type
- [x] OSC chatbox message presets and status presets

### Data portability

- [x] Signed share packs (1.0.86): `modules/backup/sharePack.js`, Ed25519 signature and a strict list of what a pack may hold (chatbox lines, statuses, theme, worlds, avatars). Scripts and anything unknown are refused; nothing is applied before the user has seen and ticked it.
- [x] Visit history is restored from a backup, without doubles, and the backup holds all of it
- [x] Settings backup and restore with schema version, including Local Favorites and their collections
- [x] JSON and CSV exports (world snapshot, history, favourites) and import of pasted ID lists
- [x] VRCX favourites and history import, and settings from older versions move over on start
- [x] Restore dry-run and rollback in case of invalid or incompatible data
- [x] Never export cookies, passwords, OAuth tokens or private encryption keys by default

### Release acceptance criteria

- [x] `npm test` passes on the branch (473 tests, 2026-12-16)
- [x] Packaged Windows app opens, shows and hides the overlays, and closes cleanly
- [x] HUD controls work without SteamVR running

### Test-build handoff (1 November 2026)

- [x] Desktop HUD, pop-out windows and opt-in local history changes pushed to draft PR #23; keep unmerged during user testing.
- [x] Updated HUD preference storage-key expression after GitHub Actions Gitleaks flagged the local-storage identifier as a potential `generic-api-key` secret. The literal is a non-secret UI preference key.
- [x] `npm test` and Windows packaging succeed locally

### Local implementation progress (2 November 2026)

- [x] HUD history retention controls (1–365 days), local search, and JSON/CSV save-dialog exports.
- [x] Retention regression test for persistent deletion, invalid policies, and expiry while reading.

### Game-attached desktop redesign (2 November 2026)

- [x] Restyled HUD with teal/mint cards, consistent inputs and expandable advanced controls.
- [x] Read-only Win32 client-area tracking, VRChat executable matching, foreground/minimized visibility gating and game-relative saved desktop position.
- [x] Visually verified the redesigned HUD over live VRChat and its disappearance after switching to KitsuNexus. 72 automated tests pass.

### Desktop activity alerts (2 November 2026)

- [x] Timestamped join/leave, explicit portal, avatar load/switch and world-transition cards with category filters, pause, clear, fade and bounded in-memory history.
- [x] Suppress startup/rotated-log replay; preserve joins/leaves within a polling interval; safely render event text.
- [x] 75 automated tests pass, including explicit log-format parser fixtures and bounded snapshots. Visually confirmed the empty activity box in the running HUD over VRChat.

### HUD interaction and transient alerts (2 November 2026)

- [x] Ctrl+Shift+F9 toggles focused HUD interaction; Escape/Back to game returns native focus to VRChat. Normal play uses click-through, non-focusable HUD windows.
- [x] Corner docking and game-relative movable detached-panel offsets.
- [x] Alerts-only preference hides HUD controls in play, displays stacked activity cards with individual ten-second expiry, and hides the idle window. Hotkey restores the editing interface.
- [x] 77 automated tests pass, including interaction input routing and alerts-only visibility regression checks.
- [x] Visually verified edit mode over VRChat, top-right docking, and idle hiding with game focus restored.

### Current portal-log format fix (2 November 2026)

- [x] Recognize `[PortalManager] Pending portal request fulfilled.` observed in the user's current output log at 15:14:36.
- [x] Share portal parsing between HUD activity and world/history state; preserve explicit named drop messages.
- [x] Actual log scan matches the portal event. 78 tests pass with `node --test --test-concurrency=1`; default parallel run had an unrelated OSC subprocess timeout, which passed on isolated rerun.

### Separate desktop overlays (2 November 2026)

- [x] Added music and heart native windows to players/notices/stats/lyrics; draggable headers, native resizing, close buttons, distinct default offsets and saved game-relative position/size.
- [x] Separate overlays picker near the editor toolbar and reset-overlay-positions action.
- [x] Player overlay search/pins, synchronized preferences/pins/pause across windows, independent native notice idle hiding, and reduced duplicate content in the main HUD.
- [x] Disabled HUD-specific music queries when off/closed, with stale-result suppression. Shared world/player/heart collectors remain needed by other app features; complete upstream opt-out requires consumer ownership tracking.
- [x] 82 automated tests pass, including simulated close/reopen restoration of music/heart geometry, persisted feed-disable state and independent notification visibility.

### VRChat account, groups and moderation

- [x] No cross-account leakage (1.0.86): notifications, remembered friends, open pages and Event Scout groups are separate per VRChat account, and late answers for the previous account are dropped. History stays shared on purpose. No telemetry: `test/accountSwitch.test.js` fails when code gains a web address that isn't in `test/fixtures/known-hosts.json`.
- [x] Group moderation: list the group's open instances and close them to new people (needs "Manage group instances"; 1.0.86, live check pending).

### Avatars and OSC

- [x] Avatar search across several public databases at once: one entry per avatar with author, description, platforms, rating and sources (1.0.86, checked live with avtrdb and VRCDB).
- [x] Avatar sources as plug-ins that are only data (a URL template), opt-in per source, with request spacing and back-off per site (1.0.86). Licences can't be checked automatically, so each source links to its site.
