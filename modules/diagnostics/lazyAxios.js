'use strict'
// axios, loaded on first use. It takes a few tenths of a second to load and about 20 modules
// want it at startup, before the window opens, though none needs it until its first request.
// Use this instead of require('axios') in the main process: it behaves the same, and gets the
// app's default User-Agent when it loads.

let real = null

function load () {
  if (!real) {
    real = require('axios')
    require('./userAgent').installDefaultUserAgent({ axios: real, target: {} })
  }
  return real
}

module.exports = new Proxy(function axios () {}, {
  get: (_target, key) => load()[key],
  set: (_target, key, value) => { load()[key] = value; return true },
  has: (_target, key) => key in load(),
  apply: (_target, _self, args) => load()(...args)
})
