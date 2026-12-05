/**
 * Where Kaizen keeps its files.
 *
 *   'folder'  a visible folder the user picked (File System Access API; Chrome and Edge on desktop)
 *   'private' the browser's own hidden storage (OPFS). Works on phones, but the files
 *             are invisible, belong to one browser on one device, and are lost if the
 *             site's data is cleared. Backups matter more here.
 *   'none'    this browser can do neither
 */

const MODE_KEY = 'kaizen-storage-mode'
const PRIVATE_SINCE_KEY = 'kaizen-private-since'
export const PRIVATE_DIR = 'kaizen'

const privateHandles = new WeakSet()

function safeStorage() {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export function canPickFolder() {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function'
}

/** OPFS needs createWritable on file handles (Chrome, Edge, Firefox; Safari lacked it at last check). */
export function canUsePrivateStorage() {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.storage?.getDirectory === 'function' &&
    typeof FileSystemFileHandle !== 'undefined' &&
    'createWritable' in FileSystemFileHandle.prototype
  )
}

export function getStorageSupport() {
  if (canPickFolder()) return 'folder'
  if (canUsePrivateStorage()) return 'private'
  return 'none'
}

export function isPrivateHandle(handle) {
  return !!handle && privateHandles.has(handle)
}

export function getStoredMode() {
  return safeStorage()?.getItem(MODE_KEY) ?? null
}

export async function openPrivateStore() {
  const root = await navigator.storage.getDirectory()
  const dir = await root.getDirectoryHandle(PRIVATE_DIR, { create: true })
  privateHandles.add(dir)
  return dir
}

export function rememberPrivateMode() {
  const store = safeStorage()
  if (!store) throw new Error('This browser blocks the storage Kaizen needs to remember your choice.')
  store.setItem(MODE_KEY, 'private')
  if (!store.getItem(PRIVATE_SINCE_KEY)) store.setItem(PRIVATE_SINCE_KEY, new Date().toISOString())
}

export function getPrivateSince() {
  return safeStorage()?.getItem(PRIVATE_SINCE_KEY) ?? null
}

/** Ask the browser not to evict our storage. A request, not a guarantee. Resolves true/false/null (unknown). */
export async function requestPersistence() {
  try {
    if (typeof navigator.storage?.persist !== 'function') return null
    return await navigator.storage.persist()
  } catch {
    return null
  }
}

export async function isPersisted() {
  try {
    if (typeof navigator.storage?.persisted !== 'function') return null
    return await navigator.storage.persisted()
  } catch {
    return null
  }
}

const BACKUP_KEY = 'kaizen-last-backup'
const REMINDER_AFTER_DAYS = 7
const DAY_MS = 86400000

export function recordBackup(now = new Date()) {
  safeStorage()?.setItem(BACKUP_KEY, now.toISOString())
}

export function getLastBackup() {
  return safeStorage()?.getItem(BACKUP_KEY) ?? null
}

/**
 * Whole days since the later of the last backup and the day private storage began,
 * or null when neither is known. A brand-new memory is not nagged on day one.
 */
export function daysSinceSafe({ lastBackup, since }, now = new Date()) {
  const stamps = [lastBackup, since].map((s) => (s ? Date.parse(s) : NaN)).filter((n) => !Number.isNaN(n))
  if (stamps.length === 0) return null
  return Math.max(0, Math.floor((now.getTime() - Math.max(...stamps)) / DAY_MS))
}

export function backupReminderDue(state, now = new Date()) {
  const days = daysSinceSafe(state, now)
  return days !== null && days >= REMINDER_AFTER_DAYS
}
