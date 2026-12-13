import { useState } from 'react'
import { Rocket } from 'lucide-react'
import { CELESTIAL_ASSETS } from '../spaceAssets'
import { CHALLENGE_QUESTIONS } from '../spaceData'
import { QuizActivity } from './QuizActivity'
import { StationShell, type GuideSay, type StationProps } from './StationShell'
import styles from './SpaceMuseum.module.css'

export function ChallengeStation({ spec, onFinish }: StationProps) {
  const [say, setSay] = useState<GuideSay>({ text: spec.astronautIntro, tone: 'info' })

  return (
    <StationShell spec={spec} stepLabel="Final Mission Exam" say={say}>
      <div className={styles.visualStage} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Rocket size={26} color="#ffe484" aria-hidden="true" />
          <div>
            <div style={{ fontWeight: 800, fontSize: 16 }}>Mission Control Final Exam</div>
            <div style={{ fontSize: 13, opacity: 0.9 }}>
              Answer 8 questions across Origins, Sun, Planets, Earth & Moon, and Gravity to earn your Certificate!
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <img src={CELESTIAL_ASSETS.sun} alt="" style={{ width: 32, height: 32, objectFit: 'contain' }} />
          <img src={CELESTIAL_ASSETS.earth} alt="" style={{ width: 32, height: 32, objectFit: 'contain' }} />
          <img src={CELESTIAL_ASSETS.saturn} alt="" style={{ width: 38, height: 32, objectFit: 'contain' }} />
        </div>
      </div>

      <QuizActivity
        title="Final Quiz"
        questions={CHALLENGE_QUESTIONS}
        onSay={setSay}
        onComplete={(quizRes) => onFinish(quizRes)}
      />
    </StationShell>
  )
}
