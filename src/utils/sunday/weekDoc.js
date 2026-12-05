/**
 * Read the AI's pasted reply. It is untrusted input: parse it as JSON only,
 * keep only known fields of the right type and size, and never render it as
 * HTML (React text nodes only).
 */

import { questionBank } from '../nightQuestions'
import {
  DAYS, MAX_THEMES, MAX_PATTERNS, MAX_GAPS, MAX_QUESTIONS, LABEL_MAX, LINE_MAX,
} from './weekExport'

export const DOC_FORMAT = 'kaizen-week-doc-v1'
export const MAX_PASTE = 20000
const KNOWN_KEYS = new Set(['kaizen', 'version', 'week', 'themes', 'patterns', 'gaps', 'questionIds'])

// Control characters and bidi overrides could disguise text; drop them.
const UNSAFE_CHARS = /[\u0000-\u0008\u000B-\u001F\u007F‪-‮⁦-⁩]/g

function cleanString(v, max) {
  if (typeof v !== 'string') return null
  const s = v.replace(UNSAFE_CHARS, '').replace(/\s+/g, ' ').trim()
  if (!s) return null
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s
}

/** Find the JSON object inside a reply that may carry a code fence or stray words. */
export function extractJson(raw) {
  const text = String(raw || '')
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const body = fenced ? fenced[1] : text
  const start = body.indexOf('{')
  const end = body.lastIndexOf('}')
  if (start === -1 || end <= start) return null
  return body.slice(start, end + 1)
}

const fail = (error) => ({ error })

/**
 * Returns { doc, warnings } or { error }.
 * `expectedWeek` is "YYYY-Www"; a reply for another week is refused.
 */
export function parseWeekDoc(raw, expectedWeek) {
  if (!raw || !String(raw).trim()) return fail('Paste the AI’s whole reply first.')
  if (String(raw).length > MAX_PASTE) return fail('That is much longer than a week document. Paste only the AI’s reply.')

  const json = extractJson(raw)
  if (!json) return fail('No document found. The reply should be one block starting with { and ending with }.')

  let data
  try {
    data = JSON.parse(json)
  } catch {
    return fail('The reply isn’t valid JSON. Ask the AI: “Reply again with only the JSON object.”')
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return fail('The reply isn’t a week document.')
  if (data.kaizen !== 'week-doc' || data.version !== 1) {
    return fail('This isn’t a Kaizen week document. Copy the request again and start a new chat.')
  }
  if (data.week !== expectedWeek) {
    return fail(`This document is for ${String(data.week).slice(0, 12) || 'another week'}, not ${expectedWeek}.`)
  }

  const warnings = []
  const extra = Object.keys(data).filter((k) => !KNOWN_KEYS.has(k))
  if (extra.length) warnings.push('Some extra fields in the reply were ignored.')

  const listOf = (key, max) => {
    const v = data[key]
    if (v == null) return []
    if (!Array.isArray(v)) {
      warnings.push(`“${key}” was not a list and was ignored.`)
      return []
    }
    if (v.length > max) warnings.push(`Only the first ${max} “${key}” were kept.`)
    return v.slice(0, max)
  }

  const themes = listOf('themes', MAX_THEMES)
    .map((t) => {
      if (!t || typeof t !== 'object') return null
      const label = cleanString(t.label, LABEL_MAX)
      if (!label) return null
      const days = Array.isArray(t.days) ? DAYS.filter((d) => t.days.includes(d)) : []
      return { label, days }
    })
    .filter(Boolean)

  const lines = (key, max) => listOf(key, max).map((s) => cleanString(s, LINE_MAX)).filter(Boolean)
  const patterns = lines('patterns', MAX_PATTERNS)
  const gaps = lines('gaps', MAX_GAPS)

  const bank = new Map(questionBank().map((q) => [q.id, q]))
  const ids = listOf('questionIds', MAX_QUESTIONS)
  const questions = []
  ids.forEach((id) => {
    const q = typeof id === 'string' ? bank.get(id) : null
    if (q && !questions.some((x) => x.id === q.id)) questions.push({ id: q.id, mood: q.mood, text: q.text })
  })
  if (ids.length && questions.length < ids.length) warnings.push('Questions not in Kaizen’s own list were left out.')

  return {
    doc: { format: DOC_FORMAT, week: expectedWeek, themes, patterns, gaps, questions },
    warnings,
  }
}
