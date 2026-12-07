import { useState } from 'react'
import { Icon } from '../../../components/Icon/Icon'
import type { FurnitureId } from '../locker/lockerFurniture'
import { RoomIcon, type RoomIconName } from '../ui/roomIcons'
import styles from './ShopWindow.module.css'

type Tab = 'room' | 'looks' | 'emojis'

interface ShopItem {
  id: string
  label: string
  icon?: RoomIconName
  emoji?: string
  price: number
  free?: boolean
}

/** Room tab: Cream Rug claimable for free + Coming Soon furniture previews. */
const ROOM: readonly ShopItem[] = [
  { id: 'rug', label: 'Cream Rug', icon: 'rug', price: 0, free: true },
  { id: 'beanbag', label: 'Beanbag', icon: 'beanbag', price: 30 },
  { id: 'bambooBench', label: 'Bamboo Bench', icon: 'bambooBench', price: 35 },
  { id: 'bookcase', label: 'Bookcase', icon: 'bookcase', price: 45 },
  { id: 'storageChest', label: 'Storage Chest', icon: 'storageChest', price: 40 },
  { id: 'deskLamp', label: 'Desk Lamp', icon: 'deskLamp', price: 25 },
  { id: 'hangingPlant', label: 'Hanging Plant', icon: 'hangingPlant', price: 25 },
  { id: 'banigMat', label: 'Banig Mat', icon: 'banigMat', price: 35 },
]

/** Looks tab: Coming Soon previews. */
const LOOKS: readonly ShopItem[] = [
  { id: 'bigBow', label: 'Big bow', icon: 'bow', price: 20 },
  { id: 'scarf', label: 'Cozy scarf', icon: 'scarf', price: 25 },
  { id: 'flowerCrown', label: 'Flower crown', icon: 'flower', price: 30 },
  { id: 'sneakers', label: 'Glow sneakers', icon: 'sneaker', price: 35 },
  { id: 'partyDress', label: 'Party outfit', icon: 'dress', price: 40 },
  { id: 'rainbowHair', label: 'Rainbow hair', icon: 'palette', price: 50 },
  { id: 'wand', label: 'Magic wand', icon: 'wand', price: 60 },
  { id: 'sparkles', label: 'Sparkle trail', icon: 'sparkle', price: 80 },
]

/** Emojis tab: Coming Soon previews. */
const EMOJIS: readonly ShopItem[] = [
  { id: 'happy', label: 'Happy', emoji: '😄', price: 10 },
  { id: 'cool', label: 'Cool', emoji: '😎', price: 15 },
  { id: 'wow', label: 'Wow', emoji: '🤩', price: 15 },
  { id: 'clap', label: 'Clap', emoji: '👏', price: 20 },
  { id: 'haha', label: 'Haha', emoji: '😂', price: 20 },
  { id: 'highFive', label: 'High five', emoji: '🙌', price: 25 },
  { id: 'star', label: 'Star', emoji: '🌟', price: 30 },
  { id: 'yay', label: 'Yay', emoji: '🥳', price: 40 },
]

/**
 * Separate full-screen Star Shop catalog opened from the Star Shop locker
 * or Decorate's Star Shop shortcut. Back returns cleanly without losing edits.
 */
export function ShopWindow({
  stars,
  ownedRoomItems = [],
  onClaimFreeRoomItem,
  onClose,
}: {
  stars: number
  ownedRoomItems?: readonly string[]
  onClaimFreeRoomItem?: (id: FurnitureId) => void
  onClose: () => void
}) {
  const [tab, setTab] = useState<Tab>('room')
  const items = tab === 'room' ? ROOM : tab === 'looks' ? LOOKS : EMOJIS

  return (
    <div className={styles.screen} role="dialog" aria-modal="true" aria-label="Star Shop">
      <div className={styles.shell}>
        <header className={styles.head}>
          <button type="button" className={styles.backBtn} onClick={onClose}>
            <Icon name="arrowLeft" size={18} />
            <span>Back</span>
          </button>

          <h2 className={styles.title}>Star Shop</h2>

          <span className={styles.have} aria-label={`You have ${stars} stars`}>
            <span aria-hidden="true">★</span>
            <b>{stars}</b>
          </span>
        </header>

        <div className={styles.tabs} role="tablist" aria-label="Shop categories">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'room'}
            className={styles.tab}
            aria-pressed={tab === 'room'}
            onClick={() => setTab('room')}
          >
            <span>Room</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'looks'}
            className={styles.tab}
            aria-pressed={tab === 'looks'}
            onClick={() => setTab('looks')}
          >
            <span>Looks</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'emojis'}
            className={styles.tab}
            aria-pressed={tab === 'emojis'}
            onClick={() => setTab('emojis')}
          >
            <span>Emojis</span>
          </button>
        </div>

        <section className={styles.catalogFrame}>
          <ul className={styles.items}>
            {items.map((item) => {
              if (item.free && tab === 'room') {
                const owned = ownedRoomItems.includes(item.id)
                return (
                  <li key={item.id} className={`${styles.item} ${styles.itemFree}`}>
                    <span className={styles.pic}>
                      {item.icon && <RoomIcon name={item.icon} size={56} />}
                    </span>
                    <span className={styles.name}>{item.label}</span>
                    <button
                      type="button"
                      className={owned ? `${styles.claimBtn} ${styles.claimDone}` : styles.claimBtn}
                      disabled={owned}
                      onClick={() => onClaimFreeRoomItem?.(item.id as FurnitureId)}
                    >
                      {owned ? 'Claimed ✓' : 'Claim Free'}
                    </button>
                  </li>
                )
              }
              return (
                <li key={item.id} className={styles.item} aria-label={`${item.label}, Coming Soon`}>
                  <span className={styles.pic}>
                    {item.emoji ? (
                      <span className={styles.emoji} aria-hidden="true">
                        {item.emoji}
                      </span>
                    ) : (
                      item.icon && <RoomIcon name={item.icon} size={52} />
                    )}
                  </span>
                  <span className={styles.name}>{item.label}</span>
                  <span className={styles.soonPill}>Coming Soon</span>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    </div>
  )
}
