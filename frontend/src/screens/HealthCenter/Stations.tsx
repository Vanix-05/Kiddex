import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import bodyMapUrl from '../../assets/health/body-map.webp'
import { FoodIcon } from './foodIcons'
import {
  BODY_PARTS,
  FOODS,
  SITUATIONS,
  STATIONS,
  TRAYS,
  WASH_BONUS,
  WASH_STEPS,
  shuffled,
  type Choice,
  type StationId,
} from './healthCenterData'
import { useDragPick } from './useDragPick'
import styles from './HealthCenter.module.css'

/** What the buddy says in the bubble. */
export interface Say {
  text: string
  tone: 'info' | 'right' | 'hint'
}

export interface StationProps {
  /** The buddy (Companion) standing by the bubble. */
  buddy: ReactNode
  /** Every card or answer is done: the "Did you know?" card comes next. */
  onDone: () => void
}

/**
 * One station's board: the work on the left; on the right the title, the task,
 * the progress dots, any cards to place, and the buddy with a speech bubble.
 */
function StationFrame({
  station,
  work,
  side,
  done,
  total,
  say,
  buddy,
  wide = false,
}: {
  station: StationId
  work: ReactNode
  side?: ReactNode
  done: number
  total: number
  say: Say
  buddy: ReactNode
  /** The work area takes more room (Healthy Tray). */
  wide?: boolean
}) {
  const info = STATIONS.find((s) => s.id === station)!
  return (
    <div className={wide ? `${styles.board} ${styles.boardWide}` : styles.board}>
      <div className={styles.work}>{work}</div>
      <aside className={styles.side}>
        <div className={styles.sideHead}>
          <h2 className={styles.stationTitle}>{info.name}</h2>
          <span className={styles.dots} aria-label={`${done} of ${total} done`}>
            {Array.from({ length: total }, (_, i) => (
              <i key={i} className={i < done ? styles.dotDone : i === done ? styles.dotNow : undefined} />
            ))}
          </span>
        </div>
        <p className={styles.task}>{info.task}</p>
        {side}
        <div className={styles.guide}>
          <div className={styles.guideBuddy}>{buddy}</div>
          <p key={say.text} className={`${styles.bubble} ${say.tone === 'right' ? styles.bubbleRight : say.tone === 'hint' ? styles.bubbleHint : ''}`} role="status">
            {say.text}
          </p>
        </div>
      </aside>
    </div>
  )
}

/** The card that follows the finger while dragging. */
function Ghost({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <div className={styles.ghost} style={{ left: x, top: y } as CSSProperties} aria-hidden="true">
      {children}
    </div>
  )
}

// ---------- 1. Body Map ----------

/** The paper is a 1376 x 820 box: the picture (776 wide) in the middle, the name slots beside it. */
const PAPER_W = 1376
const PAPER_H = 820
const PIC_X = 300
const PIC_W = 776
const SLOT_X = { left: 150, right: 1226 }

export function BodyMapStation({ buddy, onDone }: StationProps) {
  const [placed, setPlaced] = useState<string[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const [shake, setShake] = useState<{ id: string; n: number } | null>(null)
  const [say, setSay] = useState<Say>({ text: 'Drag a name to its spot, or tap a name and then tap the spot.', tone: 'info' })
  const pool = useMemo(() => shuffled(BODY_PARTS), [])

  const tryPlace = (id: string, slot: string | null) => {
    setPicked(null)
    if (!slot) return
    const part = BODY_PARTS.find((p) => p.id === id)!
    if (slot !== id) {
      setShake((s) => ({ id, n: (s?.n ?? 0) + 1 }))
      setSay({ text: `Not there! ${part.name}: ${part.hint}`, tone: 'hint' })
      return
    }
    const next = [...placed, id]
    setPlaced(next)
    setSay({ text: part.right, tone: 'right' })
    if (next.length === BODY_PARTS.length) setTimeout(onDone, 1400)
  }
  const { drag, bind } = useDragPick({ onTap: (id) => setPicked((p) => (p === id ? null : id)), onDrop: tryPlace })
  const dragged = drag && BODY_PARTS.find((p) => p.id === drag.id)

  const work = (
    <div className={styles.paper} style={{ aspectRatio: `${PAPER_W} / ${PAPER_H}` }}>
      <img className={styles.bodyPic} src={bodyMapUrl} alt="A kid's body with the brain, lungs, heart, stomach and intestines showing" style={{ left: `${(PIC_X / PAPER_W) * 100}%`, width: `${(PIC_W / PAPER_W) * 100}%` }} draggable={false} />
      <svg className={styles.leaders} viewBox={`0 0 ${PAPER_W} ${PAPER_H}`} preserveAspectRatio="none" aria-hidden="true">
        {BODY_PARTS.map((p) => {
          const ox = PIC_X + (p.x / 100) * PIC_W
          const oy = (p.y / 100) * PAPER_H
          const sx = SLOT_X[p.side] + (p.side === 'left' ? 141 : -141)
          const sy = (p.slotY / 100) * PAPER_H
          return (
            <g key={p.id}>
              <line x1={sx} y1={sy} x2={ox} y2={oy} className={styles.leaderLine} />
              <circle cx={ox} cy={oy} r={11} className={styles.leaderDot} />
            </g>
          )
        })}
      </svg>
      {BODY_PARTS.map((p) => {
        const done = placed.includes(p.id)
        const style = { left: `${(SLOT_X[p.side] / PAPER_W) * 100}%`, top: `${p.slotY}%` } as CSSProperties
        return done ? (
          <span key={p.id} className={`${styles.slot} ${styles.slotDone}`} style={style}>
            <Check size="1em" strokeWidth={3.5} aria-hidden="true" />
            {p.name}
          </span>
        ) : (
          <button
            key={p.id}
            type="button"
            className={picked ? `${styles.slot} ${styles.slotReady}` : styles.slot}
            style={style}
            data-drop={p.id}
            aria-label={picked ? `Put ${BODY_PARTS.find((x) => x.id === picked)!.name} here` : 'Empty name spot'}
            onClick={() => picked && tryPlace(picked, p.id)}
          />
        )
      })}
    </div>
  )

  const side = (
    <div className={styles.chips}>
      {pool
        .filter((p) => !placed.includes(p.id))
        .map((p) => (
          <button
            key={`${p.id}-${shake?.id === p.id ? shake.n : 0}`}
            type="button"
            className={`${styles.chip} ${picked === p.id ? styles.chipPicked : ''} ${shake?.id === p.id ? styles.shake : ''} ${drag?.id === p.id ? styles.chipAway : ''}`}
            aria-pressed={picked === p.id}
            {...bind(p.id)}
          >
            {p.name}
          </button>
        ))}
      {dragged && drag && (
        <Ghost x={drag.x} y={drag.y}>
          <span className={`${styles.chip} ${styles.chipPicked}`}>{dragged.name}</span>
        </Ghost>
      )}
    </div>
  )

  return <StationFrame station="bodyMap" work={work} side={side} done={placed.length} total={BODY_PARTS.length} say={say} buddy={buddy} />
}

// ---------- A question with one right answer (Wash Your Hands' bonus, What Should You Do?) ----------

function ChoiceCard({ choice, onRight, onWrong }: { choice: Choice; onRight: () => void; onWrong: () => void }) {
  const answers = useMemo(() => shuffled(choice.answers), [choice])
  const [wrong, setWrong] = useState<string[]>([])
  const [right, setRight] = useState(false)
  return (
    <div className={styles.choice}>
      <p className={styles.question}>{choice.question}</p>
      <div className={styles.answers}>
        {answers.map((a) => {
          const isRight = a === choice.answers[0]
          const off = wrong.includes(a)
          return (
            <button
              key={a}
              type="button"
              className={`${styles.answer} ${off ? `${styles.answerWrong} ${styles.shake}` : ''} ${right && isRight ? styles.answerRight : ''}`}
              disabled={off || right}
              onClick={() => {
                if (isRight) {
                  setRight(true)
                  onRight()
                } else {
                  setWrong((w) => [...w, a])
                  onWrong()
                }
              }}
            >
              {right && isRight && <Check size="1.1em" strokeWidth={3.5} aria-hidden="true" />}
              {a}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ---------- 2. Wash Your Hands ----------

export function WashHandsStation({ buddy, onDone }: StationProps) {
  const cards = useMemo(() => shuffled(WASH_STEPS), [])
  const [done, setDone] = useState(0)
  const [shake, setShake] = useState<{ id: string; n: number } | null>(null)
  const [bonus, setBonus] = useState(false)
  const [say, setSay] = useState<Say>({ text: 'What do you do first? Tap that step.', tone: 'info' })
  const total = WASH_STEPS.length + 1

  const tap = (id: string) => {
    const next = WASH_STEPS[done]
    if (id !== next.id) {
      setShake((s) => ({ id, n: (s?.n ?? 0) + 1 }))
      setSay({ text: `Not yet! ${next.hint}`, tone: 'hint' })
      return
    }
    const n = done + 1
    setDone(n)
    if (n === WASH_STEPS.length) {
      setSay({ text: 'All 6 steps! One last question.', tone: 'right' })
      setTimeout(() => setBonus(true), 900)
    } else setSay({ text: 'Yes! What comes next?', tone: 'right' })
  }

  const work = bonus ? (
    <ChoiceCard
      choice={WASH_BONUS}
      onRight={() => {
        setDone(total)
        setSay({ text: 'Right! Scrub for 20 seconds every time.', tone: 'right' })
        setTimeout(onDone, 1400)
      }}
      onWrong={() => setSay({ text: WASH_BONUS.hint, tone: 'hint' })}
    />
  ) : (
    <div className={styles.wash}>
      <ol className={styles.steps}>
        {WASH_STEPS.map((s, i) => (
          <li key={s.id} className={i < done ? styles.stepDone : i === done ? styles.stepNow : styles.step}>
            <span className={styles.stepNum}>{i < done ? <Check size="0.9em" strokeWidth={4} aria-hidden="true" /> : i + 1}</span>
            <span>{i < done ? s.text : ''}</span>
          </li>
        ))}
      </ol>
      <div className={styles.washCards}>
        {cards
          .filter((c) => WASH_STEPS.findIndex((s) => s.id === c.id) >= done)
          .map((c) => (
            <button key={`${c.id}-${shake?.id === c.id ? shake.n : 0}`} type="button" className={`${styles.card} ${shake?.id === c.id ? styles.shake : ''}`} onClick={() => tap(c.id)}>
              {c.text}
            </button>
          ))}
      </div>
    </div>
  )

  return <StationFrame station="washHands" work={work} done={done} total={total} say={say} buddy={buddy} />
}

// ---------- 3. Healthy Tray ----------

export function HealthyTrayStation({ buddy, onDone }: StationProps) {
  const foods = useMemo(() => shuffled(FOODS), [])
  const [placed, setPlaced] = useState<string[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const [shake, setShake] = useState<{ id: string; n: number } | null>(null)
  const [say, setSay] = useState<Say>({ text: 'Drag a food to a tray, or tap the food and then the tray.', tone: 'info' })

  const tryPlace = (id: string, tray: string | null) => {
    setPicked(null)
    if (!tray) return
    const food = FOODS.find((f) => f.id === id)!
    if (food.tray !== tray) {
      setShake((s) => ({ id, n: (s?.n ?? 0) + 1 }))
      setSay({ text: `Hmm, not that tray. ${food.name}: ${food.hint}`, tone: 'hint' })
      return
    }
    const next = [...placed, id]
    setPlaced(next)
    const trayName = TRAYS.find((t) => t.id === tray)!.name
    setSay({ text: `Yes! ${food.name} is a ${trayName} food.`, tone: 'right' })
    if (next.length === FOODS.length) setTimeout(onDone, 1400)
  }
  const { drag, bind } = useDragPick({ onTap: (id) => setPicked((p) => (p === id ? null : id)), onDrop: tryPlace })
  const dragged = drag && FOODS.find((f) => f.id === drag.id)

  const work = (
    <div className={styles.tray}>
      <div className={styles.foods}>
        {foods
          .filter((f) => !placed.includes(f.id))
          .map((f) => (
            <button
              key={`${f.id}-${shake?.id === f.id ? shake.n : 0}`}
              type="button"
              className={`${styles.food} ${picked === f.id ? styles.chipPicked : ''} ${shake?.id === f.id ? styles.shake : ''} ${drag?.id === f.id ? styles.chipAway : ''}`}
              aria-pressed={picked === f.id}
              {...bind(f.id)}
            >
              <FoodIcon id={f.id} size={44} />
              <span>{f.name}</span>
            </button>
          ))}
      </div>
      <div className={styles.trays}>
        {TRAYS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`${styles.trayBox} ${styles[`tray_${t.id}`]} ${picked ? styles.trayReady : ''}`}
            data-drop={t.id}
            aria-label={picked ? `Put it on the ${t.name} tray` : `${t.name} tray`}
            onClick={() => picked && tryPlace(picked, t.id)}
          >
            <span className={styles.trayName}>{t.name}</span>
            <span className={styles.trayLine}>{t.line}</span>
            <span className={styles.trayFoods}>
              {FOODS.filter((f) => f.tray === t.id && placed.includes(f.id)).map((f) => (
                <FoodIcon key={f.id} id={f.id} size={30} />
              ))}
            </span>
          </button>
        ))}
      </div>
      {dragged && drag && (
        <Ghost x={drag.x} y={drag.y}>
          <span className={`${styles.food} ${styles.chipPicked}`}>
            <FoodIcon id={dragged.id} size={44} />
            <span>{dragged.name}</span>
          </span>
        </Ghost>
      )}
    </div>
  )

  return <StationFrame station="healthyTray" work={work} done={placed.length} total={FOODS.length} say={say} buddy={buddy} wide />
}

// ---------- 4. What Should You Do? ----------

export function WhatToDoStation({ buddy, onDone }: StationProps) {
  const [index, setIndex] = useState(0)
  const [say, setSay] = useState<Say>({ text: 'Read it, then pick the best thing to do.', tone: 'info' })
  const situation = SITUATIONS[Math.min(index, SITUATIONS.length - 1)]

  const work = (
    <ChoiceCard
      key={index}
      choice={situation}
      onRight={() => {
        setSay({ text: 'That’s the safe thing to do!', tone: 'right' })
        setTimeout(() => {
          const n = index + 1
          setIndex(n)
          if (n === SITUATIONS.length) onDone()
          else setSay({ text: 'Next one!', tone: 'info' })
        }, 1100)
      }}
      onWrong={() => setSay({ text: `Try again. ${situation.hint}`, tone: 'hint' })}
    />
  )

  return <StationFrame station="whatToDo" work={work} done={index} total={SITUATIONS.length} say={say} buddy={buddy} />
}
