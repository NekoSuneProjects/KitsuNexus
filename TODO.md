# KitsuNexus — TODO / Roadmap

Finished items (`[x]`) are in [DONE.md](DONE.md), under the same headings.

Feature-parity checklist toward **VRCX** + **VRCNext**, our own version. Sources:
[VRCX](https://github.com/vrcx-team/VRCX), [VRCNext](https://github.com/shinyflvre/VRCNext).
Legend: `[x]` done (moves to DONE.md) · `[~]` partial · `[ ]` todo · ⚠️ technical blocker.
VRCNext-specific gaps confirmed from the [VRCNext](https://github.com/shinyflvre/VRCNext) repo
are tracked in the category sections below, not listed separately.

- [ ] Reproduce the originally reported intermittent popup on an installed build and inspect `runtime-errors.log` to identify its exact cause if it recurs.

- [~] Link Twitch OAuth2 to the KitsuNexus website and sync the account to paired desktop installations for followers and Twitch Interactive. Server/client code, immediate pairing/unpairing UI updates, active-connection shutdown, in-flight request invalidation, first-poll token replacement, and automated auth/rotation/unlink/race regression tests are implemented; a real Twitch login and multi-device deployment test remain.
- [ ] Verify the Twitch OAuth2 flow end-to-end on a configured HTTPS KitsuNexus server: login, pairing, authorization, follower polling, Interactive IRC/EventSub, refresh, cross-device unlink and unpaired fallback.

---

## Independent KitsuNexus HUD work

- [ ] Verify mass-departure detection against a live VRChat incident; departures alone cannot confirm the cause.

- [ ] Verify staff/block-list join alerts with a live signed-in VRChat session (including blocked-player log visibility); desktop notifications do not appear inside a VR headset.

- [ ] Verify with Windows Electron and physical SteamVR headset.

- [ ] Menu translations: the 81 smaller languages were filled in 1.0.86 without native speakers. Ask speakers to check them, and fill the 56 labels left in English on purpose (mostly "Feed", "Quick Launch" and "Integrations" in bo, haw, hmn, qu, rn, ti, to and other African languages; run a script that compares each file with en.json to list them).
- [~] Check the snow's CPU cost on a low-end PC with hardware acceleration off (it animates two full-window layers with transforms; Settings → Theme can switch it off). Measured ~1–2% on a mid-range PC; Low-end PC mode now removes it entirely. Still untested on a real low-end PC.
- [ ] Zero-copy GPU frames (Electron offscreen useSharedTexture → SetOverlayTexture with a DXGI shared handle). Frames now go through our own D3D11 texture (CPU upload); zero-copy still open. Not done: Electron hands out NT handles, OpenVR's DXGISharedHandle type expects legacy shared handles; needs a headset to try.
- [ ] Headset: first real start of the new overlay. Check every panel appears, wrist attaches, alerts pop up, colours look right (Electron bitmaps are premultiplied alpha; SetOverlayRaw may expect straight alpha, so watch for dark edges).
- [ ] Hand frame on a headset: check the projection convention (OpenVR raw top/bottom), trigger thresholds, outline position/size, and calibrate VRChat's mirror crop; consider defaulting calibration per headset.
- [ ] Hand frame: optional SteamVR action bindings instead of legacy GetControllerState (phase 5).
- [ ] VR overlay phase 5: SteamVR action manifest + bindings.
- [ ] Headset checks: wrist offset/angle, alert distance/size, text readability, panel sizes, and how grabbing and moving a panel feels.
- [ ] Verify on a real headset: SteamVR frame timing (Advanced Frame Timing) with the HUD overlay on, before/after; and that the overlay still updates when the HUD changes.
- [ ] Desktop HUD is a transparent always-on-top window over VRChat; on some GPUs that can stop the game using independent flip and add latency. Measure in desktop mode with PresentMon.
- [ ] Live-test OCR "Only read inside the VRChat window" with VRChat on a second monitor and at non-100% Windows scaling.

- [ ] Validate the VR HUD against a physical headset and SteamVR installation.

---

## VRChat feature roadmap

Moved here from [docs/VRCHAT_FEATURE_ROADMAP.md](docs/VRCHAT_FEATURE_ROADMAP.md), which keeps the project rules and the HUD test notes.

### HUD & overlays

- [ ] Push-to-talk / voice translation with microphone consent
- [ ] Script-created windows in an isolated, permission-controlled sandbox
- [ ] In-headset input only after proper native OpenVR interaction testing
- [ ] Verify desktop HUD windows, saved geometry, history and opt-out behavior on Windows; no SteamVR hardware required for desktop testing.
- [ ] Exclusive fullscreen, mixed-DPI monitor movement and restart persistence need further runtime coverage. Use windowed/borderless VRChat for this desktop overlay.
- [ ] Validate new live portal drops, another player's join/leave, avatar changes and instance travel during user testing. Portal/avatar events require recognized local log messages; no remote or private-avatar data is fetched.
- [ ] Live simultaneous alert expiry/stacking, detached-panel dragging and Discord overlay ordering need user testing; repositioning avoids overlap rather than controlling Discord's injected overlay.
- [ ] Confirm the next newly placed portal produces an alert in the running HUD. Request completion is reported honestly without asserting creator, destination or confirmed placement. Past events remain suppressed on startup.

### VRChat account, groups and moderation

- [~] Login, TOTP/email verification and sign-out reviewed in code; a live check is pending
- [~] Recovery-code support, encrypted multi-account profiles, safe account switching (1.0.86; live check pending)
- [~] Group details, membership, posts and join requests (1.0.86; live check pending); write actions only when the API permits
- [~] Group ban/unban, roles and audit logs with explicit permissions and confirmation (1.0.86; live check pending). Instance moderation is not started
- [ ] No cross-account leakage; no external telemetry or unexpected network destinations

### Worlds and players

- [~] Player notes and previous names done; alias-safe IDs, name matching and data retention controls
- [ ] List the open instances of a found world

### Avatars and OSC

- [ ] Import and sync own favourite avatars using permitted API operations
- [ ] Provider plug-in interface with explicit opt-in, licence checks and per-provider throttling
- [ ] Search metadata across user-authorised public avatar sources
- [ ] Chatbox typing indicator and optional voice activity

### Backup and sharing

- [ ] Restore the visit history from a backup (it is saved in the file but not read back)
- [ ] Signed share packs with manifest validation; reject executable scripts by default

---

## Security

- [ ] The providers above were built from vendor docs/SDK source and tested against fake servers only. Try each with a real key. Least certain: Baidu (its docs page couldn't be read), Lara (shape from its Node SDK), Google (API-key sign-in for Speech-to-Text).
- Not added, on purpose:
  - Tencent translation: `TextTranslate` was listed under "Deleted APIs" on 2026-08-06 and is gone from the official SDK.
  - PlayHT: shut down after Meta bought it in 2025.
  - F5-TTS / StyleTTS2: no standard HTTP server to target. Use a wrapper with an OpenAI-style `/audio/speech` route through "OpenAI-compatible TTS".
  - DeepLX, free Bing/Edge translator and Edge TTS endpoints: unofficial access to services that block third-party use (Edge voices are supported through a self-hosted openai-edge-tts).
- [~] Safety lists: avatar ids other players wear. VRChat's log does not include them; amplitude.cache (VRChat's analytics queue) now supplies avatarId + targetUserId for the events that carry them (e.g. Moderation_ShowUserAvatar / ResetShowUserAvatarToDefault). Confirm against a real populated cache which other event types include avatar ids — the cache is emptied on each upload, so it was empty when this was written. A 90-minute watch of the cache during 1.0.86 work caught nothing, so this is still open.
- Still open from: Main window runs without Node (1.0.86): page modules served by `modules/security/pageModules.js`, Node work in `modules/security/pageHost.js`, script policy in index.html, and renderer.js markup checked for unescaped values.
  - [ ] Check in a packaged build with real hardware: Bluetooth heart rate, microphone/screen capture, KAT text and avatar scaling in VRChat.
  - [ ] `saveSetting`/`getSetting` still accept almost any key from the page (only VRChat logins are blocked), so API keys stay readable there. Give secrets their own write-only calls.

---

## CI/CD

- [~] One-click local build scripts: `build-portable.bat`, `build-windows.bat` (installer + portable + zip) and `build.sh` (Linux AppImage/tar.gz, or Windows via Git Bash). Windows builds tested locally; the Linux path still needs a run on a real Linux machine.

---

## Community Booster integration

- [ ] Deploy the server and verify a live Discord link, active boost, role changes and unboost events end-to-end.

---

## Other open items

### Discord

- [~] Body tracking: avatar animator for the `BT/…` desktop parameters — `unity/KitsuNexusTracking/` Editor tool + Live Preview. Passes the Unity end-to-end test (`unity/tests/KNTest.cs`, 101/101 on a procedural humanoid). Still needs an in-VRChat check on a real avatar, mainly: that VRChat applies the Action first-layer mask so fingers/head show through, and how lean/crouch look while walking.
- [~] Unity tool: VCC / VPM listing — `scripts/build-vpm.py` + release step attach the package zip and `vpm.json` to each release (listing URL `…/releases/latest/download/vpm.json`). Live only after the next release; check VCC adds the repository and installs it.
- [ ] Body tracking: VRChat may add desktop OSC full-body later (feedback.vrchat.com "Fullbody tracking in desktop mode with osc") — if it does, the trackers already work there.
- [ ] Face & Hands: tongue tracking (FoxyFace has an extra ONNX tongue model). The avatar setup for the `HT/` hand parameters (`unity/KitsuNexusTracking/`) needs an in-game test.
- [~] Kinect v1 body source (`kinect.js` + `kinect/KinectBridge.cs`, compiled locally with csc.exe) — bridge verified on a real Xbox 360 Kinect (skeleton frames ~22 fps); still to check with a person in view in VRChat (desktop BT params + VR FBT trackers + seated mode). Kinect v2 (Xbox One) would need the v2 SDK and a second bridge.
- Note: Face & Hands stays on MediaPipe 0.10.x (pinned 0.10.35), because 1.x sends usage metrics to Google. Keep the tracker session's network block if that ever changes.

### System & settings

- [ ] New cloud TTS engines (Gemini TTS, Unreal Speech, Cartesia, Fish Audio, LMNT, Speechify, Hume, Murf) follow each vendor's documented REST API and are unit-tested for clear no-key errors, but none was exercised with a real key — confirm each with a key before relying on it. Same for the self-hosted TTS presets' default ports/voices (Orpheus 5005, Chatterbox 4123, AllTalk 7851).
- Note: not added (checked live): Pollinations TTS (402, now paid), LLM7 keyless (now needs a free key, added as free-key instead).
- [ ] StreamElements TTS: speech now needs the account JWT (sent as `Authorization: Bearer`). Confirm with a real token that Bearer is the accepted form; if StreamElements rejects it, check their current API docs for the key format.
- [ ] Lens overlay: verify live with VRChat running (window capture → GetWindowRect mapping, multi-monitor, DPI scaling other than 100%). Checked so far with real screenshots fed through the pipeline + the overlay window on the primary display.
- [ ] Gift banner OCR was built from the banner wording in a screenshot ("Sent From Space gifted VRC+ 1"); confirm with a live gift drop, and if VRChat shows a different wording for direct gifts to one person, add it to `parseGiftText`.
- [ ] Translator providers not exercised with real keys: Microsoft Translator, DeepL (auto host detection), Google Cloud, LibreTranslate.com; Lingva only via the code path (public instances were all down).
- [ ] Speech-to-Text auto-translate was checked through the translate → HUD path with text; a full live run with real desktop audio (Whisper) is still worth doing.
- Note: the TTS free-tier / trial / paid grouping (`TTS_TIERS` in renderer.js) needs a look now and then, because vendors change their plans.
- Note: Microsoft Edge neural TTS (free, high quality) is not built in: its endpoint only accepts clients that identify as the Edge browser. Revisit only if Microsoft offers a sanctioned free endpoint.
- [ ] CPU temperature via LibreHardwareMonitor/OpenHardwareMonitor WMI is implemented + unit-tested but not yet checked on a PC actually running LHM (none installed on the dev PC) — confirm sensor names/values on one.

---

## 🤖 AI

The voice assistant and its LLM command interpreter. STT/TTS engines it calls live in
the Speech section below; this section is the AI brain + assistant behaviour.

- [ ] **Not verified end-to-end** — same caveat as the Desktop STT feature above: the full
  continuous-listening loop, the friend-status/status-query/status-set VRChat API calls, and the
  instant-replay buffer's long-running recording behavior all need a real account + a live
  desktop session to smoke-test; only the pure dispatch/command logic was unit-tested here
  (mocked callbacks, no live VRChat/audio).

---

## 🗣️ Speech / STT / OCR / TTS / Translation

Desktop-audio STT, screen OCR, the unified TTS card, and the Translator/Live Typing path they
all feed into.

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

---

## 📸 Media

- [ ] Verify profile picture/banner and avatar/world image uploads against a live VRChat account, including VRC+ banner permissions and the current content-thumbnail upload purpose. Automated transport, ownership, retry and account-change checks cover the implementation; live server acceptance still needs checking.

---

## ☁️ Cloud backend (kitsunexus-server)

New sibling project at `NekoSuneAPPS/kitsunexus-server/` (own repo, not part of this one) — a
website + backend for accounts, device pairing, cloud-synced Favorites, and (eventually) the
NekoSuneAPPS Discord bot merged in. Electron app stays fully functional offline; all of this is
opt-in cloud sync on top, not a replacement for local-first Favorites.

- [ ] Deploy the paired server/desktop relay changes and verify a real VRChat avatar switch over production HTTPS/WebSocket proxying. Local WebSocket round trips use a simulated VRChat selection; server authorization/CSRF and desktop lifecycle checks are automated.
- [ ] Android/iOS apps — not started; this backend is the API surface they'll eventually use.
- [ ] Once `kitsunexus-server` has its own GitHub repo, retire the old
  `NekoSuneAPPS/server` project (its Discord bot is fully absorbed) and remove its
  `feature/discord-backend-server` CI — don't delete `server/` until the merged version has run
  for real with a live Discord app configured.
- [ ] `sequelize.sync({ alter: true })` is used instead of real migrations while the schema is
  still moving fast — fine for a single self-hosted instance now, but switch to migrations
  before this ever holds other people's data (register system).

---

## 🔎 Search & data / History

### API layer

- [ ] Verify all VRChat write-actions live (favorite tags, requestInvite slots, invite instanceId format).

---

## 🥽 VR

### VR / heavy ⚠️ (need native or large deps — can't test in sandbox)

- [ ] **Playspace Shift** — ⚠️ needs native VR input (grip/stick) — same OpenVR helper.
- [~] **VR gear battery**: batteries, low-battery warnings, base stations, tracked/connected state and "headset on your head" are read from SteamVR itself (`openvrApi.devices()`, never starts SteamVR). Tested with stand-in devices and with SteamVR closed; check the values with a real headset on.

---

## 🎨 UI / layout

### Full layout overhaul (feature request)

- Still open from: **VRChat Quick Launch tab** (MVP) — multi-profile simultaneous VRChat launching via
  VRChat's `--profile=N` flag, matching the multi-account launcher tooling VRCX/VRCNext-adjacent
  community tools provide. See `modules/vrchat/launcher/quickLaunch.js` + the `#quicklaunch` tab.
  Covers: profiles (add/remove/VR toggle/description), Debug GUI / SDK log / UDON log / max FPS /
  free-text custom params, Instance info (Create/Join/Local/None, Create shares one instance
  across every profile launched together), Launch / Launch-all (2s stagger). Auto-detects the
  VRChat exe via the registered `vrchat://` protocol handler, with a manual Browse override.

---

## 🌐 Localization

- [~] **Coverage is partial by design** — this pass only tags the sidebar nav, common
  buttons, and the newly-added Avatar Scaling / Translator / Live Typing / language-picker UI.
  The rest of the app (300–500+ static strings in `index.html`, 400+ dynamic
  `setText`/template-literal call sites in `renderer.js`) is still hardcoded English. Sweeping
  it incrementally (tag more `data-i18n`, wrap more dynamic strings in `t()`) is ongoing work —
  add more locales here too as requested (a handful more beyond the initial 7 were flagged as
  wanted).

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

- [ ] Investigate HUD that loads its accessibility tree but is absent from fallback desktop capture during local runtime validation. Lead (2026-12-01): the HUD is not capture-protected, but this PC's logs show DXGI desktop duplication failing on adapter 1, so capture falls back to a slower path that may miss topmost layered windows.

- [ ] Validate attached HUD on mixed-DPI monitors, game resizing/minimization and restored relative positions; test independent pop-out placement.

- Note: no alerts for portals placed by other players. VRChat writes no placement line to its log (a live partner test showed only inventory lookups and portal-destroy events), so they can't be detected reliably.

- [ ] HUD FPS tile: needs a reliable FPS source (VRChat does not write it to its log).
