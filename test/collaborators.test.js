'use strict'
// About page: named collaborations from Co-Authored-By trailers and @author markers.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { parseCoAuthors, scanAuthorMarkers, loginFromEmail } = require('../modules/integrations/maintenance/collaborators')

test('co-author trailers are counted per person, AI assistants and bots skipped', () => {
  const msgs = [
    'feat: x\n\nCo-Authored-By: Fumiko Echo <123+FumikoEcho@users.noreply.github.com>\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>',
    'fix: y\n\nco-authored-by: Fumiko Echo <123+fumikoecho@users.noreply.github.com>\nCo-Authored-By: Neko <neko@example.com>',
    'chore\n\n- Co-Authored-By: dependabot[bot] <49699333+dependabot[bot]@users.noreply.github.com>',
    'dup in one commit\n\nCo-Authored-By: Neko <neko@example.com>\nCo-Authored-By: Neko <neko@example.com>'
  ]
  assert.deepEqual(parseCoAuthors(msgs), [
    { name: 'Fumiko Echo', login: 'FumikoEcho', commits: 2 },
    { name: 'Neko', login: '', commits: 2 }
  ])
  assert.deepEqual(parseCoAuthors([null, '', 'no trailers']), [])
  assert.equal(loginFromEmail('someone@example.com'), '')
})

test('@author markers are found in source comments and counted per file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kn-authors-'))
  try {
    fs.writeFileSync(path.join(dir, 'a.js'), '// @author FumikoEcho\n/**\n * @author NekoSuneVR <x@y>\n */\nconst s = "@author not-a-comment"\n')
    fs.mkdirSync(path.join(dir, 'sub'))
    fs.writeFileSync(path.join(dir, 'sub', 'b.js'), '// @author FumikoEcho\n// @author FumikoEcho\n')
    fs.writeFileSync(path.join(dir, 'sub', 'c.txt'), '// @author Ignored\n')
    assert.deepEqual(scanAuthorMarkers([dir]), [{ name: 'FumikoEcho', files: 2 }, { name: 'NekoSuneVR', files: 1 }])
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})
