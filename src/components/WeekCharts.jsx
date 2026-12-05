import { MOOD_OPTIONS } from './NightFlow'
import { DAYS } from '../utils/sunday/weekExport'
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
      {!moods.some((m) => m.logged) && <p className="week-chart__note">No nights logged this week.</p>}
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
                    <Dot on={on} label={`${row.label}, ${DAYS[i]}: ${on ? 'yes' : moods[i].logged ? 'no' : 'not logged'}`} />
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
