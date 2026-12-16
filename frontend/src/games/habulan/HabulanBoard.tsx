import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type Ref,
} from 'react'
import { PawPrint } from 'lucide-react'
import type { Emotion } from '../../companions/Companion'
import { KidRig } from '../../companions/wardrobe/KidRig'
import { followerOf, kidLook, lookYouExtras } from '../../setup/customizeData'
import { isLongPrompt } from '../longText'
import { isRight, wasHelped, type QuizQuestion } from '../quiz-show/quizRound'
import { estimate, fitLabels, LINE_H, type Measure } from '../tumbang-lata/canLabel'
import type { Player } from '../types'
import {
  BALE_R,
  balesFor,
  closeNest,
  HATCH_CORN,
  KID_START,
  MAX_YARD_W,
  newYard,
  PEN,
  resizeYard,
  SHOP,
  tick,
  WAKE_R,
  YARD_H,
  YARD_W,
  type ChickKind,
  type HenMode,
  type Input,
  type PerkId,
  type Perks,
  type Point,
  type Yard,
} from './yard'
import styles from './HabulanBoard.module.css'

/**
 * Habulan's board: the question card on top (one line on phones) and the
 * farmyard under it, as big as the slot allows (a 796x480 yard; on phones the
 * card is one line so the yard gets the room).
 *
 * The Student's OWN kid (their avatar in their Customize look) walks freely:
 * arrow keys / WASD, or drag anywhere for a thumb joystick. Each answer is an
 * egg in a nest with a sleeping hen beside it. Grab an egg, run it home to the
 * pen: that is the answer. The hen whose egg it is chases the kid; caught =
 * the egg goes back to its nest (never an answer). Walking close to a sleeping
 * hen fills her wake meter; full = she shoos the kid off for a moment.
 * Keys 1–4 and the nest buttons (keyboard, screen readers) walk the kid to
 * that nest and home by itself (hens and bales don't stop it).
 *
 * Smoothness: one requestAnimationFrame loop moves the kid and the hens
 * straight on the page (transforms only); React renders only when
 * something changes (an egg picked up, a hen wakes, …), never per frame.
 */

const LETTERS = ['A', 'B', 'C', 'D'] as const
const LETTER_COLORS = ['game-letter-a', 'game-letter-b', 'game-letter-c', 'game-letter-d']
const c = (name: string) => `var(--color-${name})`
const INK = c('card-border')

/** The kid's box (design units): it stands on its bottom middle. */
const KID = 118
const FEET = 0.03
/** The joystick: this many screen px of drag = full speed. */
const STICK_PX = 38
/** Text on the yard is never smaller than this on screen. */
const MIN_SCREEN_PX = 14
/** The sign under each nest: its width for 2, 3 or 4 answers. */
const SIGN_W: Record<number, number> = { 2: 210, 3: 176, 4: 150 }
const SIGN_PAD = 8
const SIGN_MAX_W = 220
/** Where the egg hatches in the pen (left of the gate, so the kid doesn't hide it). */
const HATCH: Point = { x: PEN.x - 36, y: PEN.y + 4 }
/** Where the chicks of this round stand in the pen. */
const CHICK_SPOTS: readonly Point[] = [
  { x: 92, y: 322 }, { x: 136, y: 352 }, { x: 70, y: 346 }, { x: 112, y: 306 },
  { x: 160, y: 334 }, { x: 52, y: 330 }, { x: 98, y: 368 }, { x: 140, y: 318 },
]

function fontMeasure(): Measure {
  const ctx = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  if (!ctx) return estimate
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim() || 'sans-serif'
  return (text, size) => {
    ctx.font = `600 ${size}px ${family}`
    return ctx.measureText(text).width * 1.02
  }
}

export interface HabulanHandle {
  /** Keys 1–4 and the nest buttons: walk to this nest, grab its egg and bring it home. */
  runTo: (index: number) => void
}

/** What just happened (the buddy's line follows it). */
export type YardMoment = 'sneak' | 'chase' | 'caught' | 'woke'

export interface HabulanBoardProps {
  q: QuizQuestion
  number: number
  teacher: string
  subject: string
  player: Player
  /** The board slot (design px). */
  w: number
  h: number
  short: boolean
  calm: boolean
  /** The stage's scale (design px → screen px), to keep text 14px or more on screen. */
  scale: number
  /** Pause is open: everything stops. */
  paused: boolean
  /** The chicks in the pen this round (the last one is this question's, once it hatched). */
  chicks: readonly ChickKind[]
  /** This question's egg hatched this chick (a right answer). */
  hatched: ChickKind | null
  corn: number
  perks: Perks
  onBuy: (id: PerkId) => void
  /** An egg reached the pen: its answer is the answer. */
  onDeliver: (index: number) => void
  onMoment: (moment: YardMoment) => void
  handle?: Ref<HabulanHandle>
}

/** What React shows (it changes only when one of these does). */
interface View {
  carrying: number | null
  modes: HenMode[]
  eggs: boolean[]
  stunned: boolean
  moved: boolean
}

const viewOf = (y: Yard, moved: boolean): View => ({
  carrying: y.carrying,
  modes: y.hens.map((h) => h.mode),
  eggs: y.nests.map((n) => n.egg),
  stunned: y.stun > 0,
  moved,
})
const sameView = (a: View, b: View) =>
  a.carrying === b.carrying &&
  a.stunned === b.stunned &&
  a.moved === b.moved &&
  a.modes.every((m, i) => m === b.modes[i]) &&
  a.eggs.every((e, i) => e === b.eggs[i])

const KEYS: Record<string, [number, number]> = {
  arrowleft: [-1, 0], a: [-1, 0],
  arrowright: [1, 0], d: [1, 0],
  arrowup: [0, -1], w: [0, -1],
  arrowdown: [0, 1], s: [0, 1],
}

export function HabulanBoard(props: HabulanBoardProps) {
  const { q, number, teacher, subject, player, w, h, short, calm, scale, paused, chicks, hatched, corn, perks, onBuy, onDeliver, onMoment, handle } = props
  const answered = q.picked !== null
  const rightIndex = q.choices.findIndex((ch) => isRight(q.card, ch))
  const pickedIndex = q.picked === null ? -1 : q.choices.indexOf(q.picked)
  const pickedRight = answered && q.right === true
  const follower = followerOf(player.buddy, player.buddyName, player.look, player.badges)
  const look = useMemo(() => kidLook(player.look, player.avatar), [player.look, player.avatar])
  const extras = useMemo(() => lookYouExtras(player.look), [player.look])

  const [touch] = useState(() => short || (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches))
  const playRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const kidRef = useRef<HTMLDivElement>(null)
  const kidBodyRef = useRef<HTMLDivElement>(null)
  const stickRef = useRef<HTMLDivElement>(null)
  const knobRef = useRef<HTMLSpanElement>(null)
  const henRefs = useRef<(SVGGElement | null)[]>([])
  const henBodyRefs = useRef<(SVGGElement | null)[]>([])
  const meterRefs = useRef<(SVGCircleElement | null)[]>([])
  const ringRefs = useRef<(SVGEllipseElement | null)[]>([])

  // The play area's size (layout px).
  const [area, setArea] = useState<{ w: number; h: number }>({ w: YARD_W, h: YARD_H })
  useLayoutEffect(() => {
    const el = playRef.current
    if (!el) return
    const measure = () => setArea({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // As big as the slot allows (the whole yard always shows: every answer is in view).
  // Wide play areas get a wider yard (everything right of the pen spreads out), so the yard fills the area.
  const worldW = Math.round(Math.max(YARD_W, Math.min(MAX_YARD_W, (area.w * YARD_H) / Math.max(1, area.h))))
  const k = Math.max(0.1, Math.min(area.w / worldW, area.h / YARD_H))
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

  const n = q.choices.length
  // Signs widen (up to SIGN_MAX_W) until no word is split and every answer fits in 3 lines.
  const { signW, fit } = useMemo(() => {
    const smallest = Math.min(minText, 21)
    const fitAt = (width: number) => fitLabels(q.choices, width - SIGN_PAD * 2 - 14, 3 * 21 * LINE_H, 21, smallest, measure)
    const whole = (f: ReturnType<typeof fitAt>) =>
      f.lines.every((lines, i) => lines.length <= 3 && lines.join(' ') === q.choices[i].trim().split(/\s+/).join(' '))
    let width = SIGN_W[Math.max(2, Math.min(4, n))]
    let f = fitAt(width)
    while (!whole(f) && width < SIGN_MAX_W) {
      width = Math.min(SIGN_MAX_W, width + 10)
      f = fitAt(width)
    }
    return { signW: width, fit: f }
  }, [q.choices, n, minText, measure])
  /** A sign's middle: under its nest, kept inside the yard. */
  const signX = (x: number) => Math.max(signW / 2 + 6, Math.min(worldW - signW / 2 - 6, x + 4))
  const closedIndex = q.removed ? q.choices.indexOf(q.removed) : -1

  // ---------- The yard (one loop, a ref-held state) ----------
  const yard = useRef<Yard | null>(null)
  const makeYard = () => {
    const y = newYard(n, closedIndex >= 0 ? [closedIndex] : [], number, worldW)
    // A question already answered (dev states): its egg is in the pen.
    return pickedIndex >= 0 ? { ...y, nests: y.nests.map((nest) => (nest.index === pickedIndex ? { ...nest, egg: false } : nest)) } : y
  }
  const [view, setView] = useState<View>(() => viewOf(makeYard(), false))
  const [burst, setBurst] = useState<{ n: number; text: string; at: Point; tone: 'bok' | 'woke' } | null>(null)

  const env = useRef({ k, paused, answered, perks, calm, onDeliver, onMoment, scale })
  useLayoutEffect(() => {
    env.current = { k, paused, answered, perks, calm, onDeliver, onMoment, scale }
  })

  // The play area was resized: the yard stretches with it.
  useEffect(() => {
    if (yard.current && yard.current.w !== worldW) yard.current = resizeYard(yard.current, worldW)
  }, [worldW])

  // Buddy Help mid-question: that nest is guarded now.
  useEffect(() => {
    if (closedIndex >= 0 && yard.current && !yard.current.nests[closedIndex]?.closed) yard.current = closeNest(yard.current, closedIndex)
  }, [closedIndex])

  // Input: held keys, the joystick, or walking by itself to a nest.
  const keys = useRef(new Set<string>())
  const stick = useRef<{ id: number; x: number; y: number; dx: number; dy: number } | null>(null)
  const auto = useRef<number | null>(null)

  useImperativeHandle(
    handle,
    () => ({
      runTo: (index: number) => {
        const y = yard.current
        if (!y || env.current.answered || env.current.paused) return
        const nest = y.nests[index]
        if (!nest || nest.closed) return
        if (y.carrying !== null && y.carrying !== index) return
        auto.current = index
      },
    }),
    [],
  )

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const key = e.key.toLowerCase()
      if (!KEYS[key]) return
      if (key.startsWith('arrow')) e.preventDefault()
      keys.current.add(key)
      auto.current = null
    }
    const onUp = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase())
    const clear = () => keys.current.clear()
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', clear)
    }
  }, [])

  // The loop.
  useEffect(() => {
    if (!yard.current) yard.current = makeYard()
    let raf = 0
    let last = performance.now()
    let walk = 0
    let shown: View = viewOf(yard.current, false)
    let moved = false
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const e = env.current
      let y = yard.current
      if (!y) return

      if (!e.paused) {
        // Where to go.
        let input: Input = { dx: 0, dy: 0 }
        for (const key of keys.current) {
          const d = KEYS[key]
          if (d) input = { dx: input.dx + d[0], dy: input.dy + d[1] }
        }
        const s = stick.current
        if (s && (s.dx || s.dy)) input = { dx: s.dx, dy: s.dy }
        let walkingAlone = false
        if (auto.current !== null && !input.dx && !input.dy) {
          const nest = y.nests[auto.current]
          const target = y.carrying === null ? (nest?.egg ? nest : null) : { x: PEN.x + 8, y: PEN.y }
          if (target) {
            const dx = target.x - y.kid.x
            const dy = (target.y - y.kid.y) / 0.62
            const len = Math.hypot(dx, dy) || 1
            input = { dx: dx / len, dy: dy / len }
            walkingAlone = true
          } else auto.current = null
        }
        if (input.dx || input.dy) moved = true

        y = tick(y, input, dt, { ...e.perks, auto: walkingAlone }, e.answered)
        yard.current = y
        for (const ev of y.events) {
          if (ev.kind === 'grab') e.onMoment('chase')
          else if (ev.kind === 'caught') {
            auto.current = null
            e.onMoment('caught')
            setBurst({ n: now, text: 'BOK!', at: { x: y.kid.x + (y.kid.x > y.w - 200 ? -110 : 110), y: y.kid.y - 70 }, tone: 'bok' })
          } else if (ev.kind === 'woke') {
            e.onMoment('woke')
            const hen = y.hens[ev.index]
            setBurst({ n: now, text: '!', at: { x: hen.at.x, y: hen.at.y - 78 }, tone: 'woke' })
          } else if (ev.kind === 'deliver') {
            auto.current = null
            e.onDeliver(ev.index)
          }
        }
        if (y.moving) walk += dt * 13
      }

      const next = viewOf(y, moved)
      if (!sameView(next, shown)) {
        shown = next
        setView(next)
      }

      // The kid.
      const kk = e.k
      const el = kidRef.current
      const body = kidBodyRef.current
      if (el && body) {
        el.style.transform = `translate3d(${(y.kid.x * kk).toFixed(2)}px, ${(y.kid.y * kk).toFixed(2)}px, 0)`
        const still = e.calm || !y.moving
        const bob = still ? 0 : Math.abs(Math.sin(walk)) * 6
        const lean = still ? 0 : (y.kidLeft ? -1 : 1) * 4 + Math.sin(walk) * 3
        const shake = y.stun > 0 && !e.calm ? Math.sin(now / 30) * 4 : 0
        body.style.transform = `translate(${(shake * kk).toFixed(2)}px, ${(-bob * kk).toFixed(2)}px) rotate(${lean.toFixed(2)}deg)`
      }

      // The hens.
      y.hens.forEach((hen, i) => {
        const g = henRefs.current[i]
        const b = henBodyRefs.current[i]
        if (g) g.setAttribute('transform', `translate(${hen.at.x.toFixed(1)} ${hen.at.y.toFixed(1)})`)
        if (b) {
          const running = hen.mode === 'chase' || hen.mode === 'shoo' || hen.mode === 'back'
          const hop = running && !e.calm ? Math.abs(Math.sin(now / 70 + i)) * 5 : 0
          const flap = hen.mode === 'chase' && hen.t < 0.7 && !e.calm ? Math.sin(now / 40) * 3 : 0
          b.setAttribute('transform', `translate(${flap.toFixed(1)} ${(-hop).toFixed(1)}) scale(${hen.left ? 1 : -1} 1)`)
        }
        const meter = meterRefs.current[i]
        if (meter) meter.style.strokeDashoffset = String(1 - hen.wake)
        const ring = ringRefs.current[i]
        if (ring) ring.style.opacity = hen.mode === 'sleep' ? String(0.35 + 0.65 * hen.wake) : '0'
      })
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
    // The loop reads everything else from refs; it starts once per board.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Bursts fade.
  useEffect(() => {
    if (!burst) return
    const id = window.setTimeout(() => setBurst(null), 1100)
    return () => window.clearTimeout(id)
  }, [burst])

  // Pause or an answer: let go of everything held.
  useEffect(() => {
    if (!paused && !answered) return
    keys.current.clear()
    stick.current = null
    auto.current = null
    if (stickRef.current) stickRef.current.hidden = true
  }, [paused, answered])

  // ---------- The joystick: press anywhere, drag toward where to go ----------
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (answered || paused || e.button > 0 || stick.current) return
    stick.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }
    auto.current = null
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const box = boxRef.current?.getBoundingClientRect()
    const s = stickRef.current
    if (box && s) {
      const sc = env.current.scale || 1
      s.style.left = `${(e.clientX - box.left) / sc}px`
      s.style.top = `${(e.clientY - box.top) / sc}px`
      s.hidden = false
      if (knobRef.current) knobRef.current.style.transform = 'translate(-50%, -50%)'
    }
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const s = stick.current
    if (!s || e.pointerId !== s.id) return
    let dx = (e.clientX - s.x) / STICK_PX
    let dy = (e.clientY - s.y) / STICK_PX
    const len = Math.hypot(dx, dy)
    if (len > 1) {
      dx /= len
      dy /= len
    }
    s.dx = len < 0.18 ? 0 : dx
    s.dy = len < 0.18 ? 0 : dy
    const knob = knobRef.current
    if (knob) knob.style.transform = `translate(calc(-50% + ${(dx * 30).toFixed(1)}px), calc(-50% + ${(dy * 30).toFixed(1)}px))`
  }
  const onPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== stick.current?.id) return
    stick.current = null
    if (stickRef.current) stickRef.current.hidden = true
  }

  const nests = useMemo(() => newYard(n, [], 1, worldW).nests, [n, worldW])
  const bales = useMemo(() => balesFor(worldW), [worldW])
  const tagSize = Math.max(18, Math.min(minText, 22))
  const lineH = fit.size * LINE_H
  const signH = (i: number) => Math.max(42, fit.lines[i].length * lineH + 16)
  const signTop = (i: number) => nests[i].y + 20
  /** A tag under a sign, or over its hen when the sign is at the bottom of the yard. */
  const tagY = (i: number) => (signTop(i) + signH(i) + 22 <= YARD_H - 18 ? signTop(i) + signH(i) + 22 : nests[i].y - 92)
  const showRight = answered && !pickedRight && rightIndex >= 0

  const emotion: Emotion = answered ? (pickedRight ? 'happy' : 'sad') : view.stunned ? 'surprised' : view.carrying !== null ? 'surprised' : 'calm'
  const waking = view.modes.some((m) => m === 'shoo')
  // The hint on top of the yard (shorter on phones, in the top right corner).
  // The hint on top of the yard (shorter on phones, in the top right corner): what to do next.
  const pill = answered
    ? null
    : burst?.tone === 'bok'
      ? short
        ? 'Caught! Try again!'
        : 'Caught! The egg went back. Try again!'
      : view.carrying !== null
        ? short
          ? 'Run home to the pen!'
          : 'Got it! Run home to the pen!'
        : waking
          ? short
            ? 'She woke up!'
            : 'She woke up! Back off a little.'
          : !view.moved
            ? short
              ? 'Drag to walk to an egg!'
              : 'Arrow keys to walk. Walk onto an egg to grab it!'
            : number <= 2
              ? short
                ? 'Walk onto an egg!'
                : 'Walk onto the right egg to grab it!'
              : null
  /** Arrows: over the eggs on the first two questions (until one is picked up), over the pen while carrying one. */
  const eggArrows = !answered && view.carrying === null && number <= 2
  const penArrow = !answered && view.carrying !== null

  const penChicks = hatched ? chicks.slice(0, -1) : chicks

  return (
    <div className={styles.board} style={{ width: w, height: h }} data-calm={calm || undefined} data-phase={answered ? (pickedRight ? 'hatched' : 'empty') : view.carrying !== null ? 'carry' : 'sneak'}>
      <div className={styles.card} data-short={short || undefined} data-long-prompt={isLongPrompt(q.card.prompt) ? '1' : undefined}>
        <div className={styles.head}>
          <span className={styles.num} aria-hidden="true">
            {number}
          </span>
          <span className={styles.ask}>Bring home the right egg</span>
          {wasHelped(q) && (
            <span className={styles.helped}>
              <PawPrint size={14} strokeWidth={2.6} fill="currentColor" aria-hidden="true" /> {follower.name} helped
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

      <div
        ref={playRef}
        className={styles.play}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onPointerEnd}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div ref={boxRef} className={styles.box} style={{ width: worldW * k, height: YARD_H * k }}>
          <div className={styles.world} style={{ width: worldW * k, height: YARD_H * k }}>
            <svg viewBox={`0 0 ${worldW} ${YARD_H}`} className={styles.svg} aria-hidden="true">
              <Ground w={worldW} />
              <Pen chicks={penChicks} calm={calm} />
              {bales.map((b, i) => (
                <Bale key={i} x={b.x} y={b.y} />
              ))}
              {nests.map((nest, i) => (
                <g key={`n${i}`}>
                  <Nest x={nest.x} y={nest.y} />
                  {view.eggs[i] && <Egg x={nest.x} y={nest.y - 10} i={i} />}
                </g>
              ))}
              {/* The hens: moved every frame by the loop (their pose changes only with their mode). */}
              {nests.map((nest, i) => {
                const mode = view.modes[i]
                const home = { x: nest.x - 42, y: nest.y + 6 }
                return (
                  <g key={`h${i}`}>
                    <ellipse
                      ref={(el) => {
                        ringRefs.current[i] = el
                      }}
                      cx={home.x}
                      cy={home.y}
                      rx={WAKE_R}
                      ry={WAKE_R / 2}
                      fill="none"
                      stroke={c('farm-zzz')}
                      strokeWidth="2"
                      strokeDasharray="5 6"
                      style={{ opacity: mode === 'sleep' ? 0.35 : 0 }}
                    />
                    <g
                      ref={(el) => {
                        henRefs.current[i] = el
                      }}
                      transform={`translate(${home.x} ${home.y})`}
                    >
                      <g
                        ref={(el) => {
                          henBodyRefs.current[i] = el
                        }}
                        transform="scale(-1 1)"
                      >
                        <Hen awake={mode !== 'sleep'} alarmed={mode === 'chase' || mode === 'shoo'} />
                      </g>
                      {mode === 'sleep' && (
                        <>
                          <g className={calm ? undefined : styles.zzz}>
                            <Zzz x={-4} y={-56} />
                          </g>
                          <g transform="translate(-30 -70)">
                            <circle r="9" fill={c('input-bg')} stroke={INK} strokeWidth="2" />
                            <circle
                              ref={(el) => {
                                meterRefs.current[i] = el
                              }}
                              r="4.5"
                              fill="none"
                              stroke={c('farm-warn')}
                              strokeWidth="9"
                              pathLength={1}
                              strokeDasharray="1 1"
                              transform="rotate(-90)"
                              style={{ strokeDashoffset: 1 }}
                            />
                          </g>
                        </>
                      )}
                    </g>
                  </g>
                )
              })}
              {/* The answer signs, in front of their nests. */}
              {nests.map((nest, i) => (
                <Sign
                  key={`s${i}`}
                  x={signX(nest.x)}
                  y={signTop(i)}
                  w={signW}
                  h={signH(i)}
                  i={i}
                  lines={fit.lines[i]}
                  size={fit.size}
                  letterSize={Math.max(16, Math.min(minText, 20))}
                  state={
                    i === closedIndex
                      ? 'closed'
                      : answered && i === rightIndex
                        ? 'right'
                        : !answered && view.carrying === i
                          ? 'carry'
                          : undefined
                  }
                />
              ))}
              {nests.map((nest, i) =>
                i === closedIndex ? (
                  <Tag key={`t${i}`} x={signX(nest.x)} y={tagY(i)} text="Not this one" tone="help" size={tagSize} maxX={worldW} />
                ) : showRight && i === rightIndex ? (
                  <Tag key={`t${i}`} x={signX(nest.x)} y={tagY(i)} text="Right answer" tone="right" size={tagSize} maxX={worldW} />
                ) : null,
              )}
            </svg>

            {/* The Student's own kid: moved every frame by the loop (transforms only). */}
            <div
              ref={kidRef}
              className={styles.kid}
              style={{ transform: `translate3d(${KID_START.x * k}px, ${KID_START.y * k}px, 0)`, zIndex: 1 }}
              aria-hidden="true"
            >
              <span className={styles.kidShadow} style={{ left: -30 * k, top: -7 * k, width: 60 * k, height: 14 * k }} />
              <div
                ref={kidBodyRef}
                className={styles.kidBody}
                style={{ left: (-KID * k) / 2, bottom: -FEET * KID * k, width: KID * k, height: KID * k, transformOrigin: `50% ${100 - FEET * 100}%` }}
              >
                <KidRig kid={player.avatar} look={look} extras={extras} emotion={emotion} className={styles.rig} />
                {view.carrying !== null && (
                  <svg className={styles.carry} viewBox="-20 -20 40 40" style={{ left: KID * 0.62 * k, top: KID * 0.3 * k, width: 40 * k, height: 40 * k }}>
                    <Egg x={0} y={0} i={view.carrying} />
                  </svg>
                )}
              </div>
            </div>

            {/* Over the kid: the hatch in the pen and the bursts. */}
            <svg viewBox={`0 0 ${worldW} ${YARD_H}`} className={styles.layer} style={{ zIndex: 2 }} aria-hidden="true">
              {/* The egg hatches in the pen. */}
              {answered && pickedIndex >= 0 && (
                <g className={calm ? undefined : styles.pop}>
                  {pickedRight && hatched ? (
                    <>
                      <Egg x={HATCH.x} y={HATCH.y + 6} i={pickedIndex} cracked />
                      <g className={calm ? undefined : styles.hatch}>
                        <Chick x={HATCH.x} y={HATCH.y - 8} tone={hatched} big />
                      </g>
                      <Burst x={Math.max(130, HATCH.x + 60)} y={HATCH.y - 150} text={hatched === 'yellow' ? 'New chick!' : 'Rare chick!'} />
                    </>
                  ) : (
                    <>
                      <Egg x={HATCH.x} y={HATCH.y} i={pickedIndex} cracked />
                      <Tag x={PEN.x + 140} y={PEN.y + 40} text="Empty shell" tone="wrong" size={tagSize} />
                    </>
                  )}
                </g>
              )}
              {eggArrows &&
                nests.map((nest, i) => (view.eggs[i] ? <Arrow key={`a${i}`} x={nest.x} y={nest.y - 34} calm={calm} /> : null))}
              {penArrow && (
                <>
                  <Arrow x={PEN.x} y={PEN.y - PEN.hh - 18} calm={calm} big />
                  <Tag x={PEN.x} y={PEN.y - PEN.hh - 96} text="Home!" tone="gold" size={tagSize} maxX={worldW} />
                </>
              )}
              {burst && (
                <g key={burst.n} className={calm ? undefined : styles.pop}>
                  {burst.tone === 'bok' ? (
                    <Burst x={Math.max(110, Math.min(worldW - 110, burst.at.x))} y={Math.max(60, burst.at.y)} text="BOK!" color={c('farm-bok')} />
                  ) : (
                    <Bang x={burst.at.x} y={burst.at.y} />
                  )}
                </g>
              )}
            </svg>

            {/* The nests as buttons, for the keyboard and screen readers (the kid walks there by itself). */}
            <div className={styles.nests} role="group" aria-label="Nests: bring home the right egg">
              {nests.map((nest, i) => {
                const choice = q.choices[i]
                const closed = i === closedIndex
                return (
                  <button
                    key={choice}
                    type="button"
                    className={styles.nestButton}
                    style={{ left: (signX(nest.x) - signW / 2) * k, top: (nest.y - 30) * k, width: signW * k, height: (signH(i) + 50) * k }}
                    disabled={answered || closed}
                    aria-label={`${LETTERS[i]}: ${choice}${closed ? `, not this one (${follower.name} helped)` : ''}${answered && i === rightIndex ? ', right answer' : ''}${answered && i === pickedIndex && i !== rightIndex ? ', your egg, not right' : ''}`}
                    onClick={() => {
                      const y = yard.current
                      if (!answered && !closed && y && (y.carrying === null || y.carrying === i)) auto.current = i
                    }}
                  />
                )
              })}
            </div>
          </div>

          {pill && (
            <p className={styles.pill} data-short={short || undefined} style={{ fontSize: Math.max(15, tagSize * k) }}>
              {pill}
            </p>
          )}

          {/* Corn and chicks this round (top left), the round-only shop (bottom left). */}
          <div className={styles.counts} data-short={short || undefined}>
            <span className={styles.count} aria-label={`${corn} corn`}>
              <CornIcon /> {corn}
              {hatched && (
                <b key={hatched} className={styles.gain}>
                  +{HATCH_CORN[hatched]}
                </b>
              )}
            </span>
            <span className={styles.count} aria-label={`${chicks.length} ${chicks.length === 1 ? 'chick' : 'chicks'}`}>
              <ChickIcon /> {chicks.length}
            </span>
          </div>
          <div className={styles.hud} data-short={short || undefined} onPointerDown={(e) => e.stopPropagation()}>
            {SHOP.map((item) => {
              const owned = perks[item.id]
              return (
                <button
                  key={item.id}
                  type="button"
                  className={styles.buy}
                  data-owned={owned || undefined}
                  disabled={owned || corn < item.cost}
                  onClick={() => onBuy(item.id)}
                  aria-label={owned ? `${item.name}: on for this round` : `Buy ${item.name} for ${item.cost} corn: ${item.line}, this round only`}
                >
                  {item.name}
                  <small>{owned ? 'On this round' : `${item.cost} corn · ${item.line}`}</small>
                </button>
              )
            })}
          </div>

          {/* Phones and tablets: a joystick always shows (press it, or anywhere, and drag). */}
          {touch && !answered && (
            <div className={styles.stickRest} aria-hidden="true">
              <span className={styles.knob} />
            </div>
          )}
          <div ref={stickRef} className={styles.stick} hidden aria-hidden="true">
            <span ref={knobRef} className={styles.knob} />
          </div>
        </div>
      </div>
      <p className="visually-hidden" aria-live="polite">
        {burst?.tone === 'bok' ? 'Caught! The egg went back to its nest.' : view.carrying !== null ? `You have egg ${LETTERS[view.carrying]}. Run home to the pen.` : ''}
      </p>
    </div>
  )
}

// ---------- Drawing pieces ----------

/** The grass, the yard (a big diamond seen at a slant) and its faint tiles. */
function Ground({ w }: { w: number }) {
  const top = { x: w / 2, y: 30 }
  const right = { x: w - 6, y: 252 }
  const bottom = { x: w / 2, y: 474 }
  const left = { x: 6, y: 252 }
  const lerp = (a: Point, b: Point, t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
  return (
    <g>
      <rect width={w} height={YARD_H} fill={c('farm-grass')} />
      <polygon points={[top, right, bottom, left].map((p) => `${p.x},${p.y}`).join(' ')} fill={c('farm-yard')} stroke={c('farm-yard-edge')} strokeWidth="4" />
      <g stroke={c('farm-tile')} strokeWidth="1.5">
        {Array.from({ length: 9 }, (_, i) => {
          const t = (i + 1) / 10
          const a = lerp(left, top, t)
          const b = lerp(bottom, right, t)
          const p = lerp(left, bottom, t)
          const q = lerp(top, right, t)
          return (
            <g key={i}>
              <path d={`M${a.x} ${a.y} L${b.x} ${b.y}`} />
              <path d={`M${p.x} ${p.y} L${q.x} ${q.y}`} />
            </g>
          )
        })}
      </g>
      {/* tufts of grass */}
      {[[60, 120], [w - 56, 110], [w - 76, 430], [250, 450], [w * 0.73, 470], [40, 440]].map(([x, y], i) => (
        <path key={i} d={`M${x - 8} ${y} q4 -14 8 -2 q2 -14 6 0 q4 -12 8 2`} stroke={c('farm-yard-edge')} strokeWidth="3" fill="none" strokeLinecap="round" />
      ))}
    </g>
  )
}

/** A hen facing left, asleep (eyes shut) or awake (wing up). */
function Hen({ awake, alarmed }: { awake: boolean; alarmed: boolean }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <ellipse cy="2" rx="30" ry="9" fill={c('card-border')} opacity="0.14" />
      <path d="M18 -26 q16 -14 12 -30 q-8 8 -14 6 q2 10 -6 14 Z" fill={c('farm-hen-tail')} stroke={INK} strokeWidth="2" />
      <ellipse cx="0" cy="-20" rx="26" ry="20" fill={c('farm-hen')} stroke={INK} strokeWidth="2.5" />
      {awake ? (
        <path d="M6 -28 q18 -24 30 -16 q-8 4 -6 10 q-10 -2 -24 6 Z" fill={c('farm-hen-wing')} stroke={INK} strokeWidth="2" />
      ) : (
        <path d="M-4 -22 q12 -10 22 0 q-10 10 -22 0 Z" fill={c('farm-hen-wing')} stroke={INK} strokeWidth="2" />
      )}
      <g transform={awake ? 'translate(-20 -38)' : 'translate(-18 -32)'}>
        <path d="M-4 -14 q3 -8 7 -2 q3 -7 7 0 q4 -5 5 3 Z" fill={c('farm-hen-comb')} stroke={INK} strokeWidth="1.8" />
        <circle r="12" fill={c('farm-hen')} stroke={INK} strokeWidth="2.5" />
        <path d="M-11 0 l-9 3 l9 3 Z" fill={c('farm-hen-beak')} stroke={INK} strokeWidth="1.8" />
        <path d="M-8 6 q-2 6 2 8 q3 -4 0 -8 Z" fill={c('farm-hen-comb')} />
        {awake ? <circle cx="-3" cy="-2" r={alarmed ? 3.6 : 2.6} fill={c('farm-eye')} /> : <path d="M-7 -2 q4 3 8 0" stroke={INK} strokeWidth="2" fill="none" />}
        {alarmed && <path d="M-9 -9 l7 3" stroke={INK} strokeWidth="2.2" />}
      </g>
      <path d="M-6 0 v-4 M6 0 v-4" stroke={c('farm-hen-feet')} strokeWidth="3" />
    </g>
  )
}

function Zzz({ x, y }: Point) {
  return (
    <g fontFamily="var(--font-display)" fontWeight="700" fill={c('farm-zzz')}>
      <text x={x} y={y} fontSize="15">
        z
      </text>
      <text x={x + 10} y={y - 12} fontSize="19">
        z
      </text>
      <text x={x + 22} y={y - 28} fontSize="23">
        Z
      </text>
    </g>
  )
}

function Egg({ x, y, i, cracked }: Point & { i: number; cracked?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cy="12" rx="15" ry="5" fill={c('card-border')} opacity="0.12" />
      <path d="M0 -14 C11 -14 15 2 13 7 C11 13 5 15 0 15 C-5 15 -11 13 -13 7 C-15 2 -11 -14 0 -14 Z" fill={c('farm-egg')} stroke={INK} strokeWidth="2.2" />
      {cracked ? (
        <path d="M-13 1 l5 -5 l5 5 l5 -5 l5 5 l6 -4" stroke={INK} strokeWidth="2" fill="none" />
      ) : (
        <>
          <circle cy="2" r="8.5" fill={c(LETTER_COLORS[i])} />
          <text y="7" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="700" fontSize="13" fill={c('input-bg')}>
            {LETTERS[i]}
          </text>
        </>
      )}
    </g>
  )
}

function Nest({ x, y }: Point) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse rx="26" ry="11" fill={c('farm-nest')} stroke={INK} strokeWidth="2.2" />
      <ellipse cy="-2" rx="17" ry="6" fill={c('farm-nest-in')} />
      {[-18, -8, 4, 14].map((dx, k) => (
        <path key={k} d={`M${dx} ${-6 + (k % 2) * 3} q6 -4 12 0`} stroke={c('farm-nest-straw')} strokeWidth="2" fill="none" />
      ))}
    </g>
  )
}

const CHICK_FILL: Record<ChickKind, string> = { yellow: 'farm-chick', blue: 'farm-chick-blue', gold: 'farm-chick-gold' }

function Chick({ x, y, tone = 'yellow', big }: Point & { tone?: ChickKind; big?: boolean }) {
  const fill = c(CHICK_FILL[tone])
  return (
    <g transform={`translate(${x} ${y}) scale(${big ? 1.8 : 1})`} strokeLinejoin="round">
      <ellipse cy="1" rx="11" ry="3.5" fill={c('card-border')} opacity="0.12" />
      <ellipse cy="-9" rx="10" ry="9" fill={fill} stroke={INK} strokeWidth="1.8" />
      <circle cx="-5" cy="-17" r="6.5" fill={fill} stroke={INK} strokeWidth="1.8" />
      <path d="M-11 -17 l-5 2 l5 2 Z" fill={c('farm-chick-beak')} />
      <circle cx="-6" cy="-18" r="1.6" fill={c('farm-eye')} />
      {tone === 'gold' && <path d="M-9 -24 l2 -6 l3 4 l3 -5 l2 6" fill={c('farm-chick')} stroke={INK} strokeWidth="1.4" />}
    </g>
  )
}

/** A hay bale (a box seen at a slant): the kid walks around it. */
function Bale({ x, y }: Point) {
  const r = BALE_R
  return (
    <g transform={`translate(${x} ${y})`} stroke={INK} strokeWidth="2" strokeLinejoin="round">
      <ellipse cy="10" rx={r + 4} ry="12" fill={c('card-border')} opacity="0.12" stroke="none" />
      <path d={`M${-r} -10 L0 -27 L${r} -10 L0 7 Z`} fill={c('farm-bale-top')} />
      <path d={`M${-r} -10 L0 7 V27 L${-r} 10 Z`} fill={c('farm-bale-left')} />
      <path d={`M${r} -10 L0 7 V27 L${r} 10 Z`} fill={c('farm-bale-right')} />
      <path d="M-17 -18 L17 -2 M-17 2 V18" stroke={c('farm-bale-line')} />
    </g>
  )
}

/** The pen: a bamboo fence around a straw diamond, open toward the yard, with this round's chicks. */
function Pen({ chicks, calm }: { chicks: readonly ChickKind[]; calm: boolean }) {
  const { x, y, hw, hh } = PEN
  const pts: [number, number][] = [
    [x, y - hh],
    [x + hw, y],
    [x, y + hh],
    [x - hw, y],
  ]
  const posts: [number, number][] = []
  for (let e = 0; e < 4; e++) {
    const [ax, ay] = pts[e]
    const [bx, by] = pts[(e + 1) % 4]
    for (let t = 0; t <= 4; t++) {
      // The gate: the middle of the edge that faces the yard stays open.
      if (e === 0 && (t === 1 || t === 2 || t === 3)) continue
      posts.push([ax + ((bx - ax) * t) / 4, ay + ((by - ay) * t) / 4])
    }
  }
  return (
    <g>
      <polygon points={pts.map((p) => p.join(',')).join(' ')} fill={c('farm-straw')} stroke={c('farm-straw-line')} strokeWidth="3" />
      {Array.from({ length: 16 }, (_, k) => (
        <path key={k} d={`M${x - 60 + ((k * 37) % 120)} ${y - 20 + ((k * 23) % 40)} l8 -3`} stroke={c('farm-straw-line')} strokeWidth="2.5" strokeLinecap="round" />
      ))}
      {chicks.map((kind, k) => {
        const spot = CHICK_SPOTS[k % CHICK_SPOTS.length]
        return (
          <g key={k} className={calm ? undefined : styles.chick} style={{ animationDelay: `${-k * 0.45}s` }}>
            <Chick x={spot.x} y={spot.y} tone={kind} />
          </g>
        )
      })}
      {posts
        .sort((a, b) => a[1] - b[1])
        .map(([px, py], k) => (
          <rect key={k} x={px - 3.5} y={py - 26} width="7" height="28" rx="3" fill={c('farm-post')} stroke={INK} strokeWidth="1.6" />
        ))}
      <path d={`M${pts[3][0]} ${pts[3][1] - 16} L${pts[0][0]} ${pts[0][1] - 16}`} stroke={c('farm-post')} strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d={`M${pts[3][0]} ${pts[3][1] - 16} L${pts[2][0]} ${pts[2][1] - 16} L${pts[1][0]} ${pts[1][1] - 16}`} stroke={c('farm-post')} strokeWidth="5" fill="none" strokeLinecap="round" />
    </g>
  )
}

function Sign({
  x,
  y,
  w,
  h,
  i,
  lines,
  size,
  letterSize,
  state,
}: Point & { w: number; h: number; i: number; lines: string[]; size: number; letterSize: number; state?: 'right' | 'carry' | 'closed' }) {
  const lineH = size * LINE_H
  const textTop = y + h / 2 - ((lines.length - 1) * lineH) / 2 + size * 0.36
  return (
    <g opacity={state === 'closed' ? 0.45 : 1}>
      <rect x={x - 3} y={y - 16} width="6" height="16" fill={c('farm-post')} />
      {(state === 'right' || state === 'carry') && (
        <rect
          x={x - w / 2 - 7}
          y={y - 7}
          width={w + 14}
          height={h + 14}
          rx="16"
          fill="none"
          stroke={c(state === 'right' ? 'game-right' : 'farm-warn')}
          strokeWidth="5"
          strokeDasharray={state === 'carry' ? '10 7' : undefined}
        />
      )}
      <rect x={x - w / 2} y={y} width={w} height={h} rx="12" fill={c(state === 'right' ? 'game-right-bg' : 'input-bg')} stroke={c(LETTER_COLORS[i])} strokeWidth="4.5" />
      <rect x={x - w / 2} y={y} width={w} height={h} rx="12" fill="none" stroke={INK} strokeWidth="2" />
      {lines.map((l, n) => (
        <text key={n} x={x + 7} y={textTop + n * lineH} textAnchor="middle" fontFamily="var(--font-display)" fontWeight="600" fontSize={size} fill={c('text')}>
          {l}
        </text>
      ))}
      <g transform={`translate(${x - w / 2 + 2} ${y})`}>
        <circle r={letterSize * 0.78} fill={c(LETTER_COLORS[i])} stroke={c('input-bg')} strokeWidth="3" />
        <text y={letterSize * 0.36} textAnchor="middle" fontFamily="var(--font-display)" fontWeight="700" fontSize={letterSize} fill={c('input-bg')}>
          {LETTERS[i]}
        </text>
      </g>
    </g>
  )
}

function Burst({ x, y, text, color = c('lata-burst') }: Point & { text: string; color?: string }) {
  const rx = Math.max(1.6, text.length * 0.2)
  const pts = Array.from({ length: 20 }, (_, n) => {
    const a = (n / 20) * Math.PI * 2
    const r = n % 2 ? 28 : 42
    return `${(x + Math.cos(a) * r * rx).toFixed(1)},${(y + Math.sin(a) * r).toFixed(1)}`
  }).join(' ')
  return (
    <g>
      <polygon points={pts} fill={color} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <text x={x} y={y + 9} textAnchor="middle" fontFamily="var(--font-display)" fontWeight="700" fontSize="25" fill={c('text')}>
        {text}
      </text>
    </g>
  )
}

/** A bouncing arrow pointing down at (x, y): where to go. */
function Arrow({ x, y, calm, big }: Point & { calm: boolean; big?: boolean }) {
  const s = big ? 1.4 : 1
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className={calm ? undefined : styles.bob}>
        <path d="M-9 -34 h18 v16 h11 L0 0 L-20 -18 h11 Z" fill={c('farm-warn')} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      </g>
    </g>
  )
}

/** A hen just woke up. */
function Bang({ x, y }: Point) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="17" fill={c('warn-bg')} stroke={c('farm-warn')} strokeWidth="3" />
      <text y="9" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="700" fontSize="26" fill={c('text')}>
        !
      </text>
    </g>
  )
}

function Tag({ x, y, text, tone, size, maxX = YARD_W }: Point & { text: string; tone: 'help' | 'right' | 'wrong' | 'gold'; size: number; maxX?: number }) {
  const w = text.length * size * 0.55 + (tone === 'help' ? 50 : 28)
  const hh = size + 16
  const cx = Math.max(w / 2 + 6, Math.min(maxX - w / 2 - 6, x))
  const cy = Math.max(hh / 2 + 4, y)
  const fill = tone === 'right' ? 'game-right-pill' : tone === 'wrong' ? 'game-wrong-bg' : tone === 'gold' ? 'warn-bg' : 'warn-bg'
  const stroke = tone === 'right' ? 'game-right-pill' : tone === 'wrong' ? 'game-wrong' : tone === 'gold' ? 'farm-warn' : 'button-border'
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <rect x={-w / 2} y={-hh / 2} width={w} height={hh} rx={hh / 2.4} fill={c(fill)} stroke={c(stroke)} strokeWidth="2.5" />
      {tone === 'help' && (
        <g transform={`translate(${-w / 2 + 21} 0)`} fill={c('button-border')}>
          <circle cy="4" r="6.5" />
          <circle cx="-7.5" cy="-5.5" r="3.3" />
          <circle cx="0" cy="-9.5" r="3.3" />
          <circle cx="7.5" cy="-5.5" r="3.3" />
        </g>
      )}
      <text x={tone === 'help' ? 12 : 0} y={size * 0.36} textAnchor="middle" fontFamily="var(--font-display)" fontWeight="600" fontSize={size} fill={c(tone === 'right' ? 'text-on-dark' : 'text')}>
        {text}
      </text>
    </g>
  )
}

function CornIcon() {
  return (
    <svg width="1.1em" height="1.3em" viewBox="-11 -13 22 26" aria-hidden="true">
      <ellipse rx="6.5" ry="10.5" fill={c('farm-corn')} stroke={INK} strokeWidth="1.6" />
      <path d="M-3 -6 h6 M-4 -1 h8 M-3 4 h6" stroke={c('farm-corn-line')} strokeWidth="1.6" />
      <path d="M-7 7 q-5 -8 -1 -16 M7 7 q5 -8 1 -16" stroke={c('farm-corn-leaf')} strokeWidth="2.6" fill="none" />
    </svg>
  )
}

function ChickIcon() {
  return (
    <svg width="1.2em" height="1.2em" viewBox="-14 -28 26 30" aria-hidden="true">
      <Chick x={0} y={0} />
    </svg>
  )
}
