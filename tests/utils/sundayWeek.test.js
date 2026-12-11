import { describe, it, expect } from 'vitest'
import { redactText, findPossibleNames } from '../../src/utils/sunday/redact.js'
import {
  nightFromEntry, buildExport, buildPrompt, weekStats, collectWeek, weekId, DAYS,
} from '../../src/utils/sunday/weekExport.js'
import { parseWeekDoc, extractJson } from '../../src/utils/sunday/weekDoc.js'
import { questionBank } from '../../src/utils/nightQuestions.js'
import { saveWeekDoc, getWeekDoc, countWeekDocs } from '../../src/utils/aiNotesManager.js'
import { defaultEntry, mergeEntry, writeDailyEntry } from '../../src/utils/dailyEntry.js'
import { createFakeFileSystem } from '../support/fakeFileSystem.js'
import { TZ } from '../support/time.js'

describe('redactText', () => {
  it('hides emails, links, handles and long numbers', () => {
    const { text, counts } = redactText(
      'Mail ravi.k@example.in, see https://x.co/a or www.site.org, ping @ravi_k, call +91 98450 12345, PIN 585101.'
    )
    expect(text).toBe('Mail [email], see [link] or [link] ping [handle], call [number], PIN [number].')
    expect(counts).toEqual({ email: 1, link: 2, handle: 1, number: 2, name: 0 })
  })

  it('keeps short numbers such as pages and minutes', () => {
    expect(redactText('Read 20 pages in 2026, sat 15 min').text).toBe('Read 20 pages in 2026, sat 15 min')
  })

  it('hides chosen words as whole words, any case, unicode-aware', () => {
    const { text, counts } = redactText('Asha and ASHA met Ashaben at Aland. ಅಮ್ಮ called.', ['asha', 'Aland', 'ಅಮ್ಮ'])
    expect(text).toBe('[name] and [name] met Ashaben at [name]. [name] called.')
    expect(counts.name).toBe(4)
  })
})

describe('findPossibleNames', () => {
  it('lists capitalised words mid-sentence, not sentence starts or common words', () => {
    const names = findPossibleNames(['Walked with Ravi to Kalaburagi. Then I read. Ravi laughed on Monday.'])
    expect(names).toEqual([{ word: 'Kalaburagi', count: 1 }, { word: 'Ravi', count: 1 }])
  })

  it('skips words already hidden', () => {
    expect(findPossibleNames(['Tea with Meera and Ravi'], ['meera'])).toEqual([{ word: 'Ravi', count: 1 }])
  })
})

const night = (patch) => mergeEntry(defaultEntry('2026-11-30'), { sessionComplete: true, ...patch })

describe('buildExport', () => {
  const nights = DAYS.map((day, i) => nightFromEntry(day, i === 2 ? null : night({
    mood: i === 0 ? 'heavy' : 'at peace',
    habits: { movement: { logged: i % 2 === 0, note: '' } },
    threeGood: ['Chai with Ravi', '', 'rain'],
    journal: { prompt: 'Q?', entry: 'Called 9845012345 about the farm.' },
    tomorrow: { thing: 'Prune guava', ifCue: 'it rains', thenAction: 'sort seeds' },
  })))
  const collected = { id: '2026-W49', nights }

  it('sends redacted text, unlogged nights as bare markers, and the one-thing answers', () => {
    const { payload, hidden } = buildExport(collected, { hideWords: ['Ravi'], oneThingDone: { Mon: true, Tue: false } })
    expect(payload.week).toBe('2026-W49')
    expect(payload.nights[2]).toEqual({ day: 'Wed', logged: false })
    expect(payload.nights[0]).toMatchObject({
      mood: 'heavy',
      tended: ['Movement'],
      threeGood: ['Chai with [name]', 'rain'],
      reflection: 'Called [number] about the farm.',
      oneThingForNextDay: 'Prune guava',
      ifThen: 'If it rains, then sort seeds',
      oneThingDone: true,
    })
    expect(payload.nights[1].oneThingDone).toBe(false)
    expect(payload.nights[3].oneThingDone).toBeUndefined()
    expect(hidden).toMatchObject({ name: 5, number: 5 })
    const prompt = buildPrompt(payload)
    expect(prompt).not.toMatch(/Ravi|9845012345/)
    expect(prompt).toContain('"week": "2026-W49"')
    expect(prompt).toContain('heavy-0: ')
  })

  it('stats count only answered one-things and never Saturday’s (it is for Sunday)', () => {
    const s = weekStats(collected, { Mon: true, Tue: false, Sat: true })
    expect(s.nightsLogged).toBe(5)
    expect(s.oneThings.map((t) => t.setOn)).toEqual(['Mon', 'Tue', 'Thu', 'Fri'])
    expect(s.oneThingsDone).toBe(1)
    expect(s.oneThingsAnswered).toBe(2)
    expect(s.tend.find((t) => t.key === 'movement').days).toEqual([true, false, false, false, true, false])
  })
})

describe(`collectWeek (TZ=${TZ})`, () => {
  it('reads Monday–Saturday of the ISO week from the folder', async () => {
    const fs = createFakeFileSystem()
    await writeDailyEntry(fs.root, mergeEntry(defaultEntry('2026-11-30'), { sessionComplete: true, mood: 'grateful' }))
    await writeDailyEntry(fs.root, mergeEntry(defaultEntry('2026-12-05'), { sessionComplete: true, mood: 'heavy' }))
    const w = await collectWeek(2026, 49, fs.root)
    expect(w.id).toBe(weekId(2026, 49))
    expect(w.nights.map((n) => n.logged)).toEqual([true, false, false, false, false, true])
    expect(w.nights[5].mood).toBe('heavy')
  })
})

describe('parseWeekDoc', () => {
  const good = {
    kaizen: 'week-doc', version: 1, week: '2026-W49',
    themes: [{ label: 'Time outdoors', days: ['Mon', 'Fri', 'Sun', 'nope'] }],
    patterns: ['Calmer nights followed days with movement.'],
    gaps: ['Reading slipped after Wednesday.'],
    questionIds: ['heavy-0', 'made-up', 'heavy-0'],
  }

  it('accepts a fenced reply with chatter and keeps only valid parts', () => {
    const r = parseWeekDoc(`Sure!\n\`\`\`json\n${JSON.stringify({ ...good, extra: '<img onerror=x>' })}\n\`\`\`\nAnything else?`, '2026-W49')
    expect(r.error).toBeUndefined()
    expect(r.doc.themes).toEqual([{ label: 'Time outdoors', days: ['Mon', 'Fri'] }])
    expect(r.doc.questions).toEqual([{ id: 'heavy-0', mood: 'heavy', text: questionBank()[0].text }])
    expect(r.doc).not.toHaveProperty('extra')
    expect(r.warnings.length).toBe(2)
  })

  it('refuses another week, a wrong format, bad JSON and oversized input', () => {
    expect(parseWeekDoc(JSON.stringify({ ...good, week: '2026-W48' }), '2026-W49').error).toMatch(/W48/)
    expect(parseWeekDoc(JSON.stringify({ ...good, kaizen: 'x' }), '2026-W49').error).toMatch(/isn’t a Kaizen/)
    expect(parseWeekDoc('{ "kaizen": ', '2026-W49').error).toMatch(/No document|valid JSON/)
    expect(parseWeekDoc('{' + 'a'.repeat(30000) + '}', '2026-W49').error).toMatch(/longer/)
    expect(parseWeekDoc('', '2026-W49').error).toBeTruthy()
  })

  it('caps counts and lengths and strips control and bidi characters', () => {
    const r = parseWeekDoc(JSON.stringify({
      ...good,
      themes: Array.from({ length: 9 }, (_, i) => ({ label: `T${i}‮` + 'x'.repeat(80), days: [] })),
      patterns: ['a'.repeat(500), 5, null],
    }), '2026-W49')
    expect(r.doc.themes).toHaveLength(5)
    expect(r.doc.themes[0].label.length).toBe(40)
    expect(r.doc.themes[0].label).not.toMatch(/‮/)
    expect(r.doc.patterns).toHaveLength(1)
    expect(r.doc.patterns[0].length).toBe(200)
  })

  it('extractJson returns null when there is no object', () => {
    expect(extractJson('no braces here')).toBeNull()
  })
})

describe('week document storage', () => {
  it('saves, reads and counts docs without touching -notes files', async () => {
    const fs = createFakeFileSystem()
    fs.seed('AI_notes/week-48-2026-notes.json', { userFacingReflection: 'old' })
    expect(await countWeekDocs(fs.root)).toBe(0)
    expect(await saveWeekDoc({ week: '2026-W49' }, 2026, 49, fs.root)).toBe(true)
    expect(await getWeekDoc(2026, 49, fs.root)).toEqual({ week: '2026-W49' })
    expect(await countWeekDocs(fs.root)).toBe(1)
  })
})

describe('let today pass (minimal nights)', () => {
  const full = night({ mood: 'at peace', threeGood: ['tea', '', ''] })
  const short = night({ mood: 'heavy', minimal: true, threeGood: ['slept early', '', ''] })

  it('a minimal night is logged and marked minimal; old entries without the field are not', () => {
    expect(nightFromEntry('Mon', short)).toMatchObject({ logged: true, minimal: true, threeGood: ['slept early'] })
    const old = { ...full }
    delete old.minimal
    expect(nightFromEntry('Tue', old)).toMatchObject({ logged: true, minimal: false })
  })

  it('an unfinished minimal night does not count', () => {
    expect(nightFromEntry('Mon', { ...short, sessionComplete: false })).toMatchObject({ logged: false, minimal: false })
  })

  it('counts as a full night in the stats and is flagged for the AI', () => {
    const collected = { id: '2026-W49', nights: DAYS.map((d, i) => nightFromEntry(d, i < 2 ? short : i < 4 ? full : null)) }
    const s = weekStats(collected)
    expect(s.nightsLogged).toBe(4)
    expect(s.shortNights).toBe(2)
    const { payload } = buildExport(collected)
    expect(payload.nights[0]).toMatchObject({ logged: true, minimal: true })
    expect(payload.nights[2].minimal).toBeUndefined()
    expect(buildPrompt(payload)).toContain('"minimal": true was a short close')
  })
})
