import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useMemory } from '../context/MemoryContext'
import { useSundaySession } from '../hooks/useSundaySession'
import { getISOWeek } from '../utils/dateHelpers'
import { collectWeek, buildExport, buildPrompt, weekStats, weekTexts, weekId, weekKnownNames } from '../utils/sunday/weekExport'
import { findPossibleNames, normaliseHideWords } from '../utils/sunday/redact'
import { parseWeekDoc } from '../utils/sunday/weekDoc'
import { getWeekDoc, saveWeekDoc, countWeekDocs } from '../utils/aiNotesManager'
import { FlameIconOutline } from '../components/FlameIconOutline'
import { ClosingScreen } from '../components/ClosingScreen'
import {
  MoodChart, TendChart, OneThingChart, PreceptChart, PracticeChart, MinutesChart, BedtimeChart, WordsList,
} from '../components/WeekCharts'
import { weekCounts, readRecentEntries, isHeavyWeek, HEAVY_LINE } from '../utils/sunday/weekCounts'
import { getTodayKey } from '../utils/dateHelpers'
import './SundayPage.css'

const HIDE_WORDS_KEY = 'kaizen-hide-words'
const GUIDE_SUNDAYS = 3

function loadHideWords() {
  try {
    const v = JSON.parse(localStorage.getItem(HIDE_WORDS_KEY) || '[]')
    return Array.isArray(v) ? normaliseHideWords(v) : []
  } catch {
    return []
  }
}

function storeHideWords(words) {
  try { localStorage.setItem(HIDE_WORDS_KEY, JSON.stringify(words)) } catch { /* private mode */ }
}

function getDaysUntilSunday() {
  const day = new Date().getDay()
  return day === 0 ? 0 : 7 - day
}

const HIDDEN_LABELS = { name: 'names', email: 'emails', link: 'links', handle: 'handles', number: 'long numbers' }

function Guide({ open }) {
  const steps = (
    <ol className="sunday-guide__steps">
      <li>Mark which of each day’s one thing you did, and hide any names.</li>
      <li>Tap <b>Copy for your AI</b>. Open a <b>new chat</b> with Claude or another AI and paste.</li>
      <li>The AI replies with one block of text starting with <code>{'{'}</code>. Copy all of it and bring it back here.</li>
      <li>Come back here, paste it, and see your week.</li>
    </ol>
  )
  if (open) {
    return (
      <section className="sunday-guide" aria-label="How Sunday works">
        <h2 className="sunday-guide__title">How Sunday works</h2>
        {steps}
      </section>
    )
  }
  return (
    <details className="sunday-guide">
      <summary className="sunday-guide__title">How Sunday works</summary>
      {steps}
    </details>
  )
}

export function SundayPage() {
  const today = new Date()
  const isSunday = today.getDay() === 0
  const { isoYear: year, isoWeek: weekNumber } = getISOWeek(today)
  const id = weekId(year, weekNumber)

  const { folderHandle } = useMemory()
  const { state, loading, updateState } = useSundaySession(year, weekNumber)

  const [week, setWeek] = useState(null)
  const [weekError, setWeekError] = useState(null)
  const [doc, setDoc] = useState(null)
  const [docsBefore, setDocsBefore] = useState(null)
  const [hideWords, setHideWords] = useState(loadHideWords)
  const [newWord, setNewWord] = useState('')
  const [copied, setCopied] = useState(false)
  const [copyFailed, setCopyFailed] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [pasteError, setPasteError] = useState(null)
  const [warnings, setWarnings] = useState([])
  const [closing, setClosing] = useState(false)
  const [heavyWeek, setHeavyWeek] = useState(false)
  const closeTimer = useRef(null)
  const promptRef = useRef(null)

  useEffect(() => {
    if (!isSunday || !folderHandle) return
    let cancelled = false
    Promise.all([collectWeek(year, weekNumber, folderHandle), getWeekDoc(year, weekNumber, folderHandle), countWeekDocs(folderHandle)])
      .then(([w, d, n]) => {
        if (cancelled) return
        setWeek(w)
        setDoc(d)
        setDocsBefore(d ? n - 1 : n)
      })
      .catch(() => { if (!cancelled) setWeekError('Your week couldn’t be read from storage.') })
    return () => { cancelled = true }
  }, [isSunday, folderHandle, year, weekNumber])

  // Heavy-week line: Sunday only, never at night, never a score.
  useEffect(() => {
    if (!isSunday || !folderHandle) return
    let cancelled = false
    readRecentEntries(folderHandle, getTodayKey())
      .then((entries) => { if (!cancelled) setHeavyWeek(isHeavyWeek(entries)) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [isSunday, folderHandle])

  useEffect(() => () => clearTimeout(closeTimer.current), [])

  const oneThingDone = useMemo(() => state?.oneThingDone || {}, [state?.oneThingDone])
  const stats = useMemo(() => (week ? weekStats(week, oneThingDone) : null), [week, oneThingDone])
  const counts = useMemo(() => (week ? weekCounts(week) : null), [week])
  const exported = useMemo(() => (week ? buildExport(week, { hideWords, oneThingDone }) : null), [week, hideWords, oneThingDone])
  const promptText = useMemo(() => (exported ? buildPrompt(exported.payload) : ''), [exported])
  const autoNames = useMemo(() => (week ? weekKnownNames(week) : []), [week])
  const possibleNames = useMemo(
    () => (week ? findPossibleNames(weekTexts(week), [...hideWords, ...autoNames]) : []),
    [week, hideWords, autoNames]
  )

  const setWords = useCallback((next) => {
    const clean = normaliseHideWords(next)
    setHideWords(clean)
    storeHideWords(clean)
    setCopied(false)
  }, [])

  const markOneThing = (day, value) => {
    const next = { ...oneThingDone }
    if (next[day] === value) delete next[day]
    else next[day] = value
    updateState({ oneThingDone: next })
    setCopied(false)
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(promptText)
      setCopied(true)
      setCopyFailed(false)
      updateState({ packageCopiedAt: new Date().toISOString(), step: 'paste' })
    } catch {
      setCopyFailed(true)
      promptRef.current?.closest('details')?.setAttribute('open', '')
      promptRef.current?.select()
    }
  }

  const handleRead = async () => {
    const r = parseWeekDoc(pasteText, id)
    if (r.error) {
      setPasteError(r.error)
      return
    }
    const saved = { ...r.doc, importedAt: new Date().toISOString() }
    const ok = await saveWeekDoc(saved, year, weekNumber, folderHandle)
    if (!ok) {
      setPasteError('The document couldn’t be saved. Check storage in Settings and try again.')
      return
    }
    setPasteError(null)
    setWarnings(r.warnings)
    setDoc(saved)
    setPasteText('')
    updateState({ pasteReceivedAt: saved.importedAt, step: 'findings' })
  }

  const handleClose = () => {
    updateState({ eveningComplete: true })
    setClosing(true)
    closeTimer.current = setTimeout(() => setClosing(false), 3000)
  }

  if (!isSunday) {
    const daysUntil = getDaysUntilSunday()
    return (
      <div className="sunday-page sunday-page--closed">
        <FlameIconOutline size={48} className="sunday-page__closed-icon" />
        <h1 className="sunday-page__closed-title">Sunday is when the week gets read.</h1>
        <p className="sunday-page__closed-body">
          Keep the nights simple. On Sunday your week turns into a few charts
          and plain findings, and then you rest.
        </p>
        <p className="sunday-page__closed-days">{daysUntil} {daysUntil === 1 ? 'day' : 'days'} until Sunday</p>
      </div>
    )
  }

  if ((loading && !state) || (!week && !weekError)) {
    return (
      <div className="sunday-page sunday-page--loading">
        <span className="sunday-page__loader">…</span>
      </div>
    )
  }

  if (weekError) {
    return (
      <div className="sunday-page"><div className="sunday-page__content">
        <p className="sunday-page__error" role="alert">{weekError}</p>
      </div></div>
    )
  }

  const step = doc || state?.step === 'local' ? 'findings' : state?.step === 'paste' ? 'paste' : 'review'
  const hiddenTotal = Object.values(exported.hidden).reduce((a, b) => a + b, 0)
  const guideOpen = docsBefore != null && docsBefore < GUIDE_SUNDAYS && step !== 'findings'

  return (
    <div className="sunday-page">
      {closing && createPortal(<ClosingScreen variant="sunday" />, document.body)}
      <div className="sunday-page__glow" aria-hidden />
      <div className="sunday-page__content">
        <p className="sunday-page__kicker">Week {weekNumber} · Sunday</p>

        {heavyWeek && (
          <p className="sunday-page__care">
            {HEAVY_LINE.split('14416')[0]}<a href="tel:14416">14416</a>{HEAVY_LINE.split('14416')[1]}
          </p>
        )}

        {step !== 'findings' && <Guide open={guideOpen} />}

        {stats.nightsLogged === 0 && step !== 'findings' ? (
          <section>
            <h1 className="sunday-page__title">A fresh week.</h1>
            <p className="sunday-page__intro">Log a night and your week will be ready to review. Every week is a new beginning, so start tonight.</p>
          </section>
        ) : step === 'review' ? (
          <section aria-labelledby="sunday-review">
            <h1 id="sunday-review" className="sunday-page__title">Your week, before it leaves</h1>
            <p className="sunday-page__intro">{stats.nightsLogged} of 6 nights logged. Your week stays on this device until you copy it.</p>

            {stats.oneThings.length > 0 && (
              <div className="sunday-block">
                <h2 className="sunday-block__title">Did you do each day’s one thing?</h2>
                <ul className="sunday-things">
                  {stats.oneThings.map((t) => (
                    <li key={t.setOn} className="sunday-things__row">
                      <div className="sunday-things__text">
                        <span className="sunday-things__day">{t.forDay}</span> {t.thing}
                      </div>
                      <div className="sunday-chips" role="group" aria-label={`${t.forDay}: ${t.thing}`}>
                        {[['Done', true], ['Still open', false]].map(([label, val]) => (
                          <button
                            key={label}
                            type="button"
                            className={`sunday-chip ${t.done === val ? 'sunday-chip--on' : ''}`}
                            aria-pressed={t.done === val}
                            onClick={() => markOneThing(t.setOn, val)}
                          >{label}</button>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="sunday-block">
              <h2 className="sunday-block__title">Hide personal details</h2>
              <p className="sunday-block__body">
                {hiddenTotal > 0
                  ? `Hidden now: ${Object.entries(exported.hidden).filter(([, n]) => n).map(([k, n]) => `${n} ${HIDDEN_LABELS[k]}`).join(', ')}.`
                  : 'Emails, links, handles and long numbers are hidden automatically. Add more below.'}
                {autoNames.length > 0 && ' Names you wrote in “With whom?”, “Who did you help?” and training notes are hidden everywhere.'}
                {' '}Add any other names by tapping them below, or type them, to hide them too.
              </p>
              {possibleNames.length > 0 && (
                <div className="sunday-chips" role="group" aria-label="Possible names">
                  {possibleNames.slice(0, 20).map(({ word }) => (
                    <button key={word} type="button" className="sunday-chip" onClick={() => setWords([...hideWords, word])}>
                      Hide “{word}”
                    </button>
                  ))}
                </div>
              )}
              <form
                className="sunday-hide-form"
                onSubmit={(e) => { e.preventDefault(); if (newWord.trim()) { setWords([...hideWords, newWord]); setNewWord('') } }}
              >
                <input
                  className="sunday-input"
                  value={newWord}
                  onChange={(e) => setNewWord(e.target.value)}
                  placeholder="Another word to hide"
                  aria-label="Another word to hide"
                />
                <button type="submit" className="sunday-chip">Hide</button>
              </form>
              {hideWords.length > 0 && (
                <div className="sunday-chips" role="group" aria-label="Words being hidden">
                  {hideWords.map((w) => (
                    <button key={w} type="button" className="sunday-chip sunday-chip--on" aria-label={`Show ${w} again`}
                      onClick={() => setWords(hideWords.filter((x) => x !== w))}>
                      {w} ×
                    </button>
                  ))}
                </div>
              )}
              <details className="sunday-preview">
                <summary>See exactly what will be copied</summary>
                <textarea ref={promptRef} className="sunday-preview__text" readOnly value={promptText} spellCheck={false} />
              </details>
            </div>

            <button type="button" className="sunday-page__primary" onClick={handleCopy}>Copy for your AI →</button>
            <button type="button" className="sunday-page__secondary" onClick={() => updateState({ step: 'local' })}>
              See my week without the AI
            </button>
            {copyFailed && <p className="sunday-page__warning" role="alert">Copy didn’t work here. The text is selected below; copy it by hand.</p>}
          </section>
        ) : step === 'paste' ? (
          <section aria-labelledby="sunday-paste">
            <h1 id="sunday-paste" className="sunday-page__title">Paste the reply</h1>
            <p className="sunday-page__intro">
              {copied ? 'Copied. ' : ''}Paste it into a new chat with your AI. Copy its whole reply and paste it here. One paste is all it needs.
            </p>
            <textarea
              className="sunday-page__paste"
              placeholder='{ "kaizen": "week-doc", … }'
              value={pasteText}
              onChange={(e) => { setPasteText(e.target.value); setPasteError(null) }}
              aria-label="The AI’s reply"
            />
            {pasteError && <p className="sunday-page__error" role="alert">{pasteError}</p>}
            <button type="button" className="sunday-page__primary" onClick={handleRead}>Read the reply →</button>
            <button type="button" className="sunday-page__secondary" onClick={() => updateState({ step: 'review' })}>
              ← Back to review and copy again
            </button>
          </section>
        ) : (
          <section aria-labelledby="sunday-findings">
            <h1 id="sunday-findings" className="sunday-page__title">Your week</h1>
            <p className="sunday-page__intro">{stats.nightsLogged} of 6 nights logged.</p>
            {warnings.length > 0 && <p className="sunday-page__warning">{warnings.join(' ')}</p>}

            <MoodChart moods={stats.moods} />
            <PreceptChart nights={week.nights} counts={counts} />
            <TendChart tend={stats.tend} moods={stats.moods} />
            <PracticeChart nights={week.nights} />
            <MinutesChart nights={week.nights} total={counts.minutesSat} />
            <BedtimeChart nights={week.nights} bedtime={counts.bedtime} />
            <OneThingChart oneThings={stats.oneThings} done={stats.oneThingsDone} answered={stats.oneThingsAnswered} />
            <WordsList title="Who you helped" items={counts.helped} />
            <WordsList title="What you read" items={counts.sections} />

            {doc && (
            <div className="sunday-ai">
              <p className="sunday-ai__source">From your AI’s document</p>
              {doc.themes.length > 0 && (
                <div className="sunday-block">
                  <h2 className="sunday-block__title">What kept coming up</h2>
                  <ul className="sunday-list">
                    {doc.themes.map((t, i) => (
                      <li key={i}>{t.label}{t.days.length ? <span className="sunday-list__meta"> · {t.days.join(', ')}</span> : null}</li>
                    ))}
                  </ul>
                </div>
              )}
              {doc.patterns.length > 0 && (
                <div className="sunday-block">
                  <h2 className="sunday-block__title">Patterns</h2>
                  <ul className="sunday-list">{doc.patterns.map((p, i) => <li key={i}>{p}</li>)}</ul>
                </div>
              )}
              {doc.gaps.length > 0 && (
                <div className="sunday-block">
                  <h2 className="sunday-block__title">What is still open</h2>
                  <ul className="sunday-list">{doc.gaps.map((g, i) => <li key={i}>{g}</li>)}</ul>
                </div>
              )}
              {doc.questions.length > 0 && (
                <div className="sunday-block">
                  <h2 className="sunday-block__title">Questions for next week</h2>
                  <ul className="sunday-list">
                    {doc.questions.map((q) => <li key={q.id}>{q.text}<span className="sunday-list__meta"> · for {q.mood} nights</span></li>)}
                  </ul>
                </div>
              )}
              {!doc.themes.length && !doc.patterns.length && !doc.gaps.length && !doc.questions.length && (
                <p className="sunday-block__body">The AI found too little to say this week. The charts above are the whole picture.</p>
              )}
            </div>
            )}

            <button type="button" className="sunday-page__primary" onClick={handleClose}>Close the week →</button>
            {doc ? (
              <button
                type="button"
                className="sunday-page__secondary"
                onClick={() => { setDoc(null); updateState({ step: 'paste' }) }}
              >
                Paste a different reply
              </button>
            ) : (
              <button type="button" className="sunday-page__secondary" onClick={() => updateState({ step: 'review' })}>
                Hand the week to an AI after all
              </button>
            )}
          </section>
        )}
      </div>
    </div>
  )
}
