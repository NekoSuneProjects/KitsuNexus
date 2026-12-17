'use strict'
// Installed builds only contain the packages listed under "dependencies". A package that is
// merely pulled in by a build tool works with `npm start` and then fails for users.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { builtinModules } = require('node:module')

const ROOT = path.join(__dirname, '..')

test('every package the app loads is a real dependency', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
  const known = new Set([...Object.keys(pkg.dependencies), ...Object.keys(pkg.optionalDependencies || {}), ...builtinModules, 'electron'])
  const files = ['main.js', 'preload.js', 'renderer.js', 'settings.js']
  const walk = dir => {
    for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      if (e.isDirectory()) walk(`${dir}/${e.name}`)
      else if (/\.c?js$/.test(e.name)) files.push(`${dir}/${e.name}`)
    }
  }
  walk('modules')
  const missing = []
  for (const file of files) {
    for (const [, name] of fs.readFileSync(path.join(ROOT, file), 'utf8').matchAll(/(?:require|import)\(\s*'((?:node:)?[^'./][^']*)'\s*\)/g)) {
      const parts = name.replace(/^node:/, '').split('/')
      const id = parts[0].startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
      if (!known.has(id)) missing.push(`${id} (${file})`)
    }
  }
  assert.deepEqual(missing, [])
})
