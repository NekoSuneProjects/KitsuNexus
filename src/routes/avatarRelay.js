'use strict'
const express = require('express')
const crypto = require('crypto')
const rateLimit = require('express-rate-limit')
const requireAuth = require('../middleware/requireAuth')
const asyncHandler = require('../utils/asyncHandler')
const session = require('../auth/session')
const config = require('../config')

function csrf (req) {
  const cookie = req.cookies?.[session.COOKIE_NAME]
  return cookie && req.user?.id ? crypto.createHmac('sha256', config.jwtSecret).update(`avatar-relay:${req.user.id}:${cookie}`).digest('hex') : ''
}
function routes (relay) {
  const router = express.Router()
  router.use('/api/relay', requireAuth, (req, res, next) => { res.set('Cache-Control', 'no-store'); next() })
  router.get('/api/relay/devices', asyncHandler(async (req, res) => res.json({ ok: true, devices: await relay.list(req.user.id), csrf: csrf(req) })))
  router.post('/api/relay/avatar', rateLimit({ windowMs: 60000, limit: 10 }), asyncHandler(async (req, res) => {
    const supplied = req.get('x-relay-csrf') || ''
    const expected = csrf(req)
    if (!/^[a-f0-9]{64}$/.test(supplied) || !expected || !crypto.timingSafeEqual(Buffer.from(supplied, 'hex'), Buffer.from(expected, 'hex'))) return res.status(403).json({ ok: false, error: 'Refresh the page and try again.' })
    const { deviceId, avatarId } = req.body || {}
    if (typeof deviceId !== 'string' || typeof avatarId !== 'string') return res.status(400).json({ ok: false, error: 'Choose a desktop and avatar ID.' })
    const result = await relay.request(req.user.id, deviceId, avatarId)
    res.status(result.ok ? 200 : result.code === 'invalid' ? 400 : 409).json(result)
  }))
  return router
}
module.exports = { routes, csrf }
