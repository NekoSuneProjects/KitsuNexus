'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const source = fs.readFileSync(path.join(__dirname, '../renderer.js'), 'utf8').replace(/\r\n/g, '\n')
const take = name => new RegExp(`^function ${name} \\([\\s\\S]*?^}`, 'm').exec(source)[0]
const { songTimeline } = vm.runInNewContext(`${take('buildSong')}\n${take('songTimeline')}\n;({ songTimeline })`)
const progress = { time: '1:23-3:34', progress: '1:23', duration: '3:34', bar: '▓▓░░' }
const song = status => ({ found: true, title: 'Song', artist: 'Band', status })

test('a playing song keeps its bar and time', () => {
  assert.deepEqual({ ...songTimeline(song('Playing'), progress) }, { songTime: '1:23-3:34', songProgress: '1:23', songDuration: '3:34', songBar: '▓▓░░' })
})
test('a paused, stopped or missing song has no bar or time next to "Not playing"', () => {
  for (const m of [song('Paused'), song('Stopped'), { found: false }, null]) {
    assert.deepEqual(Object.values(songTimeline(m, progress)), ['', '', '', ''])
  }
})
