import { useState } from 'react'
import { ArrowRight, CheckCircle2 } from 'lucide-react'
import { CELESTIAL_ASSETS } from '../spaceAssets'
import { PLANET_GALLERY_ITEMS, PLANET_MATCH_QUESTIONS, type PlanetGalleryItem } from '../spaceData'
import { QuizActivity } from './QuizActivity'
import { StationShell, type GuideSay, type StationProps } from './StationShell'
import styles from './SpaceMuseum.module.css'

export function PlanetGalleryStation({ spec, onFinish }: StationProps) {
  const [phase, setPhase] = useState<'gallery' | 'quiz'>('gallery')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [seenIds, setSeenIds] = useState<string[]>([PLANET_GALLERY_ITEMS[0].id])
  const [say, setSay] = useState<GuideSay>({ text: spec.astronautIntro, tone: 'info' })

  const activePlanet: PlanetGalleryItem = PLANET_GALLERY_ITEMS[selectedIndex]
  const allMet = seenIds.length === PLANET_GALLERY_ITEMS.length

  const selectPlanet = (idx: number) => {
    const p = PLANET_GALLERY_ITEMS[idx]
    setSelectedIndex(idx)
    if (!seenIds.includes(p.id)) {
      setSeenIds((prev) => [...prev, p.id])
    }
    setSay({ text: `#${p.order} ${p.name}: ${p.fact}`, tone: 'right' })
  }

  const startQuiz = () => {
    setPhase('quiz')
    setSay({ text: `Match the Planet (1 of ${PLANET_MATCH_QUESTIONS.length}): ${PLANET_MATCH_QUESTIONS[0].prompt}`, tone: 'info' })
  }

  return (
    <StationShell spec={spec} stepLabel={phase === 'gallery' ? 'Activity 1 · Gallery' : 'Activity 2 · Match'} say={say}>
      {phase === 'gallery' ? (
        <>
          <div className={styles.visualStage} style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <img
              src={CELESTIAL_ASSETS[activePlanet.id]}
              alt={activePlanet.name}
              className={styles.floatAnim}
              style={{ width: 92, height: 92, objectFit: 'contain', flexShrink: 0 }}
            />
            <div style={{ flex: 1 }}>
              <span
                style={{
                  display: 'inline-block',
                  padding: '3px 10px',
                  borderRadius: 999,
                  background: activePlanet.badgeColor,
                  color: '#22254a',
                  fontWeight: 800,
                  fontSize: 12,
                }}
              >
                Planet #{activePlanet.order} · {activePlanet.sizeTag}
              </span>
              <h3 style={{ margin: '6px 0 4px', fontFamily: 'var(--font-display)', fontSize: 22 }}>
                {activePlanet.name}
              </h3>
              <p style={{ margin: 0, fontSize: 15, opacity: 0.95 }}>{activePlanet.fact}</p>
            </div>
          </div>

          <div className={styles.galleryGrid}>
            {PLANET_GALLERY_ITEMS.map((p, idx) => {
              const seen = seenIds.includes(p.id)
              const active = idx === selectedIndex
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectPlanet(idx)}
                  className={`${styles.planetTile} ${active ? styles.planetTileActive : seen ? styles.planetTileSeen : ''}`}
                >
                  <img src={CELESTIAL_ASSETS[p.id]} alt={p.name} className={styles.planetThumb} />
                  <span style={{ fontWeight: 800, fontSize: 13.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {seen && <CheckCircle2 size={13} color="#1f7a46" aria-hidden="true" />}
                    {p.order}. {p.name}
                  </span>
                </button>
              )
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <span style={{ fontSize: 13.5, fontWeight: 700, color: '#4f547a' }}>
              Meet all 8 planets in order ({seenIds.length} of 8 visited)
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              {selectedIndex + 1 < PLANET_GALLERY_ITEMS.length && (
                <button type="button" className={styles.secondaryBtn} onClick={() => selectPlanet(selectedIndex + 1)}>
                  Next Planet →
                </button>
              )}
              <button type="button" className={styles.primaryBtn} disabled={!allMet} onClick={startQuiz}>
                <span>Match Challenge</span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      ) : (
        <QuizActivity
          title="Match the Planet"
          questions={PLANET_MATCH_QUESTIONS}
          onSay={setSay}
          onComplete={(quizRes) =>
            onFinish({
              correctAnswers: PLANET_GALLERY_ITEMS.length + quizRes.correctAnswers,
              incorrectAttempts: quizRes.incorrectAttempts,
            })
          }
        />
      )}
    </StationShell>
  )
}
