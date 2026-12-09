'use strict'
const test = require('node:test')
const assert = require('node:assert')
const { normalizeDisplayPrefs, displayPrefClasses, DEFAULT_PREFS } = require('../modules/ui/displayPrefs')

test('missing or junk display prefs fall back to full effects, normal text', () => {
  assert.deepStrictEqual(normalizeDisplayPrefs(null), { ...DEFAULT_PREFS })
  assert.deepStrictEqual(normalizeDisplayPrefs({ perfMode: 'ultra', readable: 'yes', textScale: 9 }), { ...DEFAULT_PREFS })
})

test('valid display prefs are kept, text scale accepts saved strings', () => {
  assert.deepStrictEqual(normalizeDisplayPrefs({ perfMode: 'lite', readable: true, textScale: '1.25', pauseWhenUnfocused: false }),
    { perfMode: 'lite', readable: true, textScale: 1.25, pauseWhenUnfocused: false })
})

test('low-end mode also stops motion; readable is independent', () => {
  assert.deepStrictEqual(displayPrefClasses({ perfMode: 'full' }), { 'ui-still': false, 'ui-lite': false, 'ui-readable': false })
  assert.deepStrictEqual(displayPrefClasses({ perfMode: 'reduced' }), { 'ui-still': true, 'ui-lite': false, 'ui-readable': false })
  assert.deepStrictEqual(displayPrefClasses({ perfMode: 'lite', readable: true }), { 'ui-still': true, 'ui-lite': true, 'ui-readable': true })
})
