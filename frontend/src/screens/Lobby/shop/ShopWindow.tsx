import { useState } from 'react'
import { RoomIcon, type RoomIconName } from '../ui/roomIcons'
import styles from './ShopWindow.module.css'

type Tab = 'looks' | 'room' | 'emojis'

interface ShopItem {
  id: string
  label: string
  /** A line icon, or (Emojis page) the emoji itself. */
  icon?: RoomIconName
  emoji?: string
  /** FAKE: placeholder star prices until buying is built. */
  price: number
}

/** Looks for you and your buddy that only the shop has (levels unlock the rest in Dress Up). */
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

/** Things to put in My Room. */
const ROOM: readonly ShopItem[] = [
  { id: 'plant', label: 'Plant', icon: 'plant', price: 15 },
  { id: 'lamp', label: 'Lamp', icon: 'lamp', price: 20 },
  { id: 'picture', label: 'Wall picture', icon: 'frame', price: 20 },
  { id: 'teddy', label: 'Teddy', icon: 'plush', price: 25 },
  { id: 'beanbag', label: 'Bean bag', icon: 'beanbag', price: 30 },
  { id: 'lights', label: 'Fairy lights', icon: 'lights', price: 35 },
  { id: 'fishbowl', label: 'Fish bowl', icon: 'fishbowl', price: 45 },
  { id: 'sofa', label: 'Sofa', icon: 'sofa', price: 60 },
]

/** More emotes for the Lobby's emote bar (it has 👋 🎉 💖 now). */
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

const NOTES: Record<Tab, string> = {
  looks: 'Special looks for you and your buddy.',
  room: 'Make My Room yours!',
  emojis: 'New emojis to send in the Lobby.',
}

/**
 * My Room's Star Shop: looks (you + buddy), room decorations and Lobby emojis bought with stars.
 * Buying isn't built yet: every item is locked and the shop says Coming soon.
 * `stars`: the same number as the top bar.
 */
export function ShopWindow({ stars, onClose }: { stars: number; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('looks')
  const items = tab === 'looks' ? LOOKS : tab === 'room' ? ROOM : EMOJIS
  return (
    <div className={styles.backdrop} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className={styles.card} role="dialog" aria-modal="true" aria-label="Star Shop">
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
          ✕
        </button>
        <header className={styles.head}>
          <span className={styles.headIcon}>
            <RoomIcon name="store" size={26} />
          </span>
          <h2 className={styles.title}>Star Shop</h2>
          <span className={styles.soon}>Coming soon</span>
          <span className={styles.have} aria-label={`You have ${stars} stars`}>
            <span aria-hidden="true">★</span> {stars}
          </span>
        </header>
        <div className={styles.tabs} role="group" aria-label="Shop pages">
          <button type="button" className={styles.tab} aria-pressed={tab === 'looks'} onClick={() => setTab('looks')}>
            <RoomIcon name="shirt" size={20} />
            Looks
          </button>
          <button type="button" className={styles.tab} aria-pressed={tab === 'room'} onClick={() => setTab('room')}>
            <RoomIcon name="sofa" size={20} />
            Room
          </button>
          <button type="button" className={styles.tab} aria-pressed={tab === 'emojis'} onClick={() => setTab('emojis')}>
            <span className={styles.tabEmoji} aria-hidden="true">
              😄
            </span>
            Emojis
          </button>
          <p className={styles.note}>
            {NOTES[tab]} Trade the stars you win in games.
          </p>
        </div>
        <ul className={styles.items}>
          {items.map((item) => (
            <li key={item.id} className={styles.item} aria-label={`${item.label}, ${item.price} stars, coming soon`}>
              <span className={styles.pic}>
                {item.emoji ? (
                  <span className={styles.emoji} aria-hidden="true">
                    {item.emoji}
                  </span>
                ) : (
                  item.icon && <RoomIcon name={item.icon} size={40} />
                )}
                <span className={styles.lock}>
                  <RoomIcon name="lock" size={14} />
                </span>
              </span>
              <span className={styles.name}>{item.label}</span>
              <span className={styles.price} aria-hidden="true">
                ★ {item.price}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
