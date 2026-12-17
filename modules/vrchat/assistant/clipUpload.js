// modules/vrchat/assistant/clipUpload.js
// Sends an SOS clip to a webhook. Discord refuses files over 10 MB, and a few minutes of
// video is far bigger, so a smaller copy is made for the upload (the saved clip stays full
// quality). Runs in the MAIN process.

const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFile } = require('child_process')

const LIMIT_BYTES = 9.8e6 // Discord's limit is 10 MB for servers without boosts
const MIN_VIDEO_KBPS = 150 // below this the picture is useless: send fewer seconds instead

// How to encode `seconds` of video into `limit` bytes. `keep` < seconds means only the last
// part (the moment of the alert) is sent.
function planClip (seconds, limit = LIMIT_BYTES) {
  const budgetKbit = limit * 8 / 1000 * 0.92 // room for the container and encoder overshoot
  const length = Math.max(1, Number(seconds) || 1)
  const keep = Math.min(length, Math.floor(budgetKbit / (MIN_VIDEO_KBPS + 32)))
  const total = budgetKbit / keep
  const audio = total >= 400 ? 64 : 32
  const video = Math.min(4000, Math.floor(total - audio))
  const [height, fps] = video >= 900 ? [720, 30] : video >= 400 ? [480, 24] : [360, 15]
  return { keep, cut: keep < length, video, audio, height, fps }
}

function parseDuration (text) {
  const m = /Duration:\s*(\d+):(\d\d):(\d\d(?:\.\d+)?)/.exec(String(text || ''))
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0
}

function ffmpeg (bin, args) {
  return new Promise(resolve => execFile(bin, args, { windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => resolve({ err, log: String(stderr || '') })))
}

// Returns { file, keep, cut }: a new temporary file under `limit` bytes. The caller deletes it.
async function shrinkClip (file, ffmpegPath, limit = LIMIT_BYTES) {
  const seconds = parseDuration((await ffmpeg(ffmpegPath, ['-hide_banner', '-i', file])).log)
  if (!seconds) throw new Error('The clip could not be read to make a smaller copy')
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'kitsunexus-clip-'))
  const out = path.join(dir, path.basename(file))
  try {
    for (const share of [1, 0.7]) { // a second, smaller try when the encoder overshoots
      const p = planClip(seconds, limit * share)
      const { err, log } = await ffmpeg(ffmpegPath, ['-y', ...(p.cut ? ['-sseof', `-${p.keep}`] : []), '-i', file,
        '-vf', `scale=-2:min(${p.height}\\,ih),fps=${p.fps}`, '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p',
        '-b:v', `${p.video}k`, '-maxrate', `${Math.round(p.video * 1.2)}k`, '-bufsize', `${p.video * 2}k`,
        '-c:a', 'aac', '-b:a', `${p.audio}k`, '-ac', '1', '-movflags', '+faststart', out])
      if (err) throw new Error(`Making a smaller copy failed: ${log.trim().slice(-200) || err.message}`)
      if ((await fs.promises.stat(out)).size <= limit) return { file: out, keep: p.keep, cut: p.cut }
    }
    throw new Error('The clip is still too large after shrinking it')
  } catch (err) {
    await removeShrunk(out)
    throw err
  }
}

const removeShrunk = file => fs.promises.rm(path.dirname(file), { recursive: true, force: true }).catch(() => {})

const isDiscord = url => /(^|\.)discord(app)?\.com$/i.test(new URL(url).hostname)

async function uploadClip ({ file, webhook, minutes, ffmpegPath, limit = LIMIT_BYTES, fetchFn = fetch }) {
  if (!/^https:\/\//i.test(String(webhook))) throw new Error('The webhook must be an https:// address')
  const post = async (source, note) => {
    const form = new FormData()
    form.append('file', new Blob([await fs.promises.readFile(source)], { type: 'video/mp4' }), path.basename(source))
    form.append('content', note)
    return fetchFn(webhook, { method: 'POST', body: form })
  }
  const note = `SOS triggered - last ${Number(minutes) || 0} minute(s) before the alert.`
  const tooBig = (await fs.promises.stat(file)).size > limit
  // Other webhooks may take larger files: they get the original first.
  let res = tooBig && isDiscord(webhook) ? null : await post(file, note)
  if (!res || (res.status === 413 && tooBig)) {
    const small = await shrinkClip(file, ffmpegPath, limit)
    try {
      const length = small.cut ? `The last ${Math.floor(small.keep / 60)} min ${Math.round(small.keep % 60)} s, in lower quality` : 'Lower quality'
      res = await post(small.file, `${note}\n${length} to fit the upload limit. The full clip is saved on the sender's PC.`)
    } finally { await removeShrunk(small.file) }
  }
  if (!res.ok) throw new Error(`The webhook answered ${res.status}`)
  return true
}

module.exports = { planClip, parseDuration, shrinkClip, removeShrunk, uploadClip, LIMIT_BYTES }
