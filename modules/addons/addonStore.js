'use strict'

// An add-on's own settings: one encrypted file. Unlike protectSecret() in main.js there is no
// plain-text fallback: without real system encryption nothing is written, and save() says so.
const fs = require('fs')
const path = require('path')

function createAddonStore ({ safeStorage, dir, id, platform = process.platform }) {
  const file = path.join(dir, `${id}.dat`)
  const secure = () => {
    try { return safeStorage.isEncryptionAvailable() && !(platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text') } catch (_) { return false }
  }
  return {
    load () { try { return secure() ? JSON.parse(safeStorage.decryptString(fs.readFileSync(file))) : null } catch (_) { return null } },
    save (value) {
      if (!secure()) return false
      try {
        fs.mkdirSync(dir, { recursive: true })
        fs.writeFileSync(`${file}.tmp`, safeStorage.encryptString(JSON.stringify(value)), { mode: 0o600 })
        fs.renameSync(`${file}.tmp`, file)
        return true
      } catch (_) { return false }
    },
    clear () { try { fs.rmSync(file, { force: true }) } catch (_) {} }
  }
}

module.exports = { createAddonStore }
