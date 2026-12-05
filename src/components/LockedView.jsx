import { Link } from 'react-router-dom'
import { useMemory } from '../context/MemoryContext'
import { formatDateDisplay } from '../utils/dailyEntry'
import { backupReminderDue, getLastBackup, getPrivateSince, isPrivateHandle } from '../utils/storageBackend'
import './LockedView.css'

export function LockedView({ dateStr, closingWord }) {
  const { folderHandle } = useMemory()
  const remind =
    isPrivateHandle(folderHandle) &&
    backupReminderDue({ lastBackup: getLastBackup(), since: getPrivateSince() })
  return (
    <div className="locked-view">
      <p className="locked-view__date">{formatDateDisplay(dateStr)}</p>
      {closingWord && (
        <p className="locked-view__word">"{closingWord}"</p>
      )}
      <p className="locked-view__status">Session complete.</p>
      <p className="locked-view__hint">
        Tonight&apos;s practice is complete. Return tomorrow.
      </p>
      {remind && (
        <p className="locked-view__backup">
          It&apos;s been a while since your last backup. <Link to="/settings">Back up now →</Link>
        </p>
      )}
    </div>
  )
}
