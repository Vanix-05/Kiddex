import { useState, type ReactNode } from 'react'
import { FluentEmoji } from '../../../components/FluentEmoji/FluentEmoji'
import { Icon } from '../../../components/Icon/Icon'
import { ClothThumb, ExtraThumb } from '../../../companions/wardrobe/thumbs'
import { ITEMS } from '../../../setup/customizeData'
import { RoomIcon } from '../ui/roomIcons'
import {
  FURNITURE_ART,
  FURNITURE_CATEGORIES,
  FURNITURE_CATEGORY_BY_ID,
  FURNITURE_ITEMS,
  LOOK_SHOP_ITEMS,
  type FurnitureCategory,
  type FurnitureId,
  type ShopItem,
} from './shopItems'
import styles from './ShopWindow.module.css'

type Tab = 'room' | 'looks' | 'emojis'

interface EmojiItem {
  id: string
  label: string
  emoji: string
  price: number
}

/** Dress Up looks that unlock by level (customizeData's `level`), shown in the Looks tab too. */
const LEVEL_LOOKS: readonly { id: string; slot: 'extra' | 'top'; label: string; level: number }[] = (
  [
    ['youExtra', 'extra'],
    ['top', 'top'],
  ] as const
).flatMap(([key, slot]) =>
  ITEMS[key].filter((i) => i.level).map((i) => ({ id: i.id, slot, label: i.label, level: i.level! })),
).sort((a, b) => a.level - b.level)

/** Emojis tab: Coming Soon previews. */
const EMOJIS: readonly EmojiItem[] = [
  { id: 'happy', label: 'Happy', emoji: '😄', price: 10 },
  { id: 'cool', label: 'Cool', emoji: '😎', price: 15 },
  { id: 'wow', label: 'Wow', emoji: '🤩', price: 15 },
  { id: 'clap', label: 'Clap', emoji: '👏', price: 20 },
  { id: 'haha', label: 'Haha', emoji: '😂', price: 20 },
  { id: 'highFive', label: 'High five', emoji: '🙌', price: 25 },
  { id: 'star', label: 'Star', emoji: '🌟', price: 30 },
  { id: 'yay', label: 'Yay', emoji: '🥳', price: 40 },
]

/** What a card shows at the bottom. */
type CardState =
  | { kind: 'have'; text: string }
  | { kind: 'level'; level: number }
  | { kind: 'buy'; stars: number }

/**
 * The full-screen Star Shop (from the Star Shop locker or Decorate's shortcut).
 * Room: furniture (free, unlocked by level, or bought with stars). Looks: the
 * Star Shop looks plus the level looks. Emojis: still Coming soon. Buying asks
 * first, then waits for the server; stars buy items only.
 */
export function ShopWindow({
  stars,
  level,
  owned,
  onBuy,
  onDecorate,
  onDressUp,
  onClose,
}: {
  /** Stars the Student can spend. */
  stars: number
  level: number
  /** Star Shop items bought. */
  owned: readonly string[]
  /** Waits for the server; throws an ApiError with a friendly message. */
  onBuy: (id: string) => Promise<void>
  /** "Place it" after buying furniture. */
  onDecorate: (itemId?: string) => void
  /** "Wear it" after buying a look. */
  onDressUp: () => void
  onClose: () => void
}) {
  const [tab, setTab] = useState<Tab>('room')
  const [roomCategory, setRoomCategory] = useState<'all' | FurnitureCategory>('all')
  const [onlyOwned, setOnlyOwned] = useState(false)
  const [asking, setAsking] = useState<ShopItem | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [justBought, setJustBought] = useState<ShopItem | null>(null)

  const stateOf = (item: ShopItem): CardState => {
    if (item.stars) return owned.includes(item.id) ? { kind: 'have', text: 'Yours!' } : { kind: 'buy', stars: item.stars }
    if (item.level && level < item.level) return { kind: 'level', level: item.level }
    return { kind: 'have', text: item.level ? 'Unlocked!' : 'Free!' }
  }

  const buy = async (item: ShopItem) => {
    setBusy(true)
    setProblem(null)
    try {
      await onBuy(item.id)
      setAsking(null)
      setJustBought(item)
    } catch (e) {
      setProblem(e instanceof Error && e.message ? e.message : 'That didn’t work. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const footer = (item: ShopItem | { id: string; label: string; level: number }, state: CardState) => {
    if (state.kind === 'have')
      return (
        <span className={`${styles.statePill} ${styles.statePillHave}`}>
          <span aria-hidden="true">✓</span> {state.text}
        </span>
      )
    if (state.kind === 'level')
      return (
        <span className={styles.statePill}>
          <RoomIcon name="lock" size={15} /> Level {state.level}
        </span>
      )
    const short = stars < state.stars
    return (
      <button
        type="button"
        className={short ? `${styles.buyBtn} ${styles.buyBtnShort}` : styles.buyBtn}
        aria-label={`Buy ${item.label} for ${state.stars} stars`}
        onClick={() => {
          setProblem(null)
          setJustBought(null)
          setAsking(item as ShopItem)
        }}
      >
        <span aria-hidden="true">★</span> {state.stars}
      </button>
    )
  }

  const card = (key: string, label: string, pic: ReactNode, state: CardState, item: ShopItem | { id: string; label: string; level: number }) => (
    <li
      key={key}
      className={state.kind === 'have' ? `${styles.item} ${styles.itemHave}` : state.kind === 'level' ? `${styles.item} ${styles.itemLocked}` : styles.item}
      aria-label={
        state.kind === 'have' ? `${label}, ${state.text}` : state.kind === 'level' ? `${label}, unlocks at level ${state.level}` : `${label}, ${state.stars} stars`
      }
    >
      <span className={styles.pic}>{pic}</span>
      <span className={styles.name}>{label}</span>
      {footer(item, state)}
    </li>
  )

  const lookPic = (id: string, slot: 'extra' | 'top' | 'shoes') =>
    slot === 'extra' ? <ExtraThumb className={styles.thumb} id={id} /> : <ClothThumb className={styles.thumb} slot={slot} id={id} color="#BAC8DA" />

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
          {(
            [
              ['room', 'Room'],
              ['looks', 'Looks'],
              ['emojis', 'Emojis'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={styles.tab}
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
            >
              <span>{label}</span>
            </button>
          ))}
        </div>

        <section className={styles.catalogFrame}>
          {tab === 'room' && (
            <div className={styles.roomFilters}>
              <div className={styles.categoryChips} role="group" aria-label="Furniture categories">
                <button
                  type="button"
                  className={styles.filterChip}
                  aria-pressed={roomCategory === 'all'}
                  onClick={() => setRoomCategory('all')}
                >
                  All
                </button>
                {FURNITURE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={styles.filterChip}
                    aria-pressed={roomCategory === cat.id}
                    onClick={() => setRoomCategory(cat.id)}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              <div className={styles.filterDivider} aria-hidden="true" />
              <button
                type="button"
                className={`${styles.filterChip} ${styles.ownedChip}`}
                aria-pressed={onlyOwned}
                aria-label="Show free and owned items only"
                onClick={() => setOnlyOwned((v) => !v)}
              >
                Free &amp; Owned
              </button>
            </div>
          )}

          {(() => {
            const visibleRoomItems =
              tab === 'room'
                ? FURNITURE_ITEMS.filter((item) => {
                    const catOk = roomCategory === 'all' || FURNITURE_CATEGORY_BY_ID[item.id as FurnitureId] === roomCategory
                    if (!catOk) return false
                    return !onlyOwned || stateOf(item).kind === 'have'
                  })
                : []
            if (tab === 'room' && visibleRoomItems.length === 0) {
              return <p className={styles.emptyCatalog}>No owned items in this category yet — win stars to add more!</p>
            }
            return (
              <ul className={styles.items}>
                {tab === 'room' &&
                  visibleRoomItems.map((item) =>
                    card(
                      item.id,
                      item.label,
                      <img className={styles.art} src={FURNITURE_ART[item.id as FurnitureId]} alt="" draggable={false} />,
                      stateOf(item),
                      item,
                    ),
                  )}
                {tab === 'looks' && (
                  <>
                    {LOOK_SHOP_ITEMS.map((item) =>
                      card(item.id, item.label, lookPic(item.id, item.lookKey === 'youExtra' ? 'extra' : (item.lookKey as 'top' | 'shoes')), stateOf(item), item),
                    )}
                    {LEVEL_LOOKS.map((look) =>
                      card(
                        look.id,
                        look.label,
                        lookPic(look.id, look.slot),
                        level >= look.level ? { kind: 'have', text: 'Unlocked!' } : { kind: 'level', level: look.level },
                        look,
                      ),
                    )}
                  </>
                )}
                {tab === 'emojis' &&
                  EMOJIS.map((item) => (
                    <li key={item.id} className={styles.item} aria-label={`${item.label}, Coming Soon`}>
                      <span className={styles.pic}>
                        <span className={styles.emoji} aria-hidden="true">
                          <FluentEmoji emoji={item.emoji} size="1.15em" />
                        </span>
                      </span>
                      <span className={styles.name}>{item.label}</span>
                      <span className={styles.soonPill}>Coming Soon</span>
                    </li>
                  ))}
              </ul>
            )
          })()}
        </section>

        {/* After a buy: where to use it. */}
        {justBought && (
          <div className={styles.toast} role="status">
            <span>
              You got the <b>{justBought.label}</b>!
            </span>
            <button
              type="button"
              className={styles.toastBtn}
              onClick={() => (justBought.kind === 'furniture' ? onDecorate(justBought.id) : onDressUp())}
            >
              {justBought.kind === 'furniture' ? 'Place it' : 'Wear it'}
            </button>
            <button type="button" className={styles.toastClose} aria-label="Close" onClick={() => setJustBought(null)}>
              ✕
            </button>
          </div>
        )}
      </div>

      {/* Buy? Asked once, so a stray tap never spends stars. */}
      {asking && (
        <div className={styles.askBackdrop} onPointerDown={(e) => e.target === e.currentTarget && !busy && setAsking(null)}>
          <div className={styles.ask} role="alertdialog" aria-modal="true" aria-labelledby="shop-ask-title">
            <span className={styles.askPic}>
              {asking.kind === 'furniture' ? (
                <img className={styles.art} src={FURNITURE_ART[asking.id as FurnitureId]} alt="" />
              ) : (
                lookPic(asking.id, asking.lookKey === 'youExtra' ? 'extra' : (asking.lookKey as 'top' | 'shoes'))
              )}
            </span>
            <h3 id="shop-ask-title" className={styles.askTitle}>
              {stars >= asking.stars! ? `Buy the ${asking.label}?` : `You need ${asking.stars! - stars} more stars`}
            </h3>
            <p className={styles.askText}>
              {stars >= asking.stars!
                ? `It costs ${asking.stars} stars. You will have ${stars - asking.stars!} left.`
                : 'Win stars by playing your games. Then come back!'}
            </p>
            {problem && (
              <p className={styles.askProblem} role="alert">
                {problem}
              </p>
            )}
            <div className={styles.askBtns}>
              <button type="button" className={styles.askNo} disabled={busy} onClick={() => setAsking(null)}>
                {stars >= asking.stars! ? 'Not now' : 'Okay'}
              </button>
              {stars >= asking.stars! && (
                <button type="button" className={styles.askYes} disabled={busy} onClick={() => void buy(asking)}>
                  <span aria-hidden="true">★</span> {busy ? 'Buying…' : `Buy for ${asking.stars}`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
