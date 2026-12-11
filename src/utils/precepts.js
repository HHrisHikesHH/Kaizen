/**
 * The five precepts, reviewed each night in the spirit of MN 61: look,
 * note a slip plainly in your own words, begin again. Never a number or a
 * grade on the night screens.
 *
 * Stored on the daily entry as
 *   precepts: { killing, stealing, sexual, speech, intoxicants: { kept, note? } }
 * The field is absent until the person passes the tend screen, so older
 * entries read as "not recorded", never as "kept".
 */

export const PRECEPTS = [
  { key: 'killing', label: 'Killing', full: 'Abstain from killing' },
  { key: 'stealing', label: 'Stealing', full: 'Abstain from stealing' },
  { key: 'sexual', label: 'Sexual misconduct', full: 'Abstain from sexual misconduct' },
  { key: 'speech', label: 'False speech', full: 'Abstain from false speech' },
  { key: 'intoxicants', label: 'Intoxicants', full: 'Abstain from intoxicants' },
]

export const PRECEPT_KEYS = PRECEPTS.map((p) => p.key)
export const NOTE_MAX = 500

/** Hand-written lines shown after a slip. No AI, no judgement. */
export const COMPASSION_LINES = [
  'Noticed is the first step. Begin again tomorrow.',
  'Seeing it clearly is the practice. Rest now.',
  'Speak to yourself as you would to a friend who slipped.',
  'One slip does not undo the path. Tomorrow you begin again.',
  'Everyone stumbles. What matters is the next step.',
  'You looked honestly. That is already a kind of restraint.',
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

/** Toggle a precept: kept → slipped (note optional), slipped → kept (note dropped). */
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

/** Deterministic line for a night: same day and slip give the same words. */
export function compassionLine(dayOfYear, key = '') {
  const offset = Math.max(0, PRECEPT_KEYS.indexOf(key))
  return COMPASSION_LINES[(Math.abs(dayOfYear) + offset) % COMPASSION_LINES.length]
}
