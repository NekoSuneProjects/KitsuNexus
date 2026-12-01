'use strict'

// Quick Launch auto-layout: tile every open VRChat window in a grid on one display.
// Win32 window positioning only (FindWindowExW / SetWindowPos via koffi); no game
// hooks or process memory access. MAIN process, Windows-only. Windows in exclusive
// fullscreen can't be moved; VRChat needs to run windowed (the default, or
// `-screen-fullscreen 0`) for this to work.

// Split `area` ({ x, y, width, height }) into `count` near-square tiles, row by row.
function tileRects (count, area) {
  const n = Math.max(0, Math.floor(count))
  if (!n || !area || area.width <= 0 || area.height <= 0) return []
  const cols = Math.ceil(Math.sqrt(n))
  const rows = Math.ceil(n / cols)
  const w = Math.floor(area.width / cols)
  const h = Math.floor(area.height / rows)
  const out = []
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols); const c = i % cols
    out.push({ x: area.x + c * w, y: area.y + r * h, width: w, height: h })
  }
  return out
}

let win = null
function win32 () {
  if (win) return win
  const ffi = require('koffi')
  const user = ffi.load('user32.dll')
  const kernel = ffi.load('kernel32.dll')
  win = {
    ffi,
    findEx: user.func('void * __stdcall FindWindowExW(void *, void *, void *, str16)'),
    pidOf: user.func('uint32_t __stdcall GetWindowThreadProcessId(void *, _Out_ uint32_t *)'),
    visible: user.func('int __stdcall IsWindowVisible(void *)'),
    iconic: user.func('int __stdcall IsIconic(void *)'),
    show: user.func('int __stdcall ShowWindow(void *, int)'),
    setPos: user.func('int __stdcall SetWindowPos(void *, void *, int, int, int, int, uint32_t)'),
    open: kernel.func('void * __stdcall OpenProcess(uint32_t, int, uint32_t)'),
    query: kernel.func('int __stdcall QueryFullProcessImageNameW(void *, uint32_t, void *, _Inout_ uint32_t *)'),
    close: kernel.func('int __stdcall CloseHandle(void *)')
  }
  return win
}

function isVrchatProcess (w, hwnd) {
  const pid = [0]; w.pidOf(hwnd, pid)
  const handle = w.open(0x1000, 0, pid[0]) // PROCESS_QUERY_LIMITED_INFORMATION
  if (!handle) return null
  const text = Buffer.alloc(65536); const size = [32768]
  try {
    if (!w.query(handle, 0, text, size)) return null
    return /[\\/]VRChat\.exe$/i.test(text.toString('utf16le', 0, size[0] * 2)) ? pid[0] : null
  } finally { w.close(handle) }
}

// Every visible top-level window titled "VRChat" that belongs to VRChat.exe, one per
// process, in process-id order (so the launch order roughly maps to the grid order).
function findVrchatWindows () {
  if (process.platform !== 'win32') return []
  const w = win32()
  const found = new Map()
  let prev = null
  for (let i = 0; i < 256; i++) {
    const hwnd = w.findEx(null, prev, null, 'VRChat')
    if (!hwnd) break
    prev = hwnd
    if (!w.visible(hwnd)) continue
    const pid = isVrchatProcess(w, hwnd)
    if (pid && !found.has(pid)) found.set(pid, hwnd)
  }
  return [...found.entries()].sort((a, b) => a[0] - b[0]).map(([, hwnd]) => hwnd)
}

// area: physical-pixel work area of the target display.
function tileVrchatWindows (area) {
  if (process.platform !== 'win32') return { ok: false, error: 'Auto-layout is only available on Windows.' }
  const windows = findVrchatWindows()
  if (!windows.length) return { ok: false, count: 0, error: 'No VRChat windows found.' }
  const w = win32()
  const rects = tileRects(windows.length, area)
  let moved = 0
  windows.forEach((hwnd, i) => {
    if (w.iconic(hwnd)) w.show(hwnd, 9) // SW_RESTORE
    const r = rects[i]
    // SWP_NOZORDER | SWP_NOACTIVATE
    if (w.setPos(hwnd, null, r.x, r.y, r.width, r.height, 0x0004 | 0x0010)) moved++
  })
  return { ok: moved > 0, count: windows.length, moved, error: moved ? undefined : 'VRChat refused to move (is it in exclusive fullscreen?).' }
}

// Physical-pixel screen rectangle of the VRChat window's client (game) area, for OCR
// to read only inside the game. With several VRChat windows, the focused one wins,
// otherwise the largest. null when VRChat isn't open or is minimized.
let clientFns = null
function vrchatClientRect () {
  if (process.platform !== 'win32') return null
  const windows = findVrchatWindows()
  if (!windows.length) return null
  const w = win32()
  if (!clientFns) {
    const user = w.ffi.load('user32.dll')
    clientFns = {
      rect: user.func('int __stdcall GetClientRect(void *, void *)'),
      origin: user.func('int __stdcall ClientToScreen(void *, void *)'),
      foreground: user.func('void * __stdcall GetForegroundWindow()')
    }
  }
  const fg = clientFns.foreground()
  const fgAddr = fg ? w.ffi.address(fg) : 0n
  let best = null
  for (const hwnd of windows) {
    if (w.iconic(hwnd)) continue
    const b = Buffer.alloc(16); const p = Buffer.alloc(8)
    if (!clientFns.rect(hwnd, b) || !clientFns.origin(hwnd, p)) continue
    const r = { x: p.readInt32LE(0), y: p.readInt32LE(4), width: b.readInt32LE(8), height: b.readInt32LE(12) }
    if (r.width < 100 || r.height < 100) continue
    if (fgAddr && w.ffi.address(hwnd) === fgAddr) return r
    if (!best || r.width * r.height > best.width * best.height) best = r
  }
  return best
}

// Map a screen rectangle into captured-frame pixels, given where the captured frame
// sits on screen (same coordinate space as `rect`). Clipped to the frame; null if
// the rectangle isn't on the captured frame at all.
function rectInFrame (rect, captureRect, frameWidth, frameHeight) {
  if (!rect || !captureRect || !captureRect.width || !captureRect.height) return null
  const sx = frameWidth / captureRect.width; const sy = frameHeight / captureRect.height
  const x0 = Math.max(0, Math.round((rect.x - captureRect.x) * sx))
  const y0 = Math.max(0, Math.round((rect.y - captureRect.y) * sy))
  const x1 = Math.min(frameWidth, Math.round((rect.x + rect.width - captureRect.x) * sx))
  const y1 = Math.min(frameHeight, Math.round((rect.y + rect.height - captureRect.y) * sy))
  return x1 - x0 >= 50 && y1 - y0 >= 50 ? { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } : null
}

module.exports = { tileRects, findVrchatWindows, tileVrchatWindows, vrchatClientRect, rectInFrame }
