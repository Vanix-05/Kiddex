import { PawPrint } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type Ref,
} from 'react'
import { isLongPrompt } from '../longText'
import type { QuizQuestion } from '../quiz-show/quizRound'
import {
  answerPoints,
  BIRD_ORDER,
  BIRD_R,
  clampPull,
  clearBirds,
  GROUND_Y,
  HILL_BOTTOM,
  HILL_H,
  HILL_TOP,
  KNOCK_POINTS,
  launch,
  launchOf,
  MAX_PULL,
  newRange,
  preview,
  pullToward,
  settled,
  SIGN_H,
  SIGN_W,
  SLING,
  split,
  step,
  STEP_MS,
  tieDown,
  TOWER_X,
  WORLD_W,
  type BirdKind,
  type Piece,
  type Range,
  type Vec,
} from './range'
import styles from './TiradorBoard.module.css'

const LETTERS = ['A', 'B', 'C', 'D'] as const
const LETTER_COLORS = ['game-letter-a', 'game-letter-b', 'game-letter-c', 'game-letter-d']
const c = (name: string) => `var(--color-${name})`
const DOTS = 26
/** The longest a shot can take before the next bird is loaded (ms). */
const SHOT_MAX_MS = 7000
/** A shot is over this soon at the earliest (ms), so a bird can't be loaded mid-bounce. */
const SHOT_MIN_MS = 900

export type RangeMoment = 'ready' | 'aim' | 'fly' | 'split' | 'miss' | 'wobble'

export interface TiradorHandle {
  /** Keys 1–4: aim at that tower's sign (Space then flings). */
  aimAt: (index: number) => void
}

export interface TiradorBoardProps {
  q: QuizQuestion
  number: number
  teacher: string
  subject: string
  buddyName: string
  /** The whole stage (design px). */
  w: number
  h: number
  short: boolean
  touch: boolean
  calm: boolean
  paused: boolean
  /** Points so far this round (knocked pieces + right answers). */
  points: number
  onPoints: (points: number) => void
  /** A bird was flung (birds per question = tries). */
  onBird: () => void
  /** The first sign that fell: that tower's answer is the answer. */
  onChoose: (index: number) => void
  onMoment: (moment: RangeMoment) => void
  /** Dev states (no loop moves them). */
  demo?: 'question' | 'aim' | 'fly' | 'miss' | 'right' | 'wrong' | 'help'
  handle?: Ref<TiradorHandle>
}

/* ---------------- The camera: the whole range always shows ---------------- */

interface Camera {
  s: number
  ox: number
  oy: number
}

/** Phone: the slingshot sits this far in from the left edge (its pull needs room). */
const SHORT_LEFT = 120
/** Phone: the feedback card's left edge (it shows over the right end of the range). */
const SHORT_CARD_X = 628

function cameraOf(w: number, h: number, short: boolean): Camera {
  // World x 20..1540 (slingshot to the last tower), zoomed out to fit. On a
  // phone the range runs to the right edge (the buddy's corner) and starts
  // well in from the left, so a finger on the slingshot has room to pull back.
  const x0 = short ? 20 : 40
  const x1 = short ? 1580 : 1530
  const left = short ? SHORT_LEFT : 340
  const right = short ? w - 12 : w - 30
  const ground = short ? h - 16 : h - 46
  const s = Math.min(short ? 0.44 : 0.8, (right - left) / (x1 - x0))
  const ox = left + (right - left - (x1 - x0) * s) / 2 - x0 * s
  return { s, ox, oy: ground - GROUND_Y * s }
}

const toScreen = (cam: Camera, p: Vec): Vec => ({ x: cam.ox + p.x * cam.s, y: cam.oy + p.y * cam.s })

/** An answer's font size: long answers get smaller so they fit the sign, and a long word never breaks. */
function labelSize(text: string, short: boolean): number {
  const n = text.length
  const word = Math.max(...text.split(/\s+/).map((wd) => wd.length))
  // About 0.56 em a letter in Fredoka; the room inside the sign.
  const fit = (short ? 74 : 116) / (0.56 * Math.max(1, word))
  const bySize = short ? (n > 26 ? 10 : n > 16 ? 11 : n > 9 ? 12.5 : 14) : n > 34 ? 14 : n > 22 ? 16 : n > 12 ? 19 : 23
  return Math.max(short ? 8.5 : 12, Math.min(bySize, Math.floor(fit * 2) / 2))
}

/* ---------------- Scenery (drawn once, screen px) ---------------- */

function Scenery({ w, h, cam, short }: { w: number; h: number; cam: Camera; short: boolean }) {
  const ground = cam.oy + GROUND_Y * cam.s
  const k = short ? 0.55 : 1
  return (
    <>
      <defs>
        <linearGradient id="tr-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c('range-sky-top')} />
          <stop offset="0.7" stopColor={c('range-sky-mid')} />
          <stop offset="1" stopColor={c('range-sky-low')} />
        </linearGradient>
        <linearGradient id="tr-grass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c('range-grass')} />
          <stop offset="1" stopColor={c('range-grass-low')} />
        </linearGradient>
      </defs>
      <rect width={w} height={h} fill="url(#tr-sky)" />
      <circle cx={w - (short ? 330 : 220)} cy={short ? 170 : 330} r={64 * k} fill={c('range-sun')} opacity="0.9" />
      {[
        [0.3, 0.36, 1],
        [0.58, 0.3, 1.3],
        [0.86, 0.42, 0.9],
      ].map(([fx, fy, sc], n) => (
        <g key={n} transform={`translate(${fx * (short ? 640 : w)} ${fy * h}) scale(${k * sc})`} fill={c('range-cloud')} opacity="0.9">
          <ellipse rx="60" ry="18" />
          <ellipse cx="-24" cy="-12" rx="28" ry="18" />
          <ellipse cx="20" cy="-18" rx="32" ry="22" />
        </g>
      ))}
      <path
        d={`M0 ${ground - 190 * k} Q${w * 0.2} ${ground - 300 * k} ${w * 0.45} ${ground - 200 * k} T${w} ${ground - 240 * k} V${h} H0 Z`}
        fill={c('range-terrace')}
      />
      <g stroke={c('range-terrace-line')} strokeWidth={3 * k} fill="none" opacity="0.8">
        {[0, 1, 2, 3].map((n) => (
          <path key={n} d={`M0 ${ground - 150 * k + n * 30 * k} Q${w * 0.3} ${ground - 230 * k + n * 34 * k} ${w} ${ground - 170 * k + n * 30 * k}`} />
        ))}
      </g>
      <rect x="0" y={ground} width={w} height={h - ground} fill="url(#tr-grass)" />
      <path d={`M0 ${ground} H${w}`} stroke={c('range-grass-edge')} strokeWidth={4 * k} />
    </>
  )
}

/* ---------------- World pieces (world units, centred on 0,0) ---------------- */

function PieceShape({ p }: { p: Piece }) {
  const { w, h } = p
  if (p.kind === 'post' || p.kind === 'plank') {
    const horiz = p.kind === 'plank'
    const r = Math.min(w, h) / 2
    return (
      <>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={r} fill={c('range-bamboo')} stroke={c('range-bamboo-line')} strokeWidth="2.5" />
        {[0.3, 0.7].map((f) =>
          horiz ? (
            <line key={f} x1={-w / 2 + w * f} y1={-h / 2} x2={-w / 2 + w * f} y2={h / 2} stroke={c('range-bamboo-line')} strokeWidth="2" />
          ) : (
            <line key={f} x1={-w / 2} y1={-h / 2 + h * f} x2={w / 2} y2={-h / 2 + h * f} stroke={c('range-bamboo-line')} strokeWidth="2" />
          ),
        )}
      </>
    )
  }
  if (p.kind === 'crate') {
    const i = 6
    return (
      <>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="4" fill={c('range-crate')} stroke={c('range-crate-line')} strokeWidth="3" />
        <path d={`M${-w / 2 + i} ${-h / 2 + i} L${w / 2 - i} ${h / 2 - i} M${w / 2 - i} ${-h / 2 + i} L${-w / 2 + i} ${h / 2 - i}`} stroke={c('range-crate-cross')} strokeWidth="3" />
      </>
    )
  }
  if (p.kind === 'pot') {
    // A palayok, drawn to fill its box.
    const sx = w / 60
    const sy = h / 52
    return (
      <g transform={`scale(${sx} ${sy})`}>
        <path d="M-27 -16 Q-36 8 -18 26 H18 Q36 8 27 -16 Z" fill={c('range-pot')} stroke={c('range-pot-line')} strokeWidth="3" />
        <rect x="-22" y="-26" width="44" height="11" rx="4" fill={c('range-pot-rim')} stroke={c('range-pot-line')} strokeWidth="3" />
        <path d="M-26 2 H26" stroke={c('range-pot-shine')} strokeWidth="3" />
      </g>
    )
  }
  // The sign's wooden base (its label is HTML, over the board).
  return <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="6" fill={c('range-crate')} stroke={c('range-sign-edge')} strokeWidth="3" />
}

/** A maya bird (radius about 25 at scale 1). */
function Maya({ kind, face = 'calm' }: { kind: BirdKind; face?: 'calm' | 'go' | 'dizzy' }) {
  const body = kind === 'split' ? 'range-split' : kind === 'heavy' ? 'range-heavy' : 'range-maya'
  const cap = kind === 'split' ? 'range-split-cap' : kind === 'heavy' ? 'range-heavy-cap' : 'range-maya-cap'
  return (
    <>
      <ellipse cx="0" cy="0" rx="26" ry="23" fill={c(body)} stroke={c('range-ink')} strokeWidth="3" />
      <path d="M-24 -6 Q-10 -30 14 -20 Q4 -8 -24 -6 Z" fill={c(cap)} />
      <ellipse cx="6" cy="6" rx="15" ry="11" fill={c('range-belly')} />
      {face === 'dizzy' ? (
        <path d="M3 -9 l8 6 M11 -9 l-8 6" stroke={c('range-eye')} strokeWidth="2.4" />
      ) : (
        <>
          <circle cx="7" cy="-6" r="4.6" fill={c('range-eye')} />
          <circle cx="8.6" cy="-7.6" r="1.4" fill={c('range-belly')} />
        </>
      )}
      {face === 'go' && <path d="M0 -14 L12 -11" stroke={c('range-eye')} strokeWidth="3" strokeLinecap="round" />}
      <path d="M22 -2 L34 2 L22 7 Z" fill={c('range-beak')} stroke={c('range-ink')} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M-26 0 L-40 -8 L-36 6 Z" fill={c(cap)} stroke={c('range-ink')} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M-8 8 Q-2 20 10 16" stroke={c(cap)} strokeWidth="5" fill="none" strokeLinecap="round" />
      {kind === 'heavy' && <path d="M-14 -16 l6 -8 l4 8 l6 -8" stroke={c('range-beak')} strokeWidth="3" fill="none" />}
    </>
  )
}

const birdScale = (kind: BirdKind, small = false) => (BIRD_R[kind] * (small ? 0.8 : 1)) / 24

/** The bamboo tirador: its post and fork (the bands are drawn by the loop). */
const FORK = 34
function SlingPost() {
  const { x, y } = SLING
  const d = `M${x} ${GROUND_Y} V${y + 20} M${x} ${y + 20} L${x - 22} ${y - FORK + 20} M${x} ${y + 20} L${x + 22} ${y - FORK + 20}`
  return (
    <>
      <path d={d} stroke={c('range-sling')} strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d={d} stroke={c('range-sling-light')} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  )
}
const FORK_L = { x: SLING.x - 22, y: SLING.y - FORK + 20 }
const FORK_R = { x: SLING.x + 22, y: SLING.y - FORK + 20 }

function hillPath(x: number) {
  const top = GROUND_Y - HILL_H
  return `M${x - HILL_BOTTOM / 2} ${GROUND_Y + 2} L${x - HILL_TOP / 2} ${top} Q${x} ${top - 6} ${x + HILL_TOP / 2} ${top} L${x + HILL_BOTTOM / 2} ${GROUND_Y + 2} Z`
}

/* ---------------- The live state the loop owns ---------------- */

type Phase = 'ready' | 'aim' | 'fly' | 'done'

interface Live {
  range: Range
  phase: Phase
  pull: Vec
  /** Which bird is loaded (index into BIRD_ORDER, carried on per question). */
  bird: number
  shotAt: number
  knocksThisShot: number
  splitDone: boolean
  acc: number
  points: number
}

/** A range for a dev state: shots played out ahead so the screen is the same each time. */
function demoLive(n: number, demo: NonNullable<TiradorBoardProps['demo']>, target: number, removed: number, points: number): Live {
  const range = newRange(n)
  const live: Live = { range, phase: 'ready', pull: { x: 0, y: 0 }, bird: 0, shotAt: 0, knocksThisShot: 0, splitDone: false, acc: 0, points }
  if (demo === 'help' && removed >= 0) tieDown(range, removed)
  if (demo === 'aim') {
    live.phase = 'aim'
    live.pull = pullToward(range.signRest[target])
  } else if (demo === 'fly') {
    launch(range, 'maya', launchOf(pullToward(range.signRest[target])))
    for (let i = 0; i < 38; i++) step(range)
    live.phase = 'fly'
  } else if (demo === 'miss') {
    launch(range, 'maya', launchOf({ x: -38, y: 6 }))
    for (let i = 0; i < 400 && !(i > 60 && settled(range)); i++) step(range)
    live.bird = 1
  } else if (demo === 'right' || demo === 'wrong') {
    launch(range, 'maya', launchOf(pullToward(range.signRest[target])))
    let after = 0
    for (let i = 0; i < 900 && after < 110; i++) {
      step(range)
      if (range.fallen >= 0) after++
    }
    live.phase = 'done'
  }
  return live
}

/* ---------------- The board ---------------- */

/**
 * Tirador's range, the whole screen: the question card and HUD at the top, a
 * zoomed-out field with the bamboo tirador on the left and up to four towers
 * (bamboo, crates, palayok) on their own hills, each with an answer sign. A
 * requestAnimationFrame loop steps the physics (range.ts, matter-js) at a fixed
 * 60 steps a second and writes transforms (no React render per frame).
 * Drag anywhere to pull the bird back (the dots show its path), let go to
 * fling. A blue maya splits into three with a tap while it flies. Keys: 1–4
 * aim at that sign, arrows adjust, Space flings (or splits).
 */
export function TiradorBoard({
  q,
  number,
  teacher,
  subject,
  buddyName,
  w,
  h,
  short,
  touch,
  calm,
  paused,
  points,
  onPoints,
  onBird,
  onChoose,
  onMoment,
  demo,
  handle,
}: TiradorBoardProps) {
  const n = q.choices.length
  const cam = cameraOf(w, h, short)
  const answered = q.picked != null
  const pickedIndex = answered ? q.choices.indexOf(q.picked!) : -1
  const rightIndex = q.choices.findIndex((ch) => ch === q.card.answer || ch.trim().toLowerCase() === q.card.answer.trim().toLowerCase())
  const removedIndex = q.removed ? q.choices.indexOf(q.removed) : -1

  const [live0] = useState<Live>(() => {
    if (demo) {
      const target = demo === 'wrong' ? Math.max(0, pickedIndex) : Math.max(0, rightIndex)
      return demoLive(n, demo, target, removedIndex, points)
    }
    return { range: newRange(n), phase: 'ready', pull: { x: 0, y: 0 }, bird: 0, shotAt: 0, knocksThisShot: 0, splitDone: false, acc: 0, points }
  })
  const live = useRef<Live>(live0)
  const range = live0.range

  // What React shows (changes only on events).
  const [phase, setPhase] = useState<Phase>(live0.phase)
  const [birdIndex, setBirdIndex] = useState(live0.bird)
  const [flying, setFlying] = useState<{ kind: BirdKind; small: boolean }[]>(() => range.birds.map((b) => ({ kind: b.kind, small: false })))
  const [canSplit, setCanSplit] = useState(false)
  const [tied, setTied] = useState(range.tied)
  const [pop, setPop] = useState<{ id: number; text: string; tone: 'gold' | 'wrong'; x: number; y: number } | null>(() =>
    demo === 'miss' ? { id: 0, text: 'Too short!', tone: 'wrong', ...toScreen(cam, { x: 380, y: GROUND_Y - 90 }) } : null,
  )
  const [missed, setMissed] = useState(demo === 'miss')
  const [gained, setGained] = useState(demo === 'right' ? answerPoints(1) : 0)

  const rootRef = useRef<HTMLDivElement>(null)
  const bodyRefs = useRef<(SVGGElement | null)[]>([])
  const birdRefs = useRef<(SVGGElement | null)[]>([])
  const signRefs = useRef<(HTMLDivElement | null)[]>([])
  const pocketRef = useRef<SVGGElement>(null)
  const bandsRef = useRef<SVGPathElement>(null)
  const bandBackRef = useRef<SVGPathElement>(null)
  const dotsRef = useRef<SVGGElement>(null)
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const keys = useRef(new Set<string>())
  // Birds flung this question (fewer = a bigger bonus for the right answer).
  const birdsUsed = useRef(0)
  const pausedRef = useRef(paused)

  // ---------- Drawing (refs only) ----------
  const draw = useCallback(
    (lv: Live) => {
      const r = lv.range
      r.bodies.forEach((b, i) => {
        const el = bodyRefs.current[i]
        if (el) el.setAttribute('transform', `translate(${b.position.x.toFixed(1)} ${b.position.y.toFixed(1)}) rotate(${((b.angle * 180) / Math.PI).toFixed(1)})`)
      })
      r.birds.forEach((b, i) => {
        const el = birdRefs.current[i]
        if (el) el.setAttribute('transform', `translate(${b.body.position.x.toFixed(1)} ${b.body.position.y.toFixed(1)}) rotate(${((b.body.angle * 180) / Math.PI).toFixed(1)})`)
      })
      // The signs (HTML): follow their bodies.
      r.signs.forEach((s, t) => {
        const el = signRefs.current[t]
        if (!el) return
        const p = toScreen(cam, s.position)
        el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) rotate(${((s.angle * 180) / Math.PI).toFixed(1)}deg)`
      })
      // The loaded bird, the bands and the aim dots.
      const loaded = lv.phase === 'ready' || lv.phase === 'aim'
      const pocket = lv.phase === 'aim' ? { x: SLING.x + lv.pull.x, y: SLING.y + lv.pull.y } : { x: SLING.x, y: SLING.y }
      pocketRef.current?.setAttribute('transform', `translate(${pocket.x.toFixed(1)} ${pocket.y.toFixed(1)})`)
      if (pocketRef.current) pocketRef.current.style.opacity = loaded ? '1' : '0'
      const band = (f: Vec) => `M${f.x} ${f.y} L${pocket.x.toFixed(1)} ${pocket.y.toFixed(1)}`
      bandsRef.current?.setAttribute('d', loaded ? band(FORK_L) : `M${FORK_L.x} ${FORK_L.y} L${SLING.x} ${SLING.y - 6} L${FORK_R.x} ${FORK_R.y}`)
      bandBackRef.current?.setAttribute('d', loaded ? band(FORK_R) : '')
      const dots = dotsRef.current
      if (dots) {
        const len = Math.hypot(lv.pull.x, lv.pull.y)
        const pts = lv.phase === 'aim' && len > 12 ? preview(SLING, launchOf(lv.pull), DOTS, 3) : []
        for (let i = 0; i < dots.children.length; i++) {
          const el = dots.children[i] as SVGCircleElement
          const p = pts[i]
          if (!p) el.setAttribute('opacity', '0')
          else {
            el.setAttribute('cx', p.x.toFixed(1))
            el.setAttribute('cy', p.y.toFixed(1))
            el.setAttribute('opacity', String(0.95 - (i / DOTS) * 0.6))
          }
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cam.s, cam.ox, cam.oy],
  )

  useLayoutEffect(() => {
    draw(live.current)
  })

  // ---------- Callbacks (kept fresh for the loop) ----------
  const cb = useRef({ onPoints, onBird, onChoose, onMoment, rightIndex })
  useEffect(() => {
    cb.current = { onPoints, onBird, onChoose, onMoment, rightIndex }
  })

  // Buddy Help: that tower is tied down (it can't fall, birds bounce off it).
  useEffect(() => {
    if (removedIndex < 0 || live.current.range.tied === removedIndex) return
    tieDown(live.current.range, removedIndex)
    setTied(removedIndex)
  }, [removedIndex])

  // The pop label fades by itself.
  useEffect(() => {
    if (!pop || demo) return
    const t = window.setTimeout(() => setPop(null), 1300)
    return () => window.clearTimeout(t)
  }, [pop, demo])

  const fling = useCallback(() => {
    const lv = live.current
    if (lv.phase !== 'aim' || lv.range.fallen >= 0) return
    const len = Math.hypot(lv.pull.x, lv.pull.y)
    if (len < 18) {
      lv.phase = 'ready'
      lv.pull = { x: 0, y: 0 }
      setPhase('ready')
      return
    }
    const kind = BIRD_ORDER[lv.bird % BIRD_ORDER.length]
    clearBirds(lv.range)
    launch(lv.range, kind, launchOf(lv.pull))
    lv.phase = 'fly'
    lv.shotAt = performance.now()
    lv.knocksThisShot = 0
    lv.splitDone = false
    lv.pull = { x: 0, y: 0 }
    birdsUsed.current++
    setFlying([{ kind, small: false }])
    setCanSplit(kind === 'split')
    setPhase('fly')
    setMissed(false)
    cb.current.onBird()
    cb.current.onMoment('fly')
  }, [])

  const trySplit = useCallback(() => {
    const lv = live.current
    if (lv.phase !== 'fly' || lv.splitDone) return false
    const first = lv.range.birds[0]
    if (!first || first.kind !== 'split' || first.body.speed < 4) return false
    lv.splitDone = true
    split(lv.range, first.body)
    setFlying(lv.range.birds.map((b, i) => ({ kind: b.kind, small: i > 0 })))
    setCanSplit(false)
    cb.current.onMoment('split')
    return true
  }, [])

  useImperativeHandle(handle, () => ({
    aimAt: (index: number) => {
      const lv = live.current
      if (demo || (lv.phase !== 'ready' && lv.phase !== 'aim') || index >= n || lv.range.fallen >= 0) return
      lv.pull = pullToward(lv.range.signRest[index])
      lv.phase = 'aim'
      setPhase('aim')
      cb.current.onMoment('aim')
    },
  }))

  // Held keys: arrows nudge the aim, Space flings (or splits a blue maya).
  useEffect(() => {
    if (demo) return
    const tracked = new Set(['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '])
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (document.activeElement instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return
      const key = e.key.toLowerCase()
      if (!tracked.has(key)) return
      e.preventDefault()
      const lv = live.current
      if (key === ' ') {
        if (e.repeat || pausedRef.current) return
        if (lv.phase === 'aim') fling()
        else if (lv.phase === 'fly') trySplit()
        return
      }
      if (lv.phase === 'ready' && lv.range.fallen < 0) {
        lv.phase = 'aim'
        lv.pull = { x: -MAX_PULL * 0.55, y: MAX_PULL * 0.45 }
        setPhase('aim')
        cb.current.onMoment('aim')
      }
      keys.current.add(key)
    }
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase())
    const clear = () => keys.current.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
    }
  }, [demo, fling, trySplit])

  // ---------- The loop ----------
  useEffect(() => {
    pausedRef.current = paused
    if (paused) keys.current.clear()
  }, [paused])

  useEffect(() => {
    if (demo) return
    let raf = 0
    let last = performance.now()
    let quietFrames = 0
    const frame = (now: number) => {
      const dt = Math.min(50, now - last)
      last = now
      const lv = live.current
      if (!pausedRef.current) {
        // Arrow keys: up/down turn the aim, left/right pull more or less.
        const k = keys.current
        if (lv.phase === 'aim' && k.size) {
          const len = Math.hypot(lv.pull.x, lv.pull.y)
          let ang = Math.atan2(lv.pull.y, lv.pull.x)
          const turn = (k.has('arrowup') ? 1 : 0) - (k.has('arrowdown') ? 1 : 0)
          const more = (k.has('arrowleft') ? 1 : 0) - (k.has('arrowright') ? 1 : 0)
          ang -= turn * 0.02
          const nl = Math.max(20, Math.min(MAX_PULL, len + more * 1.6))
          lv.pull = { x: Math.cos(ang) * nl, y: Math.sin(ang) * nl }
        }
        // Physics at a fixed 60 steps a second.
        lv.acc += dt
        let steps = 0
        let knocked = 0
        while (lv.acc >= STEP_MS && steps < 3) {
          lv.acc -= STEP_MS
          steps++
          for (const e of step(lv.range)) {
            if (e.kind === 'knock') knocked++
            else if (e.kind === 'fall') {
              const right = e.tower === cb.current.rightIndex
              const bonus = right ? answerPoints(birdsUsed.current) : 0
              lv.points += bonus
              setGained(bonus)
              lv.phase = 'done'
              setPhase('done')
              setCanSplit(false)
              cb.current.onPoints(lv.points)
              cb.current.onChoose(e.tower)
            }
          }
        }
        if (lv.acc > STEP_MS * 3) lv.acc = 0
        if (knocked) {
          lv.knocksThisShot += knocked
          lv.points += knocked * KNOCK_POINTS
          cb.current.onPoints(lv.points)
          if (lv.phase === 'fly' && lv.knocksThisShot === knocked) cb.current.onMoment('wobble')
        }
        // The shot is over: load the next bird.
        if (lv.phase === 'fly') {
          const age = now - lv.shotAt
          if ((age > SHOT_MIN_MS && settled(lv.range)) || age > SHOT_MAX_MS) {
            const short = lv.knocksThisShot === 0
            const where = lv.range.birds[0]?.body.position
            lv.bird = (lv.bird + 1) % BIRD_ORDER.length
            lv.phase = 'ready'
            setBirdIndex(lv.bird)
            setPhase('ready')
            setCanSplit(false)
            if (short) {
              const tooShort = where && where.x < TOWER_X[0] - 160
              const at = toScreen(cam, { x: Math.max(260, Math.min(WORLD_W - 120, where?.x ?? 400)), y: GROUND_Y - 90 })
              setPop({ id: now, text: tooShort ? 'Too short!' : 'Missed!', tone: 'wrong', ...at })
              setMissed(true)
              cb.current.onMoment('miss')
            } else cb.current.onMoment('ready')
            clearBirds(lv.range)
            setFlying([])
          }
        }
        if (steps) draw(lv)
        // After the answer: stop once everything is still (saves battery).
        if (lv.phase === 'done' && settled(lv.range)) quietFrames++
        else quietFrames = 0
      }
      if (quietFrames < 30) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, draw])

  // ---------- Pointer input: drag anywhere to pull back ----------
  const scaleOf = () => {
    const rect = rootRef.current?.getBoundingClientRect()
    return rect ? w / rect.width : 1
  }
  /** Design px dragged for a full pull. */
  const fullDrag = short ? 150 : 230
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (demo || answered || pausedRef.current) return
    if (e.target instanceof Element && e.target.closest('button')) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const lv = live.current
    if (lv.phase === 'fly') {
      trySplit()
      return
    }
    if (lv.phase !== 'ready' && lv.phase !== 'aim') return
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // A pointer that already ended: play on.
    }
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const k = scaleOf() * (MAX_PULL / fullDrag)
    const pull = clampPull({ x: (e.clientX - d.x) * k, y: (e.clientY - d.y) * k })
    const lv = live.current
    if (lv.phase === 'ready' && Math.hypot(pull.x, pull.y) > 6) {
      lv.phase = 'aim'
      setPhase('aim')
      cb.current.onMoment('aim')
    }
    if (lv.phase === 'aim') {
      lv.pull = pull
      draw(lv)
    }
  }
  const onPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (e.type === 'pointerup' && !pausedRef.current) fling()
  }

  // ---------- Looks ----------
  type Look = 'idle' | 'wrong' | 'ring' | 'right' | 'stone'
  const lookOf = (i: number): Look => {
    if (answered) {
      if (i === pickedIndex) return i === rightIndex ? 'right' : 'wrong'
      if (pickedIndex !== rightIndex && i === rightIndex) return 'ring'
    }
    return i === tied || i === removedIndex ? 'stone' : 'idle'
  }

  const longPrompt = isLongPrompt(q.card.prompt)
  const s = cam.s
  const towerTopScreen = (t: number) => toScreen(cam, { x: TOWER_X[t], y: range.signRest[t].y })
  const edge = short ? 60 : 130
  const tagX = (x: number) => Math.max((short ? 10 : 340) + edge, Math.min((short ? w - 12 : w - 30) - edge, x))
  // A tag over a sign, or (phone, towers under the feedback card) under it.
  const tagY = (t: number, above: number, under: number) => {
    const at = towerTopScreen(t)
    return short && at.x > SHORT_CARD_X - 40 ? at.y + under : at.y - above
  }
  const nextKinds = [0, 1, 2].map((k) => BIRD_ORDER[(birdIndex + k) % BIRD_ORDER.length])
  const hint = answered
    ? null
    : missed
      ? short
        ? 'Your answer is safe. Fling again!'
        : 'Missed! Your answer is safe. Birds never run out.'
      : phase === 'ready'
        ? touch
          ? 'Drag back anywhere · Let go to fling'
          : 'Drag back anywhere to aim · Let go to fling'
        : phase === 'aim'
          ? 'Let go to fling!'
          : null
  const helpTower = tied >= 0 ? tied : removedIndex
  const helpBox = helpTower >= 0 ? range.pieces.filter((p) => p.tower === helpTower && p.kind !== 'sign') : []
  const helpTop = helpBox.length ? Math.min(...helpBox.map((p) => p.y - p.h / 2)) - 8 : 0

  return (
    <div
      ref={rootRef}
      className={styles.board}
      style={{ width: w, height: h }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      <svg className={styles.layer} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
        <Scenery w={w} h={h} cam={cam} short={short} />
        <g transform={`translate(${cam.ox.toFixed(2)} ${cam.oy.toFixed(2)}) scale(${s.toFixed(4)})`}>
          {TOWER_X.slice(0, n).map((x) => (
            <path key={x} d={hillPath(x)} fill={c('range-hill')} stroke={c('range-grass-edge')} strokeWidth="3" />
          ))}
          <path ref={bandBackRef} stroke={c('range-band')} strokeWidth="7" strokeLinecap="round" fill="none" />
          <SlingPost />
          {/* the birds waiting their turn */}
          {nextKinds.slice(1).map((kind, k) => (
            <g key={`${birdIndex}-${k}`} transform={`translate(${SLING.x - 64 - k * 62} ${GROUND_Y - BIRD_R[kind]}) scale(${birdScale(kind)})`}>
              <Maya kind={kind} />
            </g>
          ))}
          {range.pieces.map((p, i) => (
            <g key={i} ref={(el) => void (bodyRefs.current[i] = el)}>
              <PieceShape p={p} />
            </g>
          ))}
          {helpTower >= 0 && (
            <g opacity="0.6">
              <rect
                x={TOWER_X[helpTower] - 74}
                y={helpTop}
                width="148"
                height={GROUND_Y - HILL_H - helpTop}
                rx="14"
                fill={c('range-banig')}
                stroke={c('range-banig-line')}
                strokeWidth="3"
              />
              {Array.from({ length: Math.floor((GROUND_Y - HILL_H - helpTop) / 30) }, (_, k) => (
                <line key={k} x1={TOWER_X[helpTower] - 74} y1={helpTop + 10 + k * 30} x2={TOWER_X[helpTower] + 74} y2={helpTop + 30 + k * 30} stroke={c('range-banig-line')} strokeWidth="3" />
              ))}
            </g>
          )}
          <g ref={dotsRef} fill={c('range-sign')} stroke={c('range-ink')} strokeWidth="2" strokeOpacity="0.7">
            {Array.from({ length: DOTS }, (_, i) => (
              <circle key={i} r={Math.max(3, 8 - i * 0.18)} opacity="0" />
            ))}
          </g>
          {flying.map((b, i) => (
            <g key={`${i}-${b.kind}`} ref={(el) => void (birdRefs.current[i] = el)}>
              <g transform={`scale(${birdScale(b.kind, b.small)})`}>
                <Maya kind={b.kind} face={phase === 'done' || (phase === 'ready' && !calm) ? 'dizzy' : 'go'} />
              </g>
            </g>
          ))}
          <g ref={pocketRef}>
            <ellipse rx="10" ry="16" fill={c('range-pocket')} />
            <g transform={`scale(${birdScale(nextKinds[0])})`}>
              <Maya kind={nextKinds[0]} face={phase === 'aim' ? 'go' : 'calm'} />
            </g>
          </g>
          <path ref={bandsRef} stroke={c('range-band')} strokeWidth="7" strokeLinecap="round" fill="none" />
        </g>
      </svg>
      {!short && <div className={styles.veil} style={{ left: 0, width: 322 }} />}

      {/* the answer signs (HTML so long answers wrap), moved by the loop */}
      {q.choices.map((ch, i) => {
        const look = lookOf(i)
        const style: CSSProperties = { ['--sign' as string]: c(LETTER_COLORS[i]), ['--rise' as string]: `${(SIGN_H / 2) * s}px` }
        return (
          <div key={i} ref={(el) => void (signRefs.current[i] = el)} className={styles.signAt} style={style}>
            <div className={styles.sign} data-look={look} data-short={short || undefined} aria-label={`${LETTERS[i]}: ${ch}`}>
              <span className={styles.badge}>{LETTERS[i]}</span>
              <span className={styles.label} style={{ fontSize: labelSize(ch, short) }}>
                {ch}
              </span>
              {look === 'stone' && (
                <span className={styles.stoneTag}>
                  <PawPrint size={short ? 10 : 14} strokeWidth={2.6} fill="currentColor" aria-hidden="true" /> Not this one
                </span>
              )}
              <span className={styles.post} style={{ width: Math.max(4, SIGN_W * s * 0.1) }} />
            </div>
          </div>
        )
      })}

      {/* labels over the range */}
      {answered && pickedIndex >= 0 && pickedIndex === rightIndex && (
        <>
          <span className={styles.tag} data-tone="burst" data-short={short || undefined} style={{ left: tagX(towerTopScreen(pickedIndex).x), top: short ? tagY(pickedIndex, 70, 30) : towerTopScreen(pickedIndex).y - 130 }}>
            Tumba!
          </span>
          {gained > 0 && (
            <span className={styles.tag} data-tone="gold" data-short={short || undefined} style={{ left: tagX(towerTopScreen(pickedIndex).x), top: short ? tagY(pickedIndex, 34, 58) : towerTopScreen(pickedIndex).y - 60 }}>
              +{gained} points
            </span>
          )}
        </>
      )}
      {answered && pickedIndex >= 0 && pickedIndex !== rightIndex && (
        <>
          <span className={styles.tag} data-tone="wrong" data-short={short || undefined} style={{ left: tagX(towerTopScreen(pickedIndex).x), top: towerTopScreen(pickedIndex).y + (short ? 30 : 60) }}>
            Not this one
          </span>
          {rightIndex >= 0 && (
            <span className={styles.tag} data-tone="right" data-short={short || undefined} style={{ left: tagX(towerTopScreen(rightIndex).x), top: short ? tagY(rightIndex, 72, 30) : towerTopScreen(rightIndex).y - 122 }}>
              Right answer
            </span>
          )}
        </>
      )}
      {pop && (
        <span key={pop.id} className={demo ? styles.tag : `${styles.tag} ${styles.pop}`} data-tone={pop.tone} data-short={short || undefined} style={{ left: tagX(pop.x), top: pop.y }}>
          {pop.text}
        </span>
      )}

      {/* the question card + HUD at the top */}
      <div className={styles.topCol} data-short={short || undefined} style={short ? { left: 8, width: 612 } : { left: 340, width: w - 364 }}>
        <div className={styles.card} data-short={short || undefined} data-long-prompt={longPrompt || undefined}>
          <div className={styles.head}>
            <span className={styles.num} aria-hidden="true">
              {number}
            </span>
            <span className={styles.ask}>Knock down the tower with the right answer</span>
            {removedIndex >= 0 && (
              <span className={styles.helped}>
                <PawPrint size={14} strokeWidth={2.6} fill="currentColor" aria-hidden="true" /> {buddyName} helped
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
          <span className={styles.chip} aria-label="Next birds">
            {nextKinds.map((kind, k) => (
              <svg key={k} width={short ? 22 : 28} height={short ? 19 : 24} viewBox="-42 -28 80 56" style={{ opacity: k === 0 ? 1 : 0.55 }} aria-hidden="true">
                <Maya kind={kind} />
              </svg>
            ))}
          </span>
          <span className={styles.chip}>{points} points</span>
          {canSplit && (
            <span className={`${styles.chip} ${styles.power}`}>{touch ? 'Tap to split!' : 'Click or Space to split!'}</span>
          )}
        </div>
      </div>
      {hint && (
        <div className={styles.hint} data-short={short || undefined} style={short ? { left: 12, top: h - 30 } : { left: 350, top: h - 40 }}>
          {hint}
        </div>
      )}
    </div>
  )
}
