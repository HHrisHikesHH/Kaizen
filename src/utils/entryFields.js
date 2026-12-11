/**
 * Optional night fields added with the people line and Tend additions.
 * All are optional; absent means "not recorded". Readers should go through
 * these helpers so hand-edited or older files never throw.
 *
 *   habits.meditation.minutes  number   minutes sat (existing field, reused)
 *   habits.reading.section     string   what was read, e.g. "MN 61" or "ch. 3"
 *   strength                   boolean  a strength session today (true only when tapped)
 *   bedtime                    "HH:MM"  local 24-hour time
 *   people: {
 *     helped     string          "Who did you help today?" (free text, may hold names)
 *     phoneAway  boolean | null  time with someone, phone away
 *     with       string          optional name
 *   }
 */

export const MINUTES_MAX = 600
export const LINE_MAX = 120

/** Parse a minutes input: whole minutes 0–600, or 0 when empty/invalid. */
export function parseMinutes(value) {
  const n = Math.round(Number(String(value ?? '').trim()))
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.min(n, MINUTES_MAX)
}

const BEDTIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/

export function validBedtime(value) {
  return typeof value === 'string' && BEDTIME_RE.test(value) ? value : ''
}

/** Minutes after noon, so 23:30 and 00:30 average sensibly (to 00:00, not noon). */
export function bedtimeToMinutesAfterNoon(value) {
  const t = validBedtime(value)
  if (!t) return null
  const [h, m] = t.split(':').map(Number)
  return (h * 60 + m - 720 + 1440) % 1440
}

export function minutesAfterNoonToBedtime(mins) {
  if (mins == null || !Number.isFinite(mins)) return ''
  const total = (Math.round(mins) + 720) % 1440
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

const line = (v) => (typeof v === 'string' ? v.slice(0, LINE_MAX) : '')

export function normalisePeople(raw) {
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  return {
    helped: line(p.helped),
    phoneAway: typeof p.phoneAway === 'boolean' ? p.phoneAway : null,
    with: line(p.with),
  }
}
