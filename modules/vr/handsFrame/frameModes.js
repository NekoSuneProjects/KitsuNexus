'use strict'
// What happens to a framed picture. Runs in the main window's page (renderer), where
// KitsuNexus's OCR, translation, chatbox and AI already live. Every outside effect is
// passed in, so each mode is testable with fakes.
//
// Each mode returns a result card { title, name, detail } shown in VR (and in Settings).

const MODES = Object.freeze({
  photo: 'Photo (save + copy)',
  vrchatPhotos: 'Save to VRChat photos',
  translate: 'Translate',
  qr: 'Scan QR code',
  ai: 'Ask AI',
  discord: 'Share to Discord'
})

const DEFAULTS = Object.freeze({
  enabled: false,
  leftTopMode: 'photo',
  rightTopMode: 'translate',
  leftColor: '#ff5ca0', // the frame's colour with the left / right hand on top
  rightColor: '#46dcff',
  toChatbox: false,
  qrOpenLinks: false, // off by default: a QR code in a world can point anywhere
  ocrLang: 'eng',
  webhook: '',
  aiQuestion: 'What is in this picture? Answer in one or two short sentences.',
  calibration: Object.freeze({ scale: 1, offsetX: 0, offsetY: 0 })
})

const CHATBOX_MAX = 144

function normalizeFrameSettings (raw) {
  const r = raw && typeof raw === 'object' ? raw : {}
  const mode = (v, d) => Object.hasOwn(MODES, v) ? v : d
  const color = (v, d) => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : d
  const num = (v, d, lo, hi) => Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : d
  const c = r.calibration && typeof r.calibration === 'object' ? r.calibration : {}
  return {
    enabled: r.enabled === true,
    leftTopMode: mode(r.leftTopMode, DEFAULTS.leftTopMode),
    rightTopMode: mode(r.rightTopMode, DEFAULTS.rightTopMode),
    leftColor: color(r.leftColor, DEFAULTS.leftColor),
    rightColor: color(r.rightColor, DEFAULTS.rightColor),
    toChatbox: r.toChatbox === true,
    qrOpenLinks: r.qrOpenLinks === true,
    ocrLang: /^[a-z_+]{3,40}$/i.test(String(r.ocrLang || '')) ? r.ocrLang : DEFAULTS.ocrLang,
    webhook: typeof r.webhook === 'string' ? r.webhook.trim() : '',
    aiQuestion: typeof r.aiQuestion === 'string' && r.aiQuestion.trim() ? r.aiQuestion.trim().slice(0, 500) : DEFAULTS.aiQuestion,
    calibration: { scale: num(c.scale, 1, 0.3, 3), offsetX: num(c.offsetX, 0, -0.5, 0.5), offsetY: num(c.offsetY, 0, -0.5, 0.5) }
  }
}

// Cuts a small border off a framed picture before reading text: your hands, or the edge of a
// speech bubble, sit there and come out as junk letters. Small crops are kept whole.
function trimForOcr (width, height, share = 0.02) {
  const cut = size => size >= 100 ? Math.round(size * share) : 0
  const x = cut(width); const y = cut(height)
  return { x, y, width: width - 2 * x, height: height - 2 * y }
}

// Only real Discord webhook URLs: the picture must not go anywhere else by mistake.
function isDiscordWebhook (url) {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && /^(?:canary\.|ptb\.)?discord(?:app)?\.com$/.test(u.hostname) && /^\/api\/webhooks\/\d+\/[\w-]+\/?$/.test(u.pathname)
  } catch (_) { return false }
}

function stamp (date) {
  const p = n => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}_${p(date.getHours())}-${p(date.getMinutes())}-${p(date.getSeconds())}`
}

const short = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t }

// Make a framed picture easier for Tesseract: greyscale, stretched contrast, and
// light-on-dark text (signs and posters in worlds) turned into dark-on-light. Works on
// RGBA pixel data in place; returns whether it inverted.
function prepareForOcr (rgba) {
  const n = rgba.length / 4
  if (!n) return false
  let lo = 255; let hi = 0; let sum = 0
  const grey = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    const g = Math.round(0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2])
    grey[i] = g; sum += g
    if (g < lo) lo = g
    if (g > hi) hi = g
  }
  const invert = sum / n < 110 // mostly dark: the text is the light part
  const span = Math.max(1, hi - lo)
  for (let i = 0; i < n; i++) {
    let v = Math.round((grey[i] - lo) * 255 / span)
    if (invert) v = 255 - v
    rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = v
    rgba[i * 4 + 3] = 255
  }
  return invert
}

// A QR link we may open: plain http(s) only, no credentials in the URL.
function openableLink (text) {
  try {
    const u = new URL(String(text).trim())
    return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password ? u.href : null
  } catch (_) { return null }
}

function createFrameModes ({ fs, path, picturesDir, savePicture = null, now = () => new Date(), copyImage, copyText, ocr, translate, sendChatbox, askAi, decodeQr, postForm, openLink = null, tl = text => text }) {
  // tl: the page's translation of the fixed texts on a result card (modules/i18n/pageText.js).
  const monthOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`

  // folder: 'frames' or 'vrchat'. The page passes savePicture (the main process decides
  // where Pictures is and writes the file); fs/path/picturesDir are for Node. -> file name
  async function save (folder, png) {
    const name = `KitsuNexus_Frame_${stamp(now())}.png`
    if (savePicture) { await savePicture(folder, name, png); return name }
    const dir = folder === 'vrchat' ? path.join(picturesDir, 'VRChat', monthOf(now())) : path.join(picturesDir, 'KitsuNexus', 'Frames')
    await fs.promises.mkdir(dir, { recursive: true })
    await fs.promises.writeFile(path.join(dir, name), png)
    return name
  }

  async function readText (shot, settings) {
    const r = await ocr(settings.ocrLang, shot.dataUrl)
    if (!r || r.ok === false) throw new Error(r?.error || 'Text recognition failed.')
    return String(r.text || '').trim()
  }

  const run = {
    async photo (shot) {
      const name = await save('frames', shot.png)
      let copied = false
      try { copied = await copyImage(shot.dataUrl) !== false } catch (_) {}
      return { title: tl('📸 Photo saved'), name, detail: copied ? tl('Also copied to your clipboard.') : tl('It could not be copied to your clipboard.') }
    },
    async vrchatPhotos (shot) {
      const name = await save('vrchat', shot.png)
      return { title: tl('📁 Saved to VRChat photos'), name, detail: `Pictures\\VRChat\\${monthOf(now())}` }
    },
    async translate (shot, settings) {
      const text = await readText(shot, settings)
      if (!text) return { title: tl('🔤 No text found'), name: tl('Nothing to translate'), detail: tl('Frame the text more tightly and try again.') }
      const translated = String(await translate(text) || '').trim() || text
      let sent = false
      if (settings.toChatbox) { sendChatbox(short(translated, CHATBOX_MAX)); sent = true }
      return { title: sent ? tl('🔤 Translated · sent to chatbox') : tl('🔤 Translated'), name: short(translated, 500), detail: short(text, 300) }
    },
    async qr (shot, settings = {}) {
      const data = await decodeQr(shot.dataUrl)
      if (!data) return { title: tl('▦ No QR code found'), name: tl('Nothing to read'), detail: tl('Fill the frame with the code and try again.') }
      try { await copyText(data) } catch (_) {}
      // Links are only opened when you turned that on (Settings), and only http(s).
      const link = openableLink(data)
      if (link && settings.qrOpenLinks && typeof openLink === 'function') {
        let opened = false
        try { opened = await openLink(link) !== false } catch (_) {}
        if (opened) return { title: tl('▦ QR link opened'), name: short(link, 220), detail: tl('Opened in your browser and copied.') }
      }
      return { title: tl('▦ QR code · copied'), name: short(data, 220), detail: link ? tl('Link copied. It was not opened.') : tl('Text copied to your clipboard.') }
    },
    async ai (shot, settings) {
      const r = await askAi(shot.dataUrl, settings.aiQuestion)
      if (!r || !r.ok) return { title: tl('🤖 AI could not answer'), name: short(r?.error || tl('No answer'), 200), detail: tl('Check Settings → AI, and use a model that can see images.') }
      return { title: tl('🤖 AI'), name: short(r.text, 500), detail: short(settings.aiQuestion, 120) }
    },
    async discord (shot, settings) {
      if (!isDiscordWebhook(settings.webhook)) return { title: tl('💬 Discord webhook not set'), name: tl('Nothing was sent'), detail: tl('Add a Discord webhook URL in Settings → Hand frame.') }
      await postForm(settings.webhook, shot.png, `KitsuNexus_Frame_${stamp(now())}.png`, 'Framed in VR with KitsuNexus')
      return { title: tl('💬 Shared to Discord'), name: tl('Picture sent to your webhook'), detail: '' }
    }
  }

  return {
    async handle (mode, shot, rawSettings) {
      const settings = normalizeFrameSettings(rawSettings)
      const fn = run[mode]
      if (!fn) return { title: tl('Unknown frame mode'), name: String(mode), detail: '' }
      try { return await fn(shot, settings) } catch (err) { return { title: `${tl('⚠ Could not finish')}: ${tl(MODES[mode])}`, name: short(err.message, 200), detail: '' } }
    }
  }
}

module.exports = { MODES, DEFAULTS, normalizeFrameSettings, isDiscordWebhook, openableLink, prepareForOcr, trimForOcr, createFrameModes, CHATBOX_MAX }
