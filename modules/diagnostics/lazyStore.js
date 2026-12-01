'use strict'

// Keep a synchronous store API after initialization. Background writes can wait
// for WASM; feature IPC handlers await ensure() before synchronous reads/writes.
function installLazyStore (store, initialize, { writes = [], onReady = () => {} } = {}) {
  let ready = false
  let initializing = null
  const pending = []
  const originalClose = store.close.bind(store)
  async function ensure () {
    if (ready) return true
    if (!initializing) {
      initializing = Promise.resolve().then(initialize).then(ok => {
        if (!ok) throw new Error('The local database could not be opened.')
        ready = true
        while (pending.length) { const [write, args] = pending.shift(); write(...args) }
        onReady()
        return true
      }).finally(() => { initializing = null })
    }
    return initializing
  }
  for (const name of writes) {
    const write = store[name].bind(store)
    store[name] = (...args) => {
      if (ready) return write(...args)
      // Preserve the time of a log queued while the WASM engine is loading.
      if (name === 'log') { while (args.length < 6) args.push(undefined); args[6] = Date.now() }
      if (pending.length >= 20000) throw new Error('Local history queue is full; the database is unavailable.')
      pending.push([write, args])
      ensure().catch(error => console.warn('[Local database]', error.message))
    }
  }
  Object.assign(store, {
    ensure, isReady: () => ready, isLoading: () => !!initializing,
    flushPending: () => initializing || Promise.resolve(),
    close () { return initializing ? initializing.then(originalClose, () => {}).catch(() => {}) : originalClose() }
  })
  return store
}
module.exports = { installLazyStore }
