import { Heart, PawPrint, Zap } from 'lucide-react'
import {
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
import { isLongPrompt } from '../longText'
import type { QuizQuestion } from '../quiz-show/quizRound'
import {
  angleTo,
  carryOf,
  layoutOf,
  newCourt,
  scored,
  tick,
  toStone,
  WIDE_K,
  type Carry,
  type Court,
  type CourtEvent,
  type Layout,
} from './court'
import styles from './SipaBoard.module.css'

const LETTERS = ['A', 'B', 'C', 'D'] as const
const LETTER_COLORS = ['game-letter-a', 'game-letter-b', 'game-letter-c', 'game-letter-d']
const TILE_COLORS = ['court-tile1', 'court-tile2', 'court-tile3', 'court-tile4', 'court-tile5']
const c = (name: string) => `var(--color-${name})`
const TRAIL = 5
/** A touch moves the bilao this much farther than the finger. */
const DRAG_GAIN = 1.3

export type CourtMoment = 'serve' | 'play' | 'crack' | 'miss' | 'wiped' | 'stone' | 'wide' | 'star'
export type { Carry }

export interface SipaHandle {
  /** Keys 1–4: serve the sipa toward that brick (only while it rests on the bilao). */
  serveTo: (index: number) => void
}

export interface SipaBoardProps {
  q: QuizQuestion
  number: number
  teacher: string
  subject: string
  buddyName: string
  /** The whole stage (design px). */
  w: number
  h: number
  short: boolean
  /** Phones and tablets: drag anywhere to move the bilao, tap to serve. */
  touch: boolean
  calm: boolean
  paused: boolean
  /** Hearts, points and rally from the last question, or null for the first. */
  carry: Carry | null
  /** Hearts, points or rally changed: kept for the next question and Results. */
  onCarry: (carry: Carry) => void
  /** The sipa broke an answer brick (its second hit in a row): that is the answer. */
  onChoose: (index: number) => void
  onMoment: (moment: CourtMoment) => void
  /** Dev states (no loop moves them). */
  demo?: 'serve' | 'question' | 'crack' | 'miss' | 'right' | 'wrong' | 'help'
  handle?: Ref<SipaHandle>
}

/** An answer's font size: long answers get smaller so they fit the brick. */
function labelSize(text: string, short: boolean): number {
  const n = text.length
  if (short) return n > 28 ? 11 : n > 16 ? 13 : 16
  return n > 34 ? 16 : n > 22 ? 19 : n > 14 ? 24 : 30
}

/* ---------------- Scenery (drawn once) ---------------- */

function Backdrop({ w, h, L, short }: { w: number; h: number; L: Layout; short: boolean }) {
  const step = short ? 26 : 44
  const planks: number[] = []
  for (let x = L.left + step; x < L.right; x += step) planks.push(x)
  const mid = (L.left + L.right) / 2
  const lineY = Math.round(L.padY - (L.padY - L.top) * 0.42)
  const ring = short ? 44 : 90
  const boxW = short ? 180 : 380
  const boxH = short ? 50 : 110
  const wallW = short ? 12 : 20
  const roofY = short ? 300 : 620
  return (
    <svg className={styles.layer} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="sp-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c('court-sky-top')} />
          <stop offset="0.55" stopColor={c('court-sky-mid')} />
          <stop offset="1" stopColor={c('court-sky-low')} />
        </linearGradient>
        <linearGradient id="sp-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c('court-floor')} />
          <stop offset="1" stopColor={c('court-floor-near')} />
        </linearGradient>
        <radialGradient id="sp-glow" cx="0.5" cy="0" r="0.9">
          <stop offset="0" stopColor={c('court-glow')} stopOpacity="0.55" />
          <stop offset="1" stopColor={c('court-glow')} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={w} height={h} fill="url(#sp-sky)" />
      <g fill={c('court-roofs')} opacity="0.55">
        {Array.from({ length: Math.ceil(w / 160) + 1 }, (_, i) => (
          <path key={i} d={`M${i * 160 - 30} ${roofY} l40 -34 h70 l40 34 v${h} h-150 Z`} />
        ))}
      </g>
      <rect x={L.left} y={L.top} width={L.right - L.left} height={h - L.top} fill="url(#sp-floor)" />
      <g stroke={c('court-plank')} strokeWidth={short ? 1.2 : 2}>
        {planks.map((x) => (
          <line key={x} x1={x} y1={L.top} x2={x} y2={h} />
        ))}
      </g>
      <rect x={L.left} y={L.top} width={L.right - L.left} height={h - L.top} fill="url(#sp-glow)" />
      <g stroke={c('court-line')} strokeOpacity="0.75" strokeWidth={short ? 2.5 : 4} fill="none">
        <line x1={L.left + 8} y1={lineY} x2={L.right - 8} y2={lineY} />
        <circle cx={mid} cy={lineY} r={ring} />
        <path d={`M${mid - boxW / 2} ${h} v${-boxH} h${boxW} v${boxH}`} />
      </g>
      <path d={`M${L.left - wallW / 2} ${h} V${L.top - wallW / 2} H${L.right + wallW / 2} V${h}`} fill="none" stroke={c('court-wall')} strokeWidth={wallW} strokeLinejoin="round" />
      <path d={`M${L.left - wallW / 2} ${h} V${L.top - wallW / 2} H${L.right + wallW / 2} V${h}`} fill="none" stroke={c('court-wall-light')} strokeWidth={wallW / 2} strokeLinejoin="round" />
    </svg>
  )
}

/** The sipa: a washer with three paper tassels (turned by the loop to stream behind it). */
function SipaBall({ r }: { r: number }) {
  return (
    <>
      <g data-tassel="">
        {[
          ['court-tassel1', -0.5],
          ['court-tassel2', 0],
          ['court-tassel3', 0.5],
        ].map(([col, a], n) => (
          <path
            key={n}
            d={`M0 0 Q${r * 2.2} ${Number(a) * r * 2.4} ${r * 3.6} ${Number(a) * r * 1.8 + (n - 1) * r * 0.5}`}
            stroke={c(String(col))}
            strokeWidth={r * 0.55}
            strokeLinecap="round"
            fill="none"
          />
        ))}
      </g>
      <circle r={r} fill={c('court-sipa')} stroke={c('court-wall')} strokeWidth={r * 0.22} />
      <circle r={r * 0.34} fill={c('court-wall')} />
      <circle cx={-r * 0.35} cy={-r * 0.4} r={r * 0.22} fill={c('court-line')} opacity="0.8" />
    </>
  )
}

/** The bilao (a woven winnowing tray) seen from above: the loop moves and widens it. */
function BilaoShape({ half, ry }: { half: number; ry: number }) {
  return (
    <>
      <defs>
        <pattern id="sp-weave" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="10" height="10" fill={c('court-bilao')} />
          <rect width="5" height="10" fill={c('court-bilao-weave')} />
        </pattern>
      </defs>
      <ellipse cy={ry * 0.9} rx={half} ry={ry} fill={c('court-wall')} opacity="0.18" />
      <ellipse rx={half} ry={ry} fill="url(#sp-weave)" stroke={c('court-bilao-rim')} strokeWidth={Math.max(3, ry * 0.42)} />
      <ellipse rx={half - ry * 0.6} ry={ry * 0.45} fill="none" stroke={c('court-bilao-shine')} strokeWidth="1.5" opacity="0.7" />
    </>
  )
}

function Pieces({ x, y, color, k }: { x: number; y: number; color: string; k: number }) {
  return (
    <g className={styles.pieces}>
      {[
        [-70, -40, 20],
        [60, -50, -30],
        [-30, 30, 45],
        [90, 20, 10],
        [-100, 10, -20],
        [20, -70, 60],
      ].map(([dx, dy, rot], n) => (
        <rect
          key={n}
          x={x + dx * k}
          y={y + dy * k}
          width={22 * k}
          height={12 * k}
          rx={3 * k}
          fill={n % 2 ? color : c('input-bg')}
          stroke={c('court-wall')}
          strokeWidth={2 * k}
          transform={`rotate(${rot} ${x + dx * k} ${y + dy * k})`}
        />
      ))}
    </g>
  )
}

/* ---------------- Demo courts ---------------- */

function demoCourt(L: Layout, demo: NonNullable<SipaBoardProps['demo']>, rightIndex: number, removedIndex: number): Court {
  const steady = (() => {
    let s = 0.37
    return () => (s = (s * 9301 + 49297) % 1) // fixed, so the mockup is the same each time
  })()
  let ct = newCourt(L, { random: steady, carry: { hearts: demo === 'miss' || demo === 'right' || demo === 'wrong' ? 2 : 3, points: 120, rally: 6, bestRally: 9, misses: 1 } })
  const cols = L.tiles.length / 2
  const target = L.bricks[Math.max(0, rightIndex)]
  // A lane already broken under the target brick, plus a few strays.
  const tiles = ct.tiles.map((alive, t) => {
    const r = L.tiles[t]
    const under = r.x + r.w > target.x && r.x < target.x + target.w * 0.7
    return demo === 'serve' ? t !== cols + 3 && t !== cols + 10 : !(under || t === 2 || t === cols + 13) && alive
  })
  ct = { ...ct, tiles }
  const mid = (L.left + L.right) / 2
  const flying = (x: number, y: number, vx: number, vy: number): Court => ({ ...ct, serving: false, x, y, vx, vy })
  switch (demo) {
    case 'serve':
      return { ...ct, rally: 0 }
    case 'question':
      return flying(mid - (L.right - L.left) * 0.14, L.padY - (L.padY - L.top) * 0.45, -0.5, -1)
    case 'crack':
      return { ...flying(target.x + target.w / 2 + 20, L.tiles[0].y + (L.padY - L.top) * 0.3, 0.1, 1), lock: rightIndex, rally: 9 }
    case 'miss':
      return { ...ct, rally: 0, padX: mid + (L.right - L.left) * 0.2 }
    case 'help':
      return toStone(flying(mid + (L.right - L.left) * 0.1, L.padY - (L.padY - L.top) * 0.5, 0.5, -1), removedIndex)
    default:
      return { ...flying(target.x + target.w / 2 + 30, target.y + target.h + (L.padY - L.top) * 0.25, 0.3, 1), rally: 10 }
  }
}

/* ---------------- The board ---------------- */

/**
 * Sipa's court, the whole screen: the question card and HUD over the top,
 * the answer bricks and fiesta tiles, the sipa and the bilao. A
 * requestAnimationFrame loop runs the pure court simulation (court.ts) and
 * moves the sipa and bilao by writing transforms (no React render per frame).
 * Mouse: the bilao follows it, click serves. Touch: drag anywhere moves the
 * bilao (relative, so the finger never hides it), a tap serves. Keys: arrows
 * / A D move, Space serves, 1–4 serve toward that brick.
 */
export function SipaBoard({ q, number, teacher, subject, buddyName, w, h, short, touch, calm, paused, carry, onCarry, onChoose, onMoment, demo, handle }: SipaBoardProps) {
  const n = q.choices.length
  const long = q.choices.some((ch) => ch.length > (short ? 16 : 22))
  const L = useMemo(() => layoutOf(w, h, short, n, long), [w, h, short, n, long])
  const answered = q.picked != null
  const pickedIndex = answered ? q.choices.indexOf(q.picked!) : -1
  const rightIndex = q.choices.findIndex((ch) => ch === q.card.answer || ch.trim().toLowerCase() === q.card.answer.trim().toLowerCase())
  const removedIndex = q.removed ? q.choices.indexOf(q.removed) : -1

  const [court] = useState<Court>(() => {
    if (demo) return demoCourt(L, demo, Math.max(0, rightIndex), removedIndex >= 0 ? removedIndex : (rightIndex + 1) % n)
    // The first two questions are a little slower; calm motion is slower too.
    const ease = (number <= 2 ? 0.85 : 1) * (calm ? 0.85 : 1)
    return newCourt(L, { carry, ease })
  })
  const live = useRef<Court>(court)
  // What React shows (changes only on events, not every frame).
  const [tiles, setTiles] = useState<boolean[]>(court.tiles)
  const [lock, setLock] = useState(court.lock)
  const [hud, setHud] = useState<Carry>(() => carryOf(court))
  const [wide, setWide] = useState(court.wide > 0)
  const [serving, setServing] = useState(court.serving)
  const [pop, setPop] = useState<{ id: number; text: string; tone: 'gold' | 'wrong'; x: number; y: number } | null>(() =>
    demo === 'miss' ? { id: 0, text: 'Miss!', tone: 'wrong', x: (L.left + L.right) / 2 - (L.right - L.left) * 0.1, y: h - (short ? 36 : 56) } : null,
  )
  const [missed, setMissed] = useState(demo === 'miss')

  const rootRef = useRef<HTMLDivElement>(null)
  const ballRef = useRef<SVGGElement>(null)
  const padRef = useRef<SVGGElement>(null)
  const trailRef = useRef<SVGGElement>(null)
  const trail = useRef<[number, number][]>([])
  const input = useRef({ keys: new Set<string>(), padTo: null as number | null, serve: null as number | null, drag: null as { id: number; x: number; moved: number; at: number } | null, dir: 0 })

  const stone = removedIndex >= 0 ? removedIndex : court.stone

  // ---------- Drawing (refs only) ----------
  const draw = useCallback(
    (ct: Court) => {
      const ball = ballRef.current
      if (ball) {
        ball.setAttribute('transform', `translate(${ct.x.toFixed(1)} ${ct.y.toFixed(1)})`)
        const tassel = ball.querySelector('[data-tassel]')
        const sp = Math.hypot(ct.vx, ct.vy)
        const ang = sp > 0 ? (Math.atan2(-ct.vy, -ct.vx) * 180) / Math.PI : 90
        tassel?.setAttribute('transform', `rotate(${ang.toFixed(1)})`)
        ball.style.opacity = ct.chosen >= 0 ? '0' : '1'
      }
      const pad = padRef.current
      if (pad) pad.setAttribute('transform', `translate(${ct.padX.toFixed(1)} ${L.padY}) scale(${ct.wide > 0 ? WIDE_K : 1} 1)`)
      const tr = trailRef.current
      if (tr && !calm) {
        const pts = trail.current
        if (ct.serving || ct.chosen >= 0) pts.length = 0
        else {
          pts.push([ct.x, ct.y])
          if (pts.length > TRAIL * 2) pts.shift()
        }
        const dots = tr.children
        for (let i = 0; i < dots.length; i++) {
          const p = pts[i * 2]
          const el = dots[i] as SVGCircleElement
          if (!p) el.setAttribute('opacity', '0')
          else {
            el.setAttribute('cx', p[0].toFixed(1))
            el.setAttribute('cy', p[1].toFixed(1))
            el.setAttribute('opacity', String(0.12 + i * 0.07))
          }
        }
      }
    },
    [L.padY, calm],
  )

  useLayoutEffect(() => {
    draw(live.current)
  }, [draw])

  // ---------- Events from the loop ----------
  const eventsRef = useRef<(ct: Court, list: CourtEvent[]) => void>(() => {})
  const cb = useRef({ onCarry, onChoose, onMoment })
  useEffect(() => {
    cb.current = { onCarry, onChoose, onMoment }
  })
  useEffect(() => {
    eventsRef.current = (ct: Court, list: CourtEvent[]) => {
      let hudChanged = false
      for (const e of list) {
        if (e.kind === 'tile') {
          setTiles(ct.tiles)
          hudChanged = true
          if (e.power === 'wide') {
            setWide(true)
            cb.current.onMoment('wide')
          }
          if (e.power) {
            const t = L.tiles[e.index]
            setPop({ id: Date.now(), text: e.power === 'wide' ? 'Wide bilao!' : '+30', tone: 'gold', x: t.x + t.w / 2, y: t.y + t.h + 4 })
            if (e.power === 'star') cb.current.onMoment('star')
          }
        } else if (e.kind === 'crack') {
          setLock(e.index)
          cb.current.onMoment('crack')
        } else if (e.kind === 'stone') {
          cb.current.onMoment('stone')
        } else if (e.kind === 'bounce') {
          hudChanged = true
        } else if (e.kind === 'serve') {
          setServing(false)
          setMissed(false)
          cb.current.onMoment('play')
        } else if (e.kind === 'miss') {
          hudChanged = true
          setLock(-1)
          setServing(true)
          setMissed(true)
          setPop({ id: Date.now(), text: 'Miss!', tone: 'wrong', x: Math.max(L.left + 40, Math.min(L.right - 40, ct.padX)), y: h - (short ? 36 : 56) })
          cb.current.onMoment('miss')
        } else if (e.kind === 'wiped') {
          cb.current.onMoment('wiped')
        } else if (e.kind === 'choose') {
          const right = e.index === rightIndex
          const done = scored(ct, right)
          live.current = done
          setHud(carryOf(done))
          cb.current.onCarry(carryOf(done))
          cb.current.onChoose(e.index)
          return
        }
      }
      if (hudChanged) {
        setHud(carryOf(ct))
        cb.current.onCarry(carryOf(ct))
      }
    }
  }, [L, h, short, rightIndex])

  // The pop label fades by itself.
  useEffect(() => {
    if (!pop || demo) return
    const t = window.setTimeout(() => setPop(null), 1100)
    return () => window.clearTimeout(t)
  }, [pop, demo])

  // Buddy Help: one wrong brick turns to stone.
  useEffect(() => {
    if (removedIndex < 0) return
    live.current = toStone(live.current, removedIndex)
  }, [removedIndex])

  useImperativeHandle(handle, () => ({
    serveTo: (index: number) => {
      const ct = live.current
      if (!ct.serving || ct.chosen >= 0 || index >= L.bricks.length) return
      input.current.serve = angleTo(L, ct, index)
    },
  }))

  // Held keys.
  useEffect(() => {
    if (demo) return
    const tracked = new Set(['arrowleft', 'arrowright', 'a', 'd', ' '])
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (document.activeElement instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return
      const key = e.key.toLowerCase()
      if (!tracked.has(key)) return
      e.preventDefault()
      if (key === ' ') {
        if (!e.repeat) {
          const dir = (input.current.keys.has('arrowright') || input.current.keys.has('d') ? 1 : 0) - (input.current.keys.has('arrowleft') || input.current.keys.has('a') ? 1 : 0)
          input.current.serve = dir ? dir * 22 : (Math.random() - 0.5) * 24
        }
        return
      }
      input.current.keys.add(key)
      input.current.padTo = null
    }
    const up = (e: KeyboardEvent) => input.current.keys.delete(e.key.toLowerCase())
    const clear = () => input.current.keys.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
    }
  }, [demo])

  // ---------- The loop ----------
  const pausedRef = useRef(paused)
  useEffect(() => {
    pausedRef.current = paused
    if (paused) input.current.keys.clear()
  }, [paused])

  useEffect(() => {
    if (demo) return
    let raf = 0
    let last = performance.now()
    const frame = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000)
      last = now
      if (!pausedRef.current && live.current.chosen < 0) {
        const i = input.current
        const keys = i.keys
        const padDx = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0)
        if (padDx) i.dir = padDx
        const ct = tick(live.current, { padTo: i.padTo, padDx, serve: i.serve }, dt, L)
        i.serve = null
        live.current = ct
        if (ct.events.length) eventsRef.current(ct, ct.events)
        draw(live.current)
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [demo, draw, L])

  // Wide runs out: a small check twice a second (not every frame).
  useEffect(() => {
    if (!wide || demo) return
    const t = window.setInterval(() => {
      if (live.current.wide <= 0) setWide(false)
    }, 500)
    return () => window.clearInterval(t)
  }, [wide, demo])

  // ---------- Pointer input ----------
  const toDesign = (clientX: number) => {
    const rect = rootRef.current?.getBoundingClientRect()
    return rect ? ((clientX - rect.left) / rect.width) * w : clientX
  }
  const capture = (e: ReactPointerEvent<Element>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // A pointer that already ended: play on.
    }
  }
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (demo || answered || pausedRef.current) return
    if (e.target instanceof Element && e.target.closest('button')) return
    if (e.pointerType === 'mouse') {
      if (e.button !== 0) return
      input.current.padTo = toDesign(e.clientX)
      if (live.current.serving) input.current.serve = (Math.random() - 0.5) * 24
      return
    }
    input.current.drag = { id: e.pointerId, x: e.clientX, moved: 0, at: performance.now() }
    capture(e)
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (demo) return
    if (e.pointerType === 'mouse') {
      const onControl = e.target instanceof Element && e.target.closest('button')
      if (!onControl) input.current.padTo = toDesign(e.clientX)
      return
    }
    const d = input.current.drag
    if (d && d.id === e.pointerId) {
      const rect = rootRef.current?.getBoundingClientRect()
      const scale = rect ? w / rect.width : 1
      const dx = (e.clientX - d.x) * scale
      input.current.padTo = live.current.padX + dx * DRAG_GAIN
      input.current.drag = { ...d, x: e.clientX, moved: d.moved + Math.abs(dx) }
    }
  }
  const onPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = input.current.drag
    if (d && d.id === e.pointerId) {
      // A tap (not a drag) serves.
      if (e.type === 'pointerup' && d.moved < 14 && performance.now() - d.at < 450 && live.current.serving) input.current.serve = (Math.random() - 0.5) * 24
      input.current.drag = null
      input.current.padTo = null
    }
  }

  // ---------- Looks ----------
  type Look = 'idle' | 'crack' | 'gone' | 'wrong' | 'ring' | 'stone'
  const lookOf = (i: number): Look => {
    if (answered) {
      if (i === pickedIndex) return i === rightIndex ? 'gone' : 'wrong'
      if (pickedIndex !== rightIndex && i === rightIndex) return 'ring'
      return i === stone ? 'stone' : 'idle'
    }
    if (i === stone) return 'stone'
    if (i === lock) return 'crack'
    return 'idle'
  }

  const longPrompt = isLongPrompt(q.card.prompt)
  // Labels stay inside the court's walls.
  const edge = short ? 84 : 150
  const tagX = (x: number) => Math.max(L.left + edge, Math.min(L.right - edge, x))
  const pickedRect = pickedIndex >= 0 ? L.bricks[pickedIndex] : null
  const rightRect = rightIndex >= 0 ? L.bricks[rightIndex] : null
  const lockRect = lock >= 0 && !answered ? L.bricks[lock] : null
  const hint = answered
    ? null
    : missed
      ? short
        ? 'Missed! Your answer is safe.'
        : 'Missed! You lost a heart. Your answer is safe.'
      : serving
        ? touch
          ? 'Drag to move · Tap to serve'
          : 'Move the mouse to slide the bilao · Click to serve'
        : number <= 2
          ? 'Hit the same answer brick twice to choose it'
          : null

  return (
    <div
      ref={rootRef}
      className={styles.board}
      style={{ width: w, height: h }}
      data-touch={touch || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      <Backdrop w={w} h={h} L={L} short={short} />
      {!short && <div className={styles.veil} style={{ left: 0, width: L.left - 16 }} />}
      <div className={styles.veil} data-side="right" style={{ left: L.right + 12, width: Math.max(0, w - L.right - 12) }} />

      {/* the answer bricks */}
      {q.choices.map((ch, i) => {
        const r = L.bricks[i]
        const look = lookOf(i)
        const style: CSSProperties = { left: r.x, top: r.y, width: r.w, height: r.h, ['--brick' as string]: c(LETTER_COLORS[i]) }
        return (
          <div key={i} className={styles.brick} data-look={look} data-short={short || undefined} style={style} aria-label={`${LETTERS[i]}: ${ch}`}>
            <span className={styles.badge}>{LETTERS[i]}</span>
            <span className={styles.label} style={{ fontSize: labelSize(ch, short) }}>
              {ch}
            </span>
            {look === 'crack' && (
              <svg className={styles.crack} viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
                <path d="M88 0 L92 10 L86 18 L95 27 L90 40" />
                <path d="M92 10 L99 8" />
                <path d="M6 40 L10 30 L4 22 L12 14" />
              </svg>
            )}
            {look === 'stone' && (
              <span className={styles.stoneTag}>
                <PawPrint size={short ? 11 : 15} strokeWidth={2.6} fill="currentColor" aria-hidden="true" /> Not this one
              </span>
            )}
          </div>
        )
      })}

      {/* the fiesta tiles */}
      {L.tiles.map((t, i) =>
        tiles[i] ? (
          <div
            key={i}
            className={styles.tile}
            data-short={short || undefined}
            data-power={court.powers[i] ?? undefined}
            style={{ left: t.x, top: t.y, width: t.w, height: t.h, background: court.powers[i] ? undefined : c(TILE_COLORS[(i % (L.tiles.length / 2)) % TILE_COLORS.length]) }}
          >
            {court.powers[i] === 'wide' && <span className={styles.powerIcon}>↔</span>}
            {court.powers[i] === 'star' && <span className={styles.powerIcon}>★</span>}
          </div>
        ) : null,
      )}

      {/* the sipa, its trail and the bilao (moved by the loop) */}
      <svg className={styles.layer} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
        <g ref={trailRef} fill={c('court-line')}>
          {Array.from({ length: TRAIL }, (_, i) => (
            <circle key={i} r={L.ball * (0.3 + i * 0.1)} opacity="0" />
          ))}
        </g>
        <g ref={padRef}>
          <BilaoShape half={L.padHalf} ry={L.padRy} />
        </g>
        <g ref={ballRef}>
          <SipaBall r={L.ball} />
        </g>
        {answered && pickedRect && (
          <Pieces key={`p${pickedIndex}`} x={pickedRect.x + pickedRect.w / 2} y={pickedRect.y + pickedRect.h / 2} color={c(LETTER_COLORS[pickedIndex])} k={short ? 0.6 : 1} />
        )}
      </svg>

      {/* labels over the court */}
      {lockRect && (
        <span className={styles.tag} data-tone="lock" data-short={short || undefined} style={{ left: tagX(lockRect.x + lockRect.w / 2), top: L.tiles[L.tiles.length - 1].y + L.tiles[0].h + (short ? 8 : 14) }}>
          Hit {LETTERS[lock]} again to choose it!
        </span>
      )}
      {answered && pickedRect && pickedIndex === rightIndex && (
        <>
          <span className={styles.tag} data-tone="burst" data-short={short || undefined} style={{ left: tagX(pickedRect.x + pickedRect.w / 2), top: pickedRect.y + (short ? 2 : 8) }}>
            Tama!
          </span>
          <span className={styles.tag} data-tone="gold" data-short={short || undefined} style={{ left: tagX(pickedRect.x + pickedRect.w / 2), top: pickedRect.y + pickedRect.h + (short ? 6 : 14) }}>
            +50 points
          </span>
        </>
      )}
      {answered && pickedRect && pickedIndex !== rightIndex && (
        <>
          <span className={styles.tag} data-tone="wrong" data-short={short || undefined} style={{ left: tagX(pickedRect.x + pickedRect.w / 2), top: pickedRect.y + pickedRect.h + (short ? 4 : 10) }}>
            Not this one
          </span>
          {rightRect && (
            <span className={styles.tag} data-tone="right" data-short={short || undefined} style={{ left: tagX(rightRect.x + rightRect.w / 2), top: rightRect.y - (short ? 14 : 22) }}>
              Right answer
            </span>
          )}
        </>
      )}
      {pop && (
        <span key={pop.id} className={`${styles.tag} ${styles.pop}`} data-tone={pop.tone} data-short={short || undefined} style={{ left: tagX(pop.x), top: pop.y }}>
          {pop.text}
        </span>
      )}

      {/* the question card + HUD at the top of the court */}
      <div className={styles.topCol} data-short={short || undefined} style={{ left: L.left - (short ? 6 : 10), width: L.right - L.left + (short ? 12 : 20) }}>
        <div className={styles.card} data-short={short || undefined} data-long-prompt={longPrompt || undefined}>
          <div className={styles.head}>
            <span className={styles.num} aria-hidden="true">
              {number}
            </span>
            <span className={styles.ask}>Break the brick with the right answer</span>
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
          <span className={styles.chip} aria-label={`${hud.hearts} hearts`}>
            {[0, 1, 2].map((k) => (
              <Heart key={k} size={short ? 15 : 19} strokeWidth={2.6} className={k < hud.hearts ? styles.heartOn : styles.heartOff} aria-hidden="true" />
            ))}
          </span>
          <span className={styles.chip}>{hud.points} points</span>
          <span className={styles.chip} data-hot={hud.rally >= 8 || undefined}>
            <Zap size={short ? 14 : 18} strokeWidth={2.6} fill="currentColor" aria-hidden="true" /> Rally {hud.rally}
          </span>
          {wide && <span className={`${styles.chip} ${styles.wideChip}`}>↔ Wide</span>}
        </div>
      </div>
      {hint && (
        <div className={styles.hint} data-short={short || undefined} style={{ left: L.left + (short ? 6 : 16), top: h - (short ? 30 : 54) }}>
          {hint}
        </div>
      )}
    </div>
  )
}
