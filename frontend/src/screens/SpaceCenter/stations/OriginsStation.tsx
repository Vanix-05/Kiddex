import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, CheckCircle2, GripVertical } from 'lucide-react'
import { CELESTIAL_ASSETS } from '../spaceAssets'
import { ORIGIN_EVENTS, ORIGINS_QUESTIONS, type OriginEvent } from '../spaceData'
import { QuizActivity } from './QuizActivity'
import { StationShell, type GuideSay, type StationProps } from './StationShell'
import styles from './SpaceMuseum.module.css'

const INITIAL_ORDER_INDICES = [2, 0, 4, 1, 3]

export function OriginsStation({ spec, onFinish }: StationProps) {
  const [phase, setPhase] = useState<'sequence' | 'quiz'>('sequence')
  const [order, setOrder] = useState<OriginEvent[]>(() => INITIAL_ORDER_INDICES.map((i) => ORIGIN_EVENTS[i]))
  const [pickedIndex, setPickedIndex] = useState<number | null>(null)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [checked, setChecked] = useState(false)
  const [seqWrongCount, setSeqWrongCount] = useState(0)
  const [seqCorrectCount, setSeqCorrectCount] = useState(0)
  const [solvedSeq, setSolvedSeq] = useState(false)
  const [say, setSay] = useState<GuideSay>({ text: spec.astronautIntro, tone: 'info' })

  const allCorrect = useMemo(() => order.every((ev, idx) => ev.step === idx + 1), [order])
  const matchedSteps = useMemo(() => order.filter((ev, idx) => ev.step === idx + 1).length, [order])

  const swapItems = (a: number, b: number) => {
    if (a === b || a < 0 || b < 0 || a >= order.length || b >= order.length) return
    setOrder((prev) => {
      const next = [...prev]
      const temp = next[a]
      next[a] = next[b]
      next[b] = temp
      return next
    })
    setChecked(false)
  }

  const handleRowTap = (idx: number) => {
    if (pickedIndex === null) {
      setPickedIndex(idx)
    } else {
      swapItems(pickedIndex, idx)
      setPickedIndex(null)
    }
  }

  const checkSequence = () => {
    if (solvedSeq) return
    setChecked(true)
    if (allCorrect) {
      setSolvedSeq(true)
      setSeqCorrectCount(5)
      setSay({
        text: 'Amazing! From a spinning gas cloud to our bright Sun and rocky planets — ready for the Knowledge Check!',
        tone: 'right',
      })
      window.setTimeout(() => {
        setPhase('quiz')
        setSay({ text: `Question 1 of ${ORIGINS_QUESTIONS.length}: ${ORIGINS_QUESTIONS[0].prompt}`, tone: 'info' })
      }, 950)
    } else {
      setSeqWrongCount((c) => c + 1)
      const firstWrongIdx = order.findIndex((ev, idx) => ev.step !== idx + 1)
      const hintEvent = ORIGIN_EVENTS[firstWrongIdx]
      setSay({
        text: `Not quite yet! Look at Step ${firstWrongIdx + 1}: ${hintEvent.shortHint}`,
        tone: 'hint',
      })
    }
  }

  return (
    <StationShell spec={spec} stepLabel={phase === 'sequence' ? 'Activity 1 · Timeline' : 'Activity 2 · Quiz'} say={say}>
      {/* Interactive Nebula & Formation Visual Header */}
      <div className={styles.visualStage} style={{ minHeight: 112, display: 'flex', alignItems: 'center', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1 }}>
          <img
            src={CELESTIAL_ASSETS.sun}
            alt="Forming Sun"
            style={{ width: 54, height: 54, objectFit: 'contain', filter: 'drop-shadow(0 0 10px rgba(255,220,110,0.6))' }}
          />
          <div>
            <div style={{ fontWeight: 800, fontSize: 16 }}>4.6 Billion Years Ago</div>
            <div style={{ fontSize: 13.5, opacity: 0.9 }}>
              How did our Solar System form? Put the 5 steps in order ({matchedSteps}/5 in place)
            </div>
          </div>
        </div>
        <img src={CELESTIAL_ASSETS.earth} alt="Young Earth" style={{ width: 42, height: 42, objectFit: 'contain' }} />
      </div>

      {phase === 'sequence' ? (
        <div>
          <p style={{ margin: '0 0 8px', fontWeight: 700, color: '#2b2f59' }}>
            Activity 1: Drag cards (or tap two cards / use arrows) to put Steps 1 to 5 in order:
          </p>
          <div className={styles.sequenceList}>
            {order.map((ev, idx) => {
              const isOk = checked && ev.step === idx + 1
              const isBad = checked && ev.step !== idx + 1
              return (
                <div
                  key={ev.id}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIndex !== null) swapItems(dragIndex, idx)
                    setDragIndex(null)
                  }}
                  onClick={() => handleRowTap(idx)}
                  className={`${styles.seqRow} ${pickedIndex === idx ? styles.seqRowPicked : ''} ${isOk ? styles.seqRowOk : isBad ? styles.seqRowBad : ''}`}
                >
                  <span className={styles.seqNum}>{idx + 1}</span>
                  <span className={styles.seqText}>{ev.text}</span>
                  <span className={styles.seqArrows} onClick={(e) => e.stopPropagation()}>
                    <GripVertical size={18} color="#7c759e" aria-hidden="true" style={{ alignSelf: 'center', marginRight: 2 }} />
                    <button
                      type="button"
                      className={styles.iconBtn}
                      aria-label={`Move step ${idx + 1} up`}
                      disabled={idx === 0}
                      onClick={() => swapItems(idx, idx - 1)}
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      aria-label={`Move step ${idx + 1} down`}
                      disabled={idx === order.length - 1}
                      onClick={() => swapItems(idx, idx + 1)}
                    >
                      <ArrowDown size={15} />
                    </button>
                  </span>
                </div>
              )
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
            <button type="button" className={styles.primaryBtn} onClick={checkSequence} disabled={solvedSeq}>
              <CheckCircle2 size={17} aria-hidden="true" />
              <span>Check Timeline Order</span>
            </button>
          </div>
        </div>
      ) : (
        <QuizActivity
          title="Knowledge Check"
          questions={ORIGINS_QUESTIONS}
          onSay={setSay}
          onComplete={(quizRes) =>
            onFinish({
              correctAnswers: seqCorrectCount + quizRes.correctAnswers,
              incorrectAttempts: seqWrongCount + quizRes.incorrectAttempts,
            })
          }
        />
      )}
    </StationShell>
  )
}
