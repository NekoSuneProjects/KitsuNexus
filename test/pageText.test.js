'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { translate, fill } = require('../modules/i18n/pageText')
const { translateAlert, WHOLE, WHERE } = require('../modules/i18n/alertText')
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

test('values go into named gaps once and are never read as gaps themselves', () => {
  assert.equal(fill('Delete "{name}" ({n})?', { name: '{n} $& Fox', n: 0 }), 'Delete "{n} $& Fox" (0)?')
  assert.equal(fill('{missing} {constructor}', {}), '{missing} {constructor}')
  assert.equal(fill('Paste {1}'), 'Paste {1}')
})

test('every text given to tl() with values has all of them, and is translated', () => {
  const phrases = read('de.json')
  const code = ['renderer.js', 'modules/chat/chatPage.js', 'modules/chat/chatExtras.js', 'modules/vr/overlay/hud.js'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n')
  const used = [...code.matchAll(/\btl\(('(?:[^'\\]|\\.)*'), \{/g)].map(m => {
    const text = m[1].slice(1, -1).replace(/\\'/g, "'")
    let end = m.index + m[0].length; let depth = 1
    while (depth) { if (code[end] === '{') depth++; if (code[end] === '}') depth--; end++ }
    for (const [, gap] of text.matchAll(/\{(\w+)\}/g)) assert.match(code.slice(m.index + m[0].length, end), new RegExp(`\\b${gap}\\b`), text)
    return text
  })
  assert.ok(used.length > 20)
  assert.deepEqual(used.filter(k => !(k in phrases) && !(k.replace(/^[^\p{L}\p{N}({]+/u, '') in phrases)), [])
  assert.doesNotMatch(code, /(confirmDialog|promptDialog|window\.confirm)\(['`]/) // questions go through tl()
})

test('all languages have the same phrases, none empty', () => {
  const keys = Object.keys(read('de.json'))
  assert.ok(keys.length > 400)
  for (const f of files) {
    assert.deepEqual(Object.keys(read(f)), keys, f)
    for (const [k, v] of Object.entries(read(f))) assert.ok(typeof v === 'string' && v.trim() && !/[<>|]/.test(k.includes('>') ? v.replace('>', '') : v), `${f}: ${k}`)
    assert.ok(fs.existsSync(path.join(__dirname, '../modules/i18n/locales', f)), f)
  }
})

test('every phrase is still used by the app', () => {
  const html = ['index.html', 'modules/vr/overlay/hud.html', 'modules/vr/overlay/vrWrist.html'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n').replace(/&amp;/g, '&').replace(/&gt;/g, '>').replace(/&asymp;/g, '≈').replace(/&rarr;/g, '→').replace(/(\s|&nbsp;)+/g, ' ')
  const code = ['renderer.js', 'modules/vrchat/groups/groupModerationUi.js', 'modules/chat/chatPage.js', 'modules/chat/chatExtras.js', 'modules/widgets/widgetPack.js', 'modules/ui/friendSections.js', 'modules/vr/overlay/hud.js', 'modules/i18n/alertText.js', 'modules/vr/overlay/vrWrist.js', 'modules/vr/overlay/vrOverlayController.js', 'modules/vr/handsFrame/frameModes.js', 'modules/vr/handsFrame/handsFrameService.js'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n')
  // A sentence with gaps is in the page as its pieces; code escapes apostrophes and may add an icon or a space.
  const inCode = k => { const at = code.indexOf(k.replace(/'/g, "\\'")); return at > 0 }
  const unused = Object.keys(read('de.json')).filter(k => !k.split(/\{\d+\}/).every(part => html.includes(part)) && !inCode(k))
  assert.deepEqual(unused, [])
})

test('a translated sentence keeps every gap exactly once', () => {
  const gaps = s => (s.match(/\{\w+\}/g) || []).sort().join()
  let sentences = 0
  for (const f of files) {
    for (const [k, v] of Object.entries(read(f))) {
      if (gaps(k)) sentences++
      assert.equal(gaps(v), gaps(k), `${f}: ${k}`)
    }
  }
  assert.ok(sentences > 400)
})

test('the HUD looks up its fixed texts', () => {
  const phrases = read('de.json')
  const hud = fs.readFileSync(path.join(__dirname, '../modules/vr/overlay/hud.js'), 'utf8')
  const list = hud.slice(hud.indexOf('const STATES'), hud.indexOf('const PATTERNS'))
  const texts = [...list.matchAll(/'([^']+)'/g)].map(m => m[1])
  assert.ok(texts.length > 20)
  assert.deepEqual(texts.filter(k => !(k in phrases)), [])
  const html = fs.readFileSync(path.join(__dirname, '../modules/vr/overlay/hud.html'), 'utf8')
  assert.ok(html.indexOf('i18n/pageText.js') < html.indexOf('src="hud.js"'))
})

test('alerts are translated, and names, hosts and reasons in them are not', () => {
  const de = text => translateAlert(getPhrases('de'), text)
  assert.equal(de('⚠ IP grabber detected'), '⚠ IP-Grabber erkannt')
  assert.equal(de('Friends is on your block list.'), 'Friends steht auf deiner Blockierliste.')
  assert.equal(de('a.b imitates c.d. Your IP may be logged if it loads.'), 'a.b ahmt c.d nach. Deine IP kann beim Laden aufgezeichnet werden.')
  assert.equal(de('In your instance. Known crasher.'), 'In deiner Instanz. Known crasher.')
  assert.equal(de('In your instance.'), 'In deiner Instanz.')
  assert.equal(de('Video player · Bob'), 'Videoplayer · Bob')
  for (const same of ['Friends', 'Players', 'Settings', '⚠ Settings', '', undefined]) assert.equal(de(same), same)
  assert.equal(translateAlert({}, '{name} is online'), '{name} is online')
  assert.deepEqual([...WHOLE, ...WHERE].filter(k => !(k in getPhrases('de'))), [])
})

test('an unknown language gives no phrases and no file outside the folder', () => {
  for (const l of ['en', 'xx', '../locales/de', null, '__proto__']) assert.deepEqual(getPhrases(l), {})
  assert.equal(getPhrases('de').Settings, 'Einstellungen')
})
