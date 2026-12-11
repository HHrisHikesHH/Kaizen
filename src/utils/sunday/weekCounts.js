/**
 * Sunday's weekly counts, computed on the device from the nights collected
 * by weekExport.collectWeek. Counts are shown neutrally: no scores, no
 * percentages, no targets. Free text (training notes, who was helped) is
 * shown back to the person as text and never leaves the device.
 */

import { readDailyEntry } from '../dailyEntry'
import { addLocalDays, parseLocalDateKey, toLocalDateKey } from '../dateHelpers'
import { PRECEPTS, normalisePrecepts } from '../precepts'
import { bedtimeToMinutesAfterNoon, minutesAfterNoonToBedtime } from '../entryFields'

export const HEAVY_THRESHOLD = 3
export const HEAVY_WINDOW = 7
export const HEAVY_LINE =
  'It’s been a heavy week. Consider talking to someone you trust, or call Tele-MANAS at 14416 (free, 24 hours).'

export function weekCounts(collected) {
  const nights = collected.nights.filter((n) => n.logged)

  const byKey = Object.fromEntries(PRECEPTS.map(({ key }) => [key, { kept: 0, toReturnTo: 0 }]))
  const notes = []
  let recorded = 0
  nights.forEach((n) => {
    const p = normalisePrecepts(n.precepts)
    if (!p) return
    recorded += 1
    PRECEPTS.forEach(({ key, label }) => {
      if (p[key].kept) byKey[key].kept += 1
      else {
        byKey[key].toReturnTo += 1
        if (p[key].note?.trim()) notes.push({ day: n.day, label, note: p[key].note.trim() })
      }
    })
  })
  const kept = Object.values(byKey).reduce((a, v) => a + v.kept, 0)
  const toReturnTo = Object.values(byKey).reduce((a, v) => a + v.toReturnTo, 0)

  const bedtimes = nights.map((n) => bedtimeToMinutesAfterNoon(n.bedtime)).filter((m) => m != null)
  const avg = bedtimes.length ? bedtimes.reduce((a, b) => a + b, 0) / bedtimes.length : null

  return {
    precepts: { recorded, kept, toReturnTo, byKey, notes },
    minutesSat: nights.reduce((a, n) => a + (n.minutesSat || 0), 0),
    sections: nights.filter((n) => n.section).map((n) => ({ day: n.day, text: n.section })),
    helped: nights.filter((n) => n.helped).map((n) => ({ day: n.day, text: n.helped })),
    phoneAway: nights.filter((n) => n.phoneAway === true).length,
    strength: nights.filter((n) => n.strength).length,
    bedtime: { average: minutesAfterNoonToBedtime(avg), recorded: bedtimes.length },
  }
}

/** How many of these entries were closed nights with the mood "heavy". */
export function countHeavy(entries) {
  return (entries || []).filter((e) => e?.sessionComplete && e.mood === 'heavy').length
}

export function isHeavyWeek(entries, threshold = HEAVY_THRESHOLD) {
  return countHeavy(entries) >= threshold
}

/** Entries for the `days` local dates ending on `todayKey` (inclusive). */
export async function readRecentEntries(handle, todayKey, days = HEAVY_WINDOW) {
  const today = parseLocalDateKey(todayKey)
  const keys = Array.from({ length: days }, (_, i) => toLocalDateKey(addLocalDays(today, -i)))
  return Promise.all(keys.map((k) => readDailyEntry(handle, k).catch(() => null)))
}
