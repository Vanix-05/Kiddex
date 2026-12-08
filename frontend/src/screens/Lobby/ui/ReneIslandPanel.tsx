import { useEffect, useRef, useState } from 'react'
import { onViewportChange } from '../../../hooks/viewportChange'
import type { CompanionArt } from '../game/drawIslandMap'
import { IslandMapGame } from '../game/IslandMapGame'
import {
  ISLAND_H,
  ISLAND_LANDMARKS,
  ISLAND_W,
  LANDMARK_BY_ID,
  type IslandLandmarkId,
  type IslandPt,
} from '../game/islandMapData'
import { MEDAL_ON_SIDE, isBuildingFinished } from '../game/islandBadges'
import { BuildingMedal, MiniMedal } from './BuildingMedal'
import { IslandIcon } from './islandIcons'
import styles from './ReneIslandPanel.module.css'

/**
 * Expanded 16:9 island map view (the section's island name on top) opened from the Classroom door.
 * Starts the Student's saved companion at the Classroom doorstep, shows an
 * idle "You're here" marker, draws glowing path dots and walks along the
 * shared path network when any destination is tapped, pulses an arrival ring,
 * and opens the destination card once upon arrival.
 */
export function ReneIslandPanel({
  island,
  companion,
  lessMotion,
  onClose,
  onAllGames,
  onMyRoom,
  onBuilding,
  badges = [],
}: {
  /** The section's island: "Sampaguita Island". */
  island: string
  companion: CompanionArt
  lessMotion: boolean
  onClose: () => void
  onAllGames: () => void
  onMyRoom: () => void
  /** Go inside an island building (the Health Center). None: its card says Coming soon instead. */
  onBuilding?: (id: IslandLandmarkId) => void
  /** The Student's earned building badges ('health'). Finished buildings get a medal on the map. */
  badges?: readonly string[]
}) {
  const finished = (id: IslandLandmarkId) => isBuildingFinished(id, badges)
  const badgeCount = ISLAND_LANDMARKS.filter((lm) => finished(lm.id)).length
  const overlayRef = useRef<HTMLDivElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const gameRef = useRef<IslandMapGame | null>(null)
  const initialRef = useRef({ companion, lessMotion })

  const [activeId, setActiveId] = useState<IslandLandmarkId | null>(null)
  const [idlePos, setIdlePos] = useState<IslandPt | null>(null)
  const [openedId, setOpenedId] = useState<IslandLandmarkId | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const created = new IslandMapGame(host, {
      lessMotion: initialRef.current.lessMotion,
      companion: initialRef.current.companion,
      onActiveChange: (id) => setActiveId(id),
      onIdleChange: (pos) => setIdlePos(pos),
      onArrive: (id) => setOpenedId(id),
      onFailed: () => setFailed(true),
    })
    gameRef.current = created
    void created.start()

    // On portrait phones, center the scrollable stage horizontally on the central village.
    const overlay = overlayRef.current
    if (overlay && overlay.scrollWidth > overlay.clientWidth) {
      overlay.scrollLeft = (overlay.scrollWidth - overlay.clientWidth) / 2
    }

    return () => {
      created.destroy()
      gameRef.current = null
    }
  }, [])

  useEffect(() => {
    gameRef.current?.setLessMotion(lessMotion)
  }, [lessMotion])

  useEffect(() => {
    gameRef.current?.setCompanionArt(companion)
  }, [companion])

  useEffect(() => {
    gameRef.current?.setModalHighlight(openedId)
  }, [openedId])

  useEffect(() => onViewportChange(() => gameRef.current?.fit()), [])

  // Escape closes an open destination card first, then returns to the classroom.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      if (openedId) setOpenedId(null)
      else onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [openedId, onClose])

  const handleSelect = (id: IslandLandmarkId) => {
    setOpenedId(null)
    gameRef.current?.walkTo(id)
  }

  const found = openedId ? LANDMARK_BY_ID[openedId] : null
  // A building with nowhere to go (the Teacher's view, a dev page without it) stays Coming soon.
  const opened = found && found.actionKind === 'building' && !onBuilding ? { ...found, comingSoon: true, actionKind: 'explore' as const, actionLabel: 'Keep exploring' } : found

  const runAction = () => {
    if (!opened) return
    if (opened.actionKind === 'classroom') {
      onClose()
      return
    }
    if (opened.actionKind === 'myRoom') {
      onMyRoom()
      return
    }
    if (opened.actionKind === 'building') {
      onBuilding?.(opened.id)
      return
    }
    if (opened.actionKind === 'games') {
      onAllGames()
      return
    }
    setOpenedId(null)
  }

  return (
    <div ref={overlayRef} className={styles.overlay} role="dialog" aria-modal="true" aria-label={`${island} map`}>
      <div className={styles.stage}>
        <div ref={hostRef} className={styles.canvasHost} />

        <header className={styles.topBar}>
          <button type="button" className={styles.backBtn} onClick={onClose}>
            ← Classroom
          </button>
          <div className={styles.titleBadge}>
            <IslandIcon name="palm" size={24} />
            <span>{island}</span>
          </div>
          {badgeCount > 0 && (
            <div className={styles.badgeChip} aria-label={`${badgeCount} building badge${badgeCount === 1 ? '' : 's'}`}>
              <MiniMedal />
              <span>
                <b>{badgeCount}</b> {badgeCount === 1 ? 'badge' : 'badges'}
              </span>
            </div>
          )}
        </header>

        <div className={styles.labelsLayer}>
          {idlePos && !activeId && !openedId && (
            <div
              className={styles.hereMarker}
              style={{
                left: `${(idlePos.x / ISLAND_W) * 100}%`,
                top: `${((idlePos.y + 18) / ISLAND_H) * 100}%`,
              }}
              aria-hidden="true"
            >
              You’re here
            </div>
          )}

          {ISLAND_LANDMARKS.map((lm) => {
            const isActive = activeId === lm.id || openedId === lm.id
            const done = finished(lm.id)
            return (
              <button
                key={lm.id}
                type="button"
                className={`${styles.mapLabel} ${isActive ? styles.mapLabelActive : ''}`}
                style={{
                  left: `${(lm.labelX / ISLAND_W) * 100}%`,
                  top: `${(lm.labelY / ISLAND_H) * 100}%`,
                }}
                aria-label={lm.comingSoon ? `${lm.label} (Coming soon)` : lm.label}
                onClick={() => handleSelect(lm.id)}
              >
                <span className={`${styles.mapPill} ${done ? styles.mapPillDone : ''}`}>
                  <IslandIcon name={lm.icon} />
                  <span>{lm.label}</span>
                  {lm.comingSoon && !done && <span className={styles.soonBadge}>Coming soon</span>}
                  {done && <span className={styles.doneTag}>✓ Finished</span>}
                  {done && (
                    <span className={`${styles.floatMedal} ${MEDAL_ON_SIDE.has(lm.id) ? styles.floatMedalSide : ''}`} aria-hidden="true" style={{ animationDelay: `${-(ISLAND_LANDMARKS.indexOf(lm) * 0.37) % 2.6}s` }}>
                      <BuildingMedal id={lm.id} />
                    </span>
                  )}
                </span>
              </button>
            )
          })}
        </div>

        {failed && (
          <div className={styles.dim}>
            <div className={styles.card}>
              <h2 className={styles.cardTitle}>{island}</h2>
              <p>Graphics acceleration is needed to view the island map.</p>
              <div className={styles.acts}>
                <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={onClose}>
                  Back to Classroom
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {opened && (
        <div
          className={styles.dim}
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setOpenedId(null)
          }}
        >
          <div className={styles.card} role="dialog" aria-modal="true" aria-label={opened.label}>
            <button type="button" className={styles.close} onClick={() => setOpenedId(null)} aria-label="Close">
              ✕
            </button>
            <div className={styles.iconCircle}>
              <IslandIcon name={opened.icon} size={42} />
            </div>
            <span className={styles.focusTag}>{opened.focusTitle}</span>
            {opened.comingSoon && !finished(opened.id) && <p className={styles.soonBanner}>Coming soon</p>}
            {finished(opened.id) && (
              <p className={styles.doneBanner}>
                <BuildingMedal id={opened.id} /> Badge earned!
              </p>
            )}
            <h2 className={styles.cardTitle}>{opened.label}</h2>
            <ul className={styles.topics}>
              {opened.topics.map((topic) => (
                <li key={topic}>{topic}</li>
              ))}
            </ul>
            <div className={styles.acts}>
              <button type="button" className={styles.btn} onClick={() => setOpenedId(null)}>
                Close
              </button>
              <button
                type="button"
                className={`${styles.btn} ${opened.actionKind === 'classroom' ? styles.btnGreen : styles.btnPrimary}`}
                onClick={runAction}
              >
                {opened.actionLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
