'use strict'

// VoxBoard: a voice-triggered soundboard. Listens to a microphone in short clips,
// skips clips that are silent (so nothing is transcribed while you're quiet), runs
// the rest through the app's offline Whisper model (the same local speech-to-text
// as Desktop STT, downloaded on first use), and plays the sound whose trigger
// phrase was said. Runs in the RENDERER (needs getUserMedia / Web Audio).

const normalize = s => String(s || '').toLowerCase()
  .normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()

// Which triggers were said? A phrase matches on whole words anywhere in the text.
// Longer phrases are checked first, and a phrase inside an already-matched longer
// one doesn't fire too ("air horn" doesn't also fire "horn").
function matchTriggers (text, triggers) {
  const heard = ` ${normalize(text)} `
  if (!heard.trim()) return []
  const list = (triggers || [])
    .map((t, index) => ({ t, index, phrase: normalize(t && t.phrase) }))
    .filter(x => x.phrase && x.t.enabled !== false)
    .sort((a, b) => b.phrase.length - a.phrase.length)
  const used = []
  const hits = []
  for (const x of list) {
    const needle = ` ${x.phrase} `
    const at = heard.indexOf(needle)
    if (at < 0) continue
    const end = at + needle.length
    if (used.some(([s, e]) => at < e && end > s)) continue
    used.push([at, end])
    hits.push(x.index)
  }
  return hits
}

// Root-mean-square level of PCM samples (0..1).
function rms (samples) {
  if (!samples || !samples.length) return 0
  let sum = 0
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i]
  return Math.sqrt(sum / samples.length)
}

class VoxBoardController {
  constructor ({ transcribeLocal, playSound, onUpdate = () => {}, getUserMedia, now = () => Date.now() } = {}) {
    if (typeof transcribeLocal !== 'function' || typeof playSound !== 'function') throw new TypeError('VoxBoard needs transcribeLocal and playSound')
    this.transcribeLocal = transcribeLocal
    this.playSound = playSound
    this.onUpdate = onUpdate
    this.getUserMedia = getUserMedia || (c => navigator.mediaDevices.getUserMedia(c))
    this.now = now
    this.config = { micId: '', model: 'tiny', language: 'en', clipSeconds: 3, threshold: 0.015, cooldownMs: 3000, triggers: [] }
    this.lastFired = new Map()
    this.running = false
    this.busy = false
    this.stream = null
    this.status = 'Off'
    this.lastHeard = ''
    this.error = ''
  }

  configure (config = {}) {
    const c = { ...this.config, ...config }
    c.clipSeconds = Math.max(2, Math.min(8, Number(c.clipSeconds) || 3))
    c.threshold = Math.max(0, Math.min(0.2, Number(c.threshold) || 0))
    c.cooldownMs = Math.max(0, Number(c.cooldownMs) || 0)
    c.triggers = Array.isArray(c.triggers) ? c.triggers : []
    this.config = c
    return this.getState()
  }

  // Text heard -> fire matching triggers that aren't cooling down. Returns indexes.
  handleText (text) {
    const fired = []
    for (const i of matchTriggers(text, this.config.triggers)) {
      if (this.lastFired.has(i) && this.now() - this.lastFired.get(i) < this.config.cooldownMs) continue
      this.lastFired.set(i, this.now())
      fired.push(i)
      try { Promise.resolve(this.playSound(this.config.triggers[i])).catch(() => {}) } catch (_) {}
    }
    return fired
  }

  async start () {
    if (this.running) return this.getState()
    if (!this.config.triggers.some(t => t && t.phrase)) throw new Error('Add at least one trigger phrase first.')
    this.error = ''
    this.stream = await this.getUserMedia({ audio: this.config.micId ? { deviceId: { exact: this.config.micId } } : true })
    this.running = true
    this.status = 'Listening'
    this.emit()
    this.loop()
    return this.getState()
  }

  stop () {
    this.running = false
    if (this.stream) this.stream.getTracks().forEach(t => t.stop())
    this.stream = null
    this.status = 'Off'
    this.emit()
  }

  async loop () {
    while (this.running) {
      let blob
      try { blob = await this.record() } catch (err) { this.fail(err); return }
      if (!this.running) return
      // Transcribe in the background while the next clip records; skip a clip if
      // the previous one is still being transcribed.
      if (!this.busy) this.process(blob)
    }
  }

  async process (blob) {
    this.busy = true
    try {
      const samples = await this.decodeTo16kMono(blob)
      if (rms(samples) < this.config.threshold) return
      const r = await this.transcribeLocal({ samples, model: this.config.model, language: this.config.language })
      const text = String((r && r.text) || '').trim()
      if (!text || /^\[.*\]$|^\(.*\)$/.test(text)) return // Whisper's "[BLANK_AUDIO]" / "(music)"
      this.lastHeard = text
      const fired = this.handleText(text)
      this.status = fired.length ? `▶ ${fired.map(i => this.config.triggers[i].phrase).join(', ')}` : 'Listening'
      this.emit()
    } catch (err) {
      this.error = err.message
      this.emit()
    } finally { this.busy = false }
  }

  record () {
    const preferred = ['audio/webm;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t)) || ''
    const rec = new MediaRecorder(this.stream, preferred ? { mimeType: preferred } : undefined)
    const chunks = []
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data) }
    return new Promise((resolve, reject) => {
      rec.onstop = () => resolve(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }))
      rec.onerror = e => reject(e.error || new Error('Microphone recording failed.'))
      rec.start()
      setTimeout(() => { if (rec.state !== 'inactive') rec.stop() }, this.config.clipSeconds * 1000)
    })
  }

  async decodeTo16kMono (blob) {
    const Ctx = window.AudioContext || window.webkitAudioContext
    const ctx = new Ctx()
    let decoded
    try { decoded = await ctx.decodeAudioData((await blob.arrayBuffer()).slice(0)) } finally { ctx.close().catch(() => {}) }
    const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * 16000)), 16000)
    const src = off.createBufferSource(); src.buffer = decoded; src.connect(off.destination); src.start()
    return (await off.startRendering()).getChannelData(0)
  }

  fail (err) {
    this.error = err.name === 'NotAllowedError' ? 'Microphone access was refused.' : err.message
    this.stop()
  }

  emit () { this.onUpdate(this.getState()) }
  getState () { return { running: this.running, status: this.status, lastHeard: this.lastHeard, error: this.error } }
}

module.exports = { VoxBoardController, matchTriggers, rms, normalize }
