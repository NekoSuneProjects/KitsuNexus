'use strict'

// Final Express error handler.
//
// "BadRequestError: request aborted" (raw-body, type 'request.aborted') is not a server bug:
// the client — a desktop app whose request timed out, a closed browser tab, or the reverse
// proxy giving up — hung up before sending its body. There is nobody left to answer, so it
// is counted and summarised once a minute instead of dumping a stack trace per request.
// Malformed JSON and oversized bodies are the client's mistake too: 400/413, no stack trace.
// Anything else is a real server error: logged in full, generic 500 to the client.

const SUMMARY_MS = 60 * 1000
let aborted = 0
let summaryTimer = null

function noteAborted (req) {
  aborted++
  if (summaryTimer) return
  const first = `${req.method} ${req.originalUrl || req.url}`
  summaryTimer = setTimeout(() => {
    console.warn(`[http] ${aborted} request(s) aborted by the client before the body arrived in the last minute (e.g. ${first}) — usually app/proxy timeouts or dropped connections`)
    aborted = 0
    summaryTimer = null
  }, SUMMARY_MS)
  summaryTimer.unref?.()
}

function isClientAbort (err, req) {
  return err && (err.type === 'request.aborted' || err.code === 'ECONNABORTED' ||
    (err.code === 'ECONNRESET' && req && req.aborted))
}

// eslint-disable-next-line no-unused-vars
function errorHandler (err, req, res, next) {
  if (isClientAbort(err, req)) {
    noteAborted(req)
    if (!res.headersSent && !res.writableEnded && !req.socket?.destroyed) res.status(400).end()
    return
  }
  if (res.headersSent) { console.error(err); return req.socket?.destroy() }
  if (err && err.type === 'entity.parse.failed') return res.status(400).json({ ok: false, error: 'Malformed JSON body' })
  if (err && err.type === 'entity.too.large') return res.status(413).json({ ok: false, error: 'Request body too large' })
  // Sequelize errors (e.g. a malformed sync payload) shouldn't leak stack traces to API clients.
  console.error(err)
  res.status(500).json({ ok: false, error: 'Internal server error' })
}

module.exports = errorHandler
module.exports.isClientAbort = isClientAbort
