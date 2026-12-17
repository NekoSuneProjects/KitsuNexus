# Changelog

All notable changes to **KitsuNexus** are documented here.
This project follows [Semantic Versioning](https://semver.org/).

## [1.0.86] - 2026-12-01

### Added
- **Chat** (three new pages in the side menu): talk with everyone on your paired server in Global Chat, send direct messages, see who is online, and add or remove chat friends. Invite people to your world with one button: they get a card with the world's picture and a Join button. You can appear offline, take direct messages from friends only, block people and report messages. Off until you join, and it needs an updated server.
- **Chat channels**: Global Chat now has its own channels for announcements, group events, general talk, avatars, worlds, prints and stickers, finding people to play with, and other languages. Each has its own rules, which you see before you write there.
- **Share in chat**: avatars, worlds, stickers, prints, emoji and gallery pictures, from the chat or straight from their own window, plus a built-in fox sticker pack. Click a picture to see it large, save it or share it on.
- **More in chat**: group chats for up to 10 people, replies, reactions, an emoji picker, who is typing, profiles with a line about you, a friends list you can choose to show, and finding your VRChat friends by linking your VRChat account.
- **Pings**: write @Name to call someone. They hear a sound and get a notification on the desktop or in VR (XSOverlay, OVR Toolkit). The sound and the notifications can be turned off.
- **Group events in chat**: staff can post events from their VRChat groups. Press *Remind me* and the app tells you 10 minutes before one starts.
- **Chat moderation**: owners, admins and moderators have a badge and can delete messages, mute people, set a slow mode, a notice and the rules of each channel. Everyone else can only delete their own messages. Links that can give away your IP address are refused, and other links show you which site they open first.
- Names and profile pictures changed on the server's website show up in the app right away.
- **Community Ranks**: meeting a KitsuNexus staff member in VRChat gives one Staff Recognition point, once per person per day.
- **Back up Terrors of Nowhere to the cloud** (Settings → Cloud Sync → Sync Terrors of Nowhere): achievements, terrors, maps, items, save codes and rounds are kept on your paired server. After a reset or on a new PC, connect again and they come back. Copy a save code on the website too, under Dashboard → Terrors.
- **A README with pictures**: an About table, every feature with what it needs, pictures of all 41 pages, and step-by-step guides, including how to hold your hands for the hand frame. Everyone shown in the pictures is made up. The pictures are not part of the installer.
- **Choose how the chatbox clock looks** (Chatbox tab → Multi-line chatbox → Clock format): 24-hour, 12-hour, or both on the same line, like "22:30 / 10:30 PM". It also applies to `{time}` in your status presets, and `{time24}` and `{time12}` always show that one format.
- **Tongue tracking with your webcam** (Face, Hands & Body tab): download the small tongue model there once, and avatars made for face tracking stick their tongue out when you do. It needs a tongue that is clearly out; just the tip is not enough. Nothing leaves your PC.
- **Much more of the app is translated** in German, Spanish, French, Portuguese, Russian, Japanese, Chinese, Korean, Polish, Dutch and Italian: buttons, labels, headings, the main explanations, the setup guides, the questions KitsuNexus asks before it deletes or changes something, group moderation and most status messages ("Invite sent", "Uploading…"). Some longer texts are still English. The translations were not checked by native speakers, so please report odd ones.
- **More translated in the same 11 languages**: the setup explanations with links and code in them, the avatar parameter lists, many status messages, and the Friends panel.
- **Avatar Scaling in Quick Access** on Home: one click takes you straight to its card.
- **New sidebar icons** for Favorites, Friend Feed, AI and Face, Hands & Body, in place of emoji.
- **The HUD speaks your language too**: the desktop HUD, its separate overlays and the VR panels and wrist bar are translated in the same 11 languages and switch as soon as you change the language in Settings.
- **Safety and friend alerts in your language**: IP grabber warnings, staff and blocked-player alerts, lobby crash warnings and friend alerts.
- **Hand frame results in your language**: the cards you see in VR after framing a photo, a translation or a QR code.
- **Playspace Shift** (Overlay → VR Overlay): press the grip twice, hold it and pull yourself through the world. SteamVR's boundary walls stay where your real walls are. Experimental and not yet tried on a headset; off by default.
- **SteamVR controller bindings** for the VR overlay: pick your own buttons in SteamVR. Experimental; off by default.
- **Custom widgets** (HUD page): put your own or someone else's small HTML window on your desktop, showing your world, players, music, heart rate or FPS. Each widget is locked away: no internet, no files, no microphone or camera, and it only sees what you allow. Change its files and KitsuNexus asks again. There is an example to start from.
- **Push-to-talk voice translation** (Translation tab): hold a key, speak, and your words are translated for the chatbox or read aloud. KitsuNexus asks before it uses your microphone and tells you where the recording goes. It only listens while you hold the key.
- **Share packs** (Backup card): share chatbox lines, statuses, your theme, worlds and avatars as one signed file. You see what is inside and who signed it before anything is added. Packs can't contain scripts.
- **FPS on the HUD**: shows VRChat's frame rate if RivaTuner (comes with MSI Afterburner) is running.
- **Avatar search across several databases at once**, with platform and text filters, ratings and the
  source of each result. You choose which sites get your search words, and can remove your own sources.
- **Group moderation: close your group's open instances** to new people. Not tried on a live group yet.
- **Choose how long history is kept** (History tab → Keep): everything, or the last 1 to 12 months.
- **Open instances on a world's page**, with player counts and an "Invite me" button.
- **Typing bubble**: VRChat shows the "…" above your head while you use Live Typing (you can turn it off)
  and while Speech-to-Text translates for the chatbox.
- **Copy your VRChat favourites to Local Favorites** without removing them from VRChat.
- **Restoring a backup brings your history back too.**
- **VR overlay: move panels with your controller.** Press "Move" on the wrist bar, hold the trigger
  on a panel and carry it where you want it. Not checked on a real headset yet.
- **VR overlay: saved layouts.** Save, switch, resize and delete panel layouts under
  "Panels and saved layouts", also while the overlay is off.
- **Low-battery warning for VR gear**, once per device at the level you choose. The battery card
  also shows base stations, lost tracking and whether the headset is on your head.
- **Avatar parameter viewer** (OSC Log tab): see the live values of your avatar's parameters and
  change the ones it lets you set.
- **Translate into up to three languages at once**, sent as "Hello / Bonjour / Hallo". The language
  can also be changed right under Live Typing.
- **Face & Hands: adjust single expressions** that never reach full or never quite go away.
- **Local Favorites**: export as CSV, import a pasted list of IDs or links, and check for repeated
  or broken entries. They are now part of the settings backup too.
- **Screen translation labels can be shown on stream.** A new option lets OBS capture them.
- **Terrors of Nowhere: rounds you played before opening KitsuNexus** are now added to the round
  history, read from VRChat's log with their real times. Rounds already in the history are skipped.
- **VR gear battery works without an extra program.** Headset, controller and tracker batteries
  are read from SteamVR, with a ⚡ while charging. It never starts SteamVR. Not checked on a real
  headset yet.
- **Hand frame: pick the frame's colour** for each hand on top.
- **OSC: "Accept OSC from" setting** (this PC only, or your whole network).
- **Menu names in 81 more languages.** Home, Quick Launch, Favorites, the group headings and others
  still showed in English. Native speakers haven't checked them; a few uncertain ones stay English.
- **VR laser pointer: a short buzz when you click.**
- **Photo gallery: see what's already posted, and upload several photos at once.** Photos show
  *✓ posted* when a destination already has them, from this PC's upload history and Nekumi's
  `/integration/vrchat/v1/check` (only SHA-256 hashes are sent; nothing is posted). *Select
  photos* lets you pick many, or everything not posted yet, and upload them one after another
  with a Stop button. Failed photos stay selected. Nekumi compares exact bytes, so a photo changed
  after it was posted from another PC isn't recognised.
- **Photo auto-upload: import from the standalone uploader.** Copies the upload URL and server/channel
  IDs from VRCX Image Discord Uploader's `settings.json` (found automatically, or pick the file).
  Its key is never read, even from a plain-text backup, so paste the key again with *Change key*.
- **Desktop HUD: more session and music details.** New *Players here* (joined, left, peak) and *Time in
  world* tiles; the Session tile adds the instance type and region, and Now Playing adds position,
  length, source and a progress bar. They also show in the HUD's pop-outs and VR panels. The next track
  is picked up as the current one ends instead of up to 15 seconds later.
- **Desktop HUD: your own shortcuts and saved pop-outs.** Overlay → Desktop HUD lists every pop-out
  with an on/off switch and its own opacity, and shortcuts for opening HUD controls, recovery, show/hide
  and each pop-out. Shortcuts need Ctrl, Alt, Win or a function key, can't repeat, and are marked when
  another program already holds them. Ctrl+Alt+F9 always opens the controls.
- **Speech-to-text: six more providers.** AssemblyAI, Rev.ai, Speechmatics, Azure AI Speech, Google Cloud
  and a self-hosted whisper.cpp server. The first two upload a clip and wait for the result, so captions come
  a little later. Google and whisper.cpp can't read the recorded format, so clips are converted to WAV first.
- **Translation: Amazon Translate, Papago, Baidu and Lara.** These need an ID and a secret, so the
  Translator card shows a second box for them.
- **Text-to-speech: Rime, Inworld, MiniMax, Sarvam (Indian languages) and Fish Speech (self-hosted),** plus a
  preset for devnen's Chatterbox-TTS-Server.
- **VRChat groups: moderation tools.** The group window has a Moderation section with members, join requests,
  bans and the audit log: accept or decline requests, change roles, remove, ban and unban. Buttons follow
  your permissions in that group, every action asks first, at most 25 people at a time with a pause between
  each, and it stops when VRChat says no or to slow down. You and the group owner can't be picked.
- **VRChat: switch between saved accounts.** Logins are stored encrypted with Windows and only when you save
  them. If a switch fails, the account you were on is restored. You can also log in with a recovery code.
- **VRChat profiles: *Copy bio & links into my profile editor*.** It only fills in the editor; nothing is sent
  until you save.
- **Backup: preview and undo.** Importing lists what would change before it does, and can be undone. Keys
  and logins are left out of the file unless you tick the box for them.
- **VR overlay: laser pointer (phase 4 input).** Point a controller at any panel and pull the
  trigger to click it (`vrPointer.js`). The ray runs along the controller's −Z; a small dot shows
  where it lands and the hit is turned into mouse events on that panel's page
  (`webContents.sendInputEvent`). Press/release use 0.75/0.35 trigger hysteresis, a hand can't
  click a panel attached to itself, and clicks are skipped while both triggers are held (that is
  the hand-frame gesture). Checked in SteamVR: the wrist-bar Lyrics button opens Lyrics.
- **VR overlay: simulated controllers for testing without a headset.** Settings → VR Overlay →
  *Simulated controllers* opens a small desktop window (`vrSimulator.html`) that drives two
  virtual hands: presets (rest, wrist, point, frame), keyboard moves (WASD/RF, arrows, Shift for
  fine steps, Space for the trigger), click, aim-at-panel, capture and recenter. It wraps the
  SteamVR API (`vrSimulator.js`) so the pointer, wrist bar and hand frame all run unchanged; works
  with SteamVR's null driver while VRChat stays in desktop mode.
- **VR overlay: Recenter.** Puts every room-anchored panel back on the arc in front of where you
  are looking, 15 cm below your eyes.
- **Hand frame: option to open QR links.** *Open links from QR codes* (off by default) opens a
  scanned http/https URL in your browser. Links with a username or password are never opened.
- **Settings → ⚡ Performance & readability.** *Visual effects*: Full (default), Reduce
  motion (no snow or moving decorations) or Low-end PC (no motion, blur, glow or shadows).
  *Easy-read mode* (dyslexia-friendly): nothing drawn over or behind text (snow, sleigh,
  banner/hero pictures, Christmas tree behind the friend list, Halloween specters/whispers),
  Verdana with extra letter, word and line spacing, and darker hint text. *Text & interface
  size* 100–140%. Saved as `displayPrefs`; the existing ❄ snow toggle stays in the Theme card.
- **VR overlay, phase 1 (foundation, not wired into the app yet).** New XSOverlay-style
  multi-panel system that runs in Electron (no Unity): `vrPanels.js` (wrist bar + Activity,
  Players, Now Playing, Lyrics, Heart Rate, Stats panels, each reusing the desktop-HUD widget
  page), `vrLayout.js` (OpenVR 3×4 placement maths for room / controller / headset anchors,
  grab-to-move maths, default arc in front of you, named saved layouts with a favourite) and
  `vrPanelManager.js` (one off-screen page and one SteamVR overlay per open panel; a frame is
  pushed only after that page repaints, at most 10/s). SteamVR is reached through a swappable
  backend, so it is fully tested with fakes. Not testable in a headset yet.
- **VR overlay, phase 2: wrist bar and fit-to-content panels.** `vrWrist.html` shows the
  clock, live heart rate, the current layout (‹ › to switch when there are several), a button
  per panel (lit when open) and a Move button for layout mode. Only the wrist page may send
  wrist actions (`vrPanelManager.handleWristAction`). Widget panels now load
  `vrPanelPreload.js`, which measures the real content height (the HUD's `.panel` is
  `height:100%`, so its own height can't be used) and the manager resizes the page between
  80 px and the panel's maximum, keeping its width, so physical text size in VR stays the
  same. The desktop pop-outs' 100vh list caps are lifted in VR only, so lists can't shrink
  the panel in a loop. Checked off-screen: a mouse click sent into the wrist page opened the
  Music panel; Now Playing fitted to 170 px, an empty Activity panel to 123 px.
- **VR overlay, phase 3: real SteamVR connection, wired to "Start VR overlay".** New
  `openvrApi.js` binds SteamVR's C function tables (`FnTable:IVRSystem_026`,
  `FnTable:IVROverlay_029`; field order generated from Valve's openvr_capi.h 2.18.4 into
  `openvrFnTables.js`). `vrOverlayBackend.js` places panels in the room, on the headset or on
  a controller (`SetOverlayTransformTrackedDeviceRelative`; a controller that turns on late
  is attached within a second) and sends frames with `SetOverlayRaw` as RGBA, with no PNG and
  no disk. `vrOverlayController.js` now runs the panel manager, receives the HUD's live data
  (`hudWindow.onBroadcast`), keeps music/lyrics collection on while VR panels show them
  (`hudWindow.setExternalDemand`), mirrors join alerts, and registers `vr:wrist-action` /
  `vr:panel-size`. Tested with fakes and stand-in C functions; SteamVR was never started.
- **🖼 Hand frame (own take on the VRHandsFrame idea).** With the VR overlay on, hold both
  controllers up like a picture frame, hold both triggers, release: that part of VRChat is
  captured. A pink (left hand on top) or cyan (right hand on top) outline shows while framing,
  and both controllers buzz on capture. Each gesture runs its own mode: Photo (save + copy),
  Save to VRChat photos, Translate (OCR + your translator, optional chatbox), Scan QR (copied,
  links never opened), Ask AI (vision model, `handsFrame:askAi`) or Share to Discord (only real
  discord.com webhook URLs). Results appear as a card in front of you and in Settings.
  Calibration (zoom/shift) for VRChat's cropped mirror view, and **Test from desktop** runs
  any mode on the middle of the VRChat window (or main screen) with no VR.
- **Join alerts in VR.** VRChat staff, blocked-player, possible-lobby-crash and KitsuNexus
  safety alerts are mirrored into the VR overlay as a pop-up 0.8 m in front of your face, for
  exactly as long as the desktop alert shows (same queue, priority and 20 s timing; muted so
  the sound plays once). `joinAlertWindow.onAlert()` notifies the VR side.
- **🎮 Pause effects while using another app** (Settings → Performance & readability, on by
  default). Animations freeze while KitsuNexus isn't the focused window, so VRChat, VR and
  games get the GPU. main.js forwards the window's focus/blur as `app:focus`.
- **Update channels: Stable and Nightly (About > Updates).** Stable gets full releases
  only, as before. Nightly also gets pre-releases (the newest builds, which may have bugs),
  and still moves on to a stable release when that is newer. The card shows the newest
  Stable and Nightly versions found on GitHub, and the version you have. Releasing a
  nightly: publish a version with a suffix, e.g. `v1.0.87-nightly.1`; the build marks it
  as a pre-release (never "latest") and uses the Unreleased changelog section as its notes.
- **IP grabber alerts.** KitsuNexus now checks every URL VRChat writes to its log - 
  video players (AVPro, USharpVideo, ProTV, "User X added URL"), world String Downloads
  and Image Downloads, and anything else - against known IP-logger domains (grabify,
  iplogger, yip.su and more, including subdomains). It also catches lookalike domains that
  imitate a trusted site with look-alike letters (a YouTube address spelled with a Cyrillic
  "о", for example) and obfuscated links like `grabify[.]link`. A hit shows a red
  centre-screen popup and a notice in the VR HUD feed, once per site per instance. The
  check runs on this PC: the URLs you watch are never uploaded. A built-in list works
  without pairing; once paired with kitsunexus.nekosunevr.co.uk, the server's
  admin-managed list is added. Media loaded straight from an IP address is only noted in
  the HUD feed, since some normal streams do that.
- **Child-safety and crasher alerts for players, avatars and groups.** When paired with
  kitsunexus.nekosunevr.co.uk (Settings › Cloud Sync), the app downloads the server's
  admin-run safety lists and warns when a listed player is in your instance, the instance
  belongs to a listed group, or a listed avatar shows up. Avatars are matched by id from
  VRChat's analytics queue (`%TEMP%\VRChat\VRChatmplitude.cache`, which pairs an
  avatar id with the player wearing it - e.g. Show Avatar / Reset to default), by avtr_ id
  in the log, or by the listed avatar's exact name (marked as a name match). The cache is
  only read and checked on this PC; nothing from it is uploaded. The full list is
  re-downloaded every 10 minutes so removed entries drop off, and it is cached for
  offline use. Listed users also get a red warning chip on their profile.
- **Just B Club rank tag on profiles.** Profiles show "JBC VIP", "JBC Executive",
  "JBC Elite", "JBC Legend", "JBC Mod" or "JBC Group Supporter" for Just B Club
  members, looked up on kitsunexus.nekosunevr.co.uk by display name.
- **Optional avatar ID uploader (VRChat Tools tab, off by default).** Shares the avatar
  IDs VRChat records on this PC (its log and `amplitude.cache`) with public avatar search
  databases, using the same providers and request formats as
  [VRC-LOG](https://github.com/ShayBox/VRC-LOG): NSVR (NekoSune Community), avtrDB, VRCDB,
  VRCWB (World Balancer), PAW, avtr.zip, KitsuneDB and CuteDB, each switchable. Uploads are
  credited to the anonymous KitsuNexus bot ID by default, or to your own Discord account
  (read from Discord RPC) or a Discord ID you enter. Only avatar IDs and that credit ID are
  sent. Each ID is sent once (remembered across restarts); batch providers get up to 100
  IDs every 2 minutes, and rate limits are respected. Per-provider counts and errors are
  shown in the card. Pick providers individually (or All / None); choices save as soon as
  they change, with a "✓ Saved" confirmation and a Save settings button.
- **Photo auto-upload to Discord (replaces Photo Relay).** A port of NekoSune's
  VRCHAT_AUTO_UPLOAD_DISCORD uploader, built into KitsuNexus (Tools tab). New VRChat photos
  are posted, with their world and player list, to every enabled destination:
  - **NekoSune Community** (your personal key from `/vrchatupload key`),
  - **your own Discord server** via Nekumi (dashboard → Integrations → VRChat key),
  - a **Discord webhook** (what Photo Relay did - an existing webhook is moved over
    automatically), or a **custom upload URL**.
  The server's name, channel, public/private status and rules are shown for Nekumi keys;
  a destination with rules you haven't accepted (or that changed) is paused until you accept
  them. Photos are handled the way the standalone app does: KitsuNexus waits for VRCX to
  finish writing metadata and renaming the file, uploads one photo at a time, retries
  server errors, treats "already posted there" as done, and keeps an upload history so a
  photo is never posted twice - even after a restart. Photos already on disk are never
  auto-uploaded. Keys and webhook URLs are encrypted for your Windows user and never shown
  again. The Screenshot Gallery has a **📤 Upload to Discord** button for any photo.
- **CPU temperature without running KitsuNexus as admin (Stats tab).** Windows only gives
  the CPU temperature to programs running as admin, so a new CPU temperature card sets up the
  free, open-source LibreHardwareMonitor to do that part: **Download & start** fetches it
  from its official GitHub release (checked against GitHub's SHA-256 before use), unpacks it,
  sets it to start minimised to the tray with its local web server on - bound to this PC only
 - and starts it (one Windows admin prompt). **Start it with Windows and with KitsuNexus,
  without asking** registers a start-up task once (one admin prompt); after that it starts
  with no prompt at all. KitsuNexus itself stays a normal app and reads the temperature
  from LibreHardwareMonitor locally.
- **More speech-to-text services (7 new).** Desktop speech-to-text could only use OpenAI or
  Groq (or the offline model). Now also:
  - **Mistral Voxtral** (free-tier key), **Deepgram Nova-3** (free credit), **ElevenLabs
    Scribe** (free tier), **Together AI** and **DeepInfra** Whisper.
  - **Self-hosted, OpenAI-compatible** - Speaches / faster-whisper-server, LocalAI or
    VoiceStudio, at any URL, no key needed.
  - **Whisper ASR Webservice** (self-hosted).
  A Model box overrides each service's default model, and a Server URL box appears for
  self-hosted ones.
- **More translators.** **Apertium** (free, no key, open source - Spanish, Catalan,
  Galician and other European pairs; or your own Apertium server) and **Yandex Cloud
  Translate** (paid key; strong for Russian and Eastern European languages).
- **VoiceRSS TTS** (free key, 350 requests a day) with language, voice and speed.
- **Edge TTS voices and piper-tts-api.**
  - **Edge TTS** - Microsoft Edge's free neural voices (400+, every language) through
    openai-edge-tts, which you run yourself (`docker run -d -p 5050:5050
    travisvn/openai-edge-tts:latest`). All its voices are listed; speed adjustable; its
    default API key is used when none is entered. KitsuNexus doesn't call Microsoft's
    token-protected Edge service directly.
  - **Piper TTS API** (piper-tts-api, port 17100) - voice key, speaker id and length scale.
    Its voices are fixed in its own code; for custom Piper voices the existing "Piper HTTP
    server" engine loads any voice file directly.
- **VoiceStudio TTS engine.** Speak with VoiceStudio (the open-source, local ElevenLabs
  alternative - voice cloning and voice design) through its OpenAI-compatible API
  (default port 3900). Your VoiceStudio voice profiles and installed engines (OmniVoice,
  VoxCPM2, CosyVoice, KittenTTS, IndexTTS2…) are listed once it's reachable; blank picks
  VoiceStudio's active engine and its default voice. Language and speed are passed through.
  An API key is only needed when VoiceStudio runs on another machine.
- **RVC voices for TTS.** Whatever the chosen TTS engine says can now be re-voiced with an
  RVC (Retrieval-based Voice Conversion) voice model before it plays - chatbox TTS,
  speech-to-text read-back and the test button alike. It uses an rvc-python server
  (`python -m rvc_python api -p 5050`; models in its `rvc_models` folder). Pick the model
  (listed from the server), pitch shift (±24 semitones), pitch method (rmvpe / harvest /
  crepe / pm), index rate and consonant protection under Text-to-Speech › RVC voice. Works
  with every engine, including the Windows built-in voice (rendered to audio first). If the
  RVC server is down, the normal voice plays and the card says why.
- **Two more TTS engines: gTTS and XTTS.**
  - **gTTS** (free, no key): the Google Translate voice the gTTS Python library uses, with
    its extras - a regional **accent** (British, Australian, Canadian, Indian, Irish, South
    African; Brazilian/European Portuguese, Mexican/Spain Spanish, French/Canadian French)
    and a **slow** speed. Long text is sent in 100-character pieces like gTTS does.
  - **XTTS v2** (self-hosted, voice cloning) through xtts-api-server (default port 8020):
    pick a speaker - a WAV in the server's speakers folder, listed automatically once the
    server is reachable - and one of its 17 languages. (The existing "Coqui TTS server"
    option only covers XTTS running inside Coqui's own tts-server.)
- **World and player counts for the chatbox.** The chatbox World line now shows how many
  people are in your instance (out of its capacity), how many joined and left since you
  arrived, and how many people are in the world across all its instances:
  `🌍 The Great Pug | 👥 5/32 | ↗3 ↘1 | 🌐 1,234 in world`. New tokens for status presets:
  `{players}` `{capacity}` `{joins}` `{leaves}` `{seen}` (different people seen) `{peak}`
  (most at once) `{worldtotal}`. Joins only count people who arrive after you - the ones
  already there when you join aren't counted - and the counts come from the VRChat log, so
  they're right even if KitsuNexus starts while you're already in a world. Capacity and the
  world total come from the VRChat API (refreshed every 5 minutes while you stay).
- **One User-Agent for the whole app:** `KitsuNexus/<version> (+https://github.com/NekoSuneProjects/KitsuNexus)`.
  Every main-process request that doesn't set its own now sends it - the KitsuNexus server
  (cloud sync, safety lists, Just B Club, avatar relay, Discord status), the avatar uploader,
  avatar search, the updater, lyrics/artwork, ToN downloads, tracking models and more - so
  servers can recognise and whitelist KitsuNexus. Previously most of these sent Node's
  default agent or ad-hoc ones (`KitsuNexus`, `KitsuNexus/1.0.0`, `KitsuNexus-Updater`).
  VRChat API requests keep their own agent with the contact email VRChat requires, and the
  few sites that only answer browser-like agents (Kick, TikTok, VRChat's blog, the ToN wiki)
  are unchanged.
- **Overlay › KitsuNexus safety alerts settings card.** Switches for the whole feature,
  IP grabbers, the lists, JBC tags and the centre-screen popup, plus a status line,
  "Test safety alert" and "Refresh lists". The lists and JBC tags talk only to
  kitsunexus.nekosunevr.co.uk; the device token is never sent to any other server.

### Changed
- **The VR overlay uses much less CPU** when "Use graphics card for tracking" is on (Face, Hands & Body tab): panels are copied on the graphics card instead of going through the processor. If your PC can't do that, it quietly uses the old way.
- **Saved API keys are hidden from the app's own page.** A key box shows dots for a saved key; type to
  replace it, or delete to remove it. Your saved keys keep working.
- **Current default AI models.** Several providers had switched off the model KitsuNexus used (Gemini,
  Groq, Cerebras, NVIDIA, SambaNova, Novita). Saved settings that still use one move to a current
  model and keep your key.
- **Faster start**: one more library loads only when it is needed.
- **OSC is received from this PC only by default.** Before, any device on your network could send
  OSC to the app. If an extra send target is another device (Quest, second PC), the network stays
  allowed automatically; otherwise choose it under "Accept OSC from".
- **Much smaller app.** The updater's build tools and other development files are no longer packed
  into the app (818 MB down to 140 MB for the main package in a local build), and the unused
  electron-store package is gone.
- **The friends sidebar is much faster with long friend lists**: friends off screen aren't drawn
  until you scroll to them.

### Removed
- **Two avatar databases**: avtr.zip's old address is gone and WorldBalancer refuses apps like this one.
- **GitHub Models** as an AI provider, because GitHub closed it. If you used it, the app switches to
  the free Pollinations provider.
- **LMNT and Hume voices.** Both services have shut down. If you used one, the app goes back to the
  Windows voice.

### Fixed
- **Wear (avatars) and other VRChat actions failing with a "not valid JSON" error.** The data was packed as JSON twice. This was the same for every action that sends data, such as invites, boops, status and profile changes, and group moderation.
- **Pages no longer stick out sideways in a small window** (Chatbox, OSC Apps, Face Hands & Body, Live, OAuth Accounts, Terrors).

- **Avatar tracking and the avatar parameter viewer get VRChat's OSC messages again.** Both listen in the app's
  background process, but the main window already had VRChat's port open and only one can, so they received
  nothing. The window now passes the messages on while one of them is listening.
- **Links are readable again**: links inside explanations were dark blue on a dark background. They now use your theme's colour.
- **Icons show up on the Light theme**: the sidebar icons and the Friends button on Home were white on a light background.
- **No more empty boxes on Windows 10**: a few headings, and the window line in the chatbox, used emoji that Windows 10 doesn't have.
- **Paused music no longer leaves its progress bar behind**: the chatbox showed "Not playing" followed by the paused song's bar and time.
- **The age next to VRChat News changes language right away**, not a minute later.
- **Hand frame took the wrong part of the picture.** On a widescreen VRChat window the top and bottom of what you framed were cut off, so QR codes couldn't be read and text went missing. It now follows the shape of the window, takes a little extra around QR codes, and shows a card when nothing could be captured.
- **Names are no longer translated.** With the app in another language, a song called "Settings" or a friend called "Music" could show up translated on the Home, Music and friends panels.
- KitsuNexus could crash while closing if a camera had just been used. It now waits a moment for the camera to close.
- Cloud Sync failed for big favourite lists and long world histories. They are now sent in small pieces.
- **Avatar search showed an error by default**, because avtrdb had moved to a new address.
- **After switching VRChat accounts**, notifications, groups and open pages of the first account could
  still show, and the second account asked VRChat about the first one's groups.
- **A page opened while another app had focus could stay blank.**
- **Clicking a name in your history could open a stranger's profile** when that player had renamed, or
  someone else had used the name. The exact person is now found by ID.
- **"Players met"** now lists each person once, even after a rename.
- **The History heatmap** only counted the newest 1,000 entries.
- **Favourite worlds and avatars past the first 100** were not shown.
- **Backups held only the newest 1,000 history entries.** They now hold all of them.
- **Friends missing from long lists.** When VRChat left out more than 60 friends, the rest never
  appeared. They are now added over the next refreshes.
- **VRChat news didn't load in the installed app.** The package that reads the feed was missing from
  installed builds, although it worked during development.
- **Jarvis SOS: clips too large for Discord are now sent.** Discord refuses files over 10 MB, so a
  smaller copy is sent (very long clips: only the last minutes). The full clip stays on your PC.
- **Discord login: another program or web page could log you in to someone else's session** while
  the login window was open. The login is now read only from that window itself.
- **Bluetooth heart rate: pairing with a PIN.** The box to type the PIN never appeared.
- **Hand frame: says why it used the whole screen** when VRChat's window couldn't be captured, and
  text reading no longer picks up stray letters at the frame's edge.
- **VR battery: devices without a battery showed "0%".**
- **Terrors of Nowhere: restoring a backup lost the round dates**, and restoring twice doubled the
  history.
- **Photo auto-upload: *Change key* did nothing.** It used `window.prompt`, which Electron doesn't
  support. It now uses the app's own dialog.
- **Home: the Friends quick button showed an empty box on Windows 10.** Its emoji is missing from
  Windows 10's font; the button now uses the app's icon.
- **Voice assistant ignored the chosen speech provider.** It always sent OpenAI-style requests, so Deepgram,
  ElevenLabs and Whisper ASR Webservice failed there while Desktop speech-to-text worked.
- **TTS: the Orpheus preset asked for MP3,** which Orpheus-FastAPI can't make. It now picks WAV.
- **Desktop HUD: tiles that could never show anything.** Status now says whether you are in a world, and
  the FPS tile stays hidden until something supplies a value.
- **Security: your VRChat login is only sent to VRChat.** Pictures are loaded with your VRChat login, and that login is now left out for every address that isn't VRChat's own.
- **Security: the main window no longer has access to Node.** A harmful name, bio or web reply that got into
  the page could have reached your files and programs. The page now gets only a fixed list of app functions,
  can't run inline code, and can't read saved VRChat logins.
- **Security: more VRChat and server text is escaped.** Platform, language, rank colours, favourite types and
  several counters were put into the page as they came.
- **Backup: *Export data* wrote logins and API keys in plain text.** Delete or protect backups made with an
  older version.
- **Links did nothing.** "Open on VRChat", profile links, group *Join* buttons and the guide links in Settings
  now open in your browser.
- **Custom background: choosing a picture did nothing,** and pictures with `#` or `?` in their name didn't show.
- **Friend log: switching VRChat accounts recorded everyone as unfriended.**
- **SOS clip: a failed Discord upload is now reported** instead of ignored.
- **VR panels went white or invisible after a few minutes.** SteamVR refuses
  `SetOverlayRaw` after about 200 calls per process (`VROverlayError_RequestFailed` for every
  size until the app reconnects). Frames now go through a D3D11 shared texture and
  `SetOverlayTexture` (`d3dTextures.js`, one texture per overlay, reused); the raw call is kept
  only as a fallback.
- **Hand frame read the wrong window.** `FindWindowW(null, 'VRChat')` could return a
  browser/taskbar proxy window titled "VRChat", so the frame cropped the desktop. VRChat is now
  found by its Unity window class, and the picture is taken from the VRChat window itself, so
  other windows on top of it no longer end up in the shot.
- **Translated text was cut off in the VR result card.** Hand-frame cards now wrap
  (up to 6 lines of translation plus 3 of the original), the VR card is taller, and the
  translation/AI text limit went from 120 to 500 characters.
- **Hand-frame translation read badly on dark or low-contrast signs.** OCR now gets an upscaled
  (up to 3×), greyscale, contrast-stretched picture, inverted when the text is light on dark.
- **Activity and Players VR panels were tiny and scrolled.** They are larger (0.55 m wide,
  at least 260 px tall, up to 460 px), Lyrics is 0.4 m, and scrollbars are hidden in VR.
  Panel widths you never changed follow the new defaults.
- **The old VR overlay could never have worked on a headset.** `openvrOverlay.js` asked for
  `IVROverlay_026` without the `FnTable:` prefix (which returns a C++ object, not the C
  function table) and then called the table's fields directly, but koffi 3 returns them as
  plain addresses ("is not a function"). Replaced by `openvrApi.js`; the old file is removed.
- **Whole PC (mouse cursor included) lagged while ShazamOSC or Desktop speech-to-text was
  on.** Both only use system audio, but `getDisplayMedia` asked for `video: true`, so Desktop
  Duplication captured the full screen at native refresh rate the whole time, keeping the
  GPU process busy and holding full-size frames in memory. The unused video track is now
  requested at 1 fps / 320×180 (`modules/integrations/osc/audioOnlyCapture.js`).
- **Jarvis instant-replay recorded the full desktop at native resolution and frame rate.**
  The SOS replay buffer now captures at most 1280×720 @ 15 fps with a fixed bitrate
  (1.5 Mbps video / 96 kbps audio). Tested on a 1080p screen: 1920×1080 @ 30 → 1280×720 @ 15,
  about 1490 → 695 kbps, so roughly half the buffer memory. System audio is still captured.
- **Christmas decorations kept animating while KitsuNexus was hidden in the tray.** The main
  window has `backgroundThrottling: false`, which also pins `document.hidden` to false, so the
  "pause snow while hidden" check never fired. main.js now sends `app:visibility` on
  hide/minimize/show/restore and every animation pauses while hidden. The fairy-light
  twinkle now animates opacity instead of a filter, and the sleigh moves with `transform`
  instead of `left`, so neither repaints the page every frame.
  While hidden, the page also clears its decoded image/resource cache (`webFrame.clearCache()`).
- **VR stutter from the SteamVR HUD overlay.** The overlay screenshotted the HUD, PNG-encoded
  it on the main process and made SteamVR reload it from disk (`SetOverlayFromFile`) every
  500 ms, even when nothing on the HUD had changed, and every reload re-uploads the texture
  inside the VR compositor. Frames are now pushed only after the off-screen HUD repaints, with
  a forced refresh every 10 s in case SteamVR restarts.
- **Desktop HUD checked the foreground window's process 7× a second.** `gameWindow.js` opened
  the focused process and allocated a 64 KB path buffer every 150 ms. It now looks the process
  up only when the foreground window changes and reuses one buffer: 257 µs → 2.5 µs per check.
- **Nightly packaging skips Discord RPC's unused native protocol helper.** Before
  rebuilding native dependencies, packaging removes only the optional register-scheme
  module: Discord RPC uses Electron's built-in protocol registration instead. This
  avoids node-gyp's incompatible tar stream API without downgrading the tar 8
  security fixes or disabling other native rebuilds. Nightly builds keep the 1.0.86
  base version and advance only the nightly attempt suffix, including failed runs.
- **CPU temperature stayed "not available" with LibreHardwareMonitor running.** Two causes:
  LibreHardwareMonitor 0.9.6 doesn't ask for admin by itself, so starting it normally ran it
  as a plain user and every CPU sensor read "N/A"; and its sensor list has no "Type" field,
  which KitsuNexus relied on. KitsuNexus now always starts it with admin (one Windows
  prompt, or none with the start-up task), reads both sensor list formats, and when it is
  running without admin the CPU temperature card says so and offers "Restart as admin".
- **No more long dashes (—) in the app's text.** Labels, hints, messages and placeholders now
  use a normal hyphen.
- **Security: node-tar advisories (18, incl. symlink escapes and PAX header injection).**
  `tar` is only used by the build tools (electron-builder / node-gyp), not by the app at
  runtime, but it is now forced to 8.0.5 (fixes ≥ 8.0.2) in both the app and updater
  lockfiles via `overrides`. tar 8 needs Node 22+, which the project already requires.
- **Security: glob advisory GHSA-c6wh-w8c3-cv3g (absolute `ignore` pattern bypassed when
  the path contains braces).** glob 7.2.3 came in only through build tools: electron-builder's
  `@electron/asar` 3.4.1 and electron-winstaller's `temp` → `rimraf` 2. glob 7 has no fixed
  release. Upgrading `@electron/asar` to 4.x was tried and rejected: with electron-builder
  26.18.1 it wrote a corrupt app.asar (file data 734 bytes away from where the header said).
  Instead, glob is overridden to ≥ 14.0.6 only under `@electron/asar` and electron-winstaller.
  That is safe because electron-builder never calls asar's glob-based `createPackage` (it uses
  `createPackageFromStreams`, `statFile` and `extractFile`), rimraf only calls glob for
  wildcard paths, and the Squirrel target isn't built. Both lockfiles now contain only glob
  14.0.9; `npm audit` reports 0 vulnerabilities.
- **Inventory stayed on "Log in on the VRChat tab" while logged in.** Opening any user profile
  cleared the selected tab on every `.mtab` button in the app - including Inventory's
  Icons/Emoji/Stickers/Prints and My Content's Avatars/Worlds - so opening Inventory afterwards
  threw before loading anything and left the placeholder text. The profile dialog now only
  touches its own tabs, and Inventory falls back to Icons if nothing is selected.
- **OCR translate read other apps on top of VRChat.** With "Only read inside the VRChat
  window" on, OCR still read any window lying over the game - Discord, a browser, KitsuNexus
  itself - and translated its text as if it were in VRChat. OCR captures the screen (window
  capture gives a black frame for DirectX games) and only blanked KitsuNexus windows that
  were always-on-top or focused. It now follows Windows' real window order: every visible
  window above VRChat is blanked before OCR reads the frame. Click-through overlays (such as
  KitsuNexus's own translation labels) are not, so they never hide the game.
- **CPU temperature never showed with current LibreHardwareMonitor.** KitsuNexus read it
  from LHM's WMI namespace, which LHM no longer provides (0.9.x). It now reads LHM's local web
  server first (`127.0.0.1:8085/data.json`, locale-safe), and still uses WMI for
  OpenHardwareMonitor and older LHM versions.
- **Free translation kept hitting "rate limited / free quota used up (429)".** Live OCR and
  speech-to-text could ask several times a second, and a rate-limited service was asked
  again every time. A service that answers 429 is now paused (30 s, doubling up to 10 min,
  or as long as it asks) while the next free service is used; when all are paused nothing
  is sent. Translation errors are also no longer printed as a full stack trace on every
  attempt - one short line per kind of error per minute.
- **OCR log spam** ("failed to load ./ita.special-words", "Image too small to scale!!",
  "Line cannot be recognized!!"): Tesseract's harmless internal warnings are no longer
  printed. Recognition is unchanged.
- **Unstyled search boxes.** The Screenshot Gallery, instance history, met players, feed and
  ToN search boxes (and Auto Launch's argument boxes) ignored the theme and showed as plain
  white boxes: they had no `type` attribute, and the theme only styled `type="text"`. They
  now have one, and the theme also styles inputs without a type, so new ones can't miss it.
- **"[DEP0040] The punycode module is deprecated" warning** on every Rich Presence start. It
  comes from discord-rpc's bundled node-fetch (discord-rpc is unmaintained); only that one
  warning code is now filtered, everything else still prints.
- **Much faster startup.** The main process spent about 5–6 seconds loading code before the
  window could open; it is now about 1.5 s. Libraries for optional features - discord.js
  (personal Discord bot, ~2.5 s), systeminformation (hardware/network stats, ~1 s),
  tiktok-live-connector (~1 s), Amazon Polly TTS and discord-rpc - now load only when that
  feature is actually started.
- **Settings are read from memory instead of disk.** electron-store (replaced by a small
  compatible store in `settings.js`) took ~0.5 s to load and re-read and re-parsed the whole
  `config.json` on every single settings read - about 4 ms each with a typical 130 KB file
  (it holds the friend snapshot), hundreds of times during startup and constantly in pollers.
  The file is now read once and written back shortly after changes (atomically) and on exit.
  Same file, format and keys, so all existing settings carry over; a damaged `config.json`
  is kept as a backup instead of stopping the app from starting.
- **VRChat logout failed** with "settings.delete is not a function" and left the saved
  VRChat login behind - the settings store had no delete. It does now.
- **Safety alerts no longer slow down startup.** The 1.0.86 IP-grabber scanner read four
  settings for every line of the VRChat log while it was being replayed at startup; old
  lines are now skipped before any settings are read.
- **ToN lifetime-stat CI fixture.** Replace the ignored local `ton_re/save2.txt` dependency with a tracked synthetic save fixture; retain end-to-end decoding and checksum assertions.

## [1.0.85] - 2026-12-01

### Added
- **A proper Christmas theme: Winter Wonderland (December 1–31).**
  The December theme was only a colour change. It now gets the same treatment as
  Halloween: gently falling snow over the whole window, twinkling fairy lights under
  the title bar, snow drifts on the sidebar and panels, a moonlit winter-night scene
  (aurora, snowy pines, a cabin with lit windows) on the event banner, Home and
  profile dialogs, a decorated tree with presents in the friends bar, a candy-cane
  highlight on the active tab, and Santa's sleigh crossing the sky now and then. The
  banner counts the sleeps to Christmas, says Merry Christmas on the day, then counts
  down to New Year. The snow can be switched off (Settings → Theme). It pauses while
  the window is hidden and is turned off for "reduce motion". Like Halloween,
  everything is scoped to the theme and disappears when December ends.
- **OCR translate reads only inside the VRChat window.**
  Screen translate captured the whole screen, so text from browsers, Discord or other
  apps next to VRChat was read and translated too. Each capture is now cropped to the
  VRChat window's game area (found with Win32 window lookups), and the read area
  (e.g. "bottom third") is taken inside that window. While VRChat is closed,
  minimized or on another monitor, nothing is read. The whole screen is still
  captured underneath, because Windows returns black frames when capturing a
  DirectX game window directly. "Only read inside the VRChat window" (on by default)
  turns this off.
- **Paired-desktop avatar switching from the website over WebSocket.**
  Enable avatar relay in Cloud Sync, then select a connected desktop and avatar ID
  under the website Dashboard's Devices tab. The desktop performs the VRChat API
  call and acknowledges the result; the backend never receives VRChat credentials.
  Requests are owner-scoped and session/CSRF protected, expire quickly, reject
  replays, and stop when pairing is revoked or the desktop opts out. The server
  and desktop changes must be deployed together.
- **Defer optional OCR and SQLite startup costs until use.**
  Tesseract is loaded when a local OCR worker is needed. History and Local Favorites
  open their WASM databases on activity or data access, with ordered buffered history
  writes, initialization deduplication and shutdown flushing. Passive empty reads
  on a new setup no longer open SQLite. Existing cached data still loads when read.
- **Friends sidebar favourite groups and online-count badge.**
  Favourite categories now include offline and website-only friends, with people
  in your instance shown first. The badge counts the full loaded list even while
  searching. Logout invalidates in-flight loads and cached favourite groups, and
  failed avatar images fall back to the logo without an error loop.
- **Possible lobby crash overlay when more than five players leave within one second.**
  Counts distinct, currently present players using live VRChat log timestamps,
  including bursts split across log polls. The priority warning appears centrally
  for 20 seconds, plays the disconnect sound once, and has a 30-second cooldown.
  Historical log replay, duplicate leave lines and your own instance exit do not
  trigger it. Overlay settings include a separate toggle and a test button. The
  wording says "possible" because mass departures do not prove a lobby crash.
- **Upload profile pictures, profile banners and owned avatar/world thumbnails without Unity.**
  The Profile Editor and My Content pages now have image pickers with a local PNG/JPEG
  preview and centred crop before Upload & apply. Uploads use the authenticated, paced
  VRChat SDK; ownership and account identity are checked again before applying, and
  a failed apply can retry the same uploaded file. Custom banners require VRC+.
  New image URLs refresh in the editor and profile dialogs.
- **Centre-screen alerts for VRChat staff and players on your block list.**
  With VRChat signed in, the current instance roster is checked by user ID against
  your block list and the account's `admin_moderator` tag. A separate click-through
  desktop notification stays for 20 seconds and plays the supplied VRChat disconnect
  MP3 once. Notices queue in order, skip departed players, and suppress duplicate
  joins and historical log entries. The Overlay tab includes an on/off switch and
  a notification/sound test. This cannot identify people who blocked you or staff
  whose account does not expose the staff tag.
  Staff use a separate "VRChat Staff joined" notice; blocked players use a
  "Blocked player joined" notice stating that the named player is on your block
  list. Players matching both receive two separate queued notifications.
- **One-click local build scripts for testing builds without GitHub Actions.**
  Double-click `build-portable.bat` to get just the portable `.exe`, or `build-windows.bat` for the
  installer, portable and zip together. On Linux, run `./build.sh` for the AppImage and `.tar.gz`
  (`./build.sh linux-dir` gives a quick unpacked folder). Each script installs dependencies on first
  run, builds the updater helper the same way CI does if it's missing, skips code signing, never
  publishes, and opens or prints the `dist` folder when it's done.
- **Option to leave an avatar's `*TrackingActive` menu toggles alone.**
  Face, Hands & Body → "Leave the avatar's *TrackingActive menu toggles alone". Some
  avatars (e.g. Echo FT) use `EyeTrackingActive` / `ExpressionTrackingActive` /
  `LipTrackingActive` as expression-menu toggles. KitsuNexus sent them as VRCFT
  status flags on every avatar load, which turned a toggle the user had switched off
  back on. With the option on they are never sent, not even "off" when tracking stops.
- **Custom proxy URL for TikTok TTS.**
  TikTok TTS relies on free community proxies that come and go. The TikTok row now
  has an optional proxy URL field that is tried first, with the built-in proxies as
  fallback. Only http(s) URLs are accepted.
- **My Content lists every avatar and world, not just the first page.**
  Own avatars (50 per page) and worlds (100 per page) are paged up to 2,000 items,
  stopping on a short page or a page VRChat repeats. If a later page fails, the
  pages already loaded are still shown with a note to refresh.
- **Favorited users who are no longer friends show their name.**
  The Favorites page now looks up favorited non-friends one by one in the background
  (at most 40 per visit, paced, cached for 15 min, misses cached for 6 h), then
  redraws, instead of leaving a raw `usr_…` ID. A slower earlier page load also can
  no longer overwrite a newer one.
- **VRChat settings backup and restore (VRChat Tools).**
  Backs up VRChat's local settings (graphics, audio, mic, comfort, menu options),
  which it keeps in the Windows registry under `HKCU\Software\VRChat\VRChat`, to a
  `.reg` file using Windows' own `reg.exe`, and restores them later. Restore refuses
  any file that touches another registry key or deletes keys, refuses while VRChat is
  running (it rewrites its settings on exit), and backs up the current settings first
  so a restore can be undone.
- **Customizable Home dashboards.**
  Home → ✎ Customize: show, hide and reorder the Home widgets, and keep several named
  dashboards to switch between. There are nine new live widgets: Now Playing, Heart
  Rate, PC, Network, Current World, Weather, Terrors of Nowhere, Discord Voice and
  Streams. They show the same live data as the chatbox and refresh only while Home is
  open.
- **VoxBoard: a voice-triggered soundboard (Tools).**
  Say a trigger phrase and its sound plays: a sound file on the output you choose
  (for example a virtual cable into VRChat), or a Soundpad sound. Speech is recognised
  offline with the same Whisper model as Speech-to-Text, downloaded the first time.
  Silent clips are skipped, phrases match whole words, longer phrases win over shorter
  ones inside them, and each sound has a cooldown.
- **Terrors of Nowhere lifetime stats without ToNSaveManager.**
  Deaths, rounds survived, stuns, damage and play time are now read from your newest
  save code. The save stores each value multiplied by a per-player key, wrapping at
  32 bits; multiplying by the key's modular inverse recovers the exact value, which
  an edited test save with round-number stats confirms. VRChat's log counters now
  fill the "this session" figures instead.
- **ToN save codes already in the VRChat log are backed up when the app starts.**
  The first read of a log used to skip them, so starting KitsuNexus partway through a
  session lost those backups. They are now added with their log time (no duplicates),
  and the newest one is decoded for achievements and stats.
- **Quick Launch: MIDI device per profile and window auto-layout.**
  Each profile can pick a MIDI input (VRChat's `--midi=<device>` launch option, with
  device suggestions). A new Window layout card tiles every open VRChat window in a
  grid on the screen you choose, either on demand or automatically once the windows
  from "Launch selected" have opened. VRChat has to run in a window, not exclusive
  fullscreen.
- **Opt-in accent colour (Settings → Theme).**
  Pick your own highlight colour for buttons, highlights and the ▶ launch button. It's
  off by default, so the shipped colours stay, and holiday themes still take over
  while they run.
- **About page credits co-authors and `@author` markers.**
  Besides GitHub contributors, About now lists people from `Co-Authored-By:` commit
  trailers (read from the GitHub commits API, so it works in installed builds) and
  from `// @author Name` comments in the code. AI assistants and bots are left out,
  and only names are shown. How to use both is documented in CONTRIBUTING.md.
- **Synced lyrics in the desktop HUD.**
  The HUD's lyrics widget now shows the line being sung, plus the next one, from
  LRCLIB (a free public lyrics database). Lyrics are only looked up while the widget
  is on, and only the track's artist, title and length are sent (see PRIVACY.md).
- **"Move HUD to this screen" (Overlay tab).** Places the desktop HUD on the monitor
  you choose. While attached to VRChat it keeps that spot relative to the game.
- **Live on-screen translation over VRChat chatboxes (OCR → "lens" overlay).** When someone's chatbox says "Hola", a **"Hello"** label appears right above that bubble, wherever it is on screen.
  - **How it works:** a transparent, click-through, always-on-top window draws the labels (`modules/vr/overlay/translateOverlay.*`). OCR now returns each line's and word's position, lines are grouped into chatbox bubbles (VRChat centres its lines), and each bubble is translated once.
  - **Screen mapping:** a screen capture maps onto its display. A window capture maps onto the real window rectangle, which comes from Windows (`GetWindowRect`) via the window handle in the capture source id.
  - **No feedback loops:**
    - the label window is excluded from capture, so OCR never reads it;
    - KitsuNexus' own on-top windows (HUD, widgets, the focused app window) are blanked out of each frame before OCR, so it never reads them back either. They're masked rather than hidden from capture, so OBS still sees them.
  - **New "Text style: Light text on dark (VRChat chatbox)" mode:**
    - keeps only bright, colourless pixels, which removes the scene, yellow nameplates and the grey player list;
    - drops stray edge characters (a light read as "©");
    - filters words by their own OCR confidence, and positions labels from word boxes, so junk next to the text can't shift the label.
  - **Results on real VRChat screenshots:**
    - "Hola" went from "i ) NI / Hola" in 15.7 s to a clean "Hola" → "Hello", labelled exactly over the bubble;
    - the Spotify chatbox went from 10 junk lines to the 2 real lines.
  - **New "Fast: English + Spanish" OCR mode** (the default): ~1–2 s per frame instead of ~3–10 s for all eight languages.
- **VRC+ gift and badge detection (gifts to you, gift drops, Hype Train, badges).** Built and checked against real gifts on 2026-11-27.
  - **Gifts to you, from the log (exact):** `Received Notification … of type: vrcplus, details: {{VRCPlusGift=True}}, message: "Salsa Shark has gifted you 1 months of VRC+!"` becomes a 🎁 HUD card "Salsa Shark gifted you · 1 month of VRC+", with the gifter's user id.
  - **New badges, from the log:** `type: badge`, e.g. "Supporter - Supports VRChat through VRC+" or "VRC+ Subscriber (2 Years)".
  - **Hype Train rewards, from the log:** e.g. "Claim your Frosty Ski Goggles + All Aboard Sticker from your inventory."
  - **Gift drops to others, from the screen:** VRChat doesn't log these, so the OCR overlay reads the banner (e.g. "Salsa Shark gifted VRC+ 🎁 1"), labels it 🎁 on screen and posts one HUD card per gift. "Has gifted you" banners are labelled but not alerted twice, since the log already reported them.
  - **Ignored:** the Hype Train HUD ("3/15 VRC+ gifts", "Less than 90 seconds left! Send a VRC+ Gift…"), VRChat's internal subscription check, the gifting promo notification, and `hypetrain/<instance>` refreshes (which happen on every world join).
  - **Two OCR fixes found on a real gift screenshot:**
    - Tesseract joined the Hype Train counter and the gift banner into one line because they share a row. Lines are now split at wide gaps between words.
    - The banner's avatar icon was read as "Lo)". Short icon fragments at line edges are now trimmed.
    - Both banners now read and label correctly (2 s).
- **Auto-translate OCR and Desktop Speech-to-Text onto the desktop / VR overlay.** Text on screen, or speech in any language, is detected and translated into the language you pick ("Translate into", per feature). Text that's already in your language is skipped.
  - Translations appear on the HUD as 🌐 cards like "Screen · ES → EN" or "Speech · FR → EN", and can still go to the chatbox.
  - Checked end to end in the app: Spanish and French text drawn on screen was read by OCR, auto-detected and translated into English, English was skipped, and all of it showed on the desktop HUD. OCR reads take ~0.3–1.2 s after the first-time language download.
  - **OCR reading modes** that read several languages at once: Auto Latin (EN/ES/FR/DE/IT/PT/NL/PL), Latin + Cyrillic (adds RU/UK) and Asian (EN/JA/ZH/KO). A single language is still available for the best accuracy.
  - **OCR Read area:** whole screen, bottom third (subtitles), bottom half, centre or top half.
  - **Less OCR noise:** low-confidence lines and stray characters are dropped, and near-identical re-reads aren't translated twice.
- **Translator providers grouped by cost, with more of them:**
  - **Free, no key:** Google Translate (free endpoint, detects the language), MyMemory and NekoSuneVR LibreTranslate.
  - **Free tier:** DeepL (the free/Pro host is detected from the key), Microsoft Translator (Azure F0, 2M chars/month, with a region field), Google Cloud, and **AI translation**, which uses any provider from the AI tab, including the free ones.
  - **Paid:** LibreTranslate.com.
  - **Self-hosted:** LibreTranslate and Lingva.
  - Every provider reports the detected language. Results are cached, and free providers fall back to each other on rate limits.
- **Offline language detection** (`modules/ai/langDetect.js`). It recognises Japanese, Chinese, Korean, Cyrillic (Russian vs Ukrainian), Arabic, Hebrew, Thai, Hindi and Greek scripts, plus common words in Spanish, French, German, Italian, Portuguese, Dutch, Polish and English. That lets "already in your language" be decided without a network request; Google's free endpoint rate-limits after short bursts.
- **TikTok TTS: 73 voices instead of 12,** every one checked to return audio (an unknown voice id is refused, so the check is real). The set covers:
  - English US / UK / AU voices;
  - characters: Ghostface, C-3PO, Stitch, Chewbacca, Deadpool, Grinch, Madame Leota, Pirate, Magician…;
  - narrators: Story Teller, Wacky, Peaceful, Serious, Lord Cringe…;
  - 12 singing voices;
  - French, German, Spanish, Portuguese, Indonesian, Japanese, Korean and Italian voices.
- **StreamElements TTS (the classic "Brian" streamer voice).** All 206 voices (Amazon Polly, Google and Azure) are loaded live from StreamElements' public voice list into the Voice box.
  - New text now needs the JWT token from a free StreamElements account, sent as a Bearer token. Without one, StreamElements answers 401 "No API key was found".
  - Only audio StreamElements' CDN already has cached still plays without a key. For "hello", that's 6 of 206 voices: Brian, Emma, Joanna, Hans, Jakub and Ewa, all Cloudflare cache hits about 101 days old. So without a token the app tries anonymously first and explains the token when it's refused.
  - The Voice box shows each voice's name (e.g. "Маша (Masha)" for `ru-RU-Wavenet-A`), matching the StreamElements dashboard's list. That list has 205 voices: the same as the API's 206, minus Brian, which the dashboard no longer shows.
  - Not yet exercised with a real token.
- **TTS engines are grouped by cost:** Free — no key (3), Free tier — free account / key (7), Free trial / starter credits (9), Paid (3), and Self-hosted — free (7).

### Changed
- **The Terrors of Nowhere connection card moved from Stats to the Terrors page.**
  Turning ToN on and using it now happen on the same page, at the top of the Terrors
  tool cards.
- **Param Lab and Avatar Scaling moved from Tools to OSC Apps.**
  Both send OSC to VRChat, so they now sit with the other OSC tools.
- **Sidebar group headings can now be translated.**
  Added `navGroup.*` keys and the missing `nav.home`, `nav.quicklaunch`,
  `nav.favorites`, `nav.feed`, `nav.ai` and `nav.facetracking` keys to `en.json`.
  They are translated for 20 widely used languages (German, Japanese, Spanish,
  French, Russian, Polish, Dutch, Korean, Chinese, Portuguese, Italian, Turkish,
  Ukrainian, Swedish, Arabic, Hindi, Indonesian, Vietnamese, Thai and Czech); the
  other languages show them in English for now.
- **More auto-start options in Settings → 🚀 Startup, and you can see what started.**
  - **New options:** 💬 Chatbox (status rotation), 🖥 Desktop HUD, 🎙 Voice assistant (Jarvis), 🎧 Desktop Speech-to-Text, 🔎 OCR screen translate, and 🚀 Configured Start apps (companion apps, and VRChat if ticked).
  - **Startup delay:** an optional wait (0–120 s) before auto-starting, so with "Launch on system login" the network and VRChat are ready first.
  - **Status line:** shows what really started and what didn't, with the reason (e.g. "Voice assistant (No cloud speech-to-text API key is set…)", "Kick (not set up)"). Features that report a failure without throwing (the assistant and Speech-to-Text stay "not listening") are checked after starting, so nothing is falsely shown as started.
  - **Kick** no longer tries to connect with an empty channel name.
  - Weather, Auto-AFK, the OSC avatar clock and screenshot metadata already remember their own on/off; the card now says so.
  - The VR overlay is left out until it's tested in VR.
  - Checked in the app: Chatbox, Desktop HUD, component stats, Speech-to-Text and OCR all started by themselves on launch.
- **Desktop HUD and VR Overlay moved to the Overlay tab.** They used to sit in the Stats tab. Now all the overlays (KitsuNexus Desktop HUD, VR Overlay and OBS Overlay) are together under **Integrations → Overlay**. VR gear battery and the other readings stay in Stats.

### Fixed
- **Favourite groups in the friends bar showed offline friends.**
  Since favourite groups were added, every favourite went into its group whatever
  their status, so the groups filled up with offline people. Favourite groups now
  list only friends who are online (in a world or on the website); offline
  favourites go to the Offline section with everyone else.
- **The chatbox "World" line and `{world}` token were always empty.**
  Nothing ever passed the current world name to the chatbox, so both stayed blank
  even when enabled. They now show the world you're in.
- **Linux: startup no longer aborts at the tray icon.**
  `createTray()` loaded `assets/icon.ico`, which Electron can't load outside Windows,
  so `new Tray()` threw and the rest of startup (world tracker, Discord, history…)
  never ran. Other platforms now use the PNG app icon. If no tray is available at
  all, startup continues, "start minimized to tray" is ignored and minimize stays a
  normal minimize, so the window can't become unreachable.
- **A saved sidebar order no longer puts buttons under the wrong headings.**
  The restore refilled button slots across the whole sidebar while the headings
  stayed put. Drag-reorder now only moves a button within its own heading's group,
  and the saved order is applied inside each group. Older scrambled saves are
  repaired automatically, and future regrouping always wins.
- **VR overlay: stopping it while it's still starting now cancels the start.**
  A `stop()` during `start()`'s SteamVR wait used to be undone when the start
  finished and set the overlay running anyway. A generation counter now cancels that
  start and tears down what it created, without touching a newer start.
- **Avatar Locker no longer overflows the center pane at mid window widths.**
  Its two columns needed ~676px side by side but only stacked below an 820px window.
  They now wrap when the pane is too narrow.
- **Release notes and Discord announcements list the Linux `.tar.gz` downloads.**
  Linux builds produce `.AppImage` and `.tar.gz`. The notes said `.deb`, and the
  Discord download list had no label for the tarballs, so it left them out.
- **Two timing-sensitive tests no longer fail under full-suite load.**
  The updater handshake test waits up to 20 s for the helper and returns as soon as
  the file appears. The pacing test now checks a 200 ms floor per gap plus the total
  span, because its timestamps are taken a few async steps after dispatch.
- **Profile editing uses the current profile endpoint and preserves empty link lists.**
  Bio and bio links now save through `/profile/:id`, while status, status text and
  pronouns use `/users/:id`. Reload clears old links and invalidates previously loaded
  form state before fetching, and saves reject a changed account. My Content also
  ignores responses from an older tab selection so a slow request cannot replace
  the currently selected list. Finishing an image upload also preserves a content
  tab selected while the upload was completing.
- **Sidebar buttons ended up in the wrong categories** (Feed and Face, Hands & Body at the bottom of "General", Terrors outside "Games").
  - **Cause:** a custom sidebar order saved before those buttons existed didn't include them, so they were sorted to the very end. The category labels stay fixed while buttons fill the slots in order, so every missing button also pushed the buttons after it into the next category.
  - **Fix:** new buttons are now placed right after their default neighbour, the repaired order is saved, and buttons that no longer exist are dropped (`modules/ui/sidebarOrder.js`).
  - Checked with a real saved order: Feed is back in Avatars & Media, Face, Hands & Body in Tools, and Terrors in Games, with the user's own custom ordering kept.
- **OCR Screen Translate never worked.**
  - Tesseract crashed on start ("worker script … must be an absolute path … Received file:///…"). In Electron's renderer, tesseract.js sees `document`, treats the page as a browser and turns its worker path into a `file://` URL, but Electron's `require` loads its Node worker code, which refuses URLs.
  - OCR now runs in the main process (`modules/integrations/osc/ocr/ocrEngine.js`) as plain Node, which also keeps heavy recognition off the UI thread.
  - Tesseract silently failed to cache its language data, because it doesn't create the cache folder, so it re-downloaded about 29 MB on every start. The data is now kept in `userData/tesseract`.
- **MyMemory with "Auto-detect" showed an error as the translation** ("'AUTO' IS AN INVALID SOURCE LANGUAGE"). MyMemory can't auto-detect, so the language is now detected first.
- **New setups default to Google's free translation endpoint**, and the free services fall back to each other when one is rate-limited or down.

### Removed
- **Unused `discordRpc.js` module.** Nothing required it; `discord.js` is the live
  Rich Presence module.
- **Dead ToN save decode/diff/unlock-preview code.** The panel was removed from the
  page earlier, but its renderer handlers and the `ton:saveDecode` / `ton:saveDiff`
  IPC were left behind. Pasting a save code still decodes and applies achievements.
- **NekoSuneVR Ollama (AI) and NekoSuneVR LibreTranslate (Translator).** Both servers have been taken down, so they're gone from the AI and Translator provider lists.
  - **Saved settings migrate automatically on startup:**
    - anything still on NekoSuneVR Ollama (IntelliChat, Jarvis's own provider, Jarvis's backup) moves to **Pollinations.ai**, which is free with no key;
    - the Translator moves to **Google Translate (free)**;
    - a LibreTranslate entry pointing at someone's own server is kept, as "LibreTranslate (self-hosted)".
  - **Jarvis's no-configuration fallback** is now Pollinations → OVHcloud, both free and keyless.
  - **The HUD's Quick Chat "Translate" button** was hard-wired to the NekoSuneVR LibreTranslate, so it was failing. It now uses the Translator settings, which default to Google free.
  - Checked in the app with old-style settings seeded: everything migrated, Jarvis answered through Pollinations, and translation worked.
- **TikTok TTS was broken: all three community proxies had died.** Checked 2026-11-27:
  - `tiktok-tts.weilnet.workers.dev` now only redirects (307), because the service moved to `ottsy.weilbyte.dev`, which is now used first.
  - The `printmechanical…` worker now needs a TikTok session id (500), and `gesserit.co` is gone (404). Both were dropped.
  - A proxy's "voice unavailable" answer is now reported instead of being treated as missing audio.

## [1.0.84] - 2026-11-27

### Added
- **Even more AI options: 55 providers, including gateways / proxies and more self-hosted servers.**
  - **Free, no key:** Pollinations.ai and OVHcloud AI Endpoints. Both were checked live without a key. When nothing is configured, Jarvis now falls back through NekoSuneVR Ollama → Pollinations → OVH.
  - **Free with a free key (21):** adds LLM7.io, Z.ai GLM Flash, Zhipu BigModel, SiliconFlow, Chutes, Scaleway, Alibaba Qwen/DashScope, Nebius, Hyperbolic and Novita.
  - **New "Gateways / proxies" group:** OmniRoute (`localhost:20128/v1`; routes to many free providers with auto-fallback), LiteLLM proxy, Portkey AI Gateway, One API / New API, Open WebUI's API, AnythingLLM and Cloudflare AI Gateway.
  - **Self-hosted, on your PC (15):** adds text-generation-webui, TabbyAPI, SGLang, Aphrodite, GPT4All, llamafile, Xinference and Hugging Face TGI.
  - **Paid:** adds Moonshot (Kimi) and Azure OpenAI.
  - Any `YOUR_…` placeholder left in a base URL now gives a clear "replace this" error.
- **Many more TTS engines (28 in total):**
  - **Free tier:** Google Gemini TTS (free key; its raw audio is wrapped as WAV) and Unreal Speech (free monthly allowance).
  - **Paid:** Cartesia Sonic, Fish Audio, LMNT, Speechify, Hume Octave and Murf AI.
  - **Self-hosted:** Coqui TTS server (XTTS / VITS), Piper HTTP server and MaryTTS.
  - **OpenAI-compatible engine presets:** Kokoro-FastAPI, Orpheus-FastAPI, Chatterbox TTS API, AllTalk, Speaches, openedai-speech, LocalAI, Groq and OpenAI, one click each.
  - The new cloud engines' settings rows are generated from one spec instead of hand-written markup.
- **Many more AI providers, with free ones marked, for IntelliChat and Jarvis (AI tab).** There are 27 providers in all (new catalog: `modules/ai/aiProviders.js`), grouped by cost:
  - **Free, no key:** NekoSuneVR Ollama.
  - **Free with a free account key:** OpenRouter (default model `openrouter/free`, OpenRouter's router that picks a working free model; 13 free models listed live), Google Gemini, Groq, Cerebras, Mistral, GitHub Models, Hugging Face, NVIDIA NIM, SambaNova, Cloudflare Workers AI and Cohere.
  - **On your own PC:** Ollama, LM Studio, Jan, KoboldCpp, llama.cpp, LocalAI, vLLM and LiteLLM.
  - **Paid:** OpenAI, Anthropic, xAI, DeepSeek, Together, Fireworks and Perplexity.
  - **Each picker adds:**
    - a "Get a free key ↗" link;
    - **Load models**, listing what the key can use, free models first and marked ★, with a **Free models only** filter;
    - **Test**, which shows a plain reason when it fails ("API key rejected", "rate limited / free quota used up", "nothing is running at that address"…).
- **Jarvis can use its own AI provider and a backup provider.** "Same as IntelliChat" or its own provider. An optional backup is tried automatically when the first fails, which helps when a free tier hits its rate limit.
- **More TTS engines (used by Jarvis and every TTS feature):**
  - **Google Translate voice:** free, no key, 21 languages and accents; longer text is split and joined.
  - **OpenAI-compatible TTS:** any `/audio/speech` server, including Groq's free tier, Kokoro-FastAPI (free, local, natural voices), LocalAI, Speaches and openedai-speech.
  - ElevenLabs and Deepgram are now labelled with their free tier and credit.
  - Not added: StreamElements (its speech API now needs authentication), and Microsoft Edge's free voices (only usable by impersonating the Edge browser).
- **Screenshot Gallery (Tools → Screenshot Gallery).** Browse your VRChat photos with the world, players, author and time stored inside them, newest first, and search by world or player name.
  - **Click a photo** for its full player list, with Open, Show in folder and World page buttons.
  - **Three metadata sources are read:** the KitsuNexus/VRCX `Description` JSON (players + full instance), VRChat's own XMP (`vrc:WorldID` / `WorldDisplayName` / `AuthorID`), and the file name (all three layouts VRChat has used).
  - **Fast and non-blocking:** reading never freezes the app. It reads the header chunks and the file's tail instead of every image-data chunk, sorts by file-name time instead of a `stat` per file, and keeps a persistent cache (`screenshot-meta-cache.json`).
  - **Measured on a 1,647-photo library:**
    - first page: ~0.1 s;
    - first full search: ~1.3 s with a warm disk;
    - after a restart: ~0.2 s from the cache.
  - **Thumbnails** come from Windows' thumbnail API and load only as photos scroll into view. Open and thumbnail requests are refused for any path outside the VRChat photos folder.
- **Friend alerts (Feed tab).** Get a notification when chosen friends come online or start joining the instance you're in.
  - **Where alerts show:** a Windows toast (when the app isn't focused), an in-app toast, and a ★ card on the desktop/VR HUD.
  - **Matching:** friends are matched by display name or `usr_` id, so renamed friends still match.
  - **Repeats:** each friend alerts at most once a minute per kind.
- **"Route to VRChat mic" for TTS.** Windows can't feed one app's audio into another app's microphone without a virtual audio driver, and KitsuNexus still never installs one. If one is installed, the TTS card now does the rest:
  - **Detects** VB-CABLE, VoiceMeeter, Hi-Fi Cable and Virtual Audio Cable devices, selects the cable, and names the exact device to pick as the microphone in VRChat.
  - **"Also play on my speakers"** plays a monitor copy so you can still hear your TTS.
  - **Warns** when the Windows SAPI engine is chosen, since it plays through Windows directly and can't be routed.

### Changed
- **Assistant web search now defaults to NekoSune Search (`https://search.nekosunevr.co.uk/api/search`).** It replaces the old `searxng.nekosunevr.co.uk` instance, which now only redirects, and returns SearXNG-compatible JSON.
  - Configs still on the old default move over automatically, both in Settings and at search time.
  - The endpoint field now accepts any of these forms:
    - a bare SearXNG instance URL (`/search` is added, as before)
    - a URL already ending in `/search` or `/api/search`
    - a full pasted example URL with `?format=json&q=…` (the query is dropped)
  - The dropdown label is now "NekoSune Search / SearXNG".

### Fixed
- **Changing the AI provider didn't reach Jarvis.** The assistant copied the AI settings only when its own settings were saved, so a provider change kept using the old one until a Jarvis setting changed. The AI config is now read on every request. With nothing configured at all, it falls back to the free NekoSuneVR Ollama.
- **Hardware info (CPU / GPU / network) fixed.**
  - **GPU load looked frozen.** All GPU data came from `si.graphics()` (WMI + PowerShell), which was so slow it only ran every 6th tick, about every 30 s at the default 5 s interval. NVIDIA GPUs are now read with `nvidia-smi` on every tick (~0.3 s, exact load, temperature and VRAM; the busiest GPU is used on multi-GPU PCs). Other GPUs (AMD / Intel) use Windows' own GPU-engine counters, the same numbers Task Manager shows, read in the background. Slow WMI probes never delay a tick now.
  - **CPU temperature was always 0.** Windows doesn't give normal apps the CPU temperature, so it now comes from the board when available, or from LibreHardwareMonitor / OpenHardwareMonitor when running (picked up within 5 minutes of starting one). Otherwise it's shown as unknown, with a hint, instead of "0°C". The `{cputemp}` / `{gputemp}` chatbox tokens are blank when unknown instead of "0".
  - **Network up/down was stuck at 0 Mbps on PCs with a VPN or virtual adapter.** The "default" interface was used, and on many gaming PCs that's Radmin VPN, Tailscale, ZeroTier, Hamachi, VMware or Hyper-V vEthernet, which carries no traffic. All real adapters are now measured, the busiest one is reported, and VPN / virtual adapters are skipped.
  - The stats readout now shows CPU and GPU names, GPU temperature and VRAM. New chatbox tokens `{cpuname}`, `{gpuname}`, `{vram}`, `{vramtotal}`, and the stats line also shows GPU temperature.
  - CPU load (checked against Windows' `% Processor Time` over the same windows) was already accurate.
- **Screenshot metadata never worked for current VRChat, and rewrote photos in a loop where it did.**
  - **Month folders were never matched.** VRChat saves into month folders, so the folder watcher reported `2026-11\VRChat_….png`, and the `^VRChat_` check never matched it.
  - **Endless rewrites:** for files it did catch, writing the metadata fired the watcher again. The photo was rewritten every ~2.5 s for as long as the app ran (reproduced: 6 rewrites in 16 s), each time with whoever was in the instance *now*.
  - **VRCX's metadata was overwritten:** any existing `Description` was replaced, so with VRCX running the two apps overwrote each other.
  - **Fixed:** each new screenshot is now processed once, and a file that already has metadata is left alone. Writes go to a temp file that's then swapped in. A file VRChat is still writing is retried. Photo Relay falls back to the file's existing metadata.
- **History "Import VRCX" rewritten against VRCX's current schema.**
  - It used to report success with 0 events for a file that wasn't a database. Now it checks the file first.
  - It read a `gamelog_friend` table VRCX doesn't have, so friend history never imported. It now reads the per-user `usr…_friend_log_history` tables: friend added/removed, name changes ("Old → New") and trust changes.
  - Join/leave rows get their world name from `gamelog_location`.
  - Re-imports, and events KitsuNexus already logged live (within ±5 s), are skipped instead of duplicated.
  - The 8,000-event history cap is applied straight away. A big import used to look successful and then mostly vanish on the next start. The result now says how many were kept, already present, or over the limit.
  - Checked on a real 134 MB VRCX database: 4,712 imported, 2,117 already logged live, and a re-import adds 0.
- **Past times (history lists, ToN saves, notifications, Cloud Sync "last synced", logs, HUD history) now use the corrected clock.** They were still formatted with the bundled 2025 tz rules, so anything after 2026-11-01 showed an hour off for BC, Alberta, NWT and Manitoba. 23 renderer displays now go through `clockSync`, which also caches its formatters for long lists.
- **A crash or power cut while saving could wipe all instance history, players met, local favorites or ranks.** The sql.js databases were written with `fs.writeFileSync` straight over the live file, every few seconds while in an instance. A half-written file then failed to open, the app silently started an empty database, and the next save overwrote the damaged file for good. The new `modules/diagnostics/dbFile.js` changes both halves:
  - **Saving:** writes `<file>.tmp`, then swaps it in and keeps the previous good copy as `.bak`.
  - **Loading:** checks the file really opens. If it doesn't, the app falls back to `.bak`; if that fails too, the damaged file is renamed `.corrupt-<time>` and kept, never overwritten.
  - Checked against a copy of a real 2.3 MB history DB: it loads the same and saves in ~30 ms.
- **The chatbox went completely blank when one line was longer than 144 characters.** The multi-line composer stopped at the first line that didn't fit. A long song title plus progress bar in the first (Now Playing) line therefore produced an empty message: nothing was sent, and the stats, heart-rate and clock lines vanished too. Lines are now fitted to the cap. Short lines stay whole and only the longest are shortened with "…", so every line stays visible.
- **Half emojis ("�") at the end of chatbox messages.** Chatbox text was cut with a plain `.slice(0, 144)` in several places (manual messages, QR, Shazam, OCR/STT translation, IntelliChat), which can split an emoji in half. The central OSC chatbox send now caps safely and drops any lone half emoji.
- **Cloud Sync pairing kept polling forever after a second "Connect…" click.** The button is re-enabled while waiting for the code. A second click started a new 3-second poll loop and orphaned the first, because each loop cleared the shared timer variable instead of itself, so the old loop ran for the rest of the session. A new Connect now stops the old loop, each loop stops only itself, and overlapping polls are skipped.
- **Duplicate loops from quick repeated starts.**
  - **TikTok:** a second connect while the first `connect()` was still pending let the first one start an orphaned 30-second room-info poll. It now has a generation guard.
  - **SteamVR overlay:** a double click or auto-start plus click could create two overlays and two capture loops, because `running` was only set after the awaits. It now has a `starting` guard.
  - **GMANS heart-rate:** the retrigger timer is now cleared before it's restarted.
- **Still shown "in" the last world after closing or crashing VRChat.** VRChat logs `VRCApplication: HandleApplicationQuit` when it closes and never writes an `OnLeftRoom`, and a crash logs nothing at all. So the last world, instance and players stayed current in:
  - Discord presence, the chatbox world line and Radar;
  - the app on startup, whenever the newest log was from a session that had already ended;
  - instance history, where the visit stayed open until the next session's first join (overnight "visits").

  The quit line now counts as leaving the world. If VRChat.exe isn't running, the log has been quiet for over a minute and the app still thinks you're in a world, the visit ends at the log's last write time. That process check runs at most every 30 seconds.
- **World/instance could be blanked mid-session by exception stack traces.** `OnLeftRoom`, `OnPlayerJoined/Left`, `Joining wrld_` and `Joining or Creating Room` were matched anywhere in a log line. VRChat's Udon exception traces contain lines like `at ÎÍÌ….OnLeftRoom () [0x00000]`, and any world's debug output could match too. These patterns now need VRChat's own `[Behaviour] ` prefix.
- **Own VRChat user never detected (empty profile link), and ToN counted everyone's stuns as yours.** Current VRChat builds no longer log `User Authenticated: Name (usr_…)`. They log `[Authentication - …] Preforming post login checks for Name (usr_…)` instead.
  - `vrchatWorld.js` now reads both formats.
  - So does `tonLogReader.js`. It had an empty display name, so every player's "X landed a stun!" counted toward your stun stats.
- **Clocks were an hour off after the 2026-11-01 clock change in Canada (BC, Alberta, NWT, Manitoba).** Electron 42 and Node bundle their own timezone database (IANA tzdata 2025c) inside ICU. It predates the 2026 laws that put British Columbia on permanent UTC−7, Alberta and the NWT on UTC−6, and Manitoba plus northwestern Ontario on UTC−5, and that cancelled Cuba's 2026 fall-back. So on 2026-11-01 the app "fell back" an hour that the real clocks didn't. Windows gets these updates through Windows Update, but Chromium uses its own copy.
  - Added `modules/time/clockSync.js`, which every clock now reads from: the OSC avatar clock (`OSCClock/*`, `VRCOSC/Clock/*`, `DateTime*`), chatbox `{time}`/`{date}` and the clock line, the rail clock, the HUD clock and alert times, AFK "since {time}", Jarvis "what time is it (in …)", and the history heatmap.
  - Local time now follows the UTC offset Windows itself reports, so it matches the taskbar clock. The main process (`modules/time/osClock.js`) asks Windows every 5 minutes and again after sleep/resume and unlock, then pushes the answer to every window.
  - Named zones (e.g. "time in Vancouver") get the IANA 2026b–2026f rule changes applied on top of the bundled data. The fix switches itself off once Electron ships tzdata that already includes them.
  - Settings now has a **Clock & timezone** card. It shows the time and offset in use and where they come from, has a "Re-sync with Windows" button, and takes an optional manual timezone override.
  - Jarvis now also recognises BC, Saskatchewan, Yukon, the NWT, New Brunswick, PEI and Cuba by name.

## [1.0.83] - 2026-11-26

### Added
- **Kinect v1 (Xbox 360 Kinect / Kinect for Windows v1) as the body source, for desktop body tracking and VR FBT.** Face, Hands & Body → Body tracking → "Body from: Webcam / Kinect".
  - **Why use it:** the Kinect's depth skeleton (20 joints) doesn't need to see your face, and copes with distance and the dark. It feeds the same pipeline as the webcam pose model: VR OSC trackers for full-body IK, desktop `BT/…` parameters, lying detection and jump. Face and hands stay on the webcam.
  - **How it runs:** the Kinect v1 isn't a UVC webcam. KitsuNexus ships `KinectBridge.cs` and compiles it on the user's PC with Windows' own .NET Framework 4 `csc.exe`, against their installed Kinect for Windows Runtime/SDK 1.8 (`Microsoft.Kinect.dll`). Nothing is downloaded and no Microsoft binary is shipped. The bridge streams one JSON line per skeleton frame; `kinectToPose()` maps the 20 joints to the 33-point MediaPipe layout.
  - **Seen vs. guessed:** inferred (guessed) joints count as not seen, like off-picture webcam guesses.
  - **Seated mode:** Kinect seated mode is an option for sitting at a desk.
  - **Plain-language status:** the tab shows the Kinect's status, e.g. "no power — plug in its power adapter" for the Xbox 360 Kinect without its mains adapter.
  - **Checked on a real Xbox 360 Kinect:** builds and runs, streaming skeleton frames at ~22 fps after ~10 s start-up.
- **Lying down follows you.** When the torso is more than 62° from vertical, the app sends `BT/Lying` = 1 plus how the body lies: `BT/LiePitch` (−1 on the back, +1 face down) and `BT/LieRoll` (±0.5 on a side). Limbs go straight while lying. With the hips under a blanket, the torso direction comes from shoulders→ears. The Unity tool adds a lying branch to the `[KN] Body Pose` state that rotates the body that way and sets its height per pose, so the lowest bone rests just above the floor. This replaces the earlier "not detected while lying" behaviour.
- **Head turn / nod / tilt on the avatar.** The app already sends the face tracker's head rotation as VRCFaceTracking `v2/Head/Yaw|Pitch|Roll`, but avatars without those parameters (for example Echo FT) ignored it, and on Desktop VRChat drives the head from mouse look. The Unity tool now adds `KN/v2/Head/Yaw|Pitch|Roll` (matched by the existing `v2/Head/…` sending, no app change) and drives neck + head muscles in the `[KN] Body` layer, solved per rig from the head bone's real rotation. Tracking Control head is set to Animation while body tracking is on. Eye and jaw muscles are left alone.
- **Forward bend while sitting with the hips out of view.** This comes from the shoulders→ears line against your most upright recent posture, so nodding (which barely moves the ears) isn't read as a bend.
- **Upper-arm twist (`BT/LeftUpperArmTwist` / `BT/RightUpperArmTwist`) so a raised hand goes up.** Raising your hand with the elbow out rolls the upper arm outward. Without that roll, the avatar's elbow bent the forearm forward instead of up.
  - **App side:** measures which way the bent forearm points around the upper arm (0 forward, +1 up, −1 down; 0 for a straight arm).
  - **Unity tool:** drives "Arm Twist In-Out", solved per rig with the elbow held at 90°. Avatars need Setup re-run and a re-upload to get it.
- **Jump in VRChat when you jump (Face, Hands & Body → Body tracking).** When the camera sees you jump, KitsuNexus presses VRChat's own Jump button over OSC (`/input/Jump` 1, then 0 after 150 ms), so your avatar really jumps in-game. It works on Desktop and in VR, with any avatar and no Unity changes.
  - **How it detects a jump:** MediaPipe's 3D points are centred on the hips, so they can't show you leaving the ground. Detection uses the camera-image positions instead, measured in your own torso length, so distance to the camera doesn't matter. It fires when your hips and both feet rise together above your learned standing position while your torso stays the same size.
  - **What it ignores:** standing up from a crouch (feet don't move), stepping back from the camera (torso shrinks), and feet out of view. It also never fires while lying down.
  - **Settings:** one press per jump, re-armed after landing, with a 0.7 s cooldown. Sensitivity is Low / Medium / High. Off by default, since a false trigger makes you jump in-game. The body status line shows a jump counter.
- **Unity avatar setup tool for desktop hand & body tracking (`unity/KitsuNexusTracking/`).** Until now the `HT/…` hand and `BT/…` body parameters did nothing unless you built your own animator. This matters most on Desktop, because VRChat ignores OSC trackers there. The new Editor window (**Tools → KitsuNexus → Hand & Body Tracking Setup**) builds that animator for you:
  - **Hands:** a Gesture-layer direct blend tree per hand, driven by finger curl and spread and gated on `HT/<Side>Detected`. Your normal gestures come back whenever the camera loses that hand.
  - **Body:** an Action-layer direct blend tree driven by leg, arm and spine-twist values, gated on `BT/Detected`. It sets VRC Tracking Control to Animation for the tracked limbs.
  - **Lean and crouch:** a `[KN] Body Pose` state in the Action controller's first layer, because Unity only takes the hips position and rotation from a controller's first layer. It's entered from idle and gives way to emotes and AFK. It also re-raises the Action layer when entered, so body tracking resumes after an emote on its own.
  - **Action mask:** if the Action first layer has no mask, it gets one with only the tracked parts plus Root. Hand tracking, gestures and the head then show through while body tracking is on.
  - **Measured, not guessed:** muscle values come from posing the avatar with `HumanPoseHandler` and measuring each limb the same way `bodyTracking.js` measures the user. This makes the angles match on any humanoid rig.
  - **Legs while leaning:** the thigh trees are 2D (angle × lean), so thighs keep their real-world angle when the body leans.
  - **Leaves face tracking alone:** FX (and so existing face tracking) is never touched. Parameters are appended to the existing Expression Parameters, with a live 256-bit sync budget readout. Hands and body can each be set to local-only to fit beside face tracking.
  - **Housekeeping:** adds an optional "KitsuNexus Tracking" on/off submenu, backs up controllers/parameters/menu before any change, and has Remove / re-run to update.
  - **Testing so far:** verified end to end in Unity 2022.3 with the VRChat Avatars SDK 3.6.1 by `unity/tests/KNTest.cs`, which passes 105 of 105 checks. It runs the setup twice on a procedural humanoid, then drives the generated layers through Unity's Animator. Lean, side lean, twist, thighs (with and without lean), knees, arms, elbows and crouch all land on the parameter value within tolerance; fingers curl and spread. It also covers the Live Preview, the OSC socket and Remove. The same test also passes on two real avatar rigs (`KN_MODEL=<fbx>`), KarinFT and MANUKA: crouch lowers the hips to 42% and 40% of standing height, against a 40% target. Not yet tried in VRChat itself.
- **Tracking Live Preview in Unity (Tools → KitsuNexus → Tracking Live Preview).** Poses the avatar in the Scene view from the generated layers, either from live KitsuNexus OSC or from sliders, so you can check the result before uploading.
  - **Live OSC:** add `127.0.0.1:9100` to KitsuNexus's Extra OSC send targets. A small OSC 1.0 reader handles messages, nested bundles and f/i/T/F values, checked against the app's own 4 KB tracking bundles.
  - **Safe in Edit mode:** the scene pose is put back exactly on Stop, Play mode or script reload.
- **The Unity tool installs as a package.** It now has `package.json` + an Editor `.asmdef` + fixed-GUID `.meta` files, so it installs from disk or from the git URL `…/KitsuNexus.git?path=/unity/KitsuNexusTracking`. Builds also ship it as an extra resource.
- **The Unity tool is in the VRChat Creator Companion.** Each release now runs `scripts/build-vpm.py`, which builds `com.nekosuneprojects.kitsunexus.tracking-<version>.zip` (same version as the app) and a `vpm.json` listing, both attached to the release. Add `https://github.com/NekoSuneProjects/KitsuNexus/releases/latest/download/vpm.json` once in VCC and updates show up there. The release notes get an install section, and the Discord announcement labels the package instead of calling it a Windows zip. The release zip was installed in a test project and passes the full Unity test.
- **Unity tool: hands fallback option.** "Also put hand tracking in the Action layer" copies the hand layers and their gates into the Action controller and lets the fingers through the Action mask. It's for the case where VRChat ignores the Action first-layer mask and fingers freeze while body tracking is on.
- **"Open Unity avatar setup tool" button in Face, Hands & Body.** It opens that folder, and a desktop hint next to it explains why Desktop avatars need it.

### Fixed
- **Fingers didn't move while body tracking was on.** VRChat lets the Action layer (which body tracking raises) override the Gesture layer's fingers. VRChat's docs say the Action first-layer mask is ignored, and a real avatar confirmed it. The Unity tool's "also put hand tracking in the Action layer" fallback is now on by default.
- **Arms stayed raised after lowering them out of view.** Arms (or elbows) the camera can't see now go back to the default hanging pose instead of keeping the last values.
- **Body tracking posed guessed legs (kneeling / crouched) and a frozen spine when sitting at a desk.** MediaPipe still guesses hips, knees and feet that are below the camera picture, often with medium "visibility". Those guesses drove the leg and crouch values, and the spine needed the hips.
  - **Off-picture points ignored:** landmarks outside the camera picture now count as not seen.
  - **Unseen legs stand normally:** they're sent as straight (thigh 0, knee 0) and crouch as 0, instead of keeping a guessed or old pose.
  - **Spine without hips:** when the hips are out of view, side lean and twist come from the shoulder line alone. Forward bend still needs the hips.
  - **Lying check:** only runs when the hips are actually in view.
- **Face, Hands & Body tracking ran at 1–2 fps: the "GPU" was a software emulator.** `main.js` has called `app.disableHardwareAcceleration()` since the first commit, to keep the UI from using the GPU. With it on, WebGL in the tracker window runs on "Microsoft Basic Render Driver" (software), so MediaPipe's GPU mode was even slower than its CPU mode. Measured on a GTX 980 Ti PC, face + hands + body per frame took 714 ms (≈1 fps) on the emulated GPU, 300 ms (≈3 fps) on the CPU, and 61 ms (≈16 fps) on the real GPU.
  - **New setting:** the tracking GPU checkbox is now "Use graphics card for tracking (restart KitsuNexus after changing)". It decides at startup whether hardware acceleration stays on. It defaults to on for people who already use tracking with GPU, and stays off for everyone else.
  - **Without hardware acceleration,** the tracker uses MediaPipe's CPU mode instead of the emulated GPU.
  - **Restart prompt:** the tab says when a restart is needed for the change to take effect.
- **Face, Hands & Body tracking ran at 1–5 fps at 1080p.** Every camera frame was handed at full size (e.g. 1920×1080) to all three MediaPipe models (face, hands, body), one after another. Each copy and conversion of the full frame is wasted work, because the models shrink it to about 192–256 px internally anyway. On the CPU fallback this was especially slow. The tracker now scales each frame once to at most 960 px wide and gives that to every model; landmarks are normalised, so the results don't change. The status line now also shows GPU/CPU and the time each model takes, so a slow setup is easy to spot.
- **Body tracking gave a broken floating or sitting pose when lying down (e.g. in bed).** The desktop body maths assume you're upright: legs are measured against a level pelvis, and crouch against your standing hip height. On your side, that reads as "fully crouched, thighs straight out". When the torso is more than 62° from vertical, `BT/Detected` is now sent as off (back on below 50°), so the avatar returns to its normal animation instead. VR OSC trackers are unchanged.
- **Face tracking did nothing on prefixed or binary avatars while "Send every parameter (testing)" was on.** Testing mode skipped the avatar's parameter list entirely and sent every expression as a plain float under `/avatar/parameters/v2/<Name>`. Avatars that use their own names never received anything they listen to, for example Echo FT's `EchoFT/v2/JawOpen` plus the synced `OSCm/Binary/EchoFT/v2/JawOpen1/2/4/8` bits, or VRCFury-prefixed parameters. Testing mode now drives the avatar's real addresses and binary bits first, and only adds the generic `v2/…` (and `HT/…` / `BT/…`) addresses for parameters the avatar doesn't have. Checked against a real Echo Lite FT avatar's VRChat OSC config: 31 floats and 88 binary bits are sent in both modes.
- **KitsuNexus sent VRChat API requests in bursts (VRCX and VRChat warned to slow down).** Nothing paced the VRChat API: every call went out at once, and requests kept going even after VRChat replied 429 unless the answer happened to be cached. The worst offender was the 2-minute friend poll. It re-paged the whole friend list, then re-fetched every "missing" friend (in your friend IDs but not returned by the friend lists, usually deleted, banned or hidden accounts), up to 60 of them at 2 requests each. A lookup that failed was never remembered, so the same ~100+ requests repeated every 2 minutes all day. The friend list also asked for every uncached world name at the same time.
  - **Global pacer in `vrchatClient.js`:** every VRChat request now waits its turn, with at most 2 in flight and starts at least 350 ms apart. VRChat-hosted image downloads go through the same queue.
  - **429 pause:** on a 429, all VRChat requests pause for the `Retry-After` time (60 s if VRChat doesn't say), and new calls fail fast with "VRChat asked KitsuNexus to slow down" instead of being sent.
  - **Missing friends:** filled in with one cached request each (no public-profile call); results are kept for 15 minutes and failures for 6 hours.
  - **Failed world lookups** (private or deleted worlds) are remembered for 10 minutes.
  - **Friend poll:** while the live friend websocket is connected, the full friend re-list runs every 10 minutes instead of every 2.
  - **Traffic readout:** the VRChat tab has a *VRChat API traffic* section (requests per minute, busiest endpoints, queue, 429 count), and the log warns when more than 60 requests go out in a minute. Covered by `test/vrchatPacing.test.js`.
- **Unity tracking setup: works on an Avatar Descriptor that was never opened in the inspector.** Such a descriptor has no playable-layer slots yet. Setup now creates the standard set instead of failing with "no Gesture playable layer slot".

## [1.0.82] - 2026-11-17

### Fixed
- **`npm install` EBADENGINE warning for `node-notifier@11`; CI on an unsupported Node.** `@nekosuneprojects/vrnotications` depends on `node-notifier@11`, which needs Node `^22.22.2 || >=24.15.0`, but the build and test workflows ran on Node 20 (end-of-life) and the security audit on 22. Workflows now use Node 24, and `package.json` declares `engines` with the same range so an older local Node gives one clear message. On a dev PC, update Node to 24.15 or newer. The other two install warnings are upstream and harmless: `rimraf@2.6.3` comes from electron-builder → electron-winstaller → `temp` (build-time only; newer rimraf would break `temp`), and `gitignore-fallback` comes from `discord-rpc`'s `register-scheme`, which is installed from GitHub.
- **Face, Hands & Body tracking: camera resolution / FPS now come from the camera.** The tab used to offer a fixed 320×240 / 640×480 / 1280×720 and 15–60 fps list and capped everything at 1080p/60, whatever the webcam could actually do. It now reads the selected camera's real capabilities (`MediaStreamTrack.getCapabilities()`, or from the tracker while it's running) and lists only the modes it supports — 4K, 1440p, 1080p, 720p … down to 240p, plus the camera's own maximum if it's an unusual size — and only the frame rates it reports (up to 120 fps). New **Auto** (default) picks 720p @ 30 or the closest the camera has, which is plenty for tracking. The tab shows what the camera supports and what it's actually running at, and says so when the camera picked a different mode than asked. Changing camera, resolution or FPS while tracking reopens the camera straight away.
- **Blank and stale overlay content.** Detached notices no longer leave an empty main alerts-only box; pop-out renderers keep processing while hidden. Widget selectors target panel elements rather than the document body, keeping media controls inside their overlay. Identical feed settings no longer invalidate in-flight music detection.
### Added
- **Body tracking (full body) from the same webcam — VRChat OSC trackers + desktop body parameters.** The Face & Hands tab is now *Face, Hands & Body*: a third MediaPipe model (Pose, 33 landmarks) runs on the same single camera stream as face and hands.
  - **VRChat OSC trackers** (`/tracking/trackers/1–8` + head alignment): hip, chest, feet, knees and optionally elbows, in VRChat's format (metres, Unity left-handed Y-up space, Euler degrees applied Z-X-Y), with the floor found from your feet (or your height when they're out of view), streamed every frame. **VRChat only enables full-body tracking in VR mode** (PC VR, or Quest over the network) — on desktop it ignores OSC trackers; VRChat's docs and settings mark FBT as VR-only and there's an open feature request for desktop OSC FBT.
  - **Desktop body parameters** (`BT/…`, works without VR, OSC only): leg forward/sideways and knee bend, arm forward/raise and elbow bend, spine bend/side/twist, crouch, detected / legs-visible — joint angles an avatar animator can turn into leg, spine and arm poses. Like the hand parameters, only the ones the avatar has are sent, and only when they change.
  - Controls: body on/off, trackers vs. parameters, which trackers, your height, run body every N frames; live body status and bars; pose skeleton in the preview. Turning a model on or off while tracking restarts it automatically. The pose model (`pose_landmarker_full.task`) downloads once from Google's MediaPipe storage like the others.
  - Researched XR Animator (ButzYung/SystemAnimatorOnline) for camera body tracking. It sends VMC to VSeeFace / Warudo / VNyan rather than VRChat OSC, and its code is CC BY-NC-SA 4.0, which isn't compatible with the KitsuNexus licence — so nothing was copied; this is a separate implementation on MediaPipe Pose (Apache-2.0).
- **Renderer and event delivery checks.** An isolated Electron smoke check exercises actual music/heart content, activity cards, expiry and reappearance. A log-tail integration test verifies startup suppression and subsequent joins/avatar changes/leaves. Optional `--hud-diagnostics` records local delivery/visibility metadata for troubleshooting.


### Fixed
- **Duplicate launch and overlay cleanup.** Single-instance rejection now exits before loading collectors or creating windows. Quit explicitly closes HUD, pop-outs and VR surfaces. Local test processes were stopped following the user’s resource-pressure report; live validation remains pending.


### Added
- **Independent music and heart overlays.** Each has a draggable header, resizable native window, saved position/size and close control; music retains media buttons. Player search/pins work in the player overlay. Native notices hide between alerts.
### Fixed
- **Overlay feed synchronization.** Preferences, pins and notice pause synchronize between windows. Dedicated HUD music collection skips queries while disabled or the HUD is closed and discards results from older preference revisions. Shared log/heart collectors remain active for their other app consumers.


### Fixed
- **HUD controls recovery.** Explicit editor requests locate the VRChat window even during an app switch, tolerate a brief focus transition, and restore usable editor height. Shortcut failures are logged; Ctrl+Alt+F9 and a Stats-page Open HUD controls button provide alternatives.
- **Activity alerts survive disabled HUD snapshots.** Live/player-monitoring toggles no longer suppress activity notifications. Portal removal/expiry messages from the local log now create honest portal activity alerts; other-player creation remains unconfirmed.


### Fixed
- **Portal alerts recognize current VRChat logs.** The live log emits `PortalManager: Pending portal request fulfilled` rather than a named portal-drop message. HUD activity and portal history now share detection, reporting request completion without inventing a creator or placement confirmation. Inventory requests and portal settings do not trigger alerts.


### Added
- **HUD interaction shortcut and positioning.** Ctrl+Shift+F9 focuses the HUD while VRChat stays visible; Escape or Back to game returns focus. Play mode passes clicks through. Drag headers or use corner docking; detached panels retain game-relative positions.
- **Alerts-only overlay.** Hide the main HUD while keeping transient activity cards. Notifications stack downward, expire individually after ten seconds, and the window hides when empty. The interaction shortcut restores controls.


### Added
- **Desktop HUD activity feed.** Timestamped cards show joins, leaves, explicit portal drops, avatar loads/switches and world transitions from local logs. Category filters, pause, clear, fade and bounded history are supported. Startup log replay is suppressed and join/leave events within one poll are preserved. Avatar/portal reporting depends on VRChat emitting a recognized log line.


### Added
- **Game-attached desktop HUD.** The HUD follows the VRChat client area and hides on app switching or minimization. Read-only Win32 inspection uses the existing Koffi dependency. Windowed/borderless mode is supported; exclusive fullscreen is not guaranteed.
- **Redesigned desktop HUD.** Dark teal cards, mint accents, consistent controls, and expandable player/layout/history panels keep the game view uncluttered.


### Added
- **Direct desktop HUD startup.** Launch with `npm start -- --desktop-hud` to open an interactive desktop HUD alongside the main window.


### Fixed
- **Desktop HUD rendering and reachable controls.** Desktop and pop-out surfaces use a solid window background to avoid invisible layered windows with software compositing. The HUD panel scrolls so quick actions and settings remain reachable at smaller sizes.


### Added
- **HUD history privacy controls and export.** Search saved encounters, retain 1–365 days, and export JSON or formula-safe CSV through a save dialog. Recording opt-out keeps existing records browsable. History requests require a live HUD window.


### Fixed
- **Local history expiry on reads.** Expired encounters are now pruned when browsing or exporting, even when recording is off. Added validated retention configuration for future HUD controls.

### Added
- **Face & Hand Tracking over OSC — a built-in VRCFaceTracking with webcam hands.** New 🙂 Face & Hands tab (OSC section). One webcam stream feeds both Google MediaPipe models (face landmarker with 52 blendshapes + head pose, hand landmarker with 21 points per hand), like VRChat's own webcam "selfie" tracking but sent over OSC.
  - **Face:** MediaPipe blendshapes are mapped to VRCFaceTracking Unified Expressions (mapping, eye gaze and head pose ported from FoxyFace), then sent as the VRCFT **v2** parameter set (`FT/v2/JawOpen`, `EyeLidLeft`, `SmileFrownLeft`, … with VRCFT's Float / Bool / binary + `Negative` variants and `*TrackingActive` bools, ported from VRCFaceTracking), so avatars built for VRCFT work unchanged. Only parameters the current avatar has are sent (read from VRChat's OSC avatar config, updated on `/avatar/change`), only when they change, in ≤4 KB OSC bundles. Avatars with no FT eye parameters get VRChat's native `/tracking/eye/LeftRightPitchYaw` + `EyesClosedAmount`.
  - **Hands:** finger curls, spread, VRChat-numbered gestures (fist, open, point, victory, rock, gun, thumbs up), detected flag and position as `HT/Left…` / `HT/Right…` avatar parameters (VRChat doesn't accept finger bones over OSC).
  - **Controls:** camera / resolution / FPS, face / eyes / head / hands toggles, mirrored-camera option, expression strength, One Euro smoothing presets, hands every N frames, GPU with automatic CPU fallback, neutral-face calibration, start with KitsuNexus, live preview with landmarks and value bars.
  - **Privacy:** runs in a hidden window whose session cancels every network request; MediaPipe pinned to 0.10.35 (1.x added usage metrics sent to Google). Models are downloaded once from Google's official MediaPipe storage and verified (size, bundle contents, SHA-256 for the face model), or picked from disk.
- **Import favourites from VRCX.** New "Import from VRCX" button in Local Favorites reads your VRCX database (`%AppData%\VRCX\VRCX.sqlite3`, or pick the file) and imports VRCX's local avatar, world and friend favourites, with names and thumbnails from VRCX's cache. Each VRCX group becomes a "VRCX: <group>" collection. Things you've already favourited here are left alone (notes kept), so importing again is safe.
- **VRChat server status alerts.** KitsuNexus checks status.vrchat.com every 5 minutes (the same Statuspage API VRCX uses). When VRChat has an outage or degraded service, a banner appears at the top of Home with the affected parts and open incidents (click it to open the status page), and you get an alert through the existing VR/desktop notification system (XSOverlay / OVR Toolkit / Windows). Another alert says when it's back to normal. Setting: `vrcServerStatusAlerts` (on by default).
- **Start apps with VRChat.** New card in Quick Launch (like VRCX's auto app launcher): pick programs or shortcuts and KitsuNexus starts them when VRChat.exe starts, always or only in VR / Desktop mode (from VRChat's `--no-vr` flag), with optional arguments. It can close them again when VRChat exits (not possible for shortcuts, which have no process id), and won't start a program that's already running. Programs can only be added through the file picker, so the UI can't make the app run an arbitrary path. Windows only.
- **Instance history, player timeline chart, Players Met and "last seen".** Every instance visit and every player's join/leave is now recorded from the VRChat log using the log's own timestamps (so re-reading the log on startup doesn't duplicate anything, and visits from a log written while KitsuNexus was closed are filled in). History gets an 🗺️ Instances list (searchable by world, with player count and duration); clicking one shows a VRCX-style timeline chart with a bar for each player's stay. 👥 Players Met lists everyone you've shared an instance with: times met, total time together, last seen and where. A friend's profile now shows "Met in VRChat: N× · time together · last seen … in …".
- **Live Friend Feed (VRChat pipeline websocket) and a fuller Friend Log.** New 📡 Feed tab: friends coming online / going offline, changing world (with the world name), status, avatar and bio, live from VRChat's `wss://pipeline.vrchat.cloud` feed (the same one VRCX uses) while you're logged in, saved to its own capped table in the local history DB, with type filter and search. Reconnects with backoff and stops after repeated auth failures until you log in again. The Friend Log in History now also records **trust rank changes**, and the friend snapshot is saved between launches, so friends added/removed/renamed while KitsuNexus was closed are logged on the next start. The live feed and the existing 2-minute poll share one snapshot, so nothing is logged twice.
- **Discord Rich Presence: party size, instance type and VR/Desktop.** Shows "N of M" players in your instance as a Discord party (M = world capacity when logged into VRChat; lifted if the instance is over cap) and the instance type next to the world ("In The Black Cat (Friends+)"). The status line gets "(VR)" or "(Desktop)", read from VRChat.exe's `--no-vr` command-line flag like VRCX does. New `hidePrivateInstances` setting (on by default) also hides the world, party and Join button in Invite, Invite+ and Group-members instances, whatever your status. The party id sent to Discord is a hash, not the raw instance id. Toggles: `showPartySize`, `showPlatform`, `hidePrivateInstances`.
- **More world media in Discord Rich Presence: dance worlds, LS Media, ProTV and YouTube titles.** The Popcorn Palace parser is now a general `worldMedia.js` tracker (same log sources as VRCX). It also reads VR Dancing's `[VRCX] VideoPlay(VRDancing)` line, LS Media's `[VRCX] LSMedia` line, and ProTV's `nowplaying {json}` events (also used by PyPyDance-style worlds, with multiple screens and play/pause/seek/stop). Plain video player URLs on YouTube get their title and thumbnail from YouTube oEmbed (no API key); other URLs are never shown, since they can be private streams. Dance worlds read "💃 <song> · Dancing in <world>", cinemas "🍿 <movie>", other videos "🎬 <title>". Videos of unknown length drop off after 30 minutes. The config flag is now `showWorldMedia`.
- **Popcorn Palace in Discord Rich Presence, with the movie poster as the big icon.** The VRChat log tracker now reads the `[VRCX] VideoPlay(PopcornPalace) {json}` line the Popcorn Palace worlds write (the same source VRCX uses) and keeps the current movie name, poster URL, position, length and paused state. While you're watching, the presence shows `🍿 <movie>` on the top line, "Watching in <world>" (or "⏸ Paused in") underneath, the poster as the large image (KitsuNexus logo moves to the small image; falls back to the logo when the world gives no poster), and a movie elapsed/remaining bar instead of app uptime. The movie shows on every status; Ask Me / Do Not Disturb only hide the world name and join button (state reads "Watching a movie" instead). Clears on leaving or switching instance, ignores stale log lines from finished movies, and re-pushes once after the movie ends so the presence drops back to normal.

### Fixed
- **Friend added/removed/renamed events were lost across restarts.** The friend-diff baseline was only kept in memory, so every launch started a fresh baseline and anything that changed while the app was closed was never logged. The snapshot is now persisted.
- **Video links from SDK2, USharpVideo and AVPro players were missing from the media-link history.** The old regex only matched `resolve URL '…'` and `added URL '…'` with quotes, but SDK2 logs `User X added URL https://…` without quotes, USharpVideo logs `Started video load for URL: …` and AVPro logs `Resolving URL '…'`. All four formats are now picked up.

## [1.0.81] - 2026-11-01

### Added
- Independent desktop and VR HUD surfaces, Quick Actions for media and OSC chatbox, player radar and join/leave notifications.
- Persistent desktop HUD position, size, and interaction preferences; translation previews and language selection.

### Fixed
- HUD refresh and capture while the main application is minimised; asynchronous media session polling and window state replay.
- Updated `@nekosuneprojects/vrnotications` to 1.2.4 and refreshed dependency lockfiles, including patched `minimatch` resolution for the application and updater.
- Scoped PR secret scanning to current checked-out files and included branch, commit, and workflow run identifiers in audit comments.


### Added
- Added JSON and CSV export buttons for current world snapshots.
- Saved HUD interaction preferences persist between restarts.

### Added
- **KitsuNexus HUD Quick Actions and player radar.** Local desktop quick controls for media playback, OSC chatbox on/off, immediate chat sends and translation previews with language choice. HUD now uses the existing VRChat log parser for world/player data and join/leave notices, the local media session reader for music, and existing heart-rate events. Desktop position/size persists across sessions.

### Fixed
- **HUD state and window controls.** Added a frameless drag region, cached state replay after each HUD window loads, and awaited asynchronous Windows media-session reads with overlapping polls prevented.

### Added
- Added a standalone, transparent KitsuNexus desktop HUD with click-through control and separate lifecycle from SteamVR.
- Added dedicated display-only HUD rendering surfaces for desktop and VR, without capturing the main app window.

### Fixed
- VR capture now reads its own HUD surface rather than skipping updates when the main window is minimised.

## [1.0.80] - 2026-10-20

### Community Booster

- Moved Community Booster verification and reward configuration to
  `kitsunexus-server`. Paired desktop apps retrieve verified entitlements and
  the catalogue from their server using existing device credentials. Added
  Spark/Glow/Nova/Constellation cosmetics with enabled defaults, role-based
  levels for active Discord boosters, expiry handling and a website dashboard
  panel. The previous LinkUp device-grant flow is superseded for this feature.

### Removed

- **Discontinued VRCVideoCacher integration.** Removed its VRChat Tools card,
  install/run/status controls and process management, including the associated
  IPC handlers and preload APIs. Other VRChat maintenance tools remain available.

### Added

- **Website-linked Twitch OAuth2 shared with paired desktop devices.** KitsuNexus accounts
  can authorize Twitch once in the server dashboard. The server encrypts access and refresh
  tokens, rotates expiring access tokens and serves short-lived access to authenticated
  desktop installations for follower tracking and Twitch Interactive. The app syncs the
  linked account at startup and once per minute, while unpaired users retain local OAuth.
  Pairing changes refresh the Twitch controls immediately; older Twitch Interactive
  authorization requests cannot reopen connections after stopping or switching accounts.
  Live Twitch authorization on a configured deployment still requires verification.

- **Server-managed desktop updates and Discord Rich Presence ID.** The desktop checks
  `kitsunexus-server` for cached GitHub release metadata and reads its default Discord
  Application ID from the public configuration endpoint. Older/offline servers fall back
  to GitHub for update checks and the bundled official Rich Presence ID respectively.
  Download links remain restricted to official GitHub releases.

- **Ghostface-inspired Halloween dialogue.** The masked figure now displays a speech bubble
  on the event placard and home hero, cycling through twelve horror lines every five
  seconds with pop-in and fade-out transitions. The bubble hides when Halloween ends,
  adapts to compact windows, and disables movement for reduced-motion settings.
- **Spooky seasonal profile dialogs.** During October, self and friend profiles have
  haunted banner fallbacks, bloody webs, green avatar glows and eerie purple
  accents while keeping actual VRChat avatars and banners in view.
- **The Haunting Halloween event theme, October 1–31.** A haunted manor and
  graveyard skyline, moonlit bats, cobwebbed rails, ember-orange highlights,
  eerie panels and an event placard appear throughout the desktop app for the
  entire month of October. The theme respects reduced-motion preferences and
  automatically restores the user's saved look when November begins. Calendar
  boundary tests guard the start and end dates.
- **Expanded Halloween horror decorations.** Original masked stalker and
  zombie art haunt the event banner and home dashboard alongside drifting green
  specters, toxic slime and blood drips. Graveyard hands emerge from the friends
  panel; stronger contrast at narrow widths keeps text readable over the art.

### Fixed

- **Intermittent error popups and audio startup left in a broken state.**
  Recoverable Twitch, avatar and microphone failures now appear as non-blocking
  in-app notices instead of native OK dialogs. A failed audio capture cleans up
  its context and leaves the Start Audio control ready to retry. Main-process
  exceptions, renderer errors and unexpected child/renderer exits are recorded
  in a rotating `runtime-errors.log` in the app data directory, with URL and
  credential redaction. An unexpectedly crashed renderer gets one automatic
  reload; repeated crashes are left for inspection rather than looped.

- **Twitch tokens leaking into paired desktop settings and stale session reuse.**
  Paired access tokens now remain in the Electron main process; the settings UI receives
  connection status and identity only. Changing a pairing invalidates old responses, and
  unlinking clears active Twitch features, including in-flight credential requests.
  Follower tracking now handles token replacement during its first poll and clears
  runtime tokens when stopped. OAuth callbacks use signed, browser-bound expiring
  state that works across server restarts, and unlinking removes the server link
  before attempting Twitch revocation so an overlapping new authorization survives.

- **Friend profiles showing blank thumbnails or banners.** The renderer now considers
  public-profile `iconUrl` as well as avatar thumbnails and custom VRChat Plus
  images, retries alternate picture URLs after failed loads, and resets old
  imagery while switching profiles. The VRChat API preserves image fields from
  both user and public-profile responses; viewing a friend cannot change the
  authenticated user's ID. Regression tests cover the selection and fallback paths.
- **Now Playing getting stuck on the previous Spotify song after track changes.**
  Spotify's accessibility tree can keep reporting an old song even when its
  window title has moved to the next track. Detect the mismatch, prefer the
  current window title, and keep polling until fresh progress becomes available.
  Recover the new song's duration from a matching Spotify list entry or verified
  catalog metadata when available, carry it forward through stale slider reads,
  and advance the elapsed time while the player confirms playback.

- **Spotify progress repeatedly jumping backwards while playing.** The desktop
  accessibility slider can freeze while Spotify plays in the background. Now
  preserve a continuous elapsed-time clock across identical slider readings,
  poll Spotify's player controls every 2.5 seconds for seeks, pauses and new
  tracks, and prevent slower media queries from overwriting fresher positions.

- **Spotify Now Playing could identify the song but showed no elapsed time or total duration.**
  When Spotify omits its Windows media session, read the playback slider and
  play/pause button through Windows accessibility controls. Preserve the
  title-only fallback when those controls are unavailable.

- **Community Booster connection failures were reported as an unexplained unavailable API.**
  The desktop now distinguishes a missing LinkUp authorization endpoint from
  connection failures and keeps cosmetic entitlements gated on verified data.
  The matching API and signed-in browser consent flow have been added to the
  LinkUp Dashboard source; production must deploy that backend before linking
  can complete.

- **Heart Rate and Community Booster cards overflowing the app pane.** The Heart Rate
  layout used fixed minimum column widths that extended beyond the main card when
  the right sidebar reduced the available space. Heart Rate panels and their OSC
  options now wrap to fit the center pane; Community Booster option tiles do the
  same, and the main grid can shrink without pushing cards off screen.

## [1.0.79] - 2026-10-19

This release improves Spotify Now Playing detection, source selection, and artwork lookup safety, and corrects Linux ARM64 packaging.

### Fixed

- **Updater shell arguments and external links needed stricter validation.**
  Windows installer commands now reject environment-variable expansion and shell
  metacharacters in paths. External browser URLs are parsed and checked before
  opening, VRChat detail links encode IDs, and update-version text uses a text node.

- **Release downloads accepted overly broad URLs and unsafe filenames.**
  The desktop now launches only update assets returned by its latest release check.
  The standalone helper validates HTTPS release URLs, allowed redirect hosts and
  installer filenames, caps downloads, and verifies SHA-256 when GitHub supplies
  an asset digest. Regression tests cover malicious URLs, path traversal and
  malformed digests.

- **Remote profile and release data could be inserted into unsafe renderer markup.**
  Profile names, status text, image URLs, notifications, supporter badges,
  contributor links and release-note hyperlinks now use HTML escaping and
  allowed URL schemes. Twitch's OAuth callback validates a random state token;
  Twitch and Discord desktop callbacks bind to loopback.

- **Now Playing source switching and playback-state accuracy.** Keep a manually
  selected source from silently falling back to another native app, let valid
  Spotify sessions override title-based detection, and discard old media polls
  after the user switches sources. Title-only tracks now report unknown playback
  state instead of claiming they are playing.

- **Unbounded artwork lookup responses and incorrect covers.** Enforce a 1 MiB
  response limit and a 200-entry cache limit for artwork services. Ignore unrelated
  search results instead of displaying the first returned cover as a match, and
  restrict remote artwork images to trusted HTTPS image hosts.

- **Spotify songs disappearing from Now Playing while Spotify is still playing.**
  Some desktop builds expose the track in Spotify's window title but stop publishing
  a Windows media session. When no usable Windows session is playing, Now Playing
  now reads the Spotify window title as a fallback, while preserving native media
  sessions and explicit source choices. The UI explains that playback progress and
  pause state cannot be verified from a window title alone.

- **Linux ARM64 Actions build attempted to rebuild x64 native dependencies.** The Electron Builder Linux target configuration forced both x64 and arm64 builds even when the workflow selected a single architecture. Linux packaging now uses the architecture chosen by the matrix job, avoiding an x64 `register-scheme` rebuild with the ARM64 compiler.

## [1.0.78] - 2026-10-19

This release includes the Windows updater reliability fixes, the optional Community Booster theme integration, and manual GitHub Actions release improvements. The standalone updater is now version 1.0.4.

### Fixed

- **Manual release checkout failed for v1.0.78.** The release tag existed only
  in a local repository and was missing on GitHub. The existing tag has now been
  published so `actions/checkout` can fetch it. Artifact names also use the
  selected platform consistently so a multi-platform release can upload each
  installer set without a name collision.

- **Windows updater failed after opening Update.exe.** The standalone helper previously used
  TEMP-based ready/ack signals with a 30-second launcher deadline, which could time out while
  the helper waited for acknowledgement. Both processes now use an explicit shared signal
  directory under LocalAppData and allow time for portable extraction, with diagnostic logging.
- **Updater executable remained stale even after being rebuilt.** The helper now lives in
  `%LOCALAPPDATA%\KitsuNexus-updater\Update.exe`, and app startup compares actual MD5 hashes,
  verifies a staged replacement, handles locked executables, and retires the legacy location.

### Added

- **Manual release builds create missing tags automatically.** The workflow
  accepts `vX.Y.Z` or `X.Y.Z`, checks whether the tag exists, and creates it
  at the selected branch commit when absent before any platform checkout.
  Existing tags are reused. Installer version metadata is stamped from the
  requested release version in CI, without changing the repository version.

- **Optional Community Booster visual themes.** Settings now provides saved local
  Spark/Glow/Nova/Constellation decoration choices, a LinkUp connect/disconnect
  panel and clear offline, expired and revoked states. The main process implements
  a nonce/PKCE-guarded device authorization client with protected credential
  storage and five-minute entitlement caching. LinkUp must implement the new
  scoped server endpoints before the rewards can activate; no VRChat/OSC features
  depend on them. See `docs/community-booster-linkup.md`.

### Changed

- **GitHub Actions builds are now started manually with a runner choice.** Choose
  GitHub-hosted or self-hosted runners and Windows/Linux targets for desktop builds.
  Installer releases require an explicit publish selection and a matching existing
  version tag; temporary build artifacts are retained for one day only when requested
  or needed to publish. Docker builds likewise run manually, selecting either runner
  pool and optionally publishing multi-architecture images to GHCR.

### Known issues

- **Legacy Electron isolation.** Main app renderer still uses Node integration
  without context isolation to support its existing OSC/audio modules. The LinkUp
  token is withheld from IPC and encrypted when supported, but complete renderer
  isolation needs a separate migration.

## [1.0.77] - 2026-09-09

### Changed
- **OBS Overlay moved server-side.** The local HTTP overlay server (127.0.0.1, OBS Browser
  Source) is gone — the overlay now lives on your paired `kitsunexus-server` at a public,
  unguessable `/overlay/<id>` URL for your account, kept fed by a lightweight push every 5s
  instead of the app serving it directly. Settings ▸ Cloud Sync's Overlay tab shows your
  account's URL (with a copy button) once paired; style/box-background are just query params on
  that URL now. Requires pairing to a server — there's no local-only overlay anymore.
- **Community Rank leaderboard is now server-side.** The old leaderboard could only ever show
  your own single row, since each install has its own isolated local database — it's not a
  leaderboard without a server to aggregate across users. Ranks now push to your paired
  `kitsunexus-server` on every "Refresh my rank", and the in-app leaderboard reads the real
  cross-user list from there (falls back to the old local-only list if unpaired).
- Settings ▸ Cloud Sync's server URL field now defaults to the official KitsuNexus server —
  clear it and enter your own URL if you're self-hosting.

### Fixed
- **Now Playing / Spotify detection failing entirely.** Root cause was two stacked bugs in the
  Windows media-session PowerShell query: reading a WinRT thumbnail stream's `.Size` through
  PowerShell's late-bound COM interop is unreliable and highly variable in timing, and calling
  `.Dispose()` on the raw stream/reader COM objects threw on every single poll (silently caught,
  but still cost seconds each time). Removed native thumbnail extraction entirely — album art
  now comes solely from the existing Deezer/iTunes lookup, which was already reliable — and
  raised the detection timeout to actually cover the real, measured latency of a WinRT session
  query (previously tight enough to kill an otherwise-working query in progress).
- **Now Playing progress bar/timestamp feeling laggy/stale.** They only updated once per (slow,
  PowerShell-based) poll. Now ticked locally every second from the last poll's cached data using
  simple time-math — no extra PowerShell calls, no extra load, just a smooth-feeling clock/bar
  between polls.
- **Local Favorites "Open" not showing details for avatars/worlds/groups/friends.** The Favorites
  page's "Open" button used the Local Favorite's own database row id instead of the actual
  VRChat id, so it looked up the wrong thing every time for anything saved locally (official
  favorites, whose row id already is the VRChat id, weren't affected).
- **"✗ JSON failed to parse" on Wear.** `PUT /avatars/:id/select` doesn't reliably return a JSON
  body, so the VRChat SDK's response parser threw even though the avatar swap had already
  succeeded. That specific parse failure (only possible after a successful HTTP response) is now
  treated as success instead of a false error.
- **`[statusPush] backend rejected status push: 401` spamming forever.** A stale/expired Discord
  session token made this retry every 20s indefinitely with no backoff. It now stops after one
  401, clears the dead session, and tells you to log in again instead of silently failing forever.
- **Community Ranks: avatar uploads always showing 0.** Only counted avatars marked *public* —
  but keeping your main/personal avatars private is completely normal, so this scored almost
  everyone at 0 regardless of how many they'd actually uploaded. Now counts every avatar you own.
- **Community Ranks: "Years active" stuck near 0 for long-time VRChat accounts.** It was purely
  a local-history proxy, so a brand-new KitsuNexus install had nothing to show no matter how long
  the account had actually played VRChat. Now blends in half-weight credit from VRChat account
  age, so long-time accounts aren't penalized on day one; real local play history still overtakes
  it naturally with continued use.
- **Community Ranks: event participation had no way to ever register.** Now auto-detected from
  real VRChat Group instance visits (not just any public/friends instance of a world some group
  happens to use for hangouts), deduped per world+group+day to prevent farming.
- **Community Ranks: local-history stats were silently discarded on every recompute.** The
  derived years-active/event stats computed during sync were being thrown away before the score
  was actually calculated, due to a stale re-fetch — fixed by passing them straight through.

## [1.0.76] - 2026-09-09

### Added
- **VRC+ gate on avatar Local Favorites.** Local Favorites for avatars now requires the logged-in
  VRChat account to have an active VRC+ subscription (checked via the `system_supporter` tag on
  the account), mirroring VRChat's own avatar-favorites gating. The project owner's own paired
  device always bypasses this — `kitsunexus-server` gained `GET /api/me` (device-token
  authenticated) so a paired desktop app can read the KitsuNexus account `role` it's paired to;
  the Electron app caches that role (`cloudSync.role`, refreshed right after pairing) and skips
  the VRC+ check when it's `'owner'`. This is a KitsuNexus-account check, unrelated to the
  VRChat account itself — non-owner users still need real VRC+ regardless of pairing. Applies to
  the "☆ Local Favorite" button on the avatar detail modal, "Add to Local Favorites by ID", and
  all three "☁ Move to Cloud" flows (single/per-group/bulk-selected) on the Favorites page.

### Fixed
- **Favorite avatars/worlds all dumped into one group.** The Favorites page showed every
  favorited avatar under "avatars1" (and every world under "worlds1") even when VRChat had
  them split across several groups (e.g. "Animations AVI", "My Friends AVI"). Root cause:
  `/worlds/favorites` and `/avatars/favorites` return the World/Avatar objects themselves,
  which don't carry a favorite-group field, so the group always fell back to the default.
  The actual group tag lives on the plain Favorite record from `/favorites`, so that's now
  fetched in parallel and merged in by id (matching VRCX's approach) — all groups now render.

## [1.0.75] - 2026-09-08

### Added
- **Bulk Cloud transfer with selection.** The Favorites page's existing checkbox selection now
  drives "☁ Move selected to Cloud" (Official source) and "🎮 Restore selected to VRChat"
  (Local source — asks which VRChat favorite group per type, then re-adds via the official API)
  in the toolbar, on top of the existing per-item/per-group buttons.
- **Favorite Groups.** VRChat has no official "favorite group" feature, so this is a Local
  Favorites addition: favorite a group from its detail modal, filter by "👥 Groups" on the
  Favorites page, or add one by ID — handy for getting back to groups you've recently joined.
- **World-visit history Cloud Sync.** History now records the real `wrld_…` id per visit
  (previously only the world name was captured, since that's all VRChat's own log file gives
  for join/leave events). Settings ▸ ☁ Cloud Sync gained a second, separate opt-in to sync that
  history to a self-hosted `kitsunexus-server`, and pulls visits made from other paired devices
  back into local History too.
- **kitsunexus-server: Owner API for a worlds feed.** `GET /api/worlds/feed`, gated by a
  generated API key (`/admin` ▸ API keys — shown once at creation), returns JSON of worlds
  you've favorited and/or visited. Meant for an external service you control — e.g. an
  avatar/world search site — to pull new worlds from; not a public API, but separate from the
  website login session too.

## [1.0.74] - 2026-09-08

### Added
- **kitsunexus-server: public registration + ZITADEL SSO.** `/register` opens sign-ups
  (`role: 'user'`) once the Owner exists. Added ZITADEL SSO as an *additional* login option on
  `/setup`/`/login`/`/register` — Authorization Code + PKCE, ID token verified against the live
  JWKS, account matched by the stable `(issuer, sub)` pair, every endpoint/client id/secret
  configured via env vars. Email/password keeps working unchanged either way. Also gave
  `/login`, `/register`, `/setup`, `/pair`, `403`, and `404` a proper centered card layout
  instead of the plain homepage hero block they were reusing.
- **Favorites page** — new dedicated sidebar tab covering worlds, avatars, and friends, replacing
  the previous "favorite via modals + Favs tab only" workflow. Shows both **Official** (VRChat's
  own `/favorites` API) and **Local** favorites, grouped by category (VRChat's own favorite
  groups like `Worlds1/2/3`/`Group 1/2/3` for official, or your own collection name for local),
  with a name-search filter and bulk select/remove for Local Favorites.
- **Official avatar favorites** — `getFavoriteAvatars()` (`GET /avatars/favorites`) fills the gap
  where only friend/world favorites were previously supported.
- **Local Favorites** — a new app-local favorites system, entirely independent of VRChat's own
  `/favorites` API: lets you favorite *any* user, world, or avatar — including people you're not
  friends with, which VRChat's own friend-favorites don't allow — with a personal note and a
  collection/category. Stored in its own SQLite file (`modules/favorites/localFavoritesDb.js`,
  same sql.js-backed pattern as the History/Ranks DBs) with a **user-selectable storage
  location** (Settings > ☆ Local Favorites), and its own JSON export/import separate from the
  existing official-favorites backup. Toggle it from the profile modal, or the world/avatar
  detail modal, via the new "☆ Local Favorite" button.
- **Profile modal action-bar redesign** — replaced the long row of same-size buttons with a
  tidy icon-button bar (Official/Local Favorite toggles showing filled vs. outline state) plus a
  "⋯" overflow dropdown for Invite / Request Invite / Boop / Mute / Block / Add Friend-Unfriend,
  closer to VRCX's compact profile-card layout.
- **Cloud Sync (optional, self-hosted)** — Settings ▸ ☁ Cloud Sync lets you pair the desktop app
  to a self-hosted `kitsunexus-server` with a short device code (no password typed into the app),
  then opt in to syncing Local Favorites across devices. Fully optional — Local Favorites keep
  working offline with zero server involvement unless you connect one. See
  `modules/favorites/cloudSync.js` and the new `kitsunexus-server` project.
- **Move VRChat favorites to Cloud** — on the Favorites page, official favorites now get a
  "☁ Move to Cloud" button (and "☁ Move all to Cloud" per group) that saves the item to Local
  Favorites — carrying over VRChat's own favorite group as the collection — then removes it from
  VRChat's official list to free up the slot. Official cards show a "☁" badge once something is
  already saved locally/to cloud.
- **kitsunexus-server: Owner account, setup wizard, admin dashboard, Docker.** First-run
  `/setup` creates the single Owner account and locks itself afterward; `/pair` now requires
  being logged in (previously anyone who could reach the server could claim a pending pairing
  code — closed as part of this). `/dashboard` (any account) shows your own connected devices
  (with revoke), Favorites stats, and Discord link status; `/admin` (owner/admin only, 403
  otherwise) shows every account, aggregate totals, and server stats. Ships with a
  `Dockerfile`/`docker-compose.yml` plus CI that builds a multi-arch (`amd64`+`arm64`) image on
  the shared self-hosted runner and pushes it to GHCR. Public registration is intentionally
  not built yet — only the Owner account exists for now.
- **kitsunexus-server: Discord bot merged in** from `NekoSuneAPPS/server` — the bot gateway,
  guild whitelist, and live status store now live at `src/discord/`, ported with logic
  unchanged. The Electron app's existing Discord OAuth loopback and status/voice API routes are
  unchanged and compatible as-is. New: `/settings/discord` links a Discord identity to your
  website account (`DiscordLink`) instead of a bare Discord ID being the whole account, and is
  where guild authorizations are now managed (replacing the old standalone bot dashboard).
  Fully optional — leave the `DISCORD_*` env vars unset and the site runs fine without it.

### Changed
- **Simplified the release build workflow's runner selection.** Removed the `detect-runners` job
  that dynamically probed the org's self-hosted runner status via the GitHub API (which required
  a `RUNNER_STATUS_PAT` secret and was falling back to GitHub-hosted runners unexpectedly). The
  Windows leg now always builds on GitHub-hosted `windows-latest` (no self-hosted Windows box
  exists yet), and both Linux legs (x64 and arm64) always build on the same self-hosted
  `[self-hosted, Linux, docker, buildx]` server.

## [1.0.73] - 2026-09-07

### Added
- **VRChat Public Profile support through VRChat.js.** KitsuNexus now reads the public-profile
  payload for profile fields including age verification, badges, bio/bio links, VRC+, profile
  effects, pronouns, represented group, theme, languages and `trustTags`.
- **Economy Creator verification.** Profiles with `isEconomyCreator: true` are exposed as verified
  VRChat Economy Creators so the UI can show the verified/economy-creator state directly from the
  API instead of guessing from badges or unrelated tags.

### Changed
- **Migrated the VRChat account API layer to the `vrchat` (VRChat.js) npm SDK.** The existing
  KitsuNexus IPC/module contract is preserved while authentication, 2FA, friends, profiles and
  other VRChat requests now go through the shared SDK client rather than the old hand-written
  Axios transport.
- **OG trust rank detection now uses Public Profile `trustTags`.** Normal Get User by ID `tags`
  remain available separately for user metadata such as languages, while rank determination is
  sourced from the public profile. The legacy mapping is preserved exactly: `system_trust_legend`
  = Veteran, `system_trust_veteran` = Trusted User, `system_trust_trusted` = Known User,
  `system_trust_known` = User, `system_trust_intermediate` = Intermediate,
  `system_trust_basic` = New User, and `system_legend` = Legend.
- **VRChat.js is pinned to the available 2.22.x line.** The dependency is currently `~2.22.8`,
  allowing 2.22.9 when that patch is published without crossing into a newer minor version.

## [1.0.72] - 2026-08-10

### Fixed
- **The standalone Windows updater now has a verified launch handoff before KitsuNexus closes.**
  Update details use an environment payload, inherited `ELECTRON_RUN_AS_NODE` overrides are removed
  so `Update.exe` cannot silently run as plain Node, and a two-way ready/ack handshake confirms the
  real extracted updater window is alive. Windows updates now prefer the elevation-capable NSIS
  Setup asset, preserve `/allusers` uninstall context and the existing install directory, and
  refresh external `Update.exe` copies to helper version `1.0.3`. NSIS now launches with Windows
  ShellExecute semantics instead of through a nested PowerShell process, its own manifest handles
  UAC, quoted `/D=` destinations containing spaces remain intact, and the updater waits for installed
  payload files to become stable before relaunching the app. The registry lookup that discovers the
  existing uninstaller was also corrected.
- **The Home dashboard's “Friends Online” tile no longer stays on an em dash while friends are
  online.** The tile now refreshes when the asynchronous VRChat friends cache finishes loading,
  displays a real `0` when nobody is online, and clears stale counts after logout.

## [1.0.71] - 2026-08-09

### Fixed
- **The separate Windows updater no longer terminates itself while closing KitsuNexus.** Process
  cleanup now targets only main-app executable names and protects the updater's real Electron PID
  instead of PowerShell's own `$PID`. External `%LOCALAPPDATA%\KitsuNexus\Update.exe` copies now
  carry a helper-version marker so installed apps refresh older updater binaries before launching
  them. The main app also waits for the separate updater's successful spawn event before quitting,
  so a launch failure leaves KitsuNexus open and reports the error.

## [1.0.70] - 2026-08-09

### Changed
- **Updated the official Discord Rich Presence/RPC Application ID.** KitsuNexus now pins
  `1536095795667795998` in both the Electron main process and renderer. Related setup and
  allowlist documentation now references the new application.

## [1.0.69] - 2026-08-09

### Added
- **Project support and donation information.** The README now documents ways to support
  NekoSuneProjects, including hosting and maintenance goals, cryptocurrency options, GitHub
  Sponsors, network-safety guidance, and thanks for financial and community contributions.
- **Reusable GitHub Actions packaging prompt.** Added a Markdown prompt that can be copied into
  other projects so Claude or another assistant asks for the current workflow first, explains
  planned changes, researches whether the requested package targets are supported for that
  project's stack, and then applies the same AMD64 Ubuntu self-hosted packaging approach where
  possible.
- **Self-hosted runner troubleshooting notes.** Added guidance for repeated GitHub runner AAD/RSA
  credential messages and the Ctrl-C `TaskCanceledException` shutdown block. These are runner
  listener/service lifecycle logs rather than application packaging failures; running the runner
  through its service wrapper is recommended instead of using an interactive terminal.

### Changed
- **The application is now KitsuNexus.** Rebranded NekoSuneAPPSVRC throughout the desktop app,
  standalone updater, package/bin metadata, Electron and Microsoft Store identities, Discord and
  backend labels, release workflow, issue templates, documentation, policies, community-rank
  wording, and user-facing runtime messages. The release version is now `1.0.69`.
- **Brand artwork and release filenames now match KitsuNexus.** Updated the GitHub social preview,
  Microsoft Store hero, and cute README banner without changing their fox artwork, then renamed
  the three final PNGs from `nekosuneapps-*` to `kitsunexus-*` and updated their references.
- **The Windows updater now lives outside the install directory.** The packaged helper is copied
  to `%LOCALAPPDATA%\KitsuNexus\Update.exe`, allowing normal app updates to replace files under
  Program Files without replacing the running updater. Windows updates prefer published ZIP
  packages and copy their contents in place while excluding the updater executable.
- **Portable installs keep their data beside the executable.** A `portable` marker or existing
  `Data` directory now redirects Electron's user-data path to the portable installation folder.
- **Release workflow now cross-builds desktop packages from one AMD64 Ubuntu runner.** The GitHub Actions build matrix now targets Windows x64, Linux x64 and Linux arm64 while running every leg on the Linux X64 self-hosted runner. It installs Ubuntu build dependencies including Wine/NSIS where available, caches npm plus Electron downloads, uploads all generated packages, and keeps the existing tag-based release, VirusTotal and Discord announcement flow with updated artifact labels.

### Fixed
- **Updater handoff no longer depends on a helper inside the app being replaced.** Startup now
  bootstraps the external updater before update checks, and relaunch errors identify the expected
  LocalAppData helper path clearly.
- **Language selection is easier to complete.** The first-run language picker now has a compact,
  responsive card, an explicit button type, and Enter-key submission.

## [1.0.68] - 2026-08-07

### Added
- **New AI tab — AI features now live in one place.** The IntelliChat (AI provider) settings and
  the Voice Assistant were previously split across two unrelated tabs: IntelliChat was defined in
  Settings but silently relocated at runtime onto the Translation tab, and the Voice Assistant sat
  on the Translation tab next to the TTS/STT/OCR cards despite not being a translation feature.
  Both now live on a dedicated **AI** tab, so configuring the AI provider and the assistant that
  uses it happens in one spot. Translation keeps TTS, Desktop STT, OCR and the Translator.

### Changed
- **Sidebar regrouped into meaningful sections.** The nav previously dumped 25 of its buttons
  under a single "VRChat" heading, with unrelated items ("Social" holding Translation, OAuth) in
  the wrong group. It's now split into **VRChat**, **Friends & Social**, **Avatars & Media**,
  **AI & Speech**, **Games**, **Tools**, **Integrations** and **General**, so each feature sits
  under a heading that describes it. No tabs were removed or renamed — only regrouped and
  reordered. (Anyone who has drag-reordered their sidebar keeps their saved order; the new AI
  button appends to the end.)
- **Tools and Games are now their own sidebar categories.** Tools and Terrors were both sitting in
  the "General" catch-all next to Settings/Docs/About/OSC Log, which buried them. **Tools** is now
  its own heading holding Tools, VRChat Tools, OSC Apps and AudioLink — the utility tabs,
  previously scattered between "General", "Integrations" and "VRChat". **Games** is its own
  heading for Terrors of Nowhere, so game-specific pages have somewhere to live as more are added.
- **Heart Rate and Weather moved to Integrations.** Both were listed under "VRChat", but neither
  is a VRChat feature — they pull from external services (Pulsoid and the weather API) and feed
  the result into VRChat, which is exactly what the other Integrations tabs do. Integrations now
  holds Live, Discord, OAuth Accounts, Heart Rate, Weather and the OBS Overlay (the last moved out
  of "General"), leaving **General** for Stats, Settings, Docs, About and OSC Log, and **VRChat**
  for the tabs that actually drive VRChat itself.

### Fixed
- **Possible "Exception Processing Message 0xc0000005" crash dialog on launch.** The VR Overlay's
  `koffi` FFI binding was imported at the top level of `modules/vr/overlay/openvrOverlay.js`,
  which is loaded at startup by `main.js` through `vrOverlayController`. Requiring `koffi` itself
  immediately `LoadLibrary`s its native `koffi.node` addon, so **every** user performed a native
  addon load on **every** launch just to have the VR Overlay available — with no headset and no
  SteamVR needed to trigger it. If that native load faulted (a corrupted or antivirus-quarantined
  `.node`, an ABI mismatch, or the binary missing from the packaged build) it took the whole app
  down before any window existed, surfacing only as a bare Windows access-violation dialog with
  no JS stack to diagnose. `koffi` is now loaded lazily on first actual VR Overlay use, matching
  the existing lazy pattern used for `ffmpeg-static` and `vrnotications`, so a broken `koffi` can
  now only ever disable the VR Overlay feature itself instead of preventing startup.
- **Packaging: koffi's native binary is now explicitly unpacked from the asar.** `asarUnpack`
  listed `node_modules/koffi/**/*`, but koffi 3.x ships its actual native binary in a separate
  `@koromix/koffi-win32-x64` package, which was only being unpacked by electron-builder's
  automatic `.node` detection rather than by intent. Added `node_modules/@koromix/**/*` so a
  future koffi restructure can't silently reintroduce the "can't dlopen from inside app.asar"
  bug that was already fixed once in 1.0.64.

## [1.0.67] - 2026-08-06

### Fixed
- **Updater: fixed "Failed to uninstall old application files" (exit code 2) error.** The NSIS
  uninstaller was failing because KitsuNexus processes were still holding file locks. The
  updater now kills running KitsuNexus instances before attempting uninstall, and if the
  uninstaller still fails (exit code 2), it manually cleans up the install directory so the new
  installer can proceed. Error messages also now suggest running the installer as Administrator.
- **Live Typing with Translation no longer lags while typing.** Every keystroke was immediately
  triggering a translation API call plus a redundant IPC round-trip to fetch translator settings
  from disk. Added an 800ms debounce so translation only fires after the user pauses typing,
  and cached translator settings for 5 seconds to eliminate per-keystroke IPC overhead.
- **Audio slider persistence no longer floods disk with writes.** Dragging the gain/boost sliders
  (and avatar scaling smoothing, background opacity/blur) was writing the entire electron-store
  config to disk on every pixel of drag. All slider `input` handlers now debounce their
  `saveSetting` calls by 300ms.
- **Rightbar friend search no longer freezes the UI on large friend lists.** `renderRightbar`
  (which filters the full friend cache, builds HTML for all friends, and assigns `innerHTML`) was
  firing on every keystroke uncapped. Now debounced at 150ms.
- **ToN board search debounced at 150ms** to prevent full DOM rebuilds on every keystroke.
- **World name resolution now runs in parallel** instead of sequential IPC round-trips. N unique
  world IDs previously made N serial API calls; now uses `Promise.allSettled` for uncached IDs
  and a single DOM pass to apply results.
- **VR overlay capture no longer blocks the main process event loop.** Replaced synchronous
  `writeFileSync` with `await fs.promises.writeFile` and added a minimized-window skip so captures
  don't run when the app is hidden.
- **Photo Relay no longer re-uploads old images on startup.** `fs.watch` on Windows can fire
  spurious events for existing files when the watcher starts, and the `seen` Set was empty on
  startup, so every existing photo was treated as new. Now pre-scans the photos directory on
  startup to populate the `seen` Set, and clears it on restart.

### Changed
- **Default NSIS install directory changed from AppData to Program Files** (`${PROGRAMFILES}\KitsuNexus`).
  Users can still choose a custom location during install. Existing installs in AppData are not
  affected — the updater will continue to use whichever directory the previous install used.

## [1.0.66] - 2026-08-04

### Added
- **Discord Activity (live VRChat status panel) + an official shared Discord bot mode**,
  backed by a new standalone backend service that lives on its own branch in this repo
  ([`feature/discord-backend-server`](https://github.com/NekoSuneProjects/KitsuNexus/tree/feature/discord-backend-server),
  its own `package.json`/Docker deployment) rather than as a subfolder of the Electron app —
  it's never bundled into an installer. This exists because a bot token — and the OAuth client
  secret needed to identify users — can never be safely shipped inside a distributed Electron
  app (the asar is trivially unpackable), so both now live only on this backend, which the
  desktop app talks to over an authenticated HTTP API instead.
  - The backend runs a persistent `discord.js` gateway connection for the shared bot
    (`discordBotGateway.js`), a Discord OAuth2 "identify" code exchange that never leaves the
    server (`auth.js`, `routes/oauth.js`), a live VRChat status feed pushed by each desktop
    client and re-filtered server-side through the same join/active/ask/busy privacy gate
    already used for Rich Presence (`statusStore.js`, `routes/status.js`), and a static
    Discord Activity iframe frontend (`public/activity/`) using `@discord/embedded-app-sdk`.
  - Electron gained a "Log in with Discord" flow (`modules/oauth/providers/discordIdentity.js`,
    modeled on the existing Twitch loopback OAuth pattern), a periodic status pusher
    (`modules/integrations/discord/statusPush.js`, fed by a new `getVrcContextSnapshot()` getter
    on `discord.js` so it reuses rather than re-derives the existing Rich Presence data), and an
    "official bot" mode on the Voice Bot card (`discordBot.js`'s new `startOfficialBot`/
    `stopOfficialBot`/`setMuteOfficial`/`setDeafOfficial`) that polls the backend instead of
    running a local token-based gateway client, producing the identical state shape so the
    existing OSC/chatbox pipeline needed no changes.
  - Defaults to the official `https://kitsunexus.nekosunevr.co.uk` deployment
    (`DEFAULT_NEKOSUNE_BACKEND_URL` in `main.js`), but — unlike the locked RPC app ID — this is
    intentionally user-overridable: a new "Backend URL" field on the Voice Bot card
    (`nekosuneBackendUrl` setting) lets self-hosters point the app at their own deployment
    instead, since a self-hoster runs their own bot/OAuth app entirely and needs nothing from
    the official one.
  - **Not deployed by this session** — implemented and locally verified in isolation (backend
    routes exercised directly over HTTP; every changed/new file passed `node --check` and a
    plain-Node require-resolution check), but end-to-end use requires actually deploying the
    official host, filling in that branch's `.env` secrets, and one-time Discord Developer
    Portal setup (OAuth redirect + Activities URL Mapping) documented in that branch's
    `README.md`.

### Changed
- **Discord Rich Presence Application ID is now fixed and no longer user-editable.** Previously
  the "Discord Application (Client) ID" field defaulted to a shipped ID but users could freely
  edit or clear it. It's now pinned to `1536095795667795998` at every layer — the input in the
  Discord tab (`index.html`) is disabled/readonly, `renderer.js` forces the saved config and every
  outgoing `discord:start` payload to this ID regardless of what's stored, and `main.js`'s
  `discord:start` IPC handler overwrites `clientId` on the way into `startDiscord()` as a final
  backstop. The Discord Voice Bot's separate "Application ID (for invite)" field is unaffected —
  that's an optional user-supplied bot app ID, unrelated to Rich Presence.

### Fixed
- **"Invite link" on the Voice Bot card always showed "Connect first, or enter the Application
  ID..." when the official KitsuNexus bot mode was selected**, even though that message only
  makes sense for the bring-your-own-bot mode. Root cause: the button's click handler always
  called the own-bot `api.botInvite()` path regardless of which mode was active, and the
  official bot mode never sets `discordBot.js`'s internal `appId` (that only gets set by a real
  gateway login, which official mode doesn't do). Fixed by branching on the selected mode: in
  official mode, the button now opens the backend's web dashboard
  (`<backend URL>/dashboard`, new `nekosune:getBackendUrl` IPC handler + `api.openExternal`) in
  the system browser instead, since that's the actual way to add the official bot to a server.

## [1.0.65] - 2026-07-28

### Added
- **Weather is now a first-class Chatbox source**, same as Now Playing/Stats/Heart Rate: a
  "Weather" row on the Chatbox tab's per-source grid with its own Off / Own line / Rotate toggle
  (`modules/vrchat/chatbox/chatboxComposer.js`). Previously the only way to see weather in
  VRChat's chatbox was to manually type the undocumented `{weather}` token into a Status preset,
  where it silently competed with every other preset for the single shared rotation slot — easy
  to set up and still never actually see it show up. `{weather}` still works in presets too. Also
  added `{weather}` to the Chatbox tab's "Show all tokens" reference list, where it was missing
  entirely.

### Fixed
- **Linux build could freeze into "Not Responding"** when using OSCQR/ShazamOSC's capture-source
  picker. Root cause: `oscApps:captureSources` (`main.js`) called `desktopCapturer.getSources()`
  with no error handling and no timeout — under Wayland (GNOME/KDE's default now) without a
  PipeWire screen-cast portal available, that call can hang indefinitely instead of failing,
  leaving the awaiting main-process IPC handler stuck forever and freezing the whole app, not
  just erroring in the OSC Apps tab (which is the "Failed to get sources" message actually
  reported). Fixed by: enabling Chromium's PipeWire capturer + Ozone auto platform hint on Linux
  startup so capture has a real chance of working under Wayland; wrapping both
  `desktopCapturer.getSources()` call sites in a 6s timeout race so a missing portal fails fast
  instead of hanging forever; and having the IPC handler resolve with an `error` field instead of
  rejecting, so the renderer always gets an answer either way.
- **`crashGuard.js` (auto-rejoin after a real VRChat crash) had no platform guard** and ran
  Windows-only commands (`tasklist`, `reg query`, PowerShell `Get-WinEvent`) unconditionally every
  15 seconds on every platform, including Linux/Mac, where those commands don't exist — each tick
  spawned a shell that just failed (ENOENT) for a feature that could never actually detect a
  crash there anyway. Now a no-op off Windows, matching every other Windows-only module in this
  codebase.
- **Packaging: `koffi`'s native binaries (used by the VR Overlay's OpenVR bindings) weren't in
  `asarUnpack`**, so on any platform they'd fail to `dlopen` from inside the packaged app.asar the
  moment that code path is required. Added `node_modules/koffi/**/*` to `asarUnpack`.
- **Packaging: the Linux build had no `files` override**, unlike Windows, so it silently inherited
  the broad top-level `files: ["**/*"]` glob and shipped extra non-runtime files the Windows
  installer already excludes. Linux now uses the same explicit file whitelist as Windows.

## [1.0.64] - 2026-07-24

### Fixed
- **Home tab VRChat News section now actually shows news and stays up to date.**
  A background poller runs every 5 minutes, merges new articles into the
  persisted cache, and pushes the result to the renderer automatically — the
  home tab refreshes without the user having to click anything. Items are
  accumulated across sessions (deduped by URL, capped at 30, newest first), so
  previously-seen news is never lost when the feed rolls older items off.
  A manual ↻ refresh button and "X ago" last-updated label are shown in the
  news card header. On fetch failure the cached list is shown with a note; if
  nothing is cached yet a Retry button appears instead of a dead "Could not
  load news" message.
- **News card is now a scrollable area** (max 320 px, thin auto-scrollbar) so
  all accumulated articles are reachable without the card growing unbounded.
  RSS fetch limit raised from 6 to 20 items per poll so the list fills quickly.

## [1.0.63] - 2026-07-23

### Fixed
- **Auto-updater now actually installs the new version instead of silently claiming success.**
  Root cause: Node's `execFile` calls `CreateProcess` and waits for the NSIS stub process, which
  exits immediately when UAC elevation is involved — the actual elevated installer runs in a
  separate process that `execFile` never waits for. Fixed by driving NSIS installs through
  PowerShell `Start-Process -Wait`, which correctly blocks until the elevated process finishes.
- **Updater now performs a clean uninstall before installing the new version.** Before downloading,
  it reads the current install directory and uninstall path from the Windows registry. After
  download, it runs the existing uninstaller `/S` first (removing stale files), then runs the new
  installer `/S /D=<originalDir>` so the new version lands in exactly the same place the user
  originally chose. Registry info is captured before uninstalling since the uninstaller removes
  those keys.
- **Updater window now shows a real-time step list** (Waiting → Downloading → Removing old version
  → Installing → Relaunching) with animated spinner on the active step and a green checkmark on
  each completed step, replacing the single indeterminate spinner during the install phase.

### Added
- **VRChat Quick Launch profiles now get automatic, non-colliding OSC ports.** Profile 0 keeps
  VRChat's own defaults (send 9000 / receive 9001); every other profile N is launched with
  `--osc=9000+2N:127.0.0.1:9001+2N` (VRChat's real, documented `--osc=<inPort>:<outIP>:<outPort>`
  launch flag — no proxy needed). Each profile row shows its computed ports. Non-default
  profiles' ports are automatically mirrored into Settings → OSC's existing "extra targets"/
  "extra receivers" lists as soon as a profile is added/edited/removed, so Chatbox/AudioLink/
  avatar-param OSC reaches every simultaneously-launched VRChat instance without manually typing
  ports into Settings. Only entries Quick Launch itself added are ever touched (tracked via a
  `quickLaunchOscManaged` settings key), so any OSC targets/receivers you configured by hand are
  left alone.

## [1.0.62] - 2026-07-19

### Added
- **VRChat Quick Launch tab** (`modules/vrchat/launcher/quickLaunch.js`, new `#quicklaunch`
  sidebar tab) — launch multiple simultaneous VRChat game clients, each signed into a different
  account. Design researched from [VRCNext](https://github.com/shinyflvre/VRCNext)
  (`RelayController.cs`'s launch-and-join flow) and a community VRC Quick Launcher's UI, adapted
  to this app's own launch mechanism:
  - Each **profile** is passed VRChat's own `--profile=N` launch flag (real, undocumented, the
    same flag VRCNext uses) — every index gets a fully independent local settings/login state, so
    N processes can each be signed into a different account at once, not just N windows of the
    same account.
  - Per-profile launch options map to real VRChat CLI flags: VR/desktop toggle (omits/adds
    `--no-vr`), Debug GUI (`--enable-debug-gui`), SDK log levels (`--enable-sdk-log-levels`),
    UDON debug logging (`--enable-udon-debug-logging`), max FPS (`--fps=N`), plus a free-text
    custom-parameters field appended as discrete argv entries (never shell-concatenated, so it
    can't be used for command injection).
  - **Instance info** has four modes: Create (calls the existing `vrchatApi.createInstance` /
    `vrchat:createInstance` IPC handler once per Launch-all batch, so every selected profile joins
    the *same* fresh instance together, not each their own), Join (paste an existing instance
    location string), Local, and None — Create/Join build a `vrchat://launch?ref=vrchat.com&id=…`
    URI appended to the launch args.
  - The VRChat executable is **auto-detected** by reading the `HKCR\vrchat\shell\open\command`
    registry key VRChat's own installer registers for the `vrchat://` URI handler (the same key
    `modules/vrchat/tools/crashGuard.js` already reads the other direction for crash-rejoin),
    resolving to `start_protected_game.exe` next to it — this finds the real install path
    regardless of which drive/Steam library it's on, with a manual Browse override stored in
    settings for anyone it doesn't find. Launches the game exe **directly** (`spawn`, not through
    `steam://`/`-applaunch`), so Steam doesn't need to be running and custom args are never
    stripped the way the `steam://` protocol strips them.
  - "Launch selected" stages launches ~2s apart rather than all at once, so several simultaneous
    game-client cold starts don't thrash disk/GPU init.
  - Deferred to a follow-up (tracked in `TODO.md`): per-instance OSC port remap, MIDI device
    selection, and automatic window-tiling ("Auto-layout") — not built this round.

### Fixed
- **Auto-updater could fail with an opaque "Command failed: ...Setup-x.x.x.exe /S"** and no way
  to recover short of hunting down the downloaded installer manually (`updater/main.js`). Root
  cause: the updater only waited for the old app's PID to disappear (`waitForPidExit`), then a
  flat 500ms grace period, before running the silent NSIS install (`/S`) exactly once via
  `execFile`, with no retry and no captured stdout/stderr/exit code — so any lingering file lock
  (a subprocess not fully torn down, Windows Defender/AV scanning the fresh download, etc.) turned
  into an unrecoverable, unexplained dead end. Now:
  - `waitUntilFileUnlocked()` polls (up to 12× / 300ms apart) whether the install target can
    actually be renamed-to-itself — a real "is it free yet" check — instead of trusting a flat
    delay after "the pid is gone".
  - The silent install itself retries up to 3× with a 1.5s backoff before giving up.
  - Failures now surface the real exit code / captured stderr instead of Node's generic
    `execFile` message.
  - The updater window (`updater/index.html` / `updater/renderer.js`) shows **Retry** (re-runs
    just the install step against the already-downloaded file, no re-download needed) and
    **Open download folder** buttons on failure instead of a static, dead-end error message.
  - The updater helper now has its own `requestSingleInstanceLock()` (mirroring the main app's),
    so a previously stuck/crashed updater window can't block a fresh update attempt.
- **VRChat News card could show "Could not load news." with no way to tell why** (`main.js`'s
  `vrchat:news` handler), with no fallback even if news had loaded fine moments earlier. Direct
  testing against the live `hello.vrchat.com` RSS feed found no reproducible fetch/parse bug in
  the code itself, so this is a resilience hardening rather than a specific root-cause fix:
  - One retry (800ms delay) on fetch/parse failure before giving up.
  - The XML parser now passes an `onError` callback (current `@xmldom/xmldom` API) so a feed
    parsing hiccup is logged via `console.error` instead of silently vanishing.
  - The last successfully fetched news list is cached (`settings` → `vrchatNewsCache`) and served
    — marked with a small "(cached)" note in the UI — instead of blanking the whole card to an
    error string when a fetch genuinely fails.

## [1.0.61] - 2026-07-18

### Changed
- **Photo Relay now posts a rich Discord embed instead of a bare file upload**, when Screenshot
  Metadata is also turned on. Matches the format of the old relay-server setup: title "VRChat
  Photo Log Entry", world name linking to its VRChat page, every player linking to their VRChat
  profile (chunked across multiple fields if the player list is long), and the screenshot itself
  rendered inside the embed card (not a separate raw attachment below it). Metadata is embedded
  into the file first, then read back, so Photo Relay and Screenshot Metadata no longer race each
  other on the same new file. If Screenshot Metadata is off, Photo Relay uploads plain as before.

## [1.0.60] - 2026-07-18

### Added
- **Discord release announcements.** The release CI job now posts a Discord embed (username
  "KitsuNexus Release", app icon, changelog notes, and direct download links for whatever
  installers actually built) whenever a version tag is released. Opt-in via a
  `DISCORD_WEBHOOK_URL` repo secret — skips cleanly with no post if that secret isn't set.
- **Screenshot Metadata (Settings → Photo Relay page)** — VRCX-compatible metadata toggle.
  When on, every new VRChat screenshot gets the current world, instance, and the players who
  were with you embedded as a `Description` PNG chunk, in the exact same iTXt chunk format and
  JSON shape [VRCX](https://github.com/vrcx-team/VRCX) itself writes (verified against VRCX's
  own source), so tools built to read VRCX's metadata can read files this app writes too. The
  image pixels are untouched — only invisible metadata is added. Off by default.

### Fixed
- **VRChat photos folder was always assumed to be `Pictures\VRChat`**, even when VRChat's own
  `config.json` (`AppData\LocalLow\VRChat\VRChat\config.json`) redirects screenshots to a custom
  `picture_output_folder` (e.g. a different drive). The Media Library, the background picker's
  "Load VRChat photos" browser, the folder-shortcut button, and Photo Relay (auto-upload to
  Discord) now all resolve the real folder from that config value live (re-read each time, no
  restart needed), falling back to the default `Pictures\VRChat` only when `config.json` is
  missing or doesn't set that key.

## [1.0.59] - 2026-07-18

### Added
- **Home dashboard** — new default landing tab (replaces Chatbox as the startup tab): a welcome
  hero with your avatar/display name/status, metric tiles (friends online, total VRChat players,
  Steam/Quest split), Quick Access shortcuts to every tab, a Recently Visited Worlds list pulled
  from the history log, and a VRChat News feed (latest 6 posts from hello.vrchat.com/blog,
  cached per home-tab visit, click-through opens in your browser).
- **Layout overhaul** — sidebar widened from 76px to 190px with icon + label on every nav button
  and visible section headers (VRChat / Social / General); brand area now shows the logo plus
  "KitsuNexus"; Launch button is a full-width pill; sidebar auto-collapses to 64px icon-only
  below 820px width; cards lift on hover (translateY -2px with an accent shadow).
- **Custom backgrounds** (Settings → Background) — 8 built-in gradient presets (Aurora, Neon,
  Sakura, Ocean, Forest, Gold, Void, Dusk), a custom image picker (stored as a file path, not
  base64), a VRChat photos browser (last 48 shots from `Pictures\VRChat`), and Dim (5–85%) /
  Blur (0–24px) sliders — all persisted across launches.
- **Trust level ladder** shown on the friend/user profile modal's info tab.
- **Pronouns and bio links** are now editable (load + save) in the profile editor.
- **Favorites backup** — export/import friend and world favourites to/from JSON.
- **Terror of Nowhere** — terror IDs now resolve to names via a cached `tonData` lookup.

### Fixed
- **Offline friends showed blank space instead of an avatar placeholder.**
- **Auto-updater could install to the wrong directory (critical).** The updater was downloading
  the `.msi` release asset and running it via `msiexec`, which installs to its own default path
  instead of the user's existing NSIS install directory, then relaunched the old binary. Fixed by
  preferring the NSIS `Setup.exe` asset and running it with `/S` for a silent in-place upgrade to
  the same registered directory, plus a registry-lookup fallback (`findRelaunchExe()`) for cases
  where the install path shifted between the old and new install.

## [1.0.58] - 2026-07-08

### Fixed
- **Supporters card always showed "No supporters linked yet"**, even with active supporters on
  the linkup site — the `app:supporters` handler in `main.js` called `axios.get(...)` but never
  actually required `axios` in that file, so every call threw `ReferenceError: axios is not
  defined` and was silently swallowed by the fail-soft `catch`. Added the missing `require`.
  Also fixed the About page collapsing a failed fetch and a genuinely empty supporter list into
  the same message — a real fetch error now shows "Could not load supporters (offline?)." instead
  of "No supporters linked yet", so this class of bug is visible next time instead of silent.

## [1.0.57] - 2026-07-08

### Added
- **Supporters card on the About page** — shows Patreon/Ko-fi supporters (via their linked
  Discord account on linkup.nekosunevr.co.uk) with their Discord avatar, name and platform on
  hover, linking out to the Patreon/Ko-fi pages. Includes a note pointing supporters who haven't
  linked yet to linkup.nekosunevr.co.uk so they show up too, and a message about how support
  helps fund ongoing development. Backed by a new public, unauthenticated endpoint on the linkup
  site (`GET /api/supporters`) — no API key, since embedding one in a shipped desktop app would
  just leak it to anyone who unpacks it; deliberately returns only non-sensitive fields (no
  email, no payment amounts, no banned users).
- **The Multi-line chatbox's Now Playing line now shows the progress bar and elapsed/duration
  time**, not just the bare song name. The `{songbar}`/`{songtime}` values were already computed
  and available to Status presets, they just weren't wired into this specific line - fixed by
  actually using them there too. Falls back to just the song name when a source doesn't report
  duration.

### Fixed
- **Discord Rich Presence's elapsed timer reset every time your status changed**, instead of
  showing how long the app has actually been running. Root cause: the code was reading a
  `startTime` property directly off the `discord-rpc` library's `Client` object - which doesn't
  actually exist (confirmed against the library's own source) - so the real timestamp anchor was
  always `undefined`, and Discord fell back to showing time-since-last-update instead of a fixed
  start time. Now anchors to a real timestamp taken once on connect and reused for every
  presence update afterward. Verified with a mocked Discord client: the timestamp stays
  identical across multiple simulated status changes.

## [1.0.56] - 2026-07-08

### Added
- **VirusTotal scanning in the release pipeline.** CI now submits the Windows installers
  (`.exe`/`.msi`) to VirusTotal and links the scan report in the release notes, so "installers
  are unsigned" doesn't have to be taken on faith. Opt-in via a `VT_API_KEY` repo secret (a free
  VirusTotal API key) — skips cleanly with no report section if that secret isn't set.

### Removed
- **macOS builds.** VRChat doesn't run on Mac, so a Mac build of a VRChat companion app wasn't
  serving a real purpose. Windows and Linux are unaffected.

### Known issues
- **VR Overlay (experimental, added in 1.0.55) doesn't work yet.** Real-headset testing found it
  fails with "table.CreateOverlay is not a function". Investigating why turned up something more
  serious: the straightforward fix (properly decoding the raw OpenVR interface pointer into
  callable functions) reliably **crashes the process** in this environment, reproduced three
  separate times through slightly different approaches — not just a JS error. Rather than ship a
  "fix" that trades a safe dead-end for a crash, the current safe-but-non-functional behavior is
  being left in place until this is solved properly. Still needs real work.

## [1.0.55] - 2026-07-08

### Added
- **VR Overlay (experimental)** — Settings → mirrors the app into a floating panel visible in
  your headset via SteamVR, so you don't have to tab out to desktop. First version is view-only
  (not yet clickable in VR — that's a planned follow-up once this base mirror is confirmed
  working on real hardware). Windows + SteamVR only. Talks to OpenVR via `koffi` (FFI) rather
  than a compiled native addon — no build step, lower risk than node-gyp. The function
  signatures/struct layout are transcribed directly from Valve's own `openvr_capi.h` (OpenVR's
  official C-compatible API surface for FFI bindings), not guessed. Verified live against a real,
  running SteamVR install on this machine: DLL discovery, initialization, and error handling all
  behave exactly as expected (including correctly detecting and reporting "no headset connected"
  rather than crashing) — the one thing that could **not** be verified in this environment is the
  actual overlay rendering itself (creating/showing/updating the panel), since that needs a
  physically connected, powered-on headset, which this dev machine doesn't have.

### Changed
- **Crash auto-rejoin now launches straight into VRChat via its own `vrchat://launch?id=...`
  protocol handler** (the same mechanism VRCX and other community tools use) instead of only
  opening the vrchat.com web page and hoping it hands off to the client. Confirmed the protocol
  handler registration and target command directly against a real VRChat install
  (`HKCR\vrchat\shell\open\command` → VRChat's own `launch.exe`). Falls back to the web link
  automatically if that registration isn't present for some reason.
- **The updater now always downloads to a temp folder**, never the install directory. It
  previously tried the install directory first (falling back to temp only if that looked
  unwritable), but that writability check isn't a reliable predictor on Windows — confirmed by a
  real `EPERM` failure downloading into `Program Files` despite the check passing.

## [1.0.54] - 2026-07-08

### Fixed
- **Local Whisper models were downloading (or trying to) into the wrong place, causing an
  "ENOTDIR" crash and models appearing to re-download every time.** `@huggingface/transformers`
  caches models under its own node_modules folder by default, which on a per-machine Windows
  install lives under Program Files - not writable by a normal user. Models now download into
  `<userData>/models/whisper/<repo>/<model>/...` instead, which is always writable and easy to
  find. Verified live: files land in exactly that structure, and re-running with the same model
  loads from disk with no network access at all (the file's timestamp doesn't change).
- **OCR screen-translate failed to start ("worker script...must be an absolute path")** — same
  root cause as an earlier ffmpeg fix this session: tesseract.js computes its worker script path
  via its own internal `__dirname`, which resolves to a path inside `app.asar` in a packaged
  build, and `worker_threads` can't load a script from inside an asar archive at all (unlike
  `require()`/`fs`, which Electron does transparently redirect). tesseract.js is unpacked from
  the asar already; now the worker path is explicitly patched to point at that unpacked copy.
  Verified by actually creating and tearing down a real tesseract worker with the fix applied.
- **Auto-rejoin ("crash recovery") treated a normal VRChat close as a crash.** It only checked
  whether VRChat.exe was still running - true for an actual crash AND for closing the game
  normally, so it couldn't tell them apart. It now only rejoins when Windows' own crash reporter
  (WER) has actually logged an "Application Error" event for VRChat.exe around the time it
  disappeared - a real crash (unhandled exception, access violation, etc.) always generates one,
  a normal quit never does. This was cross-checked against 26 real historical VRChat logs: none
  contained an actual engine/native crash dump (the "abrupt-looking" ones were just routine,
  non-fatal in-world Udon script exceptions), and VRChat's own clean-quit log marker only
  appeared in fewer than half of them - confirming that "the log doesn't end cleanly" alone
  would have kept false-positiving the way this bug report described.

## [1.0.53] - 2026-07-08

### Added
- **Standalone updater app** (`updater/`) — a small, separate Electron app with its own branded,
  animated UI (glowing/floating logo, shimmering progress bar) that owns the whole update
  experience: downloading the new release with a real progress bar, installing it, and
  relaunching KitsuNexus. It has to live outside the main app's own files, since it's the thing
  replacing them — packaged as a standalone `updater.exe` on Windows (a portable single-file
  build, no separate install step of its own), bundled inside the app on Mac/Linux. It's built
  fresh by CI for each platform and bundled directly into **both** the NSIS `Setup.exe` and the
  `.msi` installers, so it's always present after any install.
- **Cross-platform update support**: Windows runs the downloaded `.msi` via `msiexec` (fully
  verified — built, launched, and run through its real download→install-attempt flow in this
  session); Mac extracts the release `.zip` and swaps it in for the existing `.app` bundle; Linux
  replaces an AppImage in place, or hands a `.deb` to the desktop's own package-install UI since
  that needs root this helper can't safely provide unattended. **The Mac and Linux paths are
  implemented from documented platform behavior but have not been run on a real Mac or Linux
  machine** — flagging that honestly rather than claiming untested code as verified.

### Changed
- **The installer is no longer silent.** Earlier in this version's development it ran with
  `/passive` (a bare progress bar, easy to miss) — now the standalone updater's own window makes
  clear that an update is actively happening from download through relaunch.
- Reworked the whole update pipeline: the main app no longer downloads anything itself: it just
  hands the release asset URL to the standalone updater and quits.

### Fixed
- A bug in the standalone updater's "wait for the main app to fully exit" logic that could hang
  indefinitely if ever given PID 0 (a special value meaning "current process group" to
  `process.kill`, not a real caller PID) — found via direct testing, not just review.

## [1.0.52] - 2026-07-08

### Added
- **Voice assistant: time in other regions/timezones.** "What time is it in Eastern Time?"
  now actually answers for that region instead of always giving local time. The AI provider
  resolves the place to a real IANA timezone itself; a built-in alias table covering common
  USA/Canada/EU/Asia names (Eastern/Pacific/Mountain, Toronto/Vancouver, UK/EU/Germany/Greece,
  Japan/China/India/Singapore/Dubai, etc.) acts as a deterministic fallback for weaker/local
  models that don't reliably produce IANA names. Genuinely ambiguous regions ("Asia" alone spans
  ~9 time zones) get a clarifying question instead of a guess.
- **More local Whisper models: Medium, Large v3, and Large v3 Turbo** (OpenAI's own ~8x-faster
  distilled variant of Large v3 — this is "faster whisper" without needing a separate native
  runtime). Downloads happen automatically the first time a model is actually selected and used
  (never eagerly), with a real progress bar since the larger ones are multi-gigabyte; a model
  that's already been downloaded loads straight from cache.
- **Local Whisper now uses your GPU automatically, falling back to CPU** if none is available or
  usable (confirmed via a real DirectML pipeline creation, not just a device-name guess).
- **Voice assistant: "mic sensitivity" setting** (quiet room / normal / noisy room), and the
  minimum listen time now dynamically extends while you're still talking (up to 15s), only
  cutting off after a real pause — a 10-second command no longer gets truncated.

### Fixed
- **Voice assistant kept hearing "you" out of nowhere and burning through the cloud
  speech-to-text rate limit.** It was transcribing every listen cycle unconditionally, including
  ones that were just silence/room noise — which is exactly when Whisper is known to hallucinate
  short stock phrases like "you". Near-silent clips are now skipped before they're ever sent to
  transcription at all (fixes both the false "heard" spam and the wasted API quota), and a small
  filter catches the handful of known Whisper hallucination phrases as a second layer.
- Local Whisper's automatic GPU selection could crash outright ("DML EP can only be used with CPU
  EPs") because the library's own 'auto'/'gpu' device resolution mixes in a WebGPU provider that
  isn't actually usable from the main process. Fixed by picking the platform-appropriate GPU
  device explicitly (DirectML on Windows, CUDA on Linux, CoreML on Mac) with a real fallback to
  CPU if that fails to initialize.

## [1.0.51] - 2026-07-08

### Added
- **In-app update installs.** The "Update available" dialog no longer just opens a browser link
  for you to download and run manually — clicking "Download & install" now downloads the
  release's .msi directly (saved next to the current install, falling back to a temp folder if
  that location needs admin rights to write to), shows real download progress, then closes the
  app and runs the installer for you, relaunching KitsuNexus automatically once it's done. If a
  release doesn't have an .msi asset, it falls back to the old open-in-browser behavior.

## [1.0.50] - 2026-07-08

### Added
- **Voice assistant: "what time is it" / "what's the date today".** Answered directly from the
  system clock (a language model has no real way to know the actual current time), not sent to
  the AI provider or web search.

### Fixed
- **SOS instant-replay clips came out solid black.** The previous fix that made replay capture
  auto-prefer the actual VRChat *window* (over the whole screen) backfired: Chromium's
  window-level capture on Windows uses GDI/BitBlt, which can't see hardware-accelerated
  DirectX/Vulkan swapchain content and returns solid black for exactly the kind of window a game
  renders into. Reverted to capturing the whole screen, which goes through the Desktop
  Duplication API and correctly captures whatever the GPU actually drew. If VRChat runs on a
  second monitor, use the manual capture-source picker in Settings to choose that screen.

## [1.0.49] - 2026-07-08

### Changed
- **SOS instant-replay recording is now hardware-encoded (mp4/h264) instead of software-encoded
  (webm/vp8)**, on systems where Chromium exposes a hardware mp4 encoder (Windows via Media
  Foundation - the normal case). This offloads the *entire* background recording, not just the
  final export, off the CPU. Falls back to webm automatically if no hardware encoder is exposed.
- **Saving a clip no longer re-encodes with libx264 when it doesn't need to.** Previously every
  clip was fully re-encoded through software libx264 regardless of source codec, which is what
  was showing multiple `ffmpeg.exe` processes at very high CPU/GPU usage. Segments that are
  already mp4/h264+aac are now just stream-copied (remuxed) into the final file - effectively
  free, no re-encoding.
- **When a real transcode genuinely is needed** (older systems without a hardware mp4 recorder,
  or the rare stream-copy that doesn't line up), it now auto-detects and prefers a GPU encoder -
  NVENC (Nvidia), then Quick Sync (Intel), then AMF (AMD), each confirmed with a real throwaway
  encode rather than just a name check - before falling back to CPU (libx264) only if none of
  those are actually usable on this machine.

## [1.0.48] - 2026-07-08

### Added
- **Voice assistant is now also a VRChat world-creation brainstorming partner and a general,
  Alexa-like assistant** — weather, news/current events, general questions, small talk — while
  explicitly declining to help write, debug, or explain code.
- **Web search for the voice assistant**, user-selectable: a self-hosted **SearXNG** instance
  (JSON API) or **DuckDuckGo's** no-key Instant Answer API (limited — often returns nothing for
  ordinary queries, offered as a no-setup fallback). Used for "what's the weather", "what's the
  news", and anything else current/factual.

### Changed
- **The voice assistant never posts to the VRChat chatbox anymore.** Every response is spoken
  via TTS only.
- **SOS instant-replay clips are now real, playable .mp4 files** (previously .webm). The rolling
  buffer now rotates to a fresh self-contained recording every 10 seconds instead of pruning
  chunks from one continuous recording, and the main process stitches the kept segments together
  with a bundled ffmpeg and transcodes to H.264/AAC.
- **Screen-capture features (SOS instant-replay, OCR, Desktop STT, OSCQR/Shazam) now auto-prefer
  the actual VRChat window** instead of defaulting to the whole primary screen.

### Fixed
- **SOS instant-replay clips were corrupted/unplayable.** Root cause: pruning old chunks off a
  single continuous recording eventually dropped the one chunk holding the file's container
  header, so exported clips had no valid header at all (a static/garbage frame in most players).
  Fixed by the segment-rotation rework above — verified end-to-end with a generated test clip
  that now decodes cleanly.
- **Avatar Scaling's hotkey recorder gave no reason when it failed ("hotkey broken, doesn't
  save").** If the underlying keyboard-hook process couldn't actually start (blocked by
  antivirus, a restrictive PowerShell execution policy, etc.), "Record" silently sat until an 8s
  timeout with the same generic "no key captured" message, indistinguishable from just not
  pressing anything in time — and since nothing was ever captured, nothing was ever saved. It now
  surfaces the real reason after a 2.5s health check instead.

## [1.0.47] - 2026-07-08

### Fixed
- **Voice assistant's "who's online" always said nobody was, even when friends were.** It was
  calling the VRChat API method whose friend objects never carry an `online` flag at all (that
  flag only exists on the *reconciled* all-friends call, which fetches the online and offline
  buckets separately and tags each). Every friend's `online` was `undefined`, so the online
  filter was always empty. Switched to the reconciled call; verified against the real API
  response shape.

## [1.0.46] - 2026-07-08

### Fixed
- **Avatar Scaling's scale reset to 1.00m on every restart** — it was never saved at all,
  only its enable/safety/smoothing/hotkey settings were. Now saves (debounced) and restores on
  boot. Also fixed the "Safety limits" checkbox silently defaulting to *off* on a fresh install
  despite showing checked in the UI.
- **Audited settings persistence across the whole app** after the above — cross-referenced all
  249 input/select/textarea fields against what actually gets saved/restored. Found and fixed
  two more real gaps: the VR gear battery toggle had no persistence at all (same bug pattern as
  Avatar Scaling), and Rusk Laserdome / Twitch Interactive fields only saved when you clicked
  Start, losing any edit made while already running. Everything else checked out as either
  already persisting correctly through a generic save, or intentionally transient (search
  boxes, one-off action parameters, live faders, credential fields that save on Connect).

## [1.0.45] - 2026-07-08

### Fixed
- **"Sorry, I couldn't reach my brain just now" gave no way to diagnose the problem.** The
  voice assistant's command-interpretation call was swallowing the real HTTP error and always
  showing the same generic message. Now shows the actual cause (bad API key, connection
  refused, etc.) directly in the reply, and validates upfront that an AI provider is configured
  at all before starting to listen, instead of only finding out on the first spoken command.

## [1.0.44] - 2026-07-08

### Fixed
- **Voice assistant was listening to the wrong audio source.** It used desktop/system-audio
  capture (`getDisplayMedia`, what's playing through your speakers) for the wake-word loop, so
  it could never hear you speak no matter which microphone was selected elsewhere. Now listens
  through an actual microphone with its own selectable input device. The instant-replay
  screen-capture used for SOS clips is now a separate, opt-in checkbox instead of sharing the
  same (wrong) stream.
- **TikTok TTS had no voice picker** in the unified Text-to-Speech card — always used the
  hardcoded default voice. Added a voice select (same list as before), and removed the old
  now-redundant standalone "TikTok TTS" card.

## [1.0.43] - 2026-07-08

### Added
- **SOS clips are now saved locally** to `Videos/KitsuNexus/` (folder created automatically
  if it doesn't exist), independent of whether a Discord webhook is configured for sharing them
  with trusted friends — the clip is never lost to a missing/failed upload.

### Fixed
- **Voice assistant silently not responding.** The most common cause: the cloud speech-to-text
  engine was selected with no API key ever entered, so every clip failed transcription with a
  generic error indistinguishable from "the wake word didn't match." Starting the assistant now
  validates this upfront and fails immediately with a clear, specific message. The status line
  also now shows the actual configured wake word, and shows what was transcribed even when it
  doesn't match the wake word, making it obvious whether speech is being heard at all.

## [1.0.42] - 2026-07-07

### Added
- **11 more TTS engines**, ported from [TTS-Voice-Wizard](https://github.com/VRCWizard/TTS-Voice-Wizard)
  for feature parity: OpenAI TTS, Google Cloud TTS, Azure Cognitive Speech, Amazon Polly, IBM
  Watson TTS, Deepgram Aura, VoiceForge, UberDuck, TTS Monster, GLaDOS TTS (self-hosted), and
  Moonbase Voices (self-hosted local app) — 15 engines total now selectable in the Translation
  tab. Where the reference project proxies an engine through its own paid backend (Google, IBM
  Watson, Deepgram), this calls the real vendor API directly with your own credentials instead.

### Fixed
- **TikTok TTS was broken** (its one hardcoded community proxy had gone down). Now tries a
  short list of known-working proxies in order and checks every response field name different
  proxies use, instead of just one.
- **Packaged-build crash**: "Could not start screen capture — worker script... must be an
  absolute path" (OCR), and local Whisper would have hit the same class of failure. Added
  `build.asarUnpack` for `tesseract.js`/`tesseract.js-core` (worker_threads script) and
  `@huggingface/transformers`'s native-binary dependencies (`onnxruntime-node`, `sharp`) — none
  of those can load from inside an asar archive. Only reproduces in an installed build, not
  `npm start`.

## [1.0.41] - 2026-07-07

### Added
- **Avatar Scaling.** New OSC card using VRChat's native `/avatar/eyeheight*` height-scaling
  API — works on any avatar, no exposed avatar parameters needed. Safety limits, save-scale-
  between-worlds, smoothing, and global hold-to-scale hotkeys (via a PowerShell
  `System.Speech`/`WH_KEYBOARD_LL`-style hook, no bundled native binary).
- **Translator.** New Settings card — DeepL, Google Translate, LibreTranslate (including a
  ready-to-use NekoSuneVR-hosted instance), and MyMemory (no key needed), with an optional
  "fix grammar with AI first" pass through the existing IntelliChat provider.
- **Live Typing chatbox.** Sends as you type (throttled), shows VRChat's real 144-char
  overflow behavior ("…" + tail) live, with an optional translate-before-send toggle.
- **Localization.** Full i18n foundation — first-run language picker, live language switching
  (no restart), 102 seeded languages. Covers the sidebar nav, common buttons, and all new UI
  added this release; broader legacy-string coverage is ongoing.
- **Desktop speech-to-text.** Listens to shared desktop/system audio and transcribes it, both
  cloud (OpenAI/Groq Whisper) and fully local/offline (WASM Whisper), feeding into the
  Translator and chatbox/TTS.
- **OCR screen-translate.** Reads on-screen text from a shared window (e.g. VRChat) and
  translates it to chatbox.
- **Text-to-speech**, four selectable engines: Windows built-in (SAPI), TikTok TTS, ElevenLabs
  (cloud), and self-hosted (Piper/XTTS/other), plus an output-device picker.
- **Voice assistant.** Wake-word activated ("Nova" by default, customizable) — ask about a
  friend's online status and world, who's online, your own status, or change your status text
  (never the bio). Manual-only SOS (spoken command or button) invites a configured trusted-
  friends list and shares a rolling instant-replay clip (1/5/10 min) via a Discord webhook.
  Includes a soft, text-based emotional check-in that only ever asks if you're okay — it never
  auto-triggers anything.

### Fixed
- **KAT (KillFrenzy AvatarText) sync-param auto-detection.** Previously under-detected sync
  params (e.g. reporting 4 on a 16-param avatar) because the probe reset before VRChat's
  throttled OSC echoes had a chance to arrive. Now holds the probe for longer and also checks
  VRChat's own avatar OSC config file directly. Added a manual override as a fallback.

## [1.0.40] - 2026-07-07

### Added
- **Customizable media progress tokens.** Status presets can now include Now Playing
  timestamp/progress values, and `{songbar}` supports selectable styles — bars, stars,
  diamonds, dots, squares, and thin blocks.

## [1.0.39] - 2026-07-07

### Fixed
- **Weather chatbox token.** `{weather}` is now exposed in the chatbox token map and formats
  without the location prefix, while the Weather page itself still shows the location.

## [1.0.38] - 2026-07-07

### Added
- **Translation page.** Dedicated sidebar page for the Translator, IntelliChat AI provider,
  and TikTok TTS voice test cards, with hosted (NekoSuneVR) and custom translation-endpoint
  defaults plus a NekoSuneVR Ollama preset.
- **Expanded avatar search providers.** Added VRCX vrcdb, Paw API VRCX, NekoSuneVR Avatar
  Search, avtr.zip VRCX, avtrdb VRCX, and WorldBalancer VRCX as selectable/default providers,
  with a more flexible response parser (handles more field-name variants, `items` arrays, and
  now carries a `performance` rating through).
- **Multi-client OSC send/receive.** KAT and Avatar Scaling (and Discord Rich Presence OSC)
  can mirror to extra OSC targets, not just the primary send port.
- **KAT avatar-config detection.** In addition to probing, KAT now reads VRChat's own per-
  avatar OSC config JSON directly to detect the exact sync-param count when available.
- **Notification history / archive.** Removed, resolved, and cleared notifications are now
  archived to a `notification_history` table instead of just being deleted, and the
  notification list can be reconciled against the currently-active set.

### Changed
- **Avatar Scaling range improvements.**
- **TikTok follower tracking auto-start.**
- Moved ToN Tablet OSC and Emerald Sound System into the Terrors page; updated README feature
  coverage.

## [1.0.37] - 2026-07-07

### Changed
- **Sidebar icon manifest.** Documented the current icon set, moved Ranks/About into their
  live tab positions, and marked the old `osccontrol` icon as legacy/unused.

## [1.0.36] - 2026-07-07

### Added
- **Localization foundation.** i18n locale loading, a first-run/Settings language picker, and
  the first batch of seeded locales (coverage still ongoing at this point).
- **Translator provider settings** and **Live Typing chatbox** support.
- **Avatar Scaling** with global hotkeys.
- **KAT sync-parameter controls** (manual override alongside auto-detect).

## [1.0.35] - 2026-07-01

### Added
- **User-selectable theme picker.** New "🎨 Theme" card in Settings with a dropdown
  covering every theme (Auto, Black & Green, Black & Purple, Black & Pink, Black &
  Cyan, Black & Gold, Midnight, Dark, Neon, Pink, Green, Rainbow, Light). The choice
  is saved and re-applied live without a restart.
- **Four new "black & ___" themes.** Black & Purple, Black & Pink, Black & Cyan, and
  Black & Gold — modern near-black backgrounds with a single accent color.

### Changed
- **New default theme: Black & Green.** Replaces the old bright/saturated green that
  was previously hardcoded as the year-round default outside holiday windows.
- **Seasonal event themes now override any custom theme pick.** Halloween, Christmas,
  Pride, and Easter always take over during their date window even if you've picked a
  specific theme, then your pick automatically resumes once the event ends. Previously
  themes were either fully seasonal or (with the new picker) fully manual; now the two
  compose. Re-checks every 30 minutes so a window opening/closing mid-session still
  recolors without a restart.

## [1.0.34] - 2026-06-29

### Added
- **Integrated NekoAvatarLocker.** A new sidebar page imports and verifies signed
  `.nalown` ownership packages, keeps them in an encrypted AppData vault, migrates an
  existing NekoAvatarLocker desktop vault, exports packages, signs creator templates,
  and sends Locked/Partial/Unlocked plus per-feature group states to VRChat over OSC.
  Creator private keys and unrelated Android/Unity/build files are never bundled.
- **Avatar Locker sidebar artwork.** Added a matching white transparent lock-and-avatar
  icon generated for the existing navigation icon style.
- **OAuth Accounts sidebar.** Twitch Client ID, optional secret, channel, redirect URL,
  login and token management now have one shared page used by follower tracking and
  Twitch Interactive. The provider layout is ready for additional OAuth services.
- **OSC Apps hub.** Added an extensible sidebar page for avatar compatibility tools,
  starting with Rusk Laserdome OSC and native avatar integrations.
- **Native Rusk Laserdome compatibility.** An attributed MIT-licensed port tails new
  VRChat log data and restores `LD/Dead`, `LD/Team`, IR pickup, Duo weapon, Avi weapon,
  and UASRF weapon OSC parameters with individual feature toggles and optional backlog scan.
- **Twitch Interactive compatibility.** Twitch chat commands and channel-point reward
  redemptions can map to the single `twitch` integer used by Fooma's Twitch to VRChat
  Interaction System. Mappings, pulse duration and parameter name are saved locally,
  and the bridge resumes in the background when enabled.
- **OSC Realistic Leash compatibility.** Added native eight-direction movement for
  `MOF/MOB/MOL/MOR` and diagonal `MOFL/MOFR/MOBL/MOBR`, immediate release through
  uppercase `STOP`, plus `Jump`, backward `JumpS`, and leftward `JumpA`. Undocumented
  `JumpQ` is safely ignored by default with optional jump/forward/right mappings.
- **OSC Digital Clock compatibility.** Added a background sender for `OSCClock/MonthF`,
  `DayF`, `HourF`, `MinuteF`, and `DOWF`, preserving the original app's five-decimal
  `/127` float encoding and optional legacy `DoWF` weekday spelling.
- **Native OSCQR.** Added user-approved live screen/window capture, QR detection through
  `jsQR`, Spotify-link classification, AppData history, optional chatbox output, and
  compatible `OSCQR/*` triggers/status parameters.
- **Native ShazamOSC-style song recognition.** Added desktop system-audio capture,
  user-token AudD recognition, optional 25-second live mode, low-frequency bass output,
  match history and links, chatbox output, and compatible `ShazamOSC/*` parameters.

- **Extensible BLE heart-rate platform adapters.** Bluetooth SIG parsing and the
  Goodmans/FunDo protocol now live in separate `devices/ble/platforms` modules. The small
  `devices/ble/index.js` registry supplies one service list, platform detection, and a
  normalized BPM relay, with an adapter contract README for adding more watches.
- **Tidier Heart Rate layout.** Provider credentials, BLE/local devices, background
  behavior, Pulsoid forwarding, live BPM, and session history are grouped into responsive
  panels instead of one long settings column.
- **Beko Smooth Heartbeat / VRC Heart Rate OSC profile.** Every heart-rate source can now
  publish the current VRCOSC `Connected`, `Value`, `Normalised`, `Average`, and `Beat`
  parameters plus its legacy digit floats. An optional `HR` integer supports the older
  2.x Beko prefab without overwriting its internal `HBG/*` menu and audio controls.
- **Akaryu HeartRate OSC 3.0 profile.** Added `hr_percent`, `hr_connected`, and calculated
  `hr_beat` output with a configurable maximum BPM, while leaving the asset's local UI,
  placement, scale and opacity parameters under avatar-menu control.
- **Separate Pulsoid read and posting tokens.** OAuth now requests only
  `data:heart_rate:read`. Device relay has an independent manual posting-token field
  for `data:heart_rate:write`; tokens are never copied between the two.
- **Bluetooth LE heart-rate scanner.** The local-device provider can discover nearby
  BLE watches and monitors, show previously granted devices, handle pairing prompts,
  connect/reconnect over GATT, and stream the standard Bluetooth Heart Rate Service
  into the existing OSC, Discord, analytics, and optional Pulsoid relay pipeline.
  Includes a built-in **GMANS WATCH** adapter using its proprietary notification and
  measurement-trigger protocol.
- **Persistent BLE reconnect and diagnostics.** Selected watch IDs/names are cached in
  AppData and used to reacquire remembered devices. GATT setup now performs three clean
  retries, unexpected disconnects back off and reconnect in the background, and a
  watchdog restarts sessions that stop producing BPM. A rotating local debug log records
  discovery, pairing, GATT errors, GMANS frames, measurement triggers, and connection state.
- **GMANS raw-frame-aware watchdog.** Proprietary `AC` optical-sensor frames now count
  as connection activity, so the watchdog no longer resets a healthy GATT session while
  waiting for an `AB` BPM result. Zero optical samples get a clear wear/watch-mode hint,
  and pressing Connect again no longer restarts an already connected watch.
- **GMANS screen-off sensor wake fallback.** When the watch stays connected but returns
  repeated zero-value optical frames, the app can replay the captured official-app
  `FF00` connect handshake in BLE-sized fragments and retry the `A6` measurement command,
  aiming to start measurement without leaving the watch Heart Rate screen open.
  The wake is scheduled from the first zero-signal frame instead of waiting for several
  frames, since this firmware may emit asleep-state `AC` frames only every 30 seconds.
  Further captures show the `FF00` payload changes per connection, so this experimental
  replay is now disabled by default rather than presenting it as a reliable wake method.
- **GMANS firmware automatic heart-rate mode.** Reverse engineering the Goodmans Fit Pro
  APK exposed its FunDo/KCT `setAutoHeartData` (`09/92`) command. The device page can now
  enable all-day watch-side measurements at a configurable interval, save that choice in
  AppData, and restore it after reconnect. This works without leaving the watch Heart Rate
  screen open, although firmware may deliver periodic/history samples rather than a
  continuous live stream.
- **Generic heart-rate device bridge.** Unsupported watches and device adapters can
  now feed BPM directly into KitsuNexus through a loopback-only HTTP receiver.
  Common BPM JSON shapes and simple query-string input are accepted, and readings
  can optionally be forwarded to Pulsoid using a write-scoped token.
- **Configurable Pulsoid authorization.** The Heart Rate page uses Pulsoid's desktop
  Device Authorization Flow for read access and saves the resulting read token.
  It needs no redirect URI or client secret. The client ID and read scope live in one
  `providers/pulsoid/pulsoid.config.json` file.

### Changed
- **SpotiOSC and DiscordOSC moved into OSC Apps.** Their controls now sit beside the
  other OSC integrations, and the redundant standalone OSC Control sidebar page has
  been removed. The ToN Tablet refresh hook now correctly follows its Tools page.
- **Broader VRCOSC avatar compatibility.** Media now accepts `VRCOSC/Media/Play`,
  `Skip`/`Next`, and `Previous`; Discord accepts `VRCOSC/Discord/Mic` and publishes the
  Yeusepe DiscordOSC metadata flag. Digital Clock can also send normalized
  `VRCOSC/Clock/Hours` and `Minutes` floats plus raw `DateTime*` integer fields.
- **Expanded native SpotiOSC and DiscordOSC.** The separate OSC Apps cards now publish
  Windows media playback position/state, track-change events, Discord bot readiness,
  mute/deafen, voice user count and connection state. Spotify Jam invite links can be
  opened or created through Spotify's own UI.
- **Tidier integration source layout.** Reorganized the former flat integrations folder
  into documented `osc`, `ton`, `discord`, `media`, and `maintenance` areas.
  OSC features have individual QR, recognition, clock, leash and Laserdome folders, and
  every ToN file—including `tonOsc.js`—now lives together.
- **Consolidated Twitch and heart-rate layouts.** Twitch runtime features now live under
  `live/twitch`, reusable authorization lives under `oauth/providers`, and heart-rate code
  is grouped into `core`, `providers`, `devices`, and `osc` folders with contributor READMEs.
- **Pluggable song-recognition providers.** Replaced the hand-written AudD multipart
  client with the official MIT `@audd/sdk`, added the MIT ACRCloud client as a credentialed
  option/fallback, and added detection for an externally installed `node-shazam`. The
  GPL-2.0 node-shazam package is deliberately not redistributed by KitsuNexus.

## [1.0.33] - 2026-06-29

### Fixed
- **Sidebar nav buttons and launch button appeared squashed/oval after the
  1.0.32 layout fix.** Changing the app to `height: 100vh` gave the sidebar
  flex container a constrained height, causing CSS flex-shrink to compress items
  (buttons are not explicitly `flex-shrink: 0`). Added `.sidebar > * { flex-shrink: 0 }`
  so all children keep their declared size; the `flex:1` spacer (inline style)
  retains `flex-shrink: 1` and collapses first, then the sidebar scrolls.
- **User profile picture not appearing anywhere in the app.** `pickUser()` in
  `vrchatApi.js` was not including the `userIcon` / `profilePicOverride` /
  `currentAvatarThumbnailImageUrl` fields, so every avatar slot fell through to
  the fallback app logo. Added `userIcon` to `pickUser()` using the same
  priority order as the friends list renderer.

### Added
- **Your VRChat profile picture now shows at the bottom of the sidebar.** A small
  circular avatar appears above the clock rail once you are logged into VRChat.
  Clicking it opens your full profile card (same as clicking your profile in the
  right panel). It updates alongside the rest of the rightbar every 120 seconds.

## [1.0.32] - 2026-06-29

### Fixed
- **Sidebar scrolled off-screen when the main content area was tall.** The app
  layout used `min-height: 100vh` so the entire page could grow and scroll as one
  unit, pushing the sidebar out of view. Changed to a fixed `height: 100vh` layout
  with `overflow: hidden` on the body so the sidebar and main panel each scroll
  independently and the sidebar stays pinned at all times.
- **Sidebar button tooltips were invisible.** Tooltip labels were rendered as
  `position: absolute` children inside the sidebar, but the CSS spec forces
  `overflow-x` to `auto` whenever `overflow-y` is non-`visible`, so the sidebar
  clipped them silently. Replaced with a JavaScript tooltip that appends to `body`
  and uses `position: fixed`, so it appears correctly beside any button regardless
  of the sidebar's overflow setting.

### Added
- **Sidebar tooltips.** Hovering any nav button now shows a floating label with
  the button's name (e.g. "Friend Den", "History", "OSC Control"). The tooltip
  uses a body-level fixed element so it is never clipped by the sidebar.

## [1.0.31] - 2026-06-29

### Fixed
- **Discord Rich Presence staying blue after a VRChat status change.** The
  profile update handler never notified Discord — it relied on the 60-second
  poll, so RPC stayed stale until the next cycle. Now immediately calls
  `setVrcContext()` with the new mapped status as soon as the update succeeds.
- **Saving your profile wiped your VRChat bio.** `pickUser()` never included
  the `bio` field, so the profile editor textarea was always empty on load.
  Clicking Save then sent `bio: ""` to VRChat, clearing it silently. Fixed by
  including `bio` in the user object and blocking Save if the profile hasn't
  been loaded first.
- **Friend Den showing friends as unfriended and re-friended repeatedly.** The friend
  diff tracker was using VRChat's raw paginated API buckets, which silently drop friends
  mid-transition between online and offline states, causing false unfriend/refriend
  events to appear in History. The tracker now uses `getAllFriends()`, which reconciles
  against the authoritative `auth/user.friends` ID array so the list is stable and
  complete. The cache is also invalidated before each poll to guarantee fresh data.

### Added
- **Friend Den shows your real total friend count.** The count pill (e.g. `12/247`)
  now uses the authoritative total from your VRChat account instead of however many
  friends happened to load from the paginated API.
- **Sidebar is now drag-and-drop reorderable.** All nav buttons in the left lane can
  be dragged up or down to rearrange them. The order saves automatically and is
  restored on the next launch. Category labels, the clock, and other non-button
  elements stay fixed in place.

## [1.0.30] - 2026-06-18

### Fixed
- **Installer build was broken.** The packaging config pulled the `dist/` output and
  `.git/` folder back into the app bundle, inflating `app.asar` past 2 GB and failing
  the MSI build. The build now excludes `dist/`, `build-out/`, and `.git/`, producing
  much smaller installers. (No app behavior change from 1.0.29.)

## [1.0.29] - 2026-06-18

### Changed
- **Manual chatbox messages now stay pinned.** Sending a message from
  **💬 Send to VRChat chatbox** pins it for **1 minute 30 seconds** (overriding the
  automated rotation), then the chatbox returns to automated status. A live status
  line shows the countdown.

### Added
- **Chatbox message history.** A new **🕘 Message history** card lists your sent
  messages with a **↻ Repost** button (re-pin without retyping), per-entry delete,
  and **paging** (8 per page). History is persisted across app restarts.

## [1.0.28] - 2026-06-17

### Added
- **Heart rate avatar OSC parameters.** The heart-rate monitor now drives a set of
  avatar parameters over OSC (configured port, default 9000):
  - `HeartEchoes_Heart_Beat` (**int**) — live BPM.
  - `isHRActive` (**bool**) — true while monitoring is turned on.
  - `isHRConnected` (**bool**) — true when the provider (Pulsoid / HypeRate) has a live reading.
  - `isHRBeat` (**bool**) — pulses true briefly on each beat, timed from the current BPM.
  - `HeartBeatToggle` (**bool**) — flips state on each beat (for alternating animations).
  All reset to 0/false when monitoring stops or the connection drops.

## [1.0.27] - 2026-06-14

### Fixed
- **Component stats showing 0% for everything.** CPU and RAM are now read natively
  from Node's `os` module (CPU via load deltas, RAM via total/free) instead of relying
  on `systeminformation`'s WMI/PowerShell, which returns 0 on some locked-down / VM /
  broken-perf-counter PCs. systeminformation is still used (with the native value as a
  fallback) for the extras — CPU temp, GPU load/temp, VRAM.
- **Status presets / bio prefabs wouldn't save.** The "Save current" buttons used
  `window.prompt`, which Electron doesn't support (it silently returned null), so
  nothing was saved. Added a proper in-app prompt dialog; naming and saving works now.

## [1.0.26] - 2026-06-14

### Fixed
- **Now Playing not detecting on some PCs.** Two root causes addressed: the detector's
  5s timeout was too short for slower PCs' WinRT/PowerShell cold start (raised to 9s),
  and it effectively only surfaced a session when something was actively **Playing** —
  paused tracks now detect too. The card also shows the real reason when it fails
  (timeout / PowerShell blocked / no registered media apps) instead of a blank
  "No active session".

### Added
- **Media source dropdown.** Pick which app Now Playing follows (Auto by default) —
  fixes cases where someone else's audio/another app was being picked instead of
  Spotify. Lists every media session Windows reports, with status, and remembers your
  choice. Works on Windows 10 (1809+) and 11.

## [1.0.25] - 2026-06-14

### Added
- **ToN Tablet OSC now also drives Gridring** (pluslatte Grid_Ring_2). Added the
  `ToN_IsStarted` (round started) parameter; `ToN_RoundType` was already shared by
  name, so the one proxy now drives both the Terror Tablet and Gridring at once.

## [1.0.24] - 2026-06-14

### Added
- **ToN Tablet OSC proxy.** Forwards the core ToNSaveManager state the app already
  tracks (round type, terror, map, item, alive/opted-in/saboteur) to the avatar's
  `ToN_` parameters over OSC, so the Terror Tablet works driven by KitsuNexus.
  Numeric ids are forwarded raw from the WebSocket; ToNSaveManager still drives the
  full 134-float terror-grid buffer. Includes a **"Show raw WS"** debug view to verify
  the id mappings in-game. Toggle under OSC Control → ToN Tablet OSC.
- **Emerald Sound System (rf_ESS) controls.** Audio-reactive `rf_ESS/Float` (follows
  AudioLink volume) plus manual toggle buttons for `rf_ESS/Global/Have/Less/Set/Toggle`
  and a manual Float slider. Under OSC Control → Emerald Sound System.

## [1.0.23] - 2026-06-14

### Added
- **Window activity: "Show full window title" toggle.** The chatbox window line can
  now show the full window title (e.g. "renderer.js - KitsuNexus - Visual Studio
  Code") instead of just the app name ("Code"). Off by default; toggle under Window
  activity. Long titles are truncated so they fit the 144-char chatbox.

## [1.0.22] - 2026-06-14

### Added
- **Sidebar icons for the Community Ranks and About tabs** (`ranks.png`, `about.png`,
  256×256 transparent PNGs matching the existing set) — they now replace the 🏅/ℹ️
  emoji in the sidebar. The full icon set is complete.

## [1.0.21] - 2026-06-14

### Added
- **Overlay box background toggle (Solid / Thin / Hidden).** The OBS now-playing
  overlay can now thin or fully hide the box behind the card (text-only, with shadows
  for legibility) — per style, with a `?bg=solid|thin|hidden` URL override too. Note:
  this is the **OBS overlay**, not VRChat's in-game chatbox — VRChat renders the
  chatbox itself and exposes no OSC control over its background.
- Documented the two missing sidebar icons (`ranks.png`, `about.png`) in
  `assets/icons/README.md` for generation.

## [1.0.20] - 2026-06-14

### Changed
- **Trust ranks now mirror VRChat exactly (like the OGTrustRanks mod).** That mod
  doesn't compute ranks itself — it calls VRChat's still-present internal
  `APIUser.GetTrustRankEnum()` / `GetFriendlyDetailedNameForSocialRank()`, which keep
  producing Veteran & Legend (VRChat only hid the display). Those are driven by trust
  tags, so we map them the same way:
  `system_trust_legend` → **Legend**, `system_trust_veteran` → **Veteran**,
  `system_trust_trusted` → Trusted User, `system_trust_known` → Known User,
  `system_trust_basic` → User. Reverted the 1.0.19 join-year gating — `system_trust_veteran`
  genuinely IS the OG Veteran tier (so it's common by design), and **Legend** is reserved
  for the grandfathered legend tag, so true legends like Shadowriver show Legend.

## [1.0.19] - 2026-06-14

### Fixed
- **Almost everyone showed as "Veteran".** VRChat's `system_trust_veteran` tag is
  just its internal name for **Trusted User** — not the old Veteran rank — so mapping
  it to Veteran promoted every trusted user. Corrected the trust mapping to real rank
  names (top trust = Trusted User). Now:
  - **Legend** comes from the grandfathered legend tag (`system_legend` /
    `system_trust_legend`), so true legends (e.g. Shadowriver) show Legend.
  - **Veteran** is reserved for top-trust accounts old enough to have actually held
    it (joined ≤ 2019), so it's rare again — newer trusted users read as Trusted User.

## [1.0.18] - 2026-06-14

### Added
- **Friends' community rank from VRChat trust.** Friends now show an estimated
  KitsuNexus Community Rank read straight from their VRChat trust tags — so anyone
  who earned it shows a **Veteran** (top trust, `system_trust_veteran`) or **Legend**
  badge. Veteran/Legend pills appear in the right sidebar; Trusted-and-up in the
  Friend Den; and the full estimated rank (plus a ✦ VRC+ supporter marker) in the
  profile modal. Honours the OG-tiers toggle (hidden tiers cap at Trusted User).
  Requires Community Ranks to be enabled.

## [1.0.17] - 2026-06-14

### Fixed
- **Sidebar friends location showed raw HTML** (e.g. `<span class="wn" data-world="wrl…`).
  The world-name span from `fmtLocation` was being double-escaped, so it rendered as
  literal text instead of resolving to the world name. The location now displays
  correctly again in the right friends list.

## [1.0.16] - 2026-06-14

### Fixed
- **Friends no longer all show as "offline".** The reconciled list was deriving
  online/offline from each friend's `state` field, which VRChat's friends endpoint
  doesn't reliably send. We now trust the API's online/offline buckets and tag each
  friend with a reliable `online` flag.

### Changed
- **Right sidebar friends are now classified VRCX-style** from `location`, not `state`:
  🟢 **Online** (in a world), 🌐 **Active** (on the website), ⚫ **Offline** — plus
  Same World and your favorite-friend **categories**. The Friend Den distinguishes
  Active vs Online the same way.

### Added
- **Community Ranks tab with the OG toggle.** A new "Community Ranks" tab exposes the
  **Enable Community Ranks** switch and the **Show OG tiers (Veteran & Legend)** toggle,
  a live rank card with the score breakdown, and a leaderboard.
- **Clickable names in History.** Player join/leave (including everyone seen in a
  world/lobby), friend add/remove, name changes and alerts now have clickable names —
  click to open that user's profile (resolved by VRChat search).
- **Previous display names on profiles.** The profile modal now shows a "Previously
  known as" list, reconstructed from the local name-change history.

## [1.0.15] - 2026-06-14

### Fixed
- **Friends list no longer drops people.** VRChat's two paginated friend buckets
  (online / offline) don't always add up to your real friend list. We now reconcile
  against the authoritative account friend-id list and individually re-fetch any
  stragglers (VRCX-style), so missing friends show up again. New `getAllFriends()`.
- The left **Friend Den** now shows your **complete** list (was online-only) with
  paging, online-first ordering, and an honest "online / total" count.

### Added
- **Spoken-language flag badges.** Friends' VRChat `language_*` tags are rendered as
  flag emoji 🇯🇵🇬🇧🇰🇷 in the Friend Den, the right sidebar, and the profile modal so
  you can tell at a glance which languages someone speaks. (50+ languages mapped.)
- The **right sidebar** now lists **all** friends per group (paging cap removed; the
  panel scrolls), using the same reconciled, complete friend list.
- **KitsuNexus Community Ranks** (opt-in) — an independent community reputation
  system that brings back the spirit of the retired Veteran / Legend ranks. Off by
  default; toggle via `communityRanks.enabled` (and `ogMode` to show/hide the OG
  tiers). 0–1000 weighted scoring, anti-farming curves, SQLite-backed, with an
  optional REST surface. See `docs/community-ranks-spec.md`.

## [1.0.14] - 2026-06-13

### Fixed
- **Update dialog now renders Markdown.** The "Update available" release notes were
  showing raw `### Added`, `**bold**` and `` `code` `` text. Added a lightweight
  Markdown renderer (headings, bold, inline code, lists, links, dividers) so the notes
  display formatted, and raised the notes length so they're not cut off mid-section.

## [1.0.13] - 2026-06-13

### Added
- **Terrors of Nowhere works without ToNSaveManager.** A new log reader
  (`tonLogReader.js`) tails VRChat's own output log and parses ToN's lines directly —
  **save codes** (`[START]…[END]`), **round type + map** (`This round is taking place
  at …`), **terror IDs**, **deaths**, **round end**, **stuns** and **damage**. Verified
  against a real log: 16 rounds, 12 save codes, deaths/survivals/stuns all parsed.
- **Achievements auto-update from captured saves.** Every save code captured (from the
  log *or* ToNSaveManager) is auto-decoded and the unlocked achievements are marked on
  the board — so your achievements stay current with no manual steps and no
  ToNSaveManager. (ToN doesn't log achievements individually; the save code is the
  source, and we decode it.)

### Changed
- ToNSaveManager is now genuinely **optional** — the log reader is the default source;
  ToNSaveManager (when running) still adds the richest live data + lifetime stats and
  takes over while its WebSocket is connected.

## [1.0.12] - 2026-06-13

### Added
- **Custom sidebar icons.** The nav rail now uses a full set of custom icons (one per
  tab) instead of emoji — much clearer. Icons live in `assets/icons/<tab>.png` and are
  swapped in automatically; a missing file just keeps the emoji.
- **About page** — a new tab with the app version, what KitsuNexus is, that it's made
  by **NekoSuneVR**, links (GitHub, repository, releases, issues), a **Check for updates**
  button, and a **Contributors** list auto-detected from the GitHub repository.

### Changed
- **Notifications reworked.** The bell badge now counts **unread only** (not every cached
  item — fixes the count staying at e.g. "16" after you'd reviewed them). The bell opens a
  **tabbed popup** — 👋 Requests · 📨 Invites · 🔔 Alerts · 📣 Groups — each tab showing its
  unread count. **✓ Mark all read** clears the badge, and opening the bell marks them read.
  Group announcements/events now appear in the Groups tab.
- **ToNSaveManager is now labelled optional.** Reading ToN directly from VRChat's log
  (so it works without ToNSaveManager's WebSocket) is on the roadmap (see TODO).
- **Richer GitHub release notes** — releases now include the changelog's Added/Changed/
  Fixed sections and a downloads list, not just the compare link.

## [1.0.11] - 2026-06-13

### Added
- **Online count by platform.** The top-bar count now reads **🌐 Total** (all platforms,
  from VRChat) plus **🖥️ Steam** (PC desktop/PCVR, from Steam's public player-count API
  for VRChat) and **🥽 Quest** (everything non-Steam = total − Steam: Quest standalone,
  Meta Store, mobile). Same method the public VRChat metrics sites use; no extra keys.

## [1.0.10] - 2026-06-13

### Changed
- **VR-friendly save copy.** Tap anywhere on a backup row to copy its code to the
  clipboard — no need to highlight text (which you can't do in VR). Removed the
  read-only code textarea and the advanced raw decode/diff tools from the Save backups
  view; importing already reads your achievements automatically.

### Fixed
- **World now shows after an app restart/update.** The right-rail world + radar are
  primed from the current VRChat log on startup, instead of only updating on the next
  world change (which left it stuck on "Not in a world").
- **Avatar falls back to a VRChat icon** in the right-rail profile when you have no
  profile picture (or it fails to load), instead of the app logo / a broken image.

## [1.0.9] - 2026-06-13

### Changed
- **Import a save → instant catch-up.** Pasting your save code and clicking **Import &
  catch up** now automatically decodes your achievements and ticks them on the board in
  one step — no manual decode/apply, and it jumps you to the achievements view with a
  plain summary ("Imported from <name> — 13/200 achievements, 10 newly added"). The
  technical decode/diff tools are tucked into clearly-labelled **Advanced (developer)**
  sections you can ignore.

## [1.0.8] - 2026-06-13

### Added
- **Update checker** — on launch the app asks the GitHub Releases API for the latest
  version and, if a newer one exists, shows an "Update available" dialog with the
  release notes and two choices: **Install update** (opens the Windows installer
  download) or **Remind me later** (dismisses; it checks again next launch).
- **Reset all ToN data** — a button in the Terrors → Player data card clears every
  board unlock (achievements/items/rounds), all terrors/maps seen, and the round
  history, behind a confirmation. Save-code backups are kept (they have their own
  Clear button). Lifetime stats live in ToNSaveManager and repopulate on connect.

## [1.0.7] - 2026-06-13

### Added
- **Windows installers + release publishing** — the app now ships as an NSIS `.exe`
  setup and an `.msi`, built in CI for Windows/macOS/Linux. Fixed the GitHub Actions
  release job (write permission, publish on any tag, resilient to a failing OS leg).

## [1.0.6] - 2026-06-13

### Changed
- **Real ToN save decoder (replaces the 1.0.5 bitfield heuristic).** The save format
  was fully reverse-engineered from the decompiled world save engine: it's a four-layer
  obfuscation onion — `_convert` (custom Base64 alphabet) → 8-char seed prefix →
  scramble via Unity's `Random` (xorshift128, `Range(0,n)=next()%n`) → bytes + checksum
  → a length-prefixed field schema. The app now **fully decodes** an imported save:
  unscrambles it, verifies the checksum, and reads the **exact** achievement unlocks
  (and the save owner's name) — deterministic, no bit-order guessing. "Decode A → Apply
  to board" now lights up your true unlocks. The earlier 1.0.5 "achievement bitfield"
  guess was a false lead (the digit-runs it read were scramble artifacts) and has been
  removed.

## [1.0.5] - 2026-06-13

### Added
- **Locked / Unlocked filter on the Terrors reference board** — a new **All ·
  ✓ Unlocked · 🔒 Locked** toggle filters every category (achievements, terrors,
  items, locations, rounds) by unlock state. Combines with the existing search
  (names + unlock hints), and the header shows a live "showing N" count while a
  filter or search is active. Active category/filter buttons are now highlighted.
- **AudioLink avatar parameter reference** — the AudioLink tab and `docs/FEATURES.md`
  now document the exact OSC avatar parameters the app sends (Low/Bass/Mid/Treble/
  Volume/Peak floats `0.0–0.92` + `Beat` bool) and how to add them to an avatar.
- **Import a ToN save code** — paste a `[START]…[END]` code (from ToNSaveManager,
  another PC, or a friend) into the Save backups panel to store it alongside the
  auto-captured backups. Codes are validated and `[START]/[END]` + whitespace are
  stripped automatically.
- **Save decode / diff (structural)** — a new lossless decoder turns a save code
  into its exact record→field structure (values kept as strings so big bit-packed
  integers and leading zeros survive), and **diffs two saves** to list exactly which
  fields changed. The format is proprietary with no public schema, so fields are
  intentionally **left unlabeled** — diffing is the supported way to work out what
  each field means. The app does **not** guess/auto-mark board unlocks from a save.
- **Catch up from stats** — a one-click button recomputes the lifetime-stat
  milestone achievements from the latest ToNSaveManager stats snapshot.
- **Decode achievement unlocks → catch up board** — reverse-engineered the save
  format enough to read the **achievement bitfield** (200 unlocks packed into one
  big integer) out of an imported save. The Save backups panel can decode it,
  **preview** the unlocked achievements, then **Apply to board** to light up the matching
  achievements on the reference board. Only achievements that match a board entry
  are marked — nothing is guessed. The bit order is **confirmed LSB** (verified across
  two players via the reserved "placeholder" achievement slots), and the decoder
  auto-warns if a chosen order marks an unreleased achievement as unlocked. (Other
  unlock categories aren't reliably identifiable from one save — the format is
  variable-length, so use Save diff on two same-player saves to map those.)

## [1.0.4] - 2026-06-10

### Added
- **Friends' worlds with privacy** — the Friend Den, right-rail and user popup now
  show the **world name** a friend is in for joinable instances
  (Public / Friends / Friends+ / Group / Group+), the instance type, and their
  status message. **Invite-only, Invite+ and Group-members instances show
  "🔒 In private world"** and never leak the world name.
- **Self-invite & copy world URL** — for a friend in a joinable instance, the user
  popup has **➡️ Invite me here** (self-invite to their instance) and **📋 Copy
  world URL** (a `vrchat.com/home/launch?...` link). Private instances point to
  Request Invite instead. World names are cached to stay light on the API.

## [1.0.3] - 2026-06-09

### Added
- **Live achievement auto-unlock** — when the game fires an achievement (WS
  `TRACKER { event:"achievement" }`), it's marked unlocked on the board instantly
  with a toast.
- **Dated save backups** — the in-game save code (WS `SAVED` event) is captured
  automatically into a timestamped backup history (last 200). Copy any code back
  to your clipboard to paste in-game and restore. Included in export/import.
- **Auto-connect on the Terrors tab** — opening 👻 Terrors connects to
  ToNSaveManager and **keeps retrying every 5s until connected**, with a live
  status line (🟢 connected / round info / 🔴 retrying) and rolling stat,
  encounter and ✓-marker updates — no need to toggle anything on the Stats tab.
- **Built-in ToNSaveManager management** — Install / Start / Stop / Update the
  ToNSaveManager app from the Terrors tab (downloads the latest release from
  GitHub, extracts and runs it in the background — the same job as the official
  `update.bat`, built in). Optional **auto-launch on app start** so the WS source
  is always up. No more separate download/update step.
- **VR / desktop alerts** (via `@nekosuneprojects/vrnotications`) — achievement
  unlocks (and optionally new-terror encounters) pop a notification **with the
  achievement/terror art as the icon**, **auto-routed** by whether you're in VR:
  XSOverlay or OVR Toolkit overlay toast when running, otherwise a Windows desktop
  notification. Channel is selectable (Auto / XSOverlay / OVR Toolkit / Windows /
  Off) with a Test button on the Terrors tab.

## [1.0.2] - 2026-06-09

### Added
- **ToN Reference tab** (👻 Terrors) — a fully **native, in-app** board (no
  embeds / no iframes): browse **Achievements** (with unlock hints + tips + art),
  **Terrors** (with art, ✓-marked once you've encountered them), **Items**,
  **Locations** (✓-marked once visited) and **Round types**, all searchable.
- **Offline ToN reference cache** — the dataset is fetched from terror.moe
  (achievements + terror roster) and tontrack.me (locations / items / rounds),
  stored locally so the board works offline, and auto-refreshed (re-fetching
  picks up anything new the sites add). Includes a manual "Refresh" button.
- **Cached icons + locked/unlocked board** — all achievement & terror art is
  downloaded to a local icon cache. Entries render **grayed-out when locked** and
  in **full colour when unlocked**, with the "how to unlock" hint shown. Terrors &
  maps auto-unlock from live play; **click any entry to toggle** its unlocked
  state (persisted). Each category shows an `X/Y unlocked` count.
- **Offline round history** — every finished round (type, terror, map,
  survived/died, duration) is saved locally and shown as a history list.
- **Terror/map encounters** — tracks how many distinct terrors you've "bumped
  into" and maps you've seen across sessions, persisted between launches.
- **Export / Import player data** — back up or move your ToN stats, encounters
  and round history as a JSON file.
- **ToNSaveManager integration** (Terrors of Nowhere) — connects to
  ToNSaveManager's local WebSocket API (Stats tab, default port `11398`) and
  surfaces the live round (round type, terror, map, alive/opted-in status,
  players in instance) plus lifetime + per-session stats (rounds / deaths /
  survivals / win rate / damage taken / stuns / records). Auto-reconnects when
  ToNSaveManager is closed or restarted, can show its own chatbox line, and adds
  a `{ton*}` token family: `{ton}` `{tonround}` `{tonterror}` `{tonmap}`
  `{tonalive}` `{tonplayers}` `{tonrounds}` `{tondeaths}` `{tonsurvivals}`
  `{tonwinrate}` `{tondamage}` `{tonstuns}`. Requires ToNSaveManager's
  "WebSocket API" enabled.
- **ToN achievements** — a milestone achievement system derived from your ToN
  stats (15 badges across rounds played, survivals, deaths, damage taken, stuns
  and win rate). The ToN card shows a stats grid and the full achievement list
  split into **✓ Unlocked** and **🔒 Locked** (with live progress %), and pops a
  toast on the status line the moment a new one unlocks.
- **Create group instances** — pick a world (your worlds + favourites) with
  access (members / group+ / public) and region, created from the group modal.
- **VRCVideoCacher** — install/update + start/stop the local video-cache proxy
  from the VRChat Tools tab.
- **Bio prefabs** — save/load/edit/delete reusable bios in the Profile Editor.
- **Discord RP buttons without the Game SDK** — buttons now survive over the local
  IPC RPC via a richness ladder (art+buttons → buttons only → art only → text),
  instead of being permanently dropped on a single error.

### Changed
- **No native node-gyp modules** — replaced `node-window-manager` (which broke
  Windows/macOS CI builds via `extract-file-icon`) with the OS's own CLI for
  window activity (PowerShell / `osascript` / `xdotool`). Builds now need no
  C++/Python toolchain.

### Performance
- 429 rate-limit backoff is now honoured by every poller; pollers are staggered
  on launch; right-rail sections cap at 150 rows; all dynamic images are
  `loading="lazy" decoding="async"` to cut memory and prevent crashes.

## [1.0.1] - 2026-06-09

### Performance
- **Far fewer background processes** — fixed the "too many programs running" lag
  where the app spawned a constant churn of `powershell.exe` and `conhost.exe`
  ("Console Window") processes:
  - **System & Network stats** now route every CPU/GPU/RAM/temperature/network/
    ping query through a single, reused PowerShell session (via
    `systeminformation`'s persistent shell) instead of spawning a brand-new
    `powershell.exe` (+ `conhost.exe`) for *every* reading. The shell is
    ref-counted: started when the first poller turns on, released when the last
    one turns off.
  - **Window Activity** polling slowed from every 3s to every 10s (5s floor),
    cutting its PowerShell spawns by ~70%.
  - **System Stats** poll interval relaxed 3s → 5s; **Network Stats** 3s → 5s.

## [1.0.0] - 2026-06-09

🎉 First release of **KitsuNexus** — a standalone VRChat OSC companion by NekoSuneVR,
built on the proven OSCAudiolink architecture.

### Added
- **Chatbox** — manual typing to VRChat (`/chatbox/input`) plus an auto-rotating
  composer that cycles live data lines into the chatbox.
- **Status presets** — templated lines with tokens (`{time}`, `{song}`, `{cpu}`,
  `{gpu}`, `{ram}`, `{hr}`, `{down}`, `{up}`, `{ping}`, `{tiktok}`, `{twitch}`,
  `{kick}`, `{window}`).
- **AudioLink** — real-time spectrum (Low/Bass/Mid/Treble) sent over OSC, carried
  from OSCAudiolink.
- **Now Playing** — Windows media session detection with **KAT** (KillFrenzy
  AvatarText) support and optional chatbox posting.
- **Live follower counters**:
  - **TikTok LIVE** (via `tiktok-live-connector`) — total followers, session
    new-follows, viewers, likes.
  - **Twitch** (Helix API) — follower total.
  - **Kick.com** (channel JSON endpoint) — follower total + live/viewer state.
- **TikTok TTS** — community `gesserit.co` voice synthesis (with proper JSON escaping
  of the spoken text).
- **IntelliChat** — OpenAI-powered rewrite / spellcheck / shorten / translate.
- **Component stats** — CPU/GPU/RAM load & temps via `systeminformation`.
- **Network stats** — up/down throughput and ping.
- **Window activity** — active window/app title.
- **Heart rate** — live BPM from **Pulsoid** over WebSocket.
- **Discord Rich Presence** — show KitsuNexus on your Discord profile.
- **VR gear battery** — module scaffold (needs a native OpenVR helper; see README).
- **OBS overlay** — browser-source now-playing overlay with multiple styles.
- **Theme engine** — Midnight, Dark, Neon, Rainbow, Pink, Green, Light.
- **Cross-platform CI** — GitHub Actions builds Windows, Linux and macOS installers.

### Discord (full integration)
- **Rich Presence** + **voice detection**: current voice channel name, user count, who's
  speaking, and your mute/deafen state — shown in the app, available as a chatbox line
  (`💜 channel (n) 🔇`) and sent to VRChat as avatar OSC params. Falls back to Rich
  Presence if Discord rejects the private voice scope.
- **VRChat world in Rich Presence** — the current world name is read live from VRChat's
  output log and shown on your Discord profile, with up to two clickable buttons:
  **🌐 Join World** (deep-links into your instance) and **👤 VRChat Profile**.
- **VRChat status privacy gate** — a status selector (🟢 Join Me / 🔵 Active /
  🟠 Ask Me / 🔴 Do Not Disturb). The world name and Join button are only revealed on
  **Join Me / Active**; **Ask Me / Do Not Disturb** hide your location. Changes apply to
  the live presence instantly. Your profile URL is auto-detected from the log (with an
  optional manual override).

### VRChat world tracking
- New **world tracker** that tails VRChat's rolling `output_log` to detect the current
  **world name, world ID, instance ID** and your own **user ID** — used to build the
  Discord join/world/profile links. Reacts to joining, leaving and new game sessions.

### Startup / auto-start
- New **Startup** card in Settings: **Launch on system login**, **Start minimized to
  tray**, and per-feature **auto-start on launch** for Discord, Heart rate, Component
  stats, Network stats, Window activity, Twitch and Kick — saved tokens/IDs are reused,
  so there's no need to press Connect every launch.

### Performance (round 2)
- **Single-instance lock** — fixes the process count ballooning (e.g. 23 Electron
  processes) when launched more than once.
- **Hardware acceleration disabled** — drops "GPU Very high" to near zero on this
  lightweight UI.
- **Now Playing is now lazy** — the PowerShell media query only runs when something
  uses it (KAT, chatbox now-playing, a {song} preset, or the Now Playing tab open).
- **Component stats**: expensive GPU/temperature WMI queries refresh every 6th tick
  (not every tick) and never overlap; network ping every 5th tick.
- Global `uncaughtException` / `unhandledRejection` guards so a flaky network/poller
  can't hard-crash the app.

### Performance (round 1)
- Canvas redraws (spectrum + OSC graph) are **skipped when their tab isn't visible**
  and the OSC graph is throttled to ~6fps — big win for an always-running app.
- OSC log is now a **capped 200-line buffer** flushed twice a second (prevents lag
  when VRChat floods incoming OSC).
- Now Playing PowerShell query polls every 8s instead of 5s.
- Removed the runtime **Tailwind CDN** (unused) — faster, offline, no MutationObserver.

### Settings persistence
- Status presets **auto-save** as you type; Stats/Network/Window toggles and the
  rotation interval persist and auto-restore on launch.

### Chatbox
- **Multi-line layout** — every source can be its **own permanent line** or join the
  single **rotating line** (cycles one item at a time), matching the stacked in-game
  chatbox look. Rotating line can sit at the top or bottom, with a live preview.
- **Heart rate session stats** — the HR line shows `bpm | avg | max | min`.

### Rebrand → KitsuNexus
- App renamed from **NekoSuneOSC / NekoChatbox** to **KitsuNexus** (title, tray,
  brand, installer appId `com.nekosunevr.KitsuNexus`, RPC strings).
- **Sidebar regrouped** into **VRChat / Tools / General** sections.
- **Modules reorganised** — VRChat-specific modules now live under
  `modules/vrchat/` (`osc`, `chatbox`, `status`, `audio`, `world`, `vr`); new OSC
  control modules will nest under `modules/vrchat/osc/`.

### Tools
- **Stopwatch** — live display, send-to-chatbox, optional live-updating chatbox line.
- **Calculator** — mathjs-powered expression evaluator with send-to-chatbox.
- **Auto-AFK** — idle detection via the OS idle timer; posts a customisable AFK /
  back message (tokens `{mins}`, `{time}`) to the chatbox.

### Heart rate (Pulsoid + HypeRate)
- **HypeRate.io** added as an alternative provider alongside Pulsoid (pick per the
  Provider selector; HypeRate needs an API key + device/session ID).
- **Session history** — every heart-rate session is saved (duration, avg, min, max,
  samples, provider) and listed in the Heart rate card; clearable.
- **Discord presence enrichment** — the Rich Presence now contextually shows your
  VRChat world, **❤️ live BPM**, and **🎵 now playing**, with per-item toggles. The
  presence "switches" by context: world when in VRChat, otherwise the current song.

### VRChat cluster
- **Auto status detection** — optional VRChat account login (in the new **VRChat**
  tab) reads your live status (🟢 Join Me / 🔵 Active / 🟠 Ask Me / 🔴 DND) via the
  VRChat API and auto-applies it to the Discord world-visibility gate. Handles email
  & authenticator 2FA; **password is never stored**, only the session cookie.
- **Radar** — live list + count of players currently in your instance, parsed from
  the VRChat log (`OnPlayerJoined` / `OnPlayerLeft`). Player count is exposed as the
  `{players}` chatbox token.
- **Weather** — current conditions via Open-Meteo (free, no key); pick a city + units.
  Exposed as the `{weather}` chatbox token and shown in the VRChat tab.
- **VRChat Tools** (inspired by VRCNext, all external/file-based — no game injection):
  **YouTube fix** (downloads the latest `yt-dlp.exe` into VRChat's Tools folder so world
  video players work), **cache size / clear**, and quick **open-folder** shortcuts
  (data, cache, tools, photos).

### UI — VRCNext-style layout
- **Three-column layout**: a slim **icon rail** (hover tooltips, app logo, live **clock**,
  round **Launch VRChat** button) · the content area · a **right friends panel**.
- **Right friends panel** — your profile + current instance + **friends grouped by
  Same Instance / Online** (avatars, status dots, locations) with a search box, from the
  VRChat API (auto-refresh).
- **Notifications flyout** — a 🔔 bell with an unread badge; lists VRChat notifications and
  **Accept**s friend requests inline.
- **Click a friend → tabbed profile modal** (VRCNext-style): **Info** (banner, avatar, trust
  rank, platform/18+/VRC+, status, bio + links, **badge images**, joined/last-login, age-verified,
  avatar-cloning), **Groups**, **Content** (public worlds), **Mutuals** & **Favs.** (explained
  where VRChat keeps them private). Actions: **Add Friend ↔ Unfriend** (auto-detects existing
  friendship), **Invite** (to your instance), **Request Invite**. Boop is in-game-only — explained,
  not faked.
- **Scrollbars hidden** everywhere (still scrollable) for a tidier look.

### UI overhaul — tidier, green, seasonal
- **Split the crammed mega-pages into focused pages** — the VRChat tab became
  **VRChat / Radar / Weather / OSC Control / VRChat Tools**; **Heart Rate** got its own
  page (out of Stats); **Discord** and **Overlay** split from Integrations.
- **Sidebar regrouped** into **VRChat · Social · General** with one page per feature.
- **Green is now the default theme.** The **theme switcher was removed** — the theme is
  fixed/auto-selected.
- **Auto seasonal themes** (not user-switchable): 🎃 Halloween (late Oct), 🎄 Christmas
  (Dec), 🏳️‍🌈 Pride (June), 🐰 Easter (computed), green otherwise — with a season badge
  in the top bar.

### History, auto-greeter & more tools
- **📜 History** — a real **SQLite** game-log (via `sql.js`, no native build) recording
  **player join/leave**, **friend added/removed** (diffed), and **world visits**; filterable
  timeline with clear. (New dep: `sql.js` — run `npm install`.)
- **👋 Auto-Greeter** — auto-accept friend requests (everyone or an allow-list); logs to History.
- **🎚 Param Lab** — send any OSC avatar parameter (bool/int/float).
- **📸 Photo Relay** — auto-upload new VRChat screenshots to a Discord webhook.
- **⭐ Favorites** — add/remove favorites (worlds in the world modal, friends in the profile modal).

### VRChat browser (search + detail)
- **Search** page — search **users / worlds / groups** (results are clickable cards).
- **Open by ID / URL** — paste a `usr_`/`wrld_`/`grp_` id or a vrchat.com link to open it.
- **World** and **Group** detail modals (image, author/members, description, stats, open-on-VRChat).
- Group/world cards everywhere are now clickable into those modals.
- Profile modal: real **Boop** (`POST /users/{id}/boop`), **Mutuals** (friends via `/mutuals`,
  groups via intersection), **Favs** (own worlds), **Add Friend ↔ Unfriend**, **Invite**.
- **My Groups** + **My Content** (worlds/avatars) sidebar pages.
- Friends fetch is now **paginated** (full list, not just the first 100).

### VRChat companion (VRCNext-style, our names — all API/local, no game injection)
- **🫂 Friend Den** — your online friends and where they are (status + location), via the
  VRChat API, with optional 60s auto-refresh.
- **🔭 Event Scout** — track upcoming events across **multiple** VRChat groups; tick the
  groups to watch and their events are merged and sorted.
- **🐾 Pawprints** — local per-world **time-spent** tracking from the VRChat log.
- New sidebar entries for each; built on the existing VRChat login.

### Discord voice bot + OSC control
- **Discord Voice Bot** — the no-allowlist alternative to the private `rpc.voice.read`
  scope. You run your own bot (paste its token), invite it to **your own private
  server** (an invite link with the right perms is generated), and it stays
  **invisible/offline**. It reads your voice state (channel, user count, mute/deafen)
  and reports **call started / ended**.
- **DiscordOSC** — VRChat avatar params can **server-mute / server-deafen** you via
  the bot (`/avatar/parameters/VRCOSC/Discord/Mute` · `/Deafen`).
- **SpotiOSC** — VRChat avatar params control Spotify via global media keys
  (`/avatar/parameters/VRCOSC/Spotify/PlayPause` · `/Next` · `/Previous` · `/Stop`).
- **Soundpad** — control Leppsoft Soundpad (play by #, stop, next/prev, pause,
  random, load sound list) via its Remote Control pipe. (Tools tab.)
- New dependency: `discord.js` (run `npm install`).

### Docs & policies
- New **[FEATURES.md](docs/FEATURES.md)** — full feature list + safety summary (no data
  collected/shared, no code injection into VRChat or any app, account/ban risk is the
  user's own and tied to following each platform's ToS).
- **README** rebranded with banner; **TOS / PRIVACY / DISCLAIMER** updated for the new
  features and a clear "no code injection / use at your own risk / not responsible for
  bans" stance. Feature requests → the GitHub Issues page.

### Build / packaging
- **Cross-platform installers fixed** — Windows (NSIS + MSI), Linux (AppImage + deb)
  and macOS (dmg + zip) now build cleanly in CI:
  - added the required author **email** / Linux **maintainer** (deb/AppImage need it),
  - switched the macOS & Linux icon to a 1024×1024 **PNG** (`.ico` isn't valid there),
  - disabled macOS code-signing/notarization in CI (no certs on the runner),
  - removed the bogus `dgram` dependency (it's a Node.js built-in).

### Notes
- TikTok uses **tiktok-live-connector v2** with [Euler Stream](https://www.eulerstream.com)
  signing. Add a free API key in the TikTok card if you hit `SignatureError`.
- Network/native work runs in the Electron **main process** and is exposed to the
  renderer through preload IPC.
- VR gear battery is a documented extension point and currently reports
  "unavailable" until a native OpenVR helper is wired in.
