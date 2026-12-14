import { Lightbulb } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Companion, type Emotion } from '../../../companions/Companion'
import { KidRig } from '../../../companions/wardrobe/KidRig'
import { Icon } from '../../../components/Icon/Icon'
import { kidLook, lookBuddyColor, lookBuddyExtras, lookColors, lookSparkyExtras, lookYouExtras, sparkyFollows, type Look } from '../../../setup/customizeData'
import type { CharacterPicture } from '../characterTexture'
import type { StudentProgress } from '../lobbyData'
import { LockerGame, type DecorateSnapshot, type LockerActiveChar } from '../locker/LockerGame'
import {
  FURNITURE_ORDER,
  cleanPlacedList,
  DEFAULT_PLACED_FURNITURE,
  isFurnitureId,
  lockerStudentKey,
  readLockerRoomState,
  writeLockerRoomState,
  type FurnitureId,
  type LockerRoomSavedState,
  type PlacedFurniture,
} from '../locker/lockerFurniture'
import type { LockerId } from '../locker/lockerRoom'
import { buddyPicture, kidPicture, sparkyPicture, type LobbyStudent } from '../useLobbyCast'
import { DressUp } from './DressUp'
import { LobbyIcon } from './icons'
import styles from './MyRoomPanel.module.css'
import { RoomIcon } from './roomIcons'
import { SnapshotCamera } from '../snapshot/SnapshotCamera'
import { ShopWindow } from '../shop/ShopWindow'
import {
  FURNITURE_ART,
  FURNITURE_CATEGORIES,
  FURNITURE_CATEGORY_BY_ID,
  SHOP_ITEMS,
  canUseFurniture,
  type FurnitureCategory,
} from '../shop/shopItems'
import { StatsWindow } from '../stats/StatsWindow'
import type { StudentStats } from '../stats/studentStats'

type SubModal = 'stats' | 'shop' | 'wardrobe' | null

/** The switch's views: only the buddies the Student has (Sparky once earned), then the kid, then both together. */
const charOrder = (sparkyEarned: boolean): readonly LockerActiveChar[] =>
  sparkyEarned ? ['buddy', 'sparky', 'hero', 'both'] : ['buddy', 'hero', 'both']

interface LoadedPictures {
  kid: CharacterPicture
  buddy: CharacterPicture
  happyKid?: CharacterPicture
  sparky?: CharacterPicture
}

function measureViewport() {
  if (typeof window === 'undefined') return { w: 1280, h: 720 }
  return { w: window.innerWidth || 1280, h: window.innerHeight || 720 }
}

/**
 * Locker Hub: layered angled 2D PixiJS room (warm wood floor, cream walls,
 * frosted arched left window, color-matched Dress Up & Star Shop lockers with
 * open/closed doors & Names toggle, two-finger pinch zoom, walkable companion,
 * separate Decorate My Furniture mode saved per student) + full-screen Star Shop.
 */
export function MyRoomPanel({
  student,
  progress,
  headUrl,
  lessMotion = false,
  onClose,
  onPlay,
  onSaveLook,
  onShowName,
  sampleStats,
  startInShop = false,
  startInDressUp = false,
  startOnSparky = false,
  dressUpBack,
  onBuy,
  onSaveRoom,
  shopStars,
}: {
  student: LobbyStudent
  progress: StudentProgress
  headUrl: string
  /** App-level Motion: Less setting (combined with OS prefers-reduced-motion). */
  lessMotion?: boolean
  onClose: () => void
  onPlay: () => void
  /** Dress Up's Save my look: saves the Student's look. */
  onSaveLook: (look: Look) => void
  /** The name card's "Show in Lobby" switch. */
  onShowName?: (shown: boolean) => void
  /** The dev Lobby's sample Stats. */
  sampleStats?: StudentStats
  /** Open straight into Star Shop catalog. */
  startInShop?: boolean
  /** Open straight into Dress Up (the Health Center's Try it on). */
  startInDressUp?: boolean
  /** From the Space Center's "Meet Sparky": open on Sparky's view. */
  startOnSparky?: boolean
  /** Opened from a building's "Try it on": Dress Up's back button goes back there instead of to the Locker. */
  dressUpBack?: { label: string; go: () => void }
  /** Star Shop's Buy: waits for the server (throws an ApiError, e.g. 409 NOT_ENOUGH_STARS). Unset = the dev page (kept here). */
  onBuy?: (id: string) => Promise<void>
  /** Decorate: the furniture layout changed (saved on the server). Unset = kept in this browser only. */
  onSaveRoom?: (placed: PlacedFurniture[]) => void
  /** The stars the Star Shop can spend (the server's: game + Prize Wheel stars − spent). Unset = progress.stars. */
  shopStars?: number
}) {
  const storageKey = useMemo(() => lockerStudentKey(student), [student])
  // The dev page has no server: what it "buys" stays here.
  const [devOwned, setDevOwned] = useState<string[]>([])
  const owned = useMemo(() => [...(student.owned ?? []), ...devOwned], [student.owned, devOwned])
  // Dev page only (no server): the stars spent on this page.
  const devSpent = devOwned.reduce((sum, id) => sum + ((SHOP_ITEMS as Record<string, { stars?: number }>)[id]?.stars ?? 0), 0)
  const canUse = useCallback((id: FurnitureId) => canUseFurniture(id, progress.level, owned), [progress.level, owned])
  const [roomState, setRoomState] = useState<LockerRoomSavedState>(() => {
    const local = readLockerRoomState(storageKey)
    // The server's layout wins (it follows the Student to any device); this browser keeps Names on/off.
    const server = onSaveRoom ? cleanPlacedList(student.room, canUse) : null
    const placed = server ?? cleanPlacedList(local.placed, canUse) ?? DEFAULT_PLACED_FURNITURE.map((p) => ({ ...p }))
    return { ...local, placed }
  })
  // Sparky the dragon: earned at the Space Center ('space' badge). Only one buddy follows the kid:
  // the one picked here (saved in the look as `follower`; shown on screen right away).
  const sparkyEarned = (student.badges ?? []).includes('space')
  const [followerPick, setFollowerPick] = useState<'buddy' | 'sparky' | null>(null)
  const follower = sparkyEarned ? (followerPick ?? (sparkyFollows(student.look, student.badges) ? 'sparky' : 'buddy')) : 'buddy'
  const [activeChar, setActiveChar] = useState<LockerActiveChar>(startOnSparky && sparkyEarned ? 'sparky' : 'buddy')
  const [subModal, setSubModal] = useState<SubModal>(startInShop ? 'shop' : null)
  const [snapshotMode, setSnapshotMode] = useState(false)
  const [dressUp, setDressUp] = useState(startInDressUp)
  const dressUpBackRef = useRef(dressUpBack)
  const [decorateMode, setDecorateMode] = useState(false)
  const [trayExpanded, setTrayExpanded] = useState(true)
  const [trayCategory, setTrayCategory] = useState<'all' | FurnitureCategory>('all')
  const pendingPlaceIdRef = useRef<FurnitureId | null>(null)
  const [viewport, setViewport] = useState(measureViewport)
  const [decorateUi, setDecorateUi] = useState<DecorateSnapshot>({
    selectedId: null,
    placingId: null,
    placingTurn: 0,
    placingValid: true,
    invalidReason: null,
  })
  const [canvasFailed, setCanvasFailed] = useState(false)

  const stageRef = useRef<HTMLDivElement>(null)
  const canvasHostRef = useRef<HTMLDivElement>(null)
  const gameRef = useRef<LockerGame | null>(null)

  const [pictures, setPictures] = useState<LoadedPictures | null>(null)
  const [speech, setSpeech] = useState<string | null>(null)
  const [mood, setMood] = useState('Super Cozy!')
  const [emotion, setEmotion] = useState<Emotion>('calm')

  const timers = useRef<number[]>([])
  const activeCharRef = useRef<LockerActiveChar>(activeChar)
  const followerRef = useRef(follower)
  const lessMotionRef = useRef(lessMotion)
  const roomStateRef = useRef(roomState)
  const storageKeyRef = useRef(storageKey)
  const triggerReactionRef = useRef<(text: string, nextMood: string, nextEmotion?: Emotion) => void>(() => {})
  const openLockerRef = useRef<(id: LockerId) => void>(() => {})

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])

  useEffect(() => {
    const onResize = () => setViewport(measureViewport())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const isCompactPhone = viewport.w <= 800 || viewport.h > viewport.w * 1.05

  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms))
  }, [])

  const heroName = student.name || 'You'
  const followerName = follower === 'sparky' ? 'Sparky' : student.buddyName
  const activeName =
    activeChar === 'hero'
      ? heroName
      : activeChar === 'both'
        ? `You & ${followerName}`
        : activeChar === 'sparky'
          ? 'Sparky'
          : student.buddyName

  const triggerReaction = useCallback(
    (text: string, nextMood: string, nextEmotion: Emotion = 'happy') => {
      setSpeech(text)
      setMood(nextMood)
      setEmotion(nextEmotion)
      later(1800, () => {
        setSpeech((cur) => (cur === text ? null : cur))
        setEmotion('calm')
      })
    },
    [later],
  )

  const openLocker = useCallback((id: LockerId) => {
    if (id === 'dressUp') setDressUp(true)
    else setSubModal('shop')
  }, [])

  const updateRoomState = useCallback((updater: (prev: LockerRoomSavedState) => LockerRoomSavedState) => {
    setRoomState((prev) => {
      const next = updater(prev)
      writeLockerRoomState(storageKeyRef.current, next)
      return next
    })
  }, [])

  const onSaveRoomRef = useRef(onSaveRoom)
  useEffect(() => {
    onSaveRoomRef.current = onSaveRoom
  }, [onSaveRoom])
  const handleLayoutChange = useCallback(
    (placed: PlacedFurniture[]) => {
      updateRoomState((prev) => ({ ...prev, placed }))
      onSaveRoomRef.current?.(placed)
    },
    [updateRoomState],
  )

  useEffect(() => {
    dressUpBackRef.current = dressUpBack
    activeCharRef.current = activeChar
    followerRef.current = follower
    lessMotionRef.current = lessMotion
    roomStateRef.current = roomState
    storageKeyRef.current = storageKey
    triggerReactionRef.current = triggerReaction
    openLockerRef.current = openLocker
  }, [dressUpBack, activeChar, follower, lessMotion, roomState, storageKey, triggerReaction, openLocker])

  // Load official KIDDEX character pictures whenever student look/avatar/buddy updates.
  const lookKey = JSON.stringify(student.look)
  useEffect(() => {
    let alive = true
    const look = JSON.parse(lookKey) as Look
    Promise.all([
      kidPicture(student.avatar, look),
      buddyPicture(student.buddy, look),
      kidPicture(student.avatar, look, 'happy').catch(() => undefined),
      sparkyEarned ? sparkyPicture(look).catch(() => undefined) : Promise.resolve(undefined),
    ]).then(
      ([kid, buddy, happyKid, sparky]) => {
        if (alive) setPictures({ kid, buddy, happyKid, sparky })
      },
      () => {
        // Retry allowed on next look update if a network image failed.
      },
    )
    return () => {
      alive = false
    }
  }, [student.avatar, student.buddy, lookKey, sparkyEarned])

  // Start the PixiJS Locker scene once when pictures & host are ready; keep position across Dress Up / Shop returns.
  useEffect(() => {
    const host = canvasHostRef.current
    if (!host || !pictures || gameRef.current) return

    const initial = roomStateRef.current
    const game = new LockerGame(
      host,
      {
        activeChar: activeCharRef.current,
        kid: pictures.kid,
        buddy: pictures.buddy,
        happyKid: pictures.happyKid,
        sparky: pictures.sparky,
        sparkyFollows: followerRef.current === 'sparky',
      },
      {
        lessMotion: lessMotionRef.current,
        namesVisible: initial.namesVisible,
        lightsOn: initial.lightsOn,
        initialPlaced: initial.placed,
        onArriveLocker: (id) => openLockerRef.current(id),
        onTapCharacter: () => {
          const followerName = followerRef.current === 'sparky' ? 'Sparky' : student.buddyName
          const name =
            activeCharRef.current === 'hero'
              ? student.name || 'You'
              : activeCharRef.current === 'both'
                ? `You & ${followerName}`
                : activeCharRef.current === 'sparky'
                  ? 'Sparky'
                  : student.buddyName
          triggerReactionRef.current(`Hi, ${name}!`, 'Super Happy!', 'happy')
        },
        onLayoutChange: (nextPlaced) => handleLayoutChange(nextPlaced),
        onDecorateChange: (nextDecorate) => setDecorateUi(nextDecorate),
        onFailed: () => setCanvasFailed(true),
      },
    )
    gameRef.current = game
    void game.start()
  }, [pictures, student.name, student.buddyName, handleLayoutChange])

  // Cleanup PixiJS scene only when leaving Locker back to Classroom Lobby.
  useEffect(() => {
    return () => {
      gameRef.current?.destroy()
      gameRef.current = null
    }
  }, [])

  // Refresh artwork or active character in place without resetting companion coordinates.
  useEffect(() => {
    if (!pictures || !gameRef.current) return
    gameRef.current.updateCast({
      activeChar,
      kid: pictures.kid,
      buddy: pictures.buddy,
      happyKid: pictures.happyKid,
      sparky: pictures.sparky,
      sparkyFollows: follower === 'sparky',
    })
  }, [pictures, activeChar, follower])

  useEffect(() => {
    gameRef.current?.setLessMotion(lessMotion)
  }, [lessMotion])

  useEffect(() => {
    gameRef.current?.setNamesVisible(roomState.namesVisible)
  }, [roomState.namesVisible])

  useEffect(() => {
    gameRef.current?.setLightsOn(roomState.lightsOn)
  }, [roomState.lightsOn])

  useEffect(() => {
    gameRef.current?.setDecorateMode(decorateMode)
    if (decorateMode && pendingPlaceIdRef.current) {
      const id = pendingPlaceIdRef.current
      pendingPlaceIdRef.current = null
      gameRef.current?.startPlacingItem(id)
    }
  }, [decorateMode])

  const hasFloatingBar = decorateMode && Boolean(decorateUi.selectedId || decorateUi.placingId)

  // Adjust Pixi viewport insets so the angled room, lockers, and companion stay 100% visible around My Furniture.
  useEffect(() => {
    const game = gameRef.current
    if (!game) return
    if (decorateMode) {
      if (isCompactPhone) {
        game.setViewportInsets({
          top: 44,
          right: 8,
          bottom: (trayExpanded ? 116 : 44) + (hasFloatingBar ? 42 : 0),
          left: 8,
        })
      } else {
        game.setViewportInsets({
          top: 48,
          right: viewport.w >= 1024 ? 276 : 230,
          bottom: hasFloatingBar ? 54 : 12,
          left: 10,
        })
      }
    } else {
      game.setViewportInsets({ top: 14, right: 8, bottom: 10, left: 8 })
    }
  }, [decorateMode, isCompactPhone, trayExpanded, hasFloatingBar, viewport.w, viewport.h, pictures])

  // Pause floor/locker input while overlays (Dress Up, Shop, Stats, Wardrobe, Snapshot) are active.
  useEffect(() => {
    gameRef.current?.setInputEnabled(!(dressUp || subModal !== null || snapshotMode))
  }, [dressUp, subModal, snapshotMode])

  // Close sub-modals, Snapshot, Dress Up, or Decorate mode on Escape before letting MainLobby close Locker.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (subModal) {
        e.stopPropagation()
        setSubModal(null)
      } else if (snapshotMode) {
        e.stopPropagation()
        setSnapshotMode(false)
      } else if (dressUp) {
        e.stopPropagation()
        if (dressUpBackRef.current) dressUpBackRef.current.go()
        else setDressUp(false)
      } else if (decorateMode) {
        e.stopPropagation()
        setDecorateMode(false)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [subModal, snapshotMode, dressUp, decorateMode])

  const xpPercent = Math.min(100, Math.round((progress.xp / progress.xpGoal) * 100))

  // Character look helpers for portrait preview card
  const kid = kidLook(student.look, student.avatar)
  const colors = lookColors(student.look)
  const youExtras = lookYouExtras(student.look)
  const buddyExtras = lookBuddyExtras(student.look)
  const buddyColor = lookBuddyColor(student.look)

  const switchCharacter = (next: LockerActiveChar) => {
    setActiveChar(next)
    if (next === 'hero') {
      triggerReaction(`${heroName} is ready to learn!`, 'Ready!', 'happy')
    } else if (next === 'both') {
      triggerReaction('Better together!', 'Best friends!', 'happy')
    } else if (next === 'sparky') {
      triggerReaction('Rawr! Let’s fly!', 'Soaring!', 'happy')
    } else {
      triggerReaction('Ready to explore?', 'Super Cozy!', 'calm')
    }
  }

  const cycleCharacter = (dir: -1 | 1) => {
    const order = charOrder(sparkyEarned)
    const idx = Math.max(0, order.indexOf(activeChar))
    const next = order[(idx + dir + order.length) % order.length]
    switchCharacter(next)
  }

  const triggerLocker = (id: LockerId) => {
    if (decorateMode) return
    if (gameRef.current && !canvasFailed) {
      gameRef.current.walkToLocker(id)
    } else {
      openLocker(id)
    }
  }

  const toggleNames = () => {
    updateRoomState((prev) => ({ ...prev, namesVisible: !prev.namesVisible }))
  }

  const toggleLights = () => {
    updateRoomState((prev) => ({ ...prev, lightsOn: !prev.lightsOn }))
  }

  const handleBuy = async (id: string) => {
    if (onBuy) await onBuy(id)
    else setDevOwned((prev) => (prev.includes(id) ? prev : [...prev, id]))
  }

  const handlePlayGames = () => {
    onClose()
    onPlay()
  }

  // My Furniture: everything free, unlocked by level, or bought.
  const ownedOrdered = useMemo(() => FURNITURE_ORDER.filter(canUse), [canUse])
  const filteredSideItems = useMemo(
    () =>
      trayCategory === 'all'
        ? ownedOrdered
        : ownedOrdered.filter((id) => FURNITURE_CATEGORY_BY_ID[id] === trayCategory),
    [ownedOrdered, trayCategory],
  )
  const placedIds = useMemo(() => new Set(roomState.placed.map((p) => p.id)), [roomState.placed])

  const handleTrayItemClick = (id: FurnitureId) => {
    if (placedIds.has(id)) {
      gameRef.current?.selectPlacedItem(decorateUi.selectedId === id ? null : id)
    } else {
      gameRef.current?.startPlacingItem(decorateUi.placingId === id ? null : id)
    }
  }

  const renderBuddy = (still: boolean) => (
    <Companion
      id={student.buddy}
      className={styles.rigFigure}
      buddyColor={buddyColor}
      extras={buddyExtras}
      emotion={still ? 'calm' : emotion}
      still={still}
    />
  )

  const renderKid = (still: boolean) => (
    <KidRig
      kid={student.avatar}
      look={kid}
      className={styles.rigFigure}
      extras={youExtras}
      emotion={still ? 'calm' : emotion}
      still={still}
      fallback={
        <Companion
          id={student.avatar}
          className={styles.rigFigure}
          colors={colors}
          extras={youExtras}
          emotion={still ? 'calm' : emotion}
          still={still}
        />
      }
    />
  )

  const renderSparky = (still: boolean) => (
    <Companion id="sparky" className={styles.rigFigure} extras={lookSparkyExtras(student.look)} emotion={still ? 'calm' : emotion} still={still} />
  )

  const renderActiveFigure = (still = false) => {
    if (activeChar === 'buddy') return renderBuddy(still)
    if (activeChar === 'hero') return renderKid(still)
    if (activeChar === 'sparky') return renderSparky(still)
    return (
      <div className={styles.pair}>
        <div className={styles.pairKid}>{renderKid(still)}</div>
        <div className={styles.pairBuddy}>{follower === 'sparky' ? renderSparky(still) : renderBuddy(still)}</div>
      </div>
    )
  }

  // Under the buddy: who follows the kid (one at a time). Only once there is more than one buddy.
  const followRow = () => {
    if (!sparkyEarned || (activeChar !== 'buddy' && activeChar !== 'sparky')) return null
    const who = activeChar
    return follower === who ? (
      <span className={styles.followingTag}>✓ Follows you</span>
    ) : (
      <button
        type="button"
        className={styles.followBtn}
        onClick={() => {
          setFollowerPick(who)
          onSaveLook({ ...student.look, follower: who })
          triggerReaction(who === 'sparky' ? 'Sparky will fly with you!' : `${student.buddyName} will walk with you!`, 'Best friends!', 'happy')
        }}
      >
        Follow me
      </button>
    )
  }

  return (
    <div
      className={styles.roomOverlay}
      data-lights-off={!roomState.lightsOn ? 'true' : undefined}
      role="dialog"
      aria-modal="true"
      aria-label="Locker"
    >
      <div className={styles.stage} ref={stageRef}>
        {/* ---------- Layer 1: Angled 2D PixiJS Room, Furniture & Walkable Companion ---------- */}
        <div ref={canvasHostRef} className={styles.roomCanvas} />

        {/* Accessible locker triggers (plus fallback bar if WebGL fails to initialize) */}
        <div className={canvasFailed ? styles.fallbackLockers : styles.srOnly}>
          <button type="button" onClick={() => triggerLocker('dressUp')}>
            Open Dress Up
          </button>
          <button type="button" onClick={() => triggerLocker('starShop')}>
            Open Star Shop
          </button>
        </div>

        {/* ---------- Layer 2: Top HUD ---------- */}
        {!snapshotMode && !dressUp && (
          <header
            className={decorateMode && !isCompactPhone ? `${styles.topHud} ${styles.topHudDecorateWide}` : styles.topHud}
          >
            <div className={styles.brandRow}>
              <div className={styles.brandBadge}>
                <span className={styles.brandHouse} aria-hidden="true">
                  <LobbyIcon name="house" size={18} />
                </span>
                <span className={styles.kiddexWord}>KIDDEX</span>
                <span className={styles.brandDivider}>|</span>
                <span className={styles.brandRoom}>LOCKER</span>
              </div>

              {!decorateMode && (
                <button
                  type="button"
                  className={styles.namesToggleBtn}
                  aria-pressed={roomState.namesVisible}
                  onClick={toggleNames}
                >
                  <span>Names</span>
                  <span className={styles.namesState}>{roomState.namesVisible ? 'On' : 'Off'}</span>
                </button>
              )}

              <button
                type="button"
                className={`${styles.namesToggleBtn} ${styles.lightsToggleBtn}`}
                aria-pressed={roomState.lightsOn}
                aria-label={roomState.lightsOn ? 'Turn room lights off' : 'Turn room lights on'}
                onClick={toggleLights}
              >
                <Lightbulb size={15} aria-hidden="true" />
                <span>Lights</span>
                <span className={`${styles.namesState} ${styles.lightsState}`}>{roomState.lightsOn ? 'On' : 'Off'}</span>
              </button>
            </div>

            {decorateMode ? (
              <div className={styles.decorateTopActions}>
                <button type="button" className={styles.decorateDoneBtn} onClick={() => setDecorateMode(false)}>
                  Done
                </button>
              </div>
            ) : (
              <div className={styles.hudStatsRow}>
                <div className={styles.xpCard} aria-label={`Level ${progress.level}, ${progress.xp} of ${progress.xpGoal} XP`}>
                  <span className={styles.avaCircle}>
                    <img src={headUrl} alt="" draggable={false} />
                  </span>
                  <div className={styles.xpDetails}>
                    <div className={styles.lvRow}>
                      <span className={styles.lvText}>Lv. {progress.level}</span>
                    </div>
                    <div className={styles.xpTrack}>
                      <i style={{ width: `${xpPercent}%` }} />
                      <span>
                        {progress.xp} / {progress.xpGoal} XP
                      </span>
                    </div>
                  </div>
                </div>

                <div className={styles.currencies}>
                  <div className={styles.statPill} aria-label={`${progress.stars} stars`}>
                    <LobbyIcon name="star" size={17} />
                    <span>{progress.stars}</span>
                  </div>
                  <button
                    type="button"
                    className={`${styles.statPill} ${styles.streakPill}`}
                    aria-label={`${progress.streakDays} day streak, view achievements`}
                    onClick={() => setSubModal('stats')}
                  >
                    <LobbyIcon name="flame" size={17} />
                    <span>{progress.streakDays}d</span>
                  </button>
                </div>
              </div>
            )}
          </header>
        )}

        {/* ---------- Invalid Placement Feedback Pill ---------- */}
        {decorateMode && decorateUi.invalidReason && !dressUp && !snapshotMode && (
          <div className={styles.decorateErrorToast} role="status">
            {decorateUi.invalidReason}
          </div>
        )}

        {/* ---------- Reaction Speech Pill ---------- */}
        {speech && !dressUp && !decorateMode && (
          <div className={styles.reactionBar} aria-live="polite" data-no-photo>
            <div className={styles.speechBubble}>
              <span>{speech}</span>
            </div>
          </div>
        )}

        {/* ---------- Layer 2b: Normal Locker Middle HUD Panels ---------- */}
        {!dressUp && !decorateMode && (
          <div className={styles.mainArea}>
            {!snapshotMode && (
              <aside className={styles.leftNav} aria-label="Locker menu">
                <button
                  type="button"
                  className={styles.sideNavBtn}
                  style={{ '--nav-bg': 'var(--color-tint-lavender)' } as CSSProperties}
                  onClick={() => setSubModal('stats')}
                >
                  <span className={styles.sideNavIcon}>
                    <RoomIcon name="stats" size={22} />
                  </span>
                  <span className={styles.sideNavLabel}>Stats</span>
                </button>

                <button
                  type="button"
                  className={styles.sideNavBtn}
                  style={{ '--nav-bg': 'var(--color-sky-light)' } as CSSProperties}
                  onClick={() => setSnapshotMode(true)}
                >
                  <span className={styles.sideNavIcon}>
                    <RoomIcon name="camera" size={22} />
                  </span>
                  <span className={styles.sideNavLabel}>Snapshot</span>
                </button>

                <button
                  type="button"
                  className={styles.sideNavBtn}
                  style={{ '--nav-bg': 'var(--color-tint-peach)' } as CSSProperties}
                  onClick={() => {
                    setTrayExpanded(true)
                    setDecorateMode(true)
                  }}
                >
                  <span className={styles.sideNavIcon}>
                    <RoomIcon name="sparkle" size={22} />
                  </span>
                  <span className={styles.sideNavLabel}>Decorate</span>
                </button>
              </aside>
            )}

            {!snapshotMode && (
              <div className={styles.mobileActions}>
                {activeChar === 'hero' && <NameCard name={student.name} shown={!!student.nameShown} onShow={onShowName} />}

                <button type="button" className={styles.playBtn} onClick={handlePlayGames}>
                  <LobbyIcon name="pad" size={22} />
                  <span>PLAY</span>
                  <span aria-hidden="true">▶</span>
                </button>
              </div>
            )}

            {!snapshotMode && (
              <aside className={styles.rightActions} aria-label="Companion actions">
                <div className={styles.portraitCard}>
                  <div className={styles.portraitHead}>
                    <button
                      type="button"
                      className={styles.cycleBtn}
                      aria-label="Previous character"
                      onClick={() => cycleCharacter(-1)}
                    >
                      ‹
                    </button>
                    <span className={styles.portraitName}>
                      <LobbyIcon name="paw" size={14} />
                      <span>{activeName}</span>
                    </span>
                    <button
                      type="button"
                      className={styles.cycleBtn}
                      aria-label="Next character"
                      onClick={() => cycleCharacter(1)}
                    >
                      ›
                    </button>
                  </div>

                  <button
                    type="button"
                    className={styles.portraitFrame}
                    aria-label="Choose who hangs out in Locker"
                    onClick={() => setSubModal('wardrobe')}
                  >
                    <div className={styles.portraitFigure} data-pair={activeChar === 'both' || undefined}>
                      {renderActiveFigure(true)}
                    </div>
                    <span className={styles.moodTag}>{mood}</span>
                  </button>

                  {followRow()}

                  {activeChar === 'hero' && <NameCard name={student.name} shown={!!student.nameShown} onShow={onShowName} />}
                </div>

                <button type="button" className={styles.playBtn} onClick={handlePlayGames}>
                  <LobbyIcon name="pad" size={20} />
                  <span>PLAY</span>
                  <span aria-hidden="true">▶</span>
                </button>
              </aside>
            )}
          </div>
        )}

        {/* ---------- Floating Decorate Action Bar (Rotate / Place or Store / Cancel) ---------- */}
        {hasFloatingBar && !dressUp && !snapshotMode && (
          <div
            className={
              isCompactPhone
                ? `${styles.floatingControls} ${styles.floatingControlsCompact}`
                : `${styles.floatingControls} ${styles.floatingControlsWide}`
            }
            data-collapsed={!trayExpanded || undefined}
          >
            <button
              type="button"
              className={`${styles.floatingBtn} ${styles.floatingBtnCancel}`}
              onClick={() => gameRef.current?.cancelSelectionOrPlacement()}
            >
              <span>✕</span>
              <span>Cancel</span>
            </button>

            <button
              type="button"
              className={`${styles.floatingBtn} ${styles.floatingBtnRotate}`}
              onClick={() => gameRef.current?.rotateActiveItem()}
            >
              <span>↻</span>
              <span>Rotate</span>
            </button>

            {decorateUi.placingId ? (
              <button
                type="button"
                className={`${styles.floatingBtn} ${styles.floatingBtnPrimary}`}
                disabled={!decorateUi.placingValid}
                onClick={() => gameRef.current?.confirmPlacement()}
              >
                <span>✓</span>
                <span>Place</span>
              </button>
            ) : (
              <button
                type="button"
                className={`${styles.floatingBtn} ${styles.floatingBtnStore}`}
                onClick={() => gameRef.current?.removeSelectedItem()}
              >
                <span>Store</span>
              </button>
            )}
          </div>
        )}

        {/* ---------- Decorate Mode: My Furniture (Collapsible Bottom Tray vs Right Side Panel) ---------- */}
        {decorateMode && !dressUp && !snapshotMode && (
          isCompactPhone ? (
            <aside
              className={styles.furnitureTray}
              data-collapsed={!trayExpanded ? 'true' : undefined}
              aria-label="My Furniture"
            >
              <div className={styles.trayLeftCol}>
                <h2 className={styles.furnitureTitle}>My Furniture</h2>
                <button
                  type="button"
                  className={styles.chevronBtn}
                  aria-expanded={trayExpanded}
                  aria-label={trayExpanded ? 'Collapse My Furniture' : 'Expand My Furniture'}
                  onClick={() => setTrayExpanded((v) => !v)}
                >
                  {trayExpanded ? '⌄' : '⌃'}
                </button>
              </div>

              {trayExpanded && (
                <>
                  <div className={styles.trayDivider} aria-hidden="true" />
                  <div className={styles.trayCards} role="list">
                    {ownedOrdered.map((id) => {
                      const isPlaced = placedIds.has(id)
                      const isSelected = decorateUi.selectedId === id
                      const isPlacing = decorateUi.placingId === id
                      return (
                        <button
                          key={id}
                          type="button"
                          role="listitem"
                          className={styles.traySquareCard}
                          data-active={isSelected || isPlacing || undefined}
                          data-placed={isPlaced || undefined}
                          onClick={() => handleTrayItemClick(id)}
                        >
                          <span className={styles.traySquareIcon}>
                            <img className={styles.furnitureArt} src={FURNITURE_ART[id]} alt="" draggable={false} />
                          </span>
                          <span className={styles.traySquareLabel}>{SHOP_ITEMS[id].label}</span>
                        </button>
                      )
                    })}
                  </div>
                </>
              )}

              <div className={styles.trayDivider} aria-hidden="true" />
              <div className={styles.trayRightCol}>
                <button type="button" className={styles.shopShortcutPill} onClick={() => setSubModal('shop')}>
                  <span className={styles.shortcutStar} aria-hidden="true">★</span>
                  <span>Star Shop</span>
                </button>
              </div>
            </aside>
          ) : (
            <aside className={styles.furnitureSidePanel} aria-label="My Furniture">
              <div className={styles.sidePanelHeader}>
                <h2 className={styles.furnitureTitle}>My Furniture</h2>
              </div>

              {ownedOrdered.length > 6 && (
                <div className={styles.sidePanelFilters} role="group" aria-label="Filter My Furniture">
                  <button
                    type="button"
                    className={styles.sideFilterChip}
                    aria-pressed={trayCategory === 'all'}
                    onClick={() => setTrayCategory('all')}
                  >
                    All
                  </button>
                  {FURNITURE_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      className={styles.sideFilterChip}
                      aria-pressed={trayCategory === cat.id}
                      onClick={() => setTrayCategory(cat.id)}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              )}

              <div className={styles.sidePanelList} role="list">
                {filteredSideItems.map((id) => {
                  const isPlaced = placedIds.has(id)
                  const isSelected = decorateUi.selectedId === id
                  const isPlacing = decorateUi.placingId === id
                  return (
                    <button
                      key={id}
                      type="button"
                      role="listitem"
                      className={styles.sidePanelCard}
                      data-active={isSelected || isPlacing || undefined}
                      data-placed={isPlaced || undefined}
                      onClick={() => handleTrayItemClick(id)}
                    >
                      <span className={styles.sidePanelIcon}>
                        <img className={styles.furnitureArt} src={FURNITURE_ART[id]} alt="" draggable={false} />
                      </span>
                      <span className={styles.sidePanelText}>
                        <strong>{SHOP_ITEMS[id].label}</strong>
                        <small>{isPlacing ? 'Placing' : isSelected ? 'Selected' : isPlaced ? 'Owned' : 'In bag'}</small>
                      </span>
                    </button>
                  )
                })}
              </div>

              <button type="button" className={styles.shopShortcutPillWide} onClick={() => setSubModal('shop')}>
                <span className={styles.shortcutStar} aria-hidden="true">★</span>
                <span>Star Shop</span>
              </button>
            </aside>
          )
        )}

        {/* ---------- Bottom Bar (Desktop Lobby Pill + Mobile Bottom Nav) ---------- */}
        {!snapshotMode && !dressUp && !decorateMode && (
          <>
            <footer className={styles.desktopBottom}>
              <button type="button" className={styles.bottomPill} onClick={onClose}>
                <Icon name="arrowLeft" size={18} />
                <span>Lobby</span>
              </button>
            </footer>

            <nav className={styles.mobileNav} aria-label="Locker navigation">
              <button type="button" className={styles.mobileNavItem} onClick={onClose}>
                <Icon name="arrowLeft" size={18} />
                <span>Lobby</span>
              </button>
              <button type="button" className={styles.mobileNavItem} onClick={() => setSubModal('stats')}>
                <RoomIcon name="stats" size={18} />
                <span>Stats</span>
              </button>
              <button type="button" className={styles.mobileNavItem} onClick={() => setSnapshotMode(true)}>
                <RoomIcon name="camera" size={18} />
                <span>Snapshot</span>
              </button>
              <button
                type="button"
                className={styles.mobileNavItem}
                onClick={() => {
                  setTrayExpanded(true)
                  setDecorateMode(true)
                }}
              >
                <RoomIcon name="sparkle" size={18} />
                <span>Decorate</span>
              </button>
              <button type="button" className={styles.mobileNavItem} onClick={() => setSubModal('wardrobe')}>
                <span className={styles.avaTiny}>
                  <img src={headUrl} alt="" draggable={false} />
                </span>
                <span>My Character</span>
              </button>
            </nav>
          </>
        )}

        {/* ---------- Snapshot Overlay ---------- */}
        {snapshotMode && (
          <SnapshotCamera
            stageRef={stageRef}
            caption={activeChar === 'hero' ? 'Locker' : `Locker with ${student.buddyName}`}
            onCheese={() => {
              setSpeech('Say cheese!')
              setMood('Photo time!')
              setEmotion('happy')
              later(1600, () => {
                setSpeech((cur) => (cur === 'Say cheese!' ? null : cur))
                setEmotion('calm')
              })
            }}
            onClose={() => setSnapshotMode(false)}
          />
        )}

        {/* ---------- Dress Up Screen (Mirror + Saved Looks + Save) ---------- */}
        {dressUp && (
          <DressUp
            student={{ ...student, owned }}
            level={progress.level}
            onSave={onSaveLook}
            onBack={dressUpBack ? dressUpBack.go : () => setDressUp(false)}
            backLabel={dressUpBack?.label}
          />
        )}

        {/* ---------- Full-screen Star Shop (opened from Star Shop locker OR Decorate shortcut) ---------- */}
        {subModal === 'shop' && (
          <ShopWindow
            stars={Math.max(0, (shopStars ?? progress.stars) - devSpent)}
            level={progress.level}
            owned={owned}
            onBuy={handleBuy}
            onDecorate={(itemId) => {
              setSubModal(null)
              setTrayExpanded(true)
              if (itemId && isFurnitureId(itemId)) pendingPlaceIdRef.current = itemId
              if (decorateMode) {
                const id = pendingPlaceIdRef.current
                pendingPlaceIdRef.current = null
                if (id) gameRef.current?.startPlacingItem(id)
              } else {
                setDecorateMode(true)
              }
            }}
            onDressUp={() => {
              setSubModal(null)
              setDressUp(true)
            }}
            onClose={() => setSubModal(null)}
          />
        )}

        {/* ---------- Stats & Wardrobe Sub-modals ---------- */}
        {subModal === 'stats' && <StatsWindow buddyName={student.buddyName} sample={sampleStats} onClose={() => setSubModal(null)} />}
        {subModal === 'wardrobe' && (
          <div
            className={styles.subBackdrop}
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) setSubModal(null)
            }}
          >
            <div className={styles.subCard} role="dialog" aria-modal="true" aria-label="Who hangs out in Locker?">
              <button type="button" className={styles.subClose} onClick={() => setSubModal(null)} aria-label="Close">
                ✕
              </button>

              <h2 className={styles.subTitle}>Who hangs out in Locker?</h2>
              <p className={styles.subDesc}>Choose who joins your Locker.</p>

              <div className={styles.charSwitchRow} role="tablist" aria-label="Switch room character">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeChar === 'buddy'}
                  data-active={activeChar === 'buddy'}
                  className={styles.charSwitchBtn}
                  onClick={() => switchCharacter('buddy')}
                >
                  <LobbyIcon name="paw" size={16} />
                  <span>{student.buddyName}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeChar === 'hero'}
                  data-active={activeChar === 'hero'}
                  className={styles.charSwitchBtn}
                  onClick={() => switchCharacter('hero')}
                >
                  <span className={styles.avaTiny} aria-hidden="true">
                    <img src={headUrl} alt="" draggable={false} />
                  </span>
                  <span>{heroName}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function NameCard({ name, shown, onShow }: { name: string; shown: boolean; onShow?: (shown: boolean) => void }) {
  const [on, setOn] = useState(shown)
  const flip = () => {
    setOn(!on)
    onShow?.(!on)
  }
  return (
    <div className={styles.nameCard}>
      <span className={styles.nameLabel}>My name</span>
      <strong className={styles.nameValue}>{name || 'Not set yet'}</strong>
      <button type="button" role="switch" aria-checked={on} className={styles.nameRow} onClick={flip} disabled={!name}>
        <span className={styles.nameText}>
          Show in Lobby
          <small>{on ? 'Classmates see it' : 'Only you + Teacher'}</small>
        </span>
        <span className={on ? `${styles.nameSwitch} ${styles.nameSwitchOn}` : styles.nameSwitch} aria-hidden="true">
          <i />
        </span>
      </button>
    </div>
  )
}
