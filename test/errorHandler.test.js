'use strict'
// Client aborts ("BadRequestError: request aborted") are summarised, not logged as errors;
// bad JSON is a 400; real errors are logged and answered with a generic 500.
const { test, after } = require('node:test')
const assert = require('node:assert/strict')
const net = require('net')
const express = require('express')
const errorHandler = require('../src/middleware/errorHandler')

const errors = []
const origError = console.error
console.error = e => errors.push(e)
after(() => { console.error = origError })

const app = express()
app.use(express.json())
app.post('/echo', (req, res) => res.json({ ok: true }))
app.get('/boom', () => { throw new Error('kaboom') })
app.use(errorHandler)
const server = app.listen(0)
after(() => server.close())
const base = () => `http://127.0.0.1:${server.address().port}`

test('client hanging up mid-body is not logged as an error', async () => {
  await new Promise(resolve => {
    const sock = net.connect(server.address().port, '127.0.0.1', () => {
      sock.write('POST /echo HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\nContent-Length: 337\r\n\r\n')
      setTimeout(() => { sock.destroy(); setTimeout(resolve, 100) }, 50)
    })
  })
  assert.equal(errors.length, 0)
})

test('malformed JSON is a 400 without a stack trace', async () => {
  const r = await fetch(`${base()}/echo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{nope' })
  assert.equal(r.status, 400)
  assert.equal((await r.json()).error, 'Malformed JSON body')
  assert.equal(errors.length, 0)
})

test('real errors are logged and hidden from the client', async () => {
  const r = await fetch(`${base()}/boom`)
  assert.equal(r.status, 500)
  assert.equal((await r.json()).error, 'Internal server error')
  assert.equal(errors.length, 1)
  assert.match(String(errors[0].message), /kaboom/)
})

test('isClientAbort recognises raw-body aborts', () => {
  assert.equal(errorHandler.isClientAbort({ type: 'request.aborted', code: 'ECONNABORTED' }), true)
  assert.equal(errorHandler.isClientAbort(new Error('x')), false)
})
