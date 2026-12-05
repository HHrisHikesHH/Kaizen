import { describe, it, expect, vi } from 'vitest'
import JSZip from 'jszip'
import { MEMORY_FILE_NAME, connectChosenFolder } from '../../src/utils/memoryStore.js'
import { restoreMemoryBackup } from '../../src/utils/restoreBackup.js'
import { backupReminderDue, daysSinceSafe } from '../../src/utils/storageBackend.js'
import { createFakeFileSystem } from '../support/fakeFileSystem.js'

describe('private storage connection (no exclusive lock)', () => {
  it('connects in a browser that ignores the createWritable mode option', async () => {
    const fs = createFakeFileSystem().ignoreWritableMode()
    const saveHandle = vi.fn(async () => {})
    const result = await connectChosenFolder(fs.root, { saveHandle, exclusive: false })
    expect(result).toEqual({ ok: true, memory: 'created' })
    expect(JSON.parse(fs.read(MEMORY_FILE_NAME)).initialized).toBe(true)
    expect(saveHandle).toHaveBeenCalledOnce()
  })

  it('still never replaces an existing memory', async () => {
    const fs = createFakeFileSystem({ files: { [MEMORY_FILE_NAME]: '{"name":"keep"}' } }).ignoreWritableMode()
    const result = await connectChosenFolder(fs.root, { saveHandle: async () => {}, exclusive: false })
    expect(result).toEqual({ ok: true, memory: 'existing' })
    expect(fs.read(MEMORY_FILE_NAME)).toBe('{"name":"keep"}')
  })
})

async function zipOf(files) {
  const zip = new JSZip()
  for (const [path, content] of Object.entries(files)) zip.file(path, content)
  return zip.generateAsync({ type: 'uint8array' })
}

describe('restoreMemoryBackup', () => {
  it('restores files at the root of the ZIP, including nested folders', async () => {
    const fs = createFakeFileSystem()
    const data = await zipOf({
      [MEMORY_FILE_NAME]: '{"initialized":true}',
      '2026/12/2026-12-05.json': '{"date":"2026-12-05"}',
    })
    const out = await restoreMemoryBackup(data, fs.root)
    expect(out.files).toBe(2)
    expect(fs.read('2026/12/2026-12-05.json')).toBe('{"date":"2026-12-05"}')
  })

  it('accepts a ZIP with one wrapper folder (an extracted-then-rezipped backup)', async () => {
    const fs = createFakeFileSystem()
    const data = await zipOf({ [`kaizen/${MEMORY_FILE_NAME}`]: '{"a":1}', 'kaizen/2026/12/x.json': '{}' })
    await restoreMemoryBackup(data, fs.root)
    expect(fs.read(MEMORY_FILE_NAME)).toBe('{"a":1}')
    expect(fs.read('2026/12/x.json')).toBe('{}')
  })

  it('refuses a ZIP that is not a Kaizen backup and writes nothing', async () => {
    const fs = createFakeFileSystem()
    await expect(restoreMemoryBackup(await zipOf({ 'notes.txt': 'hi' }), fs.root)).rejects.toThrow(/Kaizen backup/)
    expect(fs.list()).toEqual([])
  })

  it('cannot write outside the target folder (the ZIP library flattens ../ paths)', async () => {
    const fs = createFakeFileSystem()
    const data = await zipOf({ [MEMORY_FILE_NAME]: '{}', '../evil.json': '{}' })
    await restoreMemoryBackup(data, fs.root)
    expect(fs.list().sort()).toEqual(['evil.json', MEMORY_FILE_NAME])
  })

  it('refuses something that is not a ZIP', async () => {
    const fs = createFakeFileSystem()
    await expect(restoreMemoryBackup(new Uint8Array([1, 2, 3]), fs.root)).rejects.toThrow(/not a ZIP/)
  })
})

describe('backup reminder', () => {
  const now = new Date('2026-12-20T12:00:00Z')
  it('does not nag a brand-new memory', () => {
    expect(backupReminderDue({ lastBackup: null, since: '2026-12-19T12:00:00Z' }, now)).toBe(false)
  })
  it('is due a week after the later of last backup and start', () => {
    expect(backupReminderDue({ lastBackup: null, since: '2026-12-10T12:00:00Z' }, now)).toBe(true)
    expect(backupReminderDue({ lastBackup: '2026-12-18T12:00:00Z', since: '2026-12-01T12:00:00Z' }, now)).toBe(false)
  })
  it('is never due when nothing is known', () => {
    expect(daysSinceSafe({ lastBackup: null, since: null }, now)).toBeNull()
    expect(backupReminderDue({ lastBackup: null, since: null }, now)).toBe(false)
  })
})
