import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Film, Lock, MessageCircle } from 'lucide-react'
import { Joystick } from '../../Lobby/ui/Joystick'
import { IS_TOUCH } from '../../Lobby/ui/touch'
import { useLobbyCast, type LobbyStudent } from '../../Lobby/useLobbyCast'
import { CELESTIAL_ASSETS, SPACE_CHARACTERS, type CelestialId } from '../spaceAssets'
import {
  isStationUnlocked,
  nextUnlockedStation,
  SPACE_STATIONS,
  type SpaceStationId,
} from '../spaceData'
import { SpaceRoomGame, type SpaceRoomAction } from './SpaceRoomGame'
import styles from './SpaceRoom.module.css'

async function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

export function SpaceRoom({
  student,
  completedIds,
  startAt,
  greet,
  onStation,
  onReplayCutscene,
  onGreeted,
  onFailed,
  onLockedNotice,
}: {
  student: LobbyStudent
  completedIds: readonly SpaceStationId[]
  startAt: SpaceStationId | null
  greet: boolean
  onStation: (id: SpaceStationId) => void
  onReplayCutscene: () => void
  onGreeted: () => void
  onFailed: () => void
  onLockedNotice: (stationTitle: string, prevTitle: string) => void
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [game, setGame] = useState<SpaceRoomGame | null>(null)
  const [near, setNear] = useState<SpaceRoomAction | null>(null)
  const [talk, setTalk] = useState<{ lines: string[]; page: number } | null>(null)
  const [moved, setMoved] = useState(false)
  const { cast, failed: castFailed } = useLobbyCast(student)

  const live = useRef({
    onStation,
    onReplayCutscene,
    onFailed,
    onLockedNotice,
    completedIds,
    name: student.name,
  })
  useEffect(() => {
    live.current = { onStation, onReplayCutscene, onFailed, onLockedNotice, completedIds, name: student.name }
  })

  const startRef = useRef(startAt)
  const greetRef = useRef(greet)
  const [firstVisit] = useState(greet)

  const openTalk = useCallback(() => {
    const doneCount = live.current.completedIds.length
    const total = SPACE_STATIONS.length
    const hi = live.current.name ? `Hi, ${live.current.name}!` : 'Hello, Explorer!'
    if (doneCount === 0) {
      setTalk({
        lines: [
          `${hi} Welcome inside the KIDDEX Space Museum! Kitty and I are your guides.`,
          'Walk to Station 1 (Solar System Origins) on the left to start your Space Explorer journey!',
        ],
        page: 0,
      })
    } else if (doneCount < total) {
      const nextId = nextUnlockedStation(live.current.completedIds)
      const nextSpec = SPACE_STATIONS.find((s) => s.id === nextId)
      setTalk({
        lines: [
          `Awesome progress, ${live.current.name || 'Explorer'}! You finished ${doneCount} of ${total} exhibits.`,
          nextSpec
            ? `Head over to Station ${nextSpec.order}: ${nextSpec.title} next!`
            : 'Explore any exhibit again or visit the Challenge console!',
        ],
        page: 0,
      })
    } else {
      setTalk({
        lines: [
          `Congratulations, Space Explorer ${live.current.name || ''}! You mastered all 6 stations!`,
          'You can replay any exhibit anytime or view your Space Explorer Certificate at the top!',
        ],
        page: 0,
      })
    }
  }, [])

  const tryOpenStation = useCallback((id: SpaceStationId) => {
    const done = live.current.completedIds
    const idx = SPACE_STATIONS.findIndex((s) => s.id === id)
    if (isStationUnlocked(id, done)) {
      live.current.onStation(id)
    } else {
      const spec = SPACE_STATIONS[idx]
      const prev = SPACE_STATIONS[Math.max(0, idx - 1)]
      live.current.onLockedNotice(spec.title, prev.title)
    }
  }, [])

  useEffect(() => {
    if (castFailed) onFailed()
  }, [castFailed, onFailed])

  useEffect(() => {
    const host = hostRef.current
    const me = cast?.me
    if (!host || !me) return
    let created: SpaceRoomGame | null = null
    let alive = true

    const entries = Object.entries(CELESTIAL_ASSETS) as [CelestialId | 'moon', string][]
    Promise.all([
      loadImage(SPACE_CHARACTERS.astronaut),
      loadImage(SPACE_CHARACTERS.kitty),
      ...entries.map(([, src]) => loadImage(src)),
    ]).then(
      ([astronaut, kitty, ...planetImgs]) => {
        if (!alive) return
        const planets = Object.fromEntries(entries.map(([k], i) => [k, planetImgs[i]])) as Record<
          CelestialId | 'moon',
          HTMLImageElement
        >
        created = new SpaceRoomGame(host, me, { astronaut, kitty, planets }, startRef.current, {
          ready: () => {
            if (!alive) return
            setGame(created)
            if (greetRef.current) openTalk()
          },
          failed: () => live.current.onFailed(),
          near: setNear,
          station: tryOpenStation,
          guides: openTalk,
          theater: () => live.current.onReplayCutscene(),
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
  }, [cast, openTalk, tryOpenStation])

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

  useEffect(() => {
    if (!talk) return
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (k !== 'enter' && k !== ' ' && k !== 'e') return
      if (e.target instanceof HTMLButtonElement) return
      e.preventDefault()
      nextPage()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    const t = setTimeout(() => setMoved(true), 7000)
    return () => clearTimeout(t)
  }, [])

  const moveStick = useCallback(
    (x: number, y: number) => {
      game?.setStick(x, y)
      if (x || y) setMoved(true)
    },
    [game],
  )

  const nextId = nextUnlockedStation(completedIds)

  const nearActionText = (() => {
    if (!near) return null
    if (near.kind === 'guides') return 'Talk to Astronaut & Kitty'
    if (near.kind === 'theater') return 'Watch History Cutscene'
    const spec = SPACE_STATIONS.find((s) => s.id === near.id)!
    const done = completedIds.includes(near.id)
    const unlocked = isStationUnlocked(near.id, completedIds)
    if (!unlocked) return `Locked · Complete Station ${spec.order - 1}`
    return `${done ? 'Revisit' : 'Explore'} ${spec.title}`
  })()

  return (
    <div className={styles.wrap} onPointerDown={() => setMoved(true)}>
      <div ref={hostRef} className={styles.host} />
      {!game && <p className={styles.loading}>Opening Space Museum…</p>}

      {game && (
        <div className={styles.anchors}>
          {SPACE_STATIONS.map((s) => {
            const done = completedIds.includes(s.id)
            const unlocked = isStationUnlocked(s.id, completedIds)
            const isNext = nextId === s.id
            return (
              <button
                key={s.id}
                ref={anchor(`label:${s.id}`)}
                type="button"
                className={`${styles.label} ${done ? styles.labelDone : !unlocked ? styles.labelLocked : isNext ? styles.labelNext : ''}`}
                onClick={() => (unlocked ? game.walkToStation(s.id) : tryOpenStation(s.id))}
                aria-label={`Station ${s.order}: ${s.title}${done ? ' (completed)' : !unlocked ? ' (locked)' : ''}`}
              >
                <span className={styles.num}>
                  {done ? <Check size={15} strokeWidth={3.5} aria-hidden="true" /> : !unlocked ? <Lock size={13} strokeWidth={3} aria-hidden="true" /> : s.order}
                </span>
                <span>{s.shortTitle}</span>
              </button>
            )
          })}

          <button
            ref={anchor('theater:kiosk')}
            type="button"
            className={styles.theaterPill}
            onClick={() => game.walkToTheater()}
          >
            <Film size={15} aria-hidden="true" />
            <span>Story Theater</span>
          </button>

          <span ref={anchor('tag:guides')} className={styles.tag}>
            Astronaut & Kitty
          </span>

          {student.name && (
            <span ref={anchor('tag:me')} className={styles.tag}>
              {student.name}
            </span>
          )}

          <button
            ref={anchor('talk:guides')}
            type="button"
            className={styles.talkBtn}
            onClick={() => game.walkToGuides()}
            aria-label="Talk to Astronaut and Kitty"
          >
            <MessageCircle size={15} aria-hidden="true" />
            <span>Guide</span>
          </button>

          {nearActionText && (
            <button ref={anchor('action:near')} type="button" className={styles.action} onClick={() => game.runAction()}>
              {!IS_TOUCH && <span className={styles.actionKey}>E</span>}
              <span>{nearActionText}</span>
            </button>
          )}
        </div>
      )}

      {game && !moved && !talk && firstVisit && (
        <p className={styles.walkHint}>
          {IS_TOUCH ? 'Drag the stick or tap the floor to explore exhibits.' : 'Walk with WASD / arrows or tap the floor to explore.'}
        </p>
      )}

      {game && IS_TOUCH && !talk && (
        <div className={styles.joy}>
          <Joystick onMove={moveStick} />
        </div>
      )}

      {talk && (
        <div
          className={styles.talkBack}
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) nextPage()
          }}
        >
          <div className={styles.talkBox} role="dialog" aria-modal="true" aria-label="Astronaut Guide">
            <img src={SPACE_CHARACTERS.astronaut} alt="Astronaut Guide" className={styles.talkPic} />
            <div>
              <span className={styles.talkName}>Astronaut & Kitty</span>
              <p className={styles.talkText}>{talk.lines[talk.page]}</p>
            </div>
            <button type="button" className={styles.talkNext} onClick={nextPage} autoFocus>
              {talk.page + 1 < talk.lines.length ? 'Next' : 'Got it!'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
