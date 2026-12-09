'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const vm = require('node:vm')
const beforeBuild = require('../scripts/beforeBuild.cjs')

test('packaging removes only the unused optional protocol helper and is repeatable', async () => {
  const appDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kitsunexus-packaging-'))
  const modulesDir = path.join(appDir, 'node_modules')
  try {
    for (const name of ['register-scheme', 'koffi', 'sharp', 'onnxruntime-node']) {
      await fs.mkdir(path.join(modulesDir, name), { recursive: true })
      await fs.writeFile(path.join(modulesDir, name, 'native.node'), 'fixture')
    }
    assert.equal(await beforeBuild({ appDir }), true, 'continue normal native rebuilding')
    await assert.rejects(fs.access(path.join(modulesDir, 'register-scheme')), { code: 'ENOENT' })
    for (const name of ['koffi', 'sharp', 'onnxruntime-node']) {
      assert.equal(await fs.readFile(path.join(modulesDir, name, 'native.node'), 'utf8'), 'fixture')
    }
    assert.equal(await beforeBuild({ appDir }), true)
  } finally {
    assert.equal(path.dirname(appDir), os.tmpdir())
    await fs.rm(appDir, { recursive: true, force: true })
  }
})

test('Discord RPC registers protocols through Electron without the optional native helper', async () => {
  const source = await fs.readFile(require.resolve('discord-rpc/src/util'), 'utf8')
  const calls = []
  const app = { setAsDefaultProtocolClient (...args) { calls.push(args); return true } }
  const context = {
    module: { exports: {} },
    require (name) {
      assert.equal(name, 'electron', 'must not load the native register-scheme fallback')
      return { app }
    }
  }
  vm.runInNewContext(source, context)
  assert.equal(context.module.exports.register('discord-test'), true)
  assert.deepEqual(calls, [['discord-test']])
})
