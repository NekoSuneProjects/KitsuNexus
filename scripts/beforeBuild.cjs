'use strict'

const fs = require('node:fs/promises')
const path = require('node:path')

// discord-rpc uses Electron's app.setAsDefaultProtocolClient. Its optional
// register-scheme fallback is for plain Node and must not be rebuilt or shipped:
// node-gyp still expects tar 7 streams, while we retain tar 8's security fixes.
// Leave all other native modules to electron-builder's normal rebuild process.
module.exports = async function beforeBuild ({ appDir }) {
  const modulesDir = path.resolve(appDir, 'node_modules')
  const optionalHelper = path.join(modulesDir, 'register-scheme')
  if (path.dirname(optionalHelper) !== modulesDir) throw new Error('Invalid optional helper path')
  await fs.rm(optionalHelper, { recursive: true, force: true })
  return true // electron-builder requires a truthy result to continue native rebuilding.
}
