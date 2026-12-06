import { useRef, useState, type PointerEvent } from 'react'
import { Check, RefreshCw } from 'lucide-react'
import { GERMS, SCRUB_HINTS, SCRUB_STEPS, type ScrubStep } from './healthCenterData'
import type { Say, StationProps } from './Stations'
import { StationFrame } from './Stations'
import handPalmUrl from '../../assets/health/scrub/hand_palm.webp'
import handBackUrl from '../../assets/health/scrub/hand_back.webp'
import tapUrl from '../../assets/health/scrub/tap.webp'
import soapUrl from '../../assets/health/scrub/soap.webp'
import towelUrl from '../../assets/health/scrub/towel.webp'
import germGreenUrl from '../../assets/health/scrub/germ_green.webp'
import germPurpleUrl from '../../assets/health/scrub/germ_purple.webp'
import germOrangeUrl from '../../assets/health/scrub/germ_orange.webp'
import germBlueUrl from '../../assets/health/scrub/germ_blue.webp'
import styles from './GermScrub.module.css'

const GERM_ART = [germGreenUrl, germPurpleUrl, germOrangeUrl, germBlueUrl]

/** The scene is 800 x 500; the hand picture (265 x 360) sits in it at HAND_X, HAND_Y, scaled by HAND_S. */
const HAND_X = 294
const HAND_Y = 118
const HAND_S = 0.8
/** How much rubbing (in hand picture units) cleans one germ. */
const RUB_PER_GERM = 320
/** A rub counts for a germ this close to the finger (hand picture units). */
const REACH = 46
/** One tap (or Enter) on a germ cleans this much of it. */
const TAP_CLEAN = 0.34

const INK = 'var(--color-card-border)'

type Thing = 'tap' | 'soap' | 'hand' | 'towel'
const WANTS: Record<ScrubStep, Thing> = { wet: 'tap', soap: 'soap', scrub: 'hand', rinse: 'tap', dry: 'towel' }

/**
 * Wash Your Hands as Germ Scrub: the Student really washes a hand, step by step.
 * Tap the tap (wet), press the soap, rub every germ off both sides of the hand
 * with a finger (or tap / Enter on each germ), tap the tap (rinse), tap the towel (dry).
 * A wrong thing tapped gives a hint; nothing is timed.
 */
export function GermScrubStation({ buddy, onDone }: StationProps) {
  const [step, setStep] = useState(0)
  const [side, setSide] = useState<'palm' | 'back'>('palm')
  const [dirt, setDirt] = useState<Record<string, number>>(() => Object.fromEntries(GERMS.map((g) => [g.id, 1])))
  const [water, setWater] = useState(false)
  const [say, setSay] = useState<Say>({ text: SCRUB_STEPS[0].ask, tone: 'info' })
  const [wiggle, setWiggle] = useState<{ thing: Thing; n: number } | null>(null)
  const sceneRef = useRef<SVGSVGElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  /** How far the finger rubbed since it went down (a tap barely moves). */
  const travelled = useRef(0)

  const current = SCRUB_STEPS[Math.min(step, SCRUB_STEPS.length - 1)]
  const finished = step >= SCRUB_STEPS.length
  const left = GERMS.filter((g) => dirt[g.id] > 0)
  const leftHere = left.filter((g) => g.side === side)
  const cleaned = 1 - GERMS.reduce((sum, g) => sum + dirt[g.id], 0) / GERMS.length

  const advance = () => {
    const n = step + 1
    setSay({ text: n < SCRUB_STEPS.length ? `${current.done} ${SCRUB_STEPS[n].ask}` : current.done, tone: 'right' })
    setStep(n)
    if (n === SCRUB_STEPS.length) setTimeout(onDone, 1600)
  }

  const use = (thing: Thing) => {
    if (finished) return
    if (thing !== WANTS[current.id]) {
      setWiggle((w) => ({ thing, n: (w?.n ?? 0) + 1 }))
      setSay({ text: SCRUB_HINTS[current.id], tone: 'hint' })
      return
    }
    if (thing === 'hand') return
    if (thing === 'tap') {
      setWater(true)
      setTimeout(() => setWater(false), 1100)
    }
    advance()
  }

  const clean = (ids: { id: string; amount: number }[]) => {
    if (current.id !== 'scrub') return
    const next = { ...dirt }
    for (const { id, amount } of ids) next[id] = Math.max(0, next[id] - amount)
    setDirt(next)
    const stillAny = GERMS.filter((g) => next[g.id] > 0)
    const wasHere = GERMS.some((g) => g.side === side && dirt[g.id] > 0)
    const stillHere = GERMS.some((g) => g.side === side && next[g.id] > 0)
    if (!stillAny.length) setTimeout(advance, 300)
    else if (wasHere && !stillHere) {
      setSay({ text: `This side is clean! Flip your hand: ${stillAny.length} more on the ${side === 'palm' ? 'back' : 'palm'}.`, tone: 'right' })
    }
  }

  /** The finger on the hand, in hand picture units. */
  const toHand = (e: PointerEvent) => {
    const svg = sceneRef.current
    const m = svg?.getScreenCTM()
    if (!svg || !m) return null
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
    return { x: (p.x - HAND_X) / HAND_S, y: (p.y - HAND_Y) / HAND_S }
  }

  const rub = (e: PointerEvent<HTMLDivElement>) => {
    if (current.id !== 'scrub' || !(e.buttons & 1)) return
    const p = toHand(e)
    if (!p) return
    const prev = last.current
    last.current = p
    if (!prev) return
    const moved = Math.hypot(p.x - prev.x, p.y - prev.y)
    travelled.current += moved
    const hits = leftHere.filter((g) => Math.hypot(g.x - p.x, g.y - p.y) < REACH).map((g) => ({ id: g.id, amount: moved / RUB_PER_GERM }))
    if (hits.length) clean(hits)
  }

  const soapy = step >= 2 && step < 4
  const wet = step >= 1 && step < 5
  const dry = finished
  const wantThing = finished ? null : WANTS[current.id]

  const work = (
    <div className={styles.scene}>
      <svg ref={sceneRef} viewBox="0 0 800 500" className={styles.art} aria-hidden="true" focusable="false" strokeLinejoin="round" strokeLinecap="round">
        {/* Wall tiles and the counter. */}
        <rect width="800" height="500" fill="#eef8f1" />
        <path d={Array.from({ length: 9 }, (_, i) => `M${i * 100} 0V350`).join('') + Array.from({ length: 4 }, (_, i) => `M0 ${i * 90 + 80}H800`).join('')} stroke="#cfe9d8" strokeWidth="3" />
        <rect x="-10" y="350" width="820" height="160" fill="#d9a56b" stroke={INK} strokeWidth="5" />
        <rect x="-10" y="350" width="820" height="22" fill="#e8bd86" stroke={INK} strokeWidth="5" />
        {/* The basin. */}
        <ellipse cx="400" cy="372" rx="190" ry="34" fill="#cfeaf6" stroke={INK} strokeWidth="5" />
        <ellipse cx="400" cy="378" rx="150" ry="20" fill="#b7dcee" />
        {/* The tap, with water when it runs. */}
        <g className={wiggle?.thing === 'tap' ? styles.wiggle : undefined} key={`tap-${wiggle?.thing === 'tap' ? wiggle.n : 0}`}>
          <image href={tapUrl} x="318" y="-6" width="160" height="131" />
        </g>
        {water && <path className={styles.water} d="M447 118h24v232h-24z" fill="#8fd0ee" opacity="0.8" />}
        {/* The soap pump. */}
        <g className={wiggle?.thing === 'soap' ? styles.wiggle : undefined} key={`soap-${wiggle?.thing === 'soap' ? wiggle.n : 0}`}>
          <image href={soapUrl} x="628" y="220" width="80" height="134" />
        </g>
        {/* The towel on its hook. */}
        <g className={wiggle?.thing === 'towel' ? styles.wiggle : undefined} key={`towel-${wiggle?.thing === 'towel' ? wiggle.n : 0}`}>
          <image href={towelUrl} x="66" y="66" width="134" height="233" />
        </g>
        {/* The hand. */}
        <g transform={`translate(${HAND_X} ${HAND_Y}) scale(${HAND_S})`} className={wiggle?.thing === 'hand' ? styles.wiggle : undefined}>
          <Hand back={side === 'back'} />
          {wet && !soapy && <Drops />}
          {soapy && <Foam />}
          {dry && <Sparkles />}
          {GERMS.filter((g) => g.side === side && dirt[g.id] > 0).map((g) => (
            <Germ key={g.id} x={g.x} y={g.y} left={dirt[g.id]} kind={GERMS.indexOf(g) % GERM_ART.length} />
          ))}
        </g>
      </svg>

      {/* What can be tapped: the pictures above are only drawings. */}
      <button type="button" className={`${styles.hit} ${wantThing === 'tap' ? styles.glow : ''}`} style={{ left: '39%', top: '0%', width: '22%', height: '26%' }} onClick={() => use('tap')} aria-label="Tap (water)" />
      <button type="button" className={`${styles.hit} ${wantThing === 'soap' ? styles.glow : ''}`} style={{ left: '77%', top: '42%', width: '13%', height: '30%' }} onClick={() => use('soap')} aria-label="Soap pump" />
      <button type="button" className={`${styles.hit} ${wantThing === 'towel' ? styles.glow : ''}`} style={{ left: '8%', top: '13%', width: '18%', height: '48%' }} onClick={() => use('towel')} aria-label="Towel" />
      <div
        className={styles.handArea}
        onPointerDown={(e) => {
          if (current.id !== 'scrub') {
            use('hand')
            return
          }
          last.current = toHand(e)
          travelled.current = 0
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={rub}
        onPointerUp={(e) => {
          // A tap (no rubbing) on a germ cleans a bit of it too.
          const p = toHand(e)
          if (p && travelled.current < 6) {
            const g = leftHere.find((germ) => Math.hypot(germ.x - p.x, germ.y - p.y) < REACH)
            if (g) clean([{ id: g.id, amount: TAP_CLEAN }])
          }
          last.current = null
        }}
        onPointerCancel={() => (last.current = null)}
      />
      {/* Keyboard: each germ is a button (Enter scrubs it). The finger uses the hand area above. */}
      {current.id === 'scrub' &&
        leftHere.map((g) => (
          <button
            key={g.id}
            type="button"
            className={styles.germHit}
            style={{ left: `${((HAND_X + g.x * HAND_S) / 800) * 100}%`, top: `${((HAND_Y + g.y * HAND_S) / 500) * 100}%` }}
            onClick={() => clean([{ id: g.id, amount: TAP_CLEAN }])}
            aria-label={`Germ on the ${g.where}: scrub it`}
          />
        ))}

      {current.id === 'scrub' && (
        <>
          <div className={styles.meter} aria-label={`${Math.round(cleaned * 100)}% clean`}>
            <span className={styles.meterLabel}>Bubbles</span>
            <span className={styles.meterBar}>
              <i style={{ width: `${cleaned * 100}%` }} />
            </span>
            <span className={styles.meterLeft}>{left.length} germs left</span>
          </div>
          <button type="button" className={styles.flip} onClick={() => setSide(side === 'palm' ? 'back' : 'palm')}>
            <RefreshCw size="1em" strokeWidth={3} aria-hidden="true" />
            {side === 'palm' ? 'See the back' : 'See the palm'}
            {left.some((g) => g.side !== side) && <span className={styles.flipCount}>{left.filter((g) => g.side !== side).length}</span>}
          </button>
        </>
      )}
    </div>
  )

  const chips = (
    <ol className={styles.chips}>
      {SCRUB_STEPS.map((s, i) => (
        <li key={s.id} className={i < step ? styles.chipDone : i === step ? styles.chipNow : styles.chip}>
          {i < step ? <Check size="0.9em" strokeWidth={4} aria-hidden="true" /> : <span>{i + 1}</span>}
          {s.chip}
        </li>
      ))}
    </ol>
  )

  return <StationFrame station="washHands" work={work} side={chips} done={step} total={SCRUB_STEPS.length} say={say} buddy={buddy} />
}

/** The hand picture, palm or back (Gemini art). 265 x 360. */
function Hand({ back }: { back: boolean }) {
  return <image href={back ? handBackUrl : handPalmUrl} width="265" height="360" preserveAspectRatio="xMidYMax meet" />
}

function Germ({ x, y, left, kind }: { x: number; y: number; left: number; kind: number }) {
  const r = 16 + 12 * left
  return (
    <g transform={`translate(${x} ${y})`} opacity={0.35 + 0.65 * left} className={styles.germ}>
      <image href={GERM_ART[kind]} x={-r * 1.25} y={-r * 1.1} width={r * 2.5} height={r * 2.2} />
    </g>
  )
}

function Foam() {
  const blobs = [
    [96, 200, 20], [140, 226, 26], [190, 212, 22], [212, 250, 18], [110, 260, 22], [170, 268, 24], [150, 160, 16], [200, 160, 15], [50, 190, 14],
  ]
  return (
    <g fill="#fff" stroke="#9fd6ee" strokeWidth="3" opacity="0.92">
      {blobs.map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
      ))}
    </g>
  )
}

function Drops() {
  const drops = [
    [110, 220], [176, 204], [200, 260], [142, 290], [90, 90], [196, 80],
  ]
  return (
    <g fill="#8fd0ee" stroke={INK} strokeWidth="2.5">
      {drops.map(([x, y]) => (
        <path key={`${x}-${y}`} d={`M${x} ${y - 12}q9 12 0 18q-9-6 0-18z`} />
      ))}
    </g>
  )
}

function Sparkles() {
  const at = [
    [40, 110], [250, 60], [100, -6], [250, 240], [20, 230],
  ]
  return (
    <g fill="#ffd95a" stroke={INK} strokeWidth="3">
      {at.map(([x, y]) => (
        <path key={`${x}-${y}`} d={`M${x} ${y - 16}l5 11 11 5-11 5-5 11-5-11-11-5 11-5z`} />
      ))}
    </g>
  )
}
