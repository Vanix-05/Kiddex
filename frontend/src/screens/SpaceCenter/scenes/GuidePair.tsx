import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { SPACE_CHARACTERS } from '../spaceAssets'
import styles from '../SpaceCutscene.module.css'

export interface GuidePairProps {
  /** Animate paper-cut pop-in entrance cleanly once on first entrance. */
  enterKey: string
  /** Subtle speaking bounce + warm golden halo around the astronaut narrator. */
  speaking: boolean
  paused: boolean
  lessMotion: boolean
  /** Slightly tucked size during planetary close-ups so featured planets stay roomy. */
  compact?: boolean
}

/**
 * Astronaut narrator & Kitty companion rendered from the exact transparent PNGs
 * at their original 1:1 proportions with layered paper-cut shadow and continuous GSAP float.
 */
export function GuidePair({ enterKey, speaking, paused, lessMotion, compact = false }: GuidePairProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const astroRef = useRef<HTMLDivElement>(null)
  const kittyRef = useRef<HTMLDivElement>(null)

  // Gentle paper-pop entrance
  useEffect(() => {
    const astro = astroRef.current
    const kitty = kittyRef.current
    if (!astro || !kitty) return

    if (lessMotion) {
      gsap.set([astro, kitty], { clearProps: 'transform,opacity' })
      return
    }

    const tl = gsap.timeline()
    tl.fromTo(
      astro,
      { y: 42, scale: 0.82, rotation: -3, opacity: 0 },
      { y: 0, scale: 1, rotation: 0, opacity: 1, duration: 0.78, ease: 'back.out(1.45)' },
    ).fromTo(
      kitty,
      { y: 36, scale: 0.8, rotation: 4, opacity: 0 },
      { y: 0, scale: 1, rotation: 0, opacity: 1, duration: 0.72, ease: 'back.out(1.5)' },
      '-=0.52',
    )

    return () => {
      tl.kill()
    }
  }, [enterKey, lessMotion])

  // Continuous gentle storybook float & speaking bounce
  useEffect(() => {
    const astro = astroRef.current
    const kitty = kittyRef.current
    if (!astro || !kitty || lessMotion) return

    const floatTween = gsap.to(kitty, {
      y: -6,
      rotation: 1.5,
      duration: 2.2,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
    })

    const astroFloat = gsap.to(astro, {
      y: speaking ? -5 : -4,
      scaleY: speaking ? 1.028 : 1.01,
      scaleX: speaking ? 0.988 : 1,
      rotation: speaking ? -1.3 : -0.5,
      duration: speaking ? 0.28 : 2.5,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
    })

    if (paused) {
      floatTween.pause()
      astroFloat.pause()
    }

    return () => {
      floatTween.kill()
      astroFloat.kill()
    }
  }, [speaking, paused, lessMotion])

  return (
    <div ref={wrapRef} className={`${styles.guidePair} ${compact ? styles.guidePairCompact : ''}`} aria-hidden="true">
      <div ref={astroRef} className={`${styles.guideAstro} ${speaking ? styles.guideSpeaking : ''}`}>
        {speaking && <span className={styles.speakGlow} />}
        <img
          src={SPACE_CHARACTERS.astronaut}
          alt=""
          className={styles.guideImg}
          draggable={false}
        />
      </div>
      <div ref={kittyRef} className={styles.guideKitty}>
        <img
          src={SPACE_CHARACTERS.kitty}
          alt=""
          className={styles.guideImg}
          draggable={false}
        />
      </div>
    </div>
  )
}
