'use strict'

// modules/security/ipGrabberScan.js
// Pure IP-grabber detection for anything VRChat writes to its log with a URL in it: video
// players (AVPro / USharpVideo / ProTV), world String Downloads and Image Downloads, and any
// other line. Runs locally, so the URLs you watch are never sent anywhere. The same rules as
// the KitsuNexus server's POST /api/safety/scan:
//   ip_grabber - a known IP logger domain, or a subdomain of one
//   lookalike  - a non-ASCII / punycode domain dressed up as a trusted site (yоutube.com)
//   raw_ip     - a media/download URL pointing straight at an IP address (a warning only:
//                some genuine streams do this)

const url = require('url')
const net = require('net')
const BUILTIN = require('./ipGrabberDomains.json').ipgrabber_domains

const VERDICTS = {
  ip_grabber: { severity: 'critical', label: 'Known IP grabber' },
  lookalike: { severity: 'high', label: 'Lookalike of a trusted site' },
  raw_ip: { severity: 'warning', label: 'Links directly to an IP address' },
  ok: { severity: 'none', label: 'No known risk' }
}
const RANK = { ok: 0, raw_ip: 1, lookalike: 2, ip_grabber: 3 }

const BRANDS = [
  'youtube.com', 'youtu.be', 'twitch.tv', 'vrchat.com', 'vrchat.cloud', 'discord.com',
  'discord.gg', 'discordapp.com', 'soundcloud.com', 'google.com', 'vimeo.com', 'spotify.com',
  'steamcommunity.com', 'nicovideo.jp', 'bilibili.com', 'github.com', 'imgur.com', 'gyazo.com'
]

// Common Cyrillic/Greek/IPA characters that render like Latin letters.
const CONFUSABLES = {
  'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'у': 'y', 'х': 'x', 'і': 'i', 'ј': 'j',
  'ѕ': 's', 'ԁ': 'd', 'һ': 'h', 'ԛ': 'q', 'ԝ': 'w', 'ӏ': 'l', 'к': 'k', 'м': 'm', 'н': 'h',
  'т': 't', 'в': 'b', 'ο': 'o', 'α': 'a', 'ν': 'v', 'τ': 't', 'ι': 'i', 'κ': 'k', 'ρ': 'p',
  'υ': 'u', 'χ': 'x', 'ɡ': 'g', 'ɩ': 'i', 'ʏ': 'y', 'ℓ': 'l', 'ı': 'i'
}

// Log lines that load something from a URL on behalf of a world or another player. A raw IP
// is only worth a warning here; elsewhere in the log VRChat's own networking mentions IPs.
const MEDIA_LINE = /\[(?:Video Playback|USharpVideo|String Download|Image Download|AVProVideo|ProTV)\]|\badded URL\b|Attempting to (?:resolve|load)/i

function toAscii (domain) {
  const d = String(domain || '').trim().toLowerCase().replace(/\.$/, '')
  return d ? url.domainToASCII(d) : ''
}

function domainSet (extra = []) {
  return new Set([...BUILTIN, ...extra].map(toAscii).filter(d => d && d.includes('.')))
}

function skeleton (host) {
  return [...host.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()].map(ch => CONFUSABLES[ch] || ch).join('')
}

// Undo common obfuscation before searching: zero-width chars, "[.]" / "(dot)", fullwidth dots.
function deobfuscate (text) {
  return String(text)
    .normalize('NFKC')
    .replace(/[​-‍⁠﻿­]/g, '')
    .replace(/\s*(?:\[\.\]|\(\.\)|\{\.\}|\[dot\]|\(dot\)|\{dot\})\s*/gi, '.')
    .replace(/[。．｡]/g, '.')
}

const SCHEME_URL = /\b(?:https?|rtmps?|rtsp|wss?|ftp):\/\/[^\s<>"'`]+/giu
const BARE_DOMAIN = /(?<![@\p{L}\p{N}.\-/])((?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+\p{L}[\p{L}\p{N}-]{1,62})(?:[:/?#][^\s<>"'`]*)?/gu

function extract (text) {
  const clean = deobfuscate(text)
  const found = []
  const covered = []
  for (const m of clean.matchAll(SCHEME_URL)) {
    found.push(m[0].replace(/[),.;!?']+$/, ''))
    covered.push([m.index, m.index + m[0].length])
  }
  for (const m of clean.matchAll(BARE_DOMAIN)) {
    if (covered.some(([s, e]) => m.index >= s && m.index < e)) continue
    found.push(m[0].replace(/[),.;!?']+$/, ''))
  }
  return [...new Set(found)]
}

function hostOf (candidate) {
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(candidate) ? candidate : `http://${candidate}`
  try {
    const h = new URL(withScheme).hostname.replace(/\.$/, '').toLowerCase()
    return h.startsWith('[') ? h.slice(1, -1) : h
  } catch (_) { return null }
}

function matchesDomain (ascii, set) {
  if (set.has(ascii)) return ascii
  const parts = ascii.split('.')
  for (let i = 1; i < parts.length - 1; i++) {
    const parent = parts.slice(i).join('.')
    if (set.has(parent)) return parent
  }
  return null
}

function classify (candidate, set) {
  const host = hostOf(candidate)
  if (!host) return null
  const base = { input: candidate, host }
  if (net.isIP(host)) return { ...base, unicodeHost: host, verdict: 'raw_ip', matched: host }
  const ascii = url.domainToASCII(host)
  if (!ascii || !ascii.includes('.')) return null
  const unicodeHost = url.domainToUnicode(ascii)
  const grab = matchesDomain(ascii, set)
  if (grab) return { ...base, host: ascii, unicodeHost, verdict: 'ip_grabber', matched: url.domainToUnicode(grab) }
  if (/[^\x00-\x7f]/.test(unicodeHost) || ascii.includes('xn--')) {
    const sk = skeleton(unicodeHost)
    const brand = BRANDS.find(b => sk === b || sk.endsWith(`.${b}`))
    if (brand && ascii !== brand && !ascii.endsWith(`.${brand}`)) {
      return { ...base, host: ascii, unicodeHost, verdict: 'lookalike', matched: brand }
    }
  }
  return { ...base, host: ascii, unicodeHost, verdict: 'ok', matched: null }
}

// Scan free text (a log line, a chatbox message, a description). `mediaContext` says the text
// is a media/download line, where raw-IP URLs count; otherwise they are ignored.
function scanText (text, set, { mediaContext = false } = {}) {
  const results = extract(text).map(c => classify(c, set)).filter(Boolean)
    .filter(r => r.verdict !== 'raw_ip' || mediaContext)
    .map(r => ({ ...r, ...VERDICTS[r.verdict] }))
  const worst = results.reduce((w, r) => (RANK[r.verdict] > RANK[w] ? r.verdict : w), 'ok')
  return { flagged: worst !== 'ok', verdict: worst, severity: VERDICTS[worst].severity, results }
}

// What kind of log line this is, for the alert text.
function describeLine (line) {
  const s = String(line || '')
  if (/\[String Download\]/i.test(s)) return 'World string download'
  if (/\[Image Download\]/i.test(s)) return 'World image download'
  if (/\[(?:Video Playback|USharpVideo|AVProVideo|ProTV)\]|\badded URL\b/i.test(s)) return 'Video player'
  return 'VRChat log'
}

// Who asked for it, when the line says (USharpVideo / SDK2 "User X added URL").
function requesterOf (line) {
  const s = String(line || '')
  const m = /requested by (.+?)\s*$/.exec(s) || /\bUser (.+?) added URL\b/.exec(s)
  return m ? m[1].trim().slice(0, 64) : ''
}

module.exports = {
  scanText, classify, extract, deobfuscate, skeleton, domainSet, toAscii, describeLine, requesterOf,
  isMediaLine: line => MEDIA_LINE.test(String(line || '')),
  BRANDS, VERDICTS, BUILTIN
}
