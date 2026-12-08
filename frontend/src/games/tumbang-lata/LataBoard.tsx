import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type Ref } from 'react'
import { PawPrint } from 'lucide-react'
import { answerSize, isLongPrompt } from '../longText'
import { isRight, wasHelped, type QuizQuestion } from '../quiz-show/quizRound'
import { estimate, fitLabels, fitsWell, labelHeight, LINE_H, type Measure } from './canLabel'
import {
  arcPoints,
  autoAim,
  CAN_H,
  canLayout,
  canTarget,
  CENTER_X,
  clampPull,
  landing,
  landingPoint,
  MAX_PULL,
  ORIGIN,
  PLANK_Y,
  pointAt,
  FLIGHT_S,
  throwAt,
  throwFromPull,
  VIEW,
  type CanSpot,
  type Landing,
  type Point,
  type Throw,
} from './throw'
import styles from './LataBoard.module.css'

/**
 * Tumbang Lata's board: the question card on top and the play area below it
 * (an SVG, viewBox 796x420, bottom-centered): 2 to 4 tin cans on a plank, each
 * with one answer on its label and its A–D letter on the lid, and the tsinelas
 * to pull back and throw. Each can is also a real <button> (laid over the SVG)
 * for the keyboard and screen readers; a tap on a can does nothing (the throw is
 * the game), but activating its button throws straight at it.
 */

const LETTERS = ['A', 'B', 'C', 'D'] as const
const LETTER_COLORS = ['game-letter-a', 'game-letter-b', 'game-letter-c', 'game-letter-d']
const c = (name: string) => `var(--color-${name})`
const INK = c('card-border')

/** Real time in the air (the arc itself is FLIGHT_S long). */
const FLIGHT_MS = 650
/** Less motion: the throw's path shows this long instead of the flight. */
const CALM_PATH_MS = 450
/** A whiff: the tsinelas lies where it fell this long, then comes back. */
const WHIFF_MS = 800
/** The tallest a can gets for very long answers. */
const MAX_CAN_H = 214
/** The label's text area is the can's height minus this (lid, bands, padding). */
const LABEL_ROOM = 78
/** The label's text is the can's width minus this. */
const LABEL_PAD = 10
/** A tag above a can never goes higher than this (it stays in the play area). */
const TAG_TOP = 24
/** The furthest the drawn tsinelas moves back on a full pull (design px): it stays inside the play area. */
const SLIPPER_BACK = 34
/** Screen px kept free at the screen's bottom edge (Android's gesture bar, the phone's rounded corner). */
const EDGE_PX = 16
/** A full pull never needs less finger room than this (screen px), so it doesn't get twitchy. */
const MIN_ROOM_PX = 40
/** Text on the play area is never smaller than this on screen. */
const MIN_SCREEN_PX = 14

/**
 * Measures text in the display font (canvas measureText), a little wide to be
 * safe. Falls back to the estimate where there is no canvas (tests).
 */
function fontMeasure(): Measure {
  const ctx = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  if (!ctx) return estimate
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim() || 'sans-serif'
  return (text, size) => {
    ctx.font = `600 ${size}px ${family}`
    return ctx.measureText(text).width * 1.02
  }
}

export interface LataHandle {
  /** Keyboard (1–4, A–D): throw straight at this can (the same flight). */
  throwAt: (index: number) => void
}

export interface LataBoardProps {
  q: QuizQuestion
  number: number
  teacher: string
  subject: string
  buddyName: string
  /** The board slot (design px). */
  w: number
  h: number
  short: boolean
  calm: boolean
  /** The stage's scale (design px → screen px), to keep text 14px or more on screen. */
  scale: number
  /** Whiffs on this question so far (2 or more: the aim snaps to the nearest can). */
  whiffs: number
  /** A later question (not the one the game opened on): keyboard focus moves to its first can. */
  focusFirst?: boolean
  /** Dev page: show the whiff moment and stay on it. */
  demoWhiff?: boolean
  onWhiff: () => void
  /** The tsinelas hit this can (the first can hit is the answer). */
  onHit: (index: number) => void
  handle?: Ref<LataHandle>
}

type Flight = { t: Throw; result: Landing; start: number }

export function LataBoard(props: LataBoardProps) {
  const { q, number, teacher, subject, buddyName, w, h, short, calm, scale, whiffs, focusFirst, demoWhiff, onWhiff, onHit, handle } = props
  const answered = q.picked !== null
  const playRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const firstCan = useRef<HTMLButtonElement>(null)

  // The play area's size (layout px): the SVG fits inside it, bottom-centered.
  const [area, setArea] = useState<{ w: number; h: number }>({ w: VIEW.w, h: VIEW.h })
  useLayoutEffect(() => {
    const el = playRef.current
    if (!el) return
    const measure = () => setArea({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const k = Math.max(0.1, Math.min(area.w / VIEW.w, area.h / VIEW.h))
  // Design units of the SVG per screen px: text sizes below never go under 14px on screen.
  const minText = MIN_SCREEN_PX / (k * scale)

  // The display font, measured once it has loaded (the labels are fitted again then).
  const [fontsReady, setFontsReady] = useState(() => typeof document === 'undefined' || document.fonts?.status !== 'loading')
  useEffect(() => {
    if (fontsReady || !document.fonts) return
    let live = true
    void document.fonts.ready.then(() => live && setFontsReady(true))
    return () => {
      live = false
    }
  }, [fontsReady])
  const measure = useMemo(() => (fontsReady ? fontMeasure() : estimate), [fontsReady])

  // The cans: wider for long answers, one text size for all, taller only if very long answers need it.
  const { spots, fit } = useMemo(() => {
    // Wider cans (up to 170) when a long answer would need more than 3 lines or split a word.
    const levels = [...new Set([answerSize(q.choices), 2 as const])]
    let long = levels[0]
    let fit = fitLabels(q.choices, canLayout(1, long)[0].w - LABEL_PAD, CAN_H - LABEL_ROOM, 38, Math.min(minText, 30), measure)
    for (const level of levels.slice(1)) {
      if (fitsWell(fit, q.choices, CAN_H - LABEL_ROOM)) break
      long = level
      fit = fitLabels(q.choices, canLayout(1, long)[0].w - LABEL_PAD, CAN_H - LABEL_ROOM, 38, Math.min(minText, 30), measure)
    }
    const canH = Math.min(MAX_CAN_H, Math.max(CAN_H, Math.ceil(labelHeight(fit)) + LABEL_ROOM))
    const spots: CanSpot[] = canLayout(q.choices.length, long, canH).map((s, i) => ({ ...s, out: q.choices[i] === q.removed }))
    return { spots, fit }
  }, [q.choices, q.removed, minText, measure])

  // ---------- Throwing ----------
  const [drag, setDrag] = useState<{ id: number; start: Point; pull: Point; gain: number } | null>(null)
  const [flight, setFlight] = useState<Flight | null>(null)
  const [progress, setProgress] = useState(0)
  const [whiffAt, setWhiffAt] = useState<Point | null>(() => (demoWhiff ? { x: 756, y: 330 } : null))
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), [])
  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms))

  // The latest callbacks, for the end of a flight.
  const latest = useRef({ onWhiff, onHit })
  useEffect(() => {
    latest.current = { onWhiff, onHit }
  })

  const ready = !answered && !flight && !whiffAt

  const land = useCallback(
    (f: Flight) => {
      setFlight(null)
      if (f.result.kind === 'hit') {
        latest.current.onHit(f.result.index)
        return
      }
      const p = landingPoint(f.t)
      // Where it fell, kept inside the play area so it can be seen.
      setWhiffAt({ x: Math.min(VIEW.w - 40, Math.max(40, p.x)), y: Math.min(VIEW.h - 40, Math.max(60, p.y)) })
      latest.current.onWhiff()
      later(WHIFF_MS, () => setWhiffAt(null))
    },
    [],
  )

  const launch = useCallback(
    (t: Throw) => {
      const f: Flight = { t, result: landing(t, spots), start: performance.now() }
      setProgress(0)
      setFlight(f)
      if (calm) later(CALM_PATH_MS, () => land(f))
    },
    [spots, calm, land],
  )

  // The flight, one frame at a time (one tsinelas: light on cheap phones).
  useEffect(() => {
    if (!flight || calm) return
    let raf = 0
    const step = (now: number) => {
      const p = Math.min(1, (now - flight.start) / FLIGHT_MS)
      setProgress(p)
      if (p < 1) raf = requestAnimationFrame(step)
      else land(flight)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [flight, calm, land])

  useImperativeHandle(
    handle,
    () => ({
      throwAt: (index: number) => {
        const can = spots[index]
        if (ready && can && !can.out) launch(throwAt(canTarget(can)))
      },
    }),
    [ready, spots, launch],
  )

  // The next question: keyboard focus moves to its first can (not when the game opens).
  useEffect(() => {
    if (focusFirst) firstCan.current?.focus({ preventScroll: true })
  }, [focusFirst])

  const toDesign = (e: ReactPointerEvent): Point => {
    const r = boxRef.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) * VIEW.w) / r.width, y: ((e.clientY - r.top) * VIEW.h) / r.height }
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!ready || drag || !boxRef.current) return
    // A pull can start anywhere in the play area (on the tsinelas, the ground, even over the cans):
    // the tsinelas follows the finger's pull from wherever it went down.
    const p = toDesign(e)
    // Short screens: the tsinelas sits near the screen's bottom edge, with no room to pull a full
    // MAX_PULL down. The down-pull then counts more, so a full pull always fits between the finger
    // and the bottom edge (laptops: gain 1, nothing changes).
    const unit = boxRef.current.getBoundingClientRect().height / VIEW.h
    const screenBottom = window.visualViewport?.height ?? window.innerHeight
    const room = Math.max(MIN_ROOM_PX, screenBottom - EDGE_PX - e.clientY)
    const gain = Math.max(1, (MAX_PULL * unit) / room)
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ id: e.pointerId, start: p, pull: { x: 0, y: 0 }, gain })
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag || e.pointerId !== drag.id) return
    const p = toDesign(e)
    // Only the down-pull (the throw's distance) gets the gain; left and right (the aim) stay 1:1.
    const dy = p.y - drag.start.y
    setDrag({ ...drag, pull: { x: p.x - drag.start.x, y: dy > 0 ? dy * drag.gain : dy } })
  }
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag || e.pointerId !== drag.id) return
    setDrag(null)
    const t = throwFromPull(drag.pull)
    // A short pull cancels: nothing happens.
    if (t) launch(autoAim(t, spots, whiffs))
  }
  const onPointerCancel = () => setDrag(null)

  // The aim while pulling (snapped to a can after 2 whiffs).
  const aim = drag ? throwFromPull(drag.pull) : null
  const aimed = aim ? autoAim(aim, spots, whiffs) : null
  const aimLanding = aimed ? landing(aimed, spots) : null

  // ---------- Drawing ----------
  const pickedIndex = answered ? q.choices.indexOf(q.picked!) : -1
  const rightIndex = q.choices.findIndex((choice) => isRight(q.card, choice))
  const pickedRight = answered && pickedIndex === rightIndex

  let slipper: { x: number; y: number; r: number; s: number }
  if (flight && !calm) {
    const p = pointAt(flight.t, progress * FLIGHT_S)
    slipper = { x: p.x, y: p.y, r: progress * 540 - 30, s: 0.85 - progress * 0.25 }
  } else if (flight && calm) {
    const p = landingPoint(flight.t)
    slipper = { x: p.x, y: p.y, r: 0, s: 0.6 }
  } else if (whiffAt) {
    slipper = { x: whiffAt.x, y: whiffAt.y, r: 120, s: 0.7 }
  } else if (answered && pickedIndex >= 0) {
    const can = spots[pickedIndex]
    slipper = pickedRight ? { x: can.x + 22, y: PLANK_Y - 8, r: 78, s: 0.7 } : { x: can.x - 6, y: PLANK_Y + 4, r: -80, s: 0.6 }
  } else {
    const pull = drag ? clampPull(drag.pull) : { x: 0, y: 0 }
    // Pulled back: it moves back (never below the play area, so it stays in sight) and leans
    // the way it will fly. The dotted aim line shows the throw itself.
    const back = SLIPPER_BACK / MAX_PULL
    slipper = { x: ORIGIN.x + pull.x * back, y: ORIGIN.y + pull.y * back, r: -20 - pull.x * 0.25, s: 0.85 }
  }

  const tagSize = Math.max(19, minText)
  const tags: TagSpot[] = spots.flatMap((spot, i): TagSpot[] => {
    const y = (gap: number) => Math.max(TAG_TOP, PLANK_Y - spot.h - gap)
    if (spot.out) return [{ index: i, x: spot.x, y: y(44), text: 'Not this one', tone: 'help' }]
    if (!answered || pickedRight) return []
    if (i === rightIndex) return [{ index: i, x: spot.x, y: y(48), text: 'Right answer', tone: 'right' }]
    if (i === pickedIndex) return [{ index: i, x: spot.x, y: y(44), text: 'Not this one', tone: 'wrong' }]
    return []
  })
  const pathOf = (points: Point[]) => points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')

  return (
    <div className={styles.board} style={{ width: w, height: h }}>
      <div className={styles.card} data-short={short || undefined} data-long-prompt={isLongPrompt(q.card.prompt) ? '1' : undefined}>
        <div className={styles.head}>
          <span className={styles.num} aria-hidden="true">
            {number}
          </span>
          <span className={styles.ask}>Hit the right can</span>
          {wasHelped(q) && (
            <span className={styles.helped}>
              <PawPrint size={14} strokeWidth={2.6} fill="currentColor" aria-hidden="true" /> {buddyName} helped
            </span>
          )}
          <span className={styles.from}>
            From {teacher} · {subject}
          </span>
        </div>
        <h1 className={styles.prompt}>{q.card.prompt}</h1>
      </div>

      <div
        ref={playRef}
        className={styles.play}
        data-ready={ready || undefined}
        data-dragging={drag ? '' : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onPointerCancel}
      >
        <div ref={boxRef} className={styles.box} style={{ width: VIEW.w * k, height: VIEW.h * k }}>
          <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} preserveAspectRatio="xMidYMax meet" className={styles.svg} aria-hidden="true">
            <Plank />

            {/* The aim line (behind the cans, so it never covers an answer). */}
            {aimed && <Dots d={pathOf(arcPoints(aimed))} />}
            {/* Less motion: the throw's path shows for a moment instead of the flight. */}
            {flight && calm && <Dots d={pathOf(arcPoints(flight.t))} />}

            {spots.map((spot, i) => {
              const isPicked = i === pickedIndex
              const knocked = spot.out
              // The right can, once hit, flies off spinning (or slides up and fades with less motion).
              const flyOff = isPicked && pickedRight
              const wobble = isPicked && !pickedRight && !calm
              const aiming = aimLanding?.kind === 'hit' && aimLanding.index === i
              return (
                <g key={q.choices[i]} transform={`translate(${spot.x} ${PLANK_Y}) ${knocked ? 'rotate(-7)' : ''}`} opacity={knocked ? 0.55 : 1}>
                  {aiming && (
                    <rect x={-spot.w / 2 - 10} y={-spot.h - 26} width={spot.w + 20} height={spot.h + 30} rx="18" fill="none" stroke={c('game-letter-a')} strokeWidth="5" strokeDasharray="10 9" />
                  )}
                  {answered && i === rightIndex && !pickedRight && (
                    <rect x={-spot.w / 2 - 10} y={-spot.h - 26} width={spot.w + 20} height={spot.h + 30} rx="18" fill="none" stroke={c('game-right')} strokeWidth="6" />
                  )}
                  <g className={flyOff ? (calm ? styles.slideOff : styles.flyOff) : wobble ? styles.wobble : undefined}>
                    <Can spot={spot} letter={i} lines={fit.lines[i]} size={fit.size} letterSize={Math.max(21, minText)} helped={knocked} />
                  </g>
                </g>
              )
            })}

            {/* Tags above the cans (spread apart when two would touch). */}
            {spreadTags(tags, tagSize).map((t) => (
              <Tag key={t.index} x={t.x} y={t.y} text={t.text} tone={t.tone} size={tagSize} />
            ))}

            {pickedRight && <Klang x={spots[pickedIndex].x + 88} y={PLANK_Y - spots[pickedIndex].h - 50} />}

            <Tsinelas {...slipper} />

            {whiffAt && <Pill x={CENTER_X} y={330} text="Whoosh! Missed. Throw again!" size={tagSize * 1.12} />}
          </svg>

          {/* The cans as buttons, for the keyboard and screen readers (taps go through to the throw). */}
          <div className={styles.cans} role="group" aria-label="Cans: throw at the right answer">
            {spots.map((spot, i) => {
              const choice = q.choices[i]
              const isAnswer = i === rightIndex
              const isPicked = i === pickedIndex
              return (
                <button
                  key={choice}
                  ref={i === 0 ? firstCan : undefined}
                  type="button"
                  className={styles.canButton}
                  style={{ left: (spot.x - spot.w / 2) * k, top: (PLANK_Y - spot.h) * k, width: spot.w * k, height: spot.h * k }}
                  disabled={answered || spot.out}
                  aria-label={`${LETTERS[i]}: ${choice}${spot.out ? `, not this one (${buddyName} helped)` : ''}${answered && isAnswer ? ', right answer' : ''}${answered && isPicked && !isAnswer ? ', your throw, not right' : ''}`}
                  onClick={() => {
                    if (ready && !spot.out) launch(throwAt(canTarget(spot)))
                  }}
                />
              )
            })}
          </div>
        </div>
      </div>
      <p className="visually-hidden" aria-live="polite">
        {whiffAt ? 'Missed the cans. Throw again.' : ''}
      </p>
    </div>
  )
}

/** The dotted aim line: orange dots with a thin cream core. */
function Dots({ d }: { d: string }) {
  return (
    <g>
      <path d={d} stroke={c('game-letter-a')} strokeWidth="8" strokeDasharray="2 18" strokeLinecap="round" fill="none" />
      <path d={d} stroke={c('input-bg')} strokeWidth="3" strokeDasharray="2 18" strokeLinecap="round" fill="none" opacity="0.85" />
    </g>
  )
}

/** The plank on two stone legs, with a soft shadow. */
function Plank() {
  return (
    <g>
      {[110, 644].map((x) => (
        <rect key={x} x={x} y={PLANK_Y + 16} width="46" height="84" rx="6" fill={c('lata-leg')} stroke={INK} strokeWidth="3" />
      ))}
      <ellipse cx={CENTER_X} cy={PLANK_Y + 104} rx="350" ry="10" fill={c('game-shadow')} opacity="0.55" />
      <rect x="40" y={PLANK_Y} width="720" height="20" rx="8" fill={c('lata-plank')} stroke={INK} strokeWidth="3.5" />
    </g>
  )
}

/** One tin can standing on the plank (its bottom at 0): the answer on the label, the letter on the lid. */
function Can({ spot, letter, lines, size, letterSize, helped }: { spot: CanSpot; letter: number; lines: string[]; size: number; letterSize: number; helped?: boolean }) {
  const { w, h } = spot
  const color = c(LETTER_COLORS[letter])
  const lineH = size * LINE_H
  const middle = -h / 2
  const firstY = middle - ((lines.length - 1) * lineH) / 2 + size * 0.36
  return (
    <g>
      <rect x={-w / 2} y={-h} width={w} height={h} rx="10" fill={c('lata-tin')} stroke={INK} strokeWidth="3.5" />
      <rect x={-w / 2 + 8} y={-h + 6} width="10" height={h - 12} rx="5" fill="#FFFFFF" opacity="0.55" />
      <rect x={-w / 2} y={-h + 24} width={w} height={h - 48} fill={c('input-bg')} stroke={INK} strokeWidth="3" />
      <rect x={-w / 2} y={-h + 24} width={w} height="14" fill={color} stroke={INK} strokeWidth="3" />
      <rect x={-w / 2} y={-38} width={w} height="14" fill={color} stroke={INK} strokeWidth="3" />
      <circle cx={0} cy={-h - 2} r={Math.max(17, letterSize * 0.82)} fill={color} stroke={INK} strokeWidth="3" />
      <text x={0} y={-h - 2 + letterSize * 0.34} textAnchor="middle" fill="#FFFFFF" style={{ font: `600 ${letterSize}px var(--font-display)` }}>
        {LETTERS[letter]}
      </text>
      <text textAnchor="middle" fill={c('text')} style={{ font: `600 ${size}px var(--font-display)` }}>
        {lines.map((line, i) => (
          <tspan key={i} x={0} y={firstY + i * lineH}>
            {line}
          </tspan>
        ))}
      </text>
      {helped && (
        <g transform={`translate(${w / 2 - 14} ${-46}) rotate(14)`}>
          <circle r="17" fill={c('game-letter-a')} stroke={INK} strokeWidth="3" />
          <path
            d="M-6 -2 a4 4 0 1 1 0.1 0 M6 -2 a4 4 0 1 1 0.1 0 M-10 -8 a3 3 0 1 1 0.1 0 M10 -8 a3 3 0 1 1 0.1 0 M0 2 q8 0 8 7 q0 4 -8 4 q-8 0 -8 -4 q0 -7 8 -7 Z"
            fill="#FFFFFF"
          />
        </g>
      )}
    </g>
  )
}

interface TagSpot {
  index: number
  x: number
  y: number
  text: string
  tone: 'right' | 'wrong' | 'help'
}

/** A tag's width for its text and size. */
const tagWidth = (text: string, size: number) => (text.length * 11 + 34) * (size / 19)

/**
 * Tags side by side never touch: from left to right, a tag that would overlap
 * the one before it moves right, then the row moves back left if it ran off the
 * play area.
 */
function spreadTags(tags: readonly TagSpot[], size: number, gap = 8): TagSpot[] {
  const out = [...tags].sort((a, b) => a.x - b.x).map((t) => ({ ...t }))
  for (let i = 1; i < out.length; i++) {
    const min = out[i - 1].x + (tagWidth(out[i - 1].text, size) + tagWidth(out[i].text, size)) / 2 + gap
    if (out[i].x < min) out[i].x = min
  }
  const last = out[out.length - 1]
  const over = last ? last.x + tagWidth(last.text, size) / 2 - (VIEW.w - 4) : 0
  if (over > 0) out.forEach((t) => (t.x -= over))
  const first = out[0]
  const under = first ? 4 - (first.x - tagWidth(first.text, size) / 2) : 0
  if (under > 0) out.forEach((t) => (t.x += under))
  return out
}

/** A pill above a can: "Right answer" (green), "Not this one" (coral, or cream when the buddy knocked it away). */
function Tag({ x, y, text, tone, size }: { x: number; y: number; text: string; tone: TagSpot['tone']; size: number }) {
  const fill = tone === 'right' ? c('game-right-pill') : tone === 'wrong' ? c('game-wrong') : c('input-bg')
  const color = tone === 'help' ? c('text') : '#FFFFFF'
  const scale = size / 19
  const width = tagWidth(text, size)
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-width / 2} y={-18 * scale} width={width} height={36 * scale} rx={18 * scale} fill={fill} stroke={INK} strokeWidth="3" />
      <text x="0" y={7 * scale} textAnchor="middle" fill={color} style={{ font: `600 ${size}px var(--font-display)` }}>
        {text}
      </text>
    </g>
  )
}

/** The cream "Whoosh! Missed. Throw again!" pill (sized by its text, so the words always fit). */
function Pill({ x, y, text, size }: { x: number; y: number; text: string; size: number }) {
  const width = text.length * size * 0.56 + size * 2
  const height = size * 2.2
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-width / 2} y={-height / 2} width={width} height={height} rx={height / 2} fill={c('input-bg')} stroke={INK} strokeWidth="3" />
      <text x="0" y={size * 0.36} textAnchor="middle" fill={c('text')} style={{ font: `600 ${size}px var(--font-display)` }}>
        {text}
      </text>
    </g>
  )
}

/** The "KLANG!" burst when the right can is hit. */
function Klang({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(0.6)`} className={styles.klang}>
      <path
        d="M0 -58 L14 -22 L52 -36 L30 -6 L62 18 L22 20 L24 58 L0 30 L-24 58 L-22 20 L-62 18 L-30 -6 L-52 -36 L-14 -22 Z"
        fill={c('lata-burst')}
        stroke={INK}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <text x="0" y="12" textAnchor="middle" fill={c('lata-burst-text')} transform="rotate(-8)" style={{ font: '700 28px var(--font-display)' }}>
        KLANG!
      </text>
    </g>
  )
}

/** A rubber tsinelas, seen from above, toe up. */
function Tsinelas({ x, y, r = 0, s = 1 }: { x: number; y: number; r?: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`} className={styles.tsinelas}>
      <path
        d="M0 -62 C30 -62 34 -28 28 0 C24 26 30 44 18 58 C8 66 -8 66 -18 58 C-30 44 -24 26 -28 0 C-34 -28 -30 -62 0 -62 Z"
        fill={c('lata-slipper')}
        stroke={INK}
        strokeWidth="3.5"
      />
      <path d="M0 -54 C22 -54 25 -28 20 -2 C17 22 22 40 12 50 C6 55 -6 55 -12 50 C-22 40 -17 22 -20 -2 C-25 -28 -22 -54 0 -54 Z" fill={c('lata-slipper-light')} />
      <path d="M0 -40 L-26 6 M0 -40 L26 6" stroke={c('game-letter-a')} strokeWidth="10" strokeLinecap="round" />
      <path d="M0 -40 L-26 6 M0 -40 L26 6" stroke={INK} strokeWidth="2" strokeLinecap="round" opacity="0.5" />
      <circle cx="0" cy="-40" r="6" fill={c('game-letter-a')} stroke={INK} strokeWidth="2.5" />
    </g>
  )
}
