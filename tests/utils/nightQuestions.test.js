import { describe, it, expect } from 'vitest'
import { MOOD_QUESTIONS, questionForMood } from '../../src/utils/nightQuestions'
import { JOURNAL_PROMPTS } from '../../src/utils/prompts'

describe('questionForMood', () => {
  it('is deterministic for a mood and day', () => {
    expect(questionForMood('heavy', 40)).toBe(questionForMood('heavy', 40))
  })

  it('draws from the mood bank for every known mood', () => {
    for (const [mood, bank] of Object.entries(MOOD_QUESTIONS)) {
      for (let day = 1; day <= 366; day++) {
        expect(bank).toContain(questionForMood(mood, day))
      }
    }
  })

  it('rotates through the whole bank over consecutive days', () => {
    const seen = new Set([1, 2, 3].map((d) => questionForMood('grateful', d)))
    expect(seen.size).toBe(MOOD_QUESTIONS.grateful.length)
  })

  it('falls back to the daily prompts for custom or missing moods', () => {
    expect(JOURNAL_PROMPTS).toContain(questionForMood('restless', 10))
    expect(JOURNAL_PROMPTS).toContain(questionForMood('', 10))
    expect(JOURNAL_PROMPTS).toContain(questionForMood(null, 10))
  })

  it('never asks "why" on a heavy, unsettled or unclear night', () => {
    for (const mood of ['heavy', 'unsettled', 'unclear']) {
      for (const q of MOOD_QUESTIONS[mood]) expect(q.toLowerCase()).not.toMatch(/\bwhy\b/)
    }
  })
})
