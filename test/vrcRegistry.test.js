'use strict'
// VRChat registry backup/restore. reg.exe is faked, so nothing touches the real registry.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { createVrcRegistry, validateRegText, decodeRegFile } = require('../modules/vrchat/tools/vrcRegistry')

const GOOD = 'Windows Registry Editor Version 5.00\r\n\r\n[HKEY_CURRENT_USER\\Software\\VRChat\\VRChat]\r\n"Volume_h1"=dword:00000001\r\n'

function setup ({ running = false, exportText = GOOD } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kn-reg-'))
  const calls = []
  const runCmd = async (cmd, args) => {
    calls.push(args.slice(0, 2))
    if (args[0] === 'export') fs.writeFileSync(args[2], Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from(exportText, 'utf16le')]))
    return { ok: true, stdout: '', stderr: '' }
  }
  const reg = createVrcRegistry({ dir, platform: 'win32', runCmd, isVrchatRunning: async () => running })
  return { dir, calls, reg, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) }
}

test('validator accepts only the VRChat key and its subkeys', () => {
  assert.equal(validateRegText(GOOD).ok, true)
  assert.equal(validateRegText(GOOD + '[HKEY_CURRENT_USER\\Software\\VRChat\\VRChat\\Sub]\r\n').ok, true)
  assert.equal(validateRegText(GOOD + '[HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\Run]\r\n"x"="evil.exe"\r\n').ok, false)
  assert.equal(validateRegText(GOOD + '[HKEY_CURRENT_USER\\Software\\VRChat\\VRChatEvil]\r\n').ok, false)
  assert.equal(validateRegText('Windows Registry Editor Version 5.00\r\n[-HKEY_CURRENT_USER\\Software\\VRChat\\VRChat]\r\n').ok, false, 'deletions refused')
  assert.equal(validateRegText('hello').ok, false)
  assert.equal(decodeRegFile(Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from('abc', 'utf16le')])), 'abc')
})

test('backup, then restore takes a safety backup before importing', async () => {
  const { reg, calls, cleanup } = setup()
  try {
    const b = await reg.backup()
    assert.equal(b.ok, true)
    const r = await reg.restore(b.name)
    assert.equal(r.ok, true); assert.ok(/before-restore/.test(r.safetyBackup))
    assert.deepEqual(calls.map(c => c[0]), ['export', 'export', 'import'])
    assert.equal(reg.list().length, 2)
  } finally { cleanup() }
})

test('restore refuses while VRChat runs, for unsafe files and for paths outside the folder', async () => {
  const running = setup({ running: true })
  try {
    const b = await running.reg.backup()
    assert.match((await running.reg.restore(b.name)).error, /Close VRChat/)
    assert.ok(!running.calls.some(c => c[0] === 'import'))
    assert.equal((await running.reg.restore('..\\..\\evil.reg')).ok, false)
    assert.equal(running.reg.remove('../x.reg').ok, false)
  } finally { running.cleanup() }
  const evil = setup({ exportText: GOOD + '[HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run]\r\n' })
  try {
    const b = await evil.reg.backup()
    assert.match((await evil.reg.restore(b.name)).error, /outside VRChat/)
    assert.ok(!evil.calls.some(c => c[0] === 'import'))
  } finally { evil.cleanup() }
})

test('registry tools report unsupported off Windows', async () => {
  const reg = createVrcRegistry({ dir: os.tmpdir(), platform: 'linux' })
  assert.equal(reg.supported(), false)
  assert.equal((await reg.backup()).ok, false)
})
