/**
 * AI boundaries in every context package (product foundation section 9,
 * decisions D10 and D13), and backwards compatibility of the closing formats:
 * every label a package asks the AI for is understood by its parser, and the
 * labels used before the v0.2 wording still parse to the same stored keys.
 */
import { describe, it, expect } from 'vitest'
import { AI_ROLE, MISSING_RECORDS, SAFETY_LINE } from '../../src/utils/aiBoundaries.js'
import { generateSundayPackage } from '../../src/utils/generateSundayPackage.js'
import { generateMonthlyPackage } from '../../src/utils/generateMonthlyPackage.js'
import { generateQuarterlyPackage } from '../../src/utils/generateQuarterlyPackage.js'
import { generateHalfYearPackage } from '../../src/utils/generateHalfYearPackage.js'
import { generateYearlyPackage } from '../../src/utils/generateYearlyPackage.js'
import { parseSessionNotes } from '../../src/utils/parseSessionNotes.js'
import { parseMonthlyNotes } from '../../src/utils/parseMonthlyNotes.js'
import { parseQuarterlyNotes } from '../../src/utils/parseQuarterlyNotes.js'
import { parseHalfYearNotes } from '../../src/utils/parseHalfYearNotes.js'
import { parseYearlyNotes } from '../../src/utils/parseYearlyNotes.js'
import { createFakeFileSystem } from '../support/fakeFileSystem.js'

function folder() {
  const files = {
    '2026/week-10-summary.json': {
      weekNumber: 10,
      year: 2026,
      dateRange: 'Mar 2 – Mar 7, 2026',
      daysLogged: 2,
      daysMissed: 4,
      missedDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday'],
      habitSummary: {},
      journalEntries: [],
      moodSequence: [],
      closingWords: [],
    },
  }
  for (let m = 1; m <= 12; m++) {
    files[`AI_notes/monthly-${String(m).padStart(2, '0')}-2026-notes.json`] = { month: m, year: 2026 }
  }
  for (let q = 1; q <= 4; q++) files[`AI_notes/quarterly-Q${q}-2026-notes.json`] = { quarter: q, year: 2026 }
  return createFakeFileSystem({ files }).root
}

const PACKAGES = [
  {
    name: 'Sunday',
    make: (root) => generateSundayPackage(2026, 10, root),
    parse: parseSessionNotes,
    start: '[KAIZEN SESSION NOTES — COPY THIS BACK TO YOUR APP]',
    end: '[END KAIZEN NOTES]',
  },
  {
    name: 'monthly',
    make: (root) => generateMonthlyPackage(2026, 3, root),
    parse: parseMonthlyNotes,
    start: '[KAIZEN MONTHLY NOTES — COPY THIS BACK TO YOUR APP]',
    end: '[END KAIZEN MONTHLY NOTES]',
  },
  {
    name: 'quarterly',
    make: (root) => generateQuarterlyPackage(1, 2026, root),
    parse: parseQuarterlyNotes,
    start: '[KAIZEN QUARTERLY NOTES — COPY THIS BACK TO YOUR APP]',
    end: '[END KAIZEN QUARTERLY NOTES]',
  },
  {
    name: 'half-year',
    make: (root) => generateHalfYearPackage('H1', 2026, root),
    parse: parseHalfYearNotes,
    start: '[KAIZEN HALF-YEAR NOTES — COPY THIS BACK TO YOUR APP]',
    end: '[END KAIZEN HALF-YEAR NOTES]',
  },
  {
    name: 'yearly',
    make: (root) => generateYearlyPackage(2026, root),
    parse: parseYearlyNotes,
    start: '[KAIZEN YEARLY NOTES — COPY THIS BACK TO YOUR APP]',
    end: '[END KAIZEN YEARLY NOTES]',
  },
]

/** Wording retired by section 9 of the product foundation. */
const RETIRED = [
  /Buddhist teacher/i,
  /contemplative therapist/i,
  /avoidance/i,
  /where the real week lives/i,
  /RESISTED/i,
  /SHADOW/i,
  /STUBBORN/i,
  /most important piece of writing/i,
]

/** The labels a package's closing format asks the AI to fill in. */
function closingLabels(text, fmt) {
  const start = text.indexOf(fmt.start)
  const end = text.indexOf(fmt.end, start)
  expect(start).toBeGreaterThan(-1)
  expect(end).toBeGreaterThan(start)
  return text
    .slice(start + fmt.start.length, end)
    .split('\n')
    .map((line) => line.match(/^([A-Z_]+):/)?.[1])
    .filter(Boolean)
}

describe.each(PACKAGES)('$name package', (fmt) => {
  it('states the role, the missing-records rule and the safety line', async () => {
    const text = await fmt.make(folder())
    expect(typeof text).toBe('string')
    expect(text).toContain(AI_ROLE)
    expect(text).toContain(MISSING_RECORDS)
    expect(text).toContain(SAFETY_LINE)
  })

  it('contains none of the retired framing', async () => {
    const text = await fmt.make(folder())
    for (const pattern of RETIRED) expect(text).not.toMatch(pattern)
  })

  it('asks only for labels its parser understands', async () => {
    const text = await fmt.make(folder())
    const labels = closingLabels(text, fmt)
    expect(labels.length).toBeGreaterThan(3)
    const filled = [fmt.start, ...labels.map((label, i) => `${label}: value ${i}`), fmt.end].join('\n')
    const parsed = fmt.parse(filled)
    expect(parsed.error).toBeUndefined()
    const values = JSON.stringify(parsed)
    labels.forEach((label, i) => {
      if (/^(WEEK|MONTH|YEAR|QUARTER|DATE|PERIOD)$/.test(label)) return // parsed into numbers or normalised
      expect(values, `${label} was not parsed`).toContain(`value ${i}`)
    })
  })
})

describe('softened long-term labels', () => {
  const cases = [
    ['monthly', parseMonthlyNotes, PACKAGES[1], 'WHAT_IS_STILL_DIFFICULT', 'WHAT_IS_STILL_RESISTED', 'whatIsStillResisted'],
    ['quarterly', parseQuarterlyNotes, PACKAGES[2], 'RECURRING_DIFFICULTY', 'SHADOW_PATTERN', 'shadowPattern'],
    ['yearly', parseYearlyNotes, PACKAGES[4], 'RECURRING_DIFFICULTY', 'THE_STUBBORN_PATTERN', 'theStubbornPattern'],
  ]

  it.each(cases)('%s: new and old labels parse to the same stored key', (_, parse, fmt, next, prev, key) => {
    const block = (label) => [fmt.start, `${label}: Late nights.`, fmt.end].join('\n')
    expect(parse(block(next))[key]).toBe('Late nights.')
    expect(parse(block(prev))[key]).toBe('Late nights.')
  })
})
