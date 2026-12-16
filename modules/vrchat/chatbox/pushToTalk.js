'use strict'
// Push-to-talk translation: hold a key, speak, let go. What you said is turned into text,
// translated, and sent to the chatbox and/or read aloud. The microphone is opened only while
// the key is held, only after the user agreed to where the recording goes, and the recording
// is never saved. RENDERER process.

const MIN_MS = 400 // shorter than this was a slip of the finger
const MAX_MS = 30000

// Consent is for one destination: agreeing to "stays on this PC" is not agreeing to a cloud
// service, so switching asks again.
const consentFor = cfg => cfg && cfg.engine === 'local' ? 'local' : `cloud:${(cfg && cfg.cloudProvider) || ''}:${(cfg && cfg.cloudBaseUrl) || ''}`

class PushToTalk {
  constructor ({ getStream, createRecorder, transcribe, translate, send, speak, setTyping = () => {}, onUpdate = () => {}, now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout }) {
    Object.assign(this, { getStream, createRecorder, transcribe, translate, send, speak, setTyping, onUpdate, now, setTimer, clearTimer })
    this.config = { enabled: false, consent: '', destination: '', toChatbox: true, speak: false, language: 'auto' }
    this.held = false
    this.session = null
    this.pending = Promise.resolve()
  }

  configure (config) {
    this.config = { ...this.config, ...config }
    if (!this.allowed()) this.cancel()
  }

  allowed () { return !!this.config.enabled && !!this.config.consent && this.config.consent === this.config.destination }

  status (text, extra = {}) { this.onUpdate({ status: text, recording: !!this.session, ...extra }) }

  async down () {
    if (this.held) return
    this.held = true
    if (!this.allowed() || this.session) return
    const session = this.session = { chunks: [], startedAt: 0, cancelled: false }
    try {
      const stream = await this.getStream(this.config.micDeviceId || '')
      session.stream = stream
      if (session.cancelled || !this.held) { this.release(session); this.status('Hold the key while you speak'); return }
      const recorder = session.recorder = this.createRecorder(stream)
      recorder.ondataavailable = e => { if (e.data && e.data.size) session.chunks.push(e.data) }
      recorder.onstop = () => this.finish(session)
      recorder.start()
      session.startedAt = this.now()
      session.timer = this.setTimer(() => this.stop(session), MAX_MS)
      this.status('🎙 Recording… let go to send')
    } catch (err) {
      this.release(session)
      this.status('Microphone: ' + (err.name === 'NotAllowedError' ? 'not allowed. Check Windows Settings → Privacy → Microphone.' : err.name === 'NotFoundError' ? 'none found' : err.message))
    }
  }

  up () {
    this.held = false
    if (this.session && this.session.recorder) this.stop(this.session)
  }

  cancel () {
    this.held = false
    const session = this.session
    if (!session) return
    session.cancelled = true
    if (session.recorder) this.stop(session)
  }

  stop (session) {
    this.clearTimer(session.timer)
    session.length = this.now() - session.startedAt
    if (session.recorder.state !== 'inactive') session.recorder.stop()
  }

  // Closes the microphone, so Windows' microphone light goes out at once.
  release (session) {
    if (session.stream) session.stream.getTracks().forEach(t => t.stop())
    if (this.session === session) this.session = null
  }

  finish (session) {
    this.release(session)
    if (session.cancelled) { this.status('Cancelled'); return }
    if (session.length < MIN_MS || !session.chunks.length) { this.status('Too short: hold the key while you speak'); return }
    const { toChatbox, speak, language } = this.config
    // One after another, so two quick sentences arrive in the order you said them.
    this.pending = this.pending.then(async () => {
      if (toChatbox) this.setTyping(true)
      try {
        this.status('Turning speech into text…')
        const heard = String(await this.transcribe(session.chunks, session.recorder.mimeType, language) || '').trim()
        if (!heard) { this.status('Heard nothing'); return }
        this.status('Translating…', { heard })
        const translated = String(await this.translate(heard) || '').trim()
        const text = translated || heard
        if (toChatbox) this.send(text)
        if (speak) await this.speak(text)
        this.status('Sent', { heard, translated })
      } catch (err) { this.status('Failed: ' + err.message) } finally { if (toChatbox) this.setTyping(false) }
    })
  }
}

module.exports = { PushToTalk, consentFor, MIN_MS, MAX_MS }
