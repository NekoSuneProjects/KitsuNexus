'use strict'
// Versioned schema changes. Each file in ./migrations ("002-rename-x.js") exports
// `up({ sequelize, queryInterface, transaction })` and runs once, in name order, in its own
// transaction. New tables and new columns don't need one: db/index.js creates those from the
// models. Write a migration to rename, retype, fill or drop something.
const fs = require('fs')
const path = require('path')

const DIR = path.join(__dirname, 'migrations')
const TABLE = 'SchemaMigrations'
const KEEP_BACKUPS = 3

function load (dir = DIR) {
  return fs.readdirSync(dir).filter(f => /^\d{3}-[\w-]+\.js$/.test(f)).sort().map(f => {
    const { up } = require(path.join(dir, f))
    if (typeof up !== 'function') throw new Error(`Migration ${f} has no up()`)
    return { name: f.slice(0, -3), up }
  })
}

async function tableNames (sequelize) {
  const [rows] = await sequelize.query("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\'")
  return rows.map(r => r.name)
}

// A full copy next to the database, made by SQLite itself so it is complete while in use.
async function backup (sequelize, log) {
  const file = sequelize.options.storage
  if (!file || file === ':memory:') return null
  const prefix = path.basename(file) + '.before-'
  const target = path.join(path.dirname(file), `${prefix}${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`)
  await sequelize.query('VACUUM INTO $target', { bind: { target } })
  const old = fs.readdirSync(path.dirname(file)).filter(f => f.startsWith(prefix) && f.endsWith('.sqlite')).sort().slice(0, -KEEP_BACKUPS)
  for (const f of old) fs.unlinkSync(path.join(path.dirname(file), f))
  log(`[db] backup saved: ${target}`)
  return target
}

const remember = (sequelize, name, transaction) => sequelize.query(`INSERT OR IGNORE INTO ${TABLE} (name, appliedAt) VALUES ($name, $at)`, { bind: { name, at: new Date().toISOString() }, transaction })

// Call before the models create their tables. Returns the names that ran.
async function migrate (sequelize, { migrations = load(), log = console.log } = {}) {
  const tables = await tableNames(sequelize)
  await sequelize.query(`CREATE TABLE IF NOT EXISTS ${TABLE} (name TEXT PRIMARY KEY, appliedAt TEXT NOT NULL)`)
  // An empty database gets the current tables straight from the models.
  if (!tables.some(t => t !== TABLE)) {
    for (const m of migrations) await remember(sequelize, m.name)
    return []
  }
  const [rows] = await sequelize.query(`SELECT name FROM ${TABLE}`)
  const applied = new Set(rows.map(r => r.name))
  const unknown = [...applied].filter(name => !migrations.some(m => m.name === name))
  if (unknown.length) throw new Error(`This database was used by a newer server (${unknown.join(', ')}). Update the server, or put back a backup from before it.`)
  const pending = migrations.filter(m => !applied.has(m.name))
  if (!pending.length) return []
  await backup(sequelize, log)
  for (const m of pending) {
    try {
      await sequelize.transaction(async transaction => {
        await m.up({ sequelize, queryInterface: sequelize.getQueryInterface(), transaction })
        await remember(sequelize, m.name, transaction)
      })
    } catch (err) { throw new Error(`Migration ${m.name} failed, nothing from it was saved: ${err.message}`, { cause: err }) }
    log(`[db] migration done: ${m.name}`)
  }
  return pending.map(m => m.name)
}

module.exports = { migrate, load }
