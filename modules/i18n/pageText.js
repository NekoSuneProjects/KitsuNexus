'use strict'
// Translates the fixed text of index.html by its English wording, so a label needs no data-i18n
// tag: add it to the phrase files (modules/i18n/phrases/<language>.json) and it works.
// Only text that was in the page from the start is touched. Anything filled in later (player
// names, worlds, messages) stays as it is, except status lines written through setText() into
// an element that started out with fixed text ("Stopped"), or that are a known sentence
// ("Saving…"). Runs in the page.

const SKIP = 'script,style,svg,code,kbd,pre,textarea,[data-i18n],.lbl,[data-no-i18n]'
const ATTRIBUTES = ['placeholder', 'title', 'aria-label']
const hasWord = text => /\p{L}{2}/u.test(text)
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k)

// "🔔 Alerts" is found as "Alerts"; the icon and spaces around it are kept.
function translate (phrases, text) {
  const [, before, core, after] = /^([\s\S]*?)(\S[\s\S]*?)?(\s*)$/.exec(text)
  if (!core) return text
  const wanted = core.replace(/\s+/g, ' ')
  if (has(phrases, wanted)) return before + phrases[wanted] + after
  const icon = /^([^\p{L}\p{N}(]+)([\s\S]+?)(\s*[→▸▾]?)$/u.exec(wanted)
  return icon && has(phrases, icon[2]) ? before + icon[1] + phrases[icon[2]] + icon[3] + after : text
}

function createPageText (root) {
  const texts = []; const attributes = []; const byElement = new Map()
  let phrases = {}

  const walker = root.ownerDocument.createTreeWalker(root, 4 /* text */)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement
    if (!parent || !hasWord(node.nodeValue) || parent.closest(SKIP)) continue
    // Without a value attribute an option's text IS its value: pin it before it changes.
    if (parent.tagName === 'OPTION' && !parent.hasAttribute('value')) parent.value = parent.textContent.trim()
    const entry = { element: parent, node, english: node.nodeValue, shown: node.nodeValue }
    texts.push(entry)
    if (parent.childNodes.length === 1) byElement.set(parent, entry)
  }
  for (const name of ATTRIBUTES) {
    for (const element of root.querySelectorAll(`[${name}]`)) {
      const english = element.getAttribute(name)
      if (hasWord(english) && !element.closest('[data-i18n-ph],[data-no-i18n]')) attributes.push({ element, name, english, shown: english })
    }
  }

  return {
    use (next) {
      phrases = next || {}
      for (const entry of texts) {
        // Code may have put the same text back as a new node (a button after "Saving…").
        if (entry.node.parentNode !== entry.element && entry.element.childNodes.length === 1) entry.node = entry.element.firstChild
        if (entry.node.nodeValue !== entry.shown) continue // it shows something else now
        entry.shown = translate(phrases, entry.english)
        if (entry.node.nodeValue !== entry.shown) entry.node.nodeValue = entry.shown
      }
      for (const entry of attributes) {
        if (entry.element.getAttribute(entry.name) !== entry.shown) continue
        entry.shown = translate(phrases, entry.english)
        entry.element.setAttribute(entry.name, entry.shown)
      }
    },
    setText (element, value) {
      const entry = byElement.get(element)
      // "Saving…" in a line that started out empty: whole sentences only, so a name can't match.
      if (!entry) { element.textContent = typeof value === 'string' && /[….!]$/.test(value) ? translate(phrases, value) : value; return }
      if (value === null || value === undefined) { element.textContent = value; return }
      entry.english = String(value); entry.shown = translate(phrases, entry.english)
      element.textContent = entry.shown
      if (element.firstChild) entry.node = element.firstChild
    }
  }
}

module.exports = { createPageText, translate }
