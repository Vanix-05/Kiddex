import { useState } from 'react'
import { ArrowRight, CheckCircle2 } from 'lucide-react'
import { CELESTIAL_ASSETS } from '../spaceAssets'
import {
  EARTH_MOON_DISCOVERIES,
  EARTH_MOON_QUESTIONS,
  MOON_PHASES,
  type EarthMoonDiscovery,
  type MoonPhaseSpec,
} from '../spaceData'
import { QuizActivity } from './QuizActivity'
import { StationShell, type GuideSay, type StationProps } from './StationShell'
import styles from './SpaceMuseum.module.css'

export function EarthMoonStation({ spec, onFinish }: StationProps) {
  const [phase, setPhase] = useState<'explore' | 'quiz'>('explore')
  const [seenDiscoveries, setSeenDiscoveries] = useState<string[]>([EARTH_MOON_DISCOVERIES[0].id])
  const [selectedPhase, setSelectedPhase] = useState<MoonPhaseSpec>(MOON_PHASES[3])
  const [seenPhases, setSeenPhases] = useState<string[]>([MOON_PHASES[3].id])
  const [say, setSay] = useState<GuideSay>({ text: spec.astronautIntro, tone: 'info' })

  const pickDiscovery = (d: EarthMoonDiscovery) => {
    if (!seenDiscoveries.includes(d.id)) {
      setSeenDiscoveries((prev) => [...prev, d.id])
    }
    setSay({ text: d.fact, tone: 'right' })
  }

  const pickMoonPhase = (mp: MoonPhaseSpec) => {
    setSelectedPhase(mp)
    if (!seenPhases.includes(mp.id)) {
      setSeenPhases((prev) => [...prev, mp.id])
    }
    setSay({ text: `${mp.name}: ${mp.description}`, tone: 'info' })
  }

  const readyForQuiz = seenDiscoveries.length >= EARTH_MOON_DISCOVERIES.length

  const startQuiz = () => {
    setPhase('quiz')
    setSay({ text: `Question 1 of ${EARTH_MOON_QUESTIONS.length}: ${EARTH_MOON_QUESTIONS[0].prompt}`, tone: 'info' })
  }

  return (
    <StationShell spec={spec} stepLabel={phase === 'explore' ? 'Activity 1 · Earth & Moon' : 'Activity 2 · Quiz'} say={say}>
      {phase === 'explore' ? (
        <>
          {/* Orbiting Earth + Moon Exhibit Visual & Phase Viewer */}
          <div className={styles.visualStage} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
              <img
                src={CELESTIAL_ASSETS.earth}
                alt="Earth"
                className={styles.floatAnim}
                style={{ width: 94, height: 94, objectFit: 'contain' }}
              />
              <div style={{ textAlign: 'center' }}>
                <img
                  src={CELESTIAL_ASSETS.moon}
                  alt="The Moon"
                  style={{ width: 48, height: 48, objectFit: 'contain' }}
                />
                <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.9, marginTop: 4 }}>Orbiting Moon</div>
              </div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.1)', borderRadius: 16, padding: 12, textAlign: 'center' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#ffe596', marginBottom: 6 }}>
                MOON PHASES ILLUSTRATION
              </div>
              <svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
                <circle cx="40" cy="40" r="32" fill="#2b335c" stroke="#fff3c4" strokeWidth="3" />
                {selectedPhase.id === 'crescent' && <path d="M40 8 A32 32 0 0 1 40 72 A18 32 0 0 0 40 8Z" fill="#fff0a6" />}
                {selectedPhase.id === 'half' && <path d="M40 8 A32 32 0 0 1 40 72 Z" fill="#fff0a6" />}
                {selectedPhase.id === 'full' && <circle cx="40" cy="40" r="30" fill="#fff0a6" />}
              </svg>
              <div style={{ fontWeight: 800, fontSize: 14 }}>{selectedPhase.name}</div>
              <div style={{ fontSize: 12.5, opacity: 0.92 }}>{selectedPhase.description}</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {MOON_PHASES.map((mp) => (
              <button
                key={mp.id}
                type="button"
                onClick={() => pickMoonPhase(mp)}
                className={selectedPhase.id === mp.id ? styles.primaryBtn : styles.secondaryBtn}
                style={{ minHeight: 38, padding: '6px 12px', fontSize: 13 }}
              >
                {mp.name}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {EARTH_MOON_DISCOVERIES.map((d) => {
              const seen = seenDiscoveries.includes(d.id)
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => pickDiscovery(d)}
                  className={`${styles.choiceBtn} ${seen ? styles.choiceCorrect : ''}`}
                  style={{ width: 'auto', minHeight: 42, padding: '6px 12px', flex: '1 1 180px' }}
                >
                  {seen && <CheckCircle2 size={16} color="#1f7a46" aria-hidden="true" />}
                  <span>{d.label}</span>
                </button>
              )
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <span style={{ fontSize: 13.5, fontWeight: 700, color: '#4f547a' }}>
              Tap all 5 Earth & Moon cards ({seenDiscoveries.length} of 5 explored)
            </span>
            <button type="button" className={styles.primaryBtn} disabled={!readyForQuiz} onClick={startQuiz}>
              <span>Knowledge Check</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </>
      ) : (
        <QuizActivity
          title="Knowledge Check"
          questions={EARTH_MOON_QUESTIONS}
          onSay={setSay}
          onComplete={(quizRes) =>
            onFinish({
              correctAnswers: seenDiscoveries.length + quizRes.correctAnswers,
              incorrectAttempts: quizRes.incorrectAttempts,
            })
          }
        />
      )}
    </StationShell>
  )
}
