'use strict'
// SteamVR input actions: lets people choose the buttons in SteamVR's own "Controller bindings"
// screen. SteamVR reads the manifest from disk, and in the packed app this folder is inside the
// .asar file, so the files are written to the user-data folder first.

const fs = require('fs')
const path = require('path')

const SET = '/actions/overlay'
const ACTIONS = { point: `${SET}/in/point`, shift: `${SET}/in/shift` }
// controller type -> [name, the button for Playspace Shift]. Same buttons as without bindings.
const CONTROLLERS = {
  knuckles: ['Valve Index', 'a'],
  oculus_touch: ['Oculus / Quest Touch', 'grip'],
  vive_controller: ['HTC Vive', 'grip'],
  holographic_controller: ['Windows Mixed Reality', 'grip'],
  hpmotioncontroller: ['HP Reverb G2', 'grip']
}

function files () {
  const out = {}
  for (const [type, [name, shift]] of Object.entries(CONTROLLERS)) {
    const sources = []
    for (const hand of ['left', 'right']) {
      sources.push({ path: `/user/hand/${hand}/input/trigger`, mode: 'trigger', inputs: { pull: { output: ACTIONS.point } } })
      sources.push({ path: `/user/hand/${hand}/input/${shift}`, mode: 'button', inputs: { click: { output: ACTIONS.shift } } })
    }
    out[`bindings_${type}.json`] = { name: `KitsuNexus for ${name}`, description: '', controller_type: type, bindings: { [SET]: { sources } } }
  }
  out['actions.json'] = {
    default_bindings: Object.keys(CONTROLLERS).map(type => ({ controller_type: type, binding_url: `bindings_${type}.json` })),
    actions: [
      { name: ACTIONS.point, type: 'vector1', requirement: 'suggested' },
      { name: ACTIONS.shift, type: 'boolean', requirement: 'optional' }
    ],
    action_sets: [{ name: SET, usage: 'leftright' }],
    localization: [{ language_tag: 'en_US', [SET]: 'KitsuNexus overlay', [ACTIONS.point]: 'Click a panel', [ACTIONS.shift]: 'Playspace Shift (press twice and hold)' }]
  }
  return out
}

// Returns the manifest's path.
function writeManifest (folder) {
  fs.mkdirSync(folder, { recursive: true })
  for (const [name, content] of Object.entries(files())) fs.writeFileSync(path.join(folder, name), JSON.stringify(content, null, 2))
  return path.join(folder, 'actions.json')
}

module.exports = { SET, ACTIONS, files, writeManifest }
