/**
 * Sunday export: the week's nights (Monday to Saturday) gathered from the
 * daily files, stripped of personal details, and wrapped in a strict prompt
 * that asks an AI for one JSON object and nothing else.
 *
 * Nothing here talks to a network. The person copies the text themselves.
 */

import { readDailyEntry } from '../dailyEntry'
import { readWeekPlan } from '../weekPlanStore'
import { getDatesForWeek, toDateString } from '../dateHelpers'
import { questionBank } from '../nightQuestions'
import { redactText, knownNames } from './redact'
import { normalisePrecepts } from '../precepts'
import { normalisePeople, validBedtime, parseMinutes } from '../entryFields'

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const FULL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const TEND_KEYS = [
  { key: 'eating', label: 'Nourishment' },
  { key: 'movement', label: 'Movement' },
  { key: 'reading', label: 'Reading' },
  { key: 'meditation', label: 'Stillness' },
]

export function weekId(year, week) {
  return `${year}-W${String(week).padStart(2, '0')}`
}

const str = (v) => (typeof v === 'string' ? v.trim() : '')

/** Plain, unredacted view of one night. Exported for tests. */
export function nightFromEntry(day, entry, intentions = []) {
  const logged = !!entry?.sessionComplete
  const tend = {}
  TEND_KEYS.forEach(({ key }) => { tend[key] = !!entry?.habits?.[key]?.logged })
  const tomorrow = entry?.tomorrow || {}
  const people = normalisePeople(entry?.people)
  return {
    day,
    logged,
    minimal: logged && !!entry?.minimal,
    mood: str(entry?.mood),
    tend,
    threeGood: Array.isArray(entry?.threeGood) ? entry.threeGood.map(str).filter(Boolean) : [],
    question: str(entry?.journal?.prompt),
    reflection: str(entry?.journal?.entry),
    oneThing: str(tomorrow.thing),
    ifThen: str(tomorrow.ifCue) && str(tomorrow.thenAction)
      ? `If ${str(tomorrow.ifCue)}, then ${str(tomorrow.thenAction)}`
      : '',
    // Added with the precepts, people line and Tend additions. Absent = not recorded.
    precepts: normalisePrecepts(entry?.precepts),
    minutesSat: entry?.habits?.meditation?.logged ? parseMinutes(entry.habits.meditation.minutes) : 0,
    section: str(entry?.habits?.reading?.section),
    strength: entry?.strength === true,
    bedtime: validBedtime(entry?.bedtime),
    helped: str(people.helped),
    phoneAway: people.phoneAway,
    withName: str(people.with), // local only
    preceptNotes: Object.values(normalisePrecepts(entry?.precepts) || {}).map((p) => str(p.note)).filter(Boolean), // local only
    intentions: (intentions || [])
      .filter((i) => str(i?.text))
      .map((i) => ({ text: str(i.text), done: !!i.complete })),
  }
}

/** Read Monday–Saturday of an ISO week. */
export async function collectWeek(year, week, handle) {
  const dates = getDatesForWeek(year, week)
  const [entries, plan] = await Promise.all([
    Promise.all(dates.map((d) => readDailyEntry(handle, toDateString(d)))),
    readWeekPlan(handle, year, week).catch(() => null),
  ])
  return {
    id: weekId(year, week),
    year,
    week,
    nights: DAYS.map((day, i) => nightFromEntry(day, entries[i], plan?.intentions?.[FULL_DAYS[i]])),
  }
}

/** Every free-text string in the week, for the possible-names scan. */
export function weekTexts(collected) {
  return collected.nights.flatMap((n) => [
    n.mood, ...n.threeGood, n.reflection, n.oneThing, n.ifThen, ...n.intentions.map((i) => i.text),
  ]).filter(Boolean)
}

/**
 * The redacted payload that leaves the device, plus what was hidden.
 * `oneThingDone` maps the day a one-thing was set to true/false/undefined
 * (the person answers on the review screen; the thing set on Monday is for Tuesday).
 */
/** Names typed in local-only fields; hidden automatically in the export. */
export function weekKnownNames(collected) {
  const nights = collected.nights.filter((n) => n.logged)
  return knownNames({
    nameFields: nights.flatMap((n) => [n.withName, n.helped]),
    otherTexts: nights.flatMap((n) => n.preceptNotes || []),
  })
}

export function buildExport(collected, { hideWords = [], oneThingDone = {} } = {}) {
  const totals = { email: 0, link: 0, handle: 0, number: 0, name: 0 }
  const allHidden = [...hideWords, ...weekKnownNames(collected)]
  const clean = (t) => {
    const r = redactText(t, allHidden)
    Object.keys(totals).forEach((k) => { totals[k] += r.counts[k] })
    return r.text
  }
  const nights = collected.nights.map((n) => {
    if (!n.logged) return { day: n.day, logged: false }
    const out = {
      day: n.day,
      logged: true,
      ...(n.minimal ? { minimal: true } : {}),
      mood: n.mood ? clean(n.mood) : '',
      tended: TEND_KEYS.filter(({ key }) => n.tend[key]).map(({ label }) => label),
      threeGood: n.threeGood.map(clean),
      question: n.question,
      reflection: n.reflection ? clean(n.reflection) : '',
    }
    if (n.oneThing) {
      out.oneThingForNextDay = clean(n.oneThing)
      if (n.ifThen) out.ifThen = clean(n.ifThen)
      if (typeof oneThingDone[n.day] === 'boolean') out.oneThingDone = oneThingDone[n.day]
    }
    // Counts and flags only: training notes, who was helped and who with never leave the device.
    if (n.precepts) out.preceptsToReturnTo = Object.values(n.precepts).filter((p) => !p.kept).length
    if (n.minutesSat) out.minutesSat = n.minutesSat
    if (n.section) out.readSomething = true
    if (n.strength) out.strength = true
    if (n.bedtime) out.bedtime = n.bedtime
    if (n.helped) out.helpedSomeone = true
    if (typeof n.phoneAway === 'boolean') out.phoneAwayTime = n.phoneAway
    if (n.intentions.length) out.intentions = n.intentions.map((i) => ({ text: clean(i.text), done: i.done }))
    return out
  })
  return { payload: { week: collected.id, nights }, hidden: totals }
}

export const MAX_THEMES = 5
export const MAX_PATTERNS = 3
export const MAX_GAPS = 3
export const MAX_QUESTIONS = 3
export const LABEL_MAX = 40
export const LINE_MAX = 200

/** The full text the person copies to their AI. */
export function buildPrompt(payload) {
  const bank = questionBank().map((q) => `${q.id}: ${q.text}`).join('\n')
  return [
    'KAIZEN WEEK DOCUMENT REQUEST',
    '',
    'You are formatting one week of a private night-journal for an app. The app reads your reply; a person will not.',
    '',
    'Reply with ONE JSON object and nothing else.',
    '- No greeting, explanation, markdown or code fence.',
    '- Do not ask questions and do not offer to continue. There will be no follow-up.',
    '- Describe; do not judge. No advice, diagnosis, therapy language, praise or blame.',
    '- Use only the data below. If there is too little, return empty arrays.',
    '- A night with "logged": false was not logged. Do not guess why.',
    '- A night with "minimal": true was a short close chosen by the person (mood and one good thing). It is a complete night. Do not treat its empty fields as missed.',
    '- Placeholders like [name], [email] and [number] hide personal details. Keep them as they are; never guess what they hide.',
    '- If the data describes a risk of harm to the person or anyone else, make the first "gaps" entry: "Some of this week sounded hard. Please reach out to someone you trust, a doctor, or a local crisis line."',
    '',
    'JSON shape (all keys required):',
    '{',
    `  "kaizen": "week-doc",`,
    '  "version": 1,',
    `  "week": "${payload.week}",`,
    `  "themes": [{ "label": "short phrase, max ${LABEL_MAX} characters", "days": ["Mon"] }],`,
    `  "patterns": ["one plain sentence, max ${LINE_MAX} characters"],`,
    `  "gaps": ["one plain sentence, max ${LINE_MAX} characters"],`,
    '  "questionIds": ["id from the list below"]',
    '}',
    `- themes: up to ${MAX_THEMES} things that recur in "threeGood" and "reflection"; "days" lists where each appears (Mon to Sat).`,
    `- patterns: up to ${MAX_PATTERNS} links between mood, "tended", the one thing for the next day and intentions.`,
    `- gaps: up to ${MAX_GAPS} things intended but missed, stated neutrally.`,
    '- Optional per-night fields: preceptsToReturnTo (0-5, trainings the person chose to return to), minutesSat, readSomething, strength, bedtime (24h), helpedSomeone, phoneAwayTime. Missing means not recorded, not "no". Never grade or total them as a score.',
    `- questionIds: 1 to ${MAX_QUESTIONS} ids from the list below that fit next week best. Use ids only, never write new questions.`,
    '',
    'QUESTION LIST',
    bank,
    '',
    'WEEK DATA',
    JSON.stringify(payload, null, 1),
  ].join('\n')
}

/** Figures the app draws itself, from local data only. */
export function weekStats(collected, oneThingDone = {}) {
  const nights = collected.nights
  const oneThings = nights.slice(0, 5)
    .map((n, i) => ({ setOn: n.day, forDay: DAYS[i + 1], thing: n.oneThing, done: oneThingDone[n.day] }))
    .filter((t) => t.thing)
  const tend = TEND_KEYS.map(({ key, label }) => ({
    key,
    label,
    days: nights.map((n) => n.logged && n.tend[key]),
  }))
  return {
    nightsLogged: nights.filter((n) => n.logged).length,
    shortNights: nights.filter((n) => n.minimal).length,
    moods: nights.map((n) => ({ day: n.day, logged: n.logged, minimal: !!n.minimal, mood: n.logged ? n.mood : '' })),
    tend,
    oneThings,
    oneThingsDone: oneThings.filter((t) => t.done === true).length,
    oneThingsAnswered: oneThings.filter((t) => typeof t.done === 'boolean').length,
  }
}
