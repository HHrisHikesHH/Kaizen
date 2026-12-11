import { useState } from 'react'
import { connectChosenFolder, connectPrivateStore, describeConnectError } from '../utils/memoryStore'
import { canPickFolder } from '../utils/storageBackend'
import { restoreMemoryBackup } from '../utils/restoreBackup'
import './Onboarding.css'

export function Onboarding({ onComplete, setFolderHandle }) {
  const [step, setStep] = useState(1)
  const [picking, setPicking] = useState(false)
  const [chosenHandle, setChosenHandle] = useState(null)
  const [connectError, setConnectError] = useState(null)

  async function handleChooseFolder() {
    if (typeof showDirectoryPicker !== 'undefined') {
      setPicking(true)
      setConnectError(null)
      try {
        const handle = await showDirectoryPicker({ mode: 'readwrite' })
        // Keeps an existing kaizen_memory.json untouched; creates one only when
        // the folder genuinely has none. On any other error nothing is written,
        // the handle is not saved and onboarding stays on this step.
        const result = await connectChosenFolder(handle)
        if (!result.ok) {
          console.error(result.error)
          setConnectError(describeConnectError(result.error, result.stage))
          return
        }
        setChosenHandle(handle)
        setStep(3)
      } catch (err) {
        if (err.name !== 'AbortError') console.error(err)
      } finally {
        setPicking(false)
      }
    }
  }

  async function handleKeepInBrowser() {
    setPicking(true)
    setConnectError(null)
    try {
      const result = await connectPrivateStore()
      if (!result.ok) {
        console.error(result.error)
        setConnectError(describeConnectError(result.error, result.stage))
        return
      }
      setChosenHandle(result.handle)
      setStep(3)
    } finally {
      setPicking(false)
    }
  }

  async function handleRestoreBackup(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setPicking(true)
    setConnectError(null)
    try {
      const result = await connectPrivateStore()
      if (!result.ok) {
        console.error(result.error)
        setConnectError(describeConnectError(result.error, result.stage))
        return
      }
      await restoreMemoryBackup(file, result.handle)
      setChosenHandle(result.handle)
      setStep(3)
    } catch (err) {
      console.error(err)
      setConnectError(err?.message || 'That backup could not be restored. Your files are as you left them.')
    } finally {
      setPicking(false)
    }
  }

  function handleFinish() {
    if (chosenHandle) setFolderHandle(chosenHandle)
    onComplete()
  }

  return (
    <div className="onboarding">
      <div className="onboarding__inner">
        {step === 1 && (
          <>
            <h1 className="onboarding__heading">Welcome to Kaizen</h1>
            <p className="onboarding__subtext">
              A daily ritual of honest observation.
              Small steps. Every night. For as long as it takes.
            </p>
            <button
              type="button"
              className="onboarding__continue"
              onClick={() => setStep(2)}
            >
              continue →
            </button>
          </>
        )}

        {step === 2 && (canPickFolder() ? (
          <>
            <h1 className="onboarding__heading">Where shall we keep your memory?</h1>
            <p className="onboarding__body">
              Kaizen stores everything locally on your device.
              Private, local, and yours alone.
              <br /><br />
              Choose a folder where your journal, reflections, and growth
              will live. Guard it. Back it up. It will become something precious.
            </p>
            <button
              type="button"
              className="onboarding__choose"
              onClick={handleChooseFolder}
              disabled={picking}
            >
              {picking ? 'Choosing…' : 'Choose Folder'}
            </button>
            {connectError && (
              <p className="onboarding__hint" role="alert">{connectError}</p>
            )}
          </>
        ) : (
          <>
            <h1 className="onboarding__heading">Where shall we keep your memory?</h1>
            <p className="onboarding__body">
              Kaizen keeps everything on this device. Private, local, and yours alone.
              <br /><br />
              Here it will live inside this browser. You won&apos;t see the files, and
              clearing this site&apos;s data will erase them. So download a backup now and
              then. Kaizen will remind you.
            </p>
            <button
              type="button"
              className="onboarding__choose"
              onClick={handleKeepInBrowser}
              disabled={picking}
            >
              {picking ? 'Preparing…' : 'Keep it in this browser'}
            </button>
            <label className="onboarding__hint onboarding__restore">
              Moving from another device? <span className="onboarding__restore-link">Restore a backup ZIP</span>
              <input type="file" accept=".zip,application/zip" onChange={handleRestoreBackup} hidden />
            </label>
            {connectError && (
              <p className="onboarding__hint" role="alert">{connectError}</p>
            )}
          </>
        ))}

        {step === 3 && (
          <>
            <h1 className="onboarding__heading">One night at a time.</h1>
            <p className="onboarding__body">
              Open this app once each evening.
              Light the diya. Log your day honestly.
              Write what is true.
              Close it. Sleep.
              <br /><br />
              That is all. The rest takes care of itself.
            </p>
            <button
              type="button"
              className="onboarding__continue"
              onClick={handleFinish}
            >
              continue →
            </button>
          </>
        )}
      </div>
    </div>
  )
}
