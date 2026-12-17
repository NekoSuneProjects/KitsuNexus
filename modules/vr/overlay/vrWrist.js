'use strict'
/* global createPageText */
// VR wrist bar: clock, heart rate, a button per panel, layout mode and layout switching.
// State comes from vrPanelManager ('vr:wrist-state'); clicks go back as wrist actions.
const bridge = window.kitsunexusWrist
const ICONS = { alerts: '🔔', players: '👥', music: '🎵', lyrics: '🎤', heart: '❤️', tiles: '📊' }
const SHORT = { alerts: 'Activity', players: 'Players', music: 'Music', lyrics: 'Lyrics', heart: 'Heart', tiles: 'Stats' }
const pageText = createPageText(document.body)
const tl = pageText.say
const $ = id => document.getElementById(id)
let state = { panels: [], layoutMode: false, layout: 'Default' }

function button (id, icon, label, pressed, onClick) {
  const b = document.createElement('button')
  b.type = 'button'; b.id = id
  b.setAttribute('aria-pressed', String(!!pressed))
  const i = document.createElement('span'); i.className = 'ico'; i.textContent = icon
  const l = document.createElement('span'); l.className = 'lbl'; l.textContent = label
  b.append(i, l)
  b.addEventListener('click', onClick)
  return b
}

function render () {
  const row = $('panelButtons')
  row.textContent = ''
  row.classList.toggle('with-stop', !!state.stopButton)
  if (state.stopButton) row.append(button('stopAll', '⛔', tl('Stop'), false, () => bridge.action({ op: 'stop' })))
  for (const p of state.panels) {
    if (p.id === 'wrist') continue
    row.append(button(`panel-${p.id}`, ICONS[p.id] || '▢', tl(SHORT[p.id] || p.title), p.open, () => bridge.action({ op: 'toggle', id: p.id })))
  }
  row.append(button('layoutMode', '✥', state.layoutMode ? tl('Done') : tl('Move'), state.layoutMode, () => bridge.action({ op: 'layoutMode', on: !state.layoutMode })))
  $('layoutName').textContent = !state.layout || state.layout === 'Default' ? tl('Default') : state.layout
  const many = (state.layouts || []).length > 1
  $('prevLayout').hidden = !many; $('nextLayout').hidden = !many
}

$('prevLayout').addEventListener('click', () => bridge.action({ op: 'cycleLayout', step: -1 }))
$('nextLayout').addEventListener('click', () => bridge.action({ op: 'cycleLayout', step: 1 }))
bridge.onState(next => { state = next || state; render() })
bridge.onData(data => {
  if (data && typeof data.heart === 'string') $('heart').textContent = /\d/.test(data.heart) ? `❤ ${data.heart}` : ''
})
const tick = () => { $('clock').textContent = bridge.formatTime() }
tick(); setInterval(tick, 15000)
render()
bridge.onPhrases(phrases => { pageText.use(phrases); render() })
