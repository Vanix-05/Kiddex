import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Companion, type Emotion } from '../../../companions/Companion'
import { KidRig } from '../../../companions/wardrobe/KidRig'
import { Icon } from '../../../components/Icon/Icon'
import { kidLook, lookBuddyColor, lookBuddyExtras, lookColors, lookYouExtras, type Look } from '../../../setup/customizeData'
import type { CharacterPicture } from '../characterTexture'
import type { StudentProgress } from '../lobbyData'
import { LockerGame, type LockerActiveChar } from '../locker/LockerGame'
import type { LockerId } from '../locker/lockerRoom'
import { buddyPicture, kidPicture, type LobbyStudent } from '../useLobbyCast'
import { DressUp } from './DressUp'
import { LobbyIcon } from './icons'
import styles from './MyRoomPanel.module.css'
import { RoomIcon } from './roomIcons'
import { SnapshotCamera } from '../snapshot/SnapshotCamera'
import { ShopWindow } from '../shop/ShopWindow'
import { StatsWindow } from '../stats/StatsWindow'
import type { StudentStats } from '../stats/studentStats'

type SubModal = 'stats' | 'shop' | 'wardrobe' | null

const CHAR_ORDER: readonly LockerActiveChar[] = ['buddy', 'hero', 'both']

interface LoadedPictures {
  kid: CharacterPicture
  buddy: CharacterPicture
  happyKid?: CharacterPicture
}

/**
 * Locker Hub: layered angled 2D PixiJS room (warm wood floor, cream walls,
 * frosted arched left window, central cream mat, shared-frame Dress Up &
 * Star Shop lockers, walkable companion) + KIDDEX HUD overlays.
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
  dressUpBack,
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
  /** Open straight into Star Shop preview. */
  startInShop?: boolean
  /** Open straight into Dress Up (the Health Center's Try it on). */
  startInDressUp?: boolean
  /** Opened from a building's "Try it on": Dress Up's back button goes back there instead of to the Locker. */
  dressUpBack?: { label: string; go: () => void }
}) {
  const [activeChar, setActiveChar] = useState<LockerActiveChar>('buddy')
  const [subModal, setSubModal] = useState<SubModal>(startInShop ? 'shop' : null)
  const [snapshotMode, setSnapshotMode] = useState(false)
  const [dressUp, setDressUp] = useState(startInDressUp)
  const dressUpBackRef = useRef(dressUpBack)
  useEffect(() => {
    dressUpBackRef.current = dressUpBack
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
  const lessMotionRef = useRef(lessMotion)
  const triggerReactionRef = useRef<(text: string, nextMood: string, nextEmotion?: Emotion) => void>(() => {})
  const openLockerRef = useRef<(id: LockerId) => void>(() => {})

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])

  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms))
  }, [])

  const heroName = student.name || 'You'
  const activeName =
    activeChar === 'hero' ? heroName : activeChar === 'both' ? `You & ${student.buddyName}` : student.buddyName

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

  useEffect(() => {
    activeCharRef.current = activeChar
    lessMotionRef.current = lessMotion
    triggerReactionRef.current = triggerReaction
    openLockerRef.current = openLocker
  }, [activeChar, lessMotion, triggerReaction, openLocker])

  // Load official KIDDEX character pictures whenever student look/avatar/buddy updates.
  const lookKey = JSON.stringify(student.look)
  useEffect(() => {
    let alive = true
    const look = JSON.parse(lookKey) as Look
    Promise.all([
      kidPicture(student.avatar, look),
      buddyPicture(student.buddy, look),
      kidPicture(student.avatar, look, 'happy').catch(() => undefined),
    ]).then(
      ([kid, buddy, happyKid]) => {
        if (alive) setPictures({ kid, buddy, happyKid })
      },
      () => {
        // Retry allowed on next look update if a network image failed.
      },
    )
    return () => {
      alive = false
    }
  }, [student.avatar, student.buddy, lookKey])

  // Start the PixiJS Locker scene once when pictures & host are ready; keep position across Dress Up / Shop returns.
  useEffect(() => {
    const host = canvasHostRef.current
    if (!host || !pictures || gameRef.current) return

    const game = new LockerGame(
      host,
      {
        activeChar: activeCharRef.current,
        kid: pictures.kid,
        buddy: pictures.buddy,
        happyKid: pictures.happyKid,
      },
      {
        lessMotion: lessMotionRef.current,
        onArriveLocker: (id) => openLockerRef.current(id),
        onTapCharacter: () => {
          const name =
            activeCharRef.current === 'hero'
              ? student.name || 'You'
              : activeCharRef.current === 'both'
                ? `You & ${student.buddyName}`
                : student.buddyName
          triggerReactionRef.current(`Hi, ${name}!`, 'Super Happy!', 'happy')
        },
        onFailed: () => setCanvasFailed(true),
      },
    )
    gameRef.current = game
    void game.start()
  }, [pictures, student.name, student.buddyName])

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
    })
  }, [pictures, activeChar])

  useEffect(() => {
    gameRef.current?.setLessMotion(lessMotion)
  }, [lessMotion])

  // Pause floor/locker input while overlays (Dress Up, Shop, Stats, Wardrobe, Snapshot) are active.
  useEffect(() => {
    gameRef.current?.setInputEnabled(!(dressUp || subModal !== null || snapshotMode))
  }, [dressUp, subModal, snapshotMode])

  // Close sub-modals, Snapshot, or Dress Up on Escape before letting MainLobby close Locker.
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
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [subModal, snapshotMode, dressUp])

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
    } else {
      triggerReaction('Ready to explore?', 'Super Cozy!', 'calm')
    }
  }

  const cycleCharacter = (dir: -1 | 1) => {
    const idx = CHAR_ORDER.indexOf(activeChar)
    const next = CHAR_ORDER[(idx + dir + CHAR_ORDER.length) % CHAR_ORDER.length]
    switchCharacter(next)
  }

  const triggerLocker = (id: LockerId) => {
    if (gameRef.current && !canvasFailed) {
      gameRef.current.walkToLocker(id)
    } else {
      openLocker(id)
    }
  }

  const handlePlayGames = () => {
    onClose()
    onPlay()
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

  const renderActiveFigure = (still = false) => {
    if (activeChar === 'buddy') return renderBuddy(still)
    if (activeChar === 'hero') return renderKid(still)
    return (
      <div className={styles.pair}>
        <div className={styles.pairKid}>{renderKid(still)}</div>
        <div className={styles.pairBuddy}>{renderBuddy(still)}</div>
      </div>
    )
  }

  return (
    <div className={styles.roomOverlay} role="dialog" aria-modal="true" aria-label="Locker">
      <div className={styles.stage} ref={stageRef}>
        {/* ---------- Layer 1: Angled 2D PixiJS Room & Walkable Companion ---------- */}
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
          <header className={styles.topHud}>
            <div className={styles.brandRow}>
              <div className={styles.brandBadge}>
                <span className={styles.brandHouse} aria-hidden="true">
                  <LobbyIcon name="house" size={18} />
                </span>
                <span className={styles.kiddexWord}>KIDDEX</span>
                <span className={styles.brandDivider}>|</span>
                <span className={styles.brandRoom}>LOCKER</span>
              </div>
            </div>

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
          </header>
        )}

        {/* ---------- Reaction Speech Pill (appears briefly when character reacts or Snapshot says cheese) ---------- */}
        {speech && !dressUp && (
          <div className={styles.reactionBar} aria-live="polite" data-no-photo>
            <div className={styles.speechBubble}>
              <span>{speech}</span>
            </div>
          </div>
        )}

        {/* ---------- Layer 2b: Middle Edge HUD Panels (center floor stays click-through) ---------- */}
        {!dressUp && (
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
                  disabled
                >
                  <span className={styles.sideNavIcon}>
                    <RoomIcon name="sparkle" size={22} />
                  </span>
                  <span className={styles.sideNavLabel}>
                    Decorate · <small className={styles.soonSub}>Coming Soon</small>
                  </span>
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

        {/* ---------- Bottom Bar (Desktop Lobby Pill + Mobile Bottom Nav) ---------- */}
        {!snapshotMode && !dressUp && (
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
              <button type="button" className={styles.mobileNavItem} disabled>
                <RoomIcon name="sparkle" size={18} />
                <span className={styles.mobileSoonLabel}>
                  Decorate · <small>Coming Soon</small>
                </span>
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
            student={student}
            level={progress.level}
            onSave={onSaveLook}
            onBack={dressUpBack ? dressUpBack.go : () => setDressUp(false)}
            backLabel={dressUpBack?.label}
          />
        )}

        {/* ---------- Sub-modals (Stats; Preview-only Star Shop; Character Switcher) ---------- */}
        {subModal === 'stats' && <StatsWindow buddyName={student.buddyName} sample={sampleStats} onClose={() => setSubModal(null)} />}
        {subModal === 'shop' && <ShopWindow stars={progress.stars} onClose={() => setSubModal(null)} />}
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
