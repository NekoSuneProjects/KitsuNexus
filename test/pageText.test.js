'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { translate } = require('../modules/i18n/pageText')
const { getPhrases } = require('../modules/i18n/i18n')

const dir = path.join(__dirname, '../modules/i18n/phrases')
const files = fs.readdirSync(dir)
const read = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))

test('icons and spaces around a phrase stay', () => {
  const p = { Alerts: 'Warnungen', 'Loading…': 'Lädt…', '(optional)': '(freiwillig)', Off: 'Aus' }
  assert.equal(translate(p, '🔔 Alerts'), '🔔 Warnungen')
  assert.equal(translate(p, '\n  Alerts '), '\n  Warnungen ')
  assert.equal(translate(p, 'Loading…'), 'Lädt…')
  assert.equal(translate(p, ' (optional)'), ' (freiwillig)')
  for (const same of ['Alerts for Bob', 'constructor', '', '   ', '42', 'off']) assert.equal(translate(p, same), same)
})

test('all languages have the same phrases, none empty', () => {
  const keys = Object.keys(read('de.json'))
  assert.ok(keys.length > 400)
  for (const f of files) {
    assert.deepEqual(Object.keys(read(f)), keys, f)
    for (const [k, v] of Object.entries(read(f))) assert.ok(typeof v === 'string' && v.trim() && !/[<>|]/.test(v), `${f}: ${k}`)
    assert.ok(fs.existsSync(path.join(__dirname, '../modules/i18n/locales', f)), f)
  }
})

test('every phrase is still used by the app', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8').replace(/&amp;/g, '&').replace(/\s+/g, ' ')
  const code = fs.readFileSync(path.join(__dirname, '../renderer.js'), 'utf8')
  const unused = Object.keys(read('de.json')).filter(k => !html.includes(k) && !code.includes(`'${k}'`))
  assert.deepEqual(unused, [])
})

test('an unknown language gives no phrases and no file outside the folder', () => {
  for (const l of ['en', 'xx', '../locales/de', null, '__proto__']) assert.deepEqual(getPhrases(l), {})
  assert.equal(getPhrases('de').Settings, 'Einstellungen')
})
