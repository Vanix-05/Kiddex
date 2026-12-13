import type { Classmate } from '../lobbyData'
import { FluentEmoji } from '../../../components/FluentEmoji/FluentEmoji'
import { CardButton, LobbyCard } from './LobbyCard'
import styles from './ui.module.css'

/**
 * A classmate's Buddy card: the kid and their buddy, the kid's name (only if
 * they show it in the Lobby, else "A classmate"), the buddy's kind and their
 * level. A School ID is never shown. No scores. Wave (a Student
 * only: the Teacher's view shows the card without it). Badges come back when
 * they are real.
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
  return (
    <LobbyCard label={`${title} and ${classmate.buddyName}`} onClose={onClose}>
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
    </LobbyCard>
  )
}
