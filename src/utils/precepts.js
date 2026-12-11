/**
 * The five trainings, reviewed each night in the spirit of MN 61: look,
 * note anything to return to plainly in your own words, begin again.
 * Never a number or a grade on the night screens.
 *
 * Stored on the daily entry as
 *   precepts: { life, giving, relationships, speech, clarity: { kept, note? } }
 * The field is absent until the person passes the tend screen, so older
 * entries read as "not recorded", never as "kept".
 */

export const PRECEPTS = [
  { key: 'life', label: 'Protecting life', full: 'Protect life; be kind to living beings' },
  { key: 'giving', label: 'Generosity', full: 'Take only what is freely given; be generous' },
  { key: 'relationships', label: 'Respectful relationships', full: 'Keep relationships respectful and caring' },
  { key: 'speech', label: 'Truthful speech', full: 'Speak truthfully and kindly' },
  { key: 'clarity', label: 'Clear mind', full: 'Keep the mind clear' },
]

export const PRECEPT_KEYS = PRECEPTS.map((p) => p.key)
export const NOTE_MAX = 500

/** Hand-written lines shown after a training is marked to return to. Warm, short, no AI. */
export const COMPASSION_LINES = [
  'Noticing is the first step. Begin again tomorrow.',
  'Tomorrow is a fresh start.',
  'Seeing it clearly is the practice. Rest now.',
  'Speak to yourself as you would to a good friend.',
  'Every day is a new beginning.',
  'You looked honestly. That is real care.',
]

export function defaultPrecepts() {
  return Object.fromEntries(PRECEPT_KEYS.map((k) => [k, { kept: true }]))
}

/**
 * Clean whatever is stored (possibly hand-edited or from an older version).
 * Returns null when nothing was recorded.
 */
export function normalisePrecepts(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const out = {}
  let any = false
  for (const k of PRECEPT_KEYS) {
    const v = raw[k]
    if (!v || typeof v !== 'object') {
      out[k] = { kept: true }
      continue
    }
    any = true
    const kept = v.kept !== false
    const note = typeof v.note === 'string' ? v.note.slice(0, NOTE_MAX) : ''
    out[k] = !kept && note.trim() ? { kept, note } : { kept }
  }
  return any ? out : null
}

/** Toggle a precept: kept → to return to (note optional), and back (note dropped). */
export function togglePrecept(precepts, key) {
  const base = normalisePrecepts(precepts) || defaultPrecepts()
  const cur = base[key]
  return { ...base, [key]: cur.kept ? { kept: false } : { kept: true } }
}

export function setPreceptNote(precepts, key, note) {
  const base = normalisePrecepts(precepts) || defaultPrecepts()
  const text = String(note ?? '').slice(0, NOTE_MAX)
  return { ...base, [key]: text ? { kept: false, note: text } : { kept: false } }
}

/** Deterministic line for a night: same day and training give the same words. */
export function compassionLine(dayOfYear, key = '') {
  const offset = Math.max(0, PRECEPT_KEYS.indexOf(key))
  return COMPASSION_LINES[(Math.abs(dayOfYear) + offset) % COMPASSION_LINES.length]
}
