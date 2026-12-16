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

- [~] Translate the new `nav.home/quicklaunch/favorites/feed/ai/facetracking` and `navGroup.*` keys into the other 101 locales (they show English until then). — Done for 20 major languages (de ja es fr ru pl nl ko zh pt it tr uk sv ar hi id vi th cs); the other 81 still show English.
- [~] Check the snow's CPU cost on a low-end PC with hardware acceleration off (it animates two full-window layers with transforms; Settings → Theme can switch it off). Measured ~1–2% on a mid-range PC; Low-end PC mode now removes it entirely. Still untested on a real low-end PC.
- [ ] Zero-copy GPU frames (Electron offscreen useSharedTexture → SetOverlayTexture with a DXGI shared handle). Frames now go through our own D3D11 texture (CPU upload); zero-copy still open. Not done: Electron hands out NT handles, OpenVR's DXGISharedHandle type expects legacy shared handles; needs a headset to try.
- [ ] Headset: first real start of the new overlay. Check every panel appears, wrist attaches, alerts pop up, colours look right (Electron bitmaps are premultiplied alpha; SetOverlayRaw may expect straight alpha, so watch for dark edges).
- [ ] Hand frame on a headset: check the projection convention (OpenVR raw top/bottom), trigger thresholds, outline position/size, and calibrate VRChat's mirror crop; consider defaulting calibration per headset.
- [ ] Hand frame: optional SteamVR action bindings instead of legacy GetControllerState (phase 5), and a "frame colour" setting.
- [~] VR overlay phase 4: laser pointer done (vrPointer.js, tested in SteamVR null driver with simulated controllers). Still to do: grab-to-move with the controller, saved layouts UI.
- [ ] Hand frame: one test run captured the screen (KitsuNexus window) instead of the VRChat window, so the window capture silently fell back; could not reproduce. Log when the fallback is used and why.
- [ ] Hand frame OCR picks up a few stray characters at the frame edge ("Pp", "pr"); consider trimming a small border before OCR.
- [ ] VR overlay phase 5: SteamVR action manifest + bindings, haptics on click.
- [ ] Headset checks: wrist offset/angle, alert distance/size, text readability, panel sizes.
- [ ] Verify on a real headset: SteamVR frame timing (Advanced Frame Timing) with the HUD overlay on, before/after; and that the overlay still updates when the HUD changes.
- [ ] Longer-term VR: replace SetOverlayFromFile (PNG encode → disk → SteamVR decode) with SetOverlayRaw from the off-screen `paint` bitmap, or a shared texture. Needs a headset to test.
- [ ] Desktop HUD is a transparent always-on-top window over VRChat; on some GPUs that can stop the game using independent flip and add latency. Measure in desktop mode with PresentMon.
- [ ] Main-process memory (~196 MB private) and GPU process (~182 MB): profile with the app closed to see what can be lazy-loaded (target ~400 MB total).
- [ ] Jarvis SOS clip upload: a 5-minute clip (~25–60 MB) is larger than a Discord webhook accepts without boosts (10 MB). Check what happens and consider trimming or compressing before upload.
- [ ] Live-test OCR "Only read inside the VRChat window" with VRChat on a second monitor and at non-100% Windows scaling.
- [~] Follow through on `docs/VRCHAT_FEATURE_ROADMAP.md`: group moderation, saved accounts, recovery codes, profile copy-to-draft and safer backups are in (1.0.86). The roadmap file lists what is left.
  - [ ] Try group moderation and account switching against real VRChat (tested with a stand-in for its servers only).

- [ ] Validate the VR HUD against a physical headset and SteamVR installation.
- [ ] Bluetooth heart-rate pairing with a PIN (renderer.js, `hr:blePairing` / `providePin`) uses `window.prompt`, which Electron doesn't support, so the PIN can't be typed. Use `promptDialog` like the photo "Change key" button.

---

## Security

- [ ] Packaging: `build.files` pattern `node_modules/**/*` also matches `updater/node_modules/**` (the updater's own build tooling), so it ends up inside app.asar. Exclude it (`!updater/node_modules/**`) and check the installer size and that the updater still launches.
- [ ] The providers above were built from vendor docs/SDK source and tested against fake servers only. Try each with a real key. Least certain: Baidu (its docs page couldn't be read), Lara (shape from its Node SDK), Google (API-key sign-in for Speech-to-Text).
- Not added, on purpose:
  - Tencent translation: `TextTranslate` was listed under "Deleted APIs" on 2026-08-06 and is gone from the official SDK.
  - PlayHT: shut down after Meta bought it in 2025.
  - F5-TTS / StyleTTS2: no standard HTTP server to target. Use a wrapper with an OpenAI-style `/audio/speech` route through "OpenAI-compatible TTS".
  - DeepLX, free Bing/Edge translator and Edge TTS endpoints: unofficial access to services that block third-party use (Edge voices are supported through a self-hosted openai-edge-tts).
- [ ] LMNT and Hume TTS are reported shut down (seen in a vendor-alternatives article, not confirmed). Check and remove the engines if so.
- [ ] Avatar uploader: confirm avtr.zip accepts HTTPS (the uploader tries https first, then VRC-LOG's http URL) — could not be checked while Windows was out of sockets.
- [~] Safety lists: avatar ids other players wear. VRChat's log does not include them; amplitude.cache (VRChat's analytics queue) now supplies avatarId + targetUserId for the events that carry them (e.g. Moderation_ShowUserAvatar / ResetShowUserAvatarToDefault). Confirm against a real populated cache which other event types include avatar ids — the cache is emptied on each upload, so it was empty when this was written. A 90-minute watch of the cache during 1.0.86 work caught nothing, so this is still open.
- Still open from: Main window runs without Node (1.0.86): page modules served by `modules/security/pageModules.js`, Node work in `modules/security/pageHost.js`, script policy in index.html, and renderer.js markup checked for unescaped values.
  - [ ] Check in a packaged build with real hardware: Bluetooth heart rate, microphone/screen capture, KAT text and avatar scaling in VRChat.
  - [ ] `saveSetting`/`getSetting` still accept almost any key from the page (only VRChat logins are blocked), so API keys stay readable there. Give secrets their own write-only calls.

---

## Security hardening

- [ ] Audit OSC listeners on all interfaces (0.0.0.0) and offer explicit LAN opt-in without breaking networked tracking devices.
- [ ] Add a backend-coordinated state binding for the Discord desktop identity callback to prevent cross-login session injection.

---

## CI/CD

- [~] One-click local build scripts: `build-portable.bat`, `build-windows.bat` (installer + portable + zip) and `build.sh` (Linux AppImage/tar.gz, or Windows via Git Bash). Windows builds tested locally; the Linux path still needs a run on a real Linux machine.

---

## Community Booster integration

- [ ] Deploy the server and verify a live Discord link, active boost, role changes and unboost events end-to-end.

---

## 🚨 ALWAYS: Optimise the app (it's laggy)

- [~] **Performance pass — top priority.** App feels laggy. Investigate:
  - [~] Lazy-load tab content only when visible; pause canvas (spectrum/OSC graph) off-tab — canvas has `offsetParent` guards; full tab lazy-load still todo
  - [~] Profile with DevTools; check GPU/CPU (hardware accel already off) — main-process startup
    profiled (1.0.86): optional-feature libraries made lazy (~5–6 s → ~1.5 s of module loading)
    and settings moved to an in-memory store (was a 4 ms disk read per get). Still to do: axios
    (~0.3–0.5 s, used widely at startup), and a DevTools profile of the renderer's first paint.
  - [ ] electron-store is no longer used (settings.js replaced it); remove it from package.json
    once the lockfile can be refreshed (its `conf` engine is only used by test/settingsStore.test.js
    to prove file compatibility, which skips when absent).
- [~] **Full friends scan** — paginated online+active+offline; verify none missing
- [~] **Perf** — friends panel/radar no longer rebuild every 3s; idle stopwatch fixed;
  tiered friend cache (offline 5min/online 90s), self cache, world poll 5s, SQLite write
  debounced 8s + events capped 8000, rightbar 120s; **paged lists** (Friend Den, My Groups,
  Mutuals, Blocked, Favs). (rail offline virtualisation still todo)

---

## Other open items

### Discord

- [~] Body tracking: avatar animator for the `BT/…` desktop parameters — `unity/KitsuNexusTracking/` Editor tool + Live Preview. Passes the Unity end-to-end test (`unity/tests/KNTest.cs`, 101/101 on a procedural humanoid). Still needs an in-VRChat check on a real avatar, mainly: that VRChat applies the Action first-layer mask so fingers/head show through, and how lean/crouch look while walking.
- [~] Unity tool: VCC / VPM listing — `scripts/build-vpm.py` + release step attach the package zip and `vpm.json` to each release (listing URL `…/releases/latest/download/vpm.json`). Live only after the next release; check VCC adds the repository and installs it.
- [ ] Body tracking: VRChat may add desktop OSC full-body later (feedback.vrchat.com "Fullbody tracking in desktop mode with osc") — if it does, the trackers already work there.
- [ ] Face & Hands: tongue tracking (FoxyFace has an extra ONNX tongue model), per-shape calibration UI, and ~~an avatar setup guide / example animator for the `HT/` hand parameters~~ (done in `unity/KitsuNexusTracking/`, needs an in-game test).
- [ ] OBS overlay window fails to load `https://kitsunexus.nekosunevr.co.uk/overlay/<id>` with `ERR_BLOCKED_BY_RESPONSE` (seen in the app log on startup) — probably the server's X-Frame-Options / CORP headers on that page; check kitsunexus-server.
- [~] Kinect v1 body source (`kinect.js` + `kinect/KinectBridge.cs`, compiled locally with csc.exe) — bridge verified on a real Xbox 360 Kinect (skeleton frames ~22 fps); still to check with a person in view in VRChat (desktop BT params + VR FBT trackers + seated mode). Kinect v2 (Xbox One) would need the v2 SDK and a second bridge.
- [ ] Face & Hands: MediaPipe 1.x sends usage metrics to Google — stay on 0.10.x (pinned 0.10.35) or keep the tracker session's network block if upgrading.

### System & settings

- [ ] New cloud TTS engines (Gemini TTS, Unreal Speech, Cartesia, Fish Audio, LMNT, Speechify, Hume, Murf) follow each vendor's documented REST API and are unit-tested for clear no-key errors, but none was exercised with a real key — confirm each with a key before relying on it. Same for the self-hosted TTS presets' default ports/voices (Orpheus 5005, Chatterbox 4123, AllTalk 7851).
- [ ] Not added (checked live): Pollinations TTS (402, now paid), LLM7 keyless (now needs a free key — added as free-key instead).
- [ ] StreamElements TTS: speech now needs the account JWT (sent as `Authorization: Bearer`). Confirm with a real token that Bearer is the accepted form; if StreamElements rejects it, check their current API docs for the key format.
- [ ] Lens overlay: verify live with VRChat running (window capture → GetWindowRect mapping, multi-monitor, DPI scaling other than 100%). Checked so far with real screenshots fed through the pipeline + the overlay window on the primary display.
- [ ] Lens overlay labels are excluded from screen capture (setContentProtection), so they don't appear on stream/OBS either — consider an option to show them to OBS (would then need masking instead, like the HUD).
- [ ] Gift banner OCR was built from the banner wording in a screenshot ("Sent From Space gifted VRC+ 1"); confirm with a live gift drop, and if VRChat shows a different wording for direct gifts to one person, add it to `parseGiftText`.
- [ ] Translator providers not exercised with real keys: Microsoft Translator, DeepL (auto host detection), Google Cloud, LibreTranslate.com; Lingva only via the code path (public instances were all down).
- [ ] Speech-to-Text auto-translate was checked through the translate → HUD path with text; a full live run with real desktop audio (Whisper) is still worth doing.
- [ ] Re-check the TTS free-tier / trial / paid grouping (`TTS_TIERS` in renderer.js) now and then — vendors change their plans (e.g. which have a permanent free tier vs one-off trial credit).
- [ ] Default model ids for the free-key providers (Gemini, Groq, Cerebras, Mistral, GitHub, HF, NVIDIA, SambaNova, Cohere) couldn't be checked without keys; OpenRouter's was outdated and is now `openrouter/free`. Users can always pick via "Load models", but confirm the defaults with real keys.
- [ ] Microsoft Edge neural TTS (free, high quality) not added: its endpoint only accepts clients that identify as the Edge browser. Revisit only if Microsoft offers a sanctioned free endpoint.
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

- [~] **Routing TTS into VRChat's mic input** — installing the driver can't be done by the app (by design), but the rest is: TTS card → "🎙️ Route to VRChat mic" finds an installed virtual cable (VB-CABLE, VoiceMeeter, Hi-Fi Cable, Virtual Audio Cable), selects it, says which mic to pick in VRChat, and "Also play on my speakers" lets you hear it. Originally: not solvable in pure software. Windows has no
  way to expose one app's audio *output* as another app's *microphone input* without some kind
  of virtual audio device (VB-Cable, Voicemeeter, etc.), which requires installing a driver —
  there's no way around that one step. If the user installs one themselves, the output-device
  picker above will route TTS into it, which VRChat can then pick up as a mic.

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

### VR Overlay (experimental — this session)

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
- [ ] **VR gear battery** — real OpenVR helper to replace the current stub (`modules/vrchat/vr/vrBattery.js`).

---

## 👻 Terrors of Nowhere

- [~] **Catch up historical rounds/saves** from the log on first read (currently the
  initial full-log pass is suppressed to avoid flooding history; consider importing the
  session's past save codes as backups on startup). — Save codes already in the log are now backed up on first read (with their log time) and the newest is decoded. Past rounds are still not imported, on purpose: re-reading the same log after an app restart would duplicate them.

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
  - [~] **Follow-up: "Auto-layout"** — automatically tile the launched VRChat windows on screen.
    Would need raw Win32 window enumeration/positioning (via `koffi`, already a dependency).
    Deferred, not started. — Quick Launch → Window layout: tile now / automatically after launch, choice of screen (koffi FindWindowExW + SetWindowPos). Needs a live test with 2+ VRChat windows.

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

- [ ] Other-player portal placement alerts: live partner test logs inventory lookups and portal-destroy events only, with no explicit placement message. Do not infer creation from generic inventory requests or claim reliable detection. Blocked: VRChat writes no placement line to the log.

- [~] Finish shared collector ownership before stopping world/player or heart providers from HUD toggles; add verified FPS/lyrics providers, explicit monitor choice and packaged tests. — Done: synced lyrics provider (LRCLIB, only while the lyrics widget is on) and "Move HUD to this screen". Still open: shared collector ownership, a verified FPS source (not in VRChat's log), packaged tests.

- [~] Verify duplicate launch/quit cleanup and final independent overlays in a single live instance when user resumes testing; leave app stopped after cleanup. — Verified 2026-12-01: a second launch exits immediately and closing the app leaves no KitsuNexus processes. Popped-out overlays weren't exercised.

