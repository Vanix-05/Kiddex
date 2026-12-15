import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type Ref } from 'react'
import { PawPrint } from 'lucide-react'
import { isLongPrompt } from '../longText'
import { isRight, wasHelped, type QuizQuestion } from '../quiz-show/quizRound'
import { estimate, fitLabels, labelHeight, LINE_H, type Measure } from '../tumbang-lata/canLabel'
import lata from '../tumbang-lata/LataBoard.module.css'
import {
  ARCH_TOP,
  clampX,
  HOME_Y,
  JEEP,
  LANE_W,
  laneUnder,
  laneX,
  LANES,
  MIDDLE,
  nearestLane,
  openLanes,
  PASS_DOWN,
  ROAD_X,
  SIGN_W,
  stepLane,
  VIEW,
} from './road'
import styles from './RoadBoard.module.css'

/**
 * Jeepney's board: the question card on top and the play area below it (an SVG,
 * viewBox 796x400, bottom-centered): a 4-lane road seen from above, one bamboo
 * fiesta arch over each lane with an answer sign (A to D, left to right), and the
 * jeepney. The arches come down the road and wait (no timer). The Student steers
 * (drag the jeepney, tap a lane, or the keys), then presses GO!: the jeepney drives
 * through the arch of its lane, and that arch's answer is the answer.
 * Each lane is also a real <button> (laid over the SVG) for the keyboard and
 * screen readers; GO! is a real button.
 */

const LETTERS = ['A', 'B', 'C', 'D'] as const
const LETTER_COLORS = ['game-letter-a', 'game-letter-b', 'game-letter-c', 'game-letter-d']
const c = (name: string) => `var(--color-${name})`
const INK = c('card-border')

/** Text in the drawing is never smaller than this on screen. */
const MIN_SCREEN_PX = 14
/** The arches come down the road this long when a question starts. */
const ARRIVE_MS = 1000
/** GO!: the drive through the arch. */
const DRIVE_MS = 900
/** A drag starts after the finger moves this far (screen px); less is a tap. */
const DRAG_PX = 6
/** The sign's text is its width minus this. */
const SIGN_PAD = 18
/** The sign is its text's height plus this. */
const SIGN_ROOM = 22
/** Room under a sign for the arch's banderitas. */
const FLAGS_H = 18
/** The jeepney leans this much while it changes lanes. */
const TILT = 9
/** The jeepney's ride from its waiting spot to just past the arches. */
const JEEP_UP = PASS_DOWN

/** Measures text in the display font (canvas), a little wide to be safe; the estimate in tests. */
function fontMeasure(): Measure {
  const ctx = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  if (!ctx) return estimate
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim() || 'sans-serif'
  return (text, size) => {
    ctx.font = `600 ${size}px ${family}`
    return ctx.measureText(text).width * 1.02
  }
}

const easeOut = (t: number) => 1 - (1 - t) ** 3
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

/** Runs fn(0…1) every frame for ms, then calls done. Returns a stop function. */
function animate(ms: number, fn: (t: number) => void, done?: () => void) {
  const start = performance.now()
  let id = 0
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / ms)
    fn(t)
    if (t < 1) id = requestAnimationFrame(step)
    else done?.()
  }
  id = requestAnimationFrame(step)
  return () => cancelAnimationFrame(id)
}

export interface RoadHandle {
  /** Steer into lane i (keys 1–4 / A–D). */
  steer: (lane: number) => void
  /** One lane left (-1) or right (+1) (arrow keys). */
  step: (dir: -1 | 1) => void
  /** GO! (Up arrow / Space). */
  go: () => void
}

interface RoadBoardProps {
  q: QuizQuestion
  number: number
  teacher: string
  subject: string
  buddyName: string
  w: number
  h: number
  short: boolean
  calm: boolean
  /** The stage's scale (design px → screen px), to keep text 14px or more on screen. */
  scale: number
  /** A later question (not the one the game opened on): keyboard focus moves to GO!'s lane buttons. */
  focusFirst?: boolean
  /** The jeepney drove through lane i's arch: its answer is the answer for this question. */
  onPick: (index: number) => void
  handle?: Ref<RoadHandle>
}

export function RoadBoard(props: RoadBoardProps) {
  const { q, number, teacher, subject, buddyName, w, h, short, calm, scale, focusFirst, onPick, handle } = props
  const answered = q.picked !== null
  const playRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const firstLane = useRef<HTMLButtonElement>(null)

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

  // One text size for every sign; all signs as tall as the tallest.
  const fit = useMemo(() => fitLabels(q.choices, SIGN_W - SIGN_PAD, 200, 24, Math.min(minText, 24), measure), [q.choices, minText, measure])
  const signH = Math.ceil(labelHeight(fit)) + SIGN_ROOM
  const open = useMemo(() => openLanes(q.choices, q.removed), [q.choices, q.removed])

  const pickedIndex = answered ? q.choices.indexOf(q.picked!) : -1
  const rightIndex = q.choices.findIndex((ch) => isRight(q.card, ch))
  const pickedRight = answered && q.right === true

  // ---------- Motion: the arches arrive, the drive through ----------
  const [arrive, setArrive] = useState(() => (calm || answered ? 1 : 0))
  const [drive, setDrive] = useState(() => (answered ? 1 : 0))
  const [driving, setDriving] = useState(false)
  const stops = useRef<(() => void)[]>([])
  useEffect(() => () => stops.current.forEach((s) => s()), [])

  useEffect(() => {
    if (arrive >= 1) return
    stops.current.push(animate(ARRIVE_MS, (t) => setArrive(easeOut(t))))
    // Once, when the question appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const arrived = arrive >= 1

  // ---------- Steering ----------
  const [rawX, setX] = useState(() => (answered ? laneX(pickedIndex) : MIDDLE))
  const [rawLane, setLane] = useState<number | null>(() => (answered ? pickedIndex : null))
  // Buddy Help put cones in the jeepney's lane: it goes back to the middle.
  const closedUnder = !answered && rawLane !== null && !open[rawLane]
  const lane = closedUnder ? null : rawLane
  const x = closedUnder ? MIDDLE : rawX
  const [tilt, setTilt] = useState(0)
  const [dragging, setDragging] = useState(false)
  const tiltTimer = useRef(0)
  useEffect(() => () => window.clearTimeout(tiltTimer.current), [])

  const canSteer = !answered && !driving

  const settle = useCallback(
    (next: number | null, from: number) => {
      const to = next === null ? MIDDLE : laneX(next)
      setLane(next)
      setX(to)
      if (to !== from && !calm) {
        setTilt(to > from ? TILT : -TILT)
        window.clearTimeout(tiltTimer.current)
        tiltTimer.current = window.setTimeout(() => setTilt(0), 260)
      }
    },
    [calm],
  )


  const steer = useCallback(
    (i: number) => {
      if (!canSteer || i < 0 || i >= LANES || !open[i]) return
      settle(i, x)
    },
    [canSteer, open, settle, x],
  )

  const go = useCallback(() => {
    if (!canSteer || !arrived || lane === null || !open[lane]) return
    const picked = lane
    setDriving(true)
    if (calm) {
      setDrive(1)
      setDriving(false)
      onPick(picked)
      return
    }
    stops.current.push(
      animate(
        DRIVE_MS,
        (t) => setDrive(easeInOut(t)),
        () => {
          setDriving(false)
          onPick(picked)
        },
      ),
    )
  }, [canSteer, arrived, lane, open, calm, onPick])

  useImperativeHandle(handle, () => ({ steer, step: (dir) => canSteer && settle(stepLane(lane, dir, open), x), go }), [steer, canSteer, settle, lane, open, x, go])

  // A later question: keyboard focus starts on lane A's button.
  useEffect(() => {
    if (focusFirst) firstLane.current?.focus({ preventScroll: true })
  }, [focusFirst])

  // Drag the jeepney sideways (anywhere on the play area), or tap a lane.
  const press = useRef<{ id: number; px: number; x: number; moved: boolean } | null>(null)
  const toUnits = (screenPx: number) => screenPx / Math.max(0.01, k * scale)
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!canSteer || press.current || (e.target instanceof HTMLElement && e.target.closest('button'))) return
    press.current = { id: e.pointerId, px: e.clientX, x, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = press.current
    if (!p || p.id !== e.pointerId) return
    const dx = e.clientX - p.px
    if (!p.moved && Math.abs(dx) < DRAG_PX) return
    p.moved = true
    setDragging(true)
    const nx = clampX(p.x + toUnits(dx))
    if (!calm) setTilt(nx > x + 0.5 ? TILT : nx < x - 0.5 ? -TILT : tilt)
    setX(nx)
  }
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = press.current
    if (!p || p.id !== e.pointerId) return
    press.current = null
    setDragging(false)
    if (p.moved) {
      settle(nearestLane(x, open), x)
      return
    }
    // A tap: steer into the lane under the finger.
    const box = boxRef.current?.getBoundingClientRect()
    if (!box) return
    const ux = ((e.clientX - box.left) / box.width) * VIEW.w
    const tapped = laneUnder(ux)
    if (tapped !== null) steer(tapped)
  }
  const onPointerCancel = () => {
    if (!press.current) return
    press.current = null
    setDragging(false)
    settle(nearestLane(x, open), x)
  }

  // ---------- Where everything is ----------
  const restTop = ARCH_TOP
  const archTop = restTop - (1 - arrive) * (restTop + signH + FLAGS_H + 30) + drive * PASS_DOWN
  const jeepY = HOME_Y - drive * JEEP_UP
  // The road scrolls as the arches come (and as the jeepney drives).
  const scroll = (arrive * 160 + drive * PASS_DOWN) % 120

  const tagSize = Math.max(18, minText)
  const tagY = Math.min(VIEW.h - tagSize - 6, archTop + signH + FLAGS_H + tagSize + 8)
  const pillY = archTop + signH + FLAGS_H + tagSize + 8
  const conesY = restTop + signH + FLAGS_H + 22 + drive * PASS_DOWN

  const ready = canSteer && arrived
  const goOn = ready && lane !== null && open[lane]

  return (
    <div className={lata.board} style={{ width: w, height: h }}>
      <div className={lata.card} data-short={short || undefined} data-long-prompt={isLongPrompt(q.card.prompt) ? '1' : undefined}>
        <div className={lata.head}>
          <span className={`${lata.num} ${styles.num}`} aria-hidden="true">
            {number}
          </span>
          <span className={lata.ask}>Drive through the right answer</span>
          {wasHelped(q) && (
            <span className={lata.helped}>
              <PawPrint size={14} strokeWidth={2.6} fill="currentColor" aria-hidden="true" /> {buddyName} helped
            </span>
          )}
          <span className={lata.from}>
            From {teacher} · {subject}
          </span>
        </div>
        <h1 className={lata.prompt}>{q.card.prompt}</h1>
      </div>

      <div
        ref={playRef}
        className={`${lata.play} ${styles.play}`}
        data-dragging={dragging ? '' : undefined}
        data-steer={canSteer ? '' : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onPointerCancel}
      >
        <div ref={boxRef} className={lata.box} style={{ width: VIEW.w * k, height: VIEW.h * k }}>
          <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} preserveAspectRatio="xMidYMax meet" className={styles.svg} aria-hidden="true">
            <defs>
              <clipPath id="jeepney-road">
                <rect width={VIEW.w} height={VIEW.h} rx="24" />
              </clipPath>
            </defs>
            <g clipPath="url(#jeepney-road)">
              <Road scroll={scroll} />

              {/* Cones in a lane the buddy closed (and in an empty fourth lane). */}
              {open.map((isOpen, i) => (isOpen ? null : <Cones key={i} x={laneX(i)} y={conesY} />))}

              {/* The arches */}
              {q.choices.map((choice, i) => {
                const closed = choice === q.removed
                const isPicked = i === pickedIndex
                const state =
                  answered && isPicked && pickedRight ? 'right' : answered && isPicked ? 'wrong' : answered && i === rightIndex ? 'ring' : closed ? 'closed' : undefined
                return (
                  <Arch
                    key={choice}
                    x={laneX(i)}
                    top={archTop}
                    h={signH}
                    letter={i}
                    lines={fit.lines[i]}
                    size={fit.size}
                    letterSize={Math.max(19, minText * 0.95)}
                    state={state}
                    calm={calm}
                  />
                )
              })}

              {/* The jeepney */}
              <g
                className={styles.jeepMove}
                data-still={dragging || driving || calm ? '' : undefined}
                style={{ transform: `translate(${x}px, ${jeepY}px)` }}
              >
                <g className={styles.jeepTilt} data-still={calm ? '' : undefined} style={{ transform: `rotate(${tilt}deg)` }}>
                  <Jeep fast={driving} />
                </g>
              </g>
            </g>

            {/* The tags under the arches */}
            {!answered && q.removed && open.some((o, i) => !o && q.choices[i] === q.removed) && (
              <Tag x={laneX(q.choices.indexOf(q.removed))} y={Math.min(VIEW.h - 26, conesY + 44)} text="Not this one" tone="help" size={tagSize} />
            )}
            {answered && !pickedRight && rightIndex >= 0 && (
              <>
                <Tag x={laneX(rightIndex)} y={tagY} text="Right answer" tone="right" size={tagSize} />
                <Tag x={laneX(pickedIndex)} y={tagY} text="Not this one" tone="wrong" size={tagSize} />
              </>
            )}
            {pickedRight && <Beep x={pickedIndex >= 2 ? laneX(0) + 20 : laneX(3) - 20} y={Math.max(70, jeepY - 10)} calm={calm} />}
            {!answered && !arrived && <Pill x={MIDDLE} y={Math.max(pillY, 90)} text="Slow down…" size={tagSize} />}
          </svg>

          {/* The lanes as buttons, for the keyboard and screen readers (taps go through to the road). */}
          <div className={styles.lanes} role="group" aria-label="Lanes: steer into the right answer, then press GO">
            {Array.from({ length: LANES }, (_, i) => {
              const choice = q.choices[i]
              if (choice === undefined) return null
              const closed = !open[i]
              return (
                <button
                  key={choice}
                  ref={i === 0 ? firstLane : undefined}
                  type="button"
                  className={styles.laneButton}
                  style={{ left: (ROAD_X + LANE_W * i) * k, top: 0, width: LANE_W * k, height: VIEW.h * k }}
                  disabled={!canSteer || closed}
                  aria-pressed={lane === i}
                  aria-label={`Lane ${LETTERS[i]}: ${choice}${closed ? `, closed (${buddyName} helped)` : ''}${answered && i === rightIndex ? ', right answer' : ''}${answered && i === pickedIndex && i !== rightIndex ? ', your answer, not right' : ''}`}
                  onClick={() => steer(i)}
                />
              )
            })}
          </div>

          {/* GO! on the grass at the right */}
          <button
            type="button"
            className={styles.go}
            data-ready={goOn ? '' : undefined}
            style={{ left: (VIEW.w - 92) * k, top: (VIEW.h - 118) * k, width: 80 * k, height: 98 * k, fontSize: Math.max(22, minText * 1.1) * k }}
            disabled={!goOn}
            aria-label={lane === null ? 'GO: steer into a lane first' : `GO: drive through lane ${LETTERS[lane]}, ${q.choices[lane]}`}
            onClick={go}
          >
            <span className={styles.pedal} aria-hidden="true" />
            GO!
          </button>
        </div>
      </div>
      <p className="visually-hidden" aria-live="polite">
        {!answered && lane !== null ? `In lane ${LETTERS[lane]}: ${q.choices[lane]}. Press GO.` : ''}
      </p>
    </div>
  )
}

/** The road from above: grass and round trees on both sides, the shoulders, four lanes. */
function Road({ scroll }: { scroll: number }) {
  const trees: [number, number, number][] = [
    [34, 40, 28],
    [62, 170, 22],
    [30, 300, 28],
    [762, 100, 28],
    [736, 230, 22],
    [768, 360, 26],
  ]
  return (
    <g>
      <rect width={VIEW.w} height={VIEW.h} fill={c('road-grass')} />
      {trees.map(([tx, ty, r], i) => {
        const y = ((ty + scroll * 1.0 + 60) % (VIEW.h + 120)) - 60
        return (
          <g key={i}>
            <circle cx={tx + 4} cy={y + 5} r={r} fill="#000" opacity="0.1" />
            <circle cx={tx} cy={y} r={r} fill={c('road-tree')} />
            <circle cx={tx - r * 0.3} cy={y - r * 0.3} r={r * 0.55} fill={c('road-tree-light')} />
          </g>
        )
      })}
      <rect x={ROAD_X - 14} width={LANE_W * LANES + 28} height={VIEW.h} fill={c('road-shoulder')} />
      <rect x={ROAD_X} width={LANE_W * LANES} height={VIEW.h} fill={c('road-asphalt')} />
      <path d={`M${ROAD_X + 4} 0 V${VIEW.h} M${ROAD_X + LANE_W * LANES - 4} 0 V${VIEW.h}`} stroke={c('road-line')} strokeWidth="5" />
      {[1, 2, 3].map((l) => (
        <g key={l}>
          {Array.from({ length: 5 }, (_, d) => (
            <rect key={d} x={ROAD_X + LANE_W * l - 3} y={d * 120 - 120 + scroll} width="6" height="56" rx="3" fill={c('road-line')} />
          ))}
        </g>
      ))}
    </g>
  )
}

type ArchState = 'right' | 'wrong' | 'ring' | 'closed'

/** A bamboo fiesta arch over one lane: two posts, banderitas, and the answer sign. */
function Arch(props: { x: number; top: number; h: number; letter: number; lines: string[]; size: number; letterSize: number; state?: ArchState; calm: boolean }) {
  const { x, top, h, letter, lines, size, letterSize, state, calm } = props
  const w = SIGN_W
  const y = top + h / 2
  const lineH = size * LINE_H
  const color = c(LETTER_COLORS[letter])
  const ring = state === 'ring' || state === 'right'
  return (
    <g opacity={state === 'closed' ? 0.42 : 1}>
      <circle cx={x - w / 2 + 6} cy={top + h + 8} r="7" fill={c('road-bamboo')} stroke={INK} strokeWidth="2" />
      <circle cx={x + w / 2 - 6} cy={top + h + 8} r="7" fill={c('road-bamboo')} stroke={INK} strokeWidth="2" />
      {[-0.3, -0.1, 0.1, 0.3].map((t, k) => (
        <path key={k} d={`M${x + t * w - 8} ${top + h + 3} l16 0 l-8 ${FLAGS_H - 4} Z`} fill={c(LETTER_COLORS[(letter + k) % 4])} opacity="0.9" />
      ))}
      <g className={state === 'wrong' && !calm ? styles.shake : undefined}>
        {ring && (
          <rect
            x={x - w / 2 - 8}
            y={top - 8}
            width={w + 16}
            height={h + 16}
            rx="18"
            fill="none"
            stroke={c('game-right')}
            strokeWidth="5"
            strokeDasharray={state === 'ring' ? '11 8' : undefined}
          />
        )}
        <rect x={x - w / 2} y={top} width={w} height={h} rx="13" fill={state === 'right' ? c('game-right-bg') : c('input-bg')} stroke={color} strokeWidth="5" />
        <rect x={x - w / 2} y={top} width={w} height={h} rx="13" fill="none" stroke={INK} strokeWidth="2" />
        <text textAnchor="middle" fill={INK} style={{ font: `600 ${size}px var(--font-display)` }}>
          {lines.map((l, i) => (
            <tspan key={i} x={x} y={y - ((lines.length - 1) * lineH) / 2 + i * lineH + size * 0.36}>
              {l}
            </tspan>
          ))}
        </text>
        <g transform={`translate(${x - w / 2 + 6} ${top - 2})`}>
          <circle r={letterSize * 0.75} fill={color} stroke="#fff" strokeWidth="3" />
          <text y={letterSize * 0.35} textAnchor="middle" fill="#fff" style={{ font: `700 ${letterSize}px var(--font-display)` }}>
            {LETTERS[letter]}
          </text>
        </g>
      </g>
    </g>
  )
}

function Cones({ x, y }: { x: number; y: number }) {
  return (
    <g>
      {[-44, 0, 44].map((dx) => (
        <g key={dx} transform={`translate(${x + dx} ${y})`}>
          <circle r="15" fill={c('road-cone')} stroke={INK} strokeWidth="2.5" />
          <circle r="8" fill={c('input-bg')} />
          <circle r="3.5" fill={c('road-cone')} />
        </g>
      ))}
    </g>
  )
}

/** The jeepney from above, nose up, centered on (0, 0). */
function Jeep({ fast }: { fast: boolean }) {
  const s = JEEP.w / 88
  return (
    <g transform={`scale(${s})`} strokeLinejoin="round">
      {fast && (
        <g stroke={c('road-line')} strokeWidth="5" strokeLinecap="round" opacity="0.9">
          <path d="M-24 92 v26 M0 96 v36 M24 92 v26" />
        </g>
      )}
      <rect x="-40" y="-78" width="88" height="164" rx="18" fill="#000" opacity="0.14" />
      <path d="M-40 -40 h-10 M40 -40 h10" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <circle cx="-52" cy="-40" r="5" fill={c('jeep-chrome')} stroke={INK} strokeWidth="2" />
      <circle cx="52" cy="-40" r="5" fill={c('jeep-chrome')} stroke={INK} strokeWidth="2" />
      <path d="M-30 -48 V-70 Q-30 -82 -18 -82 H18 Q30 -82 30 -70 V-48 Z" fill={c('jeep-body')} stroke={INK} strokeWidth="3" />
      <path d="M-4 -74 q4 -8 8 0 l-2 10 h-4 Z" fill={c('jeep-chrome')} stroke={INK} strokeWidth="1.8" />
      <rect x="-30" y="-86" width="60" height="8" rx="4" fill={c('jeep-chrome')} stroke={INK} strokeWidth="2" />
      <path d="M-34 -48 H34 L30 -36 H-30 Z" fill={c('jeep-glass')} stroke={INK} strokeWidth="2.5" />
      <rect x="-38" y="-38" width="76" height="118" rx="12" fill={c('jeep-body')} stroke={INK} strokeWidth="3" />
      <rect x="-28" y="-30" width="56" height="102" rx="8" fill={c('jeep-roof')} stroke={INK} strokeWidth="2" />
      <path d="M-28 -6 H28 M-28 22 H28 M-28 50 H28" stroke={c('jeep-stripe')} strokeWidth="6" />
      <rect x="-20" y="-28" width="40" height="14" rx="4" fill={c('jeep-sign')} stroke={INK} strokeWidth="1.8" />
      <rect x="-26" y="80" width="52" height="8" rx="3" fill={c('jeep-chrome')} stroke={INK} strokeWidth="2" />
    </g>
  )
}

type TagTone = 'help' | 'right' | 'wrong'

/** A pill under an arch: "Right answer" (green), "Not this one" (cream), or the buddy's paw. */
function Tag({ x, y, text, tone, size }: { x: number; y: number; text: string; tone: TagTone; size: number }) {
  const s = size / 19
  const width = (text.length * 10.2 + (tone === 'help' ? 54 : 30)) * s
  const fill = tone === 'right' ? c('game-right-pill') : c('warn-bg')
  return (
    <g transform={`translate(${Math.max(width / 2 + 4, Math.min(VIEW.w - 96 - width / 2, x))} ${y})`}>
      <rect x={-width / 2} y={-18 * s} width={width} height={36 * s} rx={14 * s} fill={fill} stroke={tone === 'right' ? c('game-right-pill') : c('button-border')} strokeWidth="2.5" />
      {tone === 'help' && (
        <g transform={`translate(${-width / 2 + 22 * s} 0) scale(${s})`} fill={c('button-border')}>
          <circle cy="4" r="7" />
          <circle cx="-8" cy="-6" r="3.6" />
          <circle cx="0" cy="-10" r="3.6" />
          <circle cx="8" cy="-6" r="3.6" />
        </g>
      )}
      <text x={tone === 'help' ? 12 * s : 0} y={7 * s} textAnchor="middle" fill={tone === 'right' ? '#fff' : INK} style={{ font: `600 ${size}px var(--font-display)` }}>
        {text}
      </text>
    </g>
  )
}

function Pill({ x, y, text, size }: { x: number; y: number; text: string; size: number }) {
  const s = size / 19
  const width = (text.length * 10.2 + 30) * s
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-width / 2} y={-18 * s} width={width} height={36 * s} rx={14 * s} fill={c('warn-bg')} stroke={c('button-border')} strokeWidth="2.5" />
      <text y={7 * s} textAnchor="middle" fill={INK} style={{ font: `600 ${size}px var(--font-display)` }}>
        {text}
      </text>
    </g>
  )
}

/** "Beep beep!" in a yellow burst. */
function Beep({ x, y, calm }: { x: number; y: number; calm: boolean }) {
  const pts = Array.from({ length: 20 }, (_, k) => {
    const a = (k / 20) * Math.PI * 2
    const r = k % 2 ? 34 : 48
    return `${(Math.cos(a) * r * 1.6).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`
  }).join(' ')
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={calm ? undefined : styles.beep}>
        <polygon points={pts} fill={c('lata-burst')} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <text y="9" textAnchor="middle" fill={INK} style={{ font: '700 25px var(--font-display)' }}>
          Beep beep!
        </text>
      </g>
    </g>
  )
}
