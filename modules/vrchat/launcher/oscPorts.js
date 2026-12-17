// modules/vrchat/launcher/oscPorts.js
// Each launched VRChat profile gets its own OSC ports. Shared by quickLaunch.js (the
// --osc launch argument) and the page (extra OSC targets), so the two always match.

function oscPortsForProfileId (id) {
  const n = Number(id) || 0
  return { inPort: 9000 + n * 2, outPort: 9001 + n * 2 }
}

module.exports = { oscPortsForProfileId }
