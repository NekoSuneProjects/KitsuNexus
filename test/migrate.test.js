'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFileSync } = require('child_process')
const { Sequelize } = require('sequelize')
const { migrate, load } = require('../src/db/migrate')

const quiet = { log: () => {} }
async function withDb (fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kn-migrate-'))
  const storage = path.join(dir, 'db.sqlite')
  const sequelize = new Sequelize({ dialect: 'sqlite', storage, logging: false })
  try { await fn(sequelize, dir, storage) } finally { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }) }
}
const names = async s => (await s.query('SELECT name FROM SchemaMigrations ORDER BY name'))[0].map(r => r.name)
const backups = dir => fs.readdirSync(dir).filter(f => f.includes('.before-'))
const rename = { name: '002-rename', up: ({ queryInterface, transaction }) => queryInterface.renameColumn('Things', 'a', 'b', { transaction }) }

test('an existing database is backed up and changed once, keeping its rows', () => withDb(async (s, dir) => {
  await s.query('CREATE TABLE Things (id INTEGER PRIMARY KEY, a TEXT)')
  await s.query("INSERT INTO Things (a) VALUES ('kept')")
  assert.deepEqual(await migrate(s, { ...quiet, migrations: [rename] }), ['002-rename'])
  assert.equal((await s.query('SELECT b FROM Things'))[0][0].b, 'kept')
  assert.equal(backups(dir).length, 1)
  assert.deepEqual(await migrate(s, { ...quiet, migrations: [rename] }), [])
  assert.equal(backups(dir).length, 1)
  const copy = new Sequelize({ dialect: 'sqlite', storage: path.join(dir, backups(dir)[0]), logging: false })
  assert.equal((await copy.query('SELECT a FROM Things'))[0][0].a, 'kept')
  await copy.close()
}))

test('a new database starts at the latest version without running anything', () => withDb(async (s, dir) => {
  const never = { name: '001-never', up: () => { throw new Error('ran') } }
  assert.deepEqual(await migrate(s, { ...quiet, migrations: [never] }), [])
  assert.deepEqual(await names(s), ['001-never'])
  assert.equal(backups(dir).length, 0)
}))

test('a failed migration saves nothing and stops the start', () => withDb(async s => {
  await s.query('CREATE TABLE Things (id INTEGER PRIMARY KEY, a TEXT)')
  const broken = { name: '001-broken', up: async ({ sequelize, transaction }) => { await sequelize.query("INSERT INTO Things (a) VALUES ('half')", { transaction }); throw new Error('oops') } }
  await assert.rejects(migrate(s, { ...quiet, migrations: [broken, rename] }), /001-broken failed.*oops/)
  assert.equal((await s.query('SELECT COUNT(*) AS n FROM Things'))[0][0].n, 0)
  assert.deepEqual(await names(s), [])
}))

test('a database from a newer server is refused', () => withDb(async s => {
  await migrate(s, { ...quiet, migrations: [rename] })
  await s.query('CREATE TABLE Things (id INTEGER PRIMARY KEY)')
  await assert.rejects(migrate(s, { ...quiet, migrations: [] }), /newer server/)
}))

test('the real server starts twice on an old database and keeps its accounts', () => withDb(async (s, dir, storage) => {
  const boot = () => execFileSync(process.execPath, ['-e', `const db=require('./src/db');db.init().then(async()=>{console.log('users',await db.User.count());await db.sequelize.close()}).catch(e=>{console.error(e);process.exit(1)})`], { cwd: path.join(__dirname, '..'), env: { ...process.env, DB_PATH: storage, DISCORD_RANK_ROLES: '', NODE_ENV: 'test' }, encoding: 'utf8' })
  assert.match(boot(), /users 1/)
  // Make it look like a database from before migrations existed.
  await s.query('DROP TABLE SchemaMigrations')
  await s.query('CREATE TABLE Users_backup (id TEXT)')
  const out = boot()
  assert.match(out, /backup saved/)
  assert.match(out, /users 1/)
  assert.equal((await s.query("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'Users_backup'"))[0][0].n, 0)
  assert.deepEqual(await names(s), load().map(m => m.name))
  assert.doesNotMatch(boot(), /backup saved/)
}))
