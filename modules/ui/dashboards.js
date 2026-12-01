'use strict'

// Home dashboards: named layouts of widgets (which ones are shown, in what order),
// switchable from the Home tab like VRCX's configurable panels. Pure data helpers;
// the renderer builds the widgets. Saved under the 'homeDashboards' setting.

const DEFAULT_WIDGETS = ['hero', 'metrics', 'quick', 'worlds', 'news']

function uid () { return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }

// Repair whatever was saved against the widgets this version has: unknown widgets
// are dropped, duplicates removed, names trimmed, and there is always at least one
// dashboard with a valid active id.
function normalizeDashboards (saved, catalog) {
  const known = new Set(catalog)
  const boards = []
  const seenIds = new Set()
  for (const b of (saved && Array.isArray(saved.boards) ? saved.boards : [])) {
    if (!b || typeof b !== 'object') continue
    let id = typeof b.id === 'string' && b.id ? b.id : uid()
    while (seenIds.has(id)) id = uid()
    seenIds.add(id)
    const widgets = [...new Set((Array.isArray(b.widgets) ? b.widgets : []).filter(w => known.has(w)))]
    boards.push({ id, name: String(b.name || 'Dashboard').trim().slice(0, 40) || 'Dashboard', widgets })
  }
  if (!boards.length) boards.push({ id: 'main', name: 'Main', widgets: DEFAULT_WIDGETS.filter(w => known.has(w)) })
  const active = saved && boards.some(b => b.id === saved.active) ? saved.active : boards[0].id
  return { active, boards }
}

const activeBoard = state => state.boards.find(b => b.id === state.active) || state.boards[0]

function addBoard (state, name, widgets = DEFAULT_WIDGETS) {
  const board = { id: uid(), name: String(name || 'Dashboard').trim().slice(0, 40) || 'Dashboard', widgets: [...widgets] }
  return { active: board.id, boards: [...state.boards, board] }
}

function removeBoard (state, id) {
  if (state.boards.length <= 1) return state
  const boards = state.boards.filter(b => b.id !== id)
  return { active: boards.some(b => b.id === state.active) ? state.active : boards[0].id, boards }
}

function updateBoard (state, id, fn) {
  return { ...state, boards: state.boards.map(b => b.id === id ? { ...b, ...fn(b) } : b) }
}

// Move a widget up (-1) or down (+1) within a board's order.
function moveWidget (widgets, widget, dir) {
  const list = [...widgets]
  const i = list.indexOf(widget); const j = i + dir
  if (i < 0 || j < 0 || j >= list.length) return list
  ;[list[i], list[j]] = [list[j], list[i]]
  return list
}

module.exports = { DEFAULT_WIDGETS, normalizeDashboards, activeBoard, addBoard, removeBoard, updateBoard, moveWidget }
