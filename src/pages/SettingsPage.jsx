import { useState, useEffect } from 'react'
import { useMemory } from '../context/MemoryContext'
import { createMemoryBackup, estimateMemorySize } from '../utils/backupManager'
import { connectChosenFolder, describeConnectError, readMemoryFile, updateMemoryFile } from '../utils/memoryStore'
import { canPickFolder, getLastBackup, isPersisted, isPrivateHandle, requestPersistence } from '../utils/storageBackend'
import { restoreMemoryBackup } from '../utils/restoreBackup'
import './SettingsPage.css'

export function SettingsPage() {
  const { folderHandle, setFolderHandle } = useMemory()
  const [memorySize, setMemorySize] = useState('—')
  const [backupStatus, setBackupStatus] = useState(null)
  const [name, setName] = useState('')
  const [nameTouched, setNameTouched] = useState(false)
  const [reconnectMessage, setReconnectMessage] = useState(null)
  const [showNewFolderWarning, setShowNewFolderWarning] = useState(false)
  const [pendingHandle, setPendingHandle] = useState(null)
  const [persisted, setPersisted] = useState(null)
  const [lastBackup, setLastBackup] = useState(() => getLastBackup())
  const [restoreMessage, setRestoreMessage] = useState(null)
  const isPrivate = isPrivateHandle(folderHandle)

  useEffect(() => {
    if (!folderHandle) return
    estimateMemorySize(folderHandle).then(setMemorySize)
  }, [folderHandle])

  useEffect(() => {
    if (!isPrivate) return
    requestPersistence().then(() => isPersisted()).then(setPersisted)
  }, [isPrivate])

  const handleRestore = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !folderHandle) return
    setRestoreMessage('Restoring…')
    try {
      const { files } = await restoreMemoryBackup(file, folderHandle)
      setRestoreMessage(`Restored ${files} files. Reopen Kaizen's pages to see them.`)
      estimateMemorySize(folderHandle).then(setMemorySize)
    } catch (err) {
      setRestoreMessage(err?.message || 'That backup could not be restored.')
    }
  }

  useEffect(() => {
    if (!folderHandle) return
    readMemoryFile(folderHandle).then((data) => {
      setName(data?.practitionerName ?? data?.name ?? '')
    })
  }, [folderHandle])

  const handleDownloadBackup = async () => {
    if (!folderHandle) return
    setBackupStatus('preparing')
    try {
      await createMemoryBackup(folderHandle)
      setBackupStatus('safe')
      setLastBackup(getLastBackup())
      setTimeout(() => setBackupStatus(null), 2800)
    } catch {
      setBackupStatus(null)
    }
  }

  const handleConnectDifferent = async () => {
    if (typeof window.showDirectoryPicker !== 'function') return
    setReconnectMessage(null)
    let handle
    try {
      handle = await window.showDirectoryPicker({ mode: 'readwrite' })
    } catch {
      return // User cancelled
    }
    // An existing memory is reconnected as it is. A folder without one waits
    // for the confirmation below. Any other error connects nothing.
    const result = await connectChosenFolder(handle, { createIfMissing: false })
    if (result.ok) {
      setFolderHandle(handle)
      setReconnectMessage('Memory reconnected. Welcome back.')
    } else if (result.reason === 'missing') {
      setPendingHandle(handle)
      setShowNewFolderWarning(true)
    } else {
      console.error(result.error)
      setReconnectMessage(describeConnectError(result.error, result.stage))
    }
  }

  const handleConfirmNewFolder = async () => {
    if (!pendingHandle) return
    const handle = pendingHandle
    setPendingHandle(null)
    setShowNewFolderWarning(false)
    // Checks again before writing, so a memory file that appeared meanwhile is kept.
    const result = await connectChosenFolder(handle)
    if (!result.ok) {
      console.error(result.error)
      setReconnectMessage(describeConnectError(result.error, result.stage))
      return
    }
    setFolderHandle(handle)
    setReconnectMessage(
      result.memory === 'created'
        ? 'A new memory has begun in this folder.'
        : 'This folder already held a memory, so Kaizen kept it as it was. Memory reconnected. Welcome back.'
    )
  }

  const handleCancelNewFolder = () => {
    setPendingHandle(null)
    setShowNewFolderWarning(false)
  }

  const handleNameBlur = async () => {
    if (!folderHandle || !nameTouched) return
    setNameTouched(false)
    await updateMemoryFile(folderHandle, {
      practitionerName: name.trim() || undefined,
      name: name.trim() || undefined,
    })
  }

  const folderName = isPrivate ? 'this browser (private storage)' : folderHandle?.name ?? '—'

  return (
    <div className="settings-page">
      <header className="settings-page__header">
        <h1 className="settings-page__title">Memory & Practice</h1>
        <p className="settings-page__subtitle">
          {isPrivate
            ? 'Everything Kaizen knows about you lives inside this browser. Guard it. It is yours alone.'
            : 'Everything Kaizen knows about you lives in the folder you chose. Guard it. It is yours alone.'}
        </p>
      </header>

      <section className="settings-page__section">
        <h2 className="settings-page__section-head">Your memory</h2>
        <p className="settings-page__folder">Connected to: {folderName}</p>
        <p className="settings-page__size">Your memory contains approximately {memorySize}</p>
        {isPrivate && (
          <div className="settings-page__notice" role="note">
            <p>
              These files are invisible and live only in this browser on this device.
              Clearing this site&apos;s data, or removing the browser, erases them.
              {persisted === true && ' Your browser has agreed to protect this storage, but a backup is still your real safety.'}
              {persisted === false && " Your browser hasn't promised to protect this storage."}
            </p>
            <p>
              {lastBackup
                ? `Last backup: ${new Date(lastBackup).toLocaleDateString()}.`
                : 'No backup yet.'}
            </p>
          </div>
        )}
        {reconnectMessage && (
          <p className="settings-page__message">{reconnectMessage}</p>
        )}
        <div className="settings-page__actions">
          <button
            type="button"
            className="settings-page__link settings-page__link--flame"
            onClick={handleDownloadBackup}
            disabled={backupStatus === 'preparing'}
          >
            {backupStatus === 'preparing' && 'Preparing your memory…'}
            {backupStatus === 'safe' && 'Your memory is safe. →'}
            {!backupStatus && (isPrivate ? 'Back up now (download ZIP) →' : 'Download memory as ZIP →')}
          </button>
          {canPickFolder() && (
            <button
              type="button"
              className="settings-page__link settings-page__link--ash"
              onClick={handleConnectDifferent}
            >
              Connect a different folder →
            </button>
          )}
          {isPrivate && (
            <label className="settings-page__link settings-page__link--ash settings-page__file">
              Restore from a backup ZIP →
              <input type="file" accept=".zip,application/zip" onChange={handleRestore} hidden />
            </label>
          )}
        </div>
        {restoreMessage && <p className="settings-page__message">{restoreMessage}</p>}
      </section>

      <section className="settings-page__section">
        <h2 className="settings-page__section-head">Continuing on a new device</h2>
        <div className="settings-page__prose">
          <p>If you are opening Kaizen on a new device:</p>
          <ol>
            <li>Transfer your kaizen-memory ZIP file to this device</li>
            <li>Open Kaizen on the new device</li>
            <li>On a phone, or when asked where to keep your memory, choose &quot;Restore a backup ZIP&quot; and pick the file. On Chrome with a folder, extract the ZIP and choose that folder instead.</li>
            <li>Your entire practice will be exactly as you left it</li>
          </ol>
          <p>Your data has never left your devices. There is no account. There is no server. There are only your files.</p>
        </div>
      </section>

      <section className="settings-page__section">
        <h2 className="settings-page__section-head">About Kaizen</h2>
        <div className="settings-page__prose settings-page__prose--about">
          <p>Kaizen is a daily ritual of honest self-observation — named after the Japanese philosophy of continuous improvement, rooted in the contemplative traditions of those who sat with themselves long enough to understand what they found.</p>
          <p>It asks for one honest hour each night. Nothing more. Nothing less.</p>
          <p>The data it gathers is not its purpose. The practice is its purpose. The data is simply what practice leaves behind — like the ash that remains after a fire has burned well.</p>
        </div>
        <p className="settings-page__version">Kaizen · v1.0</p>
      </section>

      <section className="settings-page__section">
        <h2 className="settings-page__section-head settings-page__section-head--small">Your name (optional)</h2>
        <p className="settings-page__name-hint">If set, your Sunday context will open with it. It is never used elsewhere.</p>
        <input
          type="text"
          className="settings-page__input"
          placeholder="leave empty for anonymity"
          value={name}
          onChange={(e) => { setName(e.target.value); setNameTouched(true) }}
          onBlur={handleNameBlur}
        />
      </section>

      {showNewFolderWarning && (
        <div className="settings-page__overlay" role="dialog" aria-modal="true">
          <div className="settings-page__modal">
            <p className="settings-page__modal-text">
              This folder does not appear to contain an existing Kaizen memory.
              Connecting will begin a new practice here.
              Your previous memory is not affected.
              Continue?
            </p>
            <div className="settings-page__modal-actions">
              <button type="button" className="settings-page__link settings-page__link--ash" onClick={handleCancelNewFolder}>
                close
              </button>
              <button type="button" className="settings-page__link settings-page__link--flame" onClick={handleConfirmNewFolder}>
                yes, continue →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
