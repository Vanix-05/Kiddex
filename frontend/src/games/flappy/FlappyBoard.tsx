import { Heart, PawPrint, Star } from 'lucide-react'
import {
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type Ref,
} from 'react'
import { Companion, type Emotion } from '../../companions/Companion'
import { followerOf } from '../../setup/customizeData'
import type { Player } from '../types'
import { isLongPrompt } from '../longText'
import type { QuizQuestion } from '../quiz-show/quizRound'
import {
  askQuestion,
  carryOf,
  closeGap,
  layoutOf,
  newFlight,
  pilot,
  ready,
  step,
  steerTo,
  STEP,
  tiltOf,
  wingAngle,
  type Carry,
  type Column,
  type Flight,
  type FlightEvent,
  type Layout,
  type Phase,
} from './flight'
import styles from './FlappyBoard.module.css'

const LETTERS = ['A', 'B', 'C', 'D'] as const
const LETTER_COLORS = ['game-letter-a', 'game-letter-b', 'game-letter-c', 'game-letter-d']
const c = (name: string) => `var(--color-${name})`

export type FlightMoment = 'cruise' | 'ready' | 'wall' | 'bonk' | 'splash' | 'wiped' | 'pick' | 'stuck'
export type { Carry }

export interface FlappyHandle {
  /** Enter / the Ready button: the answer wall comes after the next columns. */
  ready: () => void
  /** Keys 1–4: fly to that gap once the wall is next. */
  steerTo: (index: number) => void
}

export interface FlappyBoardProps {
  q: QuizQuestion
  number: number
  teacher: string
  subject: string
  player: Player
  w: number
  h: number
  short: boolean
  /** Phones and tablets: "Tap" in the hints. */
  touch: boolean
  calm: boolean
  paused: boolean
  carry: Carry | null
  onCarry: (carry: Carry) => void
  /** The buddy flew through an answer gap: that is the answer. */
  onChoose: (index: number) => void
  onMoment: (moment: FlightMoment) => void
  /** Dev states (no loop moves them). */
  demo?: 'question' | 'wall' | 'right' | 'wrong' | 'miss' | 'help'
  handle?: Ref<FlappyHandle>
}

/** An answer's font size on its sign: long answers get smaller (and may wrap to two lines). */
function labelSize(text: string, short: boolean): number {
  const n = [...text].length
  if (short) return n > 22 ? 10 : n > 14 ? 11.5 : 13
  return n > 26 ? 16 : n > 16 ? 19 : 23
}

const easeOut = (t: number) => 1 - (1 - t) * (1 - t)

/* ---------------- Scenery ---------------- */

function Palm({ x, y, s, lean = -8 }: { x: number; y: number; s: number; lean?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s}) rotate(${lean})`}>
      <path d="M0 0 Q-8 -90 6 -180" stroke={c('beach-trunk')} strokeWidth="14" fill="none" strokeLinecap="round" />
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <path
          key={n}
          d={`M6 -180 Q${-70 + n * 28} ${-230 + Math.abs(n - 2.5) * 14} ${-110 + n * 46} ${-170 + Math.abs(n - 2.5) * 22}`}
          stroke={c('beach-leaf')}
          strokeWidth="16"
          fill="none"
          strokeLinecap="round"
        />
      ))}
      <circle cx="0" cy="-172" r="9" fill={c('beach-coconut')} />
      <circle cx="14" cy="-170" r="9" fill={c('beach-coconut')} />
    </g>
  )
}

function Gull({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path className={styles.gullWing} d="M-40 -6 Q-20 -30 0 -4 Q20 -30 40 -6" stroke={c('text')} strokeWidth="5" fill={c('beach-gull')} strokeLinejoin="round" />
      <ellipse rx="16" ry="9" fill={c('beach-gull')} stroke={c('text')} strokeWidth="4" />
      <path d="M-24 1 l-8 2 l8 3 Z" fill={c('beach-gull-beak')} />
    </g>
  )
}

/** The sky, the far island, the sea and the beach. Clouds and waves drift (moved by the loop). */
const Scenery = memo(function Scenery({ L, cloudRef, waveRef }: { L: Layout; cloudRef: Ref<SVGGElement>; waveRef: Ref<SVGGElement> }) {
  const { w, h, sea, short, k } = L
  const horizon = sea - (short ? 112 : 250)
  const clouds = [
    [0.18, 0.3, 1],
    [0.46, 0.22, 1.3],
    [0.72, 0.36, 0.9],
    [0.93, 0.26, 1.1],
  ]
  const waves = Array.from({ length: 18 }, (_, n) => ({ x: ((n * 211) % w) + 0, y: horizon + 16 * k + ((n * 37) % Math.max(1, h - horizon - 24 * k)) }))
  return (
    <svg className={styles.layer} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="fb-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c('beach-sky-top')} />
          <stop offset="0.75" stopColor={c('beach-sky-mid')} />
          <stop offset="1" stopColor={c('beach-sky-low')} />
        </linearGradient>
        <linearGradient id="fb-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c('beach-sea-top')} />
          <stop offset="1" stopColor={c('beach-sea-low')} />
        </linearGradient>
      </defs>
      <rect width={w} height={h} fill="url(#fb-sky)" />
      <circle cx={w - (short ? 330 : 260)} cy={horizon - 70 * k} r={70 * k} fill={c('beach-sun')} opacity="0.95" />
      <g ref={cloudRef}>
        {[0, w].map((off) =>
          clouds.map(([fx, fy, s], n) => (
            <g key={`${off}-${n}`} transform={`translate(${off + fx * w} ${fy * h}) scale(${k * s})`} fill={c('beach-cloud')} opacity="0.9">
              <ellipse rx="60" ry="18" />
              <ellipse cx="-24" cy="-12" rx="28" ry="18" />
              <ellipse cx="20" cy="-18" rx="32" ry="22" />
            </g>
          )),
        )}
        {[0, w].map((off) => (
          <g key={off}>
            <Gull x={off + w * 0.6} y={horizon - 150 * k} s={0.45 * k} />
            <Gull x={off + w * 0.66} y={horizon - 120 * k} s={0.35 * k} />
          </g>
        ))}
      </g>
      <path d={`M${w * 0.55} ${horizon} q${90 * k} ${-46 * k} ${200 * k} 0 Z`} fill={c('beach-island')} />
      <Palm x={w * 0.55 + 110 * k} y={horizon - 18 * k} s={0.3 * k} />
      <rect x="0" y={horizon} width={w} height={h - horizon} fill="url(#fb-sea)" />
      <g ref={waveRef} stroke={c('beach-wave')} strokeWidth={3 * k} strokeLinecap="round" opacity="0.55" fill="none">
        {[0, w].map((off) =>
          waves.map((v, n) => <path key={`${off}-${n}`} d={`M${off + v.x} ${v.y} q${14 * k} ${-6 * k} ${28 * k} 0 t${28 * k} 0`} />),
        )}
      </g>
      <path d={`M0 ${sea - 40 * k} Q${short ? 60 : 300} ${sea - 70 * k} ${short ? 120 : 420} ${h} H0 Z`} fill={c('beach-sand')} />
      <Palm x={short ? 30 : 250} y={sea - 40 * k} s={k} lean={6} />
    </svg>
  )
})

/* ---------------- Bamboo ---------------- */

/** A bamboo pole (kawayan) from y0 to y1, with nodes. */
function Pole({ y0, y1, wd, k }: { y0: number; y1: number; wd: number; k: number }) {
  if (y1 - y0 < 2) return null
  const nodes: number[] = []
  for (let y = y0 + 40 * k; y < y1 - 10 * k; y += 70 * k) nodes.push(y)
  return (
    <g>
      <rect x={-wd / 2} y={y0} width={wd} height={y1 - y0} rx={wd * 0.3} fill={c('flappy-pole')} stroke={c('flappy-pole-edge')} strokeWidth={3 * k} />
      <rect x={-wd / 2 + wd * 0.18} y={y0 + 4 * k} width={wd * 0.16} height={Math.max(0, y1 - y0 - 8 * k)} rx={wd * 0.08} fill={c('flappy-pole-shine')} opacity="0.8" />
      {nodes.map((y) => (
        <line key={y} x1={-wd / 2} y1={y} x2={wd / 2} y2={y} stroke={c('flappy-pole-edge')} strokeWidth={3 * k} />
      ))}
    </g>
  )
}

/** Rope tied around a pole's open end (so it reads as bamboo, not a pipe). */
function Tie({ y, wd, k }: { y: number; wd: number; k: number }) {
  return <rect x={-wd / 2 - 3 * k} y={y - 5 * k} width={wd + 6 * k} height={10 * k} rx={4 * k} fill={c('flappy-tie')} stroke={c('flappy-tie-edge')} strokeWidth={2 * k} />
}

function PickUp({ y, s, shell }: { y: number; s: number; shell: boolean }) {
  if (shell)
    return (
      <g transform={`translate(0 ${y}) scale(${s})`}>
        <circle r="26" fill={c('flappy-shell-glow')} opacity="0.6" />
        <path d="M0 -16 Q14 -16 18 2 Q10 18 0 18 Q-10 18 -18 2 Q-14 -16 0 -16 Z" fill={c('flappy-shell')} stroke={c('flappy-shell-edge')} strokeWidth="3" />
        <path d="M0 -14 V16 M-8 -12 L-4 16 M8 -12 L4 16" stroke={c('flappy-shell-edge')} strokeWidth="2" />
      </g>
    )
  return (
    <g transform={`translate(0 ${y}) scale(${s})`}>
      <path d="M0 -14 L4 -4 L15 -4 L6 3 L9 14 L0 7 L-9 14 L-6 3 L-15 -4 L-4 -4 Z" fill={c('game-star')} stroke={c('flappy-shell-edge')} strokeWidth="2.5" strokeLinejoin="round" />
    </g>
  )
}

/** One column, drawn at x = 0 (the loop moves it). Poles fill everything but the gaps. */
const ColumnShape = memo(function ColumnShape({ col, L }: { col: ColumnView; L: Layout }) {
  const { k } = L
  const top = -40
  const bottom = L.h + 40
  if (col.kind === 'gate') {
    const wd = L.wd * 0.8
    return (
      <g data-part="gate">
        <Pole y0={top} y1={bottom} wd={wd} k={k} />
        <Tie y={L.top + 20 * k} wd={wd} k={k} />
        <Tie y={L.sea - 20 * k} wd={wd} k={k} />
      </g>
    )
  }
  const wd = col.kind === 'wall' ? L.wd * 1.15 : L.wd
  const edges: [number, number][] = []
  let y = top
  for (const g of col.gaps) {
    edges.push([y, g - col.gapH / 2])
    y = g + col.gapH / 2
  }
  edges.push([y, bottom])
  const closed = col.closed >= 0 ? col.gaps[col.closed] : null
  return (
    <>
      {edges.map(([y0, y1], n) => (
        <g key={n} data-part={n === 0 ? 'top' : n === edges.length - 1 ? 'bottom' : undefined}>
          <Pole y0={y0} y1={y1} wd={wd} k={k} />
          {n > 0 && <Tie y={y0 + 6 * k} wd={wd} k={k} />}
          {n < edges.length - 1 && <Tie y={y1 - 6 * k} wd={wd} k={k} />}
        </g>
      ))}
      {closed !== null && (
        <g className={styles.banig}>
          <rect x={-wd * 0.7} y={closed - col.gapH / 2 - 2} width={wd * 1.4} height={col.gapH + 4} rx={6 * k} fill={c('flappy-banig')} stroke={c('flappy-banig-edge')} strokeWidth={3 * k} />
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1={-wd * 0.7} y1={closed - col.gapH / 2 + col.gapH * f} x2={wd * 0.7} y2={closed - col.gapH / 2 + col.gapH * f + 6 * k} stroke={c('flappy-banig-edge')} strokeWidth={2.5 * k} />
          ))}
        </g>
      )}
      {col.kind === 'empty' && col.pick && !col.got && <PickUp y={col.gaps[0]} s={1.2 * k} shell={col.pick === 'shell'} />}
    </>
  )
})

/** What React draws of a column (its place is the loop's). */
type ColumnView = Pick<Column, 'id' | 'kind' | 'gaps' | 'gapH' | 'pick' | 'got' | 'closed'>
const viewOf = (cols: Column[]): ColumnView[] => cols.map(({ id, kind, gaps, gapH, pick, got, closed }) => ({ id, kind, gaps, gapH, pick, got, closed }))
const keyOf = (cols: Column[]) => cols.map((col) => `${col.id}${col.got ? 'g' : ''}${col.closed}`).join(',')

/* ---------------- The buddy ---------------- */

/** Paper wings on a bamboo frame, strapped on; the loop turns each wing. */
function Wings({ s, leftRef, rightRef }: { s: number; leftRef: Ref<SVGGElement>; rightRef: Ref<SVGGElement> }) {
  const wing = (
    <>
      <path d="M0 0 L120 -40 L150 -10 L118 30 L80 44 L40 38 Z" fill={c('flappy-paper')} stroke={c('flappy-strap')} strokeWidth="4" strokeLinejoin="round" />
      <path d="M20 10 L138 -22" stroke={c('flappy-stripe')} strokeWidth="10" opacity="0.8" />
      {[40, 80, 115].map((x) => (
        <line key={x} x1={x * 0.6} y1={x * 0.05} x2={x} y2={-x * 0.33 + 34} stroke={c('flappy-pole')} strokeWidth="3" />
      ))}
      <path d="M0 0 L120 -40 L150 -10" stroke={c('flappy-spar')} strokeWidth="6" fill="none" strokeLinecap="round" />
    </>
  )
  return (
    <svg className={styles.wings} viewBox="-170 -90 340 160" style={{ width: 340 * s, height: 160 * s, left: -170 * s, top: -90 * s }} aria-hidden="true">
      <g transform="scale(-1 1)">
        <g ref={leftRef}>{wing}</g>
      </g>
      <g ref={rightRef}>{wing}</g>
      <rect x="-26" y="-8" width="52" height="14" rx="6" fill={c('flappy-strap')} />
    </svg>
  )
}

/* ---------------- Demo moments ---------------- */

function demoFlight(L: Layout, demo: NonNullable<FlappyBoardProps['demo']>, n: number, right: number, other: number): Flight {
  let f = askQuestion(newFlight(L, { seed: 11, carry: { hearts: demo === 'miss' || demo === 'wrong' ? 2 : 3, points: 380, stars: 20 } }), L, n, right)
  f = step(f, { flap: true }, L)
  const run = (seconds: number, want: number, until?: (e: FlightEvent) => boolean) => {
    for (let t = 0; t < seconds; t += STEP) {
      f = step(f, { flap: pilot(f, L, want) }, L)
      if (until && f.events.some(until)) return
    }
  }
  if (demo === 'question') {
    run(2.4, -1)
    return f
  }
  if (demo === 'miss') {
    for (let t = 0; t < 12 && !f.events.some((e) => e.kind === 'bonk'); t += STEP) f = step(f, { flap: f.vy > 0 && f.y > L.top + 30 * L.k }, L)
    return f
  }
  if (demo === 'help') f = closeGap(f, other)
  f = ready(f)
  const want = demo === 'wrong' ? other : right
  run(120, want, (e) => e.kind === 'wall')
  if (demo === 'wall' || demo === 'help') {
    const wall = f.columns.find((col) => col.kind === 'wall')!
    run(Math.max(0, (wall.x - (L.bx + (L.R - L.bx) * 0.5)) / f.speed), want)
    return f
  }
  run(120, want, (e) => e.kind === 'choose')
  if (demo === 'right') run(0.35, want)
  else run(3, want, (e) => e.kind === 'stuck')
  return f
}

/* ---------------- The board ---------------- */

/**
 * Flappy Buddy's beach, the whole screen: the question card and HUD over the
 * top, the bamboo columns scrolling in from the right, the answer wall with a
 * sign by each gap, and the Student's own buddy with strapped-on paper wings.
 * A requestAnimationFrame loop runs the pure flight simulation (flight.ts) in
 * fixed steps and moves everything by writing transforms (React renders only
 * when columns come or go, or on events). Tap, click, Space or Up flaps.
 */
export function FlappyBoard({ q, number, teacher, subject, player, w, h, short, touch, calm, paused, carry, onCarry, onChoose, onMoment, demo, handle }: FlappyBoardProps) {
  const n = q.choices.length
  const answered = q.picked != null
  const pickedIndex = answered ? q.choices.indexOf(q.picked!) : -1
  const rightIndex = Math.max(
    0,
    q.choices.findIndex((ch) => ch === q.card.answer || ch.trim().toLowerCase() === q.card.answer.trim().toLowerCase()),
  )
  const removedIndex = q.removed ? q.choices.indexOf(q.removed) : -1
  const longPrompt = isLongPrompt(q.card.prompt)
  const follower = followerOf(player.buddy, player.buddyName, player.look, player.badges)
  const ownWings = follower.id === 'sparky'

  // The highest the buddy may fly: under the card and HUD (measured below).
  const [top, setTop] = useState(short ? 132 : longPrompt ? 304 : 272)
  const L = useMemo(() => layoutOf(w, h, short, top), [w, h, short, top])
  const ease = (number <= 2 ? 0.85 : 1) * (calm ? 0.85 : 1)

  const [first] = useState<Flight>(() => {
    if (demo) {
      const wrongPick = pickedIndex >= 0 && pickedIndex !== rightIndex ? pickedIndex : (rightIndex + 1) % n
      return demoFlight(L, demo, n, rightIndex, demo === 'help' ? (removedIndex >= 0 ? removedIndex : (rightIndex + 3) % n) : wrongPick)
    }
    return askQuestion(newFlight(L, { carry, ease }), L, n, rightIndex, ease)
  })
  const live = useRef<Flight>(first)
  const asked = useRef(number)
  const [cols, setCols] = useState<ColumnView[]>(() => viewOf(first.columns))
  const colsKey = useRef(keyOf(first.columns))
  const [hud, setHud] = useState<Carry>(() => carryOf(first))
  const [phase, setPhase] = useState<Phase>(first.phase)
  const [steering, setSteering] = useState(-1)
  const [chosen, setChosen] = useState(first.chosen)
  const [waiting, setWaiting] = useState(first.autopilot && !demo)
  const [emotion, setEmotion] = useState<Emotion>(demo === 'miss' ? 'surprised' : demo === 'wrong' ? 'sad' : 'happy')
  const [hurtAt, setHurtAt] = useState(demo === 'miss' ? 1 : 0)
  const [pop, setPop] = useState<{ id: number; text: string; tone: 'gold' | 'wrong'; x: number; y: number } | null>(() =>
    demo === 'miss' ? { id: 0, text: 'Bonk! −1 heart', tone: 'wrong', x: L.bx, y: first.y + L.size * 0.7 } : null,
  )

  const rootRef = useRef<HTMLDivElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const buddyRef = useRef<HTMLDivElement>(null)
  const leftWing = useRef<SVGGElement>(null)
  const rightWing = useRef<SVGGElement>(null)
  const cloudRef = useRef<SVGGElement>(null)
  const waveRef = useRef<SVGGElement>(null)
  const colEls = useRef(new Map<number, SVGGElement>())
  const signEls = useRef(new Map<number, HTMLDivElement>())
  const input = useRef({ flap: false })
  const pausedRef = useRef(paused)
  useEffect(() => {
    pausedRef.current = paused
    if (paused) input.current.flap = false
  }, [paused])


  // ---------- Drawing (refs only) ----------
  const draw = useCallback(
    (f: Flight) => {
      const b = buddyRef.current
      if (b) {
        b.style.transform = `translate(${L.bx.toFixed(1)}px, ${f.y.toFixed(1)}px) rotate(${tiltOf(f, L).toFixed(1)}deg)`
        b.style.opacity = f.safe > 0 && Math.floor(f.safe * 8) % 2 === 0 ? '0.45' : '1'
      }
      const a = calm ? -10 : wingAngle(f)
      leftWing.current?.setAttribute('transform', `rotate(${a.toFixed(1)})`)
      rightWing.current?.setAttribute('transform', `rotate(${a.toFixed(1)})`)
      if (!calm) {
        cloudRef.current?.setAttribute('transform', `translate(${(-((f.dist * 0.08) % w)).toFixed(1)} 0)`)
        waveRef.current?.setAttribute('transform', `translate(${(-((f.dist * 0.5) % w)).toFixed(1)} 0)`)
      }
      const span = L.h + 80
      for (const col of f.columns) {
        const el = colEls.current.get(col.id)
        if (el) {
          el.setAttribute('transform', `translate(${col.x.toFixed(1)} 0)`)
          if (col.kind === 'gate') {
            const gate = el.firstElementChild
            gate?.setAttribute('transform', `translate(0 ${(-(1 - easeOut(col.grow)) * span - easeOut(col.lift) * span).toFixed(1)})`)
          } else if (col.kind === 'empty') {
            const off = (1 - easeOut(col.grow)) * (L.h * 0.6)
            el.querySelector('[data-part="top"]')?.setAttribute('transform', `translate(0 ${(-off).toFixed(1)})`)
            el.querySelector('[data-part="bottom"]')?.setAttribute('transform', `translate(0 ${off.toFixed(1)})`)
            const pick = el.lastElementChild
            if (pick && col.pick) (pick as SVGGElement).style.opacity = String(col.grow)
          }
        }
        const sign = signEls.current.get(col.id)
        if (sign) sign.style.transform = `translateX(${(col.x + (L.wd * 1.15) / 2 + 10 * L.k).toFixed(1)}px)`
      }
    },
    [L, calm, w],
  )

  useLayoutEffect(() => {
    draw(live.current)
  })

  // The card's height sets how high the buddy may fly.
  useLayoutEffect(() => {
    const el = topRef.current
    const root = rootRef.current
    if (!el || !root) return
    const r = el.getBoundingClientRect()
    const rr = root.getBoundingClientRect()
    if (rr.height <= 0) return
    const bottom = ((r.bottom - rr.top) / rr.height) * h + (short ? 8 : 14)
    if (Math.abs(bottom - top) > 2) setTop(Math.round(bottom))
  }, [number, w, h, short, longPrompt, top])

  // ---------- Events from the loop ----------
  const eventsRef = useRef<(f: Flight, list: FlightEvent[]) => void>(() => {})
  const cb = useRef({ onCarry, onChoose, onMoment })
  useEffect(() => {
    cb.current = { onCarry, onChoose, onMoment }
  })
  useEffect(() => {
    eventsRef.current = (f: Flight, list: FlightEvent[]) => {
      let hudChanged = false
      for (const e of list) {
        if (e.kind === 'go') setWaiting(false)
        else if (e.kind === 'pick') {
          hudChanged = true
          setPop({ id: Date.now(), text: e.pick === 'shell' ? 'Golden shell! +30' : '+10', tone: 'gold', x: L.bx, y: f.y - L.size * 1.1 })
          cb.current.onMoment('pick')
        } else if (e.kind === 'bonk' || e.kind === 'splash') {
          hudChanged = true
          setPop({ id: Date.now(), text: e.kind === 'bonk' ? 'Bonk! −1 heart' : 'Splash! −1 heart', tone: 'wrong', x: L.bx + L.size * 0.4, y: e.y + L.size * 0.6 })
          setHurtAt(Date.now())
          setEmotion('surprised')
          cb.current.onMoment(e.kind)
        } else if (e.kind === 'wiped') {
          hudChanged = true
          cb.current.onMoment('wiped')
        } else if (e.kind === 'wall') {
          setPhase('wall')
          cb.current.onMoment('wall')
        } else if (e.kind === 'stuck') {
          setPhase('stuck')
          setEmotion('sad')
          cb.current.onMoment('stuck')
        } else if (e.kind === 'choose') {
          hudChanged = true
          setPhase('after')
          setSteering(-1)
          setChosen(e.index)
          setEmotion(e.right ? 'happy' : 'surprised')
          cb.current.onCarry(carryOf(f))
          cb.current.onChoose(e.index)
        }
      }
      const key = keyOf(f.columns)
      if (key !== colsKey.current) {
        colsKey.current = key
        setCols(viewOf(f.columns))
      }
      if (hudChanged) {
        setHud(carryOf(f))
        cb.current.onCarry(carryOf(f))
      }
    }
  }, [L])

  // A new question: empty columns start coming again.
  useEffect(() => {
    if (demo || asked.current === number) return
    asked.current = number
    const f = askQuestion(live.current, L, n, rightIndex, ease)
    live.current = f
    setPhase(f.phase)
    setEmotion('happy')
    setWaiting(f.autopilot)
    setChosen(-1)
    cb.current.onMoment('cruise')
    colsKey.current = keyOf(f.columns)
    setCols(viewOf(f.columns))
  }, [number, demo, L, n, rightIndex, ease])

  // Buddy Help: a banig closes one wrong gap.
  useEffect(() => {
    if (removedIndex < 0 || demo) return
    live.current = closeGap(live.current, removedIndex)
    colsKey.current = keyOf(live.current.columns)
    setCols(viewOf(live.current.columns))
  }, [removedIndex, demo])

  // Hurt and pop labels fade by themselves.
  useEffect(() => {
    if (!pop || demo) return
    const t = window.setTimeout(() => setPop(null), 1100)
    return () => window.clearTimeout(t)
  }, [pop, demo])
  useEffect(() => {
    if (!hurtAt || demo) return
    const t = window.setTimeout(() => {
      setHurtAt(0)
      setEmotion((e) => (e === 'surprised' && live.current.phase !== 'stuck' ? 'happy' : e))
    }, 1800)
    return () => window.clearTimeout(t)
  }, [hurtAt, demo])

  const askReady = useCallback(() => {
    const f = ready(live.current)
    if (f === live.current) return
    live.current = f
    setPhase(f.phase)
    cb.current.onMoment('ready')
  }, [])

  useImperativeHandle(handle, () => ({
    ready: askReady,
    steerTo: (index: number) => {
      const f = steerTo(live.current, index)
      if (f === live.current) return
      if (f.phase !== live.current.phase) cb.current.onMoment('ready')
      live.current = f
      setPhase(f.phase)
      setSteering(index)
    },
  }))

  // Keys: Space / Up / W flap.
  useEffect(() => {
    if (demo) return
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (document.activeElement instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return
      const key = e.key.toLowerCase()
      if (key !== ' ' && key !== 'arrowup' && key !== 'w') return
      e.preventDefault()
      if (!e.repeat && !pausedRef.current) {
        input.current.flap = true
        setSteering(-1)
      }
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [demo])

  // ---------- The loop ----------
  useEffect(() => {
    if (demo) return
    let raf = 0
    let last = performance.now()
    let acc = 0
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (!pausedRef.current) {
        acc += dt
        let f = live.current
        const events: FlightEvent[] = []
        while (acc >= STEP) {
          f = step(f, { flap: input.current.flap }, L)
          input.current.flap = false
          if (f.events.length) events.push(...f.events)
          acc -= STEP
        }
        live.current = f
        if (events.length) eventsRef.current(f, events)
        draw(f)
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [demo, draw, L])

  // ---------- Pointer: a tap or click anywhere flaps ----------
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (demo || pausedRef.current) return
    if (e.target instanceof Element && e.target.closest('button')) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    input.current.flap = true
    setSteering(-1)
  }

  // ---------- Looks ----------
  type Look = 'wrong' | 'ring' | 'right' | 'stone' | undefined
  const lookOf = (i: number): Look => {
    if (answered) {
      if (i === pickedIndex) return i === rightIndex ? 'right' : 'wrong'
      if (pickedIndex !== rightIndex && i === rightIndex) return 'ring'
    }
    if (i === removedIndex) return 'stone'
    return undefined
  }
  const wallView = cols.find((col) => col.kind === 'wall' && !(answered && phase === 'cruise'))
  const hurt = hurtAt > 0
  const hint = answered
    ? null
    : waiting
      ? touch
        ? 'Tap to flap your wings!'
        : 'Click, tap or press Space to flap your wings!'
      : hurt
        ? 'Your answer is safe. Keep flying!'
        : phase === 'cruise'
          ? touch
            ? 'Read, then tap Ready'
            : 'Take your time · Bamboo keeps coming until you press Ready (Enter)'
          : phase === 'ready'
            ? 'Here comes the answer wall!'
            : phase === 'wall'
              ? steering >= 0
                ? `Flying to ${LETTERS[steering]}… tap to fly yourself`
                : touch
                  ? 'Fly through the gap with your answer'
                  : 'Fly through the gap with your answer · or press 1–4'
              : null
  const wingScale = (L.size / 150) * 0.85
  const chosenY = chosen >= 0 && wallView ? wallView.gaps[chosen] : (L.top + L.sea) / 2
  const edge = short ? 60 : 120
  // Swak / Dead end: in the open sky right of the signs, at the chosen gap's height.
  const sayX = L.bx + L.gateDist + (short ? 210 : 380)
  const sayY = Math.max(L.top + (short ? 36 : 72), Math.min(L.sea - (short ? 30 : 60), chosenY))
  const tagX = (x: number) => Math.max(L.L + edge, Math.min(L.R - edge, x))

  return (
    <div
      ref={rootRef}
      className={styles.board}
      style={{ width: w, height: h }}
      data-touch={touch || undefined}
      onPointerDown={onPointerDown}
    >
      <Scenery L={L} cloudRef={cloudRef} waveRef={waveRef} />

      {/* the bamboo (moved by the loop) */}
      <svg className={styles.layer} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
        {cols.map((col) => (
          <g
            key={col.id}
            ref={(el) => {
              if (el) colEls.current.set(col.id, el)
              else colEls.current.delete(col.id)
            }}
            data-kind={col.kind}
            data-gaps={col.gaps.map((g) => g.toFixed(0)).join(',')}
          >
            <ColumnShape col={col} L={L} />
          </g>
        ))}
      </svg>

      {/* the answer signs, beside the wall's gaps (the rail is moved by the loop) */}
      {wallView && (
        <div
          key={wallView.id}
          ref={(el) => {
            if (el) signEls.current.set(wallView.id, el)
            else signEls.current.delete(wallView.id)
          }}
          className={styles.signRail}
        >
          {q.choices.map((ch, i) => (
            <div
              key={i}
              className={styles.sign}
              data-look={lookOf(i)}
              data-short={short || undefined}
              style={{ top: wallView.gaps[i], ['--sign' as string]: c(LETTER_COLORS[i]), maxWidth: short ? 140 : 270 } as CSSProperties}
              aria-label={`${LETTERS[i]}: ${ch}`}
            >
              <span className={styles.badge}>{LETTERS[i]}</span>
              <span className={styles.label} style={{ fontSize: labelSize(ch, short) }}>
                {ch}
              </span>
              {lookOf(i) === 'stone' && (
                <span className={styles.stoneTag}>
                  <PawPrint size={short ? 10 : 14} strokeWidth={2.6} fill="currentColor" aria-hidden="true" /> Not this one
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {!short && <div className={styles.veil} style={{ left: 0, width: 322 }} />}
      {short && <div className={styles.veil} data-side="right" style={{ left: L.R + 10, width: Math.max(0, w - L.R - 10) }} />}

      {/* the buddy with its paper wings (moved by the loop) */}
      <div ref={buddyRef} className={styles.buddy} data-buddy="" aria-hidden="true">
        {!ownWings && (
          <div className={styles.wingsAt} style={{ top: -L.size * 0.2 }}>
            <Wings s={wingScale} leftRef={leftWing} rightRef={rightWing} />
          </div>
        )}
        <div className={styles.rigBox} style={{ left: -L.size / 2, top: -L.size * 0.62, width: L.size, height: L.size }}>
          <Companion id={follower.id} className={styles.rig} emotion={emotion} buddyColor={follower.buddyColor} extras={follower.extras} />
        </div>
      </div>

      {/* labels */}
      {answered && pickedIndex === rightIndex && (
        <>
          <span className={styles.tag} data-tone="burst" data-short={short || undefined} style={{ left: tagX(sayX), top: sayY - (short ? 34 : 70) }}>
            Swak!
          </span>
          <span className={styles.tag} data-tone="gold" data-short={short || undefined} style={{ left: tagX(sayX), top: sayY + (short ? 4 : 10) }}>
            +50 points
          </span>
        </>
      )}
      {answered && pickedIndex !== rightIndex && phase === 'stuck' && (
        <span className={styles.tag} data-tone="wrong" data-short={short || undefined} style={{ left: tagX(sayX), top: sayY - (short ? 12 : 22) }}>
          Dead end! Not this one
        </span>
      )}
      {pop && (
        <span key={pop.id} className={demo ? styles.tag : `${styles.tag} ${styles.pop}`} data-tone={pop.tone} data-short={short || undefined} style={{ left: tagX(pop.x), top: pop.y }}>
          {pop.text}
        </span>
      )}

      {/* the question card + HUD at the top */}
      <div ref={topRef} className={styles.topCol} data-short={short || undefined} style={short ? { left: 8, width: L.R - 2 } : { left: L.L, width: w - L.L - 24 }}>
        <div className={styles.card} data-short={short || undefined} data-long-prompt={longPrompt || undefined}>
          <div className={styles.head}>
            <span className={styles.num} aria-hidden="true">
              {number}
            </span>
            <span className={styles.ask}>Fly through the gap with the right answer</span>
            {removedIndex >= 0 && (
              <span className={styles.helped}>
                <PawPrint size={14} strokeWidth={2.6} fill="currentColor" aria-hidden="true" /> {player.buddyName} helped
              </span>
            )}
            <span className={styles.from}>
              From {teacher} · {subject}
            </span>
          </div>
          <h1 className={styles.prompt}>
            <span className={`${styles.num} ${styles.shortNum}`} aria-hidden="true">
              {number}
            </span>
            {q.card.prompt}
          </h1>
        </div>
        <div className={styles.hud} data-short={short || undefined}>
          <span className={styles.chip} aria-label={`${hud.hearts} hearts`}>
            {[0, 1, 2].map((i) => (
              <Heart key={i} size={short ? 15 : 19} strokeWidth={2.6} className={i < hud.hearts ? styles.heartOn : styles.heartOff} aria-hidden="true" />
            ))}
          </span>
          <span className={styles.chip}>
            <Star size={short ? 14 : 18} strokeWidth={2.4} className={styles.star} aria-hidden="true" /> {hud.points} points
          </span>
        </div>
      </div>

      {phase === 'cruise' && !answered && (
        <button
          type="button"
          className={styles.ready}
          data-short={short || undefined}
          style={short ? { left: L.R - 150, top: h - 46 } : { right: 40, top: h - 78 }}
          onClick={askReady}
        >
          Ready! ▶
        </button>
      )}
      {hint && (
        <div className={styles.hint} data-short={short || undefined} style={short ? { left: 12, top: h - 30 } : { left: L.L + 10, top: h - 50 }}>
          {hint}
        </div>
      )}
    </div>
  )
}
