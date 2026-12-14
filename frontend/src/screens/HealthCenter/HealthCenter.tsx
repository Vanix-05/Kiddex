import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, Check, X } from 'lucide-react'
import coatUrl from '../../assets/health/doctor-coat.webp'
import { Companion } from '../../companions/Companion'
import type { Avatar } from '../../setup/avatar'
import type { BuddyId } from '../../setup/quizData'
import { followerOf, type Look } from '../../setup/customizeData'
import { STATIONS, type StationId } from './healthCenterData'
import { GermScrubStation } from './GermScrub'
import { HealthRoom } from './room/HealthRoom'
import { loadStamps, saveStamps } from './savedStamps'
import { BodyMapStation, HealthyTrayStation, WhatToDoStation, type StationProps } from './Stations'
import styles from './HealthCenter.module.css'

export interface HealthCenterStudent {
  /** The character's name ('' before the boat ticket). */
  name: string
  avatar: Avatar
  buddy: BuddyId
  buddyName: string
  look: Look
}

/** Saving the badge on the Finish screen. */
type SaveState = 'saving' | 'saved' | 'failed'

type View =
  | { kind: 'room' }
  | { kind: 'hall' }
  | { kind: 'station'; id: StationId }
  | { kind: 'fact'; id: StationId }
  | { kind: 'finish' }

const STATION_SCREENS: Record<StationId, (p: StationProps) => ReactNode> = {
  bodyMap: (p) => <BodyMapStation {...p} />,
  washHands: (p) => <GermScrubStation {...p} />,
  healthyTray: (p) => <HealthyTrayStation {...p} />,
  whatToDo: (p) => <WhatToDoStation {...p} />,
}

/**
 * The Health Center (island building, free practice). Four stations with fixed
 * questions (healthCenterData.ts); each one done gets a stamp and a "Did you know?"
 * card. All 4 done: the Finish screen saves the Health Center badge (onFinish),
 * which unlocks the doctor coat and the buddy's stethoscope in Dress Up.
 * No stars or XP here. Stamps are kept on this device until the badge is saved; after that
 * the badge shows all 4 stamps, and stations can be played again without a new Finish screen.
 * The Student walks around the room (room/HealthRoom.tsx) to the stations, and
 * Balmond, the greeter, welcomes them. Where the room can't be drawn (no WebGL),
 * the stations show as cards in a hall instead.
 */
export function HealthCenter({
  student,
  onFinish,
  onLeave,
  onTryOn,
  startStation,
  saveAs,
  finished = false,
}: {
  student: HealthCenterStudent
  /** The Student already has the Health Center badge: all 4 stamps show, and no Finish screen again. */
  finished?: boolean
  /** Whose stamps to keep on this device (the username) until all 4 are done. */
  saveAs?: string
  /** Dev only: open this station straight away. */
  startStation?: StationId
  /** Saves the badge. Throws when it can't (the Finish screen offers Try again). */
  onFinish: () => Promise<void>
  /** Back to the island map. */
  onLeave: () => void
  /** My Room's Dress Up, to wear the new things. */
  onTryOn: () => void
}) {
  const [stamps, setStamps] = useState<StationId[]>(() => (finished ? STATIONS.map((s) => s.id) : loadStamps(saveAs)))
  const [roomFailed, setRoomFailed] = useState(false)
  const home: View = roomFailed ? { kind: 'hall' } : { kind: 'room' }
  const [view, setView] = useState<View>(startStation ? { kind: 'station', id: startStation } : { kind: 'room' })
  if (roomFailed && view.kind === 'room') setView({ kind: 'hall' })
  /** The station the Student just left: the room puts them back there. */
  const [lastStation, setLastStation] = useState<StationId | null>(null)
  const [greeted, setGreeted] = useState(false)
  const [save, setSave] = useState<SaveState>('saving')
  const saving = useRef(false)

  // Their buddy, or Sparky when he is the one following them.
  const follower = followerOf(student.buddy, student.buddyName, student.look)
  const buddy = <Companion id={follower.id} buddyColor={follower.buddyColor} extras={follower.extras} emotion="happy" className={styles.buddyFigure} />

  // The newest onFinish/saveAs, read when saving. Saving updates the session, which
  // redraws this screen with a new onFinish: depending on it would save again, forever.
  const latest = useRef({ onFinish, saveAs })
  useEffect(() => {
    latest.current = { onFinish, saveAs }
  })
  const saveBadge = useCallback(() => {
    if (saving.current) return
    saving.current = true
    setSave('saving')
    latest.current
      .onFinish()
      .then(() => {
        setSave('saved')
        // The badge is saved: next visit starts a fresh round of stamps.
        saveStamps(latest.current.saveAs, [])
      })
      .catch(() => setSave('failed'))
      .finally(() => {
        saving.current = false
      })
  }, [])

  // Saves once when the Finish screen opens; Try again saves again.
  const finishNow = view.kind === 'finish'
  useEffect(() => {
    if (finishNow) saveBadge()
  }, [finishNow, saveBadge])

  const leaveLabel = view.kind === 'station' ? 'Leave station' : 'Back to island'
  const leave = () => (view.kind === 'station' ? setView(home) : onLeave())
  const openStation = (id: StationId) => {
    setLastStation(id)
    setView({ kind: 'station', id })
  }
  const onRoomFailed = useCallback(() => setRoomFailed(true), [])
  const onGreeted = useCallback(() => setGreeted(true), [])
  /** Balmond says something new each time the Student talks to him on this visit. */
  const talks = useRef(0)
  const nextTalk = useCallback(() => talks.current++, [])
  const stationNo = view.kind === 'station' ? STATIONS.findIndex((s) => s.id === view.id) + 1 : 0

  return (
    <div className={styles.screen}>
      <div className={styles.room} aria-hidden="true" />
      <header className={styles.top}>
        <span className={styles.place}>
          <span className={styles.placeIcon} aria-hidden="true">
            <PlusMark />
          </span>
          <b>Health Center</b>
          {stationNo > 0 && <span className={styles.placeSub}>Station {stationNo} of 4</span>}
        </span>
        {view.kind === 'room' && (
          <span className={styles.stampBar} aria-label={`${stamps.length} of 4 stations done`}>
            {STATIONS.map((s) => (
              <span key={s.id} className={stamps.includes(s.id) ? `${styles.stampDot} ${styles.stampOn}` : styles.stampDot} aria-hidden="true">
                {stamps.includes(s.id) && <Check size="0.8em" strokeWidth={4} />}
              </span>
            ))}
            <span aria-hidden="true">{stamps.length} of 4</span>
          </span>
        )}
        {view.kind !== 'finish' && (
          <button type="button" className={styles.leave} onClick={leave}>
            {view.kind === 'station' ? <X size={18} strokeWidth={3} aria-hidden="true" /> : <ArrowLeft size={18} strokeWidth={3} aria-hidden="true" />}
            {leaveLabel}
          </button>
        )}
      </header>

      {view.kind === 'room' && (
        <HealthRoom
          student={{ name: student.name, avatar: student.avatar, buddy: student.buddy, buddyName: student.buddyName, look: student.look }}
          stamps={stamps}
          startAt={lastStation}
          greet={!greeted}
          onStation={openStation}
          onGreeted={onGreeted}
          onFailed={onRoomFailed}
          nextTalk={nextTalk}
        />
      )}

      {view.kind === 'hall' && (
        <section className={styles.hall} aria-label="Health Center stations">
          <div className={styles.hallHead}>
            <h1>Welcome to the Health Center{student.name ? `, ${student.name}` : ''}!</h1>
            {finished ? (
              <p>
                You earned the <b>Health Center badge</b>! Play any station again for fun. <span className={styles.stampCount}>4 of 4 done</span>
              </p>
            ) : (
              <p>
                Finish all 4 stations to earn the <b>Health Center badge</b>. <span className={styles.stampCount}>{stamps.length} of 4 done</span>
              </p>
            )}
          </div>
          <ol className={styles.stations}>
            {STATIONS.map((s, i) => {
              const done = stamps.includes(s.id)
              return (
                <li key={s.id}>
                  <button type="button" className={done ? `${styles.stationCard} ${styles.stationDone}` : styles.stationCard} onClick={() => openStation(s.id)}>
                    <span className={styles.stationNum}>{done ? <Check size="0.9em" strokeWidth={4} aria-hidden="true" /> : i + 1}</span>
                    <StationArt id={s.id} />
                    <b>{s.name}</b>
                    <span className={styles.stationTask}>{s.task}</span>
                    <span className={styles.stationGo}>{done ? 'Play again' : 'Start'}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </section>
      )}

      {view.kind === 'station' && STATION_SCREENS[view.id]({ buddy, onDone: () => setView({ kind: 'fact', id: view.id }) })}

      {view.kind === 'fact' && (
        <div className={styles.modalWrap}>
          <section className={styles.factCard} aria-label="Station done">
            <span className={styles.stamp}>
              <Check size="1em" strokeWidth={4} aria-hidden="true" />
            </span>
            <h2>{STATIONS.find((s) => s.id === view.id)!.name} done!</h2>
            <p className={styles.factLabel}>Did you know?</p>
            <p className={styles.fact}>{STATIONS.find((s) => s.id === view.id)!.fact}</p>
            <button
              type="button"
              className={styles.primary}
              autoFocus
              onClick={() => {
                const next = stamps.includes(view.id) ? stamps : [...stamps, view.id]
                setStamps(next)
                if (!finished) saveStamps(saveAs, next)
                setView(next.length === STATIONS.length && !finished ? { kind: 'finish' } : home)
              }}
            >
              {finished ? (roomFailed ? 'Back to the stations' : 'Back to the room') : stamps.length + (stamps.includes(view.id) ? 0 : 1) === STATIONS.length ? 'Finish!' : 'Next station'}
            </button>
          </section>
        </div>
      )}

      {view.kind === 'finish' && (
        <div className={styles.modalWrap}>
          <section className={styles.finish} aria-label="Health Center finished">
            <span className={styles.medal} aria-hidden="true">
              <PlusMark />
            </span>
            <span className={styles.badgePill}>Health Center badge</span>
            <h2>You finished the Health Center!</h2>
            <p className={styles.finishSub}>Great job{student.name ? `, ${student.name}` : ''}! Here’s what you earned:</p>
            <div className={styles.rewards}>
              <div className={styles.reward}>
                <span className={styles.rewardPic}>
                  <img src={coatUrl} alt="" />
                </span>
                <b>Doctor coat</b>
                <span>For you · in Dress Up</span>
              </div>
              <div className={styles.reward}>
                <span className={styles.rewardPic}>
                  <StethoscopeArt />
                </span>
                <b>Toy stethoscope</b>
                <span>For {student.buddyName}</span>
              </div>
            </div>
            {save === 'failed' ? (
              <p className={styles.saveProblem} role="alert">
                We couldn’t save your badge.{' '}
                <button type="button" className={styles.linkButton} onClick={saveBadge}>
                  Try again
                </button>
              </p>
            ) : (
              <p className={styles.saveNote} role="status">
                {save === 'saving' ? 'Saving your badge…' : 'Saved! Your badge is yours to keep.'}
              </p>
            )}
            <div className={styles.finishButtons}>
              <button type="button" className={styles.secondary} onClick={onLeave}>
                Back to island
              </button>
              <button type="button" className={styles.primary} onClick={onTryOn} disabled={save !== 'saved'}>
                Try it on
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

/** The mint plus (not a red cross: that one is a protected emblem). */
function PlusMark() {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" focusable="false">
      <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="#7fd1b0" stroke="var(--color-card-border)" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}

/** The same toy stethoscope the buddies wear (companions/rig/Accessories.tsx). */
function StethoscopeArt() {
  const tube = (d: string) => (
    <>
      <path d={d} fill="none" stroke="var(--color-card-border)" strokeWidth="12" />
      <path d={d} fill="none" stroke="#7fd1b0" strokeWidth="6" />
    </>
  )
  return (
    <svg viewBox="0 0 122 100" aria-hidden="true" focusable="false" strokeLinecap="round" strokeLinejoin="round">
      {tube('M14 22 Q62 50 108 22')}
      {tube('M14 22 Q8 44 20 62')}
      {tube('M20 62 L12 76 M20 62 L30 74')}
      {tube('M108 22 Q116 48 96 70')}
      <circle cx="12" cy="79" r="6" fill="#f59ab3" stroke="var(--color-card-border)" strokeWidth="4" />
      <circle cx="31" cy="77" r="6" fill="#f59ab3" stroke="var(--color-card-border)" strokeWidth="4" />
      <circle cx="92" cy="82" r="15" fill="#f59ab3" stroke="var(--color-card-border)" strokeWidth="5" />
      <circle cx="92" cy="82" r="7" fill="#fbd0dc" stroke="var(--color-card-border)" strokeWidth="3" />
    </svg>
  )
}

/** A small picture on each station card. */
function StationArt({ id }: { id: StationId }) {
  const ink = { stroke: 'var(--color-card-border)', strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
  const art: Record<StationId, ReactNode> = {
    bodyMap: (
      <g {...ink}>
        <circle cx="32" cy="16" r="9" fill="#fde3d2" />
        <path d="M20 30h24l2 18H18z" fill="#fde3d2" />
        <path d="M27 34c-3 0-4 3-4 6s2 4 4 4 3-2 3-5-1-5-3-5zM37 34c3 0 4 3 4 6s-2 4-4 4-3-2-3-5 1-5 3-5z" fill="#f7b3c2" strokeWidth="2" />
        <path d="M22 48h20v10H22z" fill="#bfe8d2" />
      </g>
    ),
    washHands: (
      <g {...ink}>
        <path d="M18 54V34c0-3 4-3 4 0v-8c0-3 4-3 4 0v-2c0-3 4-3 4 0v2c0-3 4-3 4 0v14l3-5c2-3 6-1 5 2l-6 12c-2 4-5 5-9 5h-4c-5 0-9-4-9-8z" fill="#fde3d2" />
        <circle cx="46" cy="14" r="5" fill="#d7f0fb" />
        <circle cx="52" cy="26" r="3.5" fill="#d7f0fb" />
        <circle cx="38" cy="10" r="3" fill="#d7f0fb" />
      </g>
    ),
    healthyTray: (
      <g {...ink}>
        <ellipse cx="32" cy="38" rx="26" ry="16" fill="#fffdf6" />
        <path d="M32 22v32M8 34h48" stroke="#e6d6bf" />
        <circle cx="20" cy="31" r="5" fill="#f6c94d" />
        <circle cx="44" cy="31" r="5" fill="#8fb6dd" />
        <circle cx="32" cy="45" r="5" fill="#79c27a" />
      </g>
    ),
    whatToDo: (
      <g {...ink}>
        <path d="M10 12h44v30H30l-10 10v-10H10z" fill="#fff3c4" />
        <path d="M28 21c0-4 8-4 8 0s-4 4-4 8" fill="none" />
        <circle cx="32" cy="35" r="1.5" fill="var(--color-card-border)" stroke="none" />
      </g>
    ),
  }
  return (
    <svg className={styles.stationArt} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {art[id]}
    </svg>
  )
}
