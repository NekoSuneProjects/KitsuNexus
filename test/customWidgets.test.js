'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { readWidget, listWidgets, dataFor, fileFor } = require('../modules/widgets/widgetPack')

function folder (t, id, manifest, files = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kn-widgets-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  fs.mkdirSync(path.join(root, id))
  for (const [name, body] of Object.entries({ 'widget.json': JSON.stringify(manifest), 'index.html': '<p>hi</p>', ...files })) fs.writeFileSync(path.join(root, id, name), body)
  return root
}

test('the example widget that ships with the app is valid', () => {
  const w = readWidget(path.join(__dirname, '../modules/widgets'), 'example')
  assert.deepEqual(w.permissions, ['world', 'music'])
})

test('a manifest can only ask for known things', t => {
  const ok = { name: 'A', permissions: ['world'] }
  assert.equal(readWidget(folder(t, 'a', ok), 'a').width, 320)
  assert.equal(readWidget(folder(t, 'a', { ...ok, width: 99999 }), 'a').width, 1600)
  for (const bad of [{ ...ok, permissions: ['files'] }, { ...ok, permissions: ['constructor'] }, { ...ok, permissions: 'world' }, { ...ok, nodeIntegration: true }, { permissions: [] }, []]) {
    assert.throws(() => readWidget(folder(t, 'a', bad), 'a'))
  }
  assert.throws(() => readWidget(folder(t, 'a', ok, { 'run.exe': 'x' }), 'a'), /file type/)
  for (const id of ['..', 'A', 'a/b', '']) assert.throws(() => readWidget(folder(t, 'a', ok), id), /folder name/)
})

test('a broken widget is listed with its problem and does not hide the others', t => {
  const root = folder(t, 'a', { name: 'A' })
  fs.mkdirSync(path.join(root, 'broken'))
  assert.deepEqual(listWidgets(root).map(w => [w.id, !!w.error]), [['a', false], ['broken', true]])
  assert.deepEqual(listWidgets(path.join(root, 'nothing')), [])
})

test('any changed file changes the hash, so it has to be allowed again', t => {
  const root = folder(t, 'a', { name: 'A' }, { 'x.js': '1' })
  const before = readWidget(root, 'a').hash
  assert.equal(readWidget(root, 'a').hash, before)
  fs.writeFileSync(path.join(root, 'a', 'x.js'), '2')
  assert.notEqual(readWidget(root, 'a').hash, before)
})

test('a widget gets only the data it was allowed', () => {
  const data = { sessionInfo: { inWorld: true, world: 'W', players: 2, instanceId: 'secret' }, players: ['Ann'], track: { title: 'S', path: 'secret' }, heart: '88 BPM', fps: 72, friendAlert: { name: 'secret' } }
  assert.deepEqual(dataFor([], data), {})
  assert.deepEqual(dataFor(['heart', 'fps'], data), { heart: 88, fps: 72 })
  assert.deepEqual(dataFor(['players'], data), { players: ['Ann'] })
  assert.doesNotMatch(JSON.stringify(dataFor(['world', 'players', 'music', 'heart', 'fps'], data)), /secret/)
  assert.equal(dataFor(['heart'], { heart: 'Not connected' }).heart, null)
})

test('a widget can only load its own files', t => {
  const w = readWidget(folder(t, 'a', { name: 'A' }, { 'x.js': '1' }), 'a')
  assert.equal(fileFor(w, 'kn-widget://a/').type, 'text/html; charset=utf-8')
  assert.match(fileFor(w, 'kn-widget://a/x.js').path, /x\.js$/)
  for (const url of ['kn-widget://a/../../settings.json', 'kn-widget://a/..%2f..%2fsettings.json', 'kn-widget://a/%2e%2e/b/index.html', 'kn-widget://b/index.html', 'kn-widget://a/C:%5Cx.js', 'kn-widget://a/%', 'nope']) assert.equal(fileFor(w, url), null, url)
})
