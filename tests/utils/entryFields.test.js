import { describe, it, expect } from 'vitest'
import {
  parseMinutes, validBedtime, bedtimeToMinutesAfterNoon, minutesAfterNoonToBedtime, normalisePeople, MINUTES_MAX, LINE_MAX,
} from '../../src/utils/entryFields.js'

describe('night extras', () => {
  it('parses minutes sat into whole minutes, 0 when empty or invalid, capped', () => {
    expect(parseMinutes('20')).toBe(20)
    expect(parseMinutes('12.6')).toBe(13)
    expect(parseMinutes('')).toBe(0)
    expect(parseMinutes('-5')).toBe(0)
    expect(parseMinutes('abc')).toBe(0)
    expect(parseMinutes('9999')).toBe(MINUTES_MAX)
  })

  it('accepts only HH:MM bedtimes', () => {
    expect(validBedtime('22:45')).toBe('22:45')
    expect(validBedtime('00:10')).toBe('00:10')
    expect(validBedtime('24:00')).toBe('')
    expect(validBedtime('9:30')).toBe('')
    expect(validBedtime(undefined)).toBe('')
  })

  it('maps bedtimes around midnight so averages stay near midnight', () => {
    const a = bedtimeToMinutesAfterNoon('23:30')
    const b = bedtimeToMinutesAfterNoon('00:30')
    expect(minutesAfterNoonToBedtime((a + b) / 2)).toBe('00:00')
    expect(minutesAfterNoonToBedtime(bedtimeToMinutesAfterNoon('21:15'))).toBe('21:15')
    expect(bedtimeToMinutesAfterNoon('bad')).toBeNull()
  })

  it('normalises people: missing or junk gives empty, not recorded', () => {
    expect(normalisePeople(undefined)).toEqual({ helped: '', phoneAway: null, with: '' })
    expect(normalisePeople({ helped: 42, phoneAway: 'yes', with: ['x'] })).toEqual({ helped: '', phoneAway: null, with: '' })
    const p = normalisePeople({ helped: 'x'.repeat(200), phoneAway: true, with: 'Amma' })
    expect(p.helped).toHaveLength(LINE_MAX)
    expect(p).toMatchObject({ phoneAway: true, with: 'Amma' })
  })
})
