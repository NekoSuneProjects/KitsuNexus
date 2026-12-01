'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { createImageUploadManager, prepareImage, imageDimensions } = require('../modules/vrchat/api/imageUploadManager')
const ACCOUNT = 'usr_00000000-0000-0000-0000-000000000001'
const AVATAR = 'avtr_00000000-0000-0000-0000-000000000002'
const FILE = 'file_00000000-0000-0000-0000-000000000003'
const IMAGE = `https://api.vrchat.cloud/api/1/file/${FILE}/1/file`
function png (width = 640, height = 480) {
  const data = Buffer.alloc(33)
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(data)
  data.write('IHDR', 12); data.writeUInt32BE(width, 16); data.writeUInt32BE(height, 20)
  return data
}
const nativeImage = { createFromBuffer: data => ({ isEmpty: () => false, getSize: () => imageDimensions(data), crop: () => ({ resize: size => ({ toPNG: () => png(size.width, size.height) }) }) }) }
function manager () {
  let clock = 0; let account = ACCOUNT; let applied = 0; let uploaded = 0
  const api = {
    getImageTarget: async (kind, id) => ({ ok: true, kind, id: id || account, accountId: account, name: '<My content>' }),
    uploadManagedImage: async () => { uploaded++; return { ok: true, imageUrl: IMAGE } },
    applyManagedImage: async () => { applied++; return { ok: true } }
  }
  const service = createImageUploadManager({ api, nativeImage, chooseFile: async () => 'chosen.png', readFile: async () => png(), now: () => clock })
  return { api, service, uploaded: () => uploaded, applied: () => applied, expire: () => { clock = 11 * 60000 }, switch: () => { account = 'another' } }
}
test('image validation rejects non-images, decompression bombs, undersized and oversized files before decoding', () => {
  const native = { createFromBuffer: () => { throw Error('decoder should never run') } }
  for (const data of [Buffer.from('<svg></svg>'), png(40000, 40000), png(63, 80), Buffer.alloc(10 * 1024 * 1024)]) assert.throws(() => prepareImage(data, 'icon', native))
  assert.deepEqual(imageDimensions(png(123, 456)), { width: 123, height: 456 })
  assert.equal(prepareImage(png(), 'banner', nativeImage).width, 1440)
})
test('preview does not upload; apply is scoped to sender and consumes the selection', async () => {
  const s = manager(); const preview = await s.service.choose(1, 'avatar', AVATAR)
  assert.equal(preview.ok, true); assert.match(preview.preview, /^data:image\/png;base64,/); assert.equal(s.uploaded(), 0)
  assert.equal((await s.service.apply(2, preview.token)).ok, false)
  assert.equal((await s.service.apply(1, preview.token)).ok, true)
  assert.equal((await s.service.apply(1, preview.token)).ok, false)
  assert.equal(s.uploaded(), 1); assert.equal(s.applied(), 1)
})
test('cancel, expiry, account change and lost ownership prevent uploads', async () => {
  for (const action of ['cancel', 'expiry', 'account', 'owner']) {
    const s = manager(); const p = await s.service.choose(1, 'avatar', AVATAR)
    if (action === 'cancel') s.service.discard(1, p.token)
    if (action === 'expiry') s.expire()
    if (action === 'account') s.switch()
    if (action === 'owner') s.api.getImageTarget = async () => ({ ok: false, error: 'Not yours' })
    assert.equal((await s.service.apply(1, p.token)).ok, false)
    assert.equal(s.uploaded(), 0)
  }
})
test('retry reuses the uploaded image after apply fails', async () => {
  const s = manager(); const p = await s.service.choose(1, 'banner')
  s.api.applyManagedImage = async () => ({ ok: false, error: 'Rate limited' })
  assert.equal((await s.service.apply(1, p.token)).ok, false)
  s.api.applyManagedImage = async () => ({ ok: true })
  assert.equal((await s.service.apply(1, p.token)).ok, true)
  assert.equal(s.uploaded(), 1)
})
test('pending upload processing is retried without sending another file', async () => {
  const s = manager(); const p = await s.service.choose(1, 'icon')
  let uploads = 0
  s.api.uploadManagedImage = async () => { uploads++; return { ok: false, fileId: FILE, error: 'Processing' } }
  s.api.resolveManagedImage = async () => ({ ok: true, imageUrl: IMAGE })
  assert.equal((await s.service.apply(1, p.token)).ok, false)
  assert.equal((await s.service.apply(1, p.token)).ok, true)
  assert.equal(uploads, 1)
})
test('concurrent clicks cannot duplicate an upload', async () => {
  const s = manager(); const p = await s.service.choose(1, 'icon'); let finish
  s.api.uploadManagedImage = () => new Promise(r => { finish = r })
  const one = s.service.apply(1, p.token)
  await new Promise(r => setImmediate(r))
  assert.equal((await s.service.apply(1, p.token)).ok, false)
  finish({ ok: true, imageUrl: IMAGE }); assert.equal((await one).ok, true)
})

function loadApi () {
  const corePath = require.resolve('../modules/vrchat/api/vrchatClient')
  const apiPath = require.resolve('../modules/vrchat/api/vrchatApi')
  const savedCore = require.cache[corePath]; const savedApi = require.cache[apiPath]
  const writes = []; const calls = []
  const core = {
    memo: (_, _ttl, fn) => fn(), invalidate () {}, getCurrentUserId: () => ACCOUNT,
    isLoggedIn: () => true, setCurrentUserId () {}, setLoggedIn () {},
    call: async (name, options) => {
      calls.push({ name, options })
      if (name === 'getCurrentUser') return { ok: true, data: { id: ACCOUNT, displayName: 'Self' } }
      if (name === 'getPublicProfile') return { ok: true, data: { id: ACCOUNT, hasVrcPlus: true } }
      if (name === 'uploadImage') return { ok: true, data: { id: FILE, ownerId: ACCOUNT, versions: [{ version: 1, status: 'complete', file: { status: 'complete' } }] } }
      throw Error(name)
    },
    request: async (method, url, query, body, _message, guard) => {
      if (guard && !guard()) return { ok: false }
      if (method === 'PUT') { writes.push({ url, body }); return { ok: true } }
      return { ok: true, data: { authorId: ACCOUNT, imageUrl: IMAGE, iconUrl: IMAGE, bannerCustomUrl: IMAGE } }
    }
  }
  require.cache[corePath] = { id: corePath, filename: corePath, loaded: true, exports: core }
  delete require.cache[apiPath]
  const api = require(apiPath)
  return { api, core, writes, calls, restore () {
    if (savedCore) require.cache[corePath] = savedCore; else delete require.cache[corePath]
    if (savedApi) require.cache[apiPath] = savedApi; else delete require.cache[apiPath]
  } }
}
test('profile saves split current endpoints, reject stale accounts and ignore sensitive fields', async () => {
  const s = loadApi()
  try {
    const fields = { bio: '', bioLinks: [], status: 'active', pronouns: 'they/them', password: 'must-not-send' }
    assert.equal((await s.api.updateProfile({ ...fields, expectedUserId: 'someone-else' })).ok, false)
    assert.equal(s.writes.length, 0)
    assert.equal((await s.api.updateProfile({ ...fields, expectedUserId: ACCOUNT })).ok, true)
    assert.deepEqual(s.writes, [{ url: `/users/${ACCOUNT}`, body: { status: 'active', pronouns: 'they/them' } }, { url: `/profile/${ACCOUNT}`, body: { bio: '', bioLinks: [] } }])
  } finally { s.restore() }
})
test('avatar/world ownership is checked and upload/application only send image fields', async () => {
  const s = loadApi()
  try {
    assert.equal((await s.api.getImageTarget('avatar', 'bad-id')).ok, false)
    const target = await s.api.getImageTarget('avatar', AVATAR)
    assert.equal(target.ok, true)
    const uploaded = await s.api.uploadManagedImage(target, png())
    assert.equal(uploaded.imageUrl, IMAGE)
    const body = s.calls.find(c => c.name === 'uploadImage').options.body
    assert.equal(body.tag, 'avatarimage'); assert.ok(body.file instanceof Blob)
    assert.equal((await s.api.applyManagedImage(target, IMAGE)).ok, true)
    assert.deepEqual(s.writes[0], { url: `/avatars/${AVATAR}`, body: { imageUrl: IMAGE } })
    s.core.request = async () => ({ ok: true, data: { authorId: 'someone-else' } })
    assert.equal((await s.api.getImageTarget('avatar', AVATAR)).ok, false)
  } finally { s.restore() }
})
test('banner applies current profile fields, and API silently ignoring an image is reported', async () => {
  const s = loadApi()
  try {
    const target = await s.api.getImageTarget('banner')
    assert.equal((await s.api.applyManagedImage(target, IMAGE)).ok, true)
    assert.deepEqual(s.writes[0], { url: `/profile/${ACCOUNT}`, body: { bannerCustomUrl: IMAGE, bannerType: 'customImage' } })
    s.core.request = async () => ({ ok: true, data: { bannerCustomUrl: 'old-image' } })
    assert.equal((await s.api.applyManagedImage(target, IMAGE)).ok, false)
  } finally { s.restore() }
})
