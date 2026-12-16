import { useState } from 'react'
import type { Classmate } from '../lobbyData'
import { FluentEmoji } from '../../../components/FluentEmoji/FluentEmoji'
import { BADGE_OF } from '../game/islandBadges'
import { LANDMARK_BY_ID, type IslandLandmarkId } from '../game/islandMapData'
import { STICKERS, type StickerId } from '../stats/stickers'
import { StickerArt } from '../stats/StickerArt'
import { BuildingMedal } from './BuildingMedal'
import { CardButton, LobbyCard } from './LobbyCard'
import styles from './ui.module.css'

/** The building of each badge id ('health' -> healthCenter). */
const BUILDING_OF_BADGE = Object.fromEntries(Object.entries(BADGE_OF).map(([b, badge]) => [badge, b])) as Record<string, IslandLandmarkId>
const STICKER_NAME = Object.fromEntries(STICKERS.map((s) => [s.id, s.name])) as Record<StickerId, string>

/**
 * A classmate's Buddy card: the kid and their buddy, the kid's name (only if
 * they show it in the Lobby, else "A classmate"), the buddy's kind and their
 * level, then what they EARNED: island building badges and My Room stickers.
 * Only earned ones: no locks, no empty rows (a new Student's card is just the
 * picture and Wave). Tap a badge or sticker: its name shows under the row.
 * A School ID is never shown. No scores. Wave (a Student only: the Teacher's
 * view shows the card without it). Sideways phone: picture left, rows right.
 */
export function BuddyCard({
  classmate,
  kidUrl,
  buddyUrl,
  onWave,
  onClose,
}: {
  classmate: Classmate
  /** Their pictures (the same ones that walk around the room). */
  kidUrl: string
  buddyUrl: string
  onWave?: () => void
  onClose: () => void
}) {
  const title = classmate.name || 'A classmate'
  const badges = classmate.badges.map((b) => BUILDING_OF_BADGE[b]).filter(Boolean)
  const stickers = STICKERS.map((s) => s.id).filter((id) => classmate.stickers.includes(id))
  const earned = badges.length > 0 || stickers.length > 0
  const [picked, setPicked] = useState<{ row: 'badge' | 'sticker'; name: string } | null>(null)
  const tap = (row: 'badge' | 'sticker', name: string) => setPicked((p) => (p?.row === row && p.name === name ? null : { row, name }))

  return (
    <LobbyCard label={`${title} and ${classmate.buddyName}`} onClose={onClose}>
      <div className={earned ? styles.mateWide : undefined}>
        <div className={styles.mateMain}>
          <div className={styles.duo}>
            <img src={kidUrl} alt={title} draggable={false} />
            <img src={buddyUrl} alt={classmate.buddyName} draggable={false} />
          </div>
          <h2 className={styles.cardTitle}>{title}</h2>
          <p className={styles.sub}>
            With {classmate.buddyName} · Lv {classmate.level}
          </p>
          {onWave && (
            <div className={styles.acts}>
              <CardButton color="orange" primary onClick={onWave}>
                <FluentEmoji emoji="wavingHand" /> Wave
              </CardButton>
            </div>
          )}
        </div>

        {earned && (
          <div className={styles.mateEarned}>
            {badges.length > 0 && (
              <section className={`${styles.shelf} ${styles.shelfBadges}`}>
                <h3 className={styles.shelfTitle}>
                  Island badges <span>{badges.length}</span>
                </h3>
                <div className={styles.shelfRow}>
                  {badges.map((id) => {
                    const name = LANDMARK_BY_ID[id].label
                    return (
                      <button
                        key={id}
                        type="button"
                        className={styles.medalBtn}
                        aria-label={name}
                        aria-pressed={picked?.row === 'badge' && picked.name === name}
                        onClick={() => tap('badge', name)}
                      >
                        <BuildingMedal id={id} />
                      </button>
                    )
                  })}
                </div>
                {picked?.row === 'badge' && <p className={styles.shelfName}>{picked.name}</p>}
              </section>
            )}
            {stickers.length > 0 && (
              <section className={`${styles.shelf} ${styles.shelfStickers}`}>
                <h3 className={styles.shelfTitle}>
                  Stickers <span>{stickers.length} of {STICKERS.length}</span>
                </h3>
                <div className={styles.shelfRow}>
                  {stickers.map((id) => (
                    <button
                      key={id}
                      type="button"
                      className={styles.stickerBtn}
                      aria-label={STICKER_NAME[id]}
                      aria-pressed={picked?.row === 'sticker' && picked.name === STICKER_NAME[id]}
                      onClick={() => tap('sticker', STICKER_NAME[id])}
                    >
                      <StickerArt id={id} />
                    </button>
                  ))}
                </div>
                {picked?.row === 'sticker' && <p className={styles.shelfName}>{picked.name}</p>}
              </section>
            )}
          </div>
        )}
      </div>
    </LobbyCard>
  )
}
