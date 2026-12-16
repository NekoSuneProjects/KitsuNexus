// modules/stats/rtssFps.js
// The game's frame rate, from RivaTuner Statistics Server (comes with MSI Afterburner).
// RTSS measures games and shares the numbers with other programs through a block of shared
// memory, version 2. This only reads that block: KitsuNexus doesn't touch the game, doesn't
// start RTSS and needs no admin rights. No RTSS running = no value. Windows, MAIN process.

const SIGNATURE = 0x52545353 // 'RTSS'
const NAME_MAX = 260
const STALE_MS = 4000

function createFpsReader ({ koffi = () => require('koffi'), name = 'RTSSSharedMemoryV2', exe = 'VRChat.exe', now = Date.now } = {}) {
  let k = null; let fn = null; let failed = false
  let last = { tick: -1, at: 0 }
  function load () {
    if (fn || failed) return !!fn
    try {
      k = koffi()
      const lib = k.load('kernel32.dll')
      fn = {
        open: lib.func('void * __stdcall OpenFileMappingA(uint32_t, int, str)'),
        map: lib.func('void * __stdcall MapViewOfFile(void *, uint32_t, uint32_t, uint32_t, size_t)'),
        unmap: lib.func('int __stdcall UnmapViewOfFile(void *)'),
        close: lib.func('int __stdcall CloseHandle(void *)')
      }
    } catch (_) { failed = true }
    return !!fn
  }
  function find (view) {
    const u32 = offset => k.decode(view, offset, 'uint32_t')
    if (u32(0) !== SIGNATURE || u32(4) < 0x00020000) return null
    const size = u32(8); const start = u32(12); const count = u32(16)
    if (size < 284 || size > 1e6 || count > 1024) return null
    const want = exe.toLowerCase()
    for (let i = 0; i < count; i++) {
      const at = start + i * size
      if (!u32(at)) continue
      const bytes = Buffer.from(k.decode(view, at + 4, 'uint8_t', NAME_MAX))
      const end = bytes.indexOf(0)
      if (!bytes.toString('latin1', 0, end < 0 ? NAME_MAX : end).toLowerCase().endsWith(want)) continue
      return { from: u32(at + 268), to: u32(at + 272), frames: u32(at + 276) }
    }
    return null
  }
  // Frames per second as a number, or null when nobody measures the game right now.
  function read () {
    if (process.platform !== 'win32' || !load()) return null
    let handle = null; let view = null
    try {
      handle = fn.open(4, 0, name) // 4 = read only
      if (!handle) return null
      view = fn.map(handle, 4, 0, 0, 0)
      const app = view && find(view)
      if (!app || app.to <= app.from || !app.frames) return null
      // The entry stays there after the game stops or hangs: only moving numbers count.
      if (app.to !== last.tick) last = { tick: app.to, at: now() }
      if (now() - last.at > STALE_MS) return null
      const fps = app.frames * 1000 / (app.to - app.from)
      return fps > 0 && fps <= 1000 ? fps : null
    } catch (_) { return null } finally {
      if (view) fn.unmap(view)
      if (handle) fn.close(handle)
    }
  }
  return { read }
}

module.exports = { createFpsReader }
