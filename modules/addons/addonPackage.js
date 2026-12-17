'use strict'

// Signed and encrypted add-on packages from the paired KitsuNexus server.
//
// File:  "KNA1" | header length (4 bytes) | header JSON | encrypted body | tag (16) | signature (64)
// The body is gzipped JSON, encrypted with AES-256-GCM. The signature covers everything before
// it, so only packages made by the KitsuNexus team run, whatever server the app is paired with.
// The key is not in the app, the package or on disk: the server hands it out per session,
// sealed to a one-time key pair (openKey).
const crypto = require('crypto')
const zlib = require('zlib')

const MAGIC = Buffer.from('KNA1')
const API = 1
const MAX_BYTES = 8 * 1024 * 1024
const PUBLIC_KEY = 'MCowBQYDK2VwAyEAvPD34i+T/zleGMqHfmBIh+hZkDWxZEIdtqqGZUUSrgs='
const ID = /^[a-z0-9][a-z0-9-]{0,39}$/

const spki = base64 => crypto.createPublicKey({ key: Buffer.from(String(base64), 'base64'), format: 'der', type: 'spki' })

function readPackage (buffer, key, { publicKey = PUBLIC_KEY } = {}) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 100 || buffer.length > MAX_BYTES || !buffer.subarray(0, 4).equals(MAGIC)) throw new Error('Not an add-on package')
  const signed = buffer.subarray(0, -64)
  if (!crypto.verify(null, signed, spki(publicKey), buffer.subarray(-64))) throw new Error('The add-on is not signed by KitsuNexus')
  const headerEnd = 8 + buffer.readUInt32BE(4)
  if (headerEnd > signed.length - 16) throw new Error('Damaged add-on package')
  const header = JSON.parse(buffer.toString('utf8', 8, headerEnd))
  if (!ID.test(header.id) || header.api !== API) throw new Error('This add-on needs another version of KitsuNexus')
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(header.iv, 'base64'), { authTagLength: 16 })
  decipher.setAAD(buffer.subarray(0, headerEnd))
  decipher.setAuthTag(signed.subarray(-16))
  const body = Buffer.concat([decipher.update(signed.subarray(headerEnd, -16)), decipher.final()])
  const { title, code, html, icon } = JSON.parse(zlib.gunzipSync(body, { maxOutputLength: 32 * 1024 * 1024 }).toString('utf8'))
  return { id: header.id, version: String(header.version), title: String(title), code: String(code), html: String(html), icon: /^<svg[\s>]/.test(icon) && icon.length < 8192 ? icon : '' }
}

// One-time key pair for a session, and opening what the server sealed to it.
function createKeyPair () {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('x25519')
  return { publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'), privateKey }
}
function openKey ({ from, iv, data }, { publicKey, privateKey }, id) {
  const shared = crypto.diffieHellman({ privateKey, publicKey: spki(from) })
  const wrap = Buffer.from(crypto.hkdfSync('sha256', shared, Buffer.from(publicKey + from), `kitsunexus-addon:${id}`, 32))
  const sealed = Buffer.from(data, 'base64')
  const decipher = crypto.createDecipheriv('aes-256-gcm', wrap, Buffer.from(iv, 'base64'), { authTagLength: 16 })
  decipher.setAuthTag(sealed.subarray(-16))
  const key = Buffer.concat([decipher.update(sealed.subarray(0, -16)), decipher.final()])
  if (key.length !== 32) throw new Error('Damaged key')
  return key
}

module.exports = { MAGIC, API, ID, MAX_BYTES, readPackage, createKeyPair, openKey }
