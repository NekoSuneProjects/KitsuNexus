// modules/security/pageHost.js
// The Node work the main window needs but may not do itself: OSC sockets, the avatar's
// OSC config, the calculator and zoom. Runs in the PRELOAD (isolated from the page) and is
// exposed as window.electronHost. Keep it to fixed, specific functions: never hand the
// page a file path, a socket, require() or a free-form IPC call.

const osc = require('../vrchat/osc/oscModule')

const toTarget = t => {
  const port = Math.floor(Number(t && t.port))
  return port > 0 && port < 65536 ? { host: String((t && t.host) || '127.0.0.1').trim() || '127.0.0.1', port } : null
}

function createPageHost ({ webFrame, webUtils }) {
  let socket = null
  let evaluate = null
  return {
    // Shared OSC sender/receiver (oscModule.js). Listeners are called with (address, args).
    osc: {
      setOscPort: port => osc.setOscPort(port),
      setOscReceiverPort: port => osc.setOscReceiverPort(port),
      setExtraOscTargets: targets => osc.setExtraOscTargets(targets),
      setExtraOscReceiverPorts: ports => osc.setExtraOscReceiverPorts(ports),
      setOscReceiveNetwork: mode => osc.setOscReceiveNetwork(mode),
      sendOsc: levels => osc.sendOsc(levels),
      sendBeat: value => osc.sendBeat(value),
      sendParam: (address, value, type) => osc.sendParam(address, value, type),
      sendChatboxMessage: (message, notify) => osc.sendChatboxMessage(message, notify),
      startOscReceiver: (port, onIncoming) => osc.startOscReceiver(port, typeof onIncoming === 'function' ? (address, args) => onIncoming(address, args) : undefined),
      stopOscReceiver: () => osc.stopOscReceiver(),
      addOscListener: (listener, port) => osc.addOscListener((address, args) => listener(address, args), port),
      // One message to one target: KAT text and avatar scaling keep their own target lists.
      sendTo: (address, args, target) => {
        const t = toTarget(target)
        if (!t) return
        const { createOscMessage } = require('../vrchat/osc/oscEncode')
        if (!socket) { socket = require('dgram').createSocket('udp4'); socket.on('error', err => console.error('OSC Error:', err.message)) }
        socket.send(createOscMessage(String(address), args), t.port, t.host, err => { if (err) console.error('OSC Error:', err.message) })
      },
      // How many KAT_CharSync parameters this avatar has, from VRChat's own OSC config file.
      katSyncParams: avatarId => {
        if (!/^avtr_[\w-]+$/.test(String(avatarId))) return 0
        const { KatOscText } = require('../vrchat/osc/katOscText')
        return new KatOscText({ send () {} }) // a sender, so it opens no socket of its own
          .detectSyncParamsFromAvatarConfig(avatarId)
      }
    },
    evaluateMath: expression => {
      if (!evaluate) evaluate = require('mathjs').evaluate
      return String(evaluate(String(expression).slice(0, 500)))
    },
    setZoomFactor: factor => { const f = Number(factor); if (f >= 0.5 && f <= 3) webFrame.setZoomFactor(f) },
    clearMemoryCache: () => webFrame.clearCache(),
    pathForFile: file => webUtils.getPathForFile(file),
    tzdata: process.versions.tz || ''
  }
}

module.exports = { createPageHost }
