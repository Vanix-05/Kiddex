import type { ReactNode } from 'react'
import { SPACE_CHARACTERS } from '../spaceAssets'
import type { SpaceStationSpec } from '../spaceData'
import styles from './SpaceMuseum.module.css'

export interface GuideSay {
  text: string
  tone: 'info' | 'right' | 'hint'
}

export interface StationActivityResult {
  correctAnswers: number
  incorrectAttempts: number
}

export interface StationProps {
  spec: SpaceStationSpec
  alreadyCompleted: boolean
  onFinish: (result: StationActivityResult) => void
}

/**
 * Shared storybook museum exhibit frame used by all 6 Space Center stations:
 * keeps the Astronaut & Kitty guide, step pill, and objective visually anchored
 * while each station swaps in its custom interactive exhibit & activity on the left.
 */
export function StationShell({
  spec,
  stepLabel,
  say,
  children,
  sideExtra,
}: {
  spec: SpaceStationSpec
  stepLabel: string
  say: GuideSay
  children: ReactNode
  sideExtra?: ReactNode
}) {
  return (
    <div className={styles.stationStage}>
      <section className={styles.stationCard} role="dialog" aria-modal="true" aria-label={spec.title}>
        <div className={styles.workPane}>{children}</div>

        <aside className={styles.sidePane}>
          <div>
            <div className={styles.stationHead}>
              <span className={styles.stationBadge}>Station {spec.order} of 6</span>
              <span className={styles.quizCount}>{stepLabel}</span>
            </div>
            <h2 className={styles.stationTitle}>{spec.title}</h2>
            <p className={styles.objective}>{spec.learningObjective}</p>
          </div>

          {sideExtra}

          <div className={styles.guideCard}>
            <div className={styles.guideSprites}>
              <img src={SPACE_CHARACTERS.astronaut} alt="Astronaut Guide" className={styles.astroImg} />
              <img src={SPACE_CHARACTERS.kitty} alt="Kitty" className={styles.kittyImg} />
            </div>
            <p
              key={say.text}
              className={`${styles.bubble} ${say.tone === 'right' ? styles.bubbleRight : say.tone === 'hint' ? styles.bubbleHint : ''}`}
              role="status"
            >
              {say.text}
            </p>
          </div>
        </aside>
      </section>
    </div>
  )
}
