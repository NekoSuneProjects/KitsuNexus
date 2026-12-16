'use strict'
// Preload for VR widget panels: the normal HUD bridge, plus "fit to content".
// The panel keeps its width; its height follows what the widget actually shows,
// so a two-line Now Playing panel isn't a big empty card in VR. The main process
// clamps the size (vrPanelManager.handlePanelSize).
require('./hudPreload')
const { ipcRenderer } = require('electron')

// The HUD's .panel is height:100% (it fills its window), so its own height says nothing
// about the content. Measure the content instead: from the panel's top to the bottom
// of its lowest visible child, plus padding and border.
function contentHeight (root) {
  const top = root.getBoundingClientRect().top
  let bottom = top
  for (const child of root.children) {
    if (child.offsetParent === null && getComputedStyle(child).position !== 'fixed') continue // display:none
    bottom = Math.max(bottom, child.getBoundingClientRect().bottom + (parseFloat(getComputedStyle(child).marginBottom) || 0))
  }
  const cs = getComputedStyle(root)
  return Math.ceil(bottom - top + (parseFloat(cs.paddingBottom) || 0) + (parseFloat(cs.borderBottomWidth) || 0))
}

window.addEventListener('DOMContentLoaded', () => {
  const root = document.querySelector('.panel')
  if (!root) return
  // The desktop pop-outs cap lists at "window height minus the header" (100vh-based).
  // Here the window follows the content, so that cap would shrink the list, then the
  // window, then the list again. In VR the panel's maximum height is the only cap.
  const style = document.createElement('style')
  // No scrollbars in VR: they can't be dragged with a laser and only eat space.
  style.textContent = 'body[data-mode="vr"] #alerts, body[data-mode="vr"] #players { max-height:none !important; }' +
    ' body[data-mode="vr"] ::-webkit-scrollbar { width:0 !important; height:0 !important; display:none !important; }'
  document.head.append(style)
  let last = 0
  let queued = false
  const report = () => {
    queued = false
    const height = contentHeight(root)
    if (height > 0 && Math.abs(height - last) >= 4) { last = height; ipcRenderer.send('vr:panel-size', { height }) }
  }
  // Two frames later: fonts and the data update that caused this have settled.
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(() => requestAnimationFrame(report)) } }
  new MutationObserver(schedule).observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class', 'style'] })
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(schedule).observe(root)
  schedule()
})
