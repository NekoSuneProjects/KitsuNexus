'use strict'

// Community Ranks, "Staff recognition": one point for each KitsuNexus staff member met in a VRChat
// world, once a day. The paired server sends the staff's VRChat accounts as hashes, and they are
// compared here: the ids of the people around you never leave this PC. The server counts the
// points, so joining again or hopping between worlds adds nothing.
const { createHash } = require('node:crypto')

const LIST_MS = 30 * 60000
const hashOf = vrchatId => createHash('sha256').update(`kitsunexus-staff:${vrchatId}`).digest('hex')
const dayOf = ms => new Date(ms).toISOString().slice(0, 10) // the server's day: UTC

// request(met?) -> { ok, staff?, added?, points }: without a list it only asks
function createStaffRecognition ({ request, getWorld, onPoints, now = Date.now }) {
  let staff = new Set()
  let asked = 0
  let day = ''
  let told = new Set() // hashes the server already counted today
  let busy = false

  async function tick () {
    if (busy) return
    busy = true
    try {
      if (!asked || now() - asked > LIST_MS) {
        asked = now() // also when it fails: an old server isn't asked every minute
        const r = await request()
        staff = new Set(r.ok && Array.isArray(r.staff) ? r.staff : [])
        if (r.ok) onPoints(r.points, 0)
      }
      if (day !== dayOf(now())) { day = dayOf(now()); told = new Set() }
      const w = getWorld()
      if (!staff.size || !w.inWorld) return
      const met = (w.playersDetailed || []).filter(p => p.id && p.id !== w.userId).map(p => hashOf(p.id)).filter(h => staff.has(h) && !told.has(h))
      if (!met.length) return
      const r = await request(met)
      if (!r.ok) return
      for (const h of met) told.add(h)
      onPoints(r.points, r.added)
    } finally { busy = false }
  }
  return { tick, reset () { staff = new Set(); asked = 0; told = new Set() } }
}

module.exports = { createStaffRecognition, hashOf }
