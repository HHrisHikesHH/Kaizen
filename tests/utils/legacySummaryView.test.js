import { describe, it, expect } from 'vitest'
import { describeLegacySummary } from '../../src/utils/legacySummaryView.js'
import { resolveWeekRecords } from '../../src/utils/weekFileCompat.js'
import { createFakeFileSystem } from '../support/fakeFileSystem.js'

function legacy(data, extra = {}) {
  return { path: '2025/week-1-summary.json', year: 2025, week: 1, state: 'ok', data, ...extra }
}

describe('describeLegacySummary', () => {
  it('shows the stored contents, labelled with the range the file itself names', () => {
    const view = describeLegacySummary(
      legacy({
        weekNumber: 1,
        year: 2025,
        dateRange: 'Dec 30 – Jan 4, 2025',
        daysLogged: 2,
        daysMissed: 4,
        missedDays: ['Monday', 'Wednesday', 'Thursday', 'Saturday'],
        moodSequence: ['', 'calm', '', '', 'tired', ''],
        closingWords: ['', 'steady', '', '', '', ''],
        journalEntries: [{ date: '2024-12-31', entry: 'x' }],
        overallPresenceScore: 0.42,
      }),
    )
    expect(view).toEqual({
      path: '2025/week-1-summary.json',
      readable: true,
      covers: 'Dec 30 – Jan 4, 2025',
      daysClosed: 2,
      days: [
        { day: 'Tuesday', mood: 'calm', closingWord: 'steady' },
        { day: 'Friday', mood: 'tired', closingWord: '' },
      ],
      reflectionsWritten: 1,
    })
  })

  it('never surfaces missed days or scores', () => {
    const view = describeLegacySummary(
      legacy({ daysLogged: 0, missedDays: ['Monday'], overallPresenceScore: 0.1, habitConsistencyScore: 0 }),
    )
    const shown = JSON.stringify(view)
    expect(shown).not.toMatch(/missed|score|Monday/i)
  })

  it('falls back to the path week when the file names no range', () => {
    expect(describeLegacySummary(legacy({ daysLogged: 1 })).covers).toBe('week 1 of 2025')
  })

  it('reports an unreadable file without inventing contents', () => {
    const view = describeLegacySummary({ path: '2024/week-1-summary.json', year: 2024, week: 1, state: 'unreadable', error: 'bad json' })
    expect(view).toEqual({
      path: '2024/week-1-summary.json',
      readable: false,
      covers: 'week 1 of 2024',
      daysClosed: null,
      days: [],
      reflectionsWritten: null,
    })
  })

  it('tolerates odd shapes from older versions', () => {
    const view = describeLegacySummary(
      legacy({ dateRange: 7, daysLogged: '3', moodSequence: 'calm', closingWords: [null, { a: 1 }, 'ok'], journalEntries: 'x' }),
    )
    expect(view.covers).toBe('7')
    expect(view.daysClosed).toBeNull()
    expect(view.days).toEqual([{ day: 'Wednesday', mood: '', closingWord: 'ok' }])
    expect(view.reflectionsWritten).toBeNull()
    expect(describeLegacySummary(legacy(['not', 'an', 'object'])).readable).toBe(false)
  })

  it('works on records returned by resolveWeekRecords and does not change any file', async () => {
    const stored = { weekNumber: 1, year: 2025, dateRange: 'Dec 30 – Jan 4, 2025', daysLogged: 3, moodSequence: ['calm'] }
    const fs = createFakeFileSystem({ files: { '2025/week-1-summary.json': JSON.stringify(stored) } })
    const before = fs.read('2025/week-1-summary.json')
    const { legacy: recs } = await resolveWeekRecords(fs.root, 'summary', 2026, 1)
    expect(recs).toHaveLength(1)
    const view = describeLegacySummary(recs[0])
    expect(view).toMatchObject({ path: '2025/week-1-summary.json', readable: true, covers: 'Dec 30 – Jan 4, 2025', daysClosed: 3 })
    expect(fs.read('2025/week-1-summary.json')).toBe(before)
  })
})
