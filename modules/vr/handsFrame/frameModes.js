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
  toChatbox: false,
  ocrLang: 'eng',
  webhook: '',
  aiQuestion: 'What is in this picture? Answer in one or two short sentences.',
  calibration: Object.freeze({ scale: 1, offsetX: 0, offsetY: 0 })
})

const CHATBOX_MAX = 144

function normalizeFrameSettings (raw) {
  const r = raw && typeof raw === 'object' ? raw : {}
  const mode = (v, d) => Object.hasOwn(MODES, v) ? v : d
  const num = (v, d, lo, hi) => Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : d
  const c = r.calibration && typeof r.calibration === 'object' ? r.calibration : {}
  return {
    enabled: r.enabled === true,
    leftTopMode: mode(r.leftTopMode, DEFAULTS.leftTopMode),
    rightTopMode: mode(r.rightTopMode, DEFAULTS.rightTopMode),
    toChatbox: r.toChatbox === true,
    ocrLang: /^[a-z_+]{3,40}$/i.test(String(r.ocrLang || '')) ? r.ocrLang : DEFAULTS.ocrLang,
    webhook: typeof r.webhook === 'string' ? r.webhook.trim() : '',
    aiQuestion: typeof r.aiQuestion === 'string' && r.aiQuestion.trim() ? r.aiQuestion.trim().slice(0, 500) : DEFAULTS.aiQuestion,
    calibration: { scale: num(c.scale, 1, 0.3, 3), offsetX: num(c.offsetX, 0, -0.5, 0.5), offsetY: num(c.offsetY, 0, -0.5, 0.5) }
  }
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

function createFrameModes ({ fs, path, picturesDir, now = () => new Date(), copyImage, copyText, ocr, translate, sendChatbox, askAi, decodeQr, postForm }) {
  // picturesDir may be a function: the main process tells the page where Pictures is.
  const pictures = () => (typeof picturesDir === 'function' ? picturesDir() : picturesDir) || path.join(require('os').homedir(), 'Pictures')

  async function save (dir, png) {
    await fs.promises.mkdir(dir, { recursive: true })
    const file = path.join(dir, `KitsuNexus_Frame_${stamp(now())}.png`)
    await fs.promises.writeFile(file, png)
    return file
  }

  async function readText (shot, settings) {
    const r = await ocr(settings.ocrLang, shot.dataUrl)
    if (!r || r.ok === false) throw new Error(r?.error || 'Text recognition failed.')
    return String(r.text || '').trim()
  }

  const run = {
    async photo (shot) {
      const file = await save(path.join(pictures(), 'KitsuNexus', 'Frames'), shot.png)
      try { copyImage(shot.dataUrl) } catch (_) {}
      return { title: '📸 Photo saved', name: path.basename(file), detail: 'Also copied to your clipboard.' }
    },
    async vrchatPhotos (shot) {
      const d = now()
      const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const file = await save(path.join(pictures(), 'VRChat', month), shot.png)
      return { title: '📁 Saved to VRChat photos', name: path.basename(file), detail: `Pictures\\VRChat\\${month}` }
    },
    async translate (shot, settings) {
      const text = await readText(shot, settings)
      if (!text) return { title: '🔤 No text found', name: 'Nothing to translate', detail: 'Frame the text more tightly and try again.' }
      const translated = String(await translate(text) || '').trim() || text
      let sent = false
      if (settings.toChatbox) { sendChatbox(short(translated, CHATBOX_MAX)); sent = true }
      return { title: sent ? '🔤 Translated · sent to chatbox' : '🔤 Translated', name: short(translated, 220), detail: short(text, 160) }
    },
    async qr (shot) {
      const data = await decodeQr(shot.dataUrl)
      if (!data) return { title: '▦ No QR code found', name: 'Nothing to read', detail: 'Fill the frame with the code and try again.' }
      try { copyText(data) } catch (_) {}
      // Links are never opened automatically: they're shown and copied.
      return { title: '▦ QR code · copied', name: short(data, 220), detail: /^https?:\/\//i.test(data) ? 'Link copied. It was not opened.' : 'Text copied to your clipboard.' }
    },
    async ai (shot, settings) {
      const r = await askAi(shot.dataUrl, settings.aiQuestion)
      if (!r || !r.ok) return { title: '🤖 AI could not answer', name: short(r?.error || 'No answer', 200), detail: 'Check Settings → AI, and use a model that can see images.' }
      return { title: '🤖 AI', name: short(r.text, 300), detail: short(settings.aiQuestion, 120) }
    },
    async discord (shot, settings) {
      if (!isDiscordWebhook(settings.webhook)) return { title: '💬 Discord webhook not set', name: 'Nothing was sent', detail: 'Add a Discord webhook URL in Settings → Hand frame.' }
      await postForm(settings.webhook, shot.png, `KitsuNexus_Frame_${stamp(now())}.png`, 'Framed in VR with KitsuNexus')
      return { title: '💬 Shared to Discord', name: 'Picture sent to your webhook', detail: '' }
    }
  }

  return {
    async handle (mode, shot, rawSettings) {
      const settings = normalizeFrameSettings(rawSettings)
      const fn = run[mode]
      if (!fn) return { title: 'Unknown frame mode', name: String(mode), detail: '' }
      try { return await fn(shot, settings) } catch (err) { return { title: `⚠ ${MODES[mode]} failed`, name: short(err.message, 200), detail: '' } }
    }
  }
}

module.exports = { MODES, DEFAULTS, normalizeFrameSettings, isDiscordWebhook, createFrameModes, CHATBOX_MAX }
