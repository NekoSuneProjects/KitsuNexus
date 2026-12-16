'use strict'
// Alerts are written in English where they are raised (safety, join, mass-leave and friend
// alerts) and translated here, just before they are shown. Only the wordings below are
// touched, so player names, hosts and reasons from the safety lists stay as they are.

const { translate, fill } = require('./pageText')

const WHERE = ['In your instance', 'This is a listed group\'s instance', 'Wearing an avatar with a listed name (name match, not id)', 'Listed avatar seen in your instance', '{name} is wearing a listed avatar']
const WHOLE = [
  'VRChat Staff joined', 'VRChat staff joined your current instance.', 'Blocked player joined', '{name} is on your block list.',
  'Possible lobby crash', 'Possible lobby crash (test)', '{n} players left at once', 'More than 5 left within 1 second. Cause unconfirmed.',
  'IP grabber detected', 'IP grabber detected (test)', 'Media from a raw IP address',
  '{host} is a known IP grabber. Your IP may be logged if it loads.', '{host} imitates {site}. Your IP may be logged if it loads.',
  '{host} is a raw IP address. Your IP may be logged if it loads - this can also be a normal stream.',
  'Test join notification', 'Example player', 'Staff / blocked-player alerts appear here.', 'Closes automatically after 20 seconds',
  '{name} is online', '{name} is joining you', 'on {platform}', 'Came online', 'Heading into your instance', 'Heading into {name}'
]
// "{name} is online" -> /^(?<name>.+) is online$/
const pattern = (phrase, end = '$') => new RegExp('^' + phrase.split(/\{(\w+)\}/).map((part, i) => i % 2 ? `(?<${part}>${part === 'n' ? '\\d+' : '.+'})` : part.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('') + end, 's')
const whole = WHOLE.map(phrase => [pattern(phrase), phrase])
const where = WHERE.map(phrase => [pattern(phrase, '\\.(?<rest>(?: .*)?)$'), phrase])

function translateAlert (phrases, text) {
  if (typeof text !== 'string' || !text) return text
  const icon = /^⚠ /.exec(text) ? '⚠ ' : ''
  const core = text.slice(icon.length)
  const tl = (phrase, values) => fill(translate(phrases, phrase), values)
  for (const [re, phrase] of whole) { const m = re.exec(core); if (m) return icon + tl(phrase, m.groups) }
  // "In your instance. <reason from the list>"
  for (const [re, phrase] of where) { const m = re.exec(core); if (m) return icon + tl(phrase, m.groups) + '.' + m.groups.rest }
  // "⚠ <label from the list> - Player"
  const listed = icon && /^(.+) - (Player|Avatar|Group)$/.exec(core)
  if (listed) return `${icon}${listed[1]} - ${tl(listed[2])}`
  // "Video player · <who asked for it>"
  const source = /^Video player($| · .+)/s.exec(core)
  return source ? icon + tl('Video player') + source[1] : text
}

module.exports = { translateAlert, WHOLE, WHERE }
