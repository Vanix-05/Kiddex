import { useEffect, useRef, useState, type CSSProperties } from 'react'
import storyDragon from '../../../assets/characters/web/story-dragon.webp'
import { Companion, type Emotion } from '../../../companions/Companion'
import { KidRig } from '../../../companions/wardrobe/KidRig'
import { Icon } from '../../../components/Icon/Icon'
import { kidLook, lookBuddyColor, lookBuddyExtras, lookColors, lookYouExtras } from '../../../setup/customizeData'
import type { StudentProgress } from '../lobbyData'
import type { LobbyStudent } from '../useLobbyCast'
import { LobbyIcon } from './icons'
import { RoomIcon, type RoomIconName } from './roomIcons'
import styles from './MyRoomPanel.module.css'

type ActiveCharacter = 'hero' | 'buddy' | 'sparky'
type SubModal = 'store' | 'stats' | 'wardrobe' | null

interface LockerDef {
  id: string
  label: string
  colorClass: string
  icon: RoomIconName
  gear: [string, string]
}

const LEFT_LOCKERS: readonly LockerDef[] = [
  { id: '#01', label: 'SWIM', colorClass: styles.lockerBlue, icon: 'swim', gear: ['🩱', '🥽'] },
  { id: '#02', label: 'OUTDOOR', colorClass: styles.lockerGreen, icon: 'outdoor', gear: ['🎒', '🧭'] },
  { id: '#03', label: 'SCHOOL', colorClass: styles.lockerAmber, icon: 'school', gear: ['📚', '✏️'] },
]

const RIGHT_LOCKERS: readonly LockerDef[] = [
  { id: '#04', label: 'PARTY', colorClass: styles.lockerPurple, icon: 'party', gear: ['👗', '🎀'] },
  { id: '#05', label: 'MAGIC', colorClass: styles.lockerPink, icon: 'magic', gear: ['🪄', '✨'] },
  { id: '#06', label: 'SPORTS', colorClass: styles.lockerYellow, icon: 'sports', gear: ['👟', '⚽'] },
]

const ALL_LOCKERS: readonly LockerDef[] = [...LEFT_LOCKERS, ...RIGHT_LOCKERS]

const CHAR_ORDER: readonly ActiveCharacter[] = ['buddy', 'hero', 'sparky']

const BUNTING_COLORS = [
  'var(--color-story-girl)',
  'var(--color-game-letter-d)',
  'var(--color-game-star)',
  'var(--color-game-match)',
  'var(--color-game-letter-c)',
  'var(--color-tint-peach)',
] as const

const LOCKER_SLOT_KEY = 'kiddex.room.savedSlot'

function readSavedSlot(): string {
  try {
    return localStorage.getItem(LOCKER_SLOT_KEY) ?? '#04'
  } catch {
    return '#04'
  }
}

function saveLockerSlot(id: string) {
  try {
    localStorage.setItem(LOCKER_SLOT_KEY, id)
  } catch {
    // Ignore storage issues.
  }
}

interface Burst {
  id: number
  text: string
}

/**
 * My Room (Pet Room & Locker Hub): responsive 16:9 desktop stage & dedicated
 * portrait mobile layout, opened from the Lobby's "My Room" button.
 */
export function MyRoomPanel({
  student,
  progress,
  headUrl,
  section,
  onClose,
  onPlay,
  onCustomize,
  onShop,
}: {
  student: LobbyStudent
  progress: StudentProgress
  headUrl: string
  section: string
  onClose: () => void
  onPlay: () => void
  onCustomize?: () => void
  onShop?: () => void
}) {
  const [activeChar, setActiveChar] = useState<ActiveCharacter>('buddy')
  const [subModal, setSubModal] = useState<SubModal>(null)
  const [openLockers, setOpenLockers] = useState<Record<string, boolean>>({})
  const [savedSlot, setSavedSlot] = useState<string>(readSavedSlot)
  const [justSaved, setJustSaved] = useState(false)
  const [snapshotMode, setSnapshotMode] = useState(false)

  const [speech, setSpeech] = useState('Ready to explore?')
  const [mood, setMood] = useState('😊 Super Cozy!')
  const [emotion, setEmotion] = useState<Emotion>('calm')
  const [actionAnim, setActionAnim] = useState<'bounce' | 'wiggle' | null>(null)
  const [bursts, setBursts] = useState<Burst[]>([])

  const timers = useRef<number[]>([])
  const burstId = useRef(0)

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])

  // Close sub-modals or snapshot mode on Escape before letting MainLobby close the room.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (subModal) {
        e.stopPropagation()
        setSubModal(null)
      } else if (snapshotMode) {
        e.stopPropagation()
        setSnapshotMode(false)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [subModal, snapshotMode])

  const later = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms))
  }

  const activeName =
    activeChar === 'hero' ? student.name : activeChar === 'sparky' ? 'Sparky' : student.buddyName

  const coins = progress.stars * 2
  const xpPercent = Math.min(100, Math.round((progress.xp / progress.xpGoal) * 100))

  // Character look helpers (same as CustomizeScreen)
  const kid = kidLook(student.look, student.avatar)
  const colors = lookColors(student.look)
  const youExtras = lookYouExtras(student.look)
  const buddyExtras = lookBuddyExtras(student.look)
  const buddyColor = lookBuddyColor(student.look)

  const triggerReaction = (
    nextSpeech: string,
    nextMood: string,
    burstText: string,
    anim: 'bounce' | 'wiggle' = 'bounce',
    nextEmotion: Emotion = 'happy',
  ) => {
    setSpeech(nextSpeech)
    setMood(nextMood)
    setEmotion(nextEmotion)
    setActionAnim(null)
    requestAnimationFrame(() => setActionAnim(anim))

    const id = ++burstId.current
    setBursts((prev) => [...prev.slice(-3), { id, text: burstText }])
    later(1100, () => setBursts((prev) => prev.filter((b) => b.id !== id)))
    later(1400, () => {
      setActionAnim(null)
      setEmotion('calm')
    })
  }

  const switchCharacter = (next: ActiveCharacter) => {
    setActiveChar(next)
    const who = next === 'hero' ? student.name : next === 'sparky' ? 'Sparky' : student.buddyName
    if (next === 'sparky') {
      triggerReaction('Ready to roar! 🔥', '🔥 Fired Up!', '🔥✨', 'bounce')
    } else if (next === 'hero') {
      triggerReaction(`${who} is ready to learn!`, '🌟 Ready!', '⭐', 'wiggle')
    } else {
      triggerReaction('Ready to explore?', '😊 Super Cozy!', '💖', 'bounce')
    }
  }

  const cycleCharacter = (dir: -1 | 1) => {
    const idx = CHAR_ORDER.indexOf(activeChar)
    const next = CHAR_ORDER[(idx + dir + CHAR_ORDER.length) % CHAR_ORDER.length]
    switchCharacter(next)
  }

  const toggleLocker = (locker: LockerDef) => {
    const willOpen = !openLockers[locker.id]
    setOpenLockers((prev) => ({ ...prev, [locker.id]: willOpen }))
    setSpeech(
      willOpen
        ? `${locker.label.charAt(0) + locker.label.slice(1).toLowerCase()} locker open!`
        : `Closed ${locker.id}. Neat!`,
    )
  }

  const handleSaveOutfit = (slotId?: string) => {
    const target = slotId ?? ALL_LOCKERS.find((l) => openLockers[l.id])?.id ?? savedSlot
    setSavedSlot(target)
    saveLockerSlot(target)
    setJustSaved(true)
    triggerReaction(`Saved in Locker ${target}!`, '✨ Saved!', '💾 ✓', 'wiggle')
    later(1800, () => setJustSaved(false))
  }

  const handleFeed = () =>
    triggerReaction(`Yum! ${activeName} loved it!`, '😋 Yummy!', '🍎💖', 'wiggle')

  const handlePet = () =>
    triggerReaction(`${activeName} feels loved!`, '💖 Super Happy!', '💖✨', 'bounce')

  const handlePlayTogether = () =>
    triggerReaction(`Yay! Playtime with ${activeName}!`, '🎈 Playful!', '🎈🎉', 'bounce')

  const handlePlayGames = () => {
    onClose()
    onPlay()
  }

  const handleStore = () => {
    if (onShop) {
      onShop()
    } else {
      setSubModal('store')
    }
  }

  const renderActiveFigure = (still = false) => {
    if (activeChar === 'buddy') {
      return (
        <Companion
          id={student.buddy}
          className={styles.rigFigure}
          buddyColor={buddyColor}
          extras={buddyExtras}
          emotion={still ? 'calm' : emotion}
          still={still}
        />
      )
    }
    if (activeChar === 'hero') {
      return (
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
    }
    return <img src={storyDragon} alt="Sparky the Dragon" className={styles.dragonImg} draggable={false} />
  }

  const renderLocker = (locker: LockerDef) => {
    const isOpen = !!openLockers[locker.id]
    const isSaved = savedSlot === locker.id
    return (
      <button
        key={locker.id}
        type="button"
        className={`${styles.locker} ${locker.colorClass}`}
        data-open={isOpen}
        data-saved={isSaved || undefined}
        aria-label={`Locker ${locker.id} ${locker.label}, ${isOpen ? 'open' : 'closed'}`}
        onClick={() => toggleLocker(locker)}
      >
        <span className={styles.lockerInside}>
          <span className={styles.lockerHanger} aria-hidden="true">
            {locker.gear[0]}
          </span>
          <span className={styles.lockerShelf} />
          <span className={styles.lockerHanger} aria-hidden="true">
            {locker.gear[1]}
          </span>
        </span>
        <span className={styles.lockerDoor}>
          <span className={styles.lockerLabel}>{locker.label}</span>
          <span className={styles.lockerDoorIcon}>
            <RoomIcon name={locker.icon} size={26} />
          </span>
          <span className={styles.lockerHandle} />
          <span className={styles.lockerCode}>{locker.id}</span>
        </span>
      </button>
    )
  }

  return (
    <div className={styles.roomOverlay} role="dialog" aria-modal="true" aria-label="My Room">
      <div className={styles.stage}>
        {/* ---------- Cozy Illustrated Wooden Room Backdrop ---------- */}
        <div className={styles.backdrop} aria-hidden="true">
          <div className={styles.ceilingBeam} />
          <div className={styles.wall}>
            <div className={styles.bunting}>
              {Array.from({ length: 14 }, (_, i) => (
                <span
                  key={i}
                  className={styles.flag}
                  style={{ '--flag-color': BUNTING_COLORS[i % BUNTING_COLORS.length] } as CSSProperties}
                />
              ))}
            </div>

            {/* Left & Right wall shelves (desktop) */}
            <div className={`${styles.shelf} ${styles.shelfLeft}`}>
              <span className={styles.shelfProp}>🪴</span>
              <span className={styles.shelfFrame}>🖼️</span>
              <span className={styles.shelfProp}>🐱</span>
            </div>
            <div className={`${styles.shelf} ${styles.shelfRight}`}>
              <span className={styles.shelfProp}>📚</span>
              <span className={styles.shelfProp}>🏺</span>
              <span className={styles.shelfProp}>🪴</span>
            </div>

            {/* Arched Sunset Window */}
            <div className={styles.window}>
              <span className={styles.windowSun} />
              <span className={styles.windowSunReflect} />
              <span className={styles.windowIsland} />
              <span className={styles.windowIslandFar} />
              <span className={styles.windowFrameV} />
              <span className={styles.windowFrameH} />
            </div>

            {/* Desktop: 6 Lockers in 2 balanced groups of 3 */}
            <div className={styles.lockersDesktop}>
              <div className={styles.lockerGroup}>{LEFT_LOCKERS.map(renderLocker)}</div>
              <div className={styles.lockerGroup}>{RIGHT_LOCKERS.map(renderLocker)}</div>
            </div>

            {/* Mobile Portrait: 2 featured lockers (Customize & Store) flanking companion */}
            <div className={styles.lockersMobile}>
              <button
                type="button"
                className={`${styles.locker} ${styles.lockerBlue} ${styles.mobileLocker}`}
                onClick={() => setSubModal('wardrobe')}
              >
                <span className={styles.lockerDoor}>
                  <span className={styles.lockerLabel}>CUSTOMIZE</span>
                  <span className={styles.lockerDoorIcon}>
                    <RoomIcon name="shirt" size={28} />
                  </span>
                  <span className={styles.lockerHandle} />
                </span>
              </button>
              <button
                type="button"
                className={`${styles.locker} ${styles.lockerYellow} ${styles.mobileLocker}`}
                onClick={handleStore}
              >
                <span className={styles.lockerDoor}>
                  <span className={styles.lockerLabel}>STORE</span>
                  <span className={styles.lockerDoorIcon}>
                    <RoomIcon name="store" size={28} />
                  </span>
                  <span className={styles.lockerHandle} />
                </span>
              </button>
            </div>
          </div>

          <div className={styles.floor}>
            {/* Left room bench & cozy pet bed (desktop decorative corners) */}
            <div className={styles.cornerDecor}>
              <div className={styles.sideBench}>
                <span className={styles.benchBook}>📖</span>
                <span className={styles.benchPlant}>🪴</span>
              </div>
              <div className={styles.petBed}>
                <span className={styles.petBedPlush}>🐱</span>
              </div>
            </div>
          </div>
        </div>

        {/* ---------- Top HUD ---------- */}
        {!snapshotMode && (
          <header className={styles.topHud}>
            {/* Desktop Brand / Mobile Row 2 Brand + Streak */}
            <div className={styles.brandRow}>
              <div className={styles.brandBadge}>
                <span className={styles.brandHouse} aria-hidden="true">
                  <LobbyIcon name="house" size={18} />
                </span>
                <span className={styles.kiddexWord}>KIDDEX</span>
                <span className={styles.brandDivider}>|</span>
                <span className={styles.brandRoom}>MY ROOM</span>
              </div>

              <button
                type="button"
                className={`${styles.statPill} ${styles.streakPill} ${styles.mobileStreak}`}
                aria-label={`${progress.streakDays} day streak, view achievements`}
                onClick={() => setSubModal('stats')}
              >
                <LobbyIcon name="flame" size={16} />
                <span>{progress.streakDays}d</span>
              </button>
            </div>

            {/* Compact Status Bar: Avatar + Level/XP, Stars, Coins, Streak */}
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
                <div className={styles.statPill} aria-label={`${coins} coins`}>
                  <RoomIcon name="coin" size={17} />
                  <span>{coins}</span>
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
          </header>
        )}

        {/* ---------- Main Middle Workspace ---------- */}
        <div className={styles.mainArea}>
          {/* Desktop Left Side Navigation Panel */}
          {!snapshotMode && (
            <aside className={styles.leftNav} aria-label="Room menu">
              <button type="button" className={styles.sideNavBtn} onClick={() => setSubModal('stats')}>
                <span className={styles.sideNavIcon} style={{ '--nav-bg': 'var(--color-tint-lavender)' } as CSSProperties}>
                  <RoomIcon name="stats" size={22} />
                </span>
                <span className={styles.sideNavLabel}>Stats</span>
              </button>

              <button type="button" className={styles.sideNavBtn} onClick={() => setSubModal('wardrobe')}>
                <span className={styles.sideNavIcon} style={{ '--nav-bg': 'var(--color-tint-pink)' } as CSSProperties}>
                  <RoomIcon name="shirt" size={22} />
                </span>
                <span className={styles.sideNavLabel}>Customize</span>
              </button>

              <button type="button" className={styles.sideNavBtn} onClick={handleStore}>
                <span className={styles.sideNavIcon} style={{ '--nav-bg': 'var(--color-tint-peach)' } as CSSProperties}>
                  <RoomIcon name="store" size={22} />
                </span>
                <span className={styles.sideNavLabel}>Store</span>
              </button>

              <button
                type="button"
                className={styles.sideNavBtn}
                onClick={() => {
                  setSnapshotMode(true)
                  triggerReaction('Say cheese! 📸', '📸 Photo Ready!', '📸✨', 'bounce')
                }}
              >
                <span className={styles.sideNavIcon} style={{ '--nav-bg': 'var(--color-sky-light)' } as CSSProperties}>
                  <RoomIcon name="camera" size={22} />
                </span>
                <span className={styles.sideNavLabel}>Snapshot</span>
              </button>
            </aside>
          )}

          {/* Center Companion & Detailed Star Rug */}
          <div className={styles.centerCompanion}>
            <div key={speech} className={styles.speechBubble} aria-live="polite">
              <span>{speech}</span>
            </div>

            <button
              type="button"
              className={styles.companionBtn}
              aria-label={`Pet ${activeName}`}
              onClick={handlePet}
            >
              <div className={styles.characterWrap} data-action={actionAnim ?? undefined}>
                {renderActiveFigure(false)}
              </div>
              {bursts.map((b) => (
                <span key={b.id} className={styles.floatBurst} aria-hidden="true">
                  {b.text}
                </span>
              ))}
            </button>

            <div className={styles.rug} aria-hidden="true">
              <span className={`${styles.rugStar} ${styles.rugStarTL}`}>★</span>
              <span className={`${styles.rugStar} ${styles.rugStarTR}`}>★</span>
              <span className={`${styles.rugStar} ${styles.rugStarBL}`}>★</span>
              <span className={`${styles.rugStar} ${styles.rugStarBR}`}>★</span>
              <span className={styles.rugInner} />
            </div>

            {/* Mobile Portrait: Feed + Pet + PLAY + Play Together directly below companion */}
            {!snapshotMode && (
              <div className={styles.mobileActions}>
                <div className={styles.mobileCareRow}>
                  <button type="button" className={`${styles.careBtn} ${styles.careFeed}`} onClick={handleFeed}>
                    <RoomIcon name="heart" size={18} />
                    <span>Feed</span>
                  </button>
                  <button type="button" className={`${styles.careBtn} ${styles.carePet}`} onClick={handlePet}>
                    <LobbyIcon name="paw" size={18} />
                    <span>Pet</span>
                  </button>
                </div>

                <button type="button" className={styles.playBtn} onClick={handlePlayGames}>
                  <LobbyIcon name="pad" size={22} />
                  <span>PLAY</span>
                  <span aria-hidden="true">▶</span>
                </button>

                <button type="button" className={styles.togetherBtn} onClick={handlePlayTogether}>
                  <RoomIcon name="users" size={20} />
                  <span>Play Together</span>
                </button>
              </div>
            )}
          </div>

          {/* Desktop Right Companion Action Panel */}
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
                  aria-label="Open character and closet hub"
                  onClick={() => setSubModal('wardrobe')}
                >
                  <div className={styles.portraitFigure}>{renderActiveFigure(true)}</div>
                  <span className={styles.moodTag}>{mood}</span>
                </button>

                <button type="button" className={`${styles.careBtn} ${styles.careFeed}`} onClick={handleFeed}>
                  <RoomIcon name="heart" size={18} />
                  <span>Feed</span>
                </button>

                <button type="button" className={`${styles.careBtn} ${styles.carePet}`} onClick={handlePet}>
                  <LobbyIcon name="paw" size={18} />
                  <span>Pet</span>
                </button>
              </div>

              <button type="button" className={styles.playBtn} onClick={handlePlayGames}>
                <LobbyIcon name="pad" size={20} />
                <span>PLAY</span>
                <span aria-hidden="true">▶</span>
              </button>

              <button type="button" className={styles.togetherBtn} onClick={handlePlayTogether}>
                <RoomIcon name="users" size={18} />
                <span>Play Together</span>
              </button>
            </aside>
          )}
        </div>

        {/* ---------- Bottom Bar (Desktop Corners + Mobile Bottom Nav) ---------- */}
        {!snapshotMode && (
          <>
            <footer className={styles.desktopBottom}>
              <button type="button" className={styles.bottomPill} onClick={onClose}>
                <Icon name="arrowLeft" size={18} />
                <span>Lobby</span>
              </button>

              <button type="button" className={styles.bottomPill} onClick={() => setSubModal('wardrobe')}>
                <span className={styles.avaTiny}>
                  <img src={headUrl} alt="" draggable={false} />
                </span>
                <span>My Character</span>
                <span aria-hidden="true">›</span>
              </button>
            </footer>

            <nav className={styles.mobileNav} aria-label="Room navigation">
              <button type="button" className={styles.mobileNavItem} onClick={onClose}>
                <Icon name="arrowLeft" size={18} />
                <span>Lobby</span>
              </button>
              <button type="button" className={styles.mobileNavItem} onClick={() => setSubModal('stats')}>
                <RoomIcon name="stats" size={18} />
                <span>Stats</span>
              </button>
              <button
                type="button"
                className={styles.mobileNavItem}
                onClick={() => {
                  setSnapshotMode(true)
                  triggerReaction('Say cheese! 📸', '📸 Photo Ready!', '📸✨', 'bounce')
                }}
              >
                <RoomIcon name="camera" size={18} />
                <span>Snapshot</span>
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

        {/* ---------- Snapshot Photo Mode Overlay ---------- */}
        {snapshotMode && (
          <>
            <div className={styles.snapshotFlash} aria-hidden="true" />
            <div className={styles.snapshotFrame}>
              <div className={styles.snapshotControls}>
                <span className={styles.bottomPill}>📸 {activeName}’s Room Snapshot</span>
                <button type="button" className={styles.bottomPill} onClick={() => setSnapshotMode(false)}>
                  Done
                </button>
              </div>
              <div className={styles.snapshotControls} style={{ justifyContent: 'center' }}>
                <span className={styles.moodTag}>★ KIDDEX · {section.toUpperCase()} ★</span>
              </div>
            </div>
          </>
        )}

        {/* ---------- Sub-modals (Store, Stats & Streak, Wardrobe & Character Switcher) ---------- */}
        {subModal && (
          <div
            className={styles.subBackdrop}
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) setSubModal(null)
            }}
          >
            <div className={styles.subCard} role="dialog" aria-modal="true" aria-label={subModal}>
              <button type="button" className={styles.subClose} onClick={() => setSubModal(null)} aria-label="Close">
                ✕
              </button>

              {subModal === 'store' && (
                <>
                  <h2 className={styles.subTitle}>Island Room Shop</h2>
                  <p className={styles.subDesc}>
                    You have <strong>★ {progress.stars} stars</strong> and <strong>{coins} coins</strong>. Play mini games to earn more!
                  </p>
                  <div className={styles.subGrid}>
                    {[
                      { name: 'Cozy Star Rug', price: 30, icon: '🌟' },
                      { name: 'Dragon Plushie', price: 45, icon: '🐉' },
                      { name: 'Rainbow Bunting', price: 25, icon: '🎏' },
                      { name: 'Golden Locker', price: 60, icon: '🔐' },
                    ].map((item) => (
                      <div key={item.name} className={styles.subTile}>
                        <span style={{ fontSize: '1.8rem' }} aria-hidden="true">
                          {item.icon}
                        </span>
                        <span>{item.name}</span>
                        <span style={{ fontSize: '0.85rem', color: 'var(--color-link)' }}>★ {item.price} · Coming soon</span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {subModal === 'stats' && (
                <>
                  <h2 className={styles.subTitle}>Stats &amp; Achievements</h2>
                  <p className={styles.subDesc}>Keep learning with {student.buddyName} to grow your streak!</p>
                  <div className={styles.subGrid}>
                    <div className={styles.subTile}>
                      <span style={{ fontSize: '1.5rem' }}>🏆</span>
                      <strong>Level {progress.level}</strong>
                      <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                        {progress.xp} / {progress.xpGoal} XP
                      </span>
                    </div>
                    <div className={styles.subTile}>
                      <span style={{ fontSize: '1.5rem' }}>⭐</span>
                      <strong>{progress.stars} Stars</strong>
                      <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>{coins} Coins</span>
                    </div>
                  </div>
                  <div className={styles.streakSection}>
                    <div className={styles.streakHeader}>🔥 {progress.streakDays}-Day Learning Streak</div>
                    <div className={styles.streakDays}>
                      {Array.from({ length: 7 }, (_, i) => {
                        const lit = i < progress.streakDays
                        return (
                          <div key={i} className={styles.streakDay} data-lit={lit}>
                            <div>{lit ? '🔥' : '⚪'}</div>
                            <div>Day {i + 1}</div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </>
              )}

              {subModal === 'wardrobe' && (
                <>
                  <h2 className={styles.subTitle}>My Character &amp; Closet</h2>
                  <p className={styles.subDesc}>Switch who hangs out in your room or save your look to a locker!</p>

                  {/* Character Switcher */}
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
                      <span aria-hidden="true">{student.avatar === 'girl' ? '👧' : '👦'}</span>
                      <span>{student.name}</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeChar === 'sparky'}
                      data-active={activeChar === 'sparky'}
                      className={styles.charSwitchBtn}
                      onClick={() => switchCharacter('sparky')}
                    >
                      <span aria-hidden="true">🐉</span>
                      <span>Sparky</span>
                    </button>
                  </div>

                  {/* 6 Locker Categories */}
                  <div className={styles.subGrid}>
                    {ALL_LOCKERS.map((locker) => (
                      <button
                        key={locker.id}
                        type="button"
                        className={styles.subTile}
                        data-picked={savedSlot === locker.id}
                        onClick={() => {
                          setOpenLockers((prev) => ({ ...prev, [locker.id]: true }))
                          handleSaveOutfit(locker.id)
                          setSubModal(null)
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <RoomIcon name={locker.icon} size={20} />
                          <span aria-hidden="true">{locker.gear[0]}</span>
                        </span>
                        <span>
                          {locker.id} · {locker.label}
                        </span>
                        {savedSlot === locker.id && (
                          <span style={{ fontSize: '0.8rem', color: 'var(--color-selected)' }}>Saved Slot ✓</span>
                        )}
                      </button>
                    ))}
                  </div>

                  <div className={styles.modalActions}>
                    <button
                      type="button"
                      className={styles.saveSlotBtn}
                      onClick={() => handleSaveOutfit()}
                    >
                      <span>💾 {justSaved ? 'Saved!' : `Save to ${savedSlot}`}</span>
                    </button>
                    {onCustomize && (
                      <button type="button" className={styles.playBtn} onClick={onCustomize}>
                        <RoomIcon name="shirt" size={18} />
                        <span>Dress-up Hero</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
