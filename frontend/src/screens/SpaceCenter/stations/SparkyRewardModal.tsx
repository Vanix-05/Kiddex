import { Award, Sparkles } from 'lucide-react'
import { Companion } from '../../../companions/Companion'
import museum from './SpaceMuseum.module.css'
import styles from './SparkyRewardModal.module.css'

/**
 * After the Challenge (the Space Center is finished): the badge, and Sparky the
 * dragon joins as a new buddy. No stars and no XP (buildings give badges and
 * outfits only). "Meet Sparky" opens the Locker on Sparky.
 */
export function SparkyRewardModal({ onMeet, onBack }: { onMeet: () => void; onBack: () => void }) {
  return (
    <div className={`${museum.modalDim} ${styles.dim}`}>
      <section className={styles.card} role="dialog" aria-modal="true" aria-label="You earned Sparky">
        <div className={styles.sky} aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => (
            <i key={i} style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 90}%`, animationDelay: `${(i % 6) * 0.35}s` }} />
          ))}
          <div className={styles.sparky}>
            <Companion id="sparky" emotion="happy" className={styles.rig} />
          </div>
          <span className={styles.shadow} />
        </div>

        <div className={styles.text}>
          <span className={museum.stationBadge}>
            <Award size={14} aria-hidden="true" />
            Space Center finished!
          </span>
          <h2 className={styles.title}>You earned a new buddy!</h2>
          <p className={styles.name}>
            <Sparkles size={18} aria-hidden="true" /> Sparky the Dragon
          </p>
          <p className={styles.note}>
            Sparky flies everywhere he goes. Pick him in your Locker and he will follow you around the island.
          </p>
          <p className={styles.badge}>
            <Award size={16} aria-hidden="true" /> Space Explorer badge added
          </p>
          <div className={styles.buttons}>
            <button type="button" className={museum.secondaryBtn} onClick={onBack}>
              Back to the museum
            </button>
            <button type="button" className={museum.primaryBtn} onClick={onMeet} autoFocus>
              Meet Sparky
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
