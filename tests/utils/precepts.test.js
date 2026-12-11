import { describe, it, expect } from 'vitest'
import {
  PRECEPT_KEYS, COMPASSION_LINES, defaultPrecepts, normalisePrecepts, togglePrecept, setPreceptNote,
  compassionLine, NOTE_MAX,
} from '../../src/utils/precepts.js'
import { defaultEntry } from '../../src/utils/dailyEntry.js'

describe('precepts', () => {
  it('has the five keys from the schema, all kept by default', () => {
    expect(PRECEPT_KEYS).toEqual(['killing', 'stealing', 'sexual', 'speech', 'intoxicants'])
    expect(Object.values(defaultPrecepts()).every((v) => v.kept === true)).toBe(true)
  })

  it('new and old entries carry no precepts until recorded (never "kept" by assumption)', () => {
    expect(defaultEntry('2026-12-11').precepts).toBeUndefined()
    expect(normalisePrecepts(undefined)).toBeNull()
    expect(normalisePrecepts({})).toBeNull()
    expect(normalisePrecepts('junk')).toBeNull()
  })

  it('toggles to a slip and back, dropping the note on undo', () => {
    let p = togglePrecept(undefined, 'speech')
    expect(p.speech).toEqual({ kept: false })
    p = setPreceptNote(p, 'speech', 'Told a small lie to avoid a call')
    expect(p.speech).toEqual({ kept: false, note: 'Told a small lie to avoid a call' })
    p = togglePrecept(p, 'speech')
    expect(p.speech).toEqual({ kept: true })
    expect(p.killing).toEqual({ kept: true })
  })

  it('cleans stored data: unknown keys dropped, notes only on slips, length capped', () => {
    const p = normalisePrecepts({
      speech: { kept: false, note: 'x'.repeat(NOTE_MAX + 50) },
      killing: { kept: true, note: 'ignored' },
      extra: { kept: false },
    })
    expect(Object.keys(p)).toEqual(PRECEPT_KEYS)
    expect(p.speech.note).toHaveLength(NOTE_MAX)
    expect(p.killing).toEqual({ kept: true })
    expect(p.stealing).toEqual({ kept: true })
  })

  it('picks a hand-written line deterministically', () => {
    expect(COMPASSION_LINES).toContain(compassionLine(10, 'speech'))
    expect(compassionLine(10, 'speech')).toBe(compassionLine(10, 'speech'))
    expect(compassionLine(-3)).toBe(COMPASSION_LINES[3])
  })
})
