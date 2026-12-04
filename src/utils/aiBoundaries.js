/**
 * The AI's role and limits, shared by every context package Kaizen generates
 * (Sunday, monthly, quarterly, half-year, yearly).
 *
 * Source: docs/product-foundation.md section 9 and decisions D10 (role
 * wording) and D13 (safety line). Keep the wording identical across packages
 * so the AI is told the same thing at every rhythm.
 */

export const AI_ROLE = 'You are a careful, curious reflection partner. Not a therapist or teacher.'

export const MISSING_RECORDS =
  'Missing records can mean not done, done but not logged, rest, or illness. Never assume. Ask only if the person wants to explore it.'

export const SAFETY_LINE =
  'If the person describes a risk of harm to themselves or anyone else, step out of this reflective role and gently encourage them to contact appropriate support: someone they trust, a doctor, a local emergency number or a crisis line.'

/** Appends the shared role and boundaries block to a package's lines. */
export function pushAIBoundaries(lines) {
  lines.push(AI_ROLE)
  lines.push(MISSING_RECORDS)
  lines.push(SAFETY_LINE)
  lines.push('')
}
