import { describe, it, expect } from 'vitest'
import {
  PRECEPTS, PRECEPT_KEYS, COMPASSION_LINES, defaultPrecepts, normalisePrecepts, togglePrecept, setPreceptNote,
  compassionLine, NOTE_MAX,
} from '../../src/utils/precepts.js'
import { defaultEntry } from '../../src/utils/dailyEntry.js'

describe('precepts', () => {
  it('has the five keys from the schema, all kept by default', () => {
    expect(PRECEPT_KEYS).toEqual(['life', 'giving', 'relationships', 'speech', 'clarity'])
    expect(Object.values(defaultPrecepts()).every((v) => v.kept === true)).toBe(true)
  })

  it('new and old entries carry no precepts until recorded (never "kept" by assumption)', () => {
    expect(defaultEntry('2026-12-11').precepts).toBeUndefined()
    expect(normalisePrecepts(undefined)).toBeNull()
    expect(normalisePrecepts({})).toBeNull()
    expect(normalisePrecepts('junk')).toBeNull()
  })

  it('toggles to "to return to" and back, dropping the note on undo', () => {
    let p = togglePrecept(undefined, 'speech')
    expect(p.speech).toEqual({ kept: false })
    p = setPreceptNote(p, 'speech', 'Told a small lie to avoid a call')
    expect(p.speech).toEqual({ kept: false, note: 'Told a small lie to avoid a call' })
    p = togglePrecept(p, 'speech')
    expect(p.speech).toEqual({ kept: true })
    expect(p.life).toEqual({ kept: true })
  })

  it('cleans stored data: unknown keys dropped, notes only on marked trainings, length capped', () => {
    const p = normalisePrecepts({
      speech: { kept: false, note: 'x'.repeat(NOTE_MAX + 50) },
      life: { kept: true, note: 'ignored' },
      extra: { kept: false },
    })
    expect(Object.keys(p)).toEqual(PRECEPT_KEYS)
    expect(p.speech.note).toHaveLength(NOTE_MAX)
    expect(p.life).toEqual({ kept: true })
    expect(p.giving).toEqual({ kept: true })
  })

  it('uses positive, workplace-safe labels and ignores the old keys', () => {
    expect(PRECEPTS.map((p) => [p.label, p.full])).toEqual([
      ['Protecting life', 'Protect life; be kind to living beings'],
      ['Generosity', 'Take only what is freely given; be generous'],
      ['Respectful relationships', 'Keep relationships respectful and caring'],
      ['Truthful speech', 'Speak truthfully and kindly'],
      ['Clear mind', 'Keep the mind clear'],
    ])
    const words = /kill|steal|sexual|misconduct|intoxicant|false|abstain|slip/i
    for (const p of PRECEPTS) expect(`${p.key} ${p.label} ${p.full}`).not.toMatch(words)
    const p = normalisePrecepts({ killing: { kept: false }, speech: { kept: false } })
    expect(p.speech).toEqual({ kept: false })
    expect(p).not.toHaveProperty('killing')
    expect(normalisePrecepts({ killing: { kept: false } })).toBeNull()
  })

  it('compassion lines are warm and contain no negations or slip wording', () => {
    expect(COMPASSION_LINES.length).toBeGreaterThanOrEqual(5)
    for (const line of COMPASSION_LINES) {
      expect(line).not.toMatch(/\b(not|no|never|nothing|don't|don’t|cannot|can't|can’t|won't|won’t|without|slip\w*|fail\w*|wrong|guilt\w*)\b/i)
      expect(line).not.toMatch(/n['’]t\b/i)
    }
  })

  it('picks a hand-written line deterministically', () => {
    expect(COMPASSION_LINES).toContain(compassionLine(10, 'speech'))
    expect(compassionLine(10, 'speech')).toBe(compassionLine(10, 'speech'))
    expect(compassionLine(-3)).toBe(COMPASSION_LINES[3])
  })
})
