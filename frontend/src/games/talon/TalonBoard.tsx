import {
  useCallback,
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
import { Companion, type Emotion } from '../../companions/Companion'
import { followerOf } from '../../setup/customizeData'
import { isLongPrompt } from '../longText'
import { isRight, wasHelped, type QuizQuestion } from '../quiz-show/quizRound'
import { estimate, fitLabels, LINE_H, type Measure } from '../tumbang-lata/canLabel'
import type { Player } from '../types'
import {
  MAX_W,
  padGap,
  arcAt,
  arcPoints,
  arcTo,
  chargeAt,
  chargeFor,
  GROUND_Y,
  landingFor,
  PAD_W,
  padLayout,
  padUnder,
  reachX,
  squashFor,
  START,
  VIEW,
  type Arc,
  type Landing,
  type Pad,
  type Point,
} from './jump'
import styles from './TalonBoard.module.css'

/**
 * Talon's board: the question card on top and the play area under it (an SVG,
 * viewBox 796x400, bottom-centered): a bamboo grove at dusk, a stump on the
 * left and 2 to 4 bamboo platforms rising to the right, each with an answer
 * sign hanging under it. The Student's OWN buddy (their real rig, in their
 * Customize look, or Sparky when he is the one following them) stands on the
 * stump. Hold to charge (the landing dot swings back and forth: no timer),
 * let go to jump. Landing on a platform answers with it; anywhere else is a
 * free miss.
 *
 * Smoothness: the buddy, the charge ring and the landing dot move every frame
 * from one requestAnimationFrame loop that writes their transforms straight to
 * the page (no React render per frame, so the rig never re-renders mid-jump).
 * React renders only when the phase changes.
 *
 * Each platform is also a real <button> over the drawing, for the keyboard and
 * screen readers: it jumps straight to that platform (taps go through to the
 * hold, like Tumbang Lata's cans).
 */

const LETTERS = ['A', 'B', 'C', 'D'] as const
const LETTER_COLORS = ['game-letter-a', 'game-letter-b', 'game-letter-c', 'game-letter-d']
const c = (name: string) => `var(--color-${name})`
const INK = c('card-border')

/** The buddy's box (design units): it stands on its bottom middle. */
const BUDDY = 132
/** The rig's feet are this far up from the bottom of its box. */
const FEET = 0.04
/** A press shorter than this is a tap, not a charge: nothing happens but a hint. */
const TAP_MS = 140
/** The landing squash. */
const LAND_MS = 420
/** A wrong platform tips this long after landing, then the buddy slides off. */
const TIP_MS = 360
/** After a miss the buddy sits in the leaves this long, then hops back. */
const MISSED_MS = 650
/** The hop onto the stump when a question starts. */
const ENTER_FROM: Point = { x: 20, y: GROUND_Y }
/** The sign under a platform. */
/** The widest a sign gets (on wide play areas; otherwise the gap between platforms decides). */
const SIGN_MAX_W = 200
const SIGN_PAD = 8
const SIGN_TOP = 26
/** Text on the play area is never smaller than this on screen. */
const MIN_SCREEN_PX = 14

function fontMeasure(): Measure {
  const ctx = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  if (!ctx) return estimate
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim() || 'sans-serif'
  return (text, size) => {
    ctx.font = `600 ${size}px ${family}`
    return ctx.measureText(text).width * 1.02
  }
}

export interface TalonHandle {
  /** Keyboard (1–4, A–D) and the platform buttons: jump straight to this platform. */
  jumpTo: (index: number) => void
  /** Space / ↑ held down: start charging. */
  press: () => void
  /** Space / ↑ let go: jump. */
  release: () => void
}

export interface TalonBoardProps {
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
  /** Right answers so far (the height meter), of `total`. */
  climbed: number
  total: number
  /** The first question: the "hold" hint shows until the first jump. */
  first: boolean
  /** Dev page: open charging (the dot on the right answer) or right after a miss. */
  demo?: 'charge' | 'miss'
  /** A free miss (short, long, between platforms, or the closed one). */
  onMiss: () => void
  /** The buddy landed on this platform: its answer is the answer. */
  onLand: (index: number) => void
  handle?: Ref<TalonHandle>
}

type Phase =
  | 'enter' // hopping onto the stump
  | 'ready'
  | 'charge'
  | 'fly'
  | 'land' // the landing squash (then done, tip, or missed)
  | 'tip' // on a wrong (or closed) platform: it tips
  | 'fall' // sliding off into the leaves
  | 'missed' // sitting in the leaves
  | 'back' // hopping back onto the stump
  | 'done' // answered: stays where it ended

interface Anim {
  phase: Phase
  /** Sim time (ms) the phase started. */
  t0: number
  /** Where the buddy is now (its feet). */
  at: Point
  arc: Arc | null
  landing: Landing | null
  /** The landing is the right answer. */
  right: boolean
  /** Where the dot is (charging). */
  dotX: number
}

/** The surface under x: a platform top, the stump, or the leaves. */
function surfaceY(x: number, pads: readonly Pad[]) {
  const pad = pads.find((p) => Math.abs(x - p.x) <= PAD_W / 2)
  if (pad) return pad.y
  if (Math.abs(x - START.x) <= 40) return START.y
  return GROUND_Y
}

export function TalonBoard(props: TalonBoardProps) {
  const { q, number, teacher, subject, player, w, h, short, calm, scale, paused, climbed, total, first, demo, onMiss, onLand, handle } = props
  const answered = q.picked !== null
  const rightIndex = q.choices.findIndex((ch) => isRight(q.card, ch))
  const pickedIndex = q.picked === null ? -1 : q.choices.indexOf(q.picked)
  const pickedRight = answered && q.right === true
  const follower = followerOf(player.buddy, player.buddyName, player.look, player.badges)

  const playRef = useRef<HTMLDivElement>(null)
  const buddyRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const shadowRef = useRef<HTMLSpanElement>(null)
  const ringRef = useRef<SVGCircleElement>(null)
  const dotRef = useRef<SVGGElement>(null)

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
  // The world is 400 tall and 796 to 1000 wide: wider play areas (sideways phones) spread the platforms out.
  const worldW = Math.round(Math.max(VIEW.w, Math.min(MAX_W, (area.w * VIEW.h) / Math.max(1, area.h))))
  const k = Math.max(0.1, Math.min(area.w / worldW, area.h / VIEW.h))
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

  const closed = useMemo(() => (q.removed ? [q.choices.indexOf(q.removed)] : []), [q.choices, q.removed])
  const pads = useMemo(() => padLayout(q.choices.length, closed, worldW), [q.choices.length, closed, worldW])
  const SIGN_W = Math.min(SIGN_MAX_W, padGap(Math.max(2, q.choices.length), worldW) - 6)
  // One text size for every sign, wrapped by whole words (up to 3 lines).
  const fit = useMemo(() => fitLabels(q.choices, SIGN_W - SIGN_PAD * 2, 3 * 24 * LINE_H, 24, Math.min(minText, 24), measure), [q.choices, SIGN_W, minText, measure])

  // ---------- The animation (one loop, a ref-held state) ----------

  // Where the buddy starts: on the stump, or (dev states, a later look) where the answer left it.
  const startAnim = (): Anim => {
    if (answered && pickedIndex >= 0) {
      const pad = pads[pickedIndex]
      return pickedRight
        ? { phase: 'done', t0: 0, at: { x: pad.x, y: pad.y }, arc: null, landing: null, right: true, dotX: pad.x }
        : { phase: 'done', t0: 0, at: { x: pad.x - padGap(Math.max(2, pads.length), worldW) / 2, y: GROUND_Y }, arc: null, landing: null, right: false, dotX: pad.x }
    }
    if (demo === 'charge') return { phase: 'charge', t0: 0, at: START, arc: null, landing: null, right: false, dotX: START.x }
    if (demo === 'miss') return { phase: 'missed', t0: 0, at: { x: 214, y: GROUND_Y }, arc: null, landing: null, right: false, dotX: 214 }
    if (calm) return { phase: 'ready', t0: 0, at: START, arc: null, landing: null, right: false, dotX: START.x }
    return { phase: 'enter', t0: 0, at: ENTER_FROM, arc: arcTo(ENTER_FROM, START), landing: null, right: false, dotX: START.x }
  }
  const anim = useRef<Anim | null>(null)
  // What React shows (changes only with the phase).
  const [phase, setPhase] = useState<Phase>(() => startAnim().phase)
  const [emotion, setEmotion] = useState<Emotion>(() => (answered ? (pickedRight ? 'happy' : 'surprised') : demo === 'miss' ? 'surprised' : 'calm'))
  const [hover, setHover] = useState<number | null>(null)
  const [trail, setTrail] = useState<Point[] | null>(null)
  const [dust, setDust] = useState<{ n: number; at: Point } | null>(null)
  const [tipped, setTipped] = useState<number | null>(() => (answered && !pickedRight ? pickedIndex : null))
  const [hint, setHint] = useState<'tap' | null>(null)
  const [jumped, setJumped] = useState(false)
  // What the last jump hit (the pill under the board).
  const [landKind, setLandKind] = useState<Landing['kind'] | null>(null)

  const env = useRef({ worldW, pads, calm, k, rightIndex, onMiss, onLand, paused, demo, choices: q.choices, card: q.card })
  useLayoutEffect(() => {
    env.current = { worldW, pads, calm, k, rightIndex, onMiss, onLand, paused, demo, choices: q.choices, card: q.card }
  })

  const sim = useRef(0)
  const go = useCallback((next: Phase, patch: Partial<Anim> = {}) => {
    const a = anim.current
    if (!a) return
    Object.assign(a, patch, { phase: next, t0: sim.current })
    setPhase(next)
  }, [])

  /** Jump now, to x (the charge decided it, or a button / key). */
  const launch = useCallback(
    (x: number) => {
      const a = anim.current
      if (!a || (a.phase !== 'ready' && a.phase !== 'charge')) return
      const { pads: ps, choices, card } = env.current
      const landing = landingFor(x, ps, env.current.worldW)
      const to = landing.at
      const arc = arcTo(START, to)
      const right = landing.kind === 'pad' && isRight(card, choices[landing.index])
      setTrail(arcPoints(arc))
      setHover(null)
      setJumped(true)
      setLandKind(landing.kind)
      setEmotion('calm')
      go('fly', { arc, landing, right, at: START })
    },
    [go],
  )

  const pressAt = useRef(0)
  const press = useCallback(() => {
    const a = anim.current
    if (!a || a.phase !== 'ready' || env.current.paused) return
    pressAt.current = sim.current
    setHint(null)
    go('charge', { dotX: reachX(0, env.current.worldW) })
  }, [go])
  const release = useCallback(() => {
    const a = anim.current
    if (!a || a.phase !== 'charge') return
    if (sim.current - pressAt.current < TAP_MS && !demo) {
      // A tap: hold longer. No jump, no miss.
      setHint('tap')
      setHover(null)
      go('ready')
      return
    }
    launch(a.dotX)
  }, [go, launch, demo])
  const cancel = useCallback(() => {
    const a = anim.current
    if (a?.phase === 'charge') {
      setHover(null)
      go('ready')
    }
  }, [go])

  useImperativeHandle(
    handle,
    () => ({
      jumpTo: (index: number) => {
        const pad = env.current.pads[index]
        if (pad && !pad.closed) launch(reachX(chargeFor(pad.x, env.current.worldW), env.current.worldW))
      },
      press,
      release,
    }),
    [launch, press, release],
  )

  // Pause stops the clock; a charge in progress is dropped (no jump on resume).
  useEffect(() => {
    if (paused) cancel()
  }, [paused, cancel])

  // The loop: moves everything, every frame.
  useEffect(() => {
    if (!anim.current) anim.current = startAnim()
    let raf = 0
    let last = performance.now()
    let hoverNow: number | null = null
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(50, now - last)
      last = now
      const e = env.current
      if (!e.paused) sim.current += dt
      const a = anim.current
      if (!a) return
      const t = sim.current - a.t0
      let squash = { sx: 1, sy: 1 }
      let tilt = 0
      let lift = 0 // the shadow fades the higher it is

      switch (a.phase) {
        case 'enter':
        case 'back':
        case 'fall':
        case 'fly': {
          const arc = a.arc
          if (!arc) break
          if (e.calm && a.phase !== 'fall') {
            a.at = arc.to
          } else {
            const p = arcAt(arc, t)
            a.at = { x: p.x, y: p.y }
            const vy0 = Math.abs(arcAt(arc, 0).vy) || 1
            squash = e.calm ? squash : squashFor('fly', Math.abs(p.vy) / vy0)
            tilt = e.calm ? 0 : a.phase === 'fall' ? -16 : 5 + 5 * (p.vy / vy0)
            lift = Math.min(1, (surfaceY(p.x, e.pads) - p.y) / 160)
          }
          if (t < arc.ms && !e.calm) break
          if (e.calm && a.phase === 'fall' && t < arc.ms) break
          // Touchdown.
          a.at = arc.to
          if (a.phase === 'enter' || a.phase === 'back') {
            go('ready')
            setEmotion('calm')
            break
          }
          if (a.phase === 'fall') {
            setDust({ n: Math.random(), at: a.at })
            go(a.landing?.kind === 'pad' ? 'done' : 'missed')
            break
          }
          setDust({ n: Math.random(), at: a.at })
          // Buddy Help closed this platform mid-jump: it's a free miss, not an answer.
          if (a.landing?.kind === 'pad' && e.pads[a.landing.index]?.closed) a.landing = { ...a.landing, kind: 'closed' }
          const l = a.landing
          if (l?.kind === 'pad') {
            e.onLand(l.index)
            setEmotion(a.right ? 'happy' : 'surprised')
          } else {
            setEmotion('surprised')
            e.onMiss()
          }
          go('land')
          break
        }
        case 'land': {
          squash = e.calm ? squash : squashFor('land', t / LAND_MS)
          if (t < LAND_MS) break
          const l = a.landing
          if (l?.kind === 'pad' && a.right) go('done')
          else if (l?.kind === 'miss') go('missed')
          else {
            if (l?.kind === 'pad' || l?.kind === 'closed') setTipped(l.index)
            go('tip')
          }
          break
        }
        case 'tip': {
          if (t < TIP_MS) {
            tilt = e.calm ? 0 : (t / TIP_MS) * 14
            break
          }
          const from = a.at
          // Off the left end, into the gap before this platform (not in front of its sign).
          const to = { x: Math.max(40, from.x - padGap(Math.max(2, e.pads.length), e.worldW) / 2), y: GROUND_Y }
          go('fall', { arc: arcTo(from, to, 14) })
          break
        }
        case 'missed': {
          if (t < MISSED_MS || e.demo === 'miss') break
          setTipped(null)
          setEmotion('calm')
          go('back', { arc: arcTo(a.at, START), landing: null })
          break
        }
        case 'charge': {
          const charge = chargeAt(sim.current - pressAt.current)
          a.dotX = reachX(charge, e.worldW)
          squash = e.calm ? squash : squashFor('charge', 0.25 + 0.75 * charge)
          const ring = ringRef.current
          if (ring) ring.style.strokeDashoffset = String(1 - charge)
          const dot = dotRef.current
          if (dot) dot.setAttribute('transform', `translate(${a.dotX.toFixed(1)} ${surfaceY(a.dotX, e.pads)})`)
          const under = padUnder(a.dotX, e.pads)?.index ?? null
          if (under !== hoverNow) {
            hoverNow = under
            setHover(under)
          }
          break
        }
        default:
          break
      }

      const el = buddyRef.current
      const body = bodyRef.current
      if (el && body) {
        const kk = e.k
        el.style.transform = `translate(${(a.at.x * kk).toFixed(2)}px, ${(a.at.y * kk).toFixed(2)}px)`
        body.style.transform = `rotate(${tilt.toFixed(2)}deg) scale(${squash.sx.toFixed(4)}, ${squash.sy.toFixed(4)})`
        const sh = shadowRef.current
        if (sh) {
          const groundY = surfaceY(a.at.x, e.pads)
          sh.style.transform = `translateY(${((groundY - a.at.y) * kk).toFixed(2)}px) scale(${(1 - 0.5 * lift).toFixed(3)})`
          sh.style.opacity = String(1 - 0.7 * lift)
        }
      }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
    // The loop reads everything else from refs; it starts once per board.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go])

  // The trail fades after the jump.
  useEffect(() => {
    if (!trail) return
    const id = window.setTimeout(() => setTrail(null), calm ? 600 : 900)
    return () => window.clearTimeout(id)
  }, [trail, calm])

  // ---------- Holding ----------
  const pointer = useRef<number | null>(null)
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (answered || e.button > 0 || pointer.current !== null) return
    pointer.current = e.pointerId
    e.currentTarget.setPointerCapture?.(e.pointerId)
    press()
  }
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointer.current) return
    pointer.current = null
    release()
  }
  const onPointerCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointer.current) return
    pointer.current = null
    cancel()
  }

  // ---------- Drawing ----------
  const signSize = fit.size
  const lineH = signSize * LINE_H
  const signH = (i: number) => Math.max(44, fit.lines[i].length * lineH + 18)
  const tagSize = Math.max(18, Math.min(minText, 22))
  const showRightRing = answered && !pickedRight && rightIndex >= 0
  const landed = phase === 'done' || phase === 'land'
  const ready = !answered && (phase === 'ready' || phase === 'charge')

  const pill =
    phase === 'charge'
      ? 'Let go to jump!'
      : phase === 'missed' || (phase === 'land' && !answered && landKind === 'miss')
        ? 'Boing! Missed. Try again!'
        : (phase === 'tip' || phase === 'fall') && !answered
          ? 'Not this one!'
          : hint === 'tap'
            ? 'Hold to charge, then let go!'
            : first && !jumped && phase === 'ready'
              ? 'Hold anywhere, let go to jump!'
              : null

  return (
    <div className={styles.board} style={{ width: w, height: h }} data-calm={calm || undefined} data-phase={phase}>
      <div className={styles.card} data-short={short || undefined} data-long-prompt={isLongPrompt(q.card.prompt) ? '1' : undefined}>
        <div className={styles.head}>
          <span className={styles.num} aria-hidden="true">
            {number}
          </span>
          <span className={styles.ask}>Jump to the right answer</span>
          {wasHelped(q) && (
            <span className={styles.helped}>
              <PawPrint size={14} strokeWidth={2.6} fill="currentColor" aria-hidden="true" /> {follower.name} helped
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
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onPointerCancel}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className={styles.box} style={{ width: worldW * k, height: VIEW.h * k }}>
          <svg viewBox={`0 0 ${worldW} ${VIEW.h}`} preserveAspectRatio="xMidYMax meet" className={styles.svg} aria-hidden="true">
            <defs>
              <clipPath id="talon-clip">
                <rect width={worldW} height={VIEW.h} rx="24" />
              </clipPath>
              <linearGradient id="talon-sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={c('grove-board-top')} />
                <stop offset="1" stopColor={c('grove-board-low')} />
              </linearGradient>
            </defs>
            <g clipPath="url(#talon-clip)">
              <rect width={worldW} height={VIEW.h} fill="url(#talon-sky)" />
              <FarBamboo w={worldW} />
              <Fireflies calm={calm} w={worldW} />
              <Stump />
              {pads.map((pad) => (
                <g key={q.choices[pad.index]} className={styles.padIn} style={{ animationDelay: `${pad.index * 70}ms` }}>
                  <Platform
                    pad={pad}
                    lines={fit.lines[pad.index]}
                    size={signSize}
                    signW={SIGN_W}
                    signH={signH(pad.index)}
                    letterSize={Math.max(17, Math.min(minText, 22))}
                    ring={showRightRing && pad.index === rightIndex ? 'right' : !answered && hover === pad.index ? 'aim' : pickedRight && pad.index === pickedIndex ? 'right' : null}
                    tipped={tipped === pad.index}
                    calm={calm}
                  />
                </g>
              ))}
              <Leaves w={worldW} />
              <Height at={climbed} total={total} />
            </g>

            {/* The jump's path: dots that fade (and, with less motion, the whole path instead of the flight). */}
            {trail && (
              <g className={styles.trail} fill={c('input-bg')}>
                {trail.map((p, i) => (
                  <circle key={i} cx={p.x} cy={p.y - BUDDY * 0.45} r={2 + i * 0.3} opacity={0.25 + i * 0.04} />
                ))}
              </g>
            )}

            {/* Charging: the ring fills, the dot shows where the buddy lands. */}
            {phase === 'charge' && (
              <>
                <g transform={`translate(${START.x} ${START.y - BUDDY * 0.45})`}>
                  <circle r="62" fill="none" stroke={c('input-bg')} strokeOpacity="0.45" strokeWidth="9" />
                  <circle
                    ref={ringRef}
                    r="62"
                    fill="none"
                    stroke={c('talon-charge')}
                    strokeWidth="9"
                    strokeLinecap="round"
                    pathLength={1}
                    strokeDasharray="1 1"
                    strokeDashoffset="1"
                    transform="rotate(-90)"
                  />
                </g>
                <g ref={dotRef} transform={`translate(${reachX(0, worldW)} ${GROUND_Y})`}>
                  <ellipse rx="24" ry="7" fill={c('grove-fly')} opacity="0.9" />
                  <ellipse rx="38" ry="12" fill={c('grove-fly')} opacity="0.3" />
                  <path d="M0 -12 v-28 m-9 9 l9 -9 l9 9" stroke={c('grove-fly')} strokeWidth="4.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </g>
              </>
            )}

            {dust && !calm && <Dust key={dust.n} at={dust.at} />}

            {/* Tags under the signs: Buddy Help's closed platform, and after a wrong answer the right one. */}
            {pads.map((pad) =>
              pad.closed ? (
                <Tag key={`h${pad.index}`} x={pad.x} y={Math.min(VIEW.h - 20, pad.y + SIGN_TOP + signH(pad.index) + 24)} text="Not this one" tone="help" size={tagSize} maxX={worldW} />
              ) : showRightRing && pad.index === rightIndex ? (
                <Tag key={`r${pad.index}`} x={pad.x} y={Math.min(VIEW.h - 20, pad.y + SIGN_TOP + signH(pad.index) + 24)} text="Right answer" tone="right" size={tagSize} maxX={worldW} />
              ) : null,
            )}
            {pickedRight && landed && <Burst x={Math.max(110, pads[pickedIndex].x - 150)} y={Math.max(70, pads[pickedIndex].y - 92)} calm={calm} />}
            {pill && <Pill x={worldW / 2} y={34} text={pill} size={tagSize * 1.08} />}
          </svg>

          {/* The Student's own buddy. Moved every frame by the loop above (transforms only). */}
          <div ref={buddyRef} className={styles.buddy} style={{ transform: 'translate(-9999px, 0)' }} aria-hidden="true">
            <span ref={shadowRef} className={styles.shadow} style={{ left: -32 * k, top: -7 * k, width: 64 * k, height: 14 * k }} />
            <div
              ref={bodyRef}
              className={styles.body}
              style={{ left: (-BUDDY * k) / 2, bottom: -FEET * BUDDY * k, width: BUDDY * k, height: BUDDY * k, transformOrigin: `50% ${100 - FEET * 100}%` }}
            >
              <Companion id={follower.id} className={styles.rig} emotion={emotion} buddyColor={follower.buddyColor} extras={follower.extras} />
            </div>
          </div>

          {/* The platforms as buttons, for the keyboard and screen readers (taps go through to the hold). */}
          <div className={styles.pads} role="group" aria-label="Platforms: jump to the right answer">
            {pads.map((pad) => {
              const choice = q.choices[pad.index]
              const isAnswer = pad.index === rightIndex
              const isPicked = pad.index === pickedIndex
              return (
                <button
                  key={choice}
                  type="button"
                  className={styles.padButton}
                  style={{ left: (pad.x - SIGN_W / 2) * k, top: (pad.y - 6) * k, width: SIGN_W * k, height: (SIGN_TOP + signH(pad.index) + 10) * k }}
                  disabled={answered || pad.closed}
                  aria-label={`${LETTERS[pad.index]}: ${choice}${pad.closed ? `, not this one (${follower.name} helped)` : ''}${answered && isAnswer ? ', right answer' : ''}${answered && isPicked && !isAnswer ? ', your jump, not right' : ''}`}
                  onClick={() => {
                    if (ready && !pad.closed) launch(reachX(chargeFor(pad.x, worldW), worldW))
                  }}
                />
              )
            })}
          </div>
        </div>
      </div>
      <p className="visually-hidden" aria-live="polite">
        {phase === 'missed' ? 'Missed the platforms. Jump again.' : ''}
      </p>
    </div>
  )
}

// ---------- Drawing pieces ----------

function FarBamboo({ w }: { w: number }) {
  return (
    <g fill={c('grove-board-stalk')} opacity="0.7">
      {Array.from({ length: Math.ceil(w / 68) }, (_, k) => (
        <rect key={k} x={20 + k * 68 + (k % 3) * 9} y={30 + (k % 4) * 22} width={14 + (k % 2) * 6} height={VIEW.h} rx="7" />
      ))}
    </g>
  )
}

/** Fireflies: x as a share of the width, y in design units. */
const FLIES: readonly [number, number][] = [
  [0.15, 70], [0.41, 40], [0.59, 110], [0.77, 60], [0.93, 250], [0.25, 200],
]
function Fireflies({ calm, w }: { calm: boolean; w: number }) {
  return (
    <g>
      {FLIES.map(([fx, y]) => [fx * w, y] as const).map(([x, y], i) => (
        <g key={i} className={calm ? undefined : styles.fly} style={{ animationDelay: `${-i * 0.7}s` }}>
          <circle cx={x} cy={y} r="10" fill={c('grove-fly')} opacity="0.25" />
          <circle cx={x} cy={y} r="2.6" fill={c('grove-fly')} />
        </g>
      ))}
    </g>
  )
}

function Leaves({ w }: { w: number }) {
  return (
    <g stroke={INK} strokeWidth="1.5">
      {Array.from({ length: Math.ceil(w / 46) + 2 }, (_, k) => (
        <ellipse key={k} cx={-10 + k * 46} cy={VIEW.h - 4 + (k % 2) * 5} rx="34" ry="15" fill={c(k % 3 ? 'grove-leaf' : 'grove-leaf-light')} />
      ))}
    </g>
  )
}

/** The stump the buddy jumps from. */
function Stump() {
  return (
    <g>
      <rect x={START.x - 42} y={START.y + 2} width="84" height={VIEW.h - START.y} fill={c('bamboo-dark')} stroke={INK} strokeWidth="2.5" />
      <ellipse cx={START.x} cy={START.y + 2} rx="42" ry="9" fill={c('bamboo')} stroke={INK} strokeWidth="2.5" />
      <ellipse cx={START.x} cy={START.y + 2} rx="27" ry="5" fill={c('bamboo-top')} />
    </g>
  )
}

/** A bamboo platform on a tall pole, its answer sign hanging under it. */
function Platform({
  pad,
  lines,
  size,
  signW: SIGN_W,
  signH,
  letterSize,
  ring,
  tipped,
  calm,
}: {
  pad: Pad
  lines: string[]
  size: number
  signW: number
  signH: number
  letterSize: number
  ring: 'aim' | 'right' | null
  tipped: boolean
  calm: boolean
}) {
  const { x, y, index, closed } = pad
  const color = c(LETTER_COLORS[index])
  const lineH = size * LINE_H
  const textTop = y + SIGN_TOP + signH / 2 - ((lines.length - 1) * lineH) / 2 + size * 0.36
  return (
    <g opacity={closed ? 0.45 : 1}>
      <rect x={x - 7} y={y + 8} width="14" height={VIEW.h - y} fill={c('bamboo-dark')} stroke={INK} strokeWidth="2" />
      {[1, 2, 3, 4, 5].map((n) => (
        <rect key={n} x={x - 8} y={y + 8 + n * 48} width="16" height="4" rx="2" fill={c('bamboo-ring')} />
      ))}
      <g className={tipped ? (calm ? undefined : styles.tip) : undefined} style={{ transformOrigin: `${x - PAD_W / 2}px ${y}px` }} transform={tipped && calm ? `rotate(14 ${x - PAD_W / 2} ${y})` : undefined}>
        {[0, 1].map((n) => (
          <rect key={n} x={x - PAD_W / 2} y={y - 2 + n * 9} width={PAD_W} height="10" rx="5" fill={c(n ? 'bamboo-dark' : 'bamboo')} stroke={INK} strokeWidth="2" />
        ))}
        {[-0.35, 0, 0.35].map((t) => (
          <path key={t} d={`M${x + t * PAD_W} ${y - 3} v20`} stroke={c('bamboo-tie')} strokeWidth="3" />
        ))}
        <path d={`M${x - 36} ${y + 16} v${SIGN_TOP - 16} M${x + 36} ${y + 16} v${SIGN_TOP - 16}`} stroke={c('bamboo-tie')} strokeWidth="2.5" />
        {ring && (
          <rect
            x={x - SIGN_W / 2 - 7}
            y={y + SIGN_TOP - 7}
            width={SIGN_W + 14}
            height={signH + 14}
            rx="17"
            fill="none"
            stroke={c(ring === 'right' ? 'game-right' : 'grove-fly')}
            strokeWidth="5"
            strokeDasharray={ring === 'aim' ? '10 7' : undefined}
          />
        )}
        <rect x={x - SIGN_W / 2} y={y + SIGN_TOP} width={SIGN_W} height={signH} rx="12" fill={c(ring === 'right' ? 'game-right-bg' : 'input-bg')} stroke={color} strokeWidth="4.5" />
        <rect x={x - SIGN_W / 2} y={y + SIGN_TOP} width={SIGN_W} height={signH} rx="12" fill="none" stroke={INK} strokeWidth="2" />
        {lines.map((l, n) => (
          <text key={n} x={x + 6} y={textTop + n * lineH} textAnchor="middle" fontFamily="var(--font-display)" fontWeight="600" fontSize={size} fill={INK}>
            {l}
          </text>
        ))}
        <g transform={`translate(${x - SIGN_W / 2 + 4} ${y + SIGN_TOP})`}>
          <circle r={letterSize * 0.78} fill={color} stroke={c('input-bg')} strokeWidth="3" />
          <text y={letterSize * 0.36} textAnchor="middle" fontFamily="var(--font-display)" fontWeight="700" fontSize={letterSize} fill={c('input-bg')}>
            {LETTERS[index]}
          </text>
        </g>
      </g>
    </g>
  )
}

/** Puffs of dust where the buddy lands. */
function Dust({ at }: { at: Point }) {
  return (
    <g className={styles.dust} fill={c('input-bg')}>
      {[-1, 1].map((side) =>
        [0, 1, 2].map((n) => (
          <circle
            key={`${side}${n}`}
            cx={at.x}
            cy={at.y - 4}
            r={6 - n}
            style={{ ['--dx' as string]: `${side * (18 + n * 14)}px`, ['--dy' as string]: `${-6 - n * 5}px` }}
          />
        )),
      )}
    </g>
  )
}

function Burst({ x, y, calm }: { x: number; y: number; calm: boolean }) {
  const pts = Array.from({ length: 20 }, (_, n) => {
    const a = (n / 20) * Math.PI * 2
    const r = n % 2 ? 34 : 48
    return `${(Math.cos(a) * r * 1.5).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`
  }).join(' ')
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={calm ? undefined : styles.burst}>
        <polygon points={pts} fill={c('lata-burst')} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <text y="9" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="700" fontSize="27" fill={INK}>
          Talon!
        </text>
      </g>
    </g>
  )
}

function Tag({ x, y, text, tone, size, maxX }: { x: number; y: number; text: string; tone: 'help' | 'right'; size: number; maxX: number }) {
  const w = text.length * size * 0.55 + (tone === 'help' ? 50 : 28)
  const hh = size + 16
  const cx = Math.max(w / 2 + 6, Math.min(maxX - w / 2 - 6, x))
  const cy = Math.max(hh / 2 + 4, y)
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <rect x={-w / 2} y={-hh / 2} width={w} height={hh} rx={hh / 2.4} fill={c(tone === 'right' ? 'game-right-pill' : 'warn-bg')} stroke={c(tone === 'right' ? 'game-right-pill' : 'button-border')} strokeWidth="2.5" />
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

function Pill({ x, y, text, size }: { x: number; y: number; text: string; size: number }) {
  const w = text.length * size * 0.54 + 36
  const hh = size + 18
  return (
    <g transform={`translate(${x} ${y})`} className={styles.pill}>
      <rect x={-w / 2} y={-hh / 2} width={w} height={hh} rx={hh / 2} fill={c('input-bg')} stroke={INK} strokeWidth="2.5" />
      <text y={size * 0.36} textAnchor="middle" fontFamily="var(--font-display)" fontWeight="600" fontSize={size} fill={c('text')}>
        {text}
      </text>
    </g>
  )
}

/** The height meter on the left edge (behind the stump): a bamboo ruler, a leaf at how high the buddy has climbed (right answers). */
function Height({ at, total }: { at: number; total: number }) {
  const top = 44
  const bottom = START.y - 20
  const steps = Math.max(1, total)
  const y = bottom - ((bottom - top) * Math.min(at, steps)) / steps
  const x = 22
  return (
    <g>
      <rect x={x - 6} y={top} width="12" height={bottom - top} rx="6" fill={c('input-bg')} opacity="0.55" stroke={INK} strokeWidth="1.5" />
      {Array.from({ length: steps + 1 }, (_, n) => (
        <rect key={n} x={x - 8} y={bottom - ((bottom - top) * n) / steps - 1.5} width="16" height="3" rx="1.5" fill={INK} opacity="0.5" />
      ))}
      <g className={styles.meter} style={{ transform: `translate(${x}px, ${y}px)` }}>
        <circle r="12" fill={c('game-talon')} stroke={c('input-bg')} strokeWidth="2.5" />
        <path d="M-5 4 Q-6 -3 1 -5 Q6 -6 5 -1 Q4 4 -5 4 Z" fill={c('input-bg')} />
      </g>
      <text x={x} y={top - 12} textAnchor="middle" fontFamily="var(--font-display)" fontWeight="700" fontSize="15" fill={c('input-bg')}>
        Top
      </text>
    </g>
  )
}
