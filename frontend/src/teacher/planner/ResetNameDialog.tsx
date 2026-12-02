import { useRef, useState } from 'react'
import { Check, RotateCcw, X } from 'lucide-react'
import { usePhoneSideways } from '../../hooks/usePhoneSideways'
import { errorMessage } from '../api/client'
import type { Student } from '../data/types'
import { useResetName } from '../data/useTeacherData'
import { Popup } from './Dialogs'
import { StudentPill } from './NewCodeDialog'
import dialogs from './dialogs.module.css'
import styles from './newCode.module.css'

/**
 * Reset name? (from a row's ⋯). For a name that isn't OK: it is erased and hidden
 * in the Lobby right away, and the Student types a new one on the boat ticket
 * the next time they open the Lobby. Focus starts on Cancel; Esc closes.
 */
export function ResetNameDialog({ student, onClose }: { student: Student; onClose: () => void }) {
  const reset = useResetName()
  const phone = usePhoneSideways()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  const go = async () => {
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      await reset(student.id)
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  return (
    <Popup
      title="Reset name?"
      icon={<RotateCcw size={32} strokeWidth={2.4} />}
      split={phone}
      aside={<StudentPill student={student} short={phone} />}
      onClose={onClose}
      initialFocus={cancelRef}
    >
      <ul className={styles.lines}>
        <li>
          <span className={`${styles.tile} ${styles.tileRed}`} aria-hidden="true">
            <X size={16} strokeWidth={3} />
          </span>
          “{student.name}” is erased, and hidden in the Lobby right away.
        </li>
        <li>
          <span className={`${styles.tile} ${styles.tileBlue}`} aria-hidden="true">
            <RotateCcw size={16} strokeWidth={2.6} />
          </span>
          Next time they open the Lobby, they type a new name.
        </li>
        <li>
          <span className={`${styles.tile} ${styles.tileGreen}`} aria-hidden="true">
            <Check size={16} strokeWidth={3} />
          </span>
          Their buddy, stars and progress stay the same.
        </li>
      </ul>
      {error && (
        <p className={dialogs.error} role="alert">
          {error}
        </p>
      )}
      <div className={dialogs.row}>
        <button ref={cancelRef} type="button" className={dialogs.stay} onClick={onClose}>
          Cancel
        </button>
        <button type="button" className={dialogs.leave} disabled={saving} onClick={go}>
          <RotateCcw size={20} strokeWidth={2.4} aria-hidden="true" /> {saving ? 'Resetting…' : 'Reset name'}
        </button>
      </div>
    </Popup>
  )
}
