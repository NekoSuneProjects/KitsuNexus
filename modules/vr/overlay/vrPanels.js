'use strict'
// The VR overlay's panels. Each widget panel reuses one desktop-HUD widget page
// (hud.html?mode=vr&widget=<id>), so VR and desktop show the same live data.
// The wrist bar is its own page with buttons that open/close the panels.
//
// resWidth/resHeight: pixels of the off-screen page. widthMeters: how wide the
// panel is in VR (height follows the page's aspect ratio). minHeight: the smallest the
// page shrinks to when it fits its content (lists stay a readable size when nearly empty).

const PANELS = Object.freeze([
  { id: 'wrist', title: 'Wrist bar', page: 'wrist', resWidth: 480, resHeight: 160, widthMeters: 0.16, grabbable: false },
  { id: 'alerts', title: 'Activity', widget: 'alerts', resWidth: 520, resHeight: 460, minHeight: 260, widthMeters: 0.55, grabbable: true },
  { id: 'players', title: 'Players', widget: 'players', resWidth: 520, resHeight: 460, minHeight: 260, widthMeters: 0.55, grabbable: true },
  { id: 'music', title: 'Now Playing', widget: 'music', resWidth: 480, resHeight: 240, widthMeters: 0.36, grabbable: true },
  { id: 'lyrics', title: 'Lyrics', widget: 'lyrics', resWidth: 480, resHeight: 300, minHeight: 160, widthMeters: 0.4, grabbable: true },
  { id: 'heart', title: 'Heart Rate', widget: 'heart', resWidth: 320, resHeight: 200, widthMeters: 0.22, grabbable: true },
  { id: 'tiles', title: 'Stats', widget: 'tiles', resWidth: 520, resHeight: 300, widthMeters: 0.4, grabbable: true }
].map(p => Object.freeze(p)))

const PANEL_IDS = Object.freeze(PANELS.map(p => p.id))

// Join alerts (staff, blocked players, lobby crash, KitsuNexus safety) pop up in
// front of your face for as long as the desktop alert shows. Not part of layouts.
// Taller than the desktop alert (210) so long hand-frame results fit; the page is
// transparent around the card, and the card is centred in it.
const ALERT_PANEL = Object.freeze({ id: 'joinAlert', title: 'Alert', page: 'joinAlert', resWidth: 560, resHeight: 380, widthMeters: 0.5 })

function getPanel (id) { return PANELS.find(p => p.id === id) || null }

module.exports = { PANELS, PANEL_IDS, ALERT_PANEL, getPanel }
