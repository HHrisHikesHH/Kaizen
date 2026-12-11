/**
 * Remove personal details from text before it leaves the device.
 *
 * Automatic: emails, links, @handles, phone-like and other long numbers.
 * By the person: words they choose to hide (names, places), matched as whole
 * words, case-insensitive. Pattern matching can't find every name, so the
 * Sunday review step also lists capitalised words as "possible names" for the
 * person to tap. That list is a prompt, not a guarantee.
 */

const RULES = [
  { kind: 'email', token: '[email]', re: /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu },
  { kind: 'link', token: '[link]', re: /\b(?:https?:\/\/|www\.)\S+/giu },
  { kind: 'handle', token: '[handle]', re: /(^|[^\p{L}\p{N}_])@[\p{L}\p{N}_.]{2,}/gu, keepPrefix: true },
  // 5+ digits, optionally broken by spaces, dots or dashes (phones, IDs, card or account numbers).
  { kind: 'number', token: '[number]', re: /\+?\d(?:[\s.-]?\d){4,}/gu },
]

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Clean a list of words to hide: trimmed, non-empty, unique (case-insensitive), longest first. */
export function normaliseHideWords(words) {
  const seen = new Set()
  const out = []
  for (const w of words || []) {
    const t = String(w || '').trim()
    if (!t) continue
    const k = t.toLowerCase()
    if (seen.has(k)) continue
    seen.add(k)
    out.push(t)
  }
  return out.sort((a, b) => b.length - a.length)
}

/**
 * Returns { text, counts } where counts tallies replacements by kind
 * (email, link, handle, number, name).
 */
export function redactText(input, hideWords = []) {
  let text = String(input ?? '')
  const counts = { email: 0, link: 0, handle: 0, number: 0, name: 0 }
  for (const rule of RULES) {
    text = text.replace(rule.re, (m, prefix) => {
      counts[rule.kind] += 1
      return rule.keepPrefix ? `${prefix}${rule.token}` : rule.token
    })
  }
  for (const word of normaliseHideWords(hideWords)) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(word)}(?![\\p{L}\\p{N}])`, 'giu')
    text = text.replace(re, () => {
      counts.name += 1
      return '[name]'
    })
  }
  return { text, counts }
}

const NOT_NAMES = new Set(
  (
    'I Im Ive Id Ill A An The This That These Those It Its My Me We Our You Your He She They Them His Her Their ' +
    'Monday Tuesday Wednesday Thursday Friday Saturday Sunday Today Tomorrow Yesterday Tonight Morning Evening Night ' +
    'January February March April May June July August September October November December ' +
    'OK Okay Yes No Not And But Or So If Then When What Why How Who Where Which After Before Also Just Still ' +
    'God Buddha Dhamma Dharma Sangha Kaizen AI Claude'
  ).split(' ')
)

/**
 * Capitalised words that are not at the start of a sentence and not common
 * words: likely names or places. Returns [{ word, count }] by count, then
 * alphabetically, excluding words already hidden.
 */
export function findPossibleNames(texts, alreadyHidden = []) {
  const hidden = new Set(normaliseHideWords(alreadyHidden).map((w) => w.toLowerCase()))
  const counts = new Map()
  for (const raw of texts || []) {
    const sentences = String(raw || '').split(/(?<=[.!?\n])\s+/u)
    for (const s of sentences) {
      const words = s.match(/[\p{L}][\p{L}'’-]*/gu) || []
      words.forEach((w, i) => {
        if (i === 0) return
        const clean = w.replace(/['’]s$/u, '')
        if (clean.length < 2) return
        if (!/^\p{Lu}/u.test(clean)) return
        if (NOT_NAMES.has(clean.replace(/['’-]/gu, ''))) return
        if (hidden.has(clean.toLowerCase())) return
        counts.set(clean, (counts.get(clean) || 0) + 1)
      })
    }
  }
  return [...counts.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
}

/**
 * Names the person has already told us about in fields that never leave the
 * device ("With whom?", "Who did you help?", training notes). Every
 * capitalised word in `nameFields` counts (they are about people); in
 * `otherTexts` only capitalised words after the first of a sentence count.
 * These are hidden automatically in the export, wherever they appear.
 */
export function knownNames({ nameFields = [], otherTexts = [] } = {}) {
  const out = new Set()
  const add = (w) => {
    const clean = w.replace(/['’]s$/u, '')
    if (clean.length < 2 || !/^\p{Lu}/u.test(clean)) return
    if (NOT_NAMES.has(clean.replace(/['’-]/gu, ''))) return
    out.add(clean)
  }
  for (const t of nameFields) (String(t || '').match(/[\p{L}][\p{L}'’-]*/gu) || []).forEach(add)
  for (const raw of otherTexts) {
    for (const s of String(raw || '').split(/(?<=[.!?\n])\s+/u)) {
      ;(s.match(/[\p{L}][\p{L}'’-]*/gu) || []).forEach((w, i) => { if (i > 0) add(w) })
    }
  }
  return normaliseHideWords([...out])
}
