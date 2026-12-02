'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const crypto = require('node:crypto')

// ---- translation: a rate-limited provider is paused instead of hammered ----------------
test('429 pauses that provider, falls back, and stops sending when every provider is paused', async () => {
  const tp = require('../modules/ai/translateProviders')
  let now = 1_000_000
  tp._setClock(() => now)
  tp._resetCooldowns()
  const calls = []
  let limited = new Set(['google_free'])
  tp._runProvider(async (prov, args) => {
    calls.push(prov)
    if (limited.has(prov)) { const e = new Error('Request failed with status code 429'); e.response = { status: 429, headers: {} }; throw e }
    return { translatedText: `[${prov}] ${args.text}`, detectedSourceLang: 'it' }
  })
  const run = text => tp.translateText({ provider: 'google_free', source: 'it', target: 'en', text })
  assert.equal((await run('ciao uno')).provider, 'mymemory')
  assert.deepEqual(calls, ['google_free', 'mymemory'])
  calls.length = 0
  await run('ciao due')
  assert.deepEqual(calls, ['mymemory'], 'google is paused, not asked again')
  limited = new Set(['google_free', 'mymemory'])
  now += 31_000 // google's 30 s pause is over
  calls.length = 0
  await assert.rejects(run('ciao tre'), /429|rate/i)
  assert.deepEqual(calls, ['google_free', 'mymemory'])
  calls.length = 0
  await assert.rejects(run('ciao quattro'), err => err.code === 'RATE_LIMITED' && /Trying again in \d+ s/.test(err.message))
  assert.deepEqual(calls, [], 'nothing is sent while every provider is paused')
  limited = new Set()
  now += 11 * 60_000
  assert.equal((await run('ciao cinque')).provider, 'google_free', 'back to normal after the pause')
})

// ---- LibreHardwareMonitor ---------------------------------------------------------------
const { applySettings, createHardwareMonitor } = require('../modules/stats/hardwareMonitor')
const { cpuTempFromLhmJson } = require('../modules/stats/hwSources')

test('LHM config: web server on 127.0.0.1, starts minimised to tray; user settings kept', () => {
  const fresh = applySettings('')
  for (const [k, v] of [['runWebServerMenuItem', 'true'], ['listenerIp', '127.0.0.1'], ['listenerPort', '8085'], ['startMinMenuItem', 'true'], ['minTrayMenuItem', 'true']]) {
    assert.match(fresh, new RegExp(`<add key="${k}" value="${v.replace(/\./g, '\\.')}" />`))
  }
  const existing = '<?xml version="1.0" encoding="utf-8"?>\n<configuration>\n  <appSettings>\n    <add key="listenerIp" value="?" />\n    <add key="mainForm.Width" value="470" />\n  </appSettings>\n</configuration>'
  const updated = applySettings(existing)
  assert.equal((updated.match(/key="listenerIp"/g) || []).length, 1)
  assert.match(updated, /key="listenerIp" value="127\.0\.0\.1"/)
  assert.match(updated, /key="mainForm\.Width" value="470"/)
  assert.equal(applySettings(updated), updated, 'idempotent')
})

test('LHM download is refused unless it matches GitHub’s SHA-256 and comes from GitHub', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kn-lhm-'))
  const zip = Buffer.from('not really a zip')
  const good = crypto.createHash('sha256').update(zip).digest('hex')
  const fakeFetch = ({ digest, url = 'https://github.com/LibreHardwareMonitor/LibreHardwareMonitor/releases/download/v0.9.6/LibreHardwareMonitor.zip' }) => async u => {
    if (u.includes('api.github.com')) return { ok: true, status: 200, json: async () => ({ tag_name: 'v0.9.6', assets: [{ name: 'LibreHardwareMonitor.zip', digest, browser_download_url: url }] }) }
    return { ok: true, status: 200, url: u, arrayBuffer: async () => zip }
  }
  const make = opts => createHardwareMonitor({ baseDir: dir, openElevated: async () => '', fetchImpl: fakeFetch(opts) })
  let r = await make({ digest: 'sha256:' + '0'.repeat(64) }).install()
  assert.equal(r.ok, false); assert.match(r.error, /SHA-256/)
  r = await make({ digest: '' }).install()
  assert.equal(r.ok, false); assert.match(r.error, /cannot be verified/)
  r = await make({ digest: 'sha256:' + good, url: 'https://evil.example/LibreHardwareMonitor.zip' }).install()
  assert.equal(r.ok, false); assert.match(r.error, /Unexpected download location/)
  assert.equal(fs.existsSync(path.join(dir, 'LibreHardwareMonitor.zip')), false, 'nothing unverified is written')
})

test('CPU temperature from LHM data.json (locale decimals, CPU sensors only)', () => {
  const json = { Children: [{ Text: 'PC', Children: [
    { Text: 'Intel Core i7', Children: [{ Text: 'Temperatures', Children: [
      { Text: 'Core #1', SensorId: '/intelcpu/0/temperature/0', Type: 'Temperature', RawValue: '50,0 °C' },
      { Text: 'CPU Package', SensorId: '/intelcpu/0/temperature/8', Type: 'Temperature', RawValue: '57,5 °C' }] }] },
    { Text: 'GPU', Children: [{ Text: 'GPU Core', SensorId: '/gpu-nvidia/0/temperature/0', Type: 'Temperature', RawValue: '70.0 °C' }] }] }] }
  assert.equal(cpuTempFromLhmJson(json), 57.5)
  assert.equal(cpuTempFromLhmJson({ Children: [] }), null)
})
