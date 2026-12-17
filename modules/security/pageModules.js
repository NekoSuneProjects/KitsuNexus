// modules/security/pageModules.js
// The main window runs without Node, so its own modules can't be loaded with Node's
// require(). This serves them as one read-only script, kn-module://app/modules.js, that
// defines a small require() for the page. Only files that renderer.js reaches through
// literal relative require() calls (plus the packages below) are included; there is no
// way to ask for another path, and no build step. MAIN process.

const fs = require('fs')
const path = require('path')

const SCHEME = 'kn-module'
const PACKAGES = new Set(['jsqr']) // plain JavaScript without dependencies
const REQUIRE = /\brequire\(\s*(['"])([^'"\n]+)\1\s*\)/g

function collect (root, entry = 'renderer.js') {
  const modules = new Map() // id -> { source, links: { request: id } }
  const idOf = file => path.relative(root, file).split(path.sep).join('/')
  function linksOf (file, source) {
    const links = {}
    for (const [, , request] of source.matchAll(REQUIRE)) {
      let target
      if (request.startsWith('.')) target = require.resolve(path.resolve(path.dirname(file), request))
      else if (PACKAGES.has(request)) target = require.resolve(request, { paths: [root] })
      else continue // Node built-ins: the page gets an error if it ever runs that line
      if (!target.endsWith('.js') || path.relative(root, target).startsWith('..')) continue
      links[request] = idOf(target)
      add(target)
    }
    return links
  }
  function add (file) {
    const id = idOf(file)
    if (modules.has(id)) return
    const source = fs.readFileSync(file, 'utf8')
    const entryOf = { source, links: {} }
    modules.set(id, entryOf)
    // Bundled packages are self-contained; their inner require() calls are their own.
    if (!id.startsWith('node_modules/')) entryOf.links = linksOf(file, source)
  }
  const file = path.join(root, entry)
  return { modules, links: linksOf(file, fs.readFileSync(file, 'utf8')) }
}

/* eslint-disable no-undef */
// Runs in the page, so it must not use anything from this file.
function pageLoader (definitions, entryLinks) {
  const cache = {}
  function load (id) {
    if (cache[id]) return cache[id].exports
    const module = cache[id] = { exports: {} }
    const [run, links] = definitions[id]
    run.call(module.exports, module, module.exports, requireFrom(links))
    return module.exports
  }
  function requireFrom (links) {
    return request => {
      if (!Object.prototype.hasOwnProperty.call(links, request)) throw new Error(`"${request}" is not available in this window`)
      return load(links[request])
    }
  }
  window.require = requireFrom(entryLinks)
}
/* eslint-enable no-undef */

function buildScript (root, entry) {
  const { modules, links } = collect(root, entry)
  const definitions = [...modules].map(([id, m]) =>
    `// ---- ${id}\n${JSON.stringify(id)}: [function (module, exports, require) {\n${m.source}\n}, ${JSON.stringify(m.links)}]`)
  return `(${pageLoader.toString()})({\n${definitions.join(',\n')}\n}, ${JSON.stringify(links)})\n`
}

// Before app 'ready'.
// Electron takes this list only once, so other modules' schemes come along.
function registerScheme (protocol, others = []) {
  protocol.registerSchemesAsPrivileged([SCHEME, ...others].map(scheme => ({ scheme, privileges: { standard: true, secure: true } })))
}
// After app 'ready'.
function serve (protocol, root) {
  let script = null
  protocol.handle(SCHEME, request => {
    if (request.url !== `${SCHEME}://app/modules.js`) return new Response('Not found', { status: 404 })
    if (script === null) script = buildScript(root)
    return new Response(script, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } })
  })
}

module.exports = { registerScheme, serve, collect, buildScript, SCHEME }
