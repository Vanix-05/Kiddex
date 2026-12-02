import { RoomIcon, type RoomIconName } from '../ui/roomIcons'
import styles from './DecorateWindow.module.css'

/** Things the kid will be able to put in My Room later. All locked for now (Coming soon). */
const DECOR_ITEMS: { id: string; label: string; icon: RoomIconName }[] = [
  { id: 'plant', label: 'Plant', icon: 'plant' },
  { id: 'lamp', label: 'Lamp', icon: 'lamp' },
  { id: 'sofa', label: 'Sofa', icon: 'sofa' },
  { id: 'beanbag', label: 'Bean bag', icon: 'beanbag' },
  { id: 'fishbowl', label: 'Fish bowl', icon: 'fishbowl' },
  { id: 'lights', label: 'Fairy lights', icon: 'lights' },
  { id: 'picture', label: 'Wall picture', icon: 'frame' },
  { id: 'teddy', label: 'Teddy', icon: 'plush' },
]

/**
 * My Room's Decorate window: a peek at room items the kid can unlock later.
 * Nothing can be placed yet: every item is locked and marked Coming soon.
 */
export function DecorateWindow({ onClose }: { onClose: () => void }) {
  return (
    <div className={styles.backdrop} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className={styles.card} role="dialog" aria-modal="true" aria-label="Decorate">
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
          ✕
        </button>
        <header className={styles.head}>
          <span className={styles.headIcon}>
            <RoomIcon name="sofa" size={26} />
          </span>
          <h2 className={styles.title}>Decorate</h2>
          <span className={styles.soon}>Coming soon</span>
        </header>
        <p className={styles.note}>Make My Room yours! Soon you can unlock these and put them in your room.</p>
        <ul className={styles.items}>
          {DECOR_ITEMS.map((item) => (
            <li key={item.id} className={styles.item} aria-label={`${item.label}, locked, coming soon`}>
              <span className={styles.pic}>
                <RoomIcon name={item.icon} size={40} />
                <span className={styles.lock}>
                  <RoomIcon name="lock" size={14} />
                </span>
              </span>
              <span className={styles.name}>{item.label}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
