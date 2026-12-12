import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { SPACE_LAYERS } from '../spaceAssets'
import { MILKY_WAY_ORION_MARKER } from '../spaceStory'
import { TwinkleField } from './TwinkleField'
import styles from '../SpaceCutscene.module.css'

export type MilkyWayPhase = 'entering' | 'discovering' | 'finding-solar-system'

export interface MilkyWaySceneProps {
  phase: MilkyWayPhase
  paused: boolean
  lessMotion: boolean
  replayToken: number
}

/**
 * Scenes 2, 3, & 4:
 *   - Scene 2 (entering): Galaxy backdrop (`SECOND LAYER.jpeg`) behind transparent `first-layer.png`.
 *   - Scene 3 (discovering): Smooth depth drift, twinkling stars, glowing spiral structure highlight.
 *   - Scene 4 (finding-solar-system): Glowing golden Orion Arm marker + continuous smooth GSAP zoom
 *     that smoothly dissolves full-stage into `SOLAR SYSTEM.jpeg` so Scene 5 continues seamlessly
 *     at 1:1 scale with zero jump or abrupt image replacement.
 */
export function MilkyWayScene({
  phase,
  paused,
  lessMotion,
  replayToken,
}: MilkyWaySceneProps) {
  const cameraRef = useRef<HTMLDivElement>(null)
  const galaxyRef = useRef<HTMLImageElement>(null)
  const spiralRef = useRef<HTMLDivElement>(null)
  const markerRef = useRef<HTMLDivElement>(null)
  const portalRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const initializedRef = useRef(false)

  useEffect(() => {
    const camera = cameraRef.current
    const galaxy = galaxyRef.current
    const spiral = spiralRef.current
    const marker = markerRef.current
    const portal = portalRef.current
    const frame = frameRef.current
    if (!camera || !galaxy || !spiral || !marker || !portal || !frame) return

    const tl = gsap.timeline()

    if (!initializedRef.current) {
      initializedRef.current = true
      gsap.set(camera, { scale: 1, xPercent: 0, yPercent: 0, transformOrigin: '50% 50%' })
      gsap.set(galaxy, { scale: 1.02, x: 0, y: 0 })
      gsap.set(spiral, { opacity: 0 })
      gsap.set(marker, { opacity: 0, scale: 0.6 })
      gsap.set(portal, { opacity: 0, scale: 0.16 })
      gsap.set(frame, { scale: 1, opacity: 1 })
    }

    if (phase === 'entering') {
      // Smoothly settle back to opening galaxy framing if arriving via Back button
      tl.to(camera, { scale: 1, xPercent: 0, yPercent: 0, duration: 0.85, ease: 'power2.out' }, 0)
        .to(spiral, { opacity: 0, duration: 0.6 }, 0)
        .to(marker, { opacity: 0, scale: 0.6, duration: 0.45 }, 0)
        .to(portal, { opacity: 0, scale: 0.16, duration: 0.5 }, 0)
        .to(frame, { scale: 1, opacity: 1, duration: 0.7, ease: 'power2.out' }, 0)

      if (!lessMotion) {
        tl.to(galaxy, { scale: 1.07, x: -8, y: -4, duration: 10.5, ease: 'sine.inOut' }, 0.2)
      }
    } else if (phase === 'discovering') {
      tl.to(camera, { scale: 1, xPercent: 0, yPercent: 0, duration: 0.8, ease: 'power2.out' }, 0)
        .to(marker, { opacity: 0, scale: 0.6, duration: 0.45 }, 0)
        .to(portal, { opacity: 0, scale: 0.16, duration: 0.5 }, 0)
        .to(frame, { scale: 1, opacity: 1, duration: 0.7, ease: 'power2.out' }, 0)

      if (lessMotion) {
        tl.to(spiral, { opacity: 0.65, duration: 0.4 }, 0)
      } else {
        tl.to(galaxy, { scale: 1.12, x: 16, y: -8, duration: 9.8, ease: 'sine.inOut' }, 0)
          .fromTo(
            spiral,
            { opacity: 0, scale: 0.95, rotation: -5 },
            { opacity: 0.78, scale: 1.03, rotation: 4, duration: 4.2, ease: 'power1.inOut' },
            0.35,
          )
      }
    } else {
      // Scene 4: smoothly zoom into the Orion Arm golden star and cross-dissolve seamlessly into Solar System
      if (lessMotion) {
        tl.to(marker, { opacity: 1, scale: 1, duration: 0.4 }, 0)
          .to(portal, { opacity: 0.95, scale: 1, duration: 0.6 }, 0.3)
      } else {
        tl.set(camera, {
          transformOrigin: `${MILKY_WAY_ORION_MARKER.xPct}% ${MILKY_WAY_ORION_MARKER.yPct}%`,
        })
          .to(spiral, { opacity: 0.38, duration: 1.4, ease: 'sine.out' }, 0)
          .fromTo(
            marker,
            { opacity: 0, scale: 0.4 },
            { opacity: 1, scale: 1.08, duration: 1.35, ease: 'back.out(1.5)' },
            0.1,
          )
          .to(
            marker,
            { scale: 1.22, duration: 1.05, repeat: 2, yoyo: true, ease: 'sine.inOut' },
            1.45,
          )
          .to(
            frame,
            { scale: 1.36, opacity: 0, duration: 3.6, ease: 'power2.inOut' },
            1.8,
          )
          .to(
            camera,
            { scale: 4.8, duration: 6.6, ease: 'power2.inOut' },
            2.0,
          )
          // Embedded Solar System grows from inside the Orion Arm marker smoothly up to full 1:1 stage size
          .fromTo(
            portal,
            { opacity: 0, scale: 0.14 },
            { opacity: 1, scale: 1, duration: 4.0, ease: 'power2.inOut' },
            5.2,
          )
          .to(marker, { opacity: 0, duration: 1.4, ease: 'power1.in' }, 6.4)
      }
    }

    if (paused) tl.pause()

    return () => {
      tl.kill()
    }
  }, [phase, lessMotion, replayToken]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const targets = [
      cameraRef.current,
      galaxyRef.current,
      spiralRef.current,
      markerRef.current,
      portalRef.current,
      frameRef.current,
    ].filter(Boolean)
    gsap.getTweensOf(targets).forEach((t) => (paused ? t.pause() : t.resume()))
  }, [paused])

  return (
    <div className={styles.sceneRoot}>
      <div ref={cameraRef} className={styles.cameraRig}>
        <img
          ref={galaxyRef}
          src={SPACE_LAYERS.milkyWay}
          alt="Milky Way spiral galaxy paper-cut backdrop"
          className={styles.layerFill}
          draggable={false}
        />

        <div ref={spiralRef} className={styles.spiralHighlight} aria-hidden="true">
          <svg viewBox="0 0 1360 765" className={styles.layerSvg}>
            <defs>
              <radialGradient id="mwCoreGlow" cx="50%" cy="50%" r="48%">
                <stop offset="0%" stopColor="#fff4bf" stopOpacity="0.6" />
                <stop offset="52%" stopColor="#d8b4ff" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#1b2345" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse cx="680" cy="395" rx="430" ry="225" fill="url(#mwCoreGlow)" transform="rotate(-14 680 395)" />
            <path
              d="M680,395 C770,320 910,335 965,420 C1020,515 890,610 715,590 C540,570 430,455 495,335 C555,220 755,190 920,260"
              fill="none"
              stroke="#ffe799"
              strokeOpacity="0.45"
              strokeWidth="6"
              strokeDasharray="16 14"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <div
          ref={markerRef}
          className={styles.orionMarker}
          style={{
            left: `${MILKY_WAY_ORION_MARKER.xPct}%`,
            top: `${MILKY_WAY_ORION_MARKER.yPct}%`,
          }}
        >
          <span className={styles.orionRingOuter} />
          <span className={styles.orionRingInner} />
          <span className={styles.orionLabel}>Orion Arm · Home!</span>
        </div>

        <TwinkleField paused={paused} lessMotion={lessMotion} />
      </div>

      {/* Seamless full-stage iris expansion of SOLAR SYSTEM.jpeg anchored at Orion Arm */}
      <div
        ref={portalRef}
        className={styles.solarPortalFull}
        aria-hidden="true"
      >
        <img
          src={SPACE_LAYERS.solarSystem}
          alt=""
          className={styles.layerFill}
          draggable={false}
        />
      </div>

      <div ref={frameRef} className={styles.foregroundFrame}>
        <img
          src={SPACE_LAYERS.foregroundFrame}
          alt=""
          className={styles.frameImg}
          draggable={false}
        />
      </div>
    </div>
  )
}
