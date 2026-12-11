import { useState, useEffect, useRef, useCallback } from 'react'
import { DiyaVideo } from './DiyaVideo'
import { TodayIntentions } from './TodayIntentions'
import { formatDateDisplay, getDayOfYear } from '../utils/dailyEntry'
import { DAILY_QUOTES } from '../utils/quotes'
import { questionForMood } from '../utils/nightQuestions'
import {
  PRECEPTS, defaultPrecepts, normalisePrecepts, togglePrecept, setPreceptNote, compassionLine,
} from '../utils/precepts'
import { parseMinutes, validBedtime, normalisePeople, LINE_MAX } from '../utils/entryFields'
import './NightFlow.css'

export const MOOD_OPTIONS = ['at peace', 'grateful', 'unclear', 'unsettled', 'heavy']

const TEND_HABITS = [
  { key: 'eating', label: 'Nourishment' },
  { key: 'movement', label: 'Movement' },
  { key: 'reading', label: 'Reading' },
  { key: 'meditation', label: 'Stillness' },
]

const FULL_STEPS = ['settle', 'mood', 'tend', 'good', 'reflect', 'tomorrow']
// "Let today pass": mood, one good thing, rest. Still a complete day.
const PASS_STEPS = ['settle', 'mood', 'good']
const MOOD_ADVANCE_MS = 350

function AutoTextarea({ value, onChange, placeholder, minRows = 1, autoFocus = false, label }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [value])
  useEffect(() => {
    if (autoFocus && ref.current) ref.current.focus({ preventScroll: true })
  }, [autoFocus])
  return (
    <textarea
      ref={ref}
      className="night-flow__field"
      aria-label={label}
      placeholder={placeholder}
      value={value}
      rows={minRows}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

/**
 * The nightly ritual, one thing per screen. Everything autosaves through
 * updateEntry; `onComplete` hands over to the closing sequence.
 */
export function NightFlow({
  entry,
  updateEntry,
  updateHabit,
  onJournalChange,
  todayIntentions,
  onToggleIntention,
  onComplete,
  extinguishing,
}) {
  const [stepIndex, setStepIndex] = useState(0)
  const passing = !!entry.minimal
  const STEPS = passing ? PASS_STEPS : FULL_STEPS
  const step = STEPS[Math.min(stepIndex, STEPS.length - 1)]
  const advanceTimer = useRef(null)

  useEffect(() => () => clearTimeout(advanceTimer.current), [])

  const lastIndex = STEPS.length - 1
  const next = useCallback(() => setStepIndex((i) => Math.min(i + 1, lastIndex)), [lastIndex])
  const back = useCallback(() => setStepIndex((i) => Math.max(i - 1, 0)), [])

  const letTodayPass = () => {
    updateEntry({ minimal: true })
    if (entry.mood) setStepIndex(2)
  }
  const fullNight = () => updateEntry({ minimal: false })

  const dayOfYear = getDayOfYear(entry.date)
  const quote = DAILY_QUOTES[dayOfYear % DAILY_QUOTES.length]

  const chooseMood = (mood) => {
    const journalStarted = (entry.journal?.entry ?? '').trim().length > 0
    updateEntry(
      journalStarted
        ? { mood }
        : { mood, journal: { prompt: questionForMood(mood, dayOfYear) } }
    )
    clearTimeout(advanceTimer.current)
    advanceTimer.current = setTimeout(next, MOOD_ADVANCE_MS)
  }

  const setGood = (i, text) => {
    const list = Array.isArray(entry.threeGood) ? [...entry.threeGood] : ['', '', '']
    list[i] = text
    updateEntry({ threeGood: list })
  }

  const tomorrow = entry.tomorrow ?? { thing: '', ifCue: '', thenAction: '' }
  const setTomorrow = (patch) => updateEntry({ tomorrow: { ...tomorrow, ...patch } })

  const good = Array.isArray(entry.threeGood) ? entry.threeGood : ['', '', '']

  // Precepts: shown as kept until tapped; recorded once tend is passed.
  const precepts = normalisePrecepts(entry.precepts) || defaultPrecepts()
  const toReturn = PRECEPTS.filter(({ key }) => !precepts[key].kept)
  const habit = (key) => entry.habits?.[key] ?? { logged: false }
  const people = normalisePeople(entry.people)
  const setPeople = (patch) => updateEntry({ people: { ...people, ...patch } })

  const leaveTend = () => {
    if (!normalisePrecepts(entry.precepts)) updateEntry({ precepts: defaultPrecepts() })
    next()
  }
  const isCustomMood = entry.mood && !MOOD_OPTIONS.includes(entry.mood)

  return (
    <div className={`night-flow ${extinguishing ? 'night-flow--fading' : ''}`}>
      <div className="night-flow__glow" aria-hidden />

      {step !== 'settle' && (
        <button type="button" className="night-flow__back" onClick={back} aria-label="Back">
          ←
        </button>
      )}

      <div className={`night-flow__diya night-flow__diya--${step === 'settle' ? 'large' : 'small'}`} aria-hidden>
        <DiyaVideo
          width={step === 'settle' ? 200 : 88}
          height={step === 'settle' ? 200 : 88}
          showGlow
          extinguishing={extinguishing}
        />
      </div>

      <main className="night-flow__stage" key={step}>
        {step === 'settle' && (
          <>
            <p className="night-flow__date">{formatDateDisplay(entry.date)}</p>
            <p className="night-flow__quote">{quote}</p>
            <button type="button" className="night-flow__primary night-flow__primary--soft" onClick={next}>
              Begin
            </button>
          </>
        )}

        {step === 'mood' && (
          <>
            <h1 className="night-flow__title">How do you feel as you close today?</h1>
            <div className="night-flow__chips" role="group" aria-label="Mood">
              {MOOD_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`night-flow__chip ${entry.mood === opt ? 'night-flow__chip--on' : ''}`}
                  aria-pressed={entry.mood === opt}
                  onClick={() => chooseMood(opt)}
                >
                  {opt}
                </button>
              ))}
            </div>
            <input
              type="text"
              className="night-flow__own-word"
              placeholder="or your own word"
              aria-label="Your own word for tonight"
              value={isCustomMood ? entry.mood : ''}
              onChange={(e) => updateEntry({ mood: e.target.value.trim() ? e.target.value : '' })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && isCustomMood) next()
              }}
            />
            {isCustomMood && (
              <button type="button" className="night-flow__primary" onClick={next}>
                Next
              </button>
            )}
            {passing ? (
              <p className="night-flow__pass-note">
                Letting today pass: one word for tonight, one good thing, then rest.{' '}
                <button type="button" className="night-flow__quiet" onClick={fullNight}>
                  Full night instead
                </button>
              </p>
            ) : (
              <button type="button" className="night-flow__quiet night-flow__quiet--pass" onClick={letTodayPass}>
                Let today pass
              </button>
            )}
          </>
        )}

        {step === 'tend' && (
          <>
            <h1 className="night-flow__title">What did you tend to today?</h1>
            <div className="night-flow__chips" role="group" aria-label="Habits">
              {TEND_HABITS.map(({ key, label }) => {
                const data = habit(key)
                return (
                  <button
                    key={key}
                    type="button"
                    className={`night-flow__chip ${data.logged ? 'night-flow__chip--on' : ''}`}
                    aria-pressed={!!data.logged}
                    onClick={() => updateHabit(key, { ...data, logged: !data.logged })}
                  >
                    {label}
                  </button>
                )
              })}
              <button
                type="button"
                className={`night-flow__chip ${entry.strength === true ? 'night-flow__chip--on' : ''}`}
                aria-pressed={entry.strength === true}
                onClick={() => updateEntry({ strength: entry.strength === true ? false : true })}
              >
                Strength
              </button>
            </div>
            {(habit('meditation').logged || habit('reading').logged) && (
              <div className="night-flow__extras">
                {habit('meditation').logged && (
                  <label className="night-flow__extra">
                    <span>Minutes sat</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max="600"
                      placeholder="—"
                      value={habit('meditation').minutes || ''}
                      onChange={(e) => updateHabit('meditation', { ...habit('meditation'), minutes: parseMinutes(e.target.value) })}
                    />
                  </label>
                )}
                {habit('reading').logged && (
                  <label className="night-flow__extra night-flow__extra--wide">
                    <span>Section read</span>
                    <input
                      type="text"
                      maxLength={LINE_MAX}
                      placeholder="optional"
                      value={habit('reading').section ?? ''}
                      onChange={(e) => updateHabit('reading', { ...habit('reading'), section: e.target.value })}
                    />
                  </label>
                )}
              </div>
            )}
            <label className="night-flow__extra night-flow__extra--center">
              <span>Bedtime tonight</span>
              <input
                type="time"
                value={validBedtime(entry.bedtime)}
                onChange={(e) => updateEntry({ bedtime: validBedtime(e.target.value) })}
              />
            </label>
            {todayIntentions.length > 0 && (
              <div className="night-flow__intentions">
                <TodayIntentions intentions={todayIntentions} onToggle={onToggleIntention} />
              </div>
            )}
            <section className="night-flow__precepts" aria-labelledby="precepts-title">
              <p id="precepts-title" className="night-flow__subhead">
                Five trainings. Tap any you’d like to return to tomorrow.
              </p>
              <div className="night-flow__chips night-flow__chips--small" role="group" aria-label="Trainings">
                {PRECEPTS.map(({ key, label, full }) => {
                  const marked = !precepts[key].kept
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`night-flow__chip night-flow__chip--small ${marked ? 'night-flow__chip--noted' : ''}`}
                      aria-pressed={marked}
                      aria-label={`${full}: ${marked ? 'to return to' : 'kept'}`}
                      onClick={() => updateEntry({ precepts: togglePrecept(entry.precepts, key) })}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
              {toReturn.map(({ key, label }) => (
                <AutoTextarea
                  key={key}
                  label={`${label}: what happened, in your own words (optional)`}
                  placeholder={`${label}: in your own words, if you like`}
                  value={precepts[key].note ?? ''}
                  onChange={(t) => updateEntry({ precepts: setPreceptNote(entry.precepts, key, t) })}
                />
              ))}
              {toReturn.length > 0 && (
                <p className="night-flow__compassion">{compassionLine(dayOfYear, toReturn[0].key)}</p>
              )}
            </section>
            <button type="button" className="night-flow__primary" onClick={leaveTend}>
              Next
            </button>
          </>
        )}

        {step === 'good' && passing && (
          <>
            <h1 className="night-flow__title">One good thing</h1>
            <p className="night-flow__hint">However small. Or leave it blank.</p>
            <AutoTextarea
              label="One good thing"
              placeholder="1."
              value={good[0] ?? ''}
              onChange={(t) => setGood(0, t)}
            />
            <p className="night-flow__hint night-flow__hint--close">That is enough for today. The day is complete.</p>
            <button type="button" className="night-flow__primary night-flow__primary--rest" onClick={onComplete}>
              Rest now →
            </button>
          </>
        )}

        {step === 'good' && !passing && (
          <>
            <h1 className="night-flow__title">Three good things from today</h1>
            <p className="night-flow__hint">Small is fine. Leave blank what doesn&apos;t come.</p>
            {[0, 1, 2].map((i) => (
              <AutoTextarea
                key={i}
                label={`Good thing ${i + 1}`}
                placeholder={`${i + 1}.`}
                value={good[i] ?? ''}
                onChange={(t) => setGood(i, t)}
              />
            ))}
            <section className="night-flow__people" aria-label="Other people">
              <input
                type="text"
                className="night-flow__own-word night-flow__line"
                maxLength={LINE_MAX}
                placeholder="Who did you help today?"
                aria-label="Who did you help today? (optional)"
                value={people.helped}
                onChange={(e) => setPeople({ helped: e.target.value })}
              />
              <p className="night-flow__subhead">Time with someone, phone away?</p>
              <div className="night-flow__chips night-flow__chips--small" role="group" aria-label="Time with someone, phone away?">
                {[['Yes', true], ['No', false]].map(([label, val]) => (
                  <button
                    key={label}
                    type="button"
                    className={`night-flow__chip night-flow__chip--small ${people.phoneAway === val ? 'night-flow__chip--on' : ''}`}
                    aria-pressed={people.phoneAway === val}
                    onClick={() => setPeople({ phoneAway: people.phoneAway === val ? null : val })}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {people.phoneAway === true && (
                <input
                  type="text"
                  className="night-flow__own-word night-flow__line"
                  maxLength={LINE_MAX}
                  placeholder="With whom? (optional)"
                  aria-label="With whom? (optional)"
                  value={people.with}
                  onChange={(e) => setPeople({ with: e.target.value })}
                />
              )}
            </section>
            <button type="button" className="night-flow__primary" onClick={next}>
              Next
            </button>
          </>
        )}

        {step === 'reflect' && (
          <>
            <h1 className="night-flow__title night-flow__title--question">
              {entry.journal?.prompt || questionForMood(entry.mood, dayOfYear)}
            </h1>
            <AutoTextarea
              label="Your answer"
              placeholder="A line or two is enough."
              minRows={4}
              value={entry.journal?.entry ?? ''}
              onChange={onJournalChange}
            />
            <button type="button" className="night-flow__primary" onClick={next}>
              Next
            </button>
          </>
        )}

        {step === 'tomorrow' && (
          <>
            <h1 className="night-flow__title">Tomorrow&apos;s one thing</h1>
            <AutoTextarea
              label="Tomorrow's one thing"
              placeholder="The one thing that would make tomorrow count"
              value={tomorrow.thing}
              onChange={(t) => setTomorrow({ thing: t })}
            />
            <p className="night-flow__hint">Optional: when will you do it?</p>
            <div className="night-flow__ifthen">
              <span>If</span>
              <input
                type="text"
                aria-label="If this happens"
                placeholder="I finish breakfast"
                value={tomorrow.ifCue}
                onChange={(e) => setTomorrow({ ifCue: e.target.value })}
              />
              <span>then I will</span>
              <input
                type="text"
                aria-label="Then I will do this"
                placeholder="start it for ten minutes"
                value={tomorrow.thenAction}
                onChange={(e) => setTomorrow({ thenAction: e.target.value })}
              />
            </div>
            <p className="night-flow__hint night-flow__hint--close">The day is complete.</p>
            <button type="button" className="night-flow__primary night-flow__primary--rest" onClick={onComplete}>
              Rest now →
            </button>
          </>
        )}
      </main>

      <div className="night-flow__dots" aria-hidden>
        {STEPS.slice(1).map((s, i) => (
          <span key={s} className={`night-flow__dot ${i < stepIndex ? 'night-flow__dot--done' : ''} ${i + 1 === stepIndex ? 'night-flow__dot--now' : ''}`} />
        ))}
      </div>
    </div>
  )
}
