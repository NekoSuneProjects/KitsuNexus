'use strict'

// Named collaborations for the About page, beyond GitHub's contributor list:
//  - `Co-Authored-By: Name <email>` trailers in commit messages (read from the
//    GitHub commits API, since an installed app has no git history), and
//  - `@author Name` comment markers in the app's own source files.
// AI assistants and bots are left out: they appear as trailers on most commits but
// aren't people to credit. Only names are shown; emails are only used to merge
// duplicates and to match GitHub accounts.

const fs = require('fs')
const path = require('path')

const TRAILER_RE = /^[\s>*-]*co-authored-by:\s*(.+?)\s*<([^>]*)>\s*$/gim
const AI_OR_BOT = [
  /@anthropic\.com$/i, /@openai\.com$/i, /\[bot\]/i, /^bot@/i, /noreply@github\.com$/i,
  /^(claude|chatgpt|copilot|gemini|codex|cursor)\b/i
]
const isAiOrBot = (name, email) => AI_OR_BOT.some(re => re.test(email) || re.test(name))

// GitHub's private commit email: "12345+login@users.noreply.github.com" -> login.
function loginFromEmail (email) {
  const m = /^(?:\d+\+)?([A-Za-z0-9-]+)@users\.noreply\.github\.com$/i.exec(String(email || ''))
  return m ? m[1] : ''
}

// messages: commit message strings. Returns [{ name, login, commits }], most first.
function parseCoAuthors (messages) {
  const people = new Map()
  for (const msg of messages || []) {
    const seenInCommit = new Set()
    for (const m of String(msg || '').matchAll(TRAILER_RE)) {
      const name = m[1].trim(); const rawEmail = m[2].trim(); const email = rawEmail.toLowerCase()
      if (!name || isAiOrBot(name, email)) continue
      const key = email || name.toLowerCase()
      if (seenInCommit.has(key)) continue
      seenInCommit.add(key)
      const p = people.get(key) || { name, login: loginFromEmail(rawEmail), commits: 0 }
      p.commits++
      people.set(key, p)
    }
  }
  return [...people.values()].sort((a, b) => b.commits - a.commits || a.name.localeCompare(b.name))
}

const AUTHOR_RE = /^\s*(?:\/\/|\*|\/\*+|#)\s*@author\s+([^\r\n*]+?)\s*(?:\*\/)?\s*$/gm

// Scan .js files under `roots` (files or folders) for `@author Name` comments.
// Returns [{ name, files }] - `files` is how many files credit that name.
function scanAuthorMarkers (roots, { maxFiles = 2000 } = {}) {
  const names = new Map()
  let seen = 0
  const visit = p => {
    if (seen >= maxFiles) return
    let st
    try { st = fs.statSync(p) } catch (_) { return }
    if (st.isDirectory()) {
      if (/node_modules|[\\/]\.git$/.test(p)) return
      for (const f of fs.readdirSync(p)) visit(path.join(p, f))
      return
    }
    if (!/\.js$/i.test(p) || st.size > 2 * 1024 * 1024) return
    seen++
    let text
    try { text = fs.readFileSync(p, 'utf8') } catch (_) { return }
    const inFile = new Set()
    for (const m of text.matchAll(AUTHOR_RE)) {
      const name = m[1].replace(/<[^>]*>/g, '').trim()
      if (!name || inFile.has(name.toLowerCase())) continue
      inFile.add(name.toLowerCase())
      const e = names.get(name.toLowerCase()) || { name, files: 0 }
      e.files++
      names.set(name.toLowerCase(), e)
    }
  }
  for (const r of roots || []) visit(r)
  return [...names.values()].sort((a, b) => b.files - a.files || a.name.localeCompare(b.name))
}

module.exports = { parseCoAuthors, scanAuthorMarkers, loginFromEmail, isAiOrBot }
