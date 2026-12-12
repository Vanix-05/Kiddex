import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { CELESTIAL_ASSETS, SPACE_LAYERS } from '../spaceAssets'
import type { CelestialSpec } from '../spaceStory'
import { TwinkleField } from './TwinkleField'
import styles from '../SpaceCutscene.module.css'

export type SolarMode =
  | { kind: 'history' }
  | { kind: 'planet'; celestial: CelestialSpec; index: number }
  | { kind: 'complete' }

export interface SolarSystemSceneProps {
  mode: SolarMode
  paused: boolean
  lessMotion: boolean
  replayToken: number
}

function clampedZoomOffset(mapX: number, mapY: number, zoom: number) {
  const rawX = (50 - mapX) * zoom
  const rawY = (50 - mapY) * zoom
  const maxX = (zoom - 1) * 50
  const maxY = (zoom - 1) * 50
  return {
    xPercent: Math.max(-maxX, Math.min(maxX, rawX)),
    yPercent: Math.max(-maxY, Math.min(maxY, rawY)),
  }
}

/**
 * Scenes 5, 6 (exact 9 celestial bodies in sequence), & Final Complete Solar System.
 * Never hard-resets the camera between steps — every step glides smoothly from its
 * current camera position to the next target and back to overview cleanly.
 */
export function SolarSystemScene({
  mode,
  paused,
  lessMotion,
  replayToken,
}: SolarSystemSceneProps) {
  const cameraRef = useRef<HTMLDivElement>(null)
  const sunGlowRef = useRef<HTMLDivElement>(null)
  const reticleRef = useRef<HTMLDivElement>(null)
  const spotlightRef = useRef<HTMLDivElement>(null)
  const planetFloatRef = useRef<HTMLImageElement>(null)
  const badgeRef = useRef<HTMLDivElement>(null)
  const completeBannerRef = useRef<HTMLDivElement>(null)
  const initializedRef = useRef(false)

  useEffect(() => {
    const camera = cameraRef.current
    const sunGlow = sunGlowRef.current
    const reticle = reticleRef.current
    const spotlight = spotlightRef.current
    const planetFloat = planetFloatRef.current
    const badge = badgeRef.current
    const completeBanner = completeBannerRef.current
    if (!camera) return

    const tl = gsap.timeline()

    if (!initializedRef.current) {
      initializedRef.current = true
      gsap.set(camera, { scale: 1, xPercent: 0, yPercent: 0, transformOrigin: '50% 50%' })
    }

    if (mode.kind === 'history') {
      if (spotlight) gsap.set(spotlight, { opacity: 0, scale: 0.75 })
      if (reticle) gsap.set(reticle, { opacity: 0 })
      if (completeBanner) gsap.set(completeBanner, { opacity: 0 })

      const target = clampedZoomOffset(46.62, 51.0, 1.52)
      if (lessMotion) {
        tl.to(camera, { scale: 1.38, ...target, duration: 0.6, ease: 'power2.out' }, 0)
        if (sunGlow) gsap.set(sunGlow, { opacity: 0.9, scale: 1.05 })
      } else {
        tl.to(camera, { scale: 1.52, ...target, duration: 5.2, ease: 'power2.inOut' }, 0.2)
          // Smoothly return to Solar System overview right before Scene 6 starts so there is zero jump
          .to(camera, { scale: 1, xPercent: 0, yPercent: 0, duration: 1.6, ease: 'power2.inOut' }, 9.8)
        if (sunGlow) {
          tl.fromTo(
            sunGlow,
            { opacity: 0.2, scale: 0.8 },
            { opacity: 0.95, scale: 1.15, duration: 2.2, ease: 'sine.out' },
            0.5,
          ).to(
            sunGlow,
            { scale: 1.24, opacity: 0.65, duration: 1.8, yoyo: true, repeat: 3, ease: 'sine.inOut' },
            2.7,
          )
        }
      }
    } else if (mode.kind === 'planet') {
      const c = mode.celestial
      const target = clampedZoomOffset(c.mapX, c.mapY, c.zoom)
      const holdSec = Math.max(2.6, c.durationSec - 2.3)

      if (completeBanner) gsap.set(completeBanner, { opacity: 0 })

      if (lessMotion) {
        tl.to(camera, { scale: c.zoom * 0.85, ...target, duration: 0.45, ease: 'power2.out' }, 0)
        if (reticle) gsap.set(reticle, { opacity: 1, scale: 1 })
        if (spotlight) gsap.set(spotlight, { opacity: 1, scale: 1 })
        if (badge) gsap.set(badge, { opacity: 1, y: 0 })
      } else {
        if (sunGlow) tl.to(sunGlow, { opacity: c.id === 'sun' ? 0.85 : 0.22, duration: 0.6 }, 0)

        // 1. Highlight position in the complete Solar System
        if (reticle) {
          tl.fromTo(
            reticle,
            { opacity: 0, scale: 0.5 },
            { opacity: 1, scale: 1.06, duration: 0.65, ease: 'back.out(1.5)' },
            0,
          )
        }

        // 2. Smooth zoom toward that planet from current live camera transform (no snap!)
        tl.to(camera, { scale: c.zoom, ...target, duration: 1.25, ease: 'power2.inOut' }, 0.3)

        // 3. Reveal ONLY its individual transparent PNG + 5. Display its name
        if (spotlight) {
          tl.fromTo(
            spotlight,
            { opacity: 0, scale: 0.66, y: 28 },
            { opacity: 1, scale: 1, y: 0, duration: 0.8, ease: 'back.out(1.4)' },
            1.05,
          )
        }
        if (badge) {
          tl.fromTo(
            badge,
            { opacity: 0, y: 16, scale: 0.92 },
            { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: 'back.out(1.45)' },
            1.3,
          )
        }

        // 4. Gentle floating animation on the individual planet PNG
        if (planetFloat) {
          tl.to(
            planetFloat,
            { y: -12, rotation: c.id === 'uranus' ? -1.8 : 1.3, duration: 1.9, yoyo: true, repeat: -1, ease: 'sine.inOut' },
            1.55,
          )
        }

        // 8. Return smoothly to the Solar System overview before introducing the next planet
        const returnAt = Math.max(2.6, 1.05 + holdSec * 0.72)
        if (spotlight) {
          tl.to(spotlight, { opacity: 0, scale: 0.78, duration: 0.58, ease: 'power2.in' }, returnAt)
        }
        if (badge) {
          tl.to(badge, { opacity: 0, y: 8, duration: 0.42, ease: 'power2.in' }, returnAt)
        }
        if (reticle) {
          tl.to(reticle, { opacity: 0, duration: 0.48 }, returnAt + 0.08)
        }
        tl.to(camera, { scale: 1, xPercent: 0, yPercent: 0, duration: 1.05, ease: 'power2.inOut' }, returnAt + 0.12)
      }
    } else {
      // Complete Solar System final view
      if (spotlight) gsap.set(spotlight, { opacity: 0 })
      if (reticle) gsap.set(reticle, { opacity: 0 })
      if (sunGlow) tl.to(sunGlow, { opacity: 0.55, scale: 1, duration: 0.8 }, 0)
      tl.to(camera, { scale: 1, xPercent: 0, yPercent: 0, duration: 1.15, ease: 'power2.inOut' }, 0)
      if (completeBanner) {
        if (lessMotion) {
          gsap.set(completeBanner, { opacity: 1, y: 0 })
        } else {
          tl.fromTo(
            completeBanner,
            { opacity: 0, y: -18, scale: 0.94 },
            { opacity: 1, y: 0, scale: 1, duration: 0.85, ease: 'back.out(1.45)' },
            0.35,
          )
        }
      }
    }

    if (paused) tl.pause()

    return () => {
      tl.kill()
    }
  }, [mode, lessMotion, replayToken]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const targets = [
      cameraRef.current,
      sunGlowRef.current,
      reticleRef.current,
      spotlightRef.current,
      planetFloatRef.current,
      badgeRef.current,
      completeBannerRef.current,
    ].filter(Boolean)
    gsap.getTweensOf(targets).forEach((t) => (paused ? t.pause() : t.resume()))
  }, [paused])

  const activeCelestial = mode.kind === 'planet' ? mode.celestial : null

  return (
    <div className={styles.sceneRoot}>
      <div ref={cameraRef} className={styles.cameraRig}>
        <img
          src={SPACE_LAYERS.solarSystem}
          alt="Complete paper-cut Solar System with Sun and eight planets"
          className={styles.layerFill}
          draggable={false}
        />

        <div
          ref={sunGlowRef}
          className={styles.sunGlow}
          style={{ left: '46.62%', top: '51%' }}
          aria-hidden="true"
        />

        {activeCelestial && (
          <div
            ref={reticleRef}
            className={styles.planetReticle}
            style={{
              left: `${activeCelestial.mapX}%`,
              top: `${activeCelestial.mapY}%`,
              boxShadow: `0 0 28px 8px ${activeCelestial.glow}`,
            }}
            aria-hidden="true"
          />
        )}

        <TwinkleField paused={paused} lessMotion={lessMotion} />
      </div>

      {activeCelestial && (
        <div ref={spotlightRef} className={styles.planetSpotlight}>
          <div className={styles.planetHero}>
            <div
              className={styles.planetAura}
              style={{
                background: `radial-gradient(circle, ${activeCelestial.glow}66 0%, ${activeCelestial.glow}1f 48%, transparent 72%)`,
              }}
            />
            <img
              ref={planetFloatRef}
              src={CELESTIAL_ASSETS[activeCelestial.id]}
              alt={activeCelestial.name}
              className={styles.planetCutoutImg}
              draggable={false}
            />
          </div>
          <div ref={badgeRef} className={styles.planetNameCard}>
            <span className={styles.planetStepPill}>{mode.kind === 'planet' ? `${mode.index + 1} / 9` : ''}</span>
            <strong className={styles.planetNameTitle}>{activeCelestial.name}</strong>
            <span className={styles.planetSubPill}>{activeCelestial.subtitleTag}</span>
          </div>
        </div>
      )}

      {mode.kind === 'complete' && (
        <div ref={completeBannerRef} className={styles.completeHeader}>
          <span className={styles.completeBadge}>Milky Way · Orion Arm · Complete Solar System</span>
        </div>
      )}
    </div>
  )
}
