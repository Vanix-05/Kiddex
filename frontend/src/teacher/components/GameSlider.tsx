import { Children, useCallback, useEffect, useRef, useState, type FocusEvent, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import styles from './GameSlider.module.css'

/** How much of the row one arrow press slides. */
const STEP = 0.8
/** Up to this many cards fit without sliding: no arrows, no fade. */
const FITS = 3

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * A row of game cards that slides sideways: about 3.3 cards show, so the next one peeks in.
 * A soft fade and a round arrow sit on each side that has more cards; the arrows disappear
 * at the start and the end. With 3 cards or fewer, there is nothing to slide.
 * Each child is one card; the slider sets its width and snap point.
 */
export function GameSlider({ children, className, tabIndex }: { children: ReactNode; className?: string; tabIndex?: number }) {
  const row = useRef<HTMLDivElement>(null)
  const slides = Children.count(children) > FITS
  const [edge, setEdge] = useState({ start: true, end: true })

  const update = useCallback(() => {
    const el = row.current
    if (!el) return
    const start = el.scrollLeft < 4
    const end = el.scrollLeft + el.clientWidth > el.scrollWidth - 4
    setEdge((old) => (old.start === start && old.end === end ? old : { start, end }))
  }, [])

  useEffect(() => {
    const el = row.current
    if (!el) return
    update()
    const watch = new ResizeObserver(update)
    watch.observe(el)
    return () => watch.disconnect()
  }, [update, slides])

  const go = (dir: 1 | -1) => {
    const el = row.current
    if (!el) return
    el.scrollBy({ left: dir * el.clientWidth * STEP, behavior: reducedMotion() ? 'auto' : 'smooth' })
  }

  // A card reached with Tab slides into view.
  const onFocus = (e: FocusEvent<HTMLDivElement>) => {
    if (e.target === row.current || !(e.target instanceof HTMLElement)) return
    e.target.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' })
  }

  const moreLeft = slides && !edge.start
  const moreRight = slides && !edge.end

  return (
    <div
      className={[styles.slider, className].filter(Boolean).join(' ')}
      data-slides={slides || undefined}
      data-more-left={moreLeft || undefined}
      data-more-right={moreRight || undefined}
    >
      <div ref={row} className={styles.row} onScroll={update} onFocus={onFocus}>
        {children}
      </div>
      {moreLeft && (
        <button type="button" className={`${styles.arrow} ${styles.prev}`} aria-label="More games to the left" tabIndex={tabIndex} onClick={() => go(-1)}>
          <ChevronLeft size={22} strokeWidth={3} aria-hidden="true" />
        </button>
      )}
      {moreRight && (
        <button type="button" className={`${styles.arrow} ${styles.next}`} aria-label="More games to the right" tabIndex={tabIndex} onClick={() => go(1)}>
          <ChevronRight size={22} strokeWidth={3} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
