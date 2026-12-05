/**
 * Loading today's entry for the Home page. The page waits on this: if it
 * never resolves to an entry, Home shows only "…" (regression from 970022c).
 */
import { describe, it, expect } from 'vitest'
import { loadEntryForDate, defaultEntry } from '../../src/utils/dailyEntry.js'
import { createFakeFileSystem } from '../support/fakeFileSystem.js'

const DAY = '2026-12-05'
const PATH = '2026/12/2026-12-05.json'

describe('loadEntryForDate', () => {
  it('returns a fresh default entry when nothing is saved', async () => {
    const { root } = createFakeFileSystem({ files: {} })
    expect(await loadEntryForDate(root, DAY)).toEqual(defaultEntry(DAY))
  })

  it('returns what is saved, so a returning user sees their own entry', async () => {
    const saved = { ...defaultEntry(DAY), mood: 'peaceful', closingWord: 'steady', sessionComplete: true }
    const { root } = createFakeFileSystem({ files: { [PATH]: JSON.stringify(saved) } })
    const loaded = await loadEntryForDate(root, DAY)
    expect(loaded).toMatchObject({ mood: 'peaceful', closingWord: 'steady', sessionComplete: true })
  })

  it('adds fields an older saved file does not have', async () => {
    const { root } = createFakeFileSystem({ files: { [PATH]: JSON.stringify({ date: DAY, mood: 'calm' }) } })
    const loaded = await loadEntryForDate(root, DAY)
    expect(loaded.mood).toBe('calm')
    expect(loaded.habits).toEqual(defaultEntry(DAY).habits)
    expect(loaded.journal.prompt).toBe(defaultEntry(DAY).journal.prompt)
  })

  it('falls back to a default entry when the saved file is unreadable', async () => {
    const { root } = createFakeFileSystem({ files: { [PATH]: '{ not json' } })
    expect(await loadEntryForDate(root, DAY)).toEqual(defaultEntry(DAY))
  })

  it('falls back to a default entry when there is no folder', async () => {
    expect(await loadEntryForDate(null, DAY)).toEqual(defaultEntry(DAY))
  })
})
