/**
 * Read-only view model for a weekly summary saved by an earlier version under
 * a neighbouring year's folder (see src/utils/weekFileCompat.js).
 *
 * A legacy summary's day data was computed for the week its *path* names,
 * not for the week it is shown beside (docs/date-handling.md). So the view
 * describes the summary by what the file itself says it covers (its stored
 * dateRange, or its path) and never relabels its days as this week's.
 *
 * Only plain facts are shown: days closed, each day's mood and closing word,
 * and how many reflections were written. Scores and "missed" days are left
 * out (product foundation, principles 2 and 10).
 */

const SUMMARY_DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

function text(value) {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

function count(value) {
  return Number.isInteger(value) && value >= 0 ? value : null
}

function list(value) {
  return Array.isArray(value) ? value : []
}

/**
 * @param {{ path: string, state: 'ok' | 'unreadable', data?: any, year?: number, week?: number }} rec
 *   One entry of resolveWeekRecords(..., 'summary', ...).legacy
 * @returns {{
 *   path: string,
 *   readable: boolean,
 *   covers: string,
 *   daysClosed: number | null,
 *   days: { day: string, mood: string, closingWord: string }[],
 *   reflectionsWritten: number | null,
 * }}
 */
export function describeLegacySummary(rec) {
  const path = text(rec?.path)
  const data = rec?.state === 'ok' && rec.data && typeof rec.data === 'object' && !Array.isArray(rec.data) ? rec.data : null

  const pathWeek = Number.isInteger(rec?.week) && Number.isInteger(rec?.year) ? `week ${rec.week} of ${rec.year}` : path
  if (!data) {
    return { path, readable: false, covers: pathWeek, daysClosed: null, days: [], reflectionsWritten: null }
  }

  const covers = text(data.dateRange) || pathWeek

  const moods = list(data.moodSequence)
  const words = list(data.closingWords)
  const length = Math.min(Math.max(moods.length, words.length), SUMMARY_DAY_NAMES.length)
  const days = []
  for (let i = 0; i < length; i++) {
    const mood = text(moods[i])
    const closingWord = text(words[i])
    if (mood || closingWord) days.push({ day: SUMMARY_DAY_NAMES[i], mood, closingWord })
  }

  const journals = Array.isArray(data.journalEntries) ? data.journalEntries.length : null

  return {
    path,
    readable: true,
    covers,
    daysClosed: count(data.daysLogged),
    days,
    reflectionsWritten: journals,
  }
}
