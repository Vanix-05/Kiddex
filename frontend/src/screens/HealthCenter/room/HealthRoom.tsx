import { useCallback, useEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import balmondUrl from '../../../assets/health/balmond.webp'
import bodyUrl from '../../../assets/health/body-map.webp'
import { IS_TOUCH } from '../../Lobby/ui/touch'
import { Joystick } from '../../Lobby/ui/Joystick'
import { useLobbyCast, type LobbyStudent } from '../../Lobby/useLobbyCast'
import { GREETER_NAME, greeterLines, STATIONS, type StationId } from '../healthCenterData'
import { HealthRoomGame, type RoomAction } from './HealthRoomGame'
import styles from './HealthRoom.module.css'

async function loadImage(src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

/**
 * The walkable Health Center room (HealthRoomGame.ts draws it): the station
 * labels, the action button, name tags and Balmond's talk box are React on top.
 * - Tap a station's label (or walk there and press the button / E) to start it.
 * - Balmond greets the Student on the first visit; tap Balmond (or walk over) to talk again.
 * - `failed`: no WebGL here, so the screen shows the station cards instead.
 */
export function HealthRoom({
  student,
  stamps,
  startAt,
  greet,
  onStation,
  onGreeted,
  onFailed,
  nextTalk,
}: {
  student: LobbyStudent
  stamps: readonly StationId[]
  /** Back from a station: stand there. null = by the door. */
  startAt: StationId | null
  /** Open Balmond's welcome as soon as the room is ready (first visit). */
  greet: boolean
  onStation: (id: StationId) => void
  onGreeted: () => void
  onFailed: () => void
  /** How many times the Student talked to Balmond before on this visit (and counts this one). */
  nextTalk: () => number
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [game, setGame] = useState<HealthRoomGame | null>(null)
  const [near, setNear] = useState<RoomAction | null>(null)
  const [talk, setTalk] = useState<{ lines: string[]; page: number } | null>(null)
  const [moved, setMoved] = useState(false)
  const { cast, failed: castFailed } = useLobbyCast(student)

  // Kept fresh for the game's events (the game is made once).
  const live = useRef({ onStation, onFailed, nextTalk, stamps, name: student.name })
  useEffect(() => {
    live.current = { onStation, onFailed, nextTalk, stamps, name: student.name }
  })
  const startRef = useRef(startAt)
  const greetRef = useRef(greet)
  /** The walking hint shows on the first visit only (not back from each station). */
  const [firstVisit] = useState(greet)

  const openTalk = useCallback(() => {
    setTalk({ lines: greeterLines(live.current.name, live.current.stamps.length, live.current.nextTalk()), page: 0 })
  }, [])

  useEffect(() => {
    if (castFailed) onFailed()
  }, [castFailed, onFailed])

  useEffect(() => {
    const host = hostRef.current
    const me = cast?.me
    if (!host || !me) return
    let created: HealthRoomGame | null = null
    let alive = true
    Promise.all([loadImage(balmondUrl), loadImage(bodyUrl)]).then(
      ([balmond, body]) => {
        if (!alive) return
        created = new HealthRoomGame(host, me, { balmond, body }, startRef.current, {
          ready: () => {
            if (!alive) return
            setGame(created)
            if (greetRef.current) openTalk()
          },
          failed: () => live.current.onFailed(),
          near: setNear,
          station: (id) => live.current.onStation(id),
          balmond: openTalk,
        })
        void created.start()
      },
      () => live.current.onFailed(),
    )
    return () => {
      alive = false
      created?.destroy()
      setGame(null)
    }
  }, [cast, openTalk])

  useEffect(() => {
    game?.setInputEnabled(!talk)
  }, [game, talk])

  const anchor = useCallback((key: string) => (el: HTMLElement | null) => game?.setAnchor(key, el), [game])

  const nextPage = () => {
    if (!talk) return
    if (talk.page + 1 < talk.lines.length) setTalk({ ...talk, page: talk.page + 1 })
    else {
      setTalk(null)
      onGreeted()
    }
  }

  // Enter, Space or E turns the talk box's page.
  useEffect(() => {
    if (!talk) return
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      if (key !== 'enter' && key !== ' ' && key !== 'e') return
      if (e.target instanceof HTMLButtonElement) return
      e.preventDefault()
      nextPage()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const moveStick = useCallback(
    (x: number, y: number) => {
      game?.setStick(x, y)
      if (x || y) setMoved(true)
    },
    [game],
  )

  useEffect(() => {
    const t = setTimeout(() => setMoved(true), 7000)
    return () => clearTimeout(t)
  }, [])

  const actionLabel =
    near?.kind === 'station'
      ? `${stamps.includes(near.id) ? 'Play again:' : 'Start'} ${STATIONS.find((s) => s.id === near.id)!.name}`
      : near?.kind === 'balmond'
        ? `Talk to ${GREETER_NAME}`
        : null

  return (
    <div className={styles.wrap} onPointerDown={() => setMoved(true)}>
      <div ref={hostRef} className={styles.host} />
      {!game && <p className={styles.loading}>Opening the Health Center…</p>}

      {game && (
        <div className={styles.anchors}>
          {STATIONS.map((s, i) => {
            const done = stamps.includes(s.id)
            return (
              <button
                key={s.id}
                ref={anchor(`label:${s.id}`)}
                type="button"
                className={done ? `${styles.label} ${styles.labelDone}` : styles.label}
                onClick={() => game.walkToStation(s.id)}
                disabled={!!talk}
              >
                <span className={styles.num}>{done ? <Check size="0.9em" strokeWidth={4} aria-hidden="true" /> : i + 1}</span>
                {s.name}
              </button>
            )
          })}
          <span ref={anchor('tag:me')} className={`${styles.tag} ${styles.tagYou}`}>
            <i aria-hidden="true" />
            {student.name ? `${student.name} (you)` : 'You'}
          </span>
          <span ref={anchor('tag:balmond')} className={styles.tag}>
            {GREETER_NAME}
          </span>
          {!talk && (
            <button ref={anchor('talk:balmond')} type="button" className={styles.talkIcon} onClick={() => game.walkToBalmond()} aria-label={`Talk to ${GREETER_NAME}`}>
              <TalkIcon />
            </button>
          )}
          {actionLabel && !talk && (
            <button ref={anchor('action')} type="button" className={styles.action} onClick={() => game.runAction()}>
              {!IS_TOUCH && <span className={styles.key}>E</span>}
              {actionLabel}
            </button>
          )}
        </div>
      )}

      {game && firstVisit && !moved && !talk && <p className={styles.hint}>{IS_TOUCH ? 'Use the joystick or tap to walk' : 'Walk with W A S D or the arrows, or click the floor'}</p>}
      {game && IS_TOUCH && !talk && <Joystick onMove={moveStick} />}

      {talk && (
        <div className={styles.talkWrap}>
          <div className={styles.portrait} aria-hidden="true">
            <img src={balmondUrl} alt="" />
          </div>
          <span className={styles.plate}>{GREETER_NAME}</span>
          <button type="button" className={styles.talkBox} onClick={nextPage} autoFocus aria-label={`${GREETER_NAME} says: ${talk.lines[talk.page]} (tap to go on)`}>
            <span className={styles.talkText}>{talk.lines[talk.page]}</span>
            <span className={styles.more} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}

function TalkIcon() {
  return (
    <svg viewBox="0 0 40 40" width="1em" height="1em" aria-hidden="true" focusable="false">
      <path d="M6 8h28q3 0 3 3v15q0 3-3 3H17l-8 7v-7H6q-3 0-3-3V11q0-3 3-3z" fill="#fff3e2" stroke="var(--color-card-border)" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="13" cy="18.5" r="2.4" fill="var(--color-card-border)" />
      <circle cx="20" cy="18.5" r="2.4" fill="var(--color-card-border)" />
      <circle cx="27" cy="18.5" r="2.4" fill="var(--color-card-border)" />
    </svg>
  )
}
