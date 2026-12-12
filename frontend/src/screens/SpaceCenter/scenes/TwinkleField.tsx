import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import styles from '../SpaceCutscene.module.css'

const STARS = [
  { x: 14, y: 18, size: 18, delay: 0.1 },
  { x: 26, y: 27, size: 12, delay: 0.6 },
  { x: 38, y: 15, size: 16, delay: 1.2 },
  { x: 64, y: 17, size: 14, delay: 0.4 },
  { x: 78, y: 24, size: 20, delay: 0.9 },
  { x: 84, y: 39, size: 13, delay: 1.5 },
  { x: 20, y: 66, size: 15, delay: 0.7 },
  { x: 35, y: 74, size: 12, delay: 1.1 },
  { x: 69, y: 71, size: 18, delay: 0.3 },
  { x: 82, y: 65, size: 14, delay: 1.4 },
] as const

/** Soft twinkling 4-point paper-cut stars layered over dark space scenes. */
export function TwinkleField({ paused, lessMotion }: { paused: boolean; lessMotion: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host || lessMotion) return
    const nodes = host.querySelectorAll<HTMLElement>('[data-star]')
    const tweens: gsap.core.Tween[] = []
    nodes.forEach((node, idx) => {
      const tw = gsap.fromTo(
        node,
        { scale: 0.65, opacity: 0.35 },
        {
          scale: 1.18,
          opacity: 1,
          duration: 1.25 + (idx % 3) * 0.35,
          delay: (idx % 5) * 0.28,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        },
      )
      if (paused) tw.pause()
      tweens.push(tw)
    })
    return () => tweens.forEach((t) => t.kill())
  }, [paused, lessMotion])

  return (
    <div ref={hostRef} className={styles.twinkleField} aria-hidden="true">
      {STARS.map((s, idx) => (
        <svg
          key={idx}
          data-star
          viewBox="0 0 24 24"
          className={styles.twinkleStar}
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.size, height: s.size }}
        >
          <path
            d="M12 1.5 L14.4 9.6 L22.5 12 L14.4 14.4 L12 22.5 L9.6 14.4 L1.5 12 L9.6 9.6 Z"
            fill="#ffe89e"
            stroke="#c59449"
            strokeWidth="0.9"
          />
        </svg>
      ))}
    </div>
  )
}
