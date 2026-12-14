import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import type { Zoom } from '../game/LobbyGame'
import type { LiveStatus } from '../live/liveLobby'
import { LobbyIcon } from './icons'
import { IS_TOUCH } from './touch'
import styles from './ui.module.css'

/**
 * The screen UI for the Teacher's view-only visit: Back to planner (top
 * left), which section this is (top middle), who is in the room (top right),
 * and Zoom and Settings (bottom right). Nothing a Student does here (no
 * mission, emotes, My Room or All games).
 */
export function ViewerHud({
  section,
  watchOnly = false,
  studentsHere,
  live,
  zoom,
  showHint,
  onBack,
  onZoom,
  onSettings,
  children,
}: {
  /** e.g. "Grade 4 – Sampaguita" */
  section: string
  /** Admin mode: "watch only", and no "move Ollie" hint. */
  watchOnly?: boolean
  studentsHere: number
  /** The live Lobby's state; 'sample': the dev page, which never connects. */
  live: LiveStatus | 'sample'
  zoom: Zoom
  /** "WASD or click to move", until the first move. */
  showHint: boolean
  onBack: () => void
  onZoom: () => void
  onSettings: () => void
  /** The toast. */
  children?: ReactNode
}) {
  return (
    <div className={styles.hud}>
      <button type="button" className={`${styles.pill} ${styles.back}`} onClick={onBack}>
        <span className={styles.pillIcon}>
          <ArrowLeft size={24} strokeWidth={2.6} aria-hidden="true" />
        </span>
        Back to planner
      </button>

      <p className={styles.viewing}>
        Viewing <b>{section}</b> · {watchOnly ? 'Admin, watch only' : 'view only'}
      </p>

      <div className={`${styles.hint} ${styles.hintLow} ${showHint && !watchOnly ? '' : styles.hintGone}`} aria-hidden={!showHint || watchOnly}>
        {IS_TOUCH ? (
          'Tap the floor to move Ollie'
        ) : (
          <>
            <span className={styles.keys}>
              {['W', 'A', 'S', 'D'].map((k) => (
                <kbd key={k} className={styles.key}>
                  {k}
                </kbd>
              ))}
            </span>
            or click to move Ollie
          </>
        )}
      </div>

      <div className={styles.topRight}>
        <div className={styles.online} role="status">
          {live === 'sample' ? (
            'Sample view: no live Students'
          ) : live === 'connecting' ? (
            <>
              <span className={`${styles.dot} ${styles.dotWait}`} aria-hidden="true" />
              Connecting to the classroom…
            </>
          ) : live !== 'live' ? (
            <>
              <span className={`${styles.dot} ${styles.dotOff}`} aria-hidden="true" />
              Can&apos;t reach the live classroom
            </>
          ) : studentsHere === 0 ? (
            'No students are in the classroom right now.'
          ) : (
            <>
              <span className={styles.dot} aria-hidden="true" />
              {studentsHere} {studentsHere === 1 ? 'student' : 'students'} here
            </>
          )}
        </div>
      </div>

      <div className={styles.bottomRight}>
        {/* Hidden on a phone held sideways (ui.module.css): zoom is in Settings, Camera Close / Far. */}
        <button type="button" className={`${styles.round} ${styles.zoomButton}`} onClick={onZoom} aria-label={zoom === 'close' ? 'Zoom out' : 'Zoom in'}>
          <LobbyIcon name={zoom === 'close' ? 'zoomOut' : 'zoomIn'} size={28} />
        </button>
        <button type="button" className={styles.round} onClick={onSettings} aria-label="Settings">
          <LobbyIcon name="gear" size={28} />
        </button>
      </div>

      {children}
    </div>
  )
}
