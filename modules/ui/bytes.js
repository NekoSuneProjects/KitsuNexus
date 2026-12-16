// modules/ui/bytes.js
// Base64 and hex without Node's Buffer, for code that runs in the page.

function toBytes (data) {
  if (data instanceof Uint8Array) return data
  return ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : new Uint8Array(data)
}

function toBase64 (data) {
  const bytes = toBytes(data)
  let binary = ''
  // In pieces: one call with every byte as an argument overflows the stack on long clips.
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

const fromBase64 = text => Uint8Array.from(atob(String(text || '')), c => c.charCodeAt(0))
const toHex = data => Array.from(toBytes(data), b => (b & 0xff).toString(16).padStart(2, '0')).join('')
const fromHex = text => Uint8Array.from(String(text).match(/../g) || [], pair => parseInt(pair, 16))
const blobToBase64 = async blob => toBase64(await blob.arrayBuffer())

module.exports = { toBase64, fromBase64, toHex, fromHex, blobToBase64 }
