import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type Ref } from 'react'
import { PawPrint } from 'lucide-react'
import { isLongPrompt } from '../longText'
import { isRight, wasHelped, type QuizQuestion } from '../quiz-show/quizRound'
import { estimate, fitLabels, fitsWell, labelHeight, LINE_H, type LabelFit, type Measure } from '../tumbang-lata/canLabel'
import { arcPoints, clampPull, FLIGHT_S, landingPoint, MAX_PULL, ORIGIN, pointAt, throwAt, throwFromPull, VIEW, type Point, type Throw } from '../tumbang-lata/throw'
import { autoAimFish, castCatch, fishLayout, fishTarget, FISH_RY, FISH_SIZES, PLATE_PAD, ROW_Y, TAIL, type Catch, type FishSpot } from './fish'
import styles from './FishBoard.module.css'

/**
 * Pamingwit's board: the card on top (the word to match) and the water below it
 * (an SVG, viewBox 796x420 like Tumbang Lata's, bottom-centered): 2 to 4 fish,
 * each carrying one answer on a label and its A–D letter on its back fin, and
 * the float on a bamboo pole. The Student pulls back and lets go (the same pull
 * and lob as Tumbang Lata's tsinelas); the fish nearest to where the hook lands
 * bites, and that is the answer. Each fish is also a real <button> (laid over
 * the SVG) for the keyboard and screen readers: activating it casts straight at it.
 */

const LETTERS = ['A', 'B', 'C', 'D'] as const
const c = (name: string) => `var(--color-${name})`
const BODY = ['game-letter-a', 'game-letter-b', 'game-letter-c', 'game-letter-d']
const FIN = ['fish-fin-a', 'fish-fin-b', 'fish-fin-c', 'fish-fin-d']
const INK = c('card-border')

/** Real time in the air (the arc itself is FLIGHT_S long). */
const FLIGHT_MS = 650
/** Less motion: the cast's path shows this long instead of the flight. */
const CALM_PATH_MS = 450
/** A miss: the float bobs where it landed this long, then comes back. */
const WHIFF_MS = 900
/** The pole's foot (below the play area: the kid holds it from the dock) and its tip at rest. */
const POLE_FOOT = { x: 452, y: VIEW.h + 80 }
const POLE_TIP = { x: 426, y: ORIGIN.y - 52 }
/** The pole bent up while reeling a fish in, and where the right fish hangs. */
const REEL_TIP = { x: 430, y: 6 }
const REEL_BEND = { x: 548, y: 40 }
const HANG = { x: 400, y: 150 }
/** The furthest the drawn float moves back on a full pull (it stays inside the play area). */
const FLOAT_BACK = 34
/** Screen px kept free at the screen's bottom edge, and the least finger room for a full pull (see Tumbang Lata). */
const EDGE_PX = 16
const MIN_ROOM_PX = 40
/** Text on the play area is never smaller than this on screen. */
const MIN_SCREEN_PX = 14
/** Label text: the usual size, and the plate's padding above and below. */
const TEXT_SIZE = 26
const PLATE_Y_PAD = 10
/** The smallest label text before the fish gets bigger instead. */
const READABLE_SIZE = 21

function fontMeasure(): Measure {
  const ctx = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  if (!ctx) return estimate
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim() || 'sans-serif'
  return (text, size) => {
    ctx.font = `600 ${size}px ${family}`
    return ctx.measureText(text).width * 1.02
  }
}

/**
 * The fish size for these answers: the smallest body where every answer fits
 * its label in at most 2 lines at a readable size; the biggest body (and up to
 * 3 lines, a taller fish) when even that is not enough. One size and one text
 * size for all fish.
 */
function sizeFish(choices: readonly string[], minText: number, measure: Measure): { hw: number; ry: number; fit: LabelFit } {
  const twoLines = TEXT_SIZE * LINE_H * 2
  const fitAt = (hw: number, height: number, min: number) => fitLabels(choices, hw * 2 - PLATE_PAD, height, TEXT_SIZE, min, measure)
  // A bigger fish before smaller text: each size must fit every answer in 2 lines at a readable size.
  const readable = Math.max(minText, READABLE_SIZE)
  for (const hw of FISH_SIZES) {
    const fit = fitAt(hw, twoLines, readable)
    if (fitsWell(fit, choices, twoLines)) return { hw, ry: FISH_RY, fit }
  }
  // Still too long: the biggest fish, up to 3 lines (a taller fish), text never under the screen minimum.
  const hw = FISH_SIZES[FISH_SIZES.length - 1]
  const fit = fitAt(hw, TEXT_SIZE * LINE_H * 3, Math.max(minText, 18))
  const ry = Math.max(FISH_RY, Math.ceil(labelHeight(fit) / 2) + PLATE_Y_PAD + 10)
  return { hw, ry, fit }
}

export interface FishHandle {
  /** Keyboard (1–4, A–D): cast straight at this fish. */
  castAt: (index: number) => void
}

export interface FishBoardProps {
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
  /** Misses on this question so far (2 or more: the aim snaps to the nearest fish). */
  misses: number
  /** A later question (not the one the game opened on): keyboard focus moves to its first fish. */
  focusFirst?: boolean
  /** Dev page: show the miss moment and stay on it. */
  demoMiss?: boolean
  onMiss: () => void
  /** This fish bit (the first fish caught is the answer). */
  onCatch: (index: number) => void
  handle?: Ref<FishHandle>
}

type Flight = { t: Throw; result: Catch; start: number }

export function FishBoard(props: FishBoardProps) {
  const { q, number, teacher, subject, buddyName, w, h, short, calm, scale, misses, focusFirst, demoMiss, onMiss, onCatch, handle } = props
  const answered = q.picked !== null
  const playRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const firstFish = useRef<HTMLButtonElement>(null)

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
  const minText = MIN_SCREEN_PX / (k * scale)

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

  const { fish, fit } = useMemo(() => {
    const { hw, ry, fit } = sizeFish(q.choices, minText, measure)
    const fish: FishSpot[] = fishLayout(q.choices.length, hw, ry).map((f, i) => ({ ...f, out: q.choices[i] === q.removed }))
    return { fish, fit }
  }, [q.choices, q.removed, minText, measure])

  // ---------- Casting (the same pull as Tumbang Lata's throw) ----------
  const [drag, setDrag] = useState<{ id: number; start: Point; pull: Point; gain: number } | null>(null)
  const [flight, setFlight] = useState<Flight | null>(null)
  const [progress, setProgress] = useState(0)
  const [missAt, setMissAt] = useState<Point | null>(() => (demoMiss ? { x: 420, y: 176 } : null))
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), [])
  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms))

  const latest = useRef({ onMiss, onCatch })
  useEffect(() => {
    latest.current = { onMiss, onCatch }
  })

  const ready = !answered && !flight && !missAt

  const land = useCallback((f: Flight) => {
    setFlight(null)
    if (f.result.kind === 'hit') {
      latest.current.onCatch(f.result.index)
      return
    }
    const p = landingPoint(f.t)
    // Where it landed, kept inside the water so it can be seen.
    setMissAt({ x: Math.min(VIEW.w - 40, Math.max(40, p.x)), y: Math.min(VIEW.h - 60, Math.max(70, p.y)) })
    latest.current.onMiss()
    later(WHIFF_MS, () => setMissAt(null))
     
  }, [])

  const launch = useCallback(
    (t: Throw) => {
      const f: Flight = { t, result: castCatch(t, fish), start: performance.now() }
      setProgress(0)
      setFlight(f)
      if (calm) later(CALM_PATH_MS, () => land(f))
    },
     
    [fish, calm, land],
  )

  // The flight, one frame at a time.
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
      castAt: (index: number) => {
        const f = fish[index]
        if (ready && f && !f.out) launch(throwAt(fishTarget(f)))
      },
    }),
    [ready, fish, launch],
  )

  useEffect(() => {
    if (focusFirst) firstFish.current?.focus({ preventScroll: true })
  }, [focusFirst])

  const toDesign = (e: ReactPointerEvent): Point => {
    const r = boxRef.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) * VIEW.w) / r.width, y: ((e.clientY - r.top) * VIEW.h) / r.height }
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!ready || drag || !boxRef.current) return
    // A pull can start anywhere on the water. Short screens: the down-pull counts more, so a
    // full pull always fits between the finger and the screen's bottom edge (see Tumbang Lata).
    const p = toDesign(e)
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
    const dy = p.y - drag.start.y
    setDrag({ ...drag, pull: { x: p.x - drag.start.x, y: dy > 0 ? dy * drag.gain : dy } })
  }
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag || e.pointerId !== drag.id) return
    setDrag(null)
    const t = throwFromPull(drag.pull)
    if (t) launch(autoAimFish(t, fish, misses))
  }
  const onPointerCancel = () => setDrag(null)

  const aim = drag ? throwFromPull(drag.pull) : null
  const aimed = aim ? autoAimFish(aim, fish, misses) : null
  const aimCatch = aimed ? castCatch(aimed, fish) : null

  // ---------- Drawing ----------
  const pickedIndex = answered ? q.choices.indexOf(q.picked!) : -1
  const rightIndex = q.choices.findIndex((choice) => isRight(q.card, choice))
  const pickedRight = answered && pickedIndex === rightIndex
  const picked = pickedIndex >= 0 ? fish[pickedIndex] : undefined

  // The float: at rest (pulled back while dragging), in the air, bobbing where it missed, or gone (a fish bit).
  let float: Point | null
  if (flight && !calm) float = pointAt(flight.t, progress * FLIGHT_S)
  else if (flight && calm) float = landingPoint(flight.t)
  else if (missAt) float = missAt
  else if (answered) float = null
  else {
    const pull = drag ? clampPull(drag.pull) : { x: 0, y: 0 }
    const back = FLOAT_BACK / MAX_PULL
    float = { x: ORIGIN.x + pull.x * back, y: ORIGIN.y + pull.y * back }
  }

  // Reeling in: the right fish hangs from the bent pole. A wrong fish bites, the pole bends toward it, and it wiggles free.
  // The fish's mouth: hanging (turned 60° head up) or still in the water.
  const mouth = (f: FishSpot, at: Point, hanging: boolean): Point =>
    hanging ? { x: at.x - f.face * 0.5 * f.hw, y: at.y - 0.866 * f.hw } : { x: at.x - f.face * f.hw * 0.92, y: at.y + 6 }
  let tip = POLE_TIP
  let bend: Point | undefined
  let lineTo: Point | null = float ? { x: float.x, y: float.y - 14 } : null
  if (answered && picked) {
    tip = REEL_TIP
    bend = REEL_BEND
    lineTo = pickedRight ? mouth(picked, HANG, true) : mouth(picked, picked, false)
  }

  const tagSize = Math.max(19, minText)
  const pathOf = (points: Point[]) => points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')

  return (
    <div className={styles.board} style={{ width: w, height: h }}>
      <div className={styles.card} data-short={short || undefined} data-long-prompt={isLongPrompt(q.card.prompt) ? '1' : undefined}>
        <div className={styles.head}>
          <span className={styles.num} aria-hidden="true">
            {number}
          </span>
          <span className={styles.ask}>Catch the fish that matches</span>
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
            {/* The aim line (behind the fish, so it never covers an answer). */}
            {aimed && <Dots d={pathOf(arcPoints(aimed))} />}
            {aimed && aimCatch?.kind === 'whiff' && <AimRing p={landingPoint(aimed)} />}
            {flight && calm && <Dots d={pathOf(arcPoints(flight.t))} />}

            {picked && <Splash x={picked.x} y={picked.y + picked.ry * 0.6} />}

            {/* The pole behind the fish, so a fish (and its answer) is never covered by it. */}
            <Pole tip={tip} bend={bend} lineTo={lineTo} />

            {/* The fish that bit is drawn last (on top of the others). */}
            {[...fish].sort((a, b) => Number(a.index === pickedIndex) - Number(b.index === pickedIndex)).map((f) => {
              const i = f.index
              const isPicked = i === pickedIndex
              const caught = isPicked && pickedRight
              const at = caught ? HANG : f
              const tilt = caught ? (f.face === 1 ? 60 : -60) : 0
              const aiming = aimCatch?.kind === 'hit' && aimCatch.index === i
              return (
                <g
                  key={q.choices[i]}
                  className={styles.fishSpot}
                  style={{ transform: `translate(${at.x}px, ${at.y}px)`, transition: calm ? 'none' : undefined }}
                >
                  {/* The right fish caught: the others swim off to the sides and fade, so the catch never overlaps them. */}
                  <g className={f.out ? styles.swimAway : pickedRight && !isPicked ? (f.x < VIEW.w / 2 ? styles.scatterLeft : styles.scatterRight) : !answered && !calm ? styles[`swim${i}`] : undefined}>
                    {aiming && <ellipse rx={f.hw + TAIL / 2 + 22} ry={f.ry + 24} fill="none" stroke={c('game-letter-a')} strokeWidth="5" strokeDasharray="10 9" />}
                    {answered && i === rightIndex && !pickedRight && <ellipse rx={f.hw + TAIL / 2 + 22} ry={f.ry + 24} fill="none" stroke={c('game-right')} strokeWidth="6" />}
                    <g className={isPicked && !pickedRight && !calm ? styles.wiggle : undefined}>
                      <Fish spot={f} letter={i} lines={fit.lines[i]} size={fit.size} letterSize={Math.max(19, minText)} tilt={tilt} />
                    </g>
                  </g>
                </g>
              )
            })}

            {/* Tags above the fish: the right one after a wrong catch, the wrong catch, and the one the buddy sent away. */}
            {fish.map((f, i) => {
              // Top row: above the fish. Bottom row: below it (above would cover the top row).
              const y = f.y > ROW_Y[1] - 40 ? Math.min(VIEW.h - 22, f.y + f.ry + 30) : Math.max(22, f.y - f.ry - 44)
              if (f.out) return <Tag key={i} x={f.x - 40} y={y} text="Not this one" tone="help" size={tagSize} />
              if (!answered || pickedRight) return null
              if (i === rightIndex) return <Tag key={i} x={f.x} y={y} text="Right answer" tone="right" size={tagSize} />
              if (i === pickedIndex) return <Tag key={i} x={f.x} y={y} text="Not this one" tone="wrong" size={tagSize} />
              return null
            })}

            {float && <Float x={float.x} y={float.y} />}
            {missAt && <Ripples x={missAt.x} y={missAt.y + 14} calm={calm} />}
            {pickedRight && picked && <Huli x={VIEW.w - 90} y={52} />}
            {missAt && <Pill x={ORIGIN.x} y={ORIGIN.y + 8} text="Plop! No fish there. Cast again!" size={tagSize * 1.12} />}
          </svg>

          {/* The fish as buttons, for the keyboard and screen readers (taps go through to the cast). */}
          <div className={styles.fishButtons} role="group" aria-label="Fish: cast at the right answer">
            {fish.map((f, i) => {
              const choice = q.choices[i]
              const isAnswer = i === rightIndex
              const isPicked = i === pickedIndex
              return (
                <button
                  key={choice}
                  ref={i === 0 ? firstFish : undefined}
                  type="button"
                  className={styles.fishButton}
                  style={{ left: (f.x - f.hw - TAIL / 2) * k, top: (f.y - f.ry - 18) * k, width: (f.hw * 2 + TAIL) * k, height: (f.ry * 2 + 30) * k }}
                  disabled={answered || f.out}
                  aria-label={`${LETTERS[i]}: ${choice}${f.out ? `, not this one (${buddyName} helped)` : ''}${answered && isAnswer ? ', right answer' : ''}${answered && isPicked && !isAnswer ? ', your catch, not right' : ''}`}
                  onClick={() => {
                    if (ready && !f.out) launch(throwAt(fishTarget(f)))
                  }}
                />
              )
            })}
          </div>
        </div>
      </div>
      <p className="visually-hidden" aria-live="polite">
        {missAt ? 'No fish there. Cast again.' : ''}
      </p>
    </div>
  )
}

/** The dotted aim line: orange dots with a thin cream core (the same as Tumbang Lata's). */
function Dots({ d }: { d: string }) {
  return (
    <g>
      <path d={d} stroke={c('game-letter-a')} strokeWidth="8" strokeDasharray="2 18" strokeLinecap="round" fill="none" />
      <path d={d} stroke={c('input-bg')} strokeWidth="3" strokeDasharray="2 18" strokeLinecap="round" fill="none" opacity="0.85" />
    </g>
  )
}

/** Where the hook will land in open water (no fish there). */
function AimRing({ p }: { p: Point }) {
  return <ellipse cx={p.x} cy={p.y} rx="22" ry="9" fill="none" stroke={c('game-letter-a')} strokeWidth="4" />
}

/** One fish, its middle at 0,0: the answer on a plate on its side, its letter on the back fin. */
function Fish({ spot, letter, lines, size, letterSize, tilt }: { spot: FishSpot; letter: number; lines: string[]; size: number; letterSize: number; tilt: number }) {
  const { hw, ry, face } = spot
  const body = c(BODY[letter])
  const fin = c(FIN[letter])
  const plateW = hw * 2 - PLATE_PAD + 16
  const lineH = size * LINE_H
  const plateH = Math.max(44, lines.length * lineH + PLATE_Y_PAD * 2)
  const shift = face * 10
  const firstY = -((lines.length - 1) * lineH) / 2 + size * 0.36
  return (
    <g>
      {/* The body (head on the left, mirrored for face -1), turned when it hangs from the line. */}
      <g transform={`rotate(${tilt}) scale(${face} 1)`} strokeLinejoin="round">
        <path d={`M${hw - 10} 0 L${hw + TAIL} ${-ry * 0.8} Q${hw + TAIL - 11} 0 ${hw + TAIL} ${ry * 0.8} Z`} fill={fin} stroke={INK} strokeWidth="3" />
        <path d={`M${-hw * 0.25} ${-ry + 3} Q${hw * 0.1} ${-ry - 21} ${hw * 0.5} ${-ry + 5} Z`} fill={fin} stroke={INK} strokeWidth="3" />
        <path d={`M${-hw * 0.1} ${ry - 5} Q${hw * 0.1} ${ry + 13} ${hw * 0.35} ${ry - 7} Z`} fill={fin} stroke={INK} strokeWidth="3" />
        <ellipse rx={hw} ry={ry} fill={body} stroke={INK} strokeWidth="3" />
        <ellipse cx={-hw + 26} cy="-8" rx="7" ry="8" fill={INK} />
        <circle cx={-hw + 24} cy="-11" r="2.4" fill="#FFFFFF" />
        <path d={`M${-hw + 8} 10 q6 5 12 0`} stroke={INK} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <ellipse cx={-hw + 40} cy="8" rx="7" ry="4" fill={c('pond-cheek')} opacity="0.75" />
      </g>
      {/* The label and the letter stay level, so they are easy to read even while it hangs. */}
      <rect x={-plateW / 2 + shift} y={-plateH / 2} width={plateW} height={plateH} rx="13" fill={c('input-bg')} stroke={INK} strokeWidth="2.5" />
      <text textAnchor="middle" fill={c('text')} style={{ font: `600 ${size}px var(--font-display)` }}>
        {lines.map((line, i) => (
          <tspan key={i} x={shift} y={firstY + i * lineH}>
            {line}
          </tspan>
        ))}
      </text>
      <g transform={`translate(${face * hw * 0.12} ${-ry - 15})`}>
        <circle r={Math.max(15, letterSize * 0.8)} fill={body} stroke="#FFFFFF" strokeWidth="3" />
        <text y={letterSize * 0.35} textAnchor="middle" fill="#FFFFFF" style={{ font: `700 ${letterSize}px var(--font-display)` }}>
          {LETTERS[letter]}
        </text>
      </g>
    </g>
  )
}

/** The bamboo pole from the dock, and its line down to the float (or to the fish that bit). */
function Pole({ tip, bend, lineTo }: { tip: Point; bend?: Point; lineTo: Point | null }) {
  const B = POLE_FOOT
  const C = bend ?? { x: (B.x + tip.x) / 2, y: (B.y + tip.y) / 2 }
  const d = `M${B.x} ${B.y} Q${C.x} ${C.y} ${tip.x} ${tip.y}`
  const at = (t: number) => ({
    x: (1 - t) ** 2 * B.x + 2 * (1 - t) * t * C.x + t * t * tip.x,
    y: (1 - t) ** 2 * B.y + 2 * (1 - t) * t * C.y + t * t * tip.y,
  })
  return (
    <g>
      {lineTo && <path d={`M${tip.x} ${tip.y} L${lineTo.x} ${lineTo.y}`} stroke={c('pond-line')} strokeWidth="2" fill="none" />}
      <path d={d} stroke={c('pond-pole')} strokeWidth="13" strokeLinecap="round" fill="none" />
      <path d={d} stroke={c('pond-pole-light')} strokeWidth="5" strokeLinecap="round" fill="none" />
      {[0.35, 0.6, 0.82].map((t) => {
        const p = at(t)
        return <circle key={t} cx={p.x} cy={p.y} r="7" fill={c('pond-pole-node')} />
      })}
    </g>
  )
}

/** The red-and-white float with its hook. */
function Float({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 13 v16 q0 9 -8 6" stroke={c('pond-line')} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <circle r="14" fill="#FFFFFF" stroke={INK} strokeWidth="3" />
      <path d="M-14 0 a14 14 0 0 1 28 0 Z" fill={c('pond-float')} stroke={INK} strokeWidth="3" />
      <rect x="-2.5" y="-24" width="5" height="11" rx="2" fill={INK} />
    </g>
  )
}

function Ripples({ x, y, calm }: { x: number; y: number; calm: boolean }) {
  return (
    <g fill="none" stroke={c('pond-splash')} strokeWidth="3.5" className={calm ? undefined : styles.ripples}>
      {[0, 1, 2].map((k) => (
        <ellipse key={k} cx={x} cy={y} rx={24 + k * 22} ry={8 + k * 7} opacity={1 - k * 0.28} />
      ))}
    </g>
  )
}

/** Water drops where a fish came out. */
function Splash({ x, y }: { x: number; y: number }) {
  const drops = [
    [-40, -30, 9],
    [-18, -52, 7],
    [10, -60, 10],
    [36, -40, 8],
    [52, -16, 6],
    [-56, -8, 6],
  ]
  return (
    <g fill={c('pond-splash')} stroke={c('pond-splash-edge')} strokeWidth="2" className={styles.splash}>
      {drops.map(([dx, dy, r], k) => (
        <circle key={k} cx={x + dx} cy={y + dy} r={r} />
      ))}
      <ellipse cx={x} cy={y + 6} rx="46" ry="12" fill="none" stroke={c('pond-splash')} strokeWidth="3.5" />
    </g>
  )
}

/** The "Huli!" burst when the right fish is caught. */
function Huli({ x, y }: { x: number; y: number }) {
  const pts = Array.from({ length: 18 }, (_, k) => {
    const a = (k / 18) * Math.PI * 2
    const r = k % 2 ? 34 : 50
    return `${(Math.cos(a) * r * 1.5).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`
  }).join(' ')
  return (
    <g transform={`translate(${Math.min(VIEW.w - 70, x)} ${y})`} className={styles.huli}>
      <polygon points={pts} fill={c('lata-burst')} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <text y="10" textAnchor="middle" fill={c('lata-burst-text')} transform="rotate(-6)" style={{ font: '700 28px var(--font-display)' }}>
        Huli!
      </text>
    </g>
  )
}

/** A pill above a fish: "Right answer" (green), "Not this one" (coral, or cream when the buddy sent it away). */
function Tag({ x, y, text, tone, size }: { x: number; y: number; text: string; tone: 'right' | 'wrong' | 'help'; size: number }) {
  const fill = tone === 'right' ? c('game-right-pill') : tone === 'wrong' ? c('game-wrong') : c('input-bg')
  const color = tone === 'help' ? c('text') : '#FFFFFF'
  const scale = size / 19
  const width = (text.length * 11 + 34) * scale
  const cx = Math.min(VIEW.w - 4 - width / 2, Math.max(4 + width / 2, x))
  return (
    <g transform={`translate(${cx} ${y})`}>
      <rect x={-width / 2} y={-18 * scale} width={width} height={36 * scale} rx={18 * scale} fill={fill} stroke={INK} strokeWidth="3" />
      <text x="0" y={7 * scale} textAnchor="middle" fill={color} style={{ font: `600 ${size}px var(--font-display)` }}>
        {text}
      </text>
    </g>
  )
}

/** The cream "Plop! No fish there." pill. */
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
