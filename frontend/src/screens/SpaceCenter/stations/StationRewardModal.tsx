import { Award, CheckCircle2, Medal, Printer } from 'lucide-react'
import { SPACE_CHARACTERS } from '../spaceAssets'
import type { SpaceStationSpec } from '../spaceData'
import { computeAccuracyPct, type StationAttemptRecord } from '../spaceProgress'
import styles from './SpaceMuseum.module.css'

export function StationRewardModal({
  spec,
  studentName,
  buddyName,
  attempt,
  rewardedNow,
  onContinue,
}: {
  spec: SpaceStationSpec
  studentName: string
  buddyName: string
  attempt: StationAttemptRecord
  rewardedNow: boolean
  onContinue: () => void
}) {
  const accuracy = computeAccuracyPct(attempt.correctAnswers, attempt.incorrectAttempts)

  return (
    <div className={styles.modalDim}>
      <section className={styles.rewardCard} role="dialog" aria-modal="true" aria-label={`${spec.title} completed`}>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginBottom: 8 }}>
          <img src={SPACE_CHARACTERS.astronaut} alt="Astronaut" className={`${styles.astroImg} ${styles.floatAnim}`} />
          <img src={SPACE_CHARACTERS.kitty} alt="Kitty" className={`${styles.kittyImg} ${styles.floatAnim}`} />
        </div>

        <span className={styles.stationBadge}>
          <CheckCircle2 size={14} aria-hidden="true" />
          {rewardedNow ? 'Exhibit Mastered!' : 'Replay Complete!'}
        </span>

        <h2 style={{ margin: '10px 0 4px', fontFamily: 'var(--font-display)', fontSize: 26 }}>
          {spec.reward.certificate ? 'Space Explorer Challenge Complete!' : `${spec.title} Done!`}
        </h2>
        <p style={{ margin: 0, color: '#4f547a', fontSize: 15 }}>
          {rewardedNow
            ? `Great work, ${studentName || 'Space Explorer'}! You earned a new badge.`
            : 'You already have this badge. Great practice exploring again!'}
        </p>

        <div className={styles.rewardGrid}>
          <div className={styles.rewardTile}>
            <Medal size={18} color="#d9891f" aria-hidden="true" />
            <b>{spec.reward.badgeName}</b>
            <span style={{ fontSize: 12, color: '#5c547b' }}>{rewardedNow ? 'New badge!' : 'Already yours'}</span>
          </div>
          <div className={styles.rewardTile}>
            <Award size={18} color="#348c60" aria-hidden="true" />
            <b>{accuracy}% Score</b>
            <span style={{ fontSize: 12, color: '#5c547b' }}>
              {attempt.correctAnswers} right · {attempt.incorrectAttempts} retries
            </span>
          </div>
        </div>

        {spec.reward.certificate && (
          <div className={styles.certificatePaper}>
            <p style={{ margin: '0 0 4px', fontSize: 12, fontWeight: 800, letterSpacing: '0.08em', color: '#7a52a8' }}>
              KIDDEX SPACE CENTER OFFICIAL DIPLOMA
            </p>
            <h3 style={{ margin: '4px 0', fontFamily: 'var(--font-display)', fontSize: 22, color: '#242952' }}>
              Space Explorer Certificate
            </h3>
            <p style={{ margin: '6px 0', fontSize: 14.5, color: '#393d63' }}>
              Awarded to <b>{studentName || 'Young Explorer'}</b> & companion <b>{buddyName}</b> for mastering all six
              Space Center exhibits!
            </p>
            <button
              type="button"
              className={`${styles.secondaryBtn} ${styles.noPrint}`}
              onClick={() => window.print()}
              style={{ marginTop: 6 }}
            >
              <Printer size={16} aria-hidden="true" />
              <span>Print Certificate</span>
            </button>
          </div>
        )}

        <button type="button" className={`${styles.primaryBtn} ${styles.noPrint}`} onClick={onContinue} autoFocus>
          Return to Space Museum
        </button>
      </section>
    </div>
  )
}
