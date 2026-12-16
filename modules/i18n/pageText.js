'use strict'
// Translates the fixed text of index.html by its English wording, so a label needs no data-i18n
// tag: add it to the phrase files (modules/i18n/phrases/<language>.json) and it works.
// Only text that was in the page from the start is touched. Anything filled in later (player
// names, worlds, messages) stays as it is, except status lines written through setText() into
// an element that started out with fixed text ("Stopped"), or that are a known sentence
// ("Saving…"). Runs in the page.
//
// A sentence broken up by bold text, links or code is one phrase with numbered gaps, because word
// order differs: "Paste your {1} code and click {2}". The pieces themselves are looked up separately.

const SKIP = 'script,style,svg,code,kbd,pre,textarea,[data-i18n],.lbl,[data-no-i18n]'
const INLINE = /^(A|B|CODE|EM|I|KBD|SMALL|SPAN|STRONG|U)$/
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

// The sentences of an element: text and inline pieces side by side, up to a line break or control.
function sentencesOf (parent) {
  const found = []; let nodes = []
  const end = () => {
    if (nodes.some(n => n.nodeType === 1) && nodes.some(n => n.nodeType === 3 && hasWord(n.nodeValue))) {
      let gap = 0
      const raw = nodes.map(n => n.nodeType === 3 ? n.nodeValue : `{${++gap}}`).join('')
      found.push({ parent, nodes, now: nodes, key: raw.replace(/\s+/g, ' ').trim(), before: /^\s*/.exec(raw)[0], after: /\s*$/.exec(raw)[0] })
    }
    nodes = []
  }
  for (const node of parent.childNodes) {
    if (node.nodeType === 8) continue
    if (node.nodeType === 3 || (node.nodeType === 1 && INLINE.test(node.tagName) && !node.querySelector('input,select,button,textarea'))) nodes.push(node)
    else end()
  }
  end()
  return found
}

function createPageText (root) {
  const texts = []; const attributes = []; const byElement = new Map(); const sentences = []
  const status = new Map() // element -> the status text code last put there
  const said = new Map() // translated status text -> its English wording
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
  for (const element of root.querySelectorAll('*')) if (element.childNodes.length > 1 && !element.closest(SKIP)) sentences.push(...sentencesOf(element))
  for (const name of ATTRIBUTES) {
    for (const element of root.querySelectorAll(`[${name}]`)) {
      const english = element.getAttribute(name)
      if (hasWord(english) && !element.closest('[data-i18n-ph],[data-no-i18n]')) attributes.push({ element, name, english, shown: english })
    }
  }

  function arrange (sentence) {
    const { parent, nodes, now } = sentence
    if (now.some(n => n.parentNode !== parent)) return // code has replaced it
    let next = nodes
    if (has(phrases, sentence.key)) {
      const pieces = nodes.filter(n => n.nodeType === 1)
      next = (sentence.before + phrases[sentence.key] + sentence.after).split(/\{(\d+)\}/)
        .map((part, i) => i % 2 ? pieces[part - 1] : part && root.ownerDocument.createTextNode(part)).filter(Boolean)
    }
    if (next === now) return
    const place = root.ownerDocument.createTextNode('')
    parent.insertBefore(place, now[0])
    for (const n of now) n.remove()
    for (const n of next) parent.insertBefore(n, place)
    place.remove()
    sentence.now = next
  }

  return {
    use (next) {
      phrases = next || {}
      sentences.forEach(arrange)
      for (const entry of texts) {
        // Code may have put the same text back as a new node (a button after "Saving…").
        if (entry.node.parentNode !== entry.element && entry.element.childNodes.length === 1) entry.node = entry.element.firstChild
        if (entry.node.nodeValue !== entry.shown) continue // it shows something else now
        entry.shown = translate(phrases, entry.english)
        if (entry.node.nodeValue !== entry.shown) entry.node.nodeValue = entry.shown
      }
      for (const [element, entry] of status) {
        if (element.textContent !== entry.shown) { status.delete(element); continue }
        entry.shown = element.textContent = translate(phrases, entry.english)
      }
      for (const entry of attributes) {
        if (entry.element.getAttribute(entry.name) !== entry.shown) continue
        entry.shown = translate(phrases, entry.english)
        entry.element.setAttribute(entry.name, entry.shown)
      }
    },
    // For fixed wording that code puts in the page: tl('Copied ✓').
    say (english) {
      const shown = translate(phrases, english)
      said.set(shown, english)
      return shown
    },
    setText (element, value) {
      const entry = byElement.get(element)
      // "Saving…" in a line that started out empty: whole sentences only, so a name can't match.
      if (!entry) {
        const english = said.get(value) ?? value
        const shown = typeof value === 'string' && (english !== value || /[….!]$/.test(value)) ? translate(phrases, english) : value
        element.textContent = shown
        if (shown !== value || said.has(value)) status.set(element, { english, shown }); else status.delete(element)
        return
      }
      if (value === null || value === undefined) { element.textContent = value; return }
      entry.english = said.get(value) ?? String(value); entry.shown = translate(phrases, entry.english)
      element.textContent = entry.shown
      if (element.firstChild) entry.node = element.firstChild
    }
  }
}

module.exports = { createPageText, translate }
