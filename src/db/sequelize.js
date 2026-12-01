const path = require('path')
const { Sequelize } = require('sequelize')

const storage = process.env.DB_PATH || path.join(__dirname, '..', '..', 'data', 'kitsunexus.sqlite')
const BUSY_TIMEOUT_MS = parseInt(process.env.SQLITE_BUSY_TIMEOUT_MS, 10) || 5000

const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage,
  logging: false,
  // Take the write lock when a transaction starts, so a transaction never gets half way and
  // then fails to upgrade its read lock (another source of SQLITE_BUSY).
  transactionType: 'IMMEDIATE',
  // Last line of defence if a write still loses the race: back off and retry.
  retry: { match: [/SQLITE_BUSY/], max: 6, backoffBase: 100, backoffExponent: 1.5 },
})

// Why "SQLITE_BUSY: database is locked" happened: Sequelize opens a separate SQLite connection
// for every transaction (findOrCreate always starts one), so a burst of requests — e.g. a desktop
// pushing its world history — had many connections racing for SQLite's single write lock, and
// the losers failed instantly. Fixes:
//  1. Transactions are queued in-process: only one holds a connection at a time, the rest wait
//     in Node (not inside SQLite, where waiting would tie up libuv's small thread pool).
//  2. Every connection gets a busy_timeout so a plain write waits briefly for a running
//     transaction instead of failing.
//  3. The database uses WAL, so reads never block behind a write.
function run (connection, sql) {
  return new Promise((resolve, reject) => connection.run(sql, err => (err ? reject(err) : resolve())))
}

let queue = Promise.resolve()
const held = new Map() // transaction uuid -> release()

function acquireTransactionSlot () {
  let release
  const slot = new Promise(resolve => { release = resolve })
  const ready = queue.then(() => release)
  queue = queue.then(() => slot)
  return ready
}

const prepared = new WeakSet()
let walChecked = false
const cm = sequelize.connectionManager
const getConnection = cm.getConnection.bind(cm)
const releaseConnection = cm.releaseConnection.bind(cm)
const destroyConnection = cm.destroyConnection.bind(cm)

function freeSlot (connection) {
  const release = connection && held.get(connection.uuid)
  if (release) { held.delete(connection.uuid); release() }
}

cm.getConnection = async (options = {}) => {
  const isTransaction = options.uuid && options.uuid !== 'default'
  if (isTransaction && !held.has(options.uuid)) held.set(options.uuid, await acquireTransactionSlot())
  try {
    const connection = await getConnection(options)
    if (!prepared.has(connection)) {
      prepared.add(connection)
      await run(connection, `PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`)
      if (!walChecked && storage !== ':memory:' && process.env.SQLITE_WAL !== '0') {
        walChecked = true
        await run(connection, 'PRAGMA journal_mode = WAL')
        await run(connection, 'PRAGMA synchronous = NORMAL')
      }
    }
    return connection
  } catch (err) {
    if (isTransaction) freeSlot({ uuid: options.uuid })
    throw err
  }
}
cm.releaseConnection = (connection, force) => {
  try { return releaseConnection(connection, force) } finally { freeSlot(connection) }
}
cm.destroyConnection = async connection => {
  try { return await destroyConnection(connection) } finally { freeSlot(connection) }
}

module.exports = sequelize
