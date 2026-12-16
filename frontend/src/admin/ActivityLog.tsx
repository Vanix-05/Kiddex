import {
  BookOpen,
  CheckCheck,
  ClipboardCheck,
  DoorClosed,
  DoorOpen,
  Gamepad2,
  KeyRound,
  type LucideIcon,
  Pencil,
  Power,
  Ticket,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { errorMessage } from '../teacher/api/client'
import { adminApi, type AdminLogRow } from './adminApi'
import { groupByDay, timeLabel } from './logDays'
import styles from './admin.module.css'

/** An icon for each kind of row (a pencil for anything else). */
const ICONS: Record<string, LucideIcon> = {
  mode_open: DoorOpen,
  mode_exit: DoorClosed,
  preview: Gamepad2,
  new_code: Ticket,
  student_remove: UserMinus,
  student_restore: UserPlus,
  student_delete: UserMinus,
  students_add: Users,
  parent_form: ClipboardCheck,
  section_add: Users,
  questions_approve: CheckCheck,
  lesson_upload: BookOpen,
  lesson_make: BookOpen,
  lesson_archive: BookOpen,
  lesson_restore: BookOpen,
  lesson_delete: BookOpen,
  account_add: UserPlus,
  account_reset: KeyRound,
  account_off: Power,
  account_on: Power,
  game_off: Gamepad2,
  game_on: Gamepad2,
}

type Filter = 'all' | AdminLogRow['kind']

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'mode', label: 'Admin mode' },
  { value: 'account', label: 'Accounts' },
  { value: 'games', label: 'Games' },
]

type LogState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; rows: AdminLogRow[] }

/**
 * The Admin page's Activity log tab (revision step 7): everything done with the
 * Admin account, newest first, by day. Admin mode rows (inside a Teacher's classes)
 * and Teacher account rows; a gold edge marks where each Admin mode visit starts
 * and ends. Read only: rows can't be edited or deleted (NIST SP 800-53 AU-9).
 * Loads each time the tab opens.
 */
export function ActivityLog() {
  const [state, setState] = useState<LogState>({ status: 'loading' })
  const [filter, setFilter] = useState<Filter>('all')

  const load = useCallback(async () => {
    setState({ status: 'loading' })
    try {
      setState({ status: 'ready', rows: await adminApi.log() })
    } catch (err) {
      setState({ status: 'error', message: errorMessage(err) })
    }
  }, [])

  useEffect(() => {
    // The first load; it only sets state after the answer comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load])

  const rows = state.status === 'ready' ? state.rows.filter((r) => filter === 'all' || r.kind === filter) : []

  return (
    <section aria-label="Activity log">
      <div className={styles.logBar}>
        <p className={styles.logNote}>Everything done with the Admin account, newest first. It can’t be edited or deleted.</p>
        <div className={styles.segmented} role="radiogroup" aria-label="Show">
          {FILTERS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={filter === value}
              className={filter === value ? `${styles.segment} ${styles.segmentOn}` : styles.segment}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {state.status === 'loading' && (
        <p className={styles.listMessage} role="status">
          Loading the Activity log…
        </p>
      )}
      {state.status === 'error' && (
        <div className={styles.listMessage} role="alert">
          <p>{state.message}</p>
          <button type="button" className={styles.secondaryButton} onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}
      {state.status === 'ready' && rows.length === 0 && (
        <p className={styles.listMessage}>
          {filter === 'all' ? 'Nothing yet. What you do with the Admin account will show here.' : 'Nothing of this kind yet.'}
        </p>
      )}

      {groupByDay(rows).map(({ day, rows: dayRows }) => (
        <div key={day}>
          <h2 className={styles.logDay}>{day}</h2>
          <ul className={styles.logList}>
            {dayRows.map((r) => {
              const Icon = ICONS[r.action] ?? Pencil
              const visit = r.action === 'mode_open' || r.action === 'mode_exit'
              return (
                <li key={r.id} className={visit ? `${styles.logItem} ${styles.logVisit}` : styles.logItem}>
                  <span className={`${styles.logIcon} ${r.kind === 'mode' ? styles.iconMode : styles.iconAccount}`} aria-hidden="true">
                    <Icon size={20} strokeWidth={2.3} />
                  </span>
                  <span className={styles.logText}>
                    {r.text}
                    {r.kind === 'mode' && r.teacherName && !visit && <span className={styles.logDetail}>In {r.teacherName}’s classes</span>}
                    {r.detail && <span className={styles.logDetail}>{r.detail}</span>}
                  </span>
                  <span className={styles.logMeta}>
                    <span className={styles.logTime}>{timeLabel(r.createdAt)}</span>
                    <span className={`${styles.logTag} ${r.kind === 'mode' ? styles.tagMode : styles.tagAccount}`}>
                      {r.kind === 'mode' ? 'Admin mode' : 'Account'}
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </section>
  )
}
