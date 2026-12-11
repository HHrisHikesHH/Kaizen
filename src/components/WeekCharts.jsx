import { MOOD_OPTIONS } from './NightFlow'
import { DAYS } from '../utils/sunday/weekExport'
import { PRECEPTS, normalisePrecepts } from '../utils/precepts'
import { bedtimeToMinutesAfterNoon } from '../utils/entryFields'
import './WeekCharts.css'

const MOOD_ROWS = ['grateful', 'at peace', 'unclear', 'unsettled', 'heavy']

function DayHeader({ moods }) {
  return (
    <thead>
      <tr>
        <th scope="col"><span className="visually-hidden">Row</span></th>
        {DAYS.map((d, i) => (
          <th key={d} scope="col" className={moods && !moods[i].logged ? 'week-chart__day--off' : ''}>
            {d}
          </th>
        ))}
      </tr>
    </thead>
  )
}

function Dot({ on, label }) {
  return (
    <span
      className={`week-chart__dot ${on ? 'week-chart__dot--on' : ''}`}
      title={label}
      role="img"
      aria-label={label}
    />
  )
}

/** Mood through the week: one row per mood, a dot on the night it was chosen. */
export function MoodChart({ moods }) {
  const custom = moods.some((m) => m.logged && m.mood && !MOOD_OPTIONS.includes(m.mood))
  const rows = custom ? [...MOOD_ROWS, 'own word'] : MOOD_ROWS
  return (
    <figure className="week-chart">
      <figcaption className="week-chart__title">Mood through the week</figcaption>
      <table className="week-chart__grid">
        <DayHeader moods={moods} />
        <tbody>
          {rows.map((row) => (
            <tr key={row}>
              <th scope="row">{row}</th>
              {moods.map((m) => {
                const isOwn = row === 'own word' && m.mood && !MOOD_OPTIONS.includes(m.mood)
                const on = m.logged && (m.mood === row || isOwn)
                return (
                  <td key={m.day}>
                    {on
                      ? <Dot on label={`${m.day}: ${m.mood}`} />
                      : <span className="week-chart__empty" aria-hidden />}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {!moods.some((m) => m.logged) && <p className="week-chart__note">Nights you log will appear here.</p>}
    </figure>
  )
}

/** What you tended to: four rows, filled dot on nights it was tapped. */
export function TendChart({ tend, moods }) {
  return (
    <figure className="week-chart">
      <figcaption className="week-chart__title">What you tended to</figcaption>
      <table className="week-chart__grid">
        <DayHeader moods={moods} />
        <tbody>
          {tend.map((row) => {
            const count = row.days.filter(Boolean).length
            return (
              <tr key={row.key}>
                <th scope="row">{row.label} <span className="week-chart__count">{count}</span></th>
                {row.days.map((on, i) => (
                  <td key={DAYS[i]}>
                    {moods[i].minimal && !on
                      // A "let today pass" night didn't ask about tending: not a miss.
                      ? <span className="week-chart__empty" role="img" title={`${DAYS[i]}: short night`} aria-label={`${row.label}, ${DAYS[i]}: short night`} />
                      : <Dot on={on} label={`${row.label}, ${DAYS[i]}: ${on ? 'yes' : moods[i].logged ? 'no' : 'not logged'}`} />}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </figure>
  )
}

/** The one thing for the next day, as answered on the review screen. */
export function OneThingChart({ oneThings, done, answered }) {
  if (!oneThings.length) return null
  return (
    <figure className="week-chart">
      <figcaption className="week-chart__title">
        Tomorrow’s one thing: {done} of {oneThings.length} done
        {answered < oneThings.length ? ` (${oneThings.length - answered} not answered)` : ''}
      </figcaption>
      <ul className="week-chart__things">
        {oneThings.map((t) => (
          <li key={t.setOn}>
            <Dot on={t.done === true} label={t.done === true ? 'done' : t.done === false ? 'not done' : 'not answered'} />
            <span className="week-chart__thing-day">{t.forDay}</span>
            <span className="week-chart__thing-text">{t.thing}</span>
          </li>
        ))}
      </ul>
    </figure>
  )
}

/** Precepts: one row per precept. Filled = kept, dashed ring = to return to, faint = not recorded. No red. */
export function PreceptChart({ nights, counts }) {
  if (!counts.precepts.recorded) return null
  const moods = nights.map((n) => ({ logged: n.logged }))
  return (
    <figure className="week-chart">
      <figcaption className="week-chart__title">
        Trainings: {counts.precepts.kept} kept, {counts.precepts.toReturnTo} to return to
        <span className="week-chart__sub"> · {counts.precepts.recorded} {counts.precepts.recorded === 1 ? 'night' : 'nights'} recorded</span>
      </figcaption>
      <table className="week-chart__grid">
        <DayHeader moods={moods} />
        <tbody>
          {PRECEPTS.map(({ key, label }) => (
            <tr key={key}>
              <th scope="row">{label}</th>
              {nights.map((n) => {
                const p = n.logged ? normalisePrecepts(n.precepts) : null
                if (!p) return <td key={n.day}><span className="week-chart__empty" role="img" aria-label={`${label}, ${n.day}: not recorded`} /></td>
                const kept = p[key].kept
                return (
                  <td key={n.day}>
                    <span
                      className={`week-chart__dot ${kept ? 'week-chart__dot--on' : 'week-chart__dot--noted'}`}
                      role="img"
                      title={`${label}, ${n.day}: ${kept ? 'kept' : 'to return to'}`}
                      aria-label={`${label}, ${n.day}: ${kept ? 'kept' : 'to return to'}`}
                    />
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {counts.precepts.notes.length > 0 && (
        <div className="week-chart__notes">
          <p className="week-chart__notes-title">Your notes</p>
          <ul>
            {counts.precepts.notes.map((x, i) => (
              <li key={i}><span className="week-chart__thing-day">{x.day}</span> {x.label}: {x.note}</li>
            ))}
          </ul>
        </div>
      )}
    </figure>
  )
}

/** Yes/no practices through the week, with a neutral count per row. */
export function PracticeChart({ nights }) {
  const rows = [
    { key: 'strength', label: 'Strength', on: (n) => n.strength },
    { key: 'phone', label: 'Phone away', on: (n) => n.phoneAway === true },
    { key: 'helped', label: 'Helped', on: (n) => !!n.helped },
    { key: 'read', label: 'Read a section', on: (n) => !!n.section },
  ]
  if (!nights.some((n) => n.logged && rows.some((r) => r.on(n)))) return null
  const moods = nights.map((n) => ({ logged: n.logged }))
  return (
    <figure className="week-chart">
      <figcaption className="week-chart__title">People and practice</figcaption>
      <table className="week-chart__grid">
        <DayHeader moods={moods} />
        <tbody>
          {rows.map((r) => {
            const days = nights.map((n) => n.logged && r.on(n))
            return (
              <tr key={r.key}>
                <th scope="row">{r.label} <span className="week-chart__count">{days.filter(Boolean).length}</span></th>
                {days.map((on, i) => (
                  <td key={DAYS[i]}>
                    {on
                      ? <Dot on label={`${r.label}, ${DAYS[i]}`} />
                      : <span className="week-chart__empty" aria-hidden />}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </figure>
  )
}

/** Minutes sat: one bar per night, height by minutes, value labelled under the bar. */
export function MinutesChart({ nights, total }) {
  if (!total) return null
  const max = Math.max(...nights.map((n) => n.minutesSat || 0), 1)
  return (
    <figure className="week-chart">
      <figcaption className="week-chart__title">Minutes sat: {total}</figcaption>
      <div
        className="week-chart__bars"
        role="img"
        aria-label={`Minutes sat each night: ${nights.map((n) => `${n.day} ${n.logged ? n.minutesSat || 0 : 'not logged'}`).join(', ')}`}
      >
        {nights.map((n) => {
          const m = n.logged ? n.minutesSat || 0 : 0
          return (
            <div key={n.day} className="week-chart__bar-col" title={`${n.day}: ${m} min`} aria-hidden>
              <div className="week-chart__bar-track" aria-hidden>
                {m > 0 && <div className="week-chart__bar" style={{ height: `${Math.max(6, (m / max) * 100)}%` }} />}
              </div>
              <span className="week-chart__bar-value">{m || '·'}</span>
              <span className="week-chart__bar-day">{n.day}</span>
            </div>
          )
        })}
      </div>
    </figure>
  )
}

/** Bedtime: each night's time, placed on a 20:00–02:00 track, with the average. */
export function BedtimeChart({ nights, bedtime }) {
  if (!bedtime.recorded) return null
  // 20:00 → 0%, 02:00 → 100% (minutes after noon: 480 … 840), clamped.
  const pos = (t) => {
    const m = bedtimeToMinutesAfterNoon(t)
    return Math.min(100, Math.max(0, ((m - 480) / 360) * 100))
  }
  return (
    <figure className="week-chart">
      <figcaption className="week-chart__title">
        Bedtime{bedtime.average ? <span className="week-chart__sub"> · average {bedtime.average}</span> : null}
      </figcaption>
      <ul className="week-chart__bedtimes">
        {nights.map((n) => (
          <li key={n.day}>
            <span className="week-chart__thing-day">{n.day}</span>
            <span className="week-chart__time-track" aria-hidden>
              {n.logged && n.bedtime && <span className="week-chart__time-dot" style={{ left: `${pos(n.bedtime)}%` }} title={`${n.day}: ${n.bedtime}`} />}
            </span>
            <span className="week-chart__time-value">{n.logged && n.bedtime ? n.bedtime : '·'}</span>
          </li>
        ))}
        <li className="week-chart__time-axis" aria-hidden>
          <span /><span className="week-chart__time-track week-chart__time-track--axis"><span>20:00</span><span>23:00</span><span>02:00</span></span><span />
        </li>
      </ul>
    </figure>
  )
}

/** Plain lines in the person's own words: sections read and who they helped. */
export function WordsList({ title, items }) {
  if (!items.length) return null
  return (
    <figure className="week-chart">
      <figcaption className="week-chart__title">{title}</figcaption>
      <ul className="week-chart__things">
        {items.map((x, i) => (
          <li key={i}><span className="week-chart__thing-day">{x.day}</span><span className="week-chart__thing-text">{x.text}</span></li>
        ))}
      </ul>
    </figure>
  )
}
