import { ShieldCheck, X } from 'lucide-react'
import type { AdminVisit } from '../api/authApi'
import { visitLine } from './visitLine'
import styles from './planner.module.css'

/**
 * Revision step 7: the Teacher's note after the school's KIDDEX Admin opened their
 * classes (Admin mode). The Admin never enters quietly (RA 10173 transparency).
 * Same place as the password sticky note: laptop in the top bar, phone in the
 * bottom-right corner. X closes it until the next visit. Only the Teacher sees it.
 */
export function AdminVisitNote({ visit, phone, onHide }: { visit: AdminVisit; phone: boolean; onHide: () => void }) {
  return (
    <aside className={`${styles.note} ${styles.visitNote} ${phone ? styles.notePhone : ''}`} aria-label="Admin visit">
      <span className={styles.noteTape} aria-hidden="true" />
      <ShieldCheck className={styles.noteKey} size={26} strokeWidth={2.4} aria-hidden="true" />
      <div className={styles.noteText}>
        <b>The Admin opened your classes.</b>
        <span className={styles.visitWhen}>{visitLine(visit)}</span>
      </div>
      <button type="button" className={styles.noteClose} aria-label="Hide this note" onClick={onHide}>
        <X size={18} strokeWidth={2.6} aria-hidden="true" />
      </button>
    </aside>
  )
}
