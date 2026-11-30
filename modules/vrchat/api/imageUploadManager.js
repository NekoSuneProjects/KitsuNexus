'use strict'

const fs = require('fs/promises')
const { randomUUID } = require('crypto')
const MAX_BYTES = 10 * 1024 * 1024
const SIZES = { icon: [512, 512], banner: [1440, 480], avatar: [1200, 900], world: [1200, 900] }

// Inspect dimensions before asking the native decoder to allocate pixel memory.
function imageDimensions (data) {
  if (data.length >= 33 && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && data.toString('ascii', 12, 16) === 'IHDR') {
    return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) }
  }
  if (data[0] === 255 && data[1] === 216) {
    let offset = 2
    while (offset + 4 <= data.length) {
      if (data[offset++] !== 255) break
      while (data[offset] === 255) offset++
      const marker = data[offset++]
      if (marker === 217 || marker === 218) break
      if (marker === 1 || (marker >= 208 && marker <= 215)) continue
      if (offset + 2 > data.length) break
      const length = data.readUInt16BE(offset)
      if (length < 2 || offset + length > data.length) break
      if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker) && length >= 8) {
        return { width: data.readUInt16BE(offset + 5), height: data.readUInt16BE(offset + 3) }
      }
      offset += length
    }
  }
  throw new Error('Choose a valid PNG or JPEG image.')
}

function prepareImage (data, kind, nativeImage) {
  if (!SIZES[kind]) throw new Error('Unknown image target.')
  if (!data.length || data.length >= MAX_BYTES) throw new Error('Choose an image smaller than 10 MB.')
  const { width, height } = imageDimensions(data)
  if (width < 64 || height < 64 || width > 8192 || height > 8192 || width * height > 32000000) throw new Error('Images must be at least 64 × 64, at most 8192 pixels per side and at most 32 megapixels.')
  const image = nativeImage.createFromBuffer(data)
  if (image.isEmpty()) throw new Error('This image could not be decoded.')
  const size = image.getSize()
  if (size.width !== width || size.height !== height) throw new Error('Image dimensions do not match its contents. Export it as a new PNG and try again.')
  const [outWidth, outHeight] = SIZES[kind]
  const ratio = outWidth / outHeight
  const cropWidth = Math.min(width, Math.floor(height * ratio))
  const cropHeight = Math.min(height, Math.floor(width / ratio))
  const cropped = image.crop({ x: Math.floor((width - cropWidth) / 2), y: Math.floor((height - cropHeight) / 2), width: cropWidth, height: cropHeight })
  const png = cropped.resize({ width: outWidth, height: outHeight, quality: 'best' }).toPNG()
  if (!png.length || png.length >= MAX_BYTES) throw new Error('The prepared PNG exceeds the 10 MB limit. Choose a simpler image.')
  return { png, width: outWidth, height: outHeight }
}

function createImageUploadManager ({ api, nativeImage, chooseFile, now = Date.now, readFile = async filePath => {
  const file = await fs.open(filePath, 'r')
  try {
    const stat = await file.stat()
    if (!stat.isFile() || stat.size >= MAX_BYTES) throw new Error('Choose an image file smaller than 10 MB.')
    const buffer = Buffer.alloc(stat.size)
    const { bytesRead } = await file.read(buffer, 0, buffer.length, 0)
    if (bytesRead !== buffer.length) throw new Error('The file changed while reading. Choose it again.')
    return buffer
  } finally { await file.close() }
} }) {
  const stages = new Map()
  const selections = new Map()
  function discard (sender, token) {
    if (!token || stages.get(sender)?.token === token) stages.delete(sender)
    selections.delete(sender)
  }
  async function choose (sender, kind, id) {
    if (stages.get(sender)?.busy) return { ok: false, error: 'An upload is already in progress.' }
    const selection = randomUUID(); selections.set(sender, selection)
    try {
      const target = await api.getImageTarget(kind, id)
      if (!target.ok) return target
      const filePath = await chooseFile()
      if (!filePath) return { ok: false, canceled: true }
      const prepared = prepareImage(await readFile(filePath), kind, nativeImage)
      if (selections.get(sender) !== selection) return { ok: false, canceled: true }
      const token = randomUUID()
      stages.set(sender, { token, target, ...prepared, expires: now() + 10 * 60000, busy: false })
      return { ok: true, token, kind, name: target.name || target.id, width: prepared.width, height: prepared.height, bytes: prepared.png.length, preview: `data:image/png;base64,${prepared.png.toString('base64')}` }
    } catch (error) { return { ok: false, error: error.message } }
  }
  async function apply (sender, token) {
    const stage = stages.get(sender)
    if (!stage || stage.token !== token || stage.expires < now()) { discard(sender, token); return { ok: false, error: 'Image preview expired. Choose the image again.' } }
    if (stage.busy) return { ok: false, error: 'An upload is already in progress.' }
    stage.busy = true
    try {
      const current = await api.getImageTarget(stage.target.kind, stage.target.id)
      if (!current.ok) return current
      if (current.accountId !== stage.target.accountId || stages.get(sender) !== stage) return { ok: false, error: 'Account or selection changed. Choose the image again.' }
      if (!stage.imageUrl) {
        const uploaded = stage.fileId
          ? await api.resolveManagedImage(stage.target, stage.fileId)
          : await api.uploadManagedImage(stage.target, stage.png)
        if (uploaded.fileId) stage.fileId = uploaded.fileId
        if (!uploaded.ok) return uploaded
        stage.imageUrl = uploaded.imageUrl
      }
      if (stages.get(sender) !== stage) return { ok: false, error: 'Image selection was canceled.' }
      const result = await api.applyManagedImage(stage.target, stage.imageUrl)
      if (result.ok) discard(sender, token)
      return result
    } catch (error) { return { ok: false, error: error.message } }
    finally { stage.busy = false }
  }
  return { choose, apply, discard }
}

module.exports = { createImageUploadManager, prepareImage, imageDimensions }
