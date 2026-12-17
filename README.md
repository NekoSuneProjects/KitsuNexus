![KitsuNexus](assets/readme-banner/kitsunexus-cute-banner.png)

# KitsuNexus 🦊💬

[![All Contributors](https://img.shields.io/github/all-contributors/NekoSuneProjects/KitsuNexus?color=ee8449&style=flat-square)](#contributors)

A standalone **VRChat companion** by **NekoSuneVR**: chatbox, friends, heart rate, music,
translation, Discord, VR overlays and more in one app.

**[About](#-about) · [Features](#-features) · [All pages](#-all-pages) · [How to use it](#-how-to-use-it) · [Run from source](#-run-from-source) · [Download](https://github.com/NekoSuneProjects/KitsuNexus/releases)**

---

## 🦊 About

![KitsuNexus home page](docs/screenshots/home.webp)

| | |
| --- | --- |
| **What it is** | A companion app for VRChat: chatbox, friends, music, heart rate, translation, avatar tools and overlays in one place |
| **Made by** | [NekoSuneVR](https://github.com/NekoSuneVR) and [contributors](#contributors) |
| **Price** | Free. An optional Discord boost only unlocks extra looks |
| **Works on** | Windows (all features) and Linux (some features need Windows) |
| **Talks to VRChat by** | VRChat's own OSC, its web API and its log file. It never changes or injects into the game |
| **Your data** | Stays on your PC. It only goes to a service when you connect that service yourself |
| **Languages** | Menus in 102 languages. German, Spanish, French, Italian, Portuguese, Russian, Japanese, Korean, Chinese, Polish and Dutch cover most of the app |
| **Themes** | 12 colour themes, your own accent colour, and holiday themes such as Halloween and Christmas |
| **Easier to read** | Easy-read mode for dyslexia, bigger text, reduced motion and a low-end PC mode |
| **Download** | [Releases](https://github.com/NekoSuneProjects/KitsuNexus/releases): the newest stable version, or a Nightly to try new things early |

KitsuNexus is not made by or connected to VRChat.

### Feature map

```mermaid
flowchart LR
  K((KitsuNexus))
  K --> A[VRChat] --> A1[Chatbox, Now Playing, Quick Launch, Radar, Search]
  K --> B[Friends and social] --> B1[Friends, Groups, Events, Feed, Messages, Ranks]
  K --> C[Avatars and media] --> C1[Avatar search, Locker, Photos, Inventory, History]
  K --> D[AI and speech] --> D1[Translator, Speech, Screen translate, Assistant]
  K --> E[Tools] --> E1[OSC apps, Face and body tracking, AudioLink, Scaling]
  K --> F[Connections] --> F1[Discord, Twitch, TikTok, Kick, Heart rate, Weather]
  K --> G[Overlays] --> G1[Desktop HUD, VR panels, Hand frame, Alerts, OBS]
```

---

## ✨ Features

Every row links to a picture. People, worlds, groups and songs in the pictures are made up.

### VRChat

| Feature | What it does | Needs | Picture |
| --- | --- | --- | --- |
| 💬 **Chatbox** | Type to VRChat, pin a message, repeat old ones | OSC | [See it](docs/screenshots/chatbox.webp) |
| ⌨️ **Live Typing** | Sends while you type and can translate first | OSC | [See it](docs/screenshots/chatbox.webp) |
| 🧱 **Multi-line chatbox** | Music, PC stats, heart rate, clock, weather and more, on fixed or rotating lines. 24h, 12h or both clocks | OSC | [See it](docs/screenshots/feature-multiline.webp) |
| 📝 **Status presets** | Your own lines with `{tokens}` such as `{time}` or `{song}` | OSC | [See it](docs/screenshots/chatbox.webp) |
| 🎵 **Now Playing** | Shows your song with a progress bar in the chatbox or on your avatar (KAT) | Windows | [See it](docs/screenshots/nowplaying.webp) |
| 🦊 **VRChat account** | Edit your profile, switch accounts, send your status to Discord | VRChat login | [See it](docs/screenshots/vrchat.webp) |
| 🚀 **Quick Launch** | Start several VRChat windows, tile them, and start other apps with VRChat | Windows | [See it](docs/screenshots/quicklaunch.webp) |
| 📡 **Radar** | Who is in your instance right now | VRChat log | [See it](docs/screenshots/radar.webp) |
| 🔍 **Search** | Friends, users, worlds and groups, or open any ID or link | VRChat login | [See it](docs/screenshots/search.webp) |

### Friends and social

| Feature | What it does | Needs | Picture |
| --- | --- | --- | --- |
| 👥 **Friend Den** | All friends, where they are and which languages they speak | VRChat login | [See it](docs/screenshots/friendden.webp) |
| 🪪 **Profiles** | Trust level, groups, mutuals, notes and when you last met | VRChat login | [See it](docs/screenshots/feature-profile.webp) |
| 🏅 **Community Ranks** | Our own rank ladder, inspired by the old Veteran and Legend ranks | Optional | [See it](docs/screenshots/ranks.webp) |
| 🔭 **Event Scout** | Coming events from all the groups you pick | VRChat login | [See it](docs/screenshots/eventscout.webp) |
| 🐾 **Pawprints** | How long you spent in each world | VRChat log | [See it](docs/screenshots/pawprints.webp) |
| 🏠 **Groups** | Your groups, posts, members and moderation tools | VRChat login | [See it](docs/screenshots/groups.webp) |
| ✉️ **Messenger** | Edit your invite and reply messages | VRChat login | [See it](docs/screenshots/messenger.webp) |
| 🔔 **Notify** | Friend requests, invites and boops in one list | VRChat login | [See it](docs/screenshots/notify.webp) |
| ⭐ **Favorites** | VRChat favourites plus unlimited local ones | VRChat login for official ones | [See it](docs/screenshots/favorites.webp) |
| 📡 **Feed** | Friends coming online, moving world or changing status, live, with alerts | VRChat login | [See it](docs/screenshots/feed.webp) |
| 👋 **Auto-Greeter** | Accepts friend requests for you | VRChat login | [See it](docs/screenshots/feature-greeter.webp) |

### Avatars and media

| Feature | What it does | Needs | Picture |
| --- | --- | --- | --- |
| 🧍 **Avatar search** | Several public avatar databases at once, with filters | Internet | [See it](docs/screenshots/avatars.webp) |
| 🔐 **Avatar Locker** | Unlocks avatar features with a signed ownership file | A signed `.nalown` file | [See it](docs/screenshots/avatarlocker.webp) |
| 🎒 **Inventory** | Your icons, emoji, stickers and prints | VRChat login | [See it](docs/screenshots/inventory.webp) |
| 🌐 **Content** | Your own worlds and avatars, and new pictures for them | VRChat login | [See it](docs/screenshots/content.webp) |
| 🖼 **Media and gallery** | Your VRChat photos with the world and players saved inside | VRChat photos | [See it](docs/screenshots/feature-gallery.webp) |
| 📤 **Photo auto-upload** | Posts new photos to Discord | Discord webhook or server | [See it](docs/screenshots/feature-photoupload.webp) |
| 📜 **History** | Worlds visited, instances, people met and an activity map | VRChat log | [See it](docs/screenshots/history.webp) |

### AI and speech

| Feature | What it does | Needs | Picture |
| --- | --- | --- | --- |
| 🌐 **Translator** | 15 translation services, some without a key, into up to three languages at once | Some need a key | [See it](docs/screenshots/translation.webp) |
| 🔊 **Text-to-Speech** | Reads your typed text aloud into the VRChat mic, with free and paid voices | Virtual audio cable for the mic | [See it](docs/screenshots/feature-tts.webp) |
| 🎙 **Speech-to-Text** | Writes down and translates what you hear | Local model or a key | [See it](docs/screenshots/feature-stt.webp) |
| 🎤 **Push-to-talk translation** | Hold a key, speak, let go: translated | Local model or a key | [See it](docs/screenshots/feature-ptt.webp) |
| 🔎 **Screen translate** | Reads text in VRChat and shows the translation on top | Windows | [See it](docs/screenshots/feature-ocr.webp) |
| ✨ **IntelliChat** | Rewrites, shortens, fixes or translates your message | An AI service, some are free | [See it](docs/screenshots/ai.webp) |
| 🧠 **Voice assistant** | Ask who is online, change your status text or call trusted friends for help | Microphone | [See it](docs/screenshots/feature-assistant.webp) |

### Tools and OSC

| Feature | What it does | Needs | Picture |
| --- | --- | --- | --- |
| 🙂 **Face, hands and body tracking** | Uses a normal webcam, works with VRCFaceTracking avatars | Webcam | [See it](docs/screenshots/facetracking.webp) |
| 🧍 **Full body tracking** | Hips, chest, feet and knees from the same webcam | Webcam, VR mode | [See it](docs/screenshots/feature-body.webp) |
| 🔊 **AudioLink** | Makes avatars react to your music | Audio device | [See it](docs/screenshots/audio.webp) |
| 📏 **Avatar scaling** | Change your height from 0.01 m to 10,000 m, also with hotkeys | OSC | [See it](docs/screenshots/feature-scaling.webp) |
| 🎚 **Param Lab** | Send any avatar parameter, or watch and change live ones in the OSC Log | OSC | [See it](docs/screenshots/feature-paramlab.webp) |
| 🔌 **OSC apps** | OSCQR, SpotiOSC, DiscordOSC, Laserdome, Twitch Interactive, leash and clock | OSC | [See it](docs/screenshots/oscapps.webp) |
| 🎧 **ShazamOSC** | Names the song that is playing | AudD or ACRCloud key | [See it](docs/screenshots/feature-shazam.webp) |
| 👻 **Terrors of Nowhere** | Achievements, terrors, items, round history and save backups | ToNSaveManager for live data | [See it](docs/screenshots/tonref.webp) |
| 🧩 **Tools** | Stopwatch, calculator, Soundpad, VoxBoard | Some need the app | [See it](docs/screenshots/tools.webp) |
| 💤 **Auto-AFK** | Tells people when you are away | OSC | [See it](docs/screenshots/feature-afk.webp) |
| 🧰 **VRChat Tools** | Video player fix, cache cleaner and settings backup | Windows | [See it](docs/screenshots/vrctools.webp) |

### Connections

| Feature | What it does | Needs | Picture |
| --- | --- | --- | --- |
| 💜 **Discord status** | Shows your world, song and heart rate, with a Join button | Discord | [See it](docs/screenshots/discord.webp) |
| 🤖 **Discord voice bot** | See and change your mute and deafen from VRChat | Your own bot or the official one | [See it](docs/screenshots/feature-voicebot.webp) |
| 🎬 **TikTok, Twitch and Kick** | Live follower and viewer numbers | Channel name, Twitch login | [See it](docs/screenshots/live.webp) |
| 🔑 **OAuth Accounts** | One place for logins to other services | Your own app details | [See it](docs/screenshots/oauth.webp) |
| ❤️ **Heart rate** | Pulsoid, HypeRate, Bluetooth watches or your own device | A device or account | [See it](docs/screenshots/heartrate.webp) |
| 🌦 **Weather** | The weather in your city, also for the chatbox | A city | [See it](docs/screenshots/weather.webp) |
| ☁ **Cloud Sync** | Keeps local favourites the same on all your PCs | Optional server | [See it](docs/screenshots/feature-cloudsync.webp) |
| 📊 **Stats** | CPU, GPU, memory, network and VR battery | SteamVR for the battery | [See it](docs/screenshots/stats.webp) |

### Overlays and alerts

| Feature | What it does | Needs | Picture |
| --- | --- | --- | --- |
| 🖥 **Desktop HUD** | World, players, music, lyrics and heart rate over the game | Windowed or borderless | [See it](docs/screenshots/feature-hud.webp) |
| 🥽 **VR panels** (experimental) | The same panels in your headset, with a wrist bar | Windows and SteamVR | [See it](docs/screenshots/feature-vr-panels.webp) |
| 🖼 **Hand frame** (experimental) | Frame something with your hands: photo, translate, QR code or ask AI | VR panels | [See it](docs/screenshots/feature-handframe.webp) |
| 🛡 **Safety alerts** | Warns about IP grabbers, VRChat staff, blocked players and lobby crashes | VRChat log | [See it](docs/screenshots/feature-safety.webp) |
| 🧩 **Custom widgets** | Your own small windows, safely locked away | Optional | [See it](docs/screenshots/feature-widgets.webp) |
| 📺 **OBS overlay** | Your song as a browser source | OBS | [See it](docs/screenshots/overlay.webp) |

### Look and settings

| Feature | What it does | Needs | Picture |
| --- | --- | --- | --- |
| 🎨 **Themes** | 12 colours, your own accent and background | Nothing | [See it](docs/screenshots/feature-theme.webp) |
| ⚡ **Performance and readability** | Low-end PC mode, easy-read mode, bigger text | Nothing | [See it](docs/screenshots/feature-readability.webp) |
| 🎁 **Share packs** | Share your chatbox lines, theme or favourites as a file | Nothing | [See it](docs/screenshots/feature-packs.webp) |
| 💖 **Community Booster** | Extra looks for Discord boosters | Optional | [See it](docs/screenshots/feature-booster.webp) |
| ⚙️ **Settings** | OSC ports, start-up, backup, language, blocked people | Nothing | [See it](docs/screenshots/settings.webp) |

---

## 📸 All pages

Click a group to open it, and a picture to see it full size. The VR panels picture shows the real panels placed on a drawn background; it is not a photo from a headset.

<details open>
<summary><b>VRChat</b> (7)</summary>

<table>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/home.webp"><img src="docs/screenshots/home.webp" alt="Home page" width="100%"></a><br><b>Home</b></td>
<td width="50%" align="center"><a href="docs/screenshots/chatbox.webp"><img src="docs/screenshots/chatbox.webp" alt="Chatbox page" width="100%"></a><br><b>Chatbox</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/nowplaying.webp"><img src="docs/screenshots/nowplaying.webp" alt="Now Playing page" width="100%"></a><br><b>Now Playing</b></td>
<td width="50%" align="center"><a href="docs/screenshots/vrchat.webp"><img src="docs/screenshots/vrchat.webp" alt="VRChat page" width="100%"></a><br><b>VRChat</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/quicklaunch.webp"><img src="docs/screenshots/quicklaunch.webp" alt="Quick Launch page" width="100%"></a><br><b>Quick Launch</b></td>
<td width="50%" align="center"><a href="docs/screenshots/radar.webp"><img src="docs/screenshots/radar.webp" alt="Radar page" width="100%"></a><br><b>Radar</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/search.webp"><img src="docs/screenshots/search.webp" alt="Search page" width="100%"></a><br><b>Search</b></td>
<td width="50%"></td>
</tr>
</table>

</details>

<details>
<summary><b>Friends and social</b> (9)</summary>

<table>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/friendden.webp"><img src="docs/screenshots/friendden.webp" alt="Friend Den page" width="100%"></a><br><b>Friend Den</b></td>
<td width="50%" align="center"><a href="docs/screenshots/ranks.webp"><img src="docs/screenshots/ranks.webp" alt="Community Ranks page" width="100%"></a><br><b>Community Ranks</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/eventscout.webp"><img src="docs/screenshots/eventscout.webp" alt="Event Scout page" width="100%"></a><br><b>Event Scout</b></td>
<td width="50%" align="center"><a href="docs/screenshots/pawprints.webp"><img src="docs/screenshots/pawprints.webp" alt="Pawprints page" width="100%"></a><br><b>Pawprints</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/groups.webp"><img src="docs/screenshots/groups.webp" alt="Groups page" width="100%"></a><br><b>Groups</b></td>
<td width="50%" align="center"><a href="docs/screenshots/messenger.webp"><img src="docs/screenshots/messenger.webp" alt="Messenger page" width="100%"></a><br><b>Messenger</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/notify.webp"><img src="docs/screenshots/notify.webp" alt="Notify page" width="100%"></a><br><b>Notify</b></td>
<td width="50%" align="center"><a href="docs/screenshots/favorites.webp"><img src="docs/screenshots/favorites.webp" alt="Favorites page" width="100%"></a><br><b>Favorites</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/feature-profile.webp"><img src="docs/screenshots/feature-profile.webp" alt="A profile page" width="100%"></a><br><b>A profile</b></td>
<td width="50%"></td>
</tr>
</table>

</details>

<details>
<summary><b>Avatars and media</b> (8)</summary>

<table>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/avatars.webp"><img src="docs/screenshots/avatars.webp" alt="Avatars page" width="100%"></a><br><b>Avatars</b></td>
<td width="50%" align="center"><a href="docs/screenshots/avatarlocker.webp"><img src="docs/screenshots/avatarlocker.webp" alt="Avatar Locker page" width="100%"></a><br><b>Avatar Locker</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/inventory.webp"><img src="docs/screenshots/inventory.webp" alt="Inventory page" width="100%"></a><br><b>Inventory</b></td>
<td width="50%" align="center"><a href="docs/screenshots/content.webp"><img src="docs/screenshots/content.webp" alt="Content page" width="100%"></a><br><b>Content</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/media.webp"><img src="docs/screenshots/media.webp" alt="Media page" width="100%"></a><br><b>Media</b></td>
<td width="50%" align="center"><a href="docs/screenshots/history.webp"><img src="docs/screenshots/history.webp" alt="History page" width="100%"></a><br><b>History</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/feed.webp"><img src="docs/screenshots/feed.webp" alt="Feed page" width="100%"></a><br><b>Feed</b></td>
<td width="50%" align="center"><a href="docs/screenshots/feature-gallery.webp"><img src="docs/screenshots/feature-gallery.webp" alt="Screenshot Gallery page" width="100%"></a><br><b>Screenshot Gallery</b></td>
</tr>
</table>

</details>

<details>
<summary><b>AI, speech and games</b> (4)</summary>

<table>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/ai.webp"><img src="docs/screenshots/ai.webp" alt="AI page" width="100%"></a><br><b>AI</b></td>
<td width="50%" align="center"><a href="docs/screenshots/translation.webp"><img src="docs/screenshots/translation.webp" alt="Translation page" width="100%"></a><br><b>Translation</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/tonref.webp"><img src="docs/screenshots/tonref.webp" alt="Terrors of Nowhere page" width="100%"></a><br><b>Terrors of Nowhere</b></td>
<td width="50%" align="center"><a href="docs/screenshots/feature-ocr.webp"><img src="docs/screenshots/feature-ocr.webp" alt="Screen translate page" width="100%"></a><br><b>Screen translate</b></td>
</tr>
</table>

</details>

<details>
<summary><b>Tools</b> (6)</summary>

<table>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/tools.webp"><img src="docs/screenshots/tools.webp" alt="Tools page" width="100%"></a><br><b>Tools</b></td>
<td width="50%" align="center"><a href="docs/screenshots/vrctools.webp"><img src="docs/screenshots/vrctools.webp" alt="VRChat Tools page" width="100%"></a><br><b>VRChat Tools</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/oscapps.webp"><img src="docs/screenshots/oscapps.webp" alt="OSC Apps page" width="100%"></a><br><b>OSC Apps</b></td>
<td width="50%" align="center"><a href="docs/screenshots/facetracking.webp"><img src="docs/screenshots/facetracking.webp" alt="Face, Hands and Body page" width="100%"></a><br><b>Face, Hands and Body</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/audio.webp"><img src="docs/screenshots/audio.webp" alt="AudioLink page" width="100%"></a><br><b>AudioLink</b></td>
<td width="50%" align="center"><a href="docs/screenshots/feature-scaling.webp"><img src="docs/screenshots/feature-scaling.webp" alt="Avatar scaling page" width="100%"></a><br><b>Avatar scaling</b></td>
</tr>
</table>

</details>

<details>
<summary><b>Connections and overlays</b> (8)</summary>

<table>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/live.webp"><img src="docs/screenshots/live.webp" alt="Live page" width="100%"></a><br><b>Live</b></td>
<td width="50%" align="center"><a href="docs/screenshots/discord.webp"><img src="docs/screenshots/discord.webp" alt="Discord page" width="100%"></a><br><b>Discord</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/oauth.webp"><img src="docs/screenshots/oauth.webp" alt="OAuth Accounts page" width="100%"></a><br><b>OAuth Accounts</b></td>
<td width="50%" align="center"><a href="docs/screenshots/heartrate.webp"><img src="docs/screenshots/heartrate.webp" alt="Heart Rate page" width="100%"></a><br><b>Heart Rate</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/weather.webp"><img src="docs/screenshots/weather.webp" alt="Weather page" width="100%"></a><br><b>Weather</b></td>
<td width="50%" align="center"><a href="docs/screenshots/overlay.webp"><img src="docs/screenshots/overlay.webp" alt="Overlay page" width="100%"></a><br><b>Overlay</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/feature-hud.webp"><img src="docs/screenshots/feature-hud.webp" alt="Desktop HUD page" width="100%"></a><br><b>Desktop HUD</b></td>
<td width="50%" align="center"><a href="docs/screenshots/feature-vr-panels.webp"><img src="docs/screenshots/feature-vr-panels.webp" alt="VR panels page" width="100%"></a><br><b>VR panels</b></td>
</tr>
</table>

</details>

<details>
<summary><b>General</b> (5)</summary>

<table>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/stats.webp"><img src="docs/screenshots/stats.webp" alt="Stats page" width="100%"></a><br><b>Stats</b></td>
<td width="50%" align="center"><a href="docs/screenshots/settings.webp"><img src="docs/screenshots/settings.webp" alt="Settings page" width="100%"></a><br><b>Settings</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/docs.webp"><img src="docs/screenshots/docs.webp" alt="Docs / Setup page" width="100%"></a><br><b>Docs / Setup</b></td>
<td width="50%" align="center"><a href="docs/screenshots/about.webp"><img src="docs/screenshots/about.webp" alt="About page" width="100%"></a><br><b>About</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/log.webp"><img src="docs/screenshots/log.webp" alt="OSC Log page" width="100%"></a><br><b>OSC Log</b></td>
<td width="50%"></td>
</tr>
</table>

</details>

<details>
<summary><b>Themes and languages</b> (8)</summary>

<table>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/theme-christmas.webp"><img src="docs/screenshots/theme-christmas.webp" alt="Christmas page" width="100%"></a><br><b>Christmas</b></td>
<td width="50%" align="center"><a href="docs/screenshots/theme-halloween.webp"><img src="docs/screenshots/theme-halloween.webp" alt="Halloween page" width="100%"></a><br><b>Halloween</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/theme-neon.webp"><img src="docs/screenshots/theme-neon.webp" alt="Neon page" width="100%"></a><br><b>Neon</b></td>
<td width="50%" align="center"><a href="docs/screenshots/theme-midnight.webp"><img src="docs/screenshots/theme-midnight.webp" alt="Midnight page" width="100%"></a><br><b>Midnight</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/theme-blackpurple.webp"><img src="docs/screenshots/theme-blackpurple.webp" alt="Black and Purple page" width="100%"></a><br><b>Black and Purple</b></td>
<td width="50%" align="center"><a href="docs/screenshots/theme-light.webp"><img src="docs/screenshots/theme-light.webp" alt="Light page" width="100%"></a><br><b>Light</b></td>
</tr>
<tr>
<td width="50%" align="center"><a href="docs/screenshots/language-german.webp"><img src="docs/screenshots/language-german.webp" alt="German page" width="100%"></a><br><b>German</b></td>
<td width="50%" align="center"><a href="docs/screenshots/language-japanese.webp"><img src="docs/screenshots/language-japanese.webp" alt="Japanese page" width="100%"></a><br><b>Japanese</b></td>
</tr>
</table>

</details>

---

## 📖 How to use it

### 🖼 Hand frame: photo, translate, QR code or ask AI in VR

![How to hold your hands for the hand frame](docs/hand-frame-guide.png)

| Step | What to do |
| --- | --- |
| 1 | Start SteamVR and put your headset on. In KitsuNexus, open **Overlay** and press **Start VR overlay** |
| 2 | In the **Hand frame** card, tick **Turn on the hand frame** |
| 3 | Pick a job for **Left hand on top** and one for **Right hand on top**. To scan QR codes, set one of them to **Scan QR code** |
| 4 | In VRChat, hold your hands at two opposite corners, hold both triggers, line it up and let go |
| 5 | A card with the result appears in front of you |

| If this happens | Try this |
| --- | --- |
| "No picture taken" | Open the VRChat window on your PC; it must not be minimised |
| QR code not found | Stand closer, look straight at it and leave a gap around the code |
| The wrong spot is captured | Open **Calibration** in the Hand frame card and adjust it |
| Not sure it works | Press **Test from desktop**; that needs no VR |

Hand frame and the VR panels are experimental. [See the settings](docs/screenshots/feature-handframe.webp).

### More guides

<details>
<summary><b>💬 Show music, heart rate and the time in your chatbox</b></summary>

<img src="docs/screenshots/feature-multiline.webp" alt="Multi-line chatbox settings" width="640">

1. In VRChat, open **Action Menu → Options → OSC** and turn it on.
2. Open **Chatbox** and go to **Multi-line chatbox**.
3. Give each item **Own line**, **Rotate** or **Off**.
4. Pick a **Clock format**: 24-hour, 12-hour or both.
5. Check the preview and press **Start**.

</details>

<details>
<summary><b>❤️ Connect your heart rate</b></summary>

<img src="docs/screenshots/heartrate.webp" alt="Heart Rate page" width="640">

1. Open **Heart Rate** and choose a **Provider**: Pulsoid, HypeRate or your own device.
2. For Pulsoid, press **Authorize Pulsoid read access** and log in. For a Bluetooth watch, choose **Other device / local bridge** and press **Scan nearby**.
3. Press **Start monitoring**.
4. Tick the avatar systems you use under **Avatar OSC outputs**.

</details>

<details>
<summary><b>🔎 Translate text on your screen</b></summary>

<img src="docs/screenshots/feature-ocr.webp" alt="OCR Screen Translate settings" width="640">

1. Run VRChat windowed or borderless.
2. Open **Translation** and go to **OCR Screen Translate**.
3. Choose the language to read and the one to **Translate into**.
4. Press **Start reading** and share the VRChat window.

</details>

<details>
<summary><b>🎤 Talk and have it translated</b></summary>

<img src="docs/screenshots/feature-ptt.webp" alt="Push-to-talk translation settings" width="640">

1. Open **Translation** and choose an engine under **Desktop Speech-to-Text**. The local models need no key.
2. Go to **Push-to-talk translation**, press **Choose key** and press a key.
3. Choose the language to translate into.
4. Tick the microphone permission and **Push-to-talk on**.
5. Hold the key, speak and let go.

</details>

<details>
<summary><b>🙂 Track your face, hands and body with a webcam</b></summary>

<img src="docs/screenshots/facetracking.webp" alt="Face, Hands and Body page" width="640">

1. In VRChat, turn on OSC.
2. Open **Face, Hands & Body** and choose your camera.
3. Tick what to track and press **Start tracking**.
4. Look straight ahead with a neutral face and run **Calibration**.
5. For legs, stand back so the camera sees you from head to toe. VRChat only uses full body tracking in VR mode.

</details>

<details>
<summary><b>🥽 Open panels in VR</b></summary>

<img src="docs/screenshots/feature-vr-panels.webp" alt="VR panels and wrist bar" width="640">

1. Start SteamVR and put your headset on.
2. Open **Overlay** and press **Start VR overlay**.
3. Look at your left wrist. Point the other controller at a button and pull the trigger to open a panel.
4. To move a panel, press **Move**, hold the trigger on the panel and carry it. Press **Done** when finished.

Experimental. The picture shows the real panels on a drawn background.

</details>

<details>
<summary><b>🖥 Show the HUD over the game</b></summary>

<img src="docs/screenshots/feature-hud.webp" alt="Desktop HUD" width="640">

1. Run VRChat windowed or borderless.
2. Open **Overlay** and press **Start desktop HUD**.
3. Open **Pop-out widgets** to show music, lyrics or players in their own small windows.
4. Tick **Click-through** so your mouse reaches the game.

</details>

<details>
<summary><b>💜 Show your world on Discord</b></summary>

<img src="docs/screenshots/discord.webp" alt="Discord page" width="640">

1. Start Discord on the same PC.
2. Open **Discord**, choose what to show and press **Connect**.
3. Set your status to **Ask Me** or **Do Not Disturb** to keep your world hidden.

</details>

<details>
<summary><b>📏 Change your avatar size</b></summary>

<img src="docs/screenshots/feature-scaling.webp" alt="Avatar Scaling settings" width="520">

1. Open **OSC Apps**, go to **Avatar Scaling** and tick **Enable avatar scaling**.
2. Move the slider or type a height in metres.
3. Record two keys to grow and shrink while you play.

</details>

<details>
<summary><b>📤 Post your photos to Discord</b></summary>

<img src="docs/screenshots/feature-photoupload.webp" alt="Photo auto-upload settings" width="640">

1. Open **Tools** and go to **Photo auto-upload**.
2. Press **Add a destination** and fill in your Discord webhook or server.
3. Choose whether to include the world and player names.
4. Tick **Upload new VRChat photos automatically**.

</details>

---

## 🚀 Run from source

Just want to use the app? Get it from [Releases](https://github.com/NekoSuneProjects/KitsuNexus/releases).

```bash
git clone https://github.com/NekoSuneProjects/KitsuNexus.git
cd KitsuNexus
npm install
npm start
```

In VRChat, enable **OSC** (Action Menu → Options → OSC → Enabled). KitsuNexus sends
to `127.0.0.1:9000` and can receive on `9001` (configurable in **Settings** — receive
must be **on** for KAT, SpotiOSC and DiscordOSC).

For multiple VRChat clients, add optional extra ports in **Settings -> OSC**. Example:
primary VRChat `9000`/`9001`, second VRChat `9002`/`9003`; add `127.0.0.1:9002` as an
extra send target and `9003` as an extra receive port.

**Community Booster (optional):** pair the app with `kitsunexus-server` via Cloud Sync and link
Discord through that server's dashboard to unlock extra looks. Everything else stays free.
See the [Community Booster guide](docs/community-booster.md).

---

## 🔑 Getting tokens & accounts

- **Pulsoid**: token at [pulsoid.net keys](https://pulsoid.net/ui/keys) with `data:heart_rate:read`.
  The Heart Rate page uses Pulsoid's redirect-free Device Authorization Flow for
  `data:heart_rate:read` only. Device posting uses a separate manually issued token
  with `data:heart_rate:write`; the two token fields are never copied or combined.
  The app client ID and read scope are configured in
  `modules/heartrate/providers/pulsoid/pulsoid.config.json`.
- **HypeRate**: request an API key from HypeRate, then enter it + your `hyperate.io/<id>` device ID.
- **Unsupported devices**: select **Other device / local bridge**, start the receiver,
  then send JSON such as `{"bpm":72}` to `http://127.0.0.1:7392/heart-rate`.
  Pulsoid-compatible `{"data":{"heart_rate":72}}` payloads and `?bpm=72` requests
  also work. Enable **Also feed readings to Pulsoid** and use a token with
  `data:heart_rate:write` if you want the same readings available in Pulsoid.
- **Bluetooth LE devices**: under **Other device / local bridge**, use **Scan nearby**
  to discover watches and monitors or **Paired / remembered** to reload devices
  previously granted to KitsuNexus. Devices implementing the standard BLE Heart
  Rate Service connect directly. **GMANS WATCH** is also supported through its built-in
  proprietary protocol adapter; other proprietary watches require their own adapter.
  The last watch is cached in AppData and automatically reconnects while the app is on
  another page or hidden in the tray. A 45-second no-reading watchdog restarts stale
  GATT sessions, while live GMANS optical frames keep a measuring session alive even
  before BPM is available. Use **BLE debug log** for local scan/connect/frame diagnostics.
    An experimental screen-off handshake replay is available but disabled by default:
    captures show that its payload changes between sessions, so it is not a reliable
    substitute for opening the watch's Heart Rate screen. For GMANS firmware, enable
    **watch-side automatic heart rate** instead; this uses the official app's scheduling
    command and works with the watch screen closed. Automatic samples may be periodic or
    stored for history rather than streamed continuously.
- **Beko Smooth Heartbeat 3.x / VRC Heart Rate**: leave its OSC profile enabled and the
  app sends `VRCOSC/Heartrate/Value` plus connection, average, beat, normalized and digit
  fields from any selected provider. Only enable the legacy `HR` option for a 2.x avatar.
- **Akaryu HeartRate OSC 3.0**: sends `hr_percent`, `hr_connected`, and `hr_beat`; its
  maximum BPM is configurable and defaults to the original `hr-osc` value of 200.
- **VRChat account** (auto-status / Radar): log in on the **VRChat** tab. Handles email &
  authenticator 2FA. Your **password is never stored** — only the session cookie, locally.
- **Discord (Rich Presence)**: an Application (Client) ID from the
  [Discord Developer Portal](https://discord.com/developers/applications). A default ID is preset.
- **Discord (Voice Bot)**: create a **bot**, copy its **token**, use the in-app **Invite link**
  to add it to **your own private server**, and enter your Discord **user ID**. It stays invisible.
- **ShazamOSC song recognition**: enter your own token from the
  [AudD dashboard](https://dashboard.audd.io/). Audio is captured only from the screen/system
  audio source you explicitly share, then a short clip is sent to the selected provider.
  ACRCloud is also available with a project host, access key and access secret. Automatic
  mode tries configured providers in order; optional GPL `node-shazam` is detected but
  never bundled by KitsuNexus.
- **TikTok**: enter the creator's `@username` while they are **live** (add a free
  [Euler Stream](https://www.eulerstream.com) key if you hit `SignatureError`).
- **Twitch**: Client ID from the [Twitch Dev Console](https://dev.twitch.tv/console), then
  authorize it once from **OAuth Accounts**. It requests `moderator:read:followers`, `chat:read`, and
  `channel:read:redemptions` for counters and Twitch Interactive.
- **Kick**: your channel slug (after `kick.com/`).
- **OpenAI / compatible**: an API key from your provider.
- **Translator**: choose LibreTranslate, DeepL, or Google Translate in Settings.
  LibreTranslate needs your own `/translate` endpoint; DeepL and Google need API keys.
  Live Typing can translate text before sending it to the VRChat chatbox.

---

## 🎛 OSC control parameters

Enable **OSC receive** in Settings, then drive these VRChat **avatar parameters** (bool):

```
SpotiOSC   /avatar/parameters/VRCOSC/Spotify/PlayPause   (also /Next /Previous /Stop)
Media      /avatar/parameters/VRCOSC/Media/Play          (also /Skip /Next /Previous)
DiscordOSC /avatar/parameters/VRCOSC/Discord/Mic         (also /Mute /Deafen)
Clock      /avatar/parameters/VRCOSC/Clock/Hours         (also /Minutes, Float 0–1)
Date/time  /avatar/parameters/DateTimeHour               (also Minute /Day /Month, Int)
OSCQR      /avatar/parameters/OSCQR/StartRecording       (also ReadQRCode; outputs QRCodeFound/Error)
ShazamOSC  /avatar/parameters/ShazamOSC/Recognize        (also LiveListening; outputs Recognized/Listening/Error/OSCTrackID/BassLevel)
```

When DiscordOSC is enabled, the app also publishes
`VRCOSC/Metadata/Modules/YUCP.VIRA.yeusepesmodules.discordosc` as a Bool.
OSCQR, SpotiOSC, and ShazamOSC publish equivalent lowercase module metadata flags.

---

## 🏗 Architecture

```
KitsuNexus/
├─ main.js            # Electron main — owns all network/native modules + IPC
├─ preload.js         # IPC bridge (window.electronAPI)
├─ renderer.js        # UI logic, chatbox composer wiring
├─ index.html         # themed tabbed UI (CSS-variable theme engine)
├─ settings.js        # electron-store persistence
└─ modules/
   ├─ vrchat/         # VRChat-specific
   │  ├─ osc/         # OSC + KAT, media keys (SpotiOSC)
   │  ├─ chatbox/     # chatboxComposer — merges + rotates sources
   │  ├─ status/      # presets + token resolver
   │  ├─ audio/       # AudioLink spectrum
   │  ├─ world/       # world + radar (log tailer)
   │  ├─ api/         # VRChat API (auto status)
   │  └─ vr/          # vrBattery (SteamVR battery levels)
   ├─ heartrate/      # providers, BLE/device bridges, analytics and OSC profiles
   ├─ weather/        # Open-Meteo
   ├─ integrations/   # grouped external/service integrations (see its README)
   │  ├─ osc/         # QR, recognition, clocks, leashes and Laserdome
   │  ├─ ton/         # all ToN modules, data, saves and tonOsc
   │  ├─ discord/     # Rich Presence, RPC and DiscordOSC bot
   │  ├─ media/       # Soundpad and Photo Relay
   │  └─ maintenance/ # updater and Windows notifications
   ├─ oauth/          # shared OAuth provider implementations
   ├─ live/           # TikTok, Kick, TTS and consolidated Twitch runtime features
   ├─ media/ stats/ activity/ ai/ overlay/
```

Network/native code runs in the **main process** and streams updates to the renderer
via `mainWindow.webContents.send(...)`; the renderer subscribes with
`electronAPI.on('<channel>', cb)`.

---

## 🔋 VR gear battery

Headset, controller and tracker batteries are read from SteamVR while it runs (Stats tab).
KitsuNexus never starts SteamVR itself. On other systems, `KITSUNEXUS_OPENVR_HELPER` can point to a
program that prints the same device list as JSON.

---

## 📦 Building installers

```bash
npm run build:win              # Windows nsis + msi
npx electron-builder --linux   # AppImage + deb
npx electron-builder --mac     # dmg + zip (run on macOS)
```

Builds are manual under **GitHub Actions -> Build KitsuNexus -> Run workflow**.
Select **GitHub-hosted** or **self-hosted** runners and which platform(s) to build
(Windows, Linux x64, Linux ARM64, or all). The self-hosted Windows option needs a
registered Windows runner; the `neko-build` Linux runner handles Linux builds.
The default build keeps no Actions artifacts. Select **Upload artifacts** to keep
downloadable builds for one day. To publish installers directly to a GitHub Release,
select **Publish release** and enter the desired version in **Release tag** (such
as `v1.0.79` or `1.0.79`). If the tag is missing, the workflow creates it on
GitHub at the selected branch's commit, then checks it out and builds. Existing
tags are reused without moving them. The build uses the entered version for
installer metadata and filenames even if `package.json` still has the previous
version; this does not commit a version change to the branch. Entering a tag
creates it even for a build-only run. Publishing uses one-day Actions artifacts
to pass installers between jobs. Commits and tags never start builds automatically.

The backend has a separate **Build KitsuNexus Server Docker** workflow in Actions.
Choose either runner pool and optionally **Publish image** to push `latest` and
`sha-<server commit>` multi-architecture images to GHCR. Build-only runs publish
no package or Actions cache. The app ships **no native
node-gyp modules**, so Windows/macOS/Linux all build without a C++/Python toolchain
(window-activity uses the OS's own CLI: PowerShell / `osascript` / `xdotool`).

---

## Contributors

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->

<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->

<!-- ALL-CONTRIBUTORS-LIST:END -->

---

## 💖 Support NekoSuneProjects

If you enjoy our projects, find them useful, or would like to help support the continued development of **NekoSuneProjects**, donations are greatly appreciated. ❤️

Donations help support:

* 🖥️ Server and hosting costs
* 🌐 Domains and infrastructure
* 🔧 Development and maintenance
* 💾 Storage and backup costs
* 🛡️ Security and infrastructure improvements
* 🚀 New open-source projects and features
* ☕ The time and effort that goes into maintaining our projects

### 💰 Cryptocurrency Donations

You can support **NekoSuneProjects** using any of the following cryptocurrencies:

| Cryptocurrency                     | Donation Address                 |
| ---------------------------------- | -------------------------------- |
| 🟣 **Ethereum (ETH)**              | `0xAD41cD581FD06dB2589fd745BB179cA454a242ac`               |
| 🟠 **Bitcoin (BTC)**               | `38qeqyTxgakcsb8swbo4g8EnovUSX4DDNp`               |
| 🐕 **Dogecoin (DOGE)**             | `DGVT15yeHJnSFsAy6zWx3m6grXsK7FV9kk`              |
| 🟢 **Hive (HIVE)**                 | `chisdealhd`  |
| 🟡 **Hive Dollar (HBD)**           | `chisdealhd`  |
| 🟢 **Steem (STEEM)**               | `chisdealhd` |
| 🟡 **Steem Dollar (SBD)**          | `chisdealhd` |
| 🔵 **Blurt (BLURT)**               | `chisdealhd` |
| 🟣 **Solana (SOL)**                | `YOUR_SOL_ADDRESS`               |
| 💵 **USD Coin (USDC)**             | `0xAD41cD581FD06dB2589fd745BB179cA454a242ac`              |
| 💵 **USDT Coin (USDT)**             | `0xAD41cD581FD06dB2589fd745BB179cA454a242ac`             |
| 🟡 **BNB**                         | `0xAD41cD581FD06dB2589fd745BB179cA454a242ac`               |
| 🦇 **Basic Attention Token (BAT) ETH CHAIN** | `0x7196Ec85d9FB64f1a6EA94e0E7d7f25195416F17`               |
| ⚡ **ZBD / Bitcoin Lightning**      | `nekosunevr`   |
| **Github Sponsor** | `https://github.com/sponsors/NekoSuneProjects` |

> ⚠️ **Important:** Always verify the cryptocurrency and network before sending a donation. Sending funds to an incorrect address or unsupported network may result in permanent loss of funds.

### 🙏 Thank You

Whether you contribute financially, report bugs, submit improvements, or simply use and share our projects, **thank you for supporting NekoSuneProjects**.

Every contribution helps us continue building and maintaining open-source software for the community. ❤️

**Thank you for supporting NekoSuneProjects!** 🌙

## 📜 License & policies

**Source-available contribution license — All Rights Reserved.** © 2024–2026 NekoSuneVR.
You may run official unmodified releases for personal use, and you may fork and modify
the code only to prepare fixes, features, integrations, documentation updates, or removal
proposals for submission back to the official repository. You may **not** redistribute
modified builds, reuse the code in other projects, inject code into VRChat, add malware,
or use the code/assets/docs/issues/pull requests/contributions to train AI. See
[LICENSE](LICENSE), [CONTRIBUTING.md](CONTRIBUTING.md), [TOS.md](TOS.md),
[PRIVACY.md](PRIVACY.md), and [DISCLAIMER.md](DISCLAIMER.md). Version history is in
[CHANGELOG.md](CHANGELOG.md).
