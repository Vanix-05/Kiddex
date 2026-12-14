import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { ArrowLeft, Award, Check, Film, Lock, Printer, X } from 'lucide-react'
import type { LobbyStudent } from '../Lobby/useLobbyCast'
import { SPACE_CHARACTERS } from './spaceAssets'
import {
  isStationUnlocked,
  SPACE_STATIONS,
  STATION_BY_ID,
  type SpaceStationId,
  type SpaceStationSpec,
} from './spaceData'
import {
  computeAccuracyPct,
  getCompletedStationIds,
  loadSpaceProgress,
  reconcileWithBadges,
  saveSpaceProgress,
  sumSpaceTotals,
  type SpaceCenterProgressState,
  type StationAttemptRecord,
} from './spaceProgress'
import { SpaceCutscene } from './SpaceCutscene'
import { SpaceRoom } from './room/SpaceRoom'
import { ChallengeStation } from './stations/ChallengeStation'
import { EarthMoonStation } from './stations/EarthMoonStation'
import { GravityLabStation } from './stations/GravityLabStation'
import { OriginsStation } from './stations/OriginsStation'
import { PlanetGalleryStation } from './stations/PlanetGalleryStation'
import { SparkyRewardModal } from './stations/SparkyRewardModal'
import { StationRewardModal } from './stations/StationRewardModal'
import type { StationActivityResult, StationProps } from './stations/StationShell'
import { SunStation } from './stations/SunStation'
import styles from './stations/SpaceMuseum.module.css'

const STATION_COMPONENTS: Record<SpaceStationId, ComponentType<StationProps>> = {
  origins: OriginsStation,
  sun: SunStation,
  planets: PlanetGalleryStation,
  'earth-moon': EarthMoonStation,
  gravity: GravityLabStation,
  challenge: ChallengeStation,
}

export interface SpaceCenterCompleteResponse {
  /** True only the first time the server saved this station's badge. */
  rewarded: boolean
}

/**
 * Complete KIDDEX Space Center experience:
 * - Part A (`SpaceCutscene`): 10-second opening video + animated Milky Way & Solar System tour
 * - Part B (`SpaceRoom` + 6 interactive stations): walkable science museum with Kid + Pet,
 *   Astronaut & Kitty guides, sequential unlocks, station badges, and Explorer Certificate.
 * Like every island building it gives badges only: no stars, no XP (those come from Teacher lessons).
 */
export function SpaceCenter({
  student,
  saveAs,
  initialMode,
  onCompleteStation,
  onLeave,
  onMeetSparky,
}: {
  student: LobbyStudent
  /** Student username/schoolId for persistent local attempt & certificate tracking. */
  saveAs?: string
  /** Optional override (e.g. `?view=museum` in dev preview). */
  initialMode?: 'cutscene' | 'museum'
  /** Backend call that saves the station's badge once (no stars or XP). */
  onCompleteStation?: (stationId: SpaceStationId) => Promise<SpaceCenterCompleteResponse>
  /** Back to Rene Island map. */
  onLeave: () => void
  /** The Challenge's reward card "Meet Sparky": My Room on Sparky. */
  onMeetSparky?: () => void
}) {
  const [rawProgress, setProgress] = useState<SpaceCenterProgressState>(() =>
    reconcileWithBadges(loadSpaceProgress(saveAs), student.badges),
  )

  const progress = useMemo(
    () => reconcileWithBadges(rawProgress, student.badges),
    [rawProgress, student.badges],
  )

  useEffect(() => {
    saveSpaceProgress(saveAs, progress)
  }, [saveAs, progress])

  // A station finished while offline (or when the server call failed) is only on this device.
  // Send those badges again once, in station order, so the server (and the island medal) catch up.
  const resyncStarted = useRef(false)
  useEffect(() => {
    if (!onCompleteStation || resyncStarted.current) return
    // Only stations the server never had: a station it had and lost was reset (reconcileWithBadges drops it).
    const missing = SPACE_STATIONS.filter(
      (s) => progress.stations[s.id]?.completed && !progress.stations[s.id]?.synced && !(student.badges ?? []).includes(s.reward.badgeKey),
    )
    if (!missing.length) return
    resyncStarted.current = true
    void (async () => {
      for (const s of missing) {
        try {
          await onCompleteStation(s.id)
        } catch {
          return // still offline (or out of order): try again next visit
        }
      }
    })()
  }, [onCompleteStation, progress.stations, student.badges])

  const [mode, setMode] = useState<'cutscene' | 'museum' | 'hall' | 'station'>(() => {
    if (initialMode === 'museum') return 'museum'
    if (initialMode === 'cutscene') return 'cutscene'
    return progress.cutsceneSeen ? 'museum' : 'cutscene'
  })

  const [roomFailed, setRoomFailed] = useState(false)
  const [activeStation, setActiveStation] = useState<SpaceStationId>('origins')
  const [lastStation, setLastStation] = useState<SpaceStationId | null>(null)
  const [greeted, setGreeted] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [rewardState, setRewardState] = useState<{
    spec: SpaceStationSpec
    attempt: StationAttemptRecord
    rewardedNow: boolean
  } | null>(null)
  const [showCertificate, setShowCertificate] = useState(false)
  const toastTimer = useRef<number | null>(null)

  const completedIds = useMemo(() => getCompletedStationIds(progress), [progress])
  const totals = useMemo(() => sumSpaceTotals(progress), [progress])

  const notify = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3200)
  }, [])

  const enterMuseum = useCallback(() => {
    setProgress((prev) => {
      if (prev.cutsceneSeen) return prev
      const next = { ...prev, cutsceneSeen: true }
      saveSpaceProgress(saveAs, next)
      return next
    })
    setMode(roomFailed ? 'hall' : 'museum')
  }, [roomFailed, saveAs])

  const openStation = useCallback(
    (id: SpaceStationId) => {
      if (!isStationUnlocked(id, completedIds)) {
        const spec = STATION_BY_ID[id]
        const prevSpec = SPACE_STATIONS[spec.order - 2]
        notify(`Finish Station ${prevSpec.order}: ${prevSpec.title} first to unlock ${spec.title}!`)
        return
      }
      setLastStation(id)
      setActiveStation(id)
      setMode('station')
    },
    [completedIds, notify],
  )

  const handleLockedNotice = useCallback(
    (stationTitle: string, prevTitle: string) => {
      notify(`Locked! Complete "${prevTitle}" first to unlock "${stationTitle}".`)
    },
    [notify],
  )

  const finishStationActivity = useCallback(
    async (stationId: SpaceStationId, result: StationActivityResult) => {
      const spec = STATION_BY_ID[stationId]
      const prevRecord = progress.stations[stationId]
      const firstTimeCompleted = !prevRecord?.completed

      let rewardedNow = firstTimeCompleted
      let synced = false

      if (onCompleteStation) {
        try {
          const res = await onCompleteStation(stationId)
          rewardedNow = res.rewarded
          synced = true
        } catch {
          // Kept on this device; the badge is sent again the next time the Space Center opens.
          notify('Saved on this device! Your badge will be saved when you are back online.')
        }
      }

      const attempt: StationAttemptRecord = {
        completed: true,
        correctAnswers: result.correctAnswers,
        incorrectAttempts: result.incorrectAttempts,
        scorePct: computeAccuracyPct(result.correctAnswers, result.incorrectAttempts),
        completedAt: prevRecord?.completedAt ?? new Date().toISOString(),
        synced: synced || prevRecord?.synced,
      }

      setProgress((prev) => {
        const next: SpaceCenterProgressState = {
          ...prev,
          cutsceneSeen: true,
          stations: { ...prev.stations, [stationId]: attempt },
          certificateEarnedAt:
            prev.certificateEarnedAt ?? (spec.reward.certificate ? new Date().toISOString() : undefined),
        }
        saveSpaceProgress(saveAs, next)
        return next
      })

      setRewardState({ spec, attempt, rewardedNow })
    },
    [notify, onCompleteStation, progress.stations, saveAs],
  )

  const handleRoomFailed = useCallback(() => {
    setRoomFailed(true)
    setMode((m) => (m === 'museum' ? 'hall' : m))
  }, [])

  if (mode === 'cutscene') {
    return (
      <SpaceCutscene
        onLeave={onLeave}
        onEnterMuseum={enterMuseum}
      />
    )
  }

  const activeSpec = STATION_BY_ID[activeStation]
  const ActiveStationComponent = STATION_COMPONENTS[activeStation]

  return (
    <div className={styles.screen}>
      <header className={`${styles.top} ${styles.noPrint}`}>
        <div className={styles.progressCluster}>
          <span className={styles.pill}>
            <b>Space Center</b>
            {mode === 'station' && <span style={{ color: '#7958c9' }}>· Station {activeSpec.order} of 6</span>}
          </span>

          <div className={styles.pill} aria-label={`${totals.completedCount} of 6 stations completed`}>
            <span className={styles.stationDots}>
              {SPACE_STATIONS.map((s) => {
                const done = completedIds.includes(s.id)
                return (
                  <span
                    key={s.id}
                    className={`${styles.stationDot} ${done ? styles.stationDotDone : ''}`}
                    title={s.title}
                  >
                    {done ? <Check size={13} strokeWidth={3.5} aria-hidden="true" /> : s.order}
                  </span>
                )
              })}
            </span>
            <span>
              {totals.completedCount}/{totals.totalStations} ({totals.progressPct}%)
            </span>
          </div>

          {progress.certificateEarnedAt && (
            <button
              type="button"
              className={`${styles.statChip} ${styles.certBtn}`}
              onClick={() => setShowCertificate(true)}
            >
              <Award size={15} aria-hidden="true" />
              <span>Certificate</span>
            </button>
          )}
        </div>

        <div className={styles.progressCluster}>
          {mode !== 'station' && (
            <button
              type="button"
              className={`${styles.pill} ${styles.btnPill}`}
              onClick={() => setMode('cutscene')}
            >
              <Film size={16} aria-hidden="true" />
              <span>History Cutscene</span>
            </button>
          )}

          <button
            type="button"
            className={`${styles.pill} ${styles.btnPill}`}
            onClick={() => (mode === 'station' ? setMode(roomFailed ? 'hall' : 'museum') : onLeave())}
          >
            {mode === 'station' ? <X size={17} aria-hidden="true" /> : <ArrowLeft size={17} aria-hidden="true" />}
            <span>{mode === 'station' ? 'Leave Station' : 'Back to Island'}</span>
          </button>
        </div>
      </header>

      {mode === 'museum' && (
        <SpaceRoom
          student={student}
          completedIds={completedIds}
          startAt={lastStation}
          greet={!greeted}
          onStation={openStation}
          onReplayCutscene={() => setMode('cutscene')}
          onGreeted={() => setGreeted(true)}
          onFailed={handleRoomFailed}
          onLockedNotice={handleLockedNotice}
        />
      )}

      {mode === 'hall' && (
        <main className={styles.hallWrap} aria-label="Space Center Stations">
          <div style={{ maxWidth: 1020, margin: '0 auto' }}>
            <h1 style={{ fontFamily: 'var(--font-display)', margin: '0 0 6px' }}>KIDDEX Space Museum Exhibits</h1>
            <p style={{ margin: 0, opacity: 0.9 }}>
              Complete each station in order to unlock the next exhibit and earn its badge!
            </p>
            <div className={styles.hallGrid}>
              {SPACE_STATIONS.map((s) => {
                const done = completedIds.includes(s.id)
                const unlocked = isStationUnlocked(s.id, completedIds)
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={styles.hallCard}
                    style={{ opacity: unlocked ? 1 : 0.72 }}
                    onClick={() => openStation(s.id)}
                  >
                    <span className={styles.stationBadge}>
                      {done ? <Check size={13} /> : !unlocked ? <Lock size={13} /> : null}
                      Station {s.order}
                    </span>
                    <b style={{ fontSize: 18, fontFamily: 'var(--font-display)' }}>{s.title}</b>
                    <span style={{ fontSize: 13.5, color: '#53587c' }}>{s.subtitle}</span>
                    <span style={{ fontWeight: 700, color: done ? '#2b8a58' : '#d6781f', marginTop: 'auto' }}>
                      {done ? 'Completed · Play Again' : unlocked ? 'Explore Exhibit →' : `Unlock after Station ${s.order - 1}`}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </main>
      )}

      {mode === 'station' && (
        <ActiveStationComponent
          spec={activeSpec}
          alreadyCompleted={completedIds.includes(activeStation)}
          onFinish={(result) => {
            void finishStationActivity(activeStation, result)
          }}
        />
      )}

      {toast && (
        <div className={styles.toastNotice} role="status">
          {toast}
        </div>
      )}

      {/* The Challenge, the first time (badge saved): Sparky the dragon joins. Offline: the usual card until it syncs. */}
      {rewardState && rewardState.spec.id === 'challenge' && rewardState.rewardedNow && (student.badges ?? []).includes('space') ? (
        <SparkyRewardModal
          onBack={() => {
            setRewardState(null)
            setMode(roomFailed ? 'hall' : 'museum')
          }}
          onMeet={() => {
            setRewardState(null)
            if (onMeetSparky) onMeetSparky()
            else setMode(roomFailed ? 'hall' : 'museum')
          }}
        />
      ) : rewardState && (
        <StationRewardModal
          spec={rewardState.spec}
          studentName={student.name}
          buddyName={student.buddyName}
          attempt={rewardState.attempt}
          rewardedNow={rewardState.rewardedNow}
          onContinue={() => {
            setRewardState(null)
            setMode(roomFailed ? 'hall' : 'museum')
          }}
        />
      )}

      {showCertificate && (
        <div className={styles.modalDim} onPointerDown={(e) => e.target === e.currentTarget && setShowCertificate(false)}>
          <section className={styles.rewardCard} role="dialog" aria-modal="true" aria-label="Space Explorer Certificate">
            <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginBottom: 6 }}>
              <img src={SPACE_CHARACTERS.astronaut} alt="Astronaut" className={styles.astroImg} />
              <img src={SPACE_CHARACTERS.kitty} alt="Kitty" className={styles.kittyImg} />
            </div>
            <div className={styles.certificatePaper}>
              <p style={{ margin: '0 0 4px', fontSize: 12, fontWeight: 800, letterSpacing: '0.08em', color: '#7a52a8' }}>
                KIDDEX SPACE CENTER OFFICIAL DIPLOMA
              </p>
              <h2 style={{ margin: '6px 0', fontFamily: 'var(--font-display)', fontSize: 26, color: '#242952' }}>
                Space Explorer Certificate
              </h2>
              <p style={{ margin: '8px 0', fontSize: 15, color: '#393d63' }}>
                Presented to <b>{student.name || 'Young Explorer'}</b> & companion <b>{student.buddyName}</b> for
                completing all 6 exhibits at the KIDDEX Space Center!
              </p>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: '#5c547b' }}>
                {totals.completedCount} of 6 Space Center badges
              </p>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }} className={styles.noPrint}>
              <button type="button" className={styles.secondaryBtn} onClick={() => window.print()}>
                <Printer size={16} aria-hidden="true" />
                <span>Print Certificate</span>
              </button>
              <button type="button" className={styles.primaryBtn} onClick={() => setShowCertificate(false)}>
                Close
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
