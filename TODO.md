## Independent KitsuNexus HUD work

- [x] Fix Nightly packaging's tar/node-gyp API mismatch by removing only Discord RPC's unused optional native protocol helper before rebuilding; retain tar 8 security fixes, the 1.0.86 base version, and advance the nightly attempt suffix after failed runs.

- [x] Make the ToN lifetime-stat regression test independent of the ignored local research folder by tracking a synthetic fixture.

- [x] Add a priority 20-second possible-lobby-crash overlay for more than five distinct players leaving in one second, with disconnect audio, cooldown, replay/own-exit suppression and Overlay controls.
- [ ] Verify mass-departure detection against a live VRChat incident; departures alone cannot confirm the cause.

- [x] Add centred 20-second desktop notifications with a one-shot disconnect sound for VRChat staff and users on your block list, plus Overlay controls and a test button.
- [x] Keep staff-joined and named blocked-player notices separate, including two queued notices when a player matches both.
- [ ] Verify staff/block-list join alerts with a live signed-in VRChat session (including blocked-player log visibility); desktop notifications do not appear inside a VR headset.

- [x] Persist HUD overlay interaction settings.
- [x] Save current world snapshot as JSON or CSV.
- [ ] Verify with Windows Electron and physical SteamVR headset.


- [x] Quick Actions: media play/pause/previous/next, OSC chat, translation preview and target language choice.
- [x] Current-instance player names and join/leave notices from local VRChat logs.
- [x] Saved desktop overlay position/size, dedicated drag header, state replay and async now-playing updates.
- [~] Translate the new `nav.home/quicklaunch/favorites/feed/ai/facetracking` and `navGroup.*` keys into the other 101 locales (they show English until then). — Done for 20 major languages (de ja es fr ru pl nl ko zh pt it tr uk sv ar hi id vi th cs); the other 81 still show English.
- [ ] Repair the kitsunexus-server Community Booster role-fixture tests in that checkout's own branch (see Server section).
- [x] Christmas theme decorated like Halloween: falling snow, fairy lights, snow drifts, winter-night art, tree, sleigh, Christmas countdown (assets/xmas.css + xmas-*.svg).
- [~] Check the snow's CPU cost on a low-end PC with hardware acceleration off (it animates two full-window layers with transforms; Settings → Theme can switch it off). Measured ~1–2% on a mid-range PC; Low-end PC mode now removes it entirely. Still untested on a real low-end PC.
- [x] Settings → ⚡ Performance & readability: Full / Reduce motion / Low-end PC effects, dyslexia-friendly Easy-read mode, 100–140% interface size.
- [x] Pause all decorations while the main window is in the tray (backgroundThrottling:false hid it from document.hidden); twinkle/sleigh made compositor-only.
- [x] ShazamOSC / Desktop STT: request the unused screen video at 1 fps / 320×180 (full-rate Desktop Duplication lagged the cursor and held full frames in memory).
- [x] Verify ShazamOSC and Desktop STT still receive system audio with the 1 fps video constraint (isolated Electron 42 test: a 440 Hz tone played by another process was captured; video delivered at 320×180 @ 1). Still worth a check in the installed build with a real song.
- [x] Jarvis instant-replay buffer capped to 720p @ 15 fps, 1.5 Mbps (was full desktop at native rate).
- [x] VR overlay phase 1: panel manifests, placement/layout maths + saved layouts, panel manager with fake-backend tests; off-screen render check of every panel and a VR join alert.
- [x] Join alerts (staff / blocked player / lobby crash / KitsuNexus safety) mirrored into VR as a head-locked pop-up.
- [x] VR overlay phase 2: wrist bar page (vrWrist.html + vrWristPreload.js, buttons to open panels, layout mode, layout switching) and panels resizing to fit their content (vrPanelPreload.js). main.js must register `vr:wrist-action` (handle) and `vr:panel-size` (on) in phase 3.
- [x] VR overlay phase 3: openvrApi (FnTable bindings), backend (room/head/controller anchors, SetOverlayRaw RGBA frames), controller wired to Start VR overlay, HUD data + alerts + music demand, IPC for wrist/panel size. Old openvrOverlay.js removed (was broken: no FnTable: prefix, fields called directly).
- [ ] Zero-copy GPU frames (Electron offscreen useSharedTexture → SetOverlayTexture with a DXGI shared handle). Frames now go through our own D3D11 texture (CPU upload); zero-copy still open. Not done: Electron hands out NT handles, OpenVR's DXGISharedHandle type expects legacy shared handles; needs a headset to try.
- [ ] Headset: first real start of the new overlay. Check every panel appears, wrist attaches, alerts pop up, colours look right (Electron bitmaps are premultiplied alpha; SetOverlayRaw may expect straight alpha, so watch for dark edges).
- [x] Hand frame: gesture maths + state machine, outline overlay, controller buzz, VRChat-window capture, six modes (photo, VRChat photos, translate (+chatbox), QR, Ask AI, Discord), result cards in VR, calibration, desktop test button.
- [ ] Hand frame on a headset: check the projection convention (OpenVR raw top/bottom), trigger thresholds, outline position/size, and calibrate VRChat's mirror crop; consider defaulting calibration per headset.
- [ ] Hand frame: optional SteamVR action bindings instead of legacy GetControllerState (phase 5), and a "frame colour" setting.
- [~] VR overlay phase 4: laser pointer done (vrPointer.js, tested in SteamVR null driver with simulated controllers). Still to do: grab-to-move with the controller, saved layouts UI.
- [x] Simulated controllers window (vrSimulator) for testing VR overlay, pointer and hand frame without a headset (SteamVR null driver, VRChat in desktop mode).
- [x] SetOverlayRaw stops working after ~200 calls per process (RequestFailed) — frames now use D3D11 shared textures + SetOverlayTexture (d3dTextures.js).
- [ ] Hand frame: one test run captured the screen (KitsuNexus window) instead of the VRChat window, so the window capture silently fell back; could not reproduce. Log when the fallback is used and why.
- [ ] Hand frame OCR picks up a few stray characters at the frame edge ("Pp", "pr"); consider trimming a small border before OCR.
- [ ] VR overlay phase 5: SteamVR action manifest + bindings, haptics on click.
- [ ] Headset checks: wrist offset/angle, alert distance/size, text readability, panel sizes.
- [x] VR lag pass (no headset available): SteamVR HUD overlay only re-sent on repaint; desktop HUD foreground check cached; effects pause while another app is focused.
- [ ] Verify on a real headset: SteamVR frame timing (Advanced Frame Timing) with the HUD overlay on, before/after; and that the overlay still updates when the HUD changes.
- [ ] Longer-term VR: replace SetOverlayFromFile (PNG encode → disk → SteamVR decode) with SetOverlayRaw from the off-screen `paint` bitmap, or a shared texture. Needs a headset to test.
- [ ] Desktop HUD is a transparent always-on-top window over VRChat; on some GPUs that can stop the game using independent flip and add latency. Measure in desktop mode with PresentMon.
- [ ] Main-process memory (~196 MB private) and GPU process (~182 MB): profile with the app closed to see what can be lazy-loaded (target ~400 MB total).
- [ ] Jarvis SOS clip upload: a 5-minute clip (~25–60 MB) is larger than a Discord webhook accepts without boosts (10 MB). Check what happens and consider trimming or compressing before upload.
- [x] OCR translate reads only inside the VRChat window (crop to the game area; nothing read while VRChat isn't visible).
- [ ] Live-test OCR "Only read inside the VRChat window" with VRChat on a second monitor and at non-100% Windows scaling.
- [x] Favourite groups in the friends bar list only online friends; offline favourites go to Offline.
- [ ] Home → Quick Access "Friends" button shows an empty box on Windows 10: its 🫂 emoji (Emoji 13) isn't in Windows 10's emoji font. Use an older emoji or the assets/icons image.
- [ ] Follow through on `docs/VRCHAT_FEATURE_ROADMAP.md` for advanced features, grouped moderation and account tools.

- [x] Add independent desktop HUD Electron window and controls.
- [x] Capture a separate VR HUD surface instead of the full main app.
- [ ] Validate the VR HUD against a physical headset and SteamVR installation.
- [ ] Add more local VRChat session and currently playing music data to HUD tiles.
- [ ] Add persistent widget configuration and hotkeys.

---

# KitsuNexus — TODO / Roadmap

- [x] Replace recoverable-error OK popups with non-blocking notices, correct failed microphone startup state, and capture unexpected desktop/renderer failures in a rotating diagnostic log.
- [ ] Reproduce the originally reported intermittent popup on an installed build and inspect `runtime-errors.log` to identify its exact cause if it recurs.

- [~] Link Twitch OAuth2 to the KitsuNexus website and sync the account to paired desktop installations for followers and Twitch Interactive. Server/client code, immediate pairing/unpairing UI updates, active-connection shutdown, in-flight request invalidation, first-poll token replacement, and automated auth/rotation/unlink/race regression tests are implemented; a real Twitch login and multi-device deployment test remain.
- [ ] Verify the Twitch OAuth2 flow end-to-end on a configured HTTPS KitsuNexus server: login, pairing, authorization, follower polling, Interactive IRC/EventSub, refresh, cross-device unlink and unpaired fallback.

- [x] Fetch desktop update metadata and the default Discord Rich Presence Application ID from kitsunexus-server, with safe offline fallbacks.

## UI layout
- [x] Give KitsuNexus an October 1–31 Halloween horror theme with haunted artwork, spooky details and automatic seasonal switching.
- [x] Expand the October horror decorations with a masked stalker, zombies, drifting ghosts, toxic green goo, bloody drips and hands rising from the grave, with responsive text shading.
- [x] Give the masked Halloween visitor a five-second rotating speech bubble that fades between horror phrases, pauses outside October, and respects reduced motion.
- [x] Haunt self and friend profile dialogs in October while preserving real pictures and using haunted art for missing banners.
- [x] Repair friend profile pictures and banners by retaining public-profile image URLs, falling back to alternate images on load errors, and isolating concurrent profile loads.
- [x] Prevent Heart Rate panels, OSC outputs, and Community Booster option cards from overflowing the center pane at reduced widths.
- [x] Review Avatar Locker's fixed minimum grid widths for the same narrow-center-pane issue.

## Now Playing
- [x] Keep Spotify's progress clock continuous when its accessibility slider freezes, poll controls for current pause/seek/track state, and reject older snapshots.
- [x] Read Spotify elapsed time, track duration and playback state from its player accessibility controls when Windows media sessions are missing.
- [x] Repair the artwork lookup test VM's mocked `require` after the separate artwork User-Agent change; the full test suite currently fails its oversized-response case. (Already passing on 2026-12-01; ticked during the TODO sweep.)
- [x] Detect Spotify songs from its desktop window title when Windows media sessions disappear, while retaining native session priority and reporting fallback limitations.
- [x] Keep manually selected media sources authoritative and ignore results from older polls after source switching.
- [x] Avoid claiming Spotify is actively playing when window-title fallback cannot verify playback.
- [x] Limit remote artwork response and cache memory usage; reject unrelated search results and unsafe artwork URLs.

## Security
- [x] glob GHSA-c6wh-w8c3-cv3g (1.0.86): build-only glob 7.2.3 removed by overriding glob to ≥ 14.0.6 under `@electron/asar` and electron-winstaller (app + updater). Don't override `@electron/asar` to 4.x: it corrupts app.asar with electron-builder 26.18.1. Drop these overrides once electron-builder ships a newer asar itself.
- [ ] Packaging: `build.files` pattern `node_modules/**/*` also matches `updater/node_modules/**` (the updater's own build tooling), so it ends up inside app.asar. Exclude it (`!updater/node_modules/**`) and check the installer size and that the updater still launches.
- [x] KitsuNexus safety alerts (1.0.86): IP-grabber detection in video players and world string/image downloads (local check, built-in + server domain list), child-safety and crasher list alerts for players, avatars and groups, centre-screen popup + VR HUD feed. Lists and Just B Club tags only from kitsunexus.nekosunevr.co.uk.
- [x] Photo auto-upload to Discord (1.0.86): port of VRCHAT_AUTO_UPLOAD_DISCORD (Nekumi community / own server / webhook / custom destinations, rules acceptance, VRCX rename handling, retries, persistent history, encrypted keys, gallery upload button). Replaces Photo Relay.
- [ ] Photo auto-upload: use Nekumi's `/integration/vrchat/v1/check` to mark gallery photos already posted, and allow multi-select uploads from the gallery.
- [ ] Photo auto-upload: import destinations from the standalone uploader's settings.json (names/URLs only — its keys are DPAPI-encrypted for that app and must be re-entered).
- [x] OCR: Tesseract's harmless warnings ("failed to load ./ita.special-words", "Image too small to scale!!") silenced via debug_file=/dev/null (1.0.86).
- [x] CPU temperature: LibreHardwareMonitor download (SHA-256 verified) / start (UAC) / start-up task (no prompt), read via its local web server — LHM 0.9.x dropped WMI (1.0.86).
- [x] Translation: 429 cooldown per provider with fallback; no stack-trace spam (1.0.86).
- [x] More STT (Mistral Voxtral, Deepgram, ElevenLabs Scribe, Together, DeepInfra, self-hosted OpenAI-compatible, Whisper ASR Webservice), translators (Apertium, Yandex Cloud) and TTS (VoiceRSS) (1.0.86).
- [ ] Researched but not added yet (1.0.86), and why:
  - AssemblyAI / Rev.ai / Speechmatics STT: upload-then-poll APIs, slower for live captions — add with a polling client.
  - Azure Speech / Google Cloud STT: need WAV/OGG or service-account auth; the live clip is WebM/Opus — add with a WAV path (the local engine already decodes to PCM).
  - whisper.cpp server STT: wants WAV (or --convert with ffmpeg) — same WAV path.
  - Amazon Translate: SigV4 signing → @aws-sdk/client-translate (new dependency).
  - Papago, Baidu, Tencent translation: request signing / regional sign-up.
  - ModernMT: being replaced by Lara Translate — add Lara instead.
  - DeepLX, free Bing/Edge translator and Edge TTS endpoints: unofficial access to services that block third-party use — not built in (Edge voices are supported through a self-hosted openai-edge-tts).
  - Fish Speech / F5-TTS / StyleTTS2 / Chatterbox / Kokoro / Orpheus / AllTalk TTS servers: most already work through the "OpenAI-compatible TTS" engine; give the popular ones presets.
  - Paid TTS still missing: Rime, Inworld, MiniMax, Sarvam (Indian languages), PlayHT (check it still exists).
- [x] Optional avatar ID uploader (1.0.86): VRC-LOG's providers (NSVR, avtrDB, VRCDB, VRCWB, PAW, avtr.zip, KitsuneDB, CuteDB), credit to the anonymous KitsuNexus bot ID / Discord RPC account / manual ID. Off by default.
- [ ] Avatar uploader: confirm avtr.zip accepts HTTPS (the uploader tries https first, then VRC-LOG's http URL) — could not be checked while Windows was out of sockets.
- [x] Just B Club rank tag ("JBC VIP", "JBC Group Supporter", …) on user profiles (1.0.86).
- [ ] Safety alerts: the GUI (popup colours, Overlay settings card, profile chips) still needs a manual check in a running app — it could not be launched while the installed KitsuNexus held the single-instance lock.
- [~] Safety lists: avatar ids other players wear. VRChat's log does not include them; amplitude.cache (VRChat's analytics queue) now supplies avatarId + targetUserId for the events that carry them (e.g. Moderation_ShowUserAvatar / ResetShowUserAvatarToDefault). Confirm against a real populated cache which other event types include avatar ids — the cache is emptied on each upload, so it was empty when this was written.
- [ ] Replace the legacy Node-enabled Electron renderer with an isolated preload API and finish auditing untrusted HTML/attribute interpolation. This needs a coordinated migration because the renderer currently imports many Node modules directly.

## Security hardening
- [x] Restrict automatic updater assets and redirects to approved GitHub Release hosts; validate installer filenames, sizes and available SHA-256 digests.
- [x] Require a release-check match before launching the updater, and escape remote profile, avatar, notification and release-note HTML/URLs.
- [x] Protect Twitch OAuth callbacks using per-login state and bind desktop OAuth callback servers to IPv4 loopback.
- [x] Validate external browser URLs with a strict URL parser, encode VRChat card links and prevent Windows installer command expansion.
- [ ] Migrate the Node-enabled Electron renderer to context isolation with a narrowly scoped preload API (also tracked under Community Booster).
- [ ] Audit OSC listeners on all interfaces (0.0.0.0) and offer explicit LAN opt-in without breaking networked tracking devices.
- [ ] Add a backend-coordinated state binding for the Discord desktop identity callback to prevent cross-login session injection.

## CI/CD
- [x] Fix Linux ARM64 packaging rebuilding x64 native modules by letting each matrix job select one architecture.
- [x] Automatically create missing release tags when a manual build specifies a version, and build installers with that version.
- [x] Correct release notes and Discord download labels to show the generated Linux `.tar.gz` archives rather than `.deb` packages.
- [x] Publish missing v1.0.78 tag to GitHub so manual release checkout succeeds.
- [x] Fix per-platform Actions artifact naming for manual multi-platform builds and releases.
- [x] Switch desktop and Docker workflows to manual dispatch with a GitHub-hosted / self-hosted runner choice and optional publishing.
- [x] Support targeted desktop builds to avoid waiting for an unregistered self-hosted Windows runner.
- [x] Keep build-only runs free of GitHub Actions artifact uploads / GHCR pushes by default.
- [~] One-click local build scripts: `build-portable.bat`, `build-windows.bat` (installer + portable + zip) and `build.sh` (Linux AppImage/tar.gz, or Windows via Git Bash). Windows builds tested locally; the Linux path still needs a run on a real Linux machine.

## Updater
- [x] Store the standalone Windows updater under `%LOCALAPPDATA%\KitsuNexus-updater\Update.exe`, refresh by MD5 and recover from locked helper executables.
- [x] Pass a shared ready/ack directory to the updater to avoid first-run timeouts caused by different TEMP locations.

## Community Booster integration
- [x] Add optional local-only Spark / Glow / Nova / Constellation visuals and saved cosmetic choices, without gating standard features.
- [x] Use the paired KitsuNexus server's authenticated reward API instead of the former LinkUp device grant flow.
- [x] Verify active Discord boosts and optional higher-tier roles on kitsunexus-server; supply the cosmetic catalogue and defaults to the desktop.
- [x] Add Community Booster status and tiers to the server dashboard; cache verified desktop rewards for five minutes.
- [ ] Deploy the server and verify a live Discord link, active boost, role changes and unboost events end-to-end.
- [ ] Migrate the legacy Node-enabled Electron renderer to context isolation and narrowed IPC while preserving OSC/audio/BLE.

Feature-parity checklist toward **VRCX** + **VRCNext**, our own version. Sources:
[VRCX](https://github.com/vrcx-team/VRCX), [VRCNext](https://github.com/shinyflvre/VRCNext).

Legend: `[x]` done · `[~]` partial · `[ ]` todo · ⚠️ technical blocker.

VRCNext-specific gaps confirmed from the [VRCNext](https://github.com/shinyflvre/VRCNext) repo
are tracked in the category sections below, not listed separately.

## 🚨 ALWAYS: Optimise the app (it's laggy)
- [~] **Performance pass — top priority.** App feels laggy. Investigate:
  - [x] Virtualise long lists — rail sections now capped at 150 rows (+N more note); paged tabs
  - [x] Throttle/debounce re-renders; avoid full innerHTML rebuilds on every update
  - [x] Audit all `setInterval` pollers — staggered on launch (friendDiff 8s/notif 14s/groups 22s) + 429 backoff guard on every poller
  - [~] Lazy-load tab content only when visible; pause canvas (spectrum/OSC graph) off-tab — canvas has `offsetParent` guards; full tab lazy-load still todo
  - [x] Reuse the API cache everywhere; add request backoff on 429 (interceptor + isRateLimited + stale-cache fallback)
  - [~] Profile with DevTools; check GPU/CPU (hardware accel already off) — main-process startup
    profiled (1.0.86): optional-feature libraries made lazy (~5–6 s → ~1.5 s of module loading)
    and settings moved to an in-memory store (was a 4 ms disk read per get). Still to do: axios
    (~0.3–0.5 s, used widely at startup), and a DevTools profile of the renderer's first paint.
  - [ ] electron-store is no longer used (settings.js replaced it); remove it from package.json
    once the lockfile can be refreshed (its `conf` engine is only used by test/settingsStore.test.js
    to prove file compatibility, which skips when absent).
- [~] **Full friends scan** — paginated online+active+offline; verify none missing
- [x] **Name-change tracking** — logged in History (friend-diff)
- [x] **VRCX import** — best-effort import button (verify vs real VRCX.sqlite3)
- [~] **Perf** — friends panel/radar no longer rebuild every 3s; idle stopwatch fixed;
  tiered friend cache (offline 5min/online 90s), self cache, world poll 5s, SQLite write
  debounced 8s + events capped 8000, rightbar 120s; **paged lists** (Friend Den, My Groups,
  Mutuals, Blocked, Favs). (rail offline virtualisation still todo)
  - [x] Added shared `debounce()` utility; applied to audio sliders (300ms), rightbar search
    (150ms), ToN search (150ms), avatar scaling smoothing (300ms), bg opacity/blur (300ms)
  - [x] World name resolution parallelised with `Promise.allSettled` instead of sequential IPC
  - [x] Translator settings cached 5s to avoid per-keystroke IPC; Live Typing debounced 800ms
  - [x] Hold-status timer visibility-guarded; VR overlay capture async + minimised-window skip
  - [x] Photo Relay pre-scans existing files on startup to prevent re-upload of old images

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

### Worlds / Avatars / Groups
- [x] World + Group **detail modals**; clickable cards everywhere

### Discord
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
- [~] Body tracking: avatar animator for the `BT/…` desktop parameters — `unity/KitsuNexusTracking/` Editor tool + Live Preview. Passes the Unity end-to-end test (`unity/tests/KNTest.cs`, 101/101 on a procedural humanoid). Still needs an in-VRChat check on a real avatar, mainly: that VRChat applies the Action first-layer mask so fingers/head show through, and how lean/crouch look while walking.
- [x] Unity tool: fallback option for VRChat not honouring the Action first-layer mask — "Also put hand tracking in the Action layer" (hand layers + gates mirrored into Action). Which one is needed still has to be seen in VRChat.
- [~] Unity tool: VCC / VPM listing — `scripts/build-vpm.py` + release step attach the package zip and `vpm.json` to each release (listing URL `…/releases/latest/download/vpm.json`). Live only after the next release; check VCC adds the repository and installs it.
- [ ] Body tracking: VRChat may add desktop OSC full-body later (feedback.vrchat.com "Fullbody tracking in desktop mode with osc") — if it does, the trackers already work there.
- [x] Face, Hands & Body: camera resolution / FPS detected from the camera (4K/1080p/720p…, up to 120 fps) with Auto + manual choice (`cameraModes.js`).
- [ ] Face & Hands: tongue tracking (FoxyFace has an extra ONNX tongue model), per-shape calibration UI, and ~~an avatar setup guide / example animator for the `HT/` hand parameters~~ (done in `unity/KitsuNexusTracking/`, needs an in-game test).
- [x] **VRChat API bursts / "slow down" warnings** — global pacer (2 in flight, 350 ms apart), 429 pause + fail-fast, missing-friend and failed-lookup caching, friend poll every 10 min while the pipeline is connected, API traffic readout on the VRChat tab (`vrchatClient.js`, `test/vrchatPacing.test.js`). Check with VRCX running that the warning is gone.
- [ ] OBS overlay window fails to load `https://kitsunexus.nekosunevr.co.uk/overlay/<id>` with `ERR_BLOCKED_BY_RESPONSE` (seen in the app log on startup) — probably the server's X-Frame-Options / CORP headers on that page; check kitsunexus-server.
- [x] Face tracking vs Echo FT (EchoTheNeko, OSCmooth binary: local `EchoFT/v2/<X>` floats + synced `OSCm/Binary/EchoFT/v2/<X>1/2/4/8/Negative`): KitsuNexus already matches every Lite FT param (128/128) and all Max FT params except `v2/PupilDilation` (webcam can't measure pupils). But Echo uses `EyeTrackingActive` / `LipTrackingActive` as **menu toggles**, and KitsuNexus sends them as VRCFT status flags on every avatar load, so a toggle the user switched off gets switched back on. Add an option to leave the avatar's *TrackingActive toggles alone.
- [~] Kinect v1 body source (`kinect.js` + `kinect/KinectBridge.cs`, compiled locally with csc.exe) — bridge verified on a real Xbox 360 Kinect (skeleton frames ~22 fps); still to check with a person in view in VRChat (desktop BT params + VR FBT trackers + seated mode). Kinect v2 (Xbox One) would need the v2 SDK and a second bridge.
- [ ] Face & Hands: MediaPipe 1.x sends usage metrics to Google — stay on 0.10.x (pinned 0.10.35) or keep the tracker session's network block if upgrading.
- [x] `modules/integrations/discord/discordRpc.js` looks like an unused older Rich Presence module (nothing requires it; `discord.js` is the live one) — confirm and remove.

### Media
- [x] Photo Relay (screenshots→Discord), Soundpad

### System & settings
- [x] VRChat auto-status (login + 2FA), Radar, Weather, VRChat Tools (yt-dlp/cache)
- [x] Heart rate (Pulsoid + HypeRate) + session analytics
- [x] Param Lab (OSC), SpotiOSC
- [x] Auto-launch / start-minimized / per-feature auto-start
- [x] Jarvis/IntelliChat: 27 AI providers grouped by cost (12 free / free-key), Load models (free ★ + filter), Test, Jarvis own provider + backup fallback; TTS: Google Translate voice (free) + OpenAI-compatible TTS (Groq, Kokoro, LocalAI…)
- [x] More AI + TTS: 55 AI providers (free no-key Pollinations/OVH verified live, 21 free-key, 15 self-hosted, 7 gateways incl. OmniRoute + LiteLLM, 9 paid); 28 TTS engines (Gemini TTS, Unreal Speech, Cartesia, Fish Audio, LMNT, Speechify, Hume, Murf, Coqui, Piper, MaryTTS, OpenAI-compatible presets for Kokoro/Orpheus/Chatterbox/AllTalk/Speaches/openedai-speech/LocalAI)
- [ ] New cloud TTS engines (Gemini TTS, Unreal Speech, Cartesia, Fish Audio, LMNT, Speechify, Hume, Murf) follow each vendor's documented REST API and are unit-tested for clear no-key errors, but none was exercised with a real key — confirm each with a key before relying on it. Same for the self-hosted TTS presets' default ports/voices (Orpheus 5005, Chatterbox 4123, AllTalk 7851).
- [ ] Not added (checked live): Pollinations TTS (402, now paid), LLM7 keyless (now needs a free key — added as free-key instead).
- [x] TikTok TTS fixed (all 3 proxies were dead; weilbyte moved to ottsy.weilbyte.dev) + 73 verified voices; StreamElements TTS added with all 206 voices listed live.
- [ ] StreamElements TTS: speech now needs the account JWT (sent as `Authorization: Bearer`). Confirm with a real token that Bearer is the accepted form; if StreamElements rejects it, check their current API docs for the key format.
- [x] OCR fixed (ran in renderer → tesseract.js browser/node mismatch; now main process) + auto-translate OCR & Desktop STT to the desktop/VR HUD; translator providers grouped (free / free tier / paid / self-hosted) with Google free, Microsoft, AI translation, Lingva; offline language detection
- [x] NekoSuneVR LibreTranslate removed (server taken down): settings migrate to Google free; HUD Quick Chat translate now uses the Translator settings.
- [x] Live on-screen translation over VRChat chatboxes (lens overlay) + VRChat-chatbox OCR mode + VRC+ gift detection (screen banner + Hype Train log notifications)
- [ ] Lens overlay: verify live with VRChat running (window capture → GetWindowRect mapping, multi-monitor, DPI scaling other than 100%). Checked so far with real screenshots fed through the pipeline + the overlay window on the primary display.
- [ ] Lens overlay labels are excluded from screen capture (setContentProtection), so they don't appear on stream/OBS either — consider an option to show them to OBS (would then need masking instead, like the HUD).
- [ ] Gift banner OCR was built from the banner wording in a screenshot ("Sent From Space gifted VRC+ 1"); confirm with a live gift drop, and if VRChat shows a different wording for direct gifts to one person, add it to `parseGiftText`.
- [ ] Translator providers not exercised with real keys: Microsoft Translator, DeepL (auto host detection), Google Cloud, LibreTranslate.com; Lingva only via the code path (public instances were all down).
- [ ] Speech-to-Text auto-translate was checked through the translate → HUD path with text; a full live run with real desktop audio (Whisper) is still worth doing.
- [x] TTS engine list grouped by cost (free / free tier / free trial / paid / self-hosted)
- [ ] Re-check the TTS free-tier / trial / paid grouping (`TTS_TIERS` in renderer.js) now and then — vendors change their plans (e.g. which have a permanent free tier vs one-off trial credit).
- [x] TikTok TTS depends on one community proxy (ottsy.weilbyte.dev) again; if it dies, look for a replacement or let users add their own proxy URL.
- [x] NekoSuneVR Ollama removed (server taken down): settings migrate to Pollinations; Jarvis no-config fallback is Pollinations → OVH.
- [ ] Default model ids for the free-key providers (Gemini, Groq, Cerebras, Mistral, GitHub, HF, NVIDIA, SambaNova, Cohere) couldn't be checked without keys; OpenRouter's was outdated and is now `openrouter/free`. Users can always pick via "Load models", but confirm the defaults with real keys.
- [ ] Microsoft Edge neural TTS (free, high quality) not added: its endpoint only accepts clients that identify as the Edge browser. Revisit only if Microsoft offers a sanctioned free endpoint.
- [x] Hardware info: live NVIDIA stats via nvidia-smi, Windows GPU counters for AMD/Intel, CPU temp via LibreHardwareMonitor/OpenHardwareMonitor (no fake 0°C), network stats skip VPN/virtual adapters, CPU/GPU name + VRAM tokens
- [ ] CPU temperature via LibreHardwareMonitor/OpenHardwareMonitor WMI is implemented + unit-tested but not yet checked on a PC actually running LHM (none installed on the dev PC) — confirm sensor names/values on one.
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

The voice assistant and its LLM command interpreter. STT/TTS engines it calls live in
the Speech section below; this section is the AI brain + assistant behaviour.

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
- [ ] **Not verified end-to-end** — same caveat as the Desktop STT feature above: the full
  continuous-listening loop, the friend-status/status-query/status-set VRChat API calls, and the
  instant-replay buffer's long-running recording behavior all need a real account + a live
  desktop session to smoke-test; only the pure dispatch/command logic was unit-tested here
  (mocked callbacks, no live VRChat/audio).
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

Desktop-audio STT, screen OCR, the unified TTS card, and the Translator/Live Typing path they
all feed into.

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
- [~] **Routing TTS into VRChat's mic input** — installing the driver can't be done by the app (by design), but the rest is: TTS card → "🎙️ Route to VRChat mic" finds an installed virtual cable (VB-CABLE, VoiceMeeter, Hi-Fi Cable, Virtual Audio Cable), selects it, says which mic to pick in VRChat, and "Also play on my speakers" lets you hear it. Originally: not solvable in pure software. Windows has no
  way to expose one app's audio *output* as another app's *microphone input* without some kind
  of virtual audio device (VB-Cable, Voicemeeter, etc.), which requires installing a driver —
  there's no way around that one step. If the user installs one themselves, the output-device
  picker above will route TTS into it, which VRChat can then pick up as a mic.
- [x] **Fixed packaged-app crash**: "Could not start screen capture — worker script... must be
  an absolute path" (OCR) and the same class of failure would've hit local Whisper too.
  `tesseract.js`/`tesseract.js-core` load a `worker_threads` script, and
  `@huggingface/transformers`'s dependencies (`onnxruntime-node`, `sharp`) load native `.node`
  binaries — neither can be loaded from inside an asar archive (Node needs a real file on disk
  for both). Added `build.asarUnpack` in `package.json` for all of these so electron-builder
  extracts them to `app.asar.unpacked/` instead; Electron then transparently resolves paths into
  the unpacked location. This only manifests in a **packaged** build, not `npm start` — couldn't
  be caught by this session's dev-mode smoke tests, only surfaced once actually installed.

---

## 💬 Chatbox & status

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

- [~] **Discord Activity (VRChat status panel) + official shared Discord bot.** New standalone
  backend, own package.json/Docker, deployed separately — never bundled into the app — lives on
  its own branch in this same GitHub repo
  ([`feature/discord-backend-server`](https://github.com/NekoSuneProjects/KitsuNexus/tree/feature/discord-backend-server)),
  not as a subfolder here. It holds the shared bot token and OAuth client secret, which can
  never live in a distributed Electron app. Backend + Electron-side code (identity login,
  official-bot mode, status push) are implemented and locally verified (curl against the
  running backend, `node --check`/require-resolution on every changed file). Defaults to the
  official `https://kitsunexus.nekosunevr.co.uk` deployment (`DEFAULT_NEKOSUNE_BACKEND_URL`
  in `main.js`), but self-hosters can override it via the Backend URL field on the Voice Bot
  card (`nekosuneBackendUrl` setting) to point at their own instance instead. **Not deployed by
  this session** — still needed before this works end to end: actually deploy that official
  host, fill in that branch's `.env` (bot token, OAuth client secret, JWT secret), register the
  OAuth redirect + Activities URL Mapping in the Developer Portal for app
  `1536095795667795998`, and get
  Activities enabled for that app. See that branch's `README.md` for the full one-time setup
  checklist.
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
- [ ] Verify profile picture/banner and avatar/world image uploads against a live VRChat account, including VRC+ banner permissions and the current content-thumbnail upload purpose. Automated transport, ownership, retry and account-change checks cover the implementation; live server acceptance still needs checking.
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

New sibling project at `NekoSuneAPPS/kitsunexus-server/` (own repo, not part of this one) — a
website + backend for accounts, device pairing, cloud-synced Favorites, and (eventually) the
NekoSuneAPPS Discord bot merged in. Electron app stays fully functional offline; all of this is
opt-in cloud sync on top, not a replacement for local-first Favorites.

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
- [ ] Deploy the paired server/desktop relay changes and verify a real VRChat avatar switch over production HTTPS/WebSocket proxying. Local WebSocket round trips use a simulated VRChat selection; server authorization/CSRF and desktop lifecycle checks are automated.
- [ ] Repair the existing kitsunexus-server Community Booster test fixtures: role-tier tests configure `fixture-role-5` / `fixture-role-3` but add numeric role IDs to mocked members, so the expected Constellation/Nova upgrades fail. The full server run passes 17/19 tests, including all six relay/CSRF tests; this fixture mismatch is outside the avatar-relay changes.
- [ ] Android/iOS apps — not started; this backend is the API surface they'll eventually use.
- [ ] Once `kitsunexus-server` has its own GitHub repo, retire the old
  `NekoSuneAPPS/server` project (its Discord bot is fully absorbed) and remove its
  `feature/discord-backend-server` CI — don't delete `server/` until the merged version has run
  for real with a live Discord app configured.
- [ ] `sequelize.sync({ alter: true })` is used instead of real migrations while the schema is
  still moving fast — fine for a single self-hosted instance now, but switch to migrations
  before this ever holds other people's data (register system).

---

## 🌍 Worlds · Avatars · Groups

### Avatars (own + others)
- [x] **Avatar detail** — modal with image, author, platforms, performance, wear/favourite
- [x] **Switch avatar** — Wear button (`PUT /avatars/{id}/select`)
- [x] **Delete personal avatar** — Delete with Yes/No confirm
- [x] **Avatar browse** — configurable providers (avtrdb + **custom VRCX-style endpoints**) → wear/favourite
- [x] **Inventory** — icons / emoji / stickers / prints (with image proxy for auth-gated images)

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
- [ ] Verify all VRChat write-actions live (favorite tags, requestInvite slots, invite instanceId format).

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
- [ ] **UPDATE: confirmed broken on real hardware, and the straightforward fix crashes.** A real
  headset test (via a partner) hit `"table.CreateOverlay is not a function"` — the
  `koffi.decode(ptr, PtrType, '*')` call wasn't actually dereferencing the raw OpenVR interface
  pointer into a usable struct. Reproduced this safely using `IVRSystem` (works without a headset)
  as a stand-in, and found the correct-looking fix (`koffi.decode(ptr, StructType)` to read the
  struct, then `koffi.decode(rawFnPtrField, protoType)` to get a callable function from each
  field) - but **actually calling the resulting function segfaults the whole process**, reproduced
  three times through slightly different argument-marshaling approaches. This is a real,
  unresolved problem with calling through a struct-of-raw-function-pointers ("vtable") via koffi,
  not yet a proven-safe pattern. Left the current safe-but-non-functional error in place rather
  than ship something that crashes. Needs real investigation (koffi's own examples/issue tracker,
  or reconsidering the FFI approach) before this feature can actually work.
- [ ] **Follow-ups, not done this pass**: click-through interactivity (translating controller
  laser-pointer intersection into real mouse events on the mirrored UI); the long-standing "VR
  gear battery" placeholder (`modules/vrchat/vr/vrBattery.js`, previously blocked on "no
  well-maintained pure-Node OpenVR binding") can now likely be wired for real using the same
  koffi/openvr_capi.h approach and an `IVRSystem` struct, since that blocker no longer applies —
  once the vtable-calling crash above is actually resolved.

### VR / heavy ⚠️ (need native or large deps — can't test in sandbox)
- [ ] **Neko HUD** (VR overlay) — ⚠️ needs native OpenVR overlay binding (same blocker as VR battery). Ship a small C#/C++ OpenVR helper exe and spawn it.
- [ ] **Playspace Shift** — ⚠️ needs native VR input (grip/stick) — same OpenVR helper.
- [x] **VoxBoard** (voice-triggered soundboard) — needs offline speech model (VOSK ~50 MB); add as optional download. — Tools → VoxBoard. Uses the app's existing offline Whisper model (downloaded on first use) instead of adding VOSK; silent clips are skipped. Needs a live mic test.
- [x] **Avatar Sizer** — done via VRChat's *native* OSC height-scaling API (`/avatar/eyeheight` + `/avatar/eyeheightmin`/`max` + `/avatar/eyeheightscalingallowed`), which works on **any** avatar with no avatar-specific exposed parameters needed. `modules/vrchat/osc/avatarScaling.js` + global hotkeys (Settings → Tools → Avatar Scaling) via a PowerShell `WH_KEYBOARD_LL` hook (`modules/vrchat/osc/keyHookPs.js`), only running while the feature is connected or recording a key.
- [ ] **VR gear battery** — real OpenVR helper to replace the current stub (`modules/vrchat/vr/vrBattery.js`).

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
- [~] **Catch up historical rounds/saves** from the log on first read (currently the
  initial full-log pass is suppressed to avoid flooding history; consider importing the
  session's past save codes as backups on startup). — Save codes already in the log are now backed up on first read (with their log time) and the newest is decoded. Past rounds are still not imported, on purpose: re-reading the same log after an app restart would duplicate them.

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
  - [~] **Follow-up: "Auto-layout"** — automatically tile the launched VRChat windows on screen.
    Would need raw Win32 window enumeration/positioning (via `koffi`, already a dependency).
    Deferred, not started. — Quick Launch → Window layout: tile now / automatically after launch, choice of screen (koffi FindWindowExW + SetWindowPos). Needs a live test with 2+ VRChat windows.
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
- [~] **Coverage is partial by design** — this pass only tags the sidebar nav, common
  buttons, and the newly-added Avatar Scaling / Translator / Live Typing / language-picker UI.
  The rest of the app (300–500+ static strings in `index.html`, 400+ dynamic
  `setText`/template-literal call sites in `renderer.js`) is still hardcoded English. Sweeping
  it incrementally (tag more `data-i18n`, wrap more dynamic strings in `t()`) is ongoing work —
  add more locales here too as requested (a handful more beyond the initial 7 were flagged as
  wanted).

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

## ⚙️ Setup reminders

- Run **`npm install`** (adds `discord.js`, `sql.js`).
- VRChat-API features need login on the **VRChat** tab (cookies stored locally; password never stored).
- History DB: `KitsuNexus-history.sqlite` in the app's user-data folder.
- New this session: **Avatar Scaling**, **Translator**, **Live Typing** chatbox, and the
  **i18n foundation** (see sections above). No new npm dependencies were added — the
  global-hotkey approach was switched from a third-party key-listener package (flagged by
  antivirus) to a PowerShell-based `WH_KEYBOARD_LL` hook (`modules/vrchat/osc/keyHook.ps1` +
  `keyHookPs.js`), matching the existing shell-out pattern already used by `mediaKeys.js`.

- [x] Enforce local-history expiry on reads and CSV exports; add validated retention configuration method.
- [x] Wire retention configuration into HUD and complete remaining VRChat roadmap. — Retention was already wired (HUD history retention picker + `retention` op); the rest is the roadmap item at the top of this file.

- [x] Wire HUD history retention, local search, CSV/JSON export, and trusted-window access checks.

- [ ] Investigate HUD that loads its accessibility tree but is absent from fallback desktop capture during local runtime validation. Lead (2026-12-01): the HUD is not capture-protected, but this PC's logs show DXGI desktop duplication failing on adapter 1, so capture falls back to a slower path that may miss topmost layered windows.

- [x] Use solid desktop/pop-out HUD surfaces with software compositing and allow panel scrolling.

- [x] Add --desktop-hud launch option for direct desktop testing.

- [x] Visually confirm solid desktop HUD over live VRChat, current world/player feed, keyboard panel scrolling and CSV save dialog.

- [x] Redesign desktop HUD with compact game controls and expandable settings; attach visibility and bounds to focused VRChat.

- [ ] Validate attached HUD on mixed-DPI monitors, game resizing/minimization and restored relative positions; test independent pop-out placement.

- [x] Add desktop activity cards for log-based joins, leaves, portals, avatar loads/changes and world transitions, with filters and startup replay suppression.

- [x] Add Ctrl+Shift+F9 HUD interaction mode, Escape/back-to-game, click-through play mode, corner docking and persistent independent panel positions.
- [x] Add alerts-only mode with ten-second independently expiring cards, downward stacking and automatic idle hiding.

- [x] Recognize current PortalManager request-fulfilled log format in HUD activity and local portal history; avoid attributing a creator or claiming confirmed placement.

- [ ] Other-player portal placement alerts: live partner test logs inventory lookups and portal-destroy events only, with no explicit placement message. Do not infer creation from generic inventory requests or claim reliable detection. Blocked: VRChat writes no placement line to the log.

- [x] Harden HUD focus transitions, restore full editor size, report shortcut-registration failures, add Ctrl+Alt+F9 fallback and main-window Open HUD controls button.
- [x] Keep activity notifications independent of HUD live/player snapshot toggles; support observed portal removal/expiry log events without claiming placement.

- [x] Add independent music and heart overlays with draggable headers, resizing, restored game-relative geometry, media controls, and close buttons.
- [x] Add independently idle-hiding native notices window, synchronize HUD preferences/pins/notice pause, and stop HUD-specific music queries when disabled.
- [~] Finish shared collector ownership before stopping world/player or heart providers from HUD toggles; add verified FPS/lyrics providers, explicit monitor choice and packaged tests. — Done: synced lyrics provider (LRCLIB, only while the lyrics widget is on) and "Move HUD to this screen". Still open: shared collector ownership, a verified FPS source (not in VRChat's log), packaged tests.

- [x] Stop local test app/child processes on user report; prevent duplicate launches from continuing initialization and explicitly close HUD/VR surfaces on quit.
- [~] Verify duplicate launch/quit cleanup and final independent overlays in a single live instance when user resumes testing; leave app stopped after cleanup. — Verified 2026-12-01: a second launch exits immediately and closing the app leaves no KitsuNexus processes. Popped-out overlays weren't exercised.

- [x] Add actual Electron renderer smoke coverage for visible music/heart text and join/leave/avatar card rendering, expiration and reappearance.
- [x] Prevent blank duplicate alerts-only main HUD when notices are detached; keep pop-outs unthrottled and scope widget selectors to actual panels.
- [x] Add log-tail integration coverage and opt-in HUD diagnostics to distinguish collector delivery from rendering.
