import { useState } from 'react'
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react'
import { CELESTIAL_ASSETS } from '../spaceAssets'
import { SUN_HOTSPOTS, SUN_QUESTIONS, type SunHotspot } from '../spaceData'
import { QuizActivity } from './QuizActivity'
import { StationShell, type GuideSay, type StationProps } from './StationShell'
import styles from './SpaceMuseum.module.css'

export function SunStation({ spec, onFinish }: StationProps) {
  const [phase, setPhase] = useState<'explore' | 'quiz'>('explore')
  const [discovered, setDiscovered] = useState<string[]>([])
  const [activeSpot, setActiveSpot] = useState<SunHotspot>(SUN_HOTSPOTS[0])
  const [say, setSay] = useState<GuideSay>({ text: spec.astronautIntro, tone: 'info' })

  const inspectSpot = (spot: SunHotspot) => {
    setActiveSpot(spot)
    if (!discovered.includes(spot.id)) {
      setDiscovered((prev) => [...prev, spot.id])
    }
    setSay({ text: spot.fact, tone: 'right' })
  }

  const allExplored = discovered.length === SUN_HOTSPOTS.length

  const startQuiz = () => {
    setPhase('quiz')
    setSay({ text: `Question 1 of ${SUN_QUESTIONS.length}: ${SUN_QUESTIONS[0].prompt}`, tone: 'info' })
  }

  return (
    <StationShell spec={spec} stepLabel={phase === 'explore' ? 'Activity 1 · Explore Sun' : 'Activity 2 · Quiz'} say={say}>
      {phase === 'explore' ? (
        <>
          <div className={styles.hotspotStage} style={{ minHeight: 280 }}>
            {/* Sun-to-Earth golden light beam visual comparison */}
            <svg viewBox="0 0 600 240" width="100%" height="230" aria-hidden="true" style={{ display: 'block' }}>
              <defs>
                <linearGradient id="sunBeam" x1="0%" y1="50%" x2="100%" y2="50%">
                  <stop offset="0%" stopColor="#ffe580" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#ffe580" stopOpacity="0.08" />
                </linearGradient>
              </defs>
              <polygon points="175,92 495,128 495,158 175,152" fill="url(#sunBeam)" />
              <circle cx="150" cy="122" r="76" fill="none" stroke="#ffd86b" strokeWidth="3" strokeDasharray="8 6" opacity="0.7" />
              <text x="150" y="218" textAnchor="middle" fill="#ffe9a3" fontSize="13" fontWeight="700">
                Giant Sun (~109 Earths wide!)
              </text>
              <text x="500" y="205" textAnchor="middle" fill="#bce6ff" fontSize="13" fontWeight="700">
                Earth
              </text>
            </svg>

            <img
              src={CELESTIAL_ASSETS.sun}
              alt="The Sun"
              className={styles.floatAnim}
              style={{
                position: 'absolute',
                left: '26%',
                top: '50%',
                transform: 'translate(-50%, -50%)',
                width: 132,
                height: 132,
                objectFit: 'contain',
                pointerEvents: 'none',
              }}
            />

            <img
              src={CELESTIAL_ASSETS.earth}
              alt="Earth receiving sunlight"
              style={{
                position: 'absolute',
                left: '83%',
                top: '58%',
                transform: 'translate(-50%, -50%)',
                width: 48,
                height: 48,
                objectFit: 'contain',
                pointerEvents: 'none',
              }}
            />

            {SUN_HOTSPOTS.map((spot) => {
              const seen = discovered.includes(spot.id)
              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => inspectSpot(spot)}
                  style={{ left: `${spot.xPct}%`, top: `${spot.yPct}%` }}
                  className={`${styles.hotspotBtn} ${seen ? styles.hotspotSeen : ''}`}
                >
                  {seen ? <CheckCircle2 size={14} color="#1f7a46" aria-hidden="true" /> : <Sparkles size={14} aria-hidden="true" />}
                  <span>{spot.label}</span>
                </button>
              )
            })}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              padding: '12px 14px',
              border: '3px solid var(--ink)',
              borderRadius: 18,
              background: '#fff8e2',
            }}
          >
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, color: '#2b2f59' }}>
                {activeSpot.label}: {activeSpot.fact}
              </div>
              <div style={{ fontSize: 13, color: '#5b567c', marginTop: 2 }}>
                Tap all 4 glowing spots on the exhibit ({discovered.length} of {SUN_HOTSPOTS.length} discovered)
              </div>
            </div>
            <button type="button" className={styles.primaryBtn} disabled={!allExplored} onClick={startQuiz}>
              <span>Knowledge Check</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </>
      ) : (
        <QuizActivity
          title="Knowledge Check"
          questions={SUN_QUESTIONS}
          onSay={setSay}
          onComplete={(quizRes) =>
            onFinish({
              correctAnswers: SUN_HOTSPOTS.length + quizRes.correctAnswers,
              incorrectAttempts: quizRes.incorrectAttempts,
            })
          }
        />
      )}
    </StationShell>
  )
}
