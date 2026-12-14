import { Clock, ShieldCheck, X } from 'lucide-react'
import { startTransition, useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { paths } from '../routes/paths'
import { useSession } from '../session/session'
import { authApi } from '../teacher/api/authApi'
import { getAdminMode, minutesLeft } from './adminMode'
import styles from './adminMode.module.css'

/** How often the minutes left are worked out again. */
const TICK_MS = 10_000

/**
 * Admin mode's maroon ribbon (revision step 7), on every Teacher screen while the
 * Admin is inside a Teacher's classes: "Admin mode · You are in Ms. Cruz's classes ·
 * 26 min left · Exit". On the planner pages it is a pill in the top row (`inline`,
 * left of Full screen); in a game (Preview as a Student) a small tab between Pause
 * and the game's title; in the Lobby a ribbon at the bottom. Exit (or 0 minutes left) writes the Activity
 * log row, logs this tab out and closes it (or opens the Admin page).
 * Nothing shows in a normal Teacher login.
 */
export function AdminModeBar({ inline = false }: { inline?: boolean }) {
  const [mode] = useState(getAdminMode)
  const { logOut } = useSession()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [now, setNow] = useState(() => Date.now())
  const leaving = useRef(false)

  const exit = useCallback(async () => {
    if (leaving.current) return
    leaving.current = true
    // The Activity log row; if it fails, the 30 minutes still end the token.
    await authApi.adminModeExit().catch(() => undefined)
    // A tab the Admin page opened can close itself. If the browser says no, this tab
    // logs out and shows the Admin page (one transition, so the Teacher login guard
    // doesn't jump in first).
    window.close()
    window.setTimeout(() => {
      startTransition(() => {
        void navigate(paths.admin.home, { replace: true })
        logOut()
      })
    }, 300)
  }, [logOut, navigate])

  useEffect(() => {
    if (!mode) return
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS)
    return () => window.clearInterval(timer)
  }, [mode])

  const left = mode ? minutesLeft(mode.endsAt, now) : 1
  useEffect(() => {
    // Time is up: leave, like pressing Exit.
    if (mode && left === 0) void exit()
  }, [mode, left, exit])

  if (!mode) return null
  const name = mode.teacher.name
  const lobby = pathname.startsWith(paths.teacher.lobby)
  const game = pathname.includes('/preview/')
  // The planner pages draw it themselves (inline, in their top row, so it never covers the section tabs).
  if (!inline && !lobby && !game) return null

  if (game) {
    return (
      <div className={`${styles.bar} ${styles.game}`} role="region" aria-label={`Admin mode in ${name}’s classes, ${left} minutes left`}>
        <span className={styles.pill}>
          <ShieldCheck size={16} strokeWidth={2.4} aria-hidden="true" /> Admin
        </span>
        <span className={styles.time}>{left} min</span>
        <button type="button" className={styles.exitRound} aria-label="Exit Admin mode" onClick={() => void exit()}>
          <X size={16} strokeWidth={2.8} aria-hidden="true" />
        </button>
      </div>
    )
  }

  // The Lobby keeps its top middle for "Viewing … · Admin, watch only": the bar sits at the bottom.
  const place = inline ? styles.inline : lobby ? styles.bottom : ''
  return (
    <div className={`${styles.bar} ${place}`} role="region" aria-label="Admin mode">
      <span className={styles.pill}>
        <ShieldCheck size={18} strokeWidth={2.4} aria-hidden="true" /> Admin<span className={styles.long}> mode</span>
      </span>
      <span className={styles.who}>
        <span className={styles.long}>You are in </span>
        <b>{name}</b>
        <span className={styles.long}>’s classes</span>
      </span>
      <span className={styles.time}>
        <Clock size={16} strokeWidth={2.4} aria-hidden="true" /> {left} min<span className={styles.long}> left</span>
      </span>
      <button type="button" className={styles.exit} onClick={() => void exit()}>
        <X size={18} strokeWidth={2.6} aria-hidden="true" /> Exit
      </button>
    </div>
  )
}
