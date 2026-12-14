import { useState } from 'react'
import { ArrowRight, Play, RotateCcw } from 'lucide-react'
import {
  GRAVITY_DEMO_SCENES,
  GRAVITY_OBJECTS,
  GRAVITY_QUESTIONS,
  type GravityTestObject,
} from '../spaceData'
import { QuizActivity } from './QuizActivity'
import { StationShell, type GuideSay, type StationProps } from './StationShell'
import styles from './SpaceMuseum.module.css'

/** Short names that fit on the falling objects. */
const DROP_LABEL: Record<string, string> = { meteor: 'Rock', apple: 'Ball', helmet: 'Helmet', feather: 'Feather' }

export function GravityLabStation({ spec, onFinish }: StationProps) {
  const [phase, setPhase] = useState<'lab' | 'quiz'>('lab')
  const [objA, setObjA] = useState<GravityTestObject>(GRAVITY_OBJECTS[0])
  const [objB, setObjB] = useState<GravityTestObject>(GRAVITY_OBJECTS[3])
  const [dropped, setDropped] = useState(false)
  const [hasTested, setHasTested] = useState(false)
  const [demoTab, setDemoTab] = useState<'fall' | 'float' | 'orbit'>('fall')
  const [say, setSay] = useState<GuideSay>({ text: spec.astronautIntro, tone: 'info' })

  const triggerDrop = () => {
    setDropped(false)
    window.setTimeout(() => {
      setDropped(true)
      setHasTested(true)
      setSay({
        text: `Look at that! Without air resistance getting in the way, ${objA.name} (${objA.massLabel}) and ${objB.name} (${objB.massLabel}) land at the exact same time!`,
        tone: 'right',
      })
    }, 50)
  }

  const pickDemo = (id: 'fall' | 'float' | 'orbit') => {
    setDemoTab(id)
    const found = GRAVITY_DEMO_SCENES.find((d) => d.id === id)!
    setSay({ text: found.caption, tone: 'info' })
  }

  const startQuiz = () => {
    setPhase('quiz')
    setSay({ text: `Question 1 of ${GRAVITY_QUESTIONS.length}: ${GRAVITY_QUESTIONS[0].prompt}`, tone: 'info' })
  }

  return (
    <StationShell spec={spec} stepLabel={phase === 'lab' ? 'Activity 1 · Experiment' : 'Activity 2 · Quiz'} say={say}>
      {phase === 'lab' ? (
        <>
          <div className={styles.visualStage}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontWeight: 800, fontSize: 15 }}>Air-Free Vacuum Drop Chamber</span>
              <span style={{ fontSize: 12.5, opacity: 0.9 }}>Heavy or light, they fall together!</span>
            </div>

            <div className={styles.labTubeRow}>
              {[objA, objB].map((obj, slotIdx) => (
                <div key={slotIdx}>
                  <div className={styles.dropTrack}>
                    <div
                      className={styles.dropItem}
                      style={{
                        top: dropped ? 94 : 10,
                        background: obj.color,
                      }}
                    >
                      {DROP_LABEL[obj.id] ?? obj.name}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6 }}>
                    {GRAVITY_OBJECTS.map((cand) => {
                      const picked = cand.id === obj.id
                      return (
                        <button
                          key={cand.id}
                          type="button"
                          onClick={() => {
                            setDropped(false)
                            if (slotIdx === 0) setObjA(cand)
                            else setObjB(cand)
                          }}
                          className={picked ? styles.primaryBtn : styles.secondaryBtn}
                          style={{ minHeight: 30, padding: '3px 8px', fontSize: 11.5 }}
                        >
                          {cand.name}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 12 }}>
              <button type="button" className={styles.primaryBtn} onClick={triggerDrop}>
                <Play size={16} aria-hidden="true" />
                <span>Drop Both Objects!</span>
              </button>
              {dropped && (
                <button type="button" className={styles.secondaryBtn} onClick={() => setDropped(false)}>
                  <RotateCcw size={15} aria-hidden="true" />
                  <span>Reset Top</span>
                </button>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {GRAVITY_DEMO_SCENES.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => pickDemo(d.id)}
                className={demoTab === d.id ? styles.primaryBtn : styles.secondaryBtn}
                style={{ minHeight: 38, padding: '6px 12px', fontSize: 13 }}
              >
                {d.title}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <span style={{ fontSize: 13.5, fontWeight: 700, color: '#4f547a' }}>
              {hasTested ? 'Experiment complete — ready for Quiz!' : 'Run one Drop Test to continue.'}
            </span>
            <button type="button" className={styles.primaryBtn} disabled={!hasTested} onClick={startQuiz}>
              <span>Knowledge Check</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </>
      ) : (
        <QuizActivity
          title="Knowledge Check"
          questions={GRAVITY_QUESTIONS}
          onSay={setSay}
          onComplete={(quizRes) =>
            onFinish({
              correctAnswers: 1 + quizRes.correctAnswers,
              incorrectAttempts: quizRes.incorrectAttempts,
            })
          }
        />
      )}
    </StationShell>
  )
}
