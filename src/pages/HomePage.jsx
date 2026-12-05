import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { useDailyEntry } from '../hooks/useDailyEntry'
import { useMemory } from '../context/MemoryContext'
import { getISOWeek, getDayOfWeek } from '../utils/dateHelpers'
import { refreshWeekSummaryFor } from '../utils/sessionSummary'
import { useWeekPlan } from '../hooks/useWeekPlan'
import { ClosingScreen } from '../components/ClosingScreen'
import { LockedView } from '../components/LockedView'
import { NightFlow } from '../components/NightFlow'
import './HomePage.css'

const JOURNALING_MIN_WORDS = 20
const CLOSING_FLOW_KEY = 'kaizen-closing-flow'

function countWords(text) {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length
}

export function HomePage() {
  const { folderHandle } = useMemory()
  const { entry, updateEntry, commitEntry, loading } = useDailyEntry()
  const now = new Date()
  const currentWeek = getISOWeek(now)
  const { plan: weekPlan, toggleIntention: toggleWeekIntention } = useWeekPlan(
    currentWeek.isoYear,
    currentWeek.isoWeek
  )
  const todayDayName = getDayOfWeek(now)
  const todayIntentions = (weekPlan?.intentions?.[todayDayName] ?? []).filter(Boolean)

  const [phase, setPhase] = useState('active') // 'active' | 'fading' | 'closing' | 'locked'
  const closingFlowStartedRef = useRef(false)
  const closingTimeoutsRef = useRef([])

  useEffect(() => {
    closingFlowStartedRef.current = false
    try {
      sessionStorage.removeItem(CLOSING_FLOW_KEY)
    } catch (_) {}
  }, [entry?.date])

  useEffect(() => {
    if (!entry?.sessionComplete || !entry?.divaExtinguished || phase !== 'active') return
    if (closingFlowStartedRef.current) return

    try {
      const closingFlowActive = sessionStorage.getItem(CLOSING_FLOW_KEY)
      if (closingFlowActive) {
        // Resuming after e.g. Strict Mode remount: show closing screen then locked
        setPhase('closing')
        const t = setTimeout(() => setPhase('locked'), 4000)
        closingTimeoutsRef.current = [t]
        return
      }
    } catch (_) {}

    setPhase('locked')
  }, [entry?.sessionComplete, entry?.divaExtinguished, phase])

  useEffect(() => {
    if (phase === 'locked') {
      closingFlowStartedRef.current = false
      try {
        sessionStorage.removeItem(CLOSING_FLOW_KEY)
      } catch (_) {}
    }
  }, [phase])

  const updateHabit = useCallback(
    (key, data) => {
      updateEntry({ habits: { [key]: data } })
    },
    [updateEntry]
  )

  const updateJournalEntry = useCallback(
    (text) => {
      const wordCount = countWords(text)
      updateEntry({
        journal: {
          entry: text,
          wordCount,
          timeSpent: entry?.journal?.timeSpent ?? 0,
        },
      })
      if (wordCount >= JOURNALING_MIN_WORDS && !entry?.habits?.journaling?.logged) {
        updateEntry({ habits: { journaling: { logged: true } } })
      }
    },
    [updateEntry, entry?.habits?.journaling?.logged]
  )


  const handleComplete = useCallback(() => {
    closingTimeoutsRef.current.forEach(clearTimeout)
    closingTimeoutsRef.current = []
    closingFlowStartedRef.current = true
    try {
      sessionStorage.setItem(CLOSING_FLOW_KEY, '1')
    } catch (_) {}
    setPhase('fading')
    // Save the completed entry first: the weekly summary is built from the
    // stored files, so it must not be generated until this write has landed.
    commitEntry({ sessionComplete: true, divaExtinguished: true }).then(({ entry: saved, saved: ok }) => {
      if (!ok || !folderHandle || !saved?.date) return
      refreshWeekSummaryFor(saved.date, folderHandle).catch((err) =>
        console.error('Failed to refresh week summary:', err)
      )
    })
    const t1 = setTimeout(() => setPhase('closing'), 1500)
    const t2 = setTimeout(() => setPhase('locked'), 5500)
    closingTimeoutsRef.current = [t1, t2]
  }, [commitEntry, folderHandle])

  useEffect(() => {
    return () => {
      closingTimeoutsRef.current.forEach(clearTimeout)
      closingTimeoutsRef.current = []
    }
  }, [])

  if (loading || !entry) {
    return (
      <div className="home-page home-page--loading">
        <span className="home-page__loader">…</span>
      </div>
    )
  }

  const locked = entry.sessionComplete && entry.divaExtinguished
  const showClosingScreen = phase === 'closing'

  if (locked && phase === 'locked') {
    return (
      <div className="home-page">
        <div className="home-page__glow home-page__glow--dim" aria-hidden />
        <div className="home-page__content">
          <LockedView dateStr={entry.date} closingWord={entry.closingWord} />
        </div>
      </div>
    )
  }

  return (
    <>
      {showClosingScreen &&
        createPortal(
          <ClosingScreen
            variant={
              entry?.date &&
              new Date(entry.date + 'T12:00:00').getDay() === 6
                ? 'saturday'
                : 'default'
            }
          />,
          document.body
        )}

      {createPortal(
        <NightFlow
          entry={entry}
          updateEntry={updateEntry}
          updateHabit={updateHabit}
          onJournalChange={updateJournalEntry}
          todayIntentions={todayIntentions}
          onToggleIntention={(id) => toggleWeekIntention(todayDayName, id)}
          onComplete={handleComplete}
          extinguishing={phase !== 'active'}
        />,
        document.body
      )}
    </>
  )
}
