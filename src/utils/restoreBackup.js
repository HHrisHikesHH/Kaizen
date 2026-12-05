/**
 * Restore a kaizen-memory ZIP into a folder handle (private storage, or a chosen folder).
 * Files with the same path are replaced; other files already there are left alone.
 */
import JSZip from 'jszip'
import { MEMORY_FILE_NAME } from './memoryStore'

function cleanSegments(path) {
  const parts = path.split('/').filter((p) => p !== '' && p !== '.')
  if (parts.some((p) => p === '..' || p.includes('\\') || p.includes('\0'))) return null
  return parts
}

export async function restoreMemoryBackup(file, targetHandle) {
  let zip
  try {
    zip = await JSZip.loadAsync(file)
  } catch {
    throw new Error('That file is not a ZIP Kaizen can read.')
  }

  const entries = []
  zip.forEach((relativePath, entry) => {
    if (entry.dir || relativePath.startsWith('__MACOSX/')) return
    const parts = cleanSegments(relativePath)
    if (parts === null) throw new Error('This ZIP contains an unsafe file path, so nothing was restored.')
    if (parts.length) entries.push({ parts, entry })
  })

  // Unzipping a folder-ZIP on a computer adds one wrapper folder; accept both shapes.
  const hasMemoryAt = (depth) => entries.some((e) => e.parts.length === depth + 1 && e.parts[depth] === MEMORY_FILE_NAME)
  let strip = 0
  if (!hasMemoryAt(0)) {
    const top = entries[0]?.parts[0]
    if (top && entries.every((e) => e.parts[0] === top) && hasMemoryAt(1)) strip = 1
    else throw new Error('This ZIP does not look like a Kaizen backup (no kaizen_memory.json).')
  }

  let written = 0
  for (const { parts, entry } of entries) {
    const rel = parts.slice(strip)
    if (rel.length === 0) continue
    let dir = targetHandle
    for (const name of rel.slice(0, -1)) dir = await dir.getDirectoryHandle(name, { create: true })
    const fileHandle = await dir.getFileHandle(rel[rel.length - 1], { create: true })
    const writable = await fileHandle.createWritable()
    try {
      await writable.write(await entry.async('arraybuffer'))
      await writable.close()
    } catch (error) {
      await writable.abort?.().catch(() => {})
      throw error
    }
    written += 1
  }
  return { files: written }
}
