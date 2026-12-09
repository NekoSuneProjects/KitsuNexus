'use strict'
// Settings -> Performance & readability. Pure helpers so the renderer and the
// tests agree on what each saved value means. The CSS lives in assets/display-prefs.css.

const PERF_MODES = ['full', 'reduced', 'lite']
const TEXT_SCALES = [1, 1.1, 1.25, 1.4]
const DEFAULT_PREFS = Object.freeze({ perfMode: 'full', readable: false, textScale: 1, pauseWhenUnfocused: true })

function normalizeDisplayPrefs (raw) {
  const p = raw && typeof raw === 'object' ? raw : {}
  const scale = Number(p.textScale)
  return {
    perfMode: PERF_MODES.includes(p.perfMode) ? p.perfMode : DEFAULT_PREFS.perfMode,
    readable: p.readable === true,
    textScale: TEXT_SCALES.includes(scale) ? scale : DEFAULT_PREFS.textScale,
    // On unless explicitly turned off: games and VR need the GPU more than the snow does.
    pauseWhenUnfocused: p.pauseWhenUnfocused !== false
  }
}

// Classes to put on <html>. "lite" also implies "still": a low-end PC gains
// nothing from animations, and stopping them is the biggest single saving.
function displayPrefClasses (prefs) {
  const p = normalizeDisplayPrefs(prefs)
  return {
    'ui-still': p.perfMode === 'reduced' || p.perfMode === 'lite',
    'ui-lite': p.perfMode === 'lite',
    'ui-readable': p.readable
  }
}

module.exports = { PERF_MODES, TEXT_SCALES, DEFAULT_PREFS, normalizeDisplayPrefs, displayPrefClasses }
