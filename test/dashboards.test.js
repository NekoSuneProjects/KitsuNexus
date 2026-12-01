'use strict'
// Home dashboards: saved layouts are repaired against the current widget catalog.
const test = require('node:test')
const assert = require('node:assert/strict')
const { normalizeDashboards, activeBoard, addBoard, removeBoard, updateBoard, moveWidget } = require('../modules/ui/dashboards')

const CATALOG = ['hero', 'metrics', 'quick', 'worlds', 'news', 'heart', 'pc']

test('nothing saved gives one default dashboard', () => {
  const s = normalizeDashboards(null, CATALOG)
  assert.equal(s.boards.length, 1)
  assert.deepEqual(activeBoard(s).widgets, ['hero', 'metrics', 'quick', 'worlds', 'news'])
})

test('unknown widgets, duplicates and bad ids are cleaned up', () => {
  const s = normalizeDashboards({ active: 'gone', boards: [{ id: 'a', name: '  Stream  ', widgets: ['heart', 'removedWidget', 'heart', 'pc'] }, { id: 'a', widgets: 'nope' }, null] }, CATALOG)
  assert.equal(s.boards.length, 2)
  assert.deepEqual(s.boards[0], { id: 'a', name: 'Stream', widgets: ['heart', 'pc'] })
  assert.notEqual(s.boards[1].id, 'a', 'duplicate id replaced')
  assert.deepEqual(s.boards[1].widgets, [])
  assert.equal(s.active, 'a', 'missing active falls back to the first')
})

test('add, rename, reorder and remove dashboards', () => {
  let s = normalizeDashboards(null, CATALOG)
  s = addBoard(s, 'Streaming', ['heart'])
  assert.equal(activeBoard(s).name, 'Streaming')
  s = updateBoard(s, s.active, b => ({ widgets: [...b.widgets, 'pc'] }))
  assert.deepEqual(activeBoard(s).widgets, ['heart', 'pc'])
  assert.deepEqual(moveWidget(['a', 'b', 'c'], 'c', -1), ['a', 'c', 'b'])
  assert.deepEqual(moveWidget(['a', 'b'], 'a', -1), ['a', 'b'], 'edge stays put')
  s = removeBoard(s, s.active)
  assert.equal(s.boards.length, 1); assert.equal(activeBoard(s).name, 'Main')
  assert.equal(removeBoard(s, s.active), s, 'the last dashboard cannot be removed')
})
