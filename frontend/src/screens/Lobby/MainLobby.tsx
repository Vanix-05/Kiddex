import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { FluentEmoji } from '../../components/FluentEmoji/FluentEmoji'
import { useSession } from '../../session/session'
import { ISLAND, SECTION, type Look } from '../../setup/customizeData'
import { isWalkKey, LobbyGame, TEACHER_ID, type BubbleContent, type NearAction, type ZoneId, type ZoneNews } from './game/LobbyGame'
import { ZONE_IDS } from './game/room'
import type { LobbyData } from './lobbyData'
import { ActionButton } from './ui/ActionButton'
import { BoardCard } from './ui/BoardCard'
import { BuddyCard } from './ui/BuddyCard'
import { ComingSoonCard, type SoonKind } from './ui/ComingSoonCard'
import { StarBoardCard, TeacherBoardCard } from './board/StarBoardCard'
import type { StarBoard } from './board/starBoard'
import { DoorCard } from './ui/DoorCard'
import type { LobbySpot } from '../../games/allGames/pageMemory'
import { HowToPlayCard } from './ui/HowToPlayCard'
import { Hud } from './ui/Hud'
import { Joystick } from './ui/Joystick'
import { IS_TOUCH } from './ui/touch'
import { LobbyIcon, type LobbyIconName } from './ui/icons'
import { MissionCard } from './ui/MissionCard'
import { MyRoomPanel } from './ui/MyRoomPanel'
import type { PlacedFurniture } from './locker/lockerFurniture'
import type { StudentStats } from './stats/studentStats'
import { ReneIslandPanel } from './ui/ReneIslandPanel'
import { OpeningClassroom } from './OpeningClassroom'
import { SettingsCard } from './ui/SettingsCard'
import { PrivacyNote } from '../../privacy/PrivacyNote'
import { StarShopCard } from './ui/StarShopCard'
import { Toast } from './ui/Toast'
import { useLobbyCast, type LobbyStudent } from './useLobbyCast'
import type { LiveWho } from './live/liveLobby'
import { useLiveClassmates, type LiveClassmate } from './live/useLiveClassmates'
import { useLobbySettings } from './useLobbySettings'
import { ViewerHud } from './ui/ViewerHud'
import { PinnedNote, SayBubble, TalkButton, TalkPanel } from './ui/Announce'
import announce from './ui/announce.module.css'
import { ballSwitchProblem, cleanMessage, type LiveNote, type SendResult } from './live/liveLobby'
import styles from './LobbyScreen.module.css'
import { onViewportChange } from '../../hooks/viewportChange'
import type { IslandLandmarkId } from './game/islandMapData'

type Card =
  | { type: 'howto' | 'settings' | 'privacy' | 'door' | 'island' | 'mission' | 'board' | 'stars' | 'shop' | 'myRoom' }
  /** My Room opened from the Star Shop sign: starts in the shop. */
  | { type: 'myRoom'; shop: true }
  /** My Room opened from the Health Center's Try it on: starts in Dress Up. */
  | { type: 'myRoom'; dressUp: true }
  | { type: 'myRoom'; sparky: true }
  | { type: 'buddy'; id: string }
  | { type: 'soon'; kind: SoonKind }

/** The floating labels over the game corners, and their edge arrows. */
const ZONE_UI: Record<ZoneId, { name: string; sub?: string; icon: LobbyIconName; tint?: string }> = {
  ollie: { name: 'Ollie', icon: 'owl' },
  // The corners don't start games (every game is in All games): each one does its own small thing.
  shop: { name: 'Star Shop', sub: 'Now in Locker!', icon: 'star', tint: '--color-tint-peach' },
  // stage = the Star Students board on the Quiz Stage (was the Prize Wheel, removed 2026-12-14).
  stage: { name: 'Star Students', icon: 'medal', tint: '--color-tint-lavender' },
  // match = the Play Corner and its sipa ball (was the Class Garden).
  match: { name: 'Sipa ball', icon: 'ball', tint: '--color-tint-peach' },
  door: { name: 'Outside', sub: 'To the island', icon: 'palm' },
}

const HOWTO_KEY = 'kiddex.lobby.howto'
/** How to play opens by itself once per session. */
function howToSeen() {
  try {
    return sessionStorage.getItem(HOWTO_KEY) !== null
  } catch {
    return false
  }
}

/** 1 on a big screen; smaller on short ones (1366x650, phones in landscape). */
const hudScale = () => Math.max(0.55, Math.min(1, window.innerHeight / 860, window.innerWidth / 1300))

/** Dev only: ?fps shows the frame rate (read when the Lobby opens, so /teacher/lobby?fps works too). */
const showFps = () => import.meta.env.DEV && new URLSearchParams(window.location.search).has('fps')

/** The Teacher's view-only visit (see MainLobby's `viewer`). */
export interface LobbyViewer {
  /** The Teacher's name, on Ollie's name tag: "Ms. Cruz". */
  name: string
  /** The section's classroom: "Grade 4 – Sampaguita". */
  section: string
  /** The section's island: "Sampaguita Island". */
  island: string
  /** Back to planner. */
  onBack: () => void
  /** The Star Students cork board: opens Progress → Star Students. */
  onBoard?: () => void
  /**
   * Admin mode (revision step 7): the Admin only watches. No Talk to class, no
   * pinned-note X, and the Students never see this visit (the server refuses too):
   * Ollie stays with the real Teacher.
   */
  watchOnly?: boolean
}

/**
 * The Main Lobby: the Student's section classroom on its island. The room is
 * a Pixi canvas (game/LobbyGame.ts); everything on top of it is React.
 */
/**
 * The mini games the Lobby opens itself: only the mission's Start (the next
 * unfinished mission game). Everything else goes through All games.
 */
export type LobbyGameId = 'quiz-show' | 'match-up' | 'fill-blank' | 'tumbang-lata' | 'jeepney' | 'talon' | 'habulan' | 'basaan' | 'sipa' | 'flappy'
export type LobbyGameFrom = 'mission'
const isLobbyGame = (g: string): g is LobbyGameId => g === 'quiz-show' || g === 'match-up' || g === 'fill-blank' || g === 'tumbang-lata' || g === 'jeepney' || g === 'talon' || g === 'habulan' || g === 'basaan' || g === 'sipa' || g === 'flappy'

export function MainLobby({
  student,
  viewer,
  data,
  onLogOut,
  onPlay,
  onAllGames,
  onSaveLook,
  onBuy,
  onSaveRoom,
  onShowName,
  onBuilding,
  startAt,
  startIn,
  dressUpBack,
  onReady,
  live,
  sampleStats,
  sampleBoard,
  sampleBallOn,
  sampleMate,
}: {
  /** The logged-in Student and their buddy (not in the Teacher's view). */
  student?: LobbyStudent
  /**
   * The Teacher's view-only visit: the Teacher is Ollie (with their name tag),
   * starting on the Teacher's Desk. No kid or buddy, and nothing only for
   * Students (emotes, sit, pet, All games, My Room,
   * the door). Settings has no Log out. Students never see the Teacher.
   */
  viewer?: LobbyViewer
  data: LobbyData
  /** The Student's Log out (the Teacher logs out from the planner). */
  onLogOut?: () => void
  /** Opens a mission game (without it, Start says Coming soon). */
  onPlay?: (game: LobbyGameId, from: LobbyGameFrom) => void
  /** Opens All games; `spot`: the game corner the Student is at, for coming back. */
  onAllGames?: (spot: LobbySpot | null) => void
  /** My Room's Dress Up saved a new look. */
  onSaveLook?: (look: Look) => void
  /** Star Shop's Buy (waits for the server). Unset = the dev page. */
  onBuy?: (id: string) => Promise<void>
  /** My Room Decorate's layout (saved on the server). Unset = this browser only. */
  onSaveRoom?: (placed: PlacedFurniture[]) => void
  /** My Room's "Show in Lobby" switch: classmates see the Student's name, or not. */
  onShowName?: (shown: boolean) => void
  /** The island map's Go inside (the Health Center). None (the Teacher's view): it stays Coming soon. */
  onBuilding?: (id: IslandLandmarkId) => void
  /** Back from a mini game: start at that game's corner (the dev Lobby can start at any zone, e.g. ?at=shop). */
  startAt?: ZoneId
  /** Back from the Health Center: open the island map, or My Room's Dress Up (Try it on). From the Space Center's
   * "Meet Sparky": My Room on Sparky. The dev Lobby can open the Star Students board. */
  startIn?: 'island' | 'dressUp' | 'stars' | 'sparky'
  /** With startIn 'dressUp' from a building's "Try it on": Dress Up's back button goes back there. */
  dressUpBack?: { label: string; go: () => void }
  /** The classroom is on screen, or couldn't open (called once). */
  onReady?: () => void
  /** Real classmates: who connects to the live Lobby. None (the dev Lobby): no classmates. */
  live?: LiveWho
  /** The dev Lobby's sample My Room Stats (a Student's come from the server). */
  sampleStats?: StudentStats
  /** The dev Lobby's sample Star Students board (a Student's comes from the server). */
  sampleBoard?: StarBoard
  /** The dev Lobby's Teacher switch for the sipa ball (a section's comes from the live Lobby). */
  sampleBallOn?: boolean
  /** The dev Lobby's sample classmate: their Buddy card opens by itself ('loading' while their pictures draw). */
  sampleMate?: LiveClassmate | 'loading'
}) {
  const { mission, ollieLines } = data
  const initialBallOn = sampleBallOn ?? true
  const [settings, changeSettings] = useLobbySettings()

  const hostRef = useRef<HTMLDivElement>(null)
  const [game, setGame] = useState<LobbyGame | null>(null)
  const [gameFailed, setGameFailed] = useState(false)
  // How to play opens by itself for a Student (once per session), never for the Teacher.
  const [card, setCard] = useState<Card | null>(() => {
    if (startIn === 'island') return { type: 'island' }
    if (startIn === 'stars') return { type: 'stars' }
    if (startIn === 'dressUp' && student && !viewer) return { type: 'myRoom', dressUp: true }
    if (startIn === 'sparky' && student && !viewer) return { type: 'myRoom', sparky: true }
    if (sampleMate) return { type: 'buddy', id: 'sample-mate' }
    return viewer || howToSeen() ? null : { type: 'howto' }
  })
  // While My Room is open, the classroom keeps the look it was drawn with: a new
  // look rebuilds the classroom, which would close My Room (and Dress Up). The
  // saved look is drawn when the Student leaves My Room.
  const inRoom = card?.type === 'myRoom'
  const [castLook, setCastLook] = useState(student?.look)
  if (!inRoom && castLook !== student?.look) setCastLook(student?.look)
  const castStudent = student && castLook ? { ...student, look: castLook } : student
  const { cast, failed: castFailed } = useLobbyCast(viewer ? null : (castStudent ?? null))
  const [near, setNear] = useState<NearAction | null>(null)
  const [bubbles, setBubbles] = useState<Record<string, BubbleContent>>({})
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null)
  const [hasMoved, setHasMoved] = useState(false)
  const [ollieLine, setOllieLine] = useState(0)
  const [scale, setScale] = useState(hudScale)
  const [fps] = useState(showFps)

  // Real classmates (the live Lobby). The game sends the Student's spot and emotes through liveRef.
  const liveClassmates = useLiveClassmates(live ?? null, game)
  const { classmates, status: liveStatus, teacher } = liveClassmates
  const liveRef = useRef(liveClassmates)
  useEffect(() => {
    liveRef.current = liveClassmates
  }, [liveClassmates])

  // The Teacher's messages: Ollie's speech bubble and the pinned note (see Announce.tsx).
  // The dev Teacher sample (no live Lobby) keeps them on its own screen, to try the panel.
  const sample = !live && !!viewer
  const [sampleNote, setSampleNote] = useState<LiveNote | null>(null)
  const [sampleSaid, setSampleSaid] = useState<(LiveNote & { id: number }) | null>(null)
  const note = sample ? sampleNote : liveClassmates.note
  const said = sample ? sampleSaid : liveClassmates.said
  const [talking, setTalking] = useState(false)
  const sayIt = (text: string): Promise<SendResult> => {
    if (!viewer) return Promise.resolve({ ok: false, reason: 'NOT_HERE' })
    if (!sample) return liveClassmates.say(viewer.name, text)
    setSampleSaid({ name: viewer.name, text: cleanMessage(text), id: Date.now() })
    return Promise.resolve({ ok: true })
  }
  const pinIt = (text: string | null): Promise<SendResult> => {
    if (!sample) return liveClassmates.pin(text)
    setSampleNote(text === null || !viewer ? null : { name: viewer.name, text: cleanMessage(text) })
    return Promise.resolve({ ok: true })
  }
  const sayDone = (id: number) => (sample ? setSampleSaid((now) => (now?.id === id ? null : now)) : liveClassmates.sayDone(id))
  // The Teacher's bubble stays under the HUD and the pinned note (screen px, for the game).
  const noteRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    game?.setSayTop(() => {
      const shown = noteRef.current?.firstElementChild
      return shown ? shown.getBoundingClientRect().bottom + 12 : 0
    })
  }, [game])

  // Their Buddy card closes when the classmate leaves.
  if (card?.type === 'buddy' && !sampleMate && !classmates.some((c) => c.id === card.id)) setCard(null)

  // The same Student opened the Lobby in another tab: classmates show there now.
  const [shownStatus, setShownStatus] = useState(liveStatus)
  if (liveStatus !== shownStatus) {
    setShownStatus(liveStatus)
    if (liveStatus === 'elsewhere') setToast({ text: 'Your classroom is open in another tab, so your classmates show there', id: -1 })
    // The Teacher's view: once they are live, the Students in the room see them as Ollie.
    if (liveStatus === 'live' && viewer)
      setToast({
        text: viewer.watchOnly ? `Watching only: Students can't see you. Ollie stays with ${viewer.name}.` : 'Students in the classroom can see you as Ollie',
        id: -3,
      })
  }

  // The Students' view: the Teacher came in (as Ollie).
  const teacherName = teacher?.name ?? null
  const [shownTeacher, setShownTeacher] = useState(teacherName)
  if (teacherName !== shownTeacher) {
    setShownTeacher(teacherName)
    if (teacherName) setToast({ text: `${teacherName} came into the classroom!`, id: -2 })
  }

  // The Teacher's view has no news (they only look).
  const viewOnly = !!viewer
  const news: ZoneNews = useMemo(
    () => (viewOnly ? {} : { ollie: mission.state === 'open' }),
    [viewOnly, mission.state],
  )
  // The sipa ball: the Teacher's switch comes from the live Lobby (the dev page: ?ballOff).
  const [ballOn, setBallOn] = useState(initialBallOn)
  const liveBallOn = liveClassmates.ballOn
  const [heardBallOn, setHeardBallOn] = useState<boolean | null>(null)
  if (liveBallOn !== heardBallOn) {
    setHeardBallOn(liveBallOn)
    if (liveBallOn !== null) setBallOn(liveBallOn)
  }
  const ballOnRef = useRef(ballOn)
  const flipBall = async () => {
    const on = !ballOn
    if (!live) return setBallOn(on)
    const result = await liveClassmates.switchBall(on)
    if (!result.ok) setToast({ text: ballSwitchProblem(result.reason), id: -4 })
  }
  // Fixed for the game's life (it is made once).
  const viewOnlyRef = useRef(viewOnly)

  useEffect(() => {
    if (viewOnly) return
    try {
      sessionStorage.setItem(HOWTO_KEY, '1')
    } catch {
      // Ignore: How to play just opens again next visit.
    }
  }, [viewOnly])

  // The words on the walls.
  const { section: mySection, island: myIsland } = useSession()
  const section = viewer?.section ?? mySection ?? SECTION
  const island = viewer?.island ?? myIsland ?? ISLAND
  const roomText = useMemo(
    () => ({
      hello: `Hello, ${section.split('–').pop()?.trim() ?? section}!`,
      today: mission.state === 'none' ? 'No mission yet' : `Today: ${mission.name}`,
      banner: section,
    }),
    [section, mission.state, mission.name],
  )

  // The first startAt, for the game (created once).
  const startAtRef = useRef(startAt)

  // The game starts with the saved settings; later changes go through its methods.
  const settingsRef = useRef(settings)
  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  // Create the game once the pictures are ready; destroy it on the way out.
  useEffect(() => {
    const host = hostRef.current
    if (!cast || !host) return
    const saved = settingsRef.current
    let toasts = 0
    const created = new LobbyGame(
      host,
      cast,
      {
        angle: saved.angle,
        zoom: saved.zoom,
        classmateEmotes: saved.emotes,
        lessMotion: saved.motion === 'less',
        startAt: startAtRef.current,
        ballOn: ballOnRef.current,
        viewer: viewOnlyRef.current,
      },
      roomText,
      {
        ready: () => setGame(created),
        failed: () => setGameFailed(true),
        near: setNear,
        tapPerson: (id) => setCard({ type: 'buddy', id }),
        tapZone: (id) => {
          if (id === 'ollie') setCard({ type: 'mission' })
          else if (id === 'board') setCard({ type: 'board' })
          // The Star Students board stands on the Quiz Stage (zone id 'stage').
          else if (id === 'stars' || id === 'stage') setCard({ type: 'stars' })
          // The Star Shop sign: the shop moved to My Room (the Teacher's view only says so).
          else if (id === 'shop') setCard({ type: 'shop' })
        },
        atDoor: () => setCard({ type: 'door' }),
        bubble: (who, bubble) =>
          setBubbles((prev) => {
            const next = { ...prev }
            if (bubble) next[who] = bubble
            else delete next[who]
            return next
          }),
        toast: (text) => setToast({ text, id: ++toasts }),
        moved: () => setHasMoved(true),
        spot: (spot) => liveRef.current.sendSpot(spot),
        emoted: (emote) => liveRef.current.sendEmote(emote),
        ollie: (spot) => liveRef.current.sendOllie(spot),
        kicked: (ball) => liveRef.current.sendBall(ball),
      },
    )
    void created.start()
    return () => {
      created.destroy()
      setGame(null)
    }
  }, [cast, roomText])

  useEffect(() => game?.setNews(news), [game, news])
  useEffect(() => game?.setBallOn(ballOn), [game, ballOn])

  // Settings -> game.
  useEffect(() => {
    if (!game) return
    game.setAngle(settings.angle)
    game.setZoom(settings.zoom)
    game.setOptions({ classmateEmotes: settings.emotes, lessMotion: settings.motion === 'less' })
  }, [game, settings])

  useEffect(() => {
    return onViewportChange(() => setScale(hudScale()))
  }, [])
  // The room's canvas too: Pixi only listens for `resize`, which phones can send too early.
  useEffect(() => (game ? onViewportChange(() => game.refit()) : undefined), [game])
  useEffect(() => game?.setUiScale(Math.max(0.68, scale)), [game, scale])

  // No walking or actions while a card is open.
  useEffect(() => game?.setInputEnabled(card === null), [game, card])

  // Escape closes a card; a walking key closes How to play; C turns the camera.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      // Typing (the Teacher's message box) is not a shortcut.
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable]')) return
      if (card) {
        if (e.key === 'Escape' || (card.type === 'howto' && isWalkKey(e.key))) setCard(null)
        return
      }
      if (e.key.toLowerCase() === 'c' && !e.repeat) changeSettings({ angle: settings.angle === 'diag' ? 'straight' : 'diag' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [card, settings.angle, changeSettings])

  // Ollie's speech bubble rotates a few short lines.
  useEffect(() => {
    const timer = window.setInterval(() => setOllieLine((i) => i + 1), 14000)
    return () => window.clearInterval(timer)
  }, [])

  // The joystick (touch screens) walks the Student; see LobbyGame.setStick.
  const moveStick = useCallback((x: number, y: number) => game?.setStick(x, y), [game])

  const close = () => setCard(null)
  const soon = (kind: SoonKind) => setCard({ type: 'soon', kind })
  const allGames = (spot: LobbySpot | null) => (onAllGames ? onAllGames(spot) : soon('allGames'))
  /** The mission's Play: the next unfinished mission game (the first one again when all are done). No mission: All games. */
  const missionGames = mission.games.filter(isLobbyGame)
  const nextMissionGame = missionGames.find((g) => !mission.done.includes(g)) ?? missionGames[0]
  const startMission = () =>
    mission.state === 'none' || !nextMissionGame ? allGames(null) : onPlay ? onPlay(nextMissionGame, 'mission') : soon('mission')
  const buddyCardOf =
    card?.type === 'buddy'
      ? (classmates.find((c) => c.id === card.id) ?? (typeof sampleMate === 'object' && sampleMate.id === card.id ? sampleMate : undefined))
      : undefined
  const failed = castFailed || gameFailed

  // Tell whoever is covering the Lobby (the loading video) that it can go.
  const shown = game !== null || failed
  const onReadyRef = useRef(onReady)
  useEffect(() => {
    onReadyRef.current = onReady
  }, [onReady])
  useEffect(() => {
    if (shown) onReadyRef.current?.()
  }, [shown])
  const rootStyle = { '--s': scale, '--tag-scale': Math.max(0.68, scale) } as CSSProperties

  return (
    <main className={styles.root} style={rootStyle}>
      <div ref={hostRef} className={styles.game} />

      {game && cast && (
        <>
          {/* Things that follow the room: the game moves them every frame. */}
          <div className={styles.world}>
            {ZONE_IDS.filter((id) => id !== 'ollie' && !(viewer && id === 'door') && !(id === 'match' && (!viewer || viewer.watchOnly))).map((id) => {
              const zone = ZONE_UI[id]
              // The Teacher at the Play Corner: the sipa ball switch (Students just kick the ball, no label).
              if (id === 'match')
                return (
                  <button
                    key={id}
                    ref={game.anchorRef(`zone:${id}`)}
                    type="button"
                    role="switch"
                    aria-checked={ballOn}
                    className={`${styles.anchored} ${styles.zone} ${styles.ballSwitch}`}
                    style={{ '--tint': 'var(--color-tint-peach)' } as CSSProperties}
                    onClick={() => void flipBall()}
                  >
                    <span className={styles.zoneIcon}>
                      <LobbyIcon name="ball" />
                    </span>
                    <span className={styles.ballText}>
                      <b>Sipa ball</b>
                      <small>{ballOn ? 'Students can play' : 'Resting in its basket'}</small>
                    </span>
                    <span className={`${styles.track} ${ballOn ? styles.trackOn : ''}`} aria-hidden="true">
                      <i />
                    </span>
                  </button>
                )
              return (
                <button
                  key={id}
                  ref={game.anchorRef(`zone:${id}`)}
                  type="button"
                  className={`${styles.anchored} ${styles.zone} ${id === 'door' ? styles.zoneDoor : ''} ${news[id] ? styles.zoneNews : ''}`}
                  style={zone.tint ? ({ '--tint': `var(${zone.tint})` } as CSSProperties) : undefined}
                  onClick={() => game.walkToZone(id)}
                >
                  <span className={styles.zoneIcon}>
                    <LobbyIcon name={zone.icon} />
                  </span>
                  <span>
                    <b>{zone.name}</b>
                    {zone.sub && <small>{zone.sub}</small>}
                  </span>
                </button>
              )
            })}
            {/* Ollie's speech bubble is for Students: in the Teacher's view, Ollie is the Teacher.
                It stays at the desk, so it hides while the Teacher walks Ollie around. */}
            {!viewer && !(teacher && !teacher.desk) && !said && (
              <button ref={game.anchorRef('zone:ollie')} type="button" className={`${styles.anchored} ${styles.ollieBubble}`} onClick={() => game.walkToZone('ollie')}>
                {ollieLines[ollieLine % ollieLines.length]}
              </button>
            )}
            {ZONE_IDS.map((id) => (
              <span key={id} ref={game.anchorRef(`excl:${id}`)} className={`${styles.anchored} ${styles.excl}`} aria-hidden="true">
                !
              </span>
            ))}

            {ZONE_IDS.map((id) => (
              <button
                key={id}
                ref={game.anchorRef(`edge:${id}`)}
                type="button"
                className={`${styles.anchored} ${styles.edge}`}
                aria-label={`Go to ${ZONE_UI[id].name}`}
                onClick={() => game.walkToZone(id)}
              >
                <span className={styles.arrow} aria-hidden="true" />
                <LobbyIcon name={ZONE_UI[id].icon} size={26} />
              </button>
            ))}

            {settings.names &&
              classmates.map((mate) => (
                <span
                  key={mate.id}
                  ref={game.anchorRef(`tag:${mate.id}`)}
                  className={`${styles.anchored} ${styles.tag} ${mate.name ? '' : styles.tagHidden}`}
                >
                  <i className={styles.dot} />
                  {mate.name || 'Classmate'}
                </span>
              ))}
            {teacher && !viewer && (
              <span ref={game.anchorRef(`tag:${TEACHER_ID}`)} className={`${styles.anchored} ${styles.tag} ${styles.tagTeacher}`}>
                <small>Teacher</small>
                {teacher.name}
              </span>
            )}
            <span ref={game.anchorRef(`tag:${game.playerId}`)} className={`${styles.anchored} ${styles.tag} ${styles.tagYou}`}>
              <i className={styles.dot} />
              {viewer ? viewer.name : `${student?.name || 'You'} (you)`}
              {/* Only this Student sees it: classmates see "Classmate" (turn it on in My Room). */}
              {!viewer && student?.name && !student.nameShown && (
                <small className={styles.tagBadge}>
                  <FluentEmoji emoji="seeNoEvilMonkey" /> Hidden
                </small>
              )}
            </span>

            {Object.entries(bubbles).map(([who, bubble]) => (
              <span key={who} ref={game.anchorRef(`bubble:${who}`)} className={`${styles.anchored} ${styles.bubble} ${bubble.emoji ? styles.bubbleEmoji : ''}`}>
                {bubble.emoji ? <FluentEmoji emoji={bubble.text} size="1.25em" /> : bubble.text}
              </span>
            ))}

            {said && <SayBubble key={said.id} words={said} anchorRef={game.anchorRef(`say:${TEACHER_ID}`)} onDone={() => sayDone(said.id)} />}

            {near && !card && <ActionButton key={near.id} id={near.id} label={near.label} anchorRef={game.anchorRef('action')} onRun={() => game.runAction()} />}
          </div>

          {viewer ? (
            <ViewerHud
              section={viewer.section}
              watchOnly={viewer.watchOnly}
              studentsHere={liveClassmates.here}
              live={live ? liveStatus : 'sample'}
              zoom={settings.zoom}
              showHint={!hasMoved && !note}
              onBack={viewer.onBack}
              onZoom={() => changeSettings({ zoom: settings.zoom === 'close' ? 'far' : 'close' })}
              onSettings={() => setCard({ type: 'settings' })}
            >
              {toast && <Toast key={toast.id} text={toast.text} onDone={() => setToast(null)} />}
            </ViewerHud>
          ) : (
            <Hud
              student={{ ...data.student, name: student?.name ?? '', stars: data.student.stars }}
              headUrl={cast.me?.kid.url ?? ''}
              mission={mission}
              classmatesHere={classmates.length}
              zoom={settings.zoom}
              showHint={!hasMoved}
              onStart={startMission}
              onMission={() => setCard({ type: 'mission' })}
              onMyRoom={() => setCard({ type: 'myRoom' })}
              onAllGames={() => allGames(null)}
              onZoom={() => changeSettings({ zoom: settings.zoom === 'close' ? 'far' : 'close' })}
              onSettings={() => setCard({ type: 'settings' })}
              onEmote={(text, emoji) => game.emote(text, emoji)}
            >
              {toast && <Toast key={toast.id} text={toast.text} onDone={() => setToast(null)} />}
            </Hud>
          )}

          {/* The Teacher's pinned note (everyone in the section), and the Teacher's Talk to class. */}
          <div className={`${announce.layer} ${announce.noteLayer}`} ref={noteRef}>
            {note && <PinnedNote note={note} viewer={!!viewer} onRemove={viewer && !viewer.watchOnly ? () => pinIt(null) : undefined} />}
          </div>
          {viewer && !viewer.watchOnly && !card && (
            <div className={announce.layer}>
              {talking ? (
                <TalkPanel
                  section={viewer.section}
                  hasNote={!!note}
                  connected={sample || liveStatus === 'live'}
                  onSay={sayIt}
                  onPin={(text) => pinIt(text)}
                  onClose={() => setTalking(false)}
                />
              ) : (
                <TalkButton onOpen={() => setTalking(true)} />
              )}
            </div>
          )}

          {/* Phones and tablets: the walking joystick, bottom left (in the
              Teacher's view-only Lobby it moves Ollie). Hidden while a card is open. */}
          {IS_TOUCH && !card && <Joystick onMove={moveStick} />}

          {fps && <output ref={(el) => game.setFpsElement(el)} className={styles.fps} />}

          {card?.type === 'howto' && <HowToPlayCard buddyName={student?.buddyName ?? ''} island={island} onClose={close} />}
          {card?.type === 'settings' && (
            <SettingsCard
              settings={settings}
              onChange={changeSettings}
              onHowTo={viewer ? undefined : () => setCard({ type: 'howto' })}
              onPrivacy={viewer ? undefined : () => setCard({ type: 'privacy' })}
              onLogOut={viewer ? undefined : onLogOut}
              onClose={close}
            />
          )}
          {/* Step 1b: the privacy note again, from Settings. */}
          {card?.type === 'privacy' && <PrivacyNote again onDone={close} />}
          {card?.type === 'shop' && (
            <StarShopCard onGo={student && !viewer ? () => setCard({ type: 'myRoom', shop: true }) : undefined} onClose={close} />
          )}
          {card?.type === 'door' && <DoorCard island={island} onGo={() => setCard({ type: 'island' })} onClose={close} />}
          {card?.type === 'island' && (
            <ReneIslandPanel
              island={island}
              companion={{ picture: cast.me?.buddy ?? null, ollie: cast.ollie }}
              lessMotion={settings.motion === 'less'}
              onClose={close}
              onAllGames={() => allGames(null)}
              onMyRoom={() => (student ? setCard({ type: 'myRoom' }) : close())}
              onBuilding={student && !viewer ? onBuilding : undefined}
              badges={student?.badges}
            />
          )}
          {card?.type === 'mission' && (
            <MissionCard mission={mission} viewOnly={viewOnly} onPlay={startMission} onAllGames={() => allGames(null)} onClose={close} />
          )}
          {card?.type === 'board' && <BoardCard mission={mission} onClose={close} />}
          {card?.type === 'myRoom' && student && (
            <MyRoomPanel
              student={student}
              progress={{ ...data.student, stars: data.student.stars }}
              headUrl={cast.me?.kid.url ?? ''}
              lessMotion={settings.motion === 'less'}
              onClose={close}
              onPlay={() => allGames(null)}
              onSaveLook={(look) => onSaveLook?.(look)}
              onShowName={onShowName}
              sampleStats={sampleStats}
              startInShop={'shop' in card}
              startInDressUp={'dressUp' in card}
              startOnSparky={'sparky' in card}
              dressUpBack={'dressUp' in card ? dressUpBack : undefined}
              onBuy={onBuy}
              onSaveRoom={onSaveRoom}
              shopStars={data.student.stars}
            />
          )}
          {card?.type === 'soon' && <ComingSoonCard kind={card.kind} onClose={close} />}
          {card?.type === 'stars' &&
            (viewer ? (
              <TeacherBoardCard onOpen={viewer.onBoard} onClose={close} />
            ) : (
              <StarBoardCard sample={sampleBoard} myName={student?.name ?? ''} teacher={mission.teacher} live={liveStatus === 'live'} onClose={close} />
            ))}
          {buddyCardOf && (
            <BuddyCard
              classmate={buddyCardOf}
              kidUrl={buddyCardOf.kidUrl}
              buddyUrl={buddyCardOf.buddyUrl}
              // The Teacher's view: the same card, without Wave.
              onWave={
                viewer
                  ? undefined
                  : () => {
                      close()
                      game.wave()
                    }
              }
              onClose={close}
            />
          )}
        </>
      )}

      {!game && !failed && <OpeningClassroom />}

      {failed && (
        <div className={styles.cover}>
          <div className={styles.message} role="alert">
            <h1>Oops! The classroom can't open here.</h1>
            <p>
              Try Chrome or Edge, and turn on <b>Use graphics acceleration</b> in the browser's settings.
            </p>
            {/* Which part failed, for whoever fixes it: P = drawing the kids, G = the graphics. */}
            <p className={styles.messageCode}>Code {castFailed ? 'P' : 'G'}</p>
            <div className={styles.messageButtons}>
              <button type="button" onClick={() => window.location.reload()}>
                Try again
              </button>
              {viewer ? (
                <button type="button" onClick={viewer.onBack}>
                  Back to planner
                </button>
              ) : (
                <button type="button" onClick={onLogOut}>
                  Log out
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
