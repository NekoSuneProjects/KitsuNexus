'use strict'
// getDisplayMedia can't capture system audio without a video track. Features that
// only want the audio ask for the smallest, slowest video Chromium allows, so the
// Desktop Duplication capture behind it costs next to nothing.
const AUDIO_ONLY_VIDEO = Object.freeze({ frameRate: { max: 1 }, width: { max: 320 }, height: { max: 180 } })
module.exports = { AUDIO_ONLY_VIDEO }
