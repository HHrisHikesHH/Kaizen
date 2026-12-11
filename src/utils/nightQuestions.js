import { JOURNAL_PROMPTS } from './prompts'

/**
 * Hand-written reflection questions, chosen by tonight's mood.
 * Deterministic and offline: the same mood on the same day gives the same
 * question. Rules for anything added here:
 *  - low moods get "set it down" questions, never repeated "why"
 *  - one question, one sentence, answerable in a line or two
 */
export const MOOD_QUESTIONS = {
  heavy: [
    'What can you set down until tomorrow?',
    'What did get done today, however small?',
    'What is one small kindness you could give yourself right now?',
  ],
  unsettled: [
    'What is one thing beyond your control tonight that you can let rest?',
    'What would help you feel steadier tomorrow morning?',
    'What is one thing that is okay right now?',
  ],
  unclear: [
    'What feels most unresolved? Just name it.',
    'What would you like to understand better about today?',
    'What did today ask of you?',
  ],
  'at peace': [
    'What made today feel like this? Notice it so you can find it again.',
    'Where did you feel most like yourself?',
    'What do you want to carry into tomorrow?',
  ],
  grateful: [
    'Who or what are you grateful for tonight, and what did they do?',
    'What went right that surprised you?',
    'What would you like to remember about today?',
  ],
}

/**
 * Every bank question with a stable id ("heavy-0", "at-peace-2"), for the
 * Sunday AI to pick from. Ids follow position, so add new questions at the
 * end of a mood's list rather than inserting.
 */
export function questionBank() {
  return Object.entries(MOOD_QUESTIONS).flatMap(([mood, list]) =>
    list.map((text, i) => ({ id: `${mood.replace(/\s+/g, '-')}-${i}`, mood, text }))
  )
}

/** Question for a mood on a given day-of-year; falls back to the daily prompt for custom or missing moods. */
export function questionForMood(mood, dayOfYear) {
  const bank = MOOD_QUESTIONS[mood]
  if (bank) return bank[Math.abs(dayOfYear) % bank.length]
  return JOURNAL_PROMPTS[Math.abs(dayOfYear) % JOURNAL_PROMPTS.length]
}
