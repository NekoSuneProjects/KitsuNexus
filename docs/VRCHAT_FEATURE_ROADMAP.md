# KitsuNexus VRChat feature roadmap

This is an original KitsuNexus implementation plan. All integrations should use local VRChat logs, the official VRChat API where permitted, supported OSC, and user-authorised services. Never inject into VRChat, scrape private data, or bypass avatar permissions.

Only open items and test notes are kept here. Finished items are in [DONE.md](../DONE.md) under "VRChat feature roadmap".

## Implemented in PR #21 (first slice)
- [ ] Physically validate OpenVR display/capture in SteamVR

## HUD / Quick Actions
- [ ] Push-to-talk / voice translation with microphone consent
- [ ] Real FPS source for the FPS tile
- [ ] Script-created windows in an isolated, permission-controlled sandbox
- [ ] In-headset input only after proper native OpenVR interaction testing

## SteamVR device status
- [ ] Testing with real hardware and SteamVR without claiming unsupported devices work

## VRChat identity, groups and moderation
- [~] Login, TOTP/email verification and sign-out reviewed in code; a live check is pending
- [~] Recovery-code support, encrypted multi-account profiles, safe account switching (1.0.86; live check pending)
- [~] Group details, membership, posts and join requests (1.0.86; live check pending); write actions only when the API permits
- [~] Group ban/unban, roles and audit logs with explicit permissions and confirmation (1.0.86; live check pending). Instance moderation is not started

## Worlds, players and history
- [~] Player notes and previous names done; alias-safe IDs, name matching and data retention controls
- [ ] List the open instances of a found world
- Note: portals placed by other players cannot be detected: VRChat writes no placement line to its log.
- Rule: Never bypass clone restrictions, hidden-avatar permissions, or private player data
- Rule: Never label people as KitsuNexus users unless they have explicitly opted in

## Avatar library and OSC
- [ ] Import and sync own favourite avatars using permitted API operations
- [ ] Provider plug-in interface with explicit opt-in, licence checks and per-provider throttling
- [ ] Search metadata across user-authorised public avatar sources
- [ ] Chatbox typing indicator and optional voice activity
- Rule: Avoid avatar ripping and do not clone or save restricted/private assets

## Data portability
- [ ] Restore the visit history from a backup (it is saved in the file but not read back)
- [ ] Signed share packs with manifest validation; reject executable scripts by default

## Release acceptance criteria
- [ ] SteamVR HUD renders when a headset is connected and clearly errors when unavailable
- [ ] No cross-account leakage; no external telemetry or unexpected network destinations
- Rule: No new external packages without a supply-chain review

## Test-build handoff (1 November 2026)
- [ ] Verify desktop HUD windows, saved geometry, history and opt-out behavior on Windows; no SteamVR hardware required for desktop testing.

### Local history test steps
1. Start the app with `npm start`, then Stats → Start desktop HUD.
2. Use History to browse saved entries; search by player, world, instance or event type.
3. Export CSV and JSON, choose a destination, and inspect the saved file. Canceling must not write a file.
4. Change Keep history (days) within 1–365. Confirming permanently deletes older entries; canceling retains the current policy.
5. Restart the app and confirm the retention value persists.
6. Turning recording off must stop new entries while leaving saved records available for browsing/export.

Automated verification on 2 November: 72 tests pass. App and HUD accessibility trees load with the new controls. Native screenshot capture timed out; fallback desktop screenshots did not show the HUD, so visual HUD verification remains unresolved. Windows directory packaging was started locally; do not treat an unfinished output folder as a release build.

### Desktop HUD runtime check (2 November 2026)
- Visually confirmed the HUD over the running desktop VRChat client after replacing layered transparency with a solid desktop window background.
- Current local world and player feed showed Avatar Testing Chamber and one player.
- Keyboard navigation scrolled the panel to history/settings; CSV export opened the expected native save dialog. Canceled that dialog with Escape.
- 72 automated tests passed after the window/scroll changes. Native window capture still times out; visual checks used the documented desktop_inspect fallback and inspected its exact PNG output.
- SteamVR, chatbox sending, translation providers, live joins/leaves, retention deletion and pop-out interaction were not exercised in this desktop check.
- Start directly with `npm start -- --desktop-hud`.

### Game-attached desktop redesign (2 November 2026)
- [ ] Exclusive fullscreen, mixed-DPI monitor movement and restart persistence need further runtime coverage. Use windowed/borderless VRChat for this desktop overlay.

### Desktop activity alerts (2 November 2026)
- [ ] Validate new live portal drops, another player's join/leave, avatar changes and instance travel during user testing. Portal/avatar events require recognized local log messages; no remote or private-avatar data is fetched.

### HUD interaction and transient alerts (2 November 2026)
- [ ] Live simultaneous alert expiry/stacking, detached-panel dragging and Discord overlay ordering need user testing; repositioning avoids overlap rather than controlling Discord's injected overlay.

### Current portal-log format fix (2 November 2026)
- [ ] Confirm the next newly placed portal produces an alert in the running HUD. Request completion is reported honestly without asserting creator, destination or confirmed placement. Past events remain suppressed on startup.

### Partner portal runtime limitation (2 November 2026)
Two partner portal tests produced `[PortalManager] Received portal destroy event.` at 15:25:31 and 15:26:04, with nearby generic inventory lookups but no explicit creation/placement message. The local request-completed parser does not establish reliable other-player placement detection. Keep this unverified; generic inventory fetches must not be treated as portal creation or attributed to a creator.
HUD interaction shortcut: Ctrl+Shift+F9, with Escape to return to the game.

### HUD shortcut recovery (2 November 2026)
- Added Ctrl+Alt+F9 fallback, visible registered-shortcut status, registration-failure logging, and Stats → Open HUD controls.
- Explicit open requests locate the VRChat window and tolerate a one-second focus transition; small alert windows restore a usable editor height.
- Activity alerts remain active independently of HUD live/player snapshot toggles.
- Observed portal destruction now reports removal/expiry. Other-player placement is still unavailable from observed logs; no inventory-based inference is made.
- Focus transition and portal-removal regression tests pass. Live desktop automation became unavailable (window listing times out even after reconnect), so these changes need user verification.

### Separate desktop overlays (2 November 2026)

Direct separate-overlay startup: `npm start -- --desktop-hud --hud-widgets=music,heart,alerts` (optional list: music,heart,players,alerts,tiles,lyrics).

User reported multiple/ghost processes during local testing. Stopped project Electron processes and launcher, confirmed no matching app/launcher remained, and did not relaunch. Added early duplicate-instance exit and before-quit overlay cleanup. Latest automated run: 83 tests pass before this lifecycle change; lifecycle change syntax-checked only. Final visual/pop-out testing remains pending.

### Overlay event/music regression checks (2 November 2026)
- Fixed a blank duplicate main notification box when alerts are detached; pop-outs disable background throttling to keep hidden-window updates active.
- Scoped panel selectors to `.widget` so a body widget attribute cannot capture panel operations/media controls.
- Identical preference submissions no longer invalidate pending music detection.
- Actual isolated Electron renderer test passes for visible music/heart text, three join/leave/avatar cards, expiry and fresh-alert reappearance. PNGs inspected locally. These are explicit synthetic fixtures, not a claim of new live VRChat events.
- Log-tail integration verifies historical suppression and subsequent live-appended join/avatar/leave delivery. Full Node suite: 84 passed.
- Single live-instance diagnostics before final restart confirmed nonempty music data reached the music renderer and its music element had visible layout. Current log event sequence matched collector/renderer sequence. New live user events still require confirmation.
