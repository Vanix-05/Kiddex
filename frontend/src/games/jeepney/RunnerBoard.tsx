import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type Ref } from 'react'
import { PawPrint } from 'lucide-react'
import { isLongPrompt } from '../longText'
import { isRight, wasHelped, type QuizQuestion } from '../quiz-show/quizRound'
import { estimate, fitLabels, labelHeight, LINE_H, type LabelFit, type Measure } from '../tumbang-lata/canLabel'
import lata from '../tumbang-lata/LataBoard.module.css'
import { ALL_OPEN, JEEP, LANE_W, laneUnder, laneX, LANES, openLanes, ROAD_X, SIGN_W, WORLD_W } from './road'
import { askNow, BUMP_MS, homeY, canGo, newSim, nextRun, POP_MS, pressGo, scoreAnswer, steerTo, stepBy, thingX, tick, type Env, type Sim, type Thing } from './runner'
import styles from './RunnerBoard.module.css'

/**
 * Jeepney's board: a 4-lane road seen from above that never stops. Between
 * questions the Student changes lanes (swipe, tap a lane, or the keys) to pick up
 * coins and dodge potholes, chickens and tricycles. Then the question slides in
 * over the top of the road and four bamboo arches (A to D, one per lane) come
 * down it. Steer into an answer and press GO! (or swipe up) to drive through it.
 * Without GO!, the road slows down and stops with the arches in front of the
 * jeepney, and waits (no timer). Coins and bumps never touch the answers.
 * Each lane is also a real <button> while a question shows (keyboard, screen
 * readers); GO! is a real button.
 */

const LETTERS = ['A', 'B', 'C', 'D'] as const
const LETTER_COLORS = ['game-letter-a', 'game-letter-b', 'game-letter-c', 'game-letter-d']
const c = (name: string) => `var(--color-${name})`
const INK = c('card-border')

/** Text in the drawing is never smaller than this on screen. */
const MIN_SCREEN_PX = 14
/** The sign's text is its width minus this. */
const SIGN_PAD = 14
/** The sign is its text's height plus this. */
const SIGN_ROOM = 22
/** Room under a sign for the arch's banderitas. */
const FLAGS_H = 18
/** A swipe: the finger moves this far (screen px); less is a tap. */
const SWIPE_PX = 24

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

export interface RoadHandle {
  /** Steer into lane i (keys 1–4 / A–D). */
  steer: (lane: number) => void
  /** One lane left (-1) or right (+1) (arrow keys). */
  step: (dir: -1 | 1) => void
  /** GO! (Up arrow / Space). */
  go: () => void
}

interface RunnerBoardProps {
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
  /** Dev pages: the question shows at once (no run first). */
  askFirst?: boolean
  /** Pause is open: the road stops. */
  paused?: boolean
  /** The jeepney drove through lane i's arch: its answer is the answer for this question. */
  onPick: (index: number) => void
  /** The question shows (true) or not yet (false): Buddy Help works only while it shows. */
  onAsking: (asking: boolean) => void
  /** The coin score changed. */
  onCoins: (coins: number) => void
  /** The jeepney bumped into something (the buddy says so). */
  onBump?: () => void
  handle?: Ref<RoadHandle>
}

/** The arches of a question that was answered, still driving away down the road. */
interface Leaving {
  choices: readonly string[]
  fit: LabelFit
  signH: number
  states: (ArchState | undefined)[]
}

export function RunnerBoard(props: RunnerBoardProps) {
  const { q, number, teacher, subject, buddyName, w, h, short, calm, scale, askFirst, paused, onPick, onAsking, onCoins, onBump, handle } = props
  const answered = q.picked !== null
  const boardRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)

  // World units: WORLD_W across the board; as tall as the board's shape.
  const k = w / WORLD_W
  const worldH = (WORLD_W * h) / w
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

  // Where the question card ends, in world units (the arches show below it).
  const [cardBottom, setCardBottom] = useState(120)
  useLayoutEffect(() => {
    const el = cardRef.current
    if (!el) return
    const update = () => setCardBottom((el.offsetTop + el.offsetHeight) / k + 10)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [k])

  // ---------- The runner ----------
  // The sim lives in a ref (the animation loop moves it); each frame a copy of it
  // goes into state for drawing.
  const sim = useRef<Sim | null>(null)
  const [view, setView] = useState<Sim>(() => ({ ...newSim(1), jeepY: homeY({ h: worldH }) }))
  const asking = view.phase === 'ask' || view.phase === 'go' || view.phase === 'done'
  const env: Env = { h: worldH, top: cardBottom, signH: signH + FLAGS_H, open: asking ? open : ALL_OPEN, calm, rand: Math.random }
  const envRef = useRef(env)
  useLayoutEffect(() => {
    envRef.current = env
  })

  const pausedRef = useRef(paused)
  useLayoutEffect(() => {
    pausedRef.current = paused
  })

  const pickRef = useRef(onPick)
  const askingRef = useRef(onAsking)
  const coinsRef = useRef(onCoins)
  const bumpRef = useRef(onBump)
  useLayoutEffect(() => {
    pickRef.current = onPick
    askingRef.current = onAsking
    coinsRef.current = onCoins
    bumpRef.current = onBump
  })

  // Start (dev pages open on the question, answered or not), then the animation loop.
  const opening = useRef({ askFirst, answered, q, signH })
  useEffect(() => {
    const s = newSim(1)
    const o = opening.current
    if (o.askFirst || o.answered) {
      // Sizes settle after the first layout: the opening question waits for them.
      askNow(s, envRef.current)
      if (o.answered) {
        s.phase = 'done'
        s.lane = Math.max(0, o.q.choices.indexOf(o.q.picked!))
        s.jeepX = laneX(s.lane)
        s.jeepY = s.archY! - (o.signH + FLAGS_H) / 2 - JEEP.h / 2 - 16
      }
      askingRef.current(true)
    }
    sim.current = s
    let id = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = now - last
      last = now
      if (pausedRef.current) {
        id = requestAnimationFrame(loop)
        return
      }
      const events = tick(s, dt, envRef.current)
      for (const ev of events) {
        if (ev.type === 'pick') pickRef.current(ev.lane)
        else if (ev.type === 'ask') askingRef.current(true)
        else if (ev.type === 'coin') coinsRef.current(s.coins)
        else if (ev.type === 'bump') bumpRef.current?.()
      }
      setView({ ...s, things: s.things.map((th) => ({ ...th })), pops: [...s.pops] })
      id = requestAnimationFrame(loop)
    }
    id = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(id)
  }, [])

  // The answer is in: the combo and the coins.
  const scored = useRef(answered)
  useEffect(() => {
    const s = sim.current
    if (!answered || scored.current || !s) return
    scored.current = true
    scoreAnswer(s, q.right === true)
    coinsRef.current(s.coins)
  }, [answered, q.right])

  // Next: the next question's run starts; this question's arches drive away.
  const [shown, setShown] = useState({ number, q, fit, signH })
  const [leaving, setLeaving] = useState<Leaving | null>(null)
  if (shown.number !== number) {
    const old = shown.q
    const pickedAt = old.picked === null ? -1 : old.choices.indexOf(old.picked)
    const rightAt = old.choices.findIndex((ch) => isRight(old.card, ch))
    setLeaving({
      choices: old.choices,
      fit: shown.fit,
      signH: shown.signH,
      states: old.choices.map((_, i) => (i === pickedAt && old.right ? 'right' : i === pickedAt ? 'wrong' : i === rightAt ? 'ring' : undefined)),
    })
    setShown({ number, q, fit, signH })
  } else if (shown.q !== q || shown.fit !== fit || shown.signH !== signH) {
    setShown({ number, q, fit, signH })
  }
  const firstNumber = useRef(number)
  useEffect(() => {
    if (number === firstNumber.current || !sim.current) return
    firstNumber.current = number
    scored.current = false
    nextRun(sim.current)
    askingRef.current(false)
  }, [number])
  // The old arches show while they drive away (until the road has none left).
  const leavingNow = leaving !== null && view.phase === 'run' && view.archY !== null ? leaving : null

  // ---------- Steering ----------
  const steer = useCallback((i: number) => {
    if (sim.current) steerTo(sim.current, i, envRef.current.open)
  }, [])
  const step = useCallback((dir: -1 | 1) => {
    if (sim.current) stepBy(sim.current, dir, envRef.current.open)
  }, [])
  const go = useCallback(() => {
    if (sim.current) pressGo(sim.current, envRef.current)
  }, [])
  useImperativeHandle(handle, () => ({ steer, step, go }), [steer, step, go])

  // Swipe left/right = one lane; swipe up = GO!; a tap = steer into the tapped lane.
  const press = useRef<{ id: number; x: number; y: number } | null>(null)
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (press.current || (e.target instanceof HTMLElement && e.target.closest('button'))) return
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = press.current
    if (!p || p.id !== e.pointerId) return
    press.current = null
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) >= SWIPE_PX) {
      if (Math.abs(dx) >= Math.abs(dy)) step(dx < 0 ? -1 : 1)
      else if (dy < 0) go()
      return
    }
    const box = boardRef.current?.getBoundingClientRect()
    if (!box) return
    const lane = laneUnder(((e.clientX - box.left) / box.width) * WORLD_W)
    if (lane !== null) steer(lane)
  }
  const onPointerCancel = () => {
    press.current = null
  }

  // ---------- Drawing ----------
  const pickedIndex = answered ? q.choices.indexOf(q.picked!) : -1
  const rightIndex = q.choices.findIndex((ch) => isRight(q.card, ch))
  const pickedRight = answered && q.right === true
  const archY = view.archY
  const fullSignH = signH + FLAGS_H
  const tagSize = Math.max(18, minText)
  const letterSize = Math.max(19, minText * 0.95)
  const goReady = canGo(view, env)
  const bumping = view.t - view.bumpAt < BUMP_MS * 0.5
  const shake = bumping && !calm ? Math.sin(view.t / 22) * 5 : 0
  const fast = view.speed > 60 && !calm
  const hudSize = Math.max(22, minText * 1.15)

  return (
    <div
      ref={boardRef}
      className={styles.runner}
      style={{ width: w, height: h }}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onPointerCancel}
    >
      <svg viewBox={`0 0 ${WORLD_W} ${worldH}`} preserveAspectRatio="none" className={styles.svg} aria-hidden="true">
        <Road h={worldH} scroll={view.scroll} fast={fast} />

        {/* Coins and obstacles */}
        {view.things.map((th) => (
          <ThingShape key={th.id} th={th} t={view.t} />
        ))}

        {/* The last question's arches, driving away */}
        {leavingNow &&
          leavingNow.choices.map((choice, i) => (
            <Arch
              key={`old-${choice}`}
              x={laneX(i)}
              top={archY! - leavingNow.signH / 2 - FLAGS_H / 2}
              h={leavingNow.signH}
              letter={i}
              lines={leavingNow.fit.lines[i]}
              size={leavingNow.fit.size}
              letterSize={letterSize}
              state={leavingNow.states[i]}
              calm
            />
          ))}

        {/* This question's arches (and cones in a lane the buddy closed) */}
        {asking && archY !== null && (
          <>
            {open.map((isOpen, i) => (isOpen || i >= LANES ? null : <Cones key={i} x={laneX(i)} y={archY + fullSignH / 2 + 26} />))}
            {q.choices.map((choice, i) => {
              const closed = choice === q.removed
              const isPicked = i === pickedIndex
              const state: ArchState | undefined =
                answered && isPicked && pickedRight ? 'right' : answered && isPicked ? 'wrong' : answered && i === rightIndex ? 'ring' : closed ? 'closed' : undefined
              return (
                <Arch
                  key={choice}
                  x={laneX(i)}
                  top={archY - fullSignH / 2}
                  h={signH}
                  letter={i}
                  lines={fit.lines[i]}
                  size={fit.size}
                  letterSize={letterSize}
                  state={state}
                  calm={calm}
                />
              )
            })}
          </>
        )}

        {/* The jeepney */}
        <g transform={`translate(${view.jeepX + shake} ${view.jeepY}) rotate(${view.tilt + (bumping && !calm ? shake * 1.6 : 0)})`}>
          <Jeep fast={fast} brake={asking && !answered && view.speed < 1 && view.phase === 'ask'} />
        </g>

        {/* Tags under the arches */}
        {asking && archY !== null && !answered && q.removed && open.some((o, i) => !o && q.choices[i] === q.removed) && (
          <Tag x={laneX(q.choices.indexOf(q.removed))} y={Math.min(worldH - 26, archY + fullSignH / 2 + 70)} text="Not this one" tone="help" size={tagSize} />
        )}
        {answered && archY !== null && !pickedRight && rightIndex >= 0 && (
          <>
            <Tag x={laneX(rightIndex)} y={Math.min(worldH - 26, archY + fullSignH / 2 + tagSize + 6)} text="Right answer" tone="right" size={tagSize} />
            <Tag x={laneX(pickedIndex)} y={Math.min(worldH - 26, archY + fullSignH / 2 + tagSize + 6)} text="Not this one" tone="wrong" size={tagSize} />
          </>
        )}
        {view.phase === 'ask' && !answered && view.speed < 1 && archY !== null && (
          <Tag x={laneX(view.lane) + (view.lane >= 2 ? -LANE_W : LANE_W)} y={Math.min(worldH - 30, view.jeepY)} text="I'll wait!" tone="wait" size={tagSize} />
        )}
        {pickedRight && <Burst x={pickedIndex >= 2 ? laneX(0) + 30 : laneX(3) - 30} y={Math.max(cardBottom + 60, view.jeepY)} text="Beep beep!" calm={calm} />}

        {/* Pops: +1, +20, Bump! */}
        {view.pops.map((p) => {
          const age = (view.t - p.at) / POP_MS
          return p.text === 'Bump!' ? (
            <Burst key={p.id} x={Math.min(Math.max(p.x, ROAD_X + 110), WORLD_W - ROAD_X - 110)} y={Math.max(cardBottom + 50, p.y)} text="Bump!" calm={calm} />
          ) : (
            <text
              key={p.id}
              x={p.x}
              y={p.y - age * 50}
              opacity={1 - age * 0.8}
              textAnchor="middle"
              fill={c('road-coin')}
              stroke={INK}
              strokeWidth="5"
              paintOrder="stroke"
              style={{ font: `700 ${Math.max(28, minText * 1.4)}px var(--font-display)` }}
            >
              {p.text}
            </text>
          )
        })}

        <Hud coins={view.coins} combo={view.combo} size={hudSize} bumped={bumping} />
      </svg>

      {/* The question slides in over the top of the road. */}
      <div
        ref={cardRef}
        className={`${lata.card} ${styles.card}`}
        data-short={short || undefined}
        data-hidden={asking ? undefined : ''}
        data-long-prompt={isLongPrompt(q.card.prompt) ? '1' : undefined}
        style={{ left: (ROAD_X - 8) * k, right: (ROAD_X - 8) * k }}
        aria-hidden={asking ? undefined : true}
      >
        <div className={lata.head}>
          <span className={`${lata.num} ${styles.num}`} aria-hidden="true">
            {number}
          </span>
          <span className={`${lata.ask} ${styles.ask}`}>Drive through the right answer</span>
          {wasHelped(q) && (
            <span className={lata.helped}>
              <PawPrint size={14} strokeWidth={2.6} fill="currentColor" aria-hidden="true" /> {buddyName} helped
            </span>
          )}
          <span className={`${lata.from} ${styles.from}`}>
            From {teacher} · {subject}
          </span>
        </div>
        <h1 className={lata.prompt}>{q.card.prompt}</h1>
      </div>

      {/* The lanes as buttons while a question shows, for the keyboard and screen readers (taps go through to the road). */}
      {asking && !answered && (
        <div className={styles.lanes} role="group" aria-label="Lanes: steer into the right answer, then press GO">
          {Array.from({ length: LANES }, (_, i) => {
            const choice = q.choices[i]
            if (choice === undefined) return null
            return (
              <button
                key={choice}
                type="button"
                className={styles.laneButton}
                style={{ left: (ROAD_X + LANE_W * i) * k, top: 0, width: LANE_W * k, height: h }}
                disabled={!open[i] || view.phase !== 'ask'}
                aria-pressed={view.lane === i}
                aria-label={`Lane ${LETTERS[i]}: ${choice}${!open[i] ? `, closed (${buddyName} helped)` : ''}`}
                onClick={() => steer(i)}
              />
            )
          })}
        </div>
      )}

      {/* GO! on the grass at the right (only while a question shows) */}
      {asking && !answered && (
        <button
          type="button"
          className={styles.go}
          data-ready={goReady ? '' : undefined}
          style={{
            left: (WORLD_W - ROAD_X / 2 - 46) * k,
            top: h - 150 * k,
            width: 92 * k,
            height: 124 * k,
            fontSize: Math.max(22, minText * 1.1) * k,
          }}
          disabled={!goReady}
          aria-label={goReady ? `GO: drive through lane ${LETTERS[view.lane]}, ${q.choices[view.lane]}` : 'GO: wait for the arches'}
          onClick={go}
        >
          <span className={styles.pedal} aria-hidden="true" />
          GO!
        </button>
      )}
      <p className="visually-hidden" aria-live="polite">
        {asking && !answered && goReady ? `In lane ${LETTERS[view.lane]}: ${q.choices[view.lane]}. Press GO.` : ''}
      </p>
    </div>
  )
}

/** The road from above: grass and round trees on both sides, the shoulders, four lanes. */
function Road({ h, scroll, fast }: { h: number; scroll: number; fast: boolean }) {
  const trees: [number, number, number][] = [
    [36, 40, 28],
    [80, 200, 22],
    [34, 360, 28],
    [76, 520, 22],
    [WORLD_W - 34, 120, 28],
    [WORLD_W - 78, 280, 22],
    [WORLD_W - 32, 440, 26],
    [WORLD_W - 74, 600, 22],
  ]
  const loop = h + 140
  const dashGap = 120
  const dashes = Math.ceil(h / dashGap) + 2
  return (
    <g>
      <rect width={WORLD_W} height={h} fill={c('road-grass')} />
      {trees.map(([tx, ty, r], i) => {
        const y = ((ty + scroll) % loop) - 70
        return (
          <g key={i}>
            <circle cx={tx + 4} cy={y + 5} r={r} fill="#000" opacity="0.1" />
            <circle cx={tx} cy={y} r={r} fill={c('road-tree')} />
            <circle cx={tx - r * 0.3} cy={y - r * 0.3} r={r * 0.55} fill={c('road-tree-light')} />
          </g>
        )
      })}
      <rect x={ROAD_X - 14} width={LANE_W * LANES + 28} height={h} fill={c('road-shoulder')} />
      <rect x={ROAD_X} width={LANE_W * LANES} height={h} fill={c('road-asphalt')} />
      <path d={`M${ROAD_X + 4} 0 V${h} M${ROAD_X + LANE_W * LANES - 4} 0 V${h}`} stroke={c('road-line')} strokeWidth="5" />
      {[1, 2, 3].map((l) => (
        <g key={l}>
          {Array.from({ length: dashes }, (_, d) => (
            <rect key={d} x={ROAD_X + LANE_W * l - 3} y={((d * dashGap + scroll) % (dashes * dashGap)) - dashGap} width="6" height={fast ? 66 : 52} rx="3" fill={c('road-line')} />
          ))}
        </g>
      ))}
      {/* Speed streaks on the shoulders */}
      {fast &&
        [ROAD_X - 7, ROAD_X + LANE_W * LANES + 7].map((x) =>
          [0, 1, 2, 3, 4].map((k) => (
            <path key={`${x}-${k}`} d={`M${x} ${((k * 170 + scroll * 1.6) % (h + 100)) - 80} v70`} stroke={c('road-line')} strokeWidth="3" strokeLinecap="round" opacity="0.8" />
          )),
        )}
    </g>
  )
}

function ThingShape({ th, t }: { th: Thing; t: number }) {
  const x = thingX(th, t)
  if (th.kind === 'coin') return th.hit ? null : <Coin x={x} y={th.y} />
  if (th.kind === 'pothole') return <Pothole x={x} y={th.y} />
  if (th.kind === 'chicken') return <Chicken x={x} y={th.y} flap={th.hit === true} />
  return <Trike x={x} y={th.y} />
}

function Coin({ x, y, r = 16 }: { x: number; y: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle cx="2" cy="4" r={r} fill="#000" opacity="0.12" />
      <circle r={r} fill={c('road-coin')} stroke={INK} strokeWidth="2.5" />
      <circle r={r * 0.62} fill="none" stroke={c('road-coin-ring')} strokeWidth="2.5" />
      <path d={`M${-r * 0.3} ${-r * 0.5} q${r * 0.2} ${-r * 0.15} ${r * 0.35} 0`} stroke={c('road-coin-shine')} strokeWidth="3" strokeLinecap="round" fill="none" />
    </g>
  )
}

function Pothole({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-46 -6 q6 -24 40 -26 q34 -4 50 14 q12 18 -6 32 q-26 16 -58 8 q-30 -8 -26 -28 Z" fill={c('road-hole')} stroke={INK} strokeWidth="2.5" />
      <path d="M-34 -2 q8 -16 32 -16 q26 0 36 12 q4 14 -14 22 q-24 8 -42 2 q-16 -6 -12 -20 Z" fill={c('road-hole-deep')} />
      <path d="M44 4 l14 -6 l8 6 M-46 -2 l-12 -8" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  )
}

/** A chicken seen from above, walking left (it flaps when bumped). */
function Chicken({ x, y, flap }: { x: number; y: number; flap: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`} strokeLinejoin="round">
      <ellipse cx="3" cy="5" rx="24" ry="18" fill="#000" opacity="0.12" />
      {flap && <path d="M-6 -16 l-10 -16 l18 8 M-6 16 l-10 16 l18 -8" stroke={INK} strokeWidth="2" fill={c('road-chicken')} />}
      <path d="M14 -2 l18 -8 l-4 10 l6 8 l-20 0 Z" fill={c('road-chicken-tail')} stroke={INK} strokeWidth="2" />
      <ellipse rx="22" ry="17" fill={c('road-chicken')} stroke={INK} strokeWidth="2.5" />
      <path d="M-4 -8 q8 6 14 0 M-4 8 q8 -6 14 0" stroke={c('road-chicken-tail')} strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="-22" cy="0" r="10" fill={c('road-chicken')} stroke={INK} strokeWidth="2.5" />
      <path d="M-30 -2 l-10 2 l10 3 Z" fill={c('road-chicken-beak')} stroke={INK} strokeWidth="1.5" />
      <path d="M-26 -10 q-4 -6 2 -6 q2 -4 6 0 q4 -2 4 4 Z" fill={c('road-chicken-comb')} stroke={INK} strokeWidth="1.5" />
      <circle cx="-25" cy="-4" r="1.8" fill={INK} />
      <circle cx="-25" cy="4" r="1.8" fill={INK} />
    </g>
  )
}

/** A tricycle from above, nose up: the motorbike with a covered sidecar on its right. */
function Trike({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x - 8} ${y})`} strokeLinejoin="round">
      <rect x="-30" y="-46" width="76" height="100" rx="14" fill="#000" opacity="0.12" />
      <rect x="-26" y="-50" width="12" height="96" rx="6" fill={c('road-trike-bike')} stroke={INK} strokeWidth="2.5" />
      <path d="M-34 -36 h28" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <circle cx="-20" cy="-12" r="9" fill={c('road-trike-tire')} />
      <rect x="-6" y="-38" width="48" height="82" rx="10" fill={c('road-trike')} stroke={INK} strokeWidth="2.5" />
      <rect x="0" y="-32" width="36" height="54" rx="6" fill={c('road-trike-roof')} stroke={INK} strokeWidth="1.8" />
      <path d="M0 -14 H36 M0 4 H36" stroke={c('jeep-stripe')} strokeWidth="4" />
      <rect x="2" y="28" width="32" height="10" rx="3" fill={c('jeep-sign')} stroke={INK} strokeWidth="1.5" />
    </g>
  )
}

/** The coin count (top left, on the grass) and the combo (top right). */
function Hud({ coins, combo, size, bumped }: { coins: number; combo: number; size: number; bumped: boolean }) {
  const pillW = Math.min(ROAD_X - 12, Math.max(100, size * 4.2))
  const pillH = size * 1.8
  const font = { font: `700 ${size}px var(--font-display)` }
  const small = { font: `600 ${Math.max(14, size * 0.66)}px var(--font-display)` }
  const left = ROAD_X / 2
  const right = WORLD_W - ROAD_X / 2
  return (
    <g>
      <g transform={`translate(${left} 14)`}>
        <rect x={-pillW / 2} width={pillW} height={pillH} rx={pillH / 2} fill={c('input-bg')} stroke={INK} strokeWidth="2.5" />
        <Coin x={-pillW / 2 + pillH / 2 + 2} y={pillH / 2} r={size * 0.5} />
        <text x={size * 0.6} y={pillH / 2 + size * 0.36} textAnchor="middle" fill={INK} style={font}>
          {coins}
        </text>
      </g>
      <g transform={`translate(${right} 14)`}>
        <rect
          x={-pillW / 2}
          width={pillW}
          height={pillH}
          rx={pillH / 2}
          fill={bumped ? c('road-combo-lost') : combo >= 3 ? c('road-combo-hot') : c('input-bg')}
          stroke={INK}
          strokeWidth="2.5"
        />
        <text y={pillH / 2 + size * 0.36} textAnchor="middle" fill={INK} style={font}>
          x{combo}
        </text>
        <text y={pillH + size * 0.95} textAnchor="middle" fill={INK} style={small}>
          combo
        </text>
      </g>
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
      {[-0.3, -0.1, 0.1, 0.3].map((t, i) => (
        <path key={i} d={`M${x + t * w - 8} ${top + h + 3} l16 0 l-8 ${FLAGS_H - 4} Z`} fill={c(LETTER_COLORS[(letter + i) % 4])} opacity="0.9" />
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
function Jeep({ fast, brake }: { fast: boolean; brake: boolean }) {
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
      {brake && (
        <g>
          <circle cx="-30" cy="84" r="10" fill={c('jeep-brake')} opacity="0.4" />
          <circle cx="30" cy="84" r="10" fill={c('jeep-brake')} opacity="0.4" />
          <rect x="-36" y="78" width="12" height="7" rx="3" fill={c('jeep-brake')} stroke={INK} strokeWidth="1.5" />
          <rect x="24" y="78" width="12" height="7" rx="3" fill={c('jeep-brake')} stroke={INK} strokeWidth="1.5" />
        </g>
      )}
      <rect x="-26" y="80" width="52" height="8" rx="3" fill={c('jeep-chrome')} stroke={INK} strokeWidth="2" />
    </g>
  )
}

type TagTone = 'help' | 'right' | 'wrong' | 'wait'

/** A pill: "Right answer" (green), "Not this one" (cream), the buddy's paw, or "I'll wait!". */
function Tag({ x, y, text, tone, size }: { x: number; y: number; text: string; tone: TagTone; size: number }) {
  const s = size / 19
  const width = (text.length * 10.2 + (tone === 'help' ? 54 : 30)) * s
  const fill = tone === 'right' ? c('game-right-pill') : c('warn-bg')
  return (
    <g transform={`translate(${Math.max(ROAD_X + width / 2 - 10, Math.min(WORLD_W - ROAD_X - width / 2 + 10, x))} ${y})`}>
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

/** "Beep beep!" or "Bump!" in a yellow burst. */
function Burst({ x, y, text, calm }: { x: number; y: number; text: string; calm: boolean }) {
  const pts = Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2
    const r = i % 2 ? 34 : 48
    return `${(Math.cos(a) * r * 1.6).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`
  }).join(' ')
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={calm ? undefined : styles.beep}>
        <polygon points={pts} fill={c('lata-burst')} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <text y="9" textAnchor="middle" fill={INK} style={{ font: '700 25px var(--font-display)' }}>
          {text}
        </text>
      </g>
    </g>
  )
}
