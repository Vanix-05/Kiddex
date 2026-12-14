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
          <div className={styles.hotspotStage} style={{ minHeight: 0, padding: 0 }}>
            {/* One 600 x 280 frame: the drawing, the pictures and the glowing spots all use the same
                coordinates, so they stay lined up on every screen size. */}
            <div style={{ position: 'relative', width: '100%', aspectRatio: '600 / 280' }}>
              <svg viewBox="0 0 600 280" width="100%" height="100%" aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
                <defs>
                  <linearGradient id="sunBeam" x1="0%" y1="50%" x2="100%" y2="50%">
                    <stop offset="0%" stopColor="#ffe580" stopOpacity="0.65" />
                    <stop offset="100%" stopColor="#ffe580" stopOpacity="0.08" />
                  </linearGradient>
                </defs>
                <polygon points="205,112 478,128 478,146 205,152" fill="url(#sunBeam)" />
                <circle cx="150" cy="132" r="74" fill="none" stroke="#ffd86b" strokeWidth="3" strokeDasharray="8 6" opacity="0.7" />
                <text x="150" y="266" textAnchor="middle" fill="#ffe9a3" fontSize="14" fontWeight="700">
                  Giant Sun (~109 Earths wide!)
                </text>
                <text x="500" y="190" textAnchor="middle" fill="#bce6ff" fontSize="14" fontWeight="700">
                  Earth
                </text>
              </svg>

              <img
                src={CELESTIAL_ASSETS.sun}
                alt="The Sun"
                className={styles.floatAnim}
                style={{
                  position: 'absolute',
                  left: '15%',
                  top: '25.7%',
                  width: '20%',
                  aspectRatio: '1',
                  objectFit: 'contain',
                  pointerEvents: 'none',
                }}
              />

              <img
                src={CELESTIAL_ASSETS.earth}
                alt="Earth receiving sunlight"
                style={{
                  position: 'absolute',
                  left: '79.3%',
                  top: '41%',
                  width: '8.5%',
                  aspectRatio: '1',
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
