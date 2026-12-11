import { describe, it, expect } from 'vitest'
import { nightFromEntry, buildExport, buildPrompt, DAYS } from '../../src/utils/sunday/weekExport.js'
import { parseWeekDoc } from '../../src/utils/sunday/weekDoc.js'
import {
  weekCounts, countHeavy, isHeavyWeek, readRecentEntries, HEAVY_LINE, HEAVY_THRESHOLD,
} from '../../src/utils/sunday/weekCounts.js'
import { defaultEntry, mergeEntry, writeDailyEntry } from '../../src/utils/dailyEntry.js'
import { createFakeFileSystem } from '../support/fakeFileSystem.js'

const closed = (date, patch = {}) => ({ ...mergeEntry(defaultEntry(date), { sessionComplete: true }), ...patch })

const rich = closed('2026-11-30', {
  mood: 'at peace',
  habits: { ...defaultEntry('2026-11-30').habits, meditation: { logged: true, minutes: 20, note: '' }, reading: { logged: true, pages: 0, note: '', section: 'MN 61' } },
  strength: true,
  bedtime: '23:30',
  people: { helped: 'Ravi with the tractor', phoneAway: true, with: 'Meera' },
  precepts: {
    life: { kept: true }, giving: { kept: true }, relationships: { kept: true },
    speech: { kept: false, note: 'Lied to Suresh about the bill' }, clarity: { kept: true },
  },
})
const plain = closed('2026-12-01', { mood: 'heavy', bedtime: '00:30', precepts: undefined })
const old = (() => { const e = closed('2026-12-02', { mood: 'unclear' }); delete e.minimal; return e })()

const collected = {
  id: '2026-W49',
  nights: DAYS.map((d, i) => nightFromEntry(d, [rich, plain, old, null, rich, null][i])),
}

describe('weekCounts', () => {
  it('counts neutrally, treating missing fields as not recorded', () => {
    const c = weekCounts(collected)
    expect(c.precepts).toMatchObject({ recorded: 2, kept: 8, toReturnTo: 2 })
    expect(c.precepts.byKey.speech).toEqual({ kept: 0, toReturnTo: 2 })
    expect(c.precepts.notes).toEqual([
      { day: 'Mon', label: 'Truthful speech', note: 'Lied to Suresh about the bill' },
      { day: 'Fri', label: 'Truthful speech', note: 'Lied to Suresh about the bill' },
    ])
    expect(c.minutesSat).toBe(40)
    expect(c.sections).toHaveLength(2)
    expect(c.helped.map((h) => h.day)).toEqual(['Mon', 'Fri'])
    expect(c.phoneAway).toBe(2)
    expect(c.strength).toBe(2)
    // 23:30, 00:30, 23:30 → 23:50
    expect(c.bedtime).toEqual({ average: '23:50', recorded: 3 })
  })

  it('an empty or all-old week gives zeros and no average, without errors', () => {
    const c = weekCounts({ nights: DAYS.map((d) => nightFromEntry(d, null)) })
    expect(c).toMatchObject({ minutesSat: 0, phoneAway: 0, strength: 0, bedtime: { average: '', recorded: 0 } })
    expect(c.precepts.recorded).toBe(0)
  })
})

describe('the export contains no names', () => {
  it('sends flags and counts only: no precept notes, no helped text, no companion name, no section text', () => {
    const { payload } = buildExport(collected)
    const prompt = buildPrompt(payload)
    for (const s of ['Ravi', 'Meera', 'Suresh', 'tractor', 'Lied', 'MN 61']) expect(prompt).not.toContain(s)
    expect(payload.nights[0]).toMatchObject({
      preceptsToReturnTo: 1, minutesSat: 20, readSomething: true, strength: true, bedtime: '23:30', helpedSomeone: true, phoneAwayTime: true,
    })
    expect(payload.nights[1].preceptsToReturnTo).toBeUndefined()
    expect(payload.nights[2]).not.toHaveProperty('helpedSomeone')
    expect(payload.nights[0]).not.toHaveProperty('preceptsSlipped')
    expect(prompt).toContain('preceptsToReturnTo')
    expect(prompt).not.toMatch(/slip|kill|steal|intoxicant/i)
  })
})

describe('heavy-week line', () => {
  const e = (mood, done = true) => ({ sessionComplete: done, mood })

  it('appears at 3 of the last 7, counting only closed "heavy" nights', () => {
    expect(HEAVY_THRESHOLD).toBe(3)
    expect(isHeavyWeek([e('heavy'), e('heavy'), e('at peace'), null])).toBe(false)
    expect(isHeavyWeek([e('heavy'), e('heavy'), e('heavy', false), e('Heavy')])).toBe(false)
    expect(isHeavyWeek([e('heavy'), e('heavy'), e('heavy')])).toBe(true)
    expect(countHeavy(undefined)).toBe(0)
  })

  it('uses the exact wording with the Tele-MANAS number', () => {
    expect(HEAVY_LINE).toBe('It’s been a heavy week. Consider talking to someone you trust, or call Tele-MANAS at 14416 (free, 24 hours).')
  })

  it('reads the 7 local days ending today', async () => {
    const fs = createFakeFileSystem()
    for (const d of ['2026-12-05', '2026-12-07', '2026-12-13']) await writeDailyEntry(fs.root, closed(d, { mood: 'heavy' }))
    await writeDailyEntry(fs.root, closed('2026-12-06', { mood: 'heavy' })) // 8 days back: outside the window
    const entries = await readRecentEntries(fs.root, '2026-12-13')
    expect(entries).toHaveLength(7)
    expect(countHeavy(entries)).toBe(2)
  })
})

describe('paste-back is untrusted', () => {
  const ok = { kaizen: 'week-doc', version: 1, week: '2026-W49', themes: [], patterns: [], gaps: [], questionIds: [] }
  it.each([
    ['empty', ''],
    ['prose with no JSON', 'Here is your week! Want to talk more?'],
    ['truncated JSON', '{"kaizen":"week-doc","version":1,'],
    ['an array', '[1,2,3]'],
    ['wrong format', JSON.stringify({ ...ok, kaizen: 'chat' })],
    ['wrong version', JSON.stringify({ ...ok, version: 2 })],
    ['another week', JSON.stringify({ ...ok, week: '2026-W48' })],
    ['far too long', 'x'.repeat(30000)],
  ])('rejects %s', (_, raw) => {
    expect(parseWeekDoc(raw, '2026-W49').error).toBeTruthy()
  })

  it('keeps markup as inert text, drops wrong types and prototype keys', () => {
    const r = parseWeekDoc(JSON.stringify({
      ...ok,
      __proto__: { polluted: true },
      themes: [{ label: '<img src=x onerror=alert(1)>', days: ['Mon', 'Sun', 7] }, 'junk', { label: 42 }],
      patterns: ['<script>alert(1)</script>', { evil: true }],
      gaps: 'not a list',
      questionIds: ['heavy-0', 'made-up', 'heavy-0'],
    }), '2026-W49')
    expect(r.error).toBeUndefined()
    expect(r.doc.themes).toEqual([{ label: '<img src=x onerror=alert(1)>', days: ['Mon'] }])
    expect(r.doc.patterns).toEqual(['<script>alert(1)</script>'])
    expect(r.doc.gaps).toEqual([])
    expect(r.doc.questions.map((q) => q.id)).toEqual(['heavy-0'])
    expect({}.polluted).toBeUndefined()
  })
})

describe('names typed in local-only fields are hidden everywhere in the export', () => {
  it('hides a companion or helped name even at the start of a journal sentence', async () => {
    const { knownNames } = await import('../../src/utils/sunday/redact.js')
    expect(knownNames({ nameFields: ['Amma', 'Ravi with the tractor'], otherTexts: ['Lied to Suresh. Today was hard.'] }))
      .toEqual(['Suresh', 'Amma', 'Ravi'])
    const e = closed('2026-11-30', {
      journal: { prompt: 'Q?', entry: 'Ravi came by. Then Suresh called. Meera laughed.' },
      people: { helped: 'Ravi with the tractor', phoneAway: true, with: 'Meera' },
      precepts: { speech: { kept: false, note: 'Lied to Suresh' } },
    })
    const c = { id: '2026-W49', nights: DAYS.map((d, i) => nightFromEntry(d, i === 0 ? e : null)) }
    const { payload, hidden } = buildExport(c)
    expect(payload.nights[0].reflection).toBe('[name] came by. Then [name] called. [name] laughed.')
    expect(hidden.name).toBe(3)
    expect(buildPrompt(payload)).not.toMatch(/Ravi|Suresh|Meera/)
  })
})

describe('short nights on Sunday', () => {
  it('weekStats marks minimal nights so charts show them as short, not missed', async () => {
    const { weekStats } = await import('../../src/utils/sunday/weekExport.js')
    const c = { id: '2026-W49', nights: DAYS.map((d, i) => nightFromEntry(d, i === 0 ? closed('2026-11-30', { minimal: true, mood: 'heavy' }) : null)) }
    expect(weekStats(c).moods[0]).toMatchObject({ logged: true, minimal: true })
    expect(weekStats(c).moods[1]).toMatchObject({ logged: false, minimal: false })
  })
})
