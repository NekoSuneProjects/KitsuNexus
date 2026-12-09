'use strict'
// Page script for vrSimulator.html (the desktop controller simulator).
/* global kitsunexusSim */
(function () {
  const sim = window.kitsunexusSim
  let hand = 'right'
  let held = false
  const $ = id => document.getElementById(id)
  const fmt = v => (v >= 0 ? ' ' : '') + v.toFixed(2)

  function showError (err) { $('err').textContent = err ? String(err) : '' }
  async function send (request) {
    try {
      const r = await sim.send(request)
      showError(r && r.ok === false ? r.error : '')
      return r
    } catch (err) { showError(err.message) }
  }

  function selectHand (h) {
    hand = h
    for (const side of ['left', 'right']) $('hand-' + side).classList.toggle('selected', side === hand)
  }

  function render (state) {
    if (!state) return
    for (const side of ['left', 'right']) {
      const s = state.hands?.[side]
      if (s) {
        $('pos-' + side).textContent = `pos ${s.position.map(fmt).join(' ')}\nrot ${s.rotation.map(v => Math.round(v)).join('° ')}°` + (s.buzzes ? `  · buzzed ×${s.buzzes}` : '')
        $('trig-' + side).style.width = Math.round(s.trigger * 100) + '%'
      }
      if (state.pointer !== undefined) {
        const p = state.pointer?.[side]
        $('point-' + side).textContent = p ? `→ ${p.panel} (${p.x}, ${p.y})${p.clicked ? ' · clicked' : ''}` : ''
      }
    }
    if (Array.isArray(state.panels)) {
      const row = $('aimRow')
      const have = [...row.querySelectorAll('button')].map(b => b.dataset.aim).join()
      if (have !== state.panels.join()) {
        for (const b of row.querySelectorAll('button')) b.remove()
        for (const id of state.panels) {
          const b = document.createElement('button')
          b.dataset.aim = id
          b.textContent = id
          row.appendChild(b)
        }
      }
    }
  }

  document.addEventListener('click', e => {
    const handBox = e.target.closest('.hand')
    if (handBox) return selectHand(handBox.dataset.hand)
    const b = e.target.closest('button')
    if (!b) return
    if (b.dataset.preset) send({ op: 'preset', name: b.dataset.preset })
    else if (b.dataset.aim) send({ op: 'aim', hand, panel: b.dataset.aim })
    else if (b.dataset.op === 'click') send({ op: 'click', hand })
    else if (b.dataset.op) send({ op: b.dataset.op })
  })

  const MOVES = { KeyW: [0, 0, -1], KeyS: [0, 0, 1], KeyA: [-1, 0, 0], KeyD: [1, 0, 0], KeyR: [0, 1, 0], KeyF: [0, -1, 0] }
  const TURNS = { ArrowLeft: [0, 1, 0], ArrowRight: [0, -1, 0], ArrowUp: [1, 0, 0], ArrowDown: [-1, 0, 0] }
  document.addEventListener('keydown', e => {
    if (e.code === 'Tab') { e.preventDefault(); selectHand(hand === 'left' ? 'right' : 'left'); return }
    if (e.code === 'Space') { e.preventDefault(); if (!held) { held = true; send({ op: 'set', hand, patch: { trigger: 1 } }) } return }
    const step = e.shiftKey ? 0.005 : 0.03
    const turn = e.shiftKey ? 1 : 6
    if (MOVES[e.code]) { e.preventDefault(); send({ op: 'nudge', hand, move: MOVES[e.code].map(v => v * step) }) } else if (TURNS[e.code]) { e.preventDefault(); send({ op: 'nudge', hand, turn: TURNS[e.code].map(v => v * turn) }) }
  })
  document.addEventListener('keyup', e => {
    if (e.code === 'Space' && held) { held = false; send({ op: 'set', hand, patch: { trigger: 0 } }) }
  })
  window.addEventListener('blur', () => { if (held) { held = false; send({ op: 'set', hand, patch: { trigger: 0 } }) } })

  sim.onState(render)
  selectHand('right')
  send({ op: 'state' }).then(r => r && render(r.state))
})()
