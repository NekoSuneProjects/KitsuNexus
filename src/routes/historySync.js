const express = require('express')
const { Op } = require('sequelize')
const { WorldVisit } = require('../db')
const requireDeviceToken = require('../middleware/requireDeviceToken')
const asyncHandler = require('../utils/asyncHandler')

const router = express.Router()
router.use('/api/history/worlds', asyncHandler(requireDeviceToken))

// Pull visits recorded since `since` (ms epoch) — append-only, no tombstones needed.
router.get('/api/history/worlds/sync', asyncHandler(async (req, res) => {
  const since = new Date(parseInt(req.query.since, 10) || 0)
  const rows = await WorldVisit.findAll({ where: { userId: req.userId, visitedAt: { [Op.gt]: since } }, order: [['visitedAt', 'ASC']] })
  res.json({
    ok: true,
    serverTime: Date.now(),
    visits: rows.map(v => ({ worldId: v.worldId, worldName: v.worldName, visitedAt: +v.visitedAt })),
  })
}))

// Push new visits. Deduped by (userId, worldId, visitedAt) — a duplicate push (e.g. retried
// after a network blip) is just ignored rather than erroring. Existing rows are looked up in
// one query and the new ones written in one INSERT, instead of a findOrCreate transaction per
// visit (hundreds of those racing each other is what caused "SQLITE_BUSY: database is locked").
router.post('/api/history/worlds/sync', asyncHandler(async (req, res) => {
  const incoming = Array.isArray(req.body && req.body.visits) ? req.body.visits : []
  const key = (worldId, visitedAt) => `${worldId}|${+visitedAt}`
  const candidates = new Map()
  let skipped = 0
  for (const v of incoming) {
    const visitedAt = v && v.visitedAt ? new Date(v.visitedAt) : null
    if (!v || !v.worldId || !visitedAt || isNaN(visitedAt)) { skipped++; continue }
    const worldId = String(v.worldId)
    const k = key(worldId, visitedAt)
    if (candidates.has(k)) { skipped++; continue }
    candidates.set(k, { userId: req.userId, worldId, worldName: v.worldName || null, visitedAt })
  }

  let applied = 0
  const pending = [...candidates.values()]
  for (let i = 0; i < pending.length; i += 500) {
    const chunk = pending.slice(i, i + 500)
    const existing = await WorldVisit.findAll({
      attributes: ['worldId', 'visitedAt'],
      where: { userId: req.userId, worldId: { [Op.in]: [...new Set(chunk.map(r => r.worldId))] }, visitedAt: { [Op.in]: chunk.map(r => r.visitedAt) } },
    })
    const seen = new Set(existing.map(r => key(r.worldId, r.visitedAt)))
    const fresh = chunk.filter(r => !seen.has(key(r.worldId, r.visitedAt)))
    if (fresh.length) await WorldVisit.bulkCreate(fresh, { ignoreDuplicates: true })
    applied += fresh.length
    skipped += chunk.length - fresh.length
  }
  res.json({ ok: true, applied, skipped, serverTime: Date.now() })
}))

module.exports = router
