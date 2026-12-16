'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { createFpsReader } = require('../modules/stats/rtssFps')

// A shared memory block laid out like RTSS's, made by the test itself.
test('reads VRChat\'s frame rate from RTSS shared memory', { skip: process.platform !== 'win32' }, () => {
  const koffi = require('koffi'); const kernel = koffi.load('kernel32.dll')
  const create = kernel.func('void * __stdcall CreateFileMappingA(intptr_t, void *, uint32_t, uint32_t, uint32_t, str)')
  const map = kernel.func('void * __stdcall MapViewOfFile(void *, uint32_t, uint32_t, uint32_t, size_t)')
  const copy = kernel.func('void __stdcall RtlMoveMemory(void *, const void *, size_t)')
  const name = 'KitsuNexusTestRtss' + process.pid
  let clock = 1000
  const reader = createFpsReader({ name, now: () => clock })
  assert.equal(reader.read(), null) // RTSS not running
  const ENTRY = 512; const START = 64
  const b = Buffer.alloc(START + ENTRY * 4)
  const view = map(create(-1, null, 4, 0, b.length, name), 2, 0, 0, 0)
  const put = () => copy(view, b, b.length)
  ;[0x52545353, 0x00020014, ENTRY, START, 4].forEach((v, i) => b.writeUInt32LE(v, i * 4))
  const app = (i, exe, from, to, frames) => { const at = START + i * ENTRY; b.writeUInt32LE(100 + i, at); b.fill(0, at + 4, at + 264); b.write(exe, at + 4, 'latin1'); b.writeUInt32LE(from, at + 268); b.writeUInt32LE(to, at + 272); b.writeUInt32LE(frames, at + 276) }
  app(1, 'C:\\Games\\other.exe', 0, 1000, 240); put()
  assert.equal(reader.read(), null)
  app(2, 'D:\\Steam\\VRChat\\VRChat.exe', 5000, 6000, 72); put()
  assert.equal(reader.read(), 72)
  clock += 3000; assert.equal(reader.read(), 72)
  clock += 3000; assert.equal(reader.read(), null) // the game stopped drawing
  app(2, 'D:\\Steam\\VRChat\\VRChat.exe', 6000, 7000, 45); put()
  assert.equal(reader.read(), 45)
  b.writeUInt32LE(0xDEAD, 0); put()
  assert.equal(reader.read(), null) // RTSS is shutting down
})
