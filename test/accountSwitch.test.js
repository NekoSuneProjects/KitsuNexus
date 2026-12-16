'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { useAccountSettings } = require('../modules/vrchat/api/accountSettings')

function store (data) {
  return { data, get: (k, d) => k in data ? structuredClone(data[k]) : d, set: (k, v) => { data[k] = structuredClone(v) }, delete: k => { delete data[k] } }
}

test('each VRChat account follows its own groups', () => {
  const s = store({ eventGroups: ['grp_a'] })
  assert.equal(useAccountSettings(s, 'usr_a'), false) // an existing install keeps its list
  assert.deepEqual(s.data.eventGroups, ['grp_a'])
  assert.equal(useAccountSettings(s, 'usr_b'), true)
  assert.equal(s.data.eventGroups, undefined)
  s.set('eventGroups', ['grp_b'])
  useAccountSettings(s, 'usr_a')
  assert.deepEqual(s.data.eventGroups, ['grp_a'])
  useAccountSettings(s, 'usr_b')
  assert.deepEqual(s.data.eventGroups, ['grp_b'])
  assert.equal(useAccountSettings(s, ''), false)
})

// Every web address in the app's code belongs to a feature. A new one has to be added here on
// purpose, so a tracker or a typo can't slip in with a package of other changes.
test('no unexpected network destinations, and no telemetry package', () => {
  const fs = require('fs'); const path = require('path')
  const root = path.join(__dirname, '..')
  const known = new Set(JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'known-hosts.json'), 'utf8')))
  const files = ['main.js', 'renderer.js', 'preload.js']
  ;(function walk (dir) { for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) { const f = `${dir}/${e.name}`; if (e.isDirectory()) walk(f); else if (f.endsWith('.js')) files.push(f) } })('modules')
  const unknown = new Set()
  for (const f of files) for (const [, host] of fs.readFileSync(path.join(root, f), 'utf8').matchAll(/(?:https?|wss?):\/\/([a-zA-Z0-9.-]+\.[a-z]{2,})/g)) if (!known.has(host)) unknown.add(`${host} (${f})`)
  assert.deepEqual([...unknown], [])
  const deps = Object.keys(require('../package.json').dependencies).join(' ')
  assert.doesNotMatch(deps, /sentry|posthog|amplitude|mixpanel|segment|google-analytics|bugsnag|datadog/i)
})
