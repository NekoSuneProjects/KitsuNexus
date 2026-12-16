const test = require('node:test')
const assert = require('node:assert/strict')
const { formatClock } = require('../modules/vrchat/status/statusModule')
const { ChatboxComposer } = require('../modules/vrchat/chatbox/chatboxComposer')

const at = (h, m) => new Date(2026, 11, 16, h, m)

test('chatbox clock: 24-hour, 12-hour or both on one line', () => {
  assert.equal(formatClock(at(22, 36), '24'), '22:36')
  assert.equal(formatClock(at(22, 36), '12'), '10:36 PM')
  assert.equal(formatClock(at(22, 36), 'both'), '22:36 / 10:36 PM')
  assert.equal(formatClock(at(0, 5), 'both'), '00:05 / 12:05 AM')
  assert.equal(formatClock(at(12, 0), 'both'), '12:00 / 12:00 PM')
})

test('chatbox clock: the choice applies to the clock line and {time}', () => {
  const c = new ChatboxComposer({ sendChatboxMessage () {} })
  const both = /^\d\d:\d\d \/ \d{1,2}:\d\d [AP]M$/
  c.setClockFormat('both')
  assert.match(c.lineFor('clock').replace('🕒 ', ''), both)
  assert.match(c.tokenMap().time, both)
  assert.match(c.tokenMap().time24, /^\d\d:\d\d$/)
  assert.match(c.tokenMap().time12, /^\d{1,2}:\d\d [AP]M$/)
  c.setClockFormat('nonsense')
  assert.equal(c.clockFormat, 'auto')
})
