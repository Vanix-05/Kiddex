import { BigIcon, CardButton, LobbyCard } from './LobbyCard'
import styles from './ui.module.css'
import shop from './starShop.module.css'

/**
 * The Star Shop stall on the classroom's left wall is now a sign: the shop moved to
 * My Room (Shop button). `onGo`: opens My Room at the shop; none in the Teacher's
 * view-only Lobby (a Teacher has no My Room).
 */
export function StarShopCard({ onGo, onClose }: { onGo?: () => void; onClose: () => void }) {
  return (
    <LobbyCard label="Star Shop: moved to Locker" onClose={onClose}>
      <BigIcon icon="star" tint="--color-tint-peach" />
      <h2 className={styles.cardTitle}>Star Shop</h2>
      <p className={styles.soon}>Moved to Locker</p>
      <p className={shop.desc}>The Star Shop is in Locker now! Open Locker and tap Star Shop to see looks and room things to trade your stars for.</p>
      <div className={styles.acts}>
        {onGo && (
          <CardButton color="orange" primary onClick={onGo}>
            Go to Locker
          </CardButton>
        )}
        <CardButton color={onGo ? undefined : 'orange'} primary={!onGo} onClick={onClose}>
          Okay
        </CardButton>
      </div>
    </LobbyCard>
  )
}
