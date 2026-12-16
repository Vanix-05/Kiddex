import type { ReactNode } from 'react'
import { FluentEmoji } from '../../../components/FluentEmoji/FluentEmoji'
import { usePhoneSideways } from '../../../hooks/usePhoneSideways'
import { CardButton, LobbyCard } from './LobbyCard'
import { IS_TOUCH } from './touch'
import styles from './ui.module.css'

const Keys = ({ keys }: { keys: string }) => (
  <>
    {keys.split(' ').map((k) => (
      <kbd key={k} className={styles.key}>
        {k}
      </kbd>
    ))}
  </>
)

/** Opens once per session, and from Settings. A walking key also closes it. */
export function HowToPlayCard({ buddyName, island, onClose }: { buddyName: string; island: string; onClose: () => void }) {
  // A phone held sideways has no Zoom button (the camera is in Settings).
  const phone = usePhoneSideways()
  const rows: [ReactNode, string][] = IS_TOUCH
    ? [
        ['Joystick', 'Walk around (or tap the floor)'],
        ['Tap the button', 'Do the action near you: sit, talk, kick the ball'],
        ['Tap a classmate', 'See their Buddy card, wave, walk together'],
        [`Tap ${buddyName}`, 'Give your buddy some love'],
        phone
          ? [
              <>
                <FluentEmoji emoji="smilingEyes" /> and gear
              </>,
              'Send an emote, and Settings (Close / Far camera)',
            ]
          : ['Round buttons', 'Zoom in or out, and Settings'],
      ]
    : [
        [
          <>
            <Keys keys="W A S D" /> or click
          </>,
          'Walk around the room',
        ],
        [
          <>
            <Keys keys="E" /> or <Keys keys="Space" />
          </>,
          'Do the action near you: sit, talk, kick the ball',
        ],
        ['Click a classmate', 'See their Buddy card, wave, walk together'],
        [`Click ${buddyName}`, 'Give your buddy some love'],
        [<><Keys keys="1" /> to <Keys keys="0" /></>, 'Send an emote'],
        [<Keys keys="C" />, 'Turn the camera. More in Settings (the gear)'],
      ]
  return (
    <LobbyCard label="How to play" onClose={onClose}>
      <h2 className={styles.cardTitle}>How to play</h2>
      <p className={styles.sub}>This is your classroom on {island}.</p>
      <div className={styles.howto}>
        {rows.map(([keys, text]) => (
          <div key={text}>
            <span className={styles.keys}>{keys}</span>
            <span>{text}</span>
          </div>
        ))}
      </div>
      <div className={styles.acts}>
        <CardButton color="orange" primary onClick={onClose}>
          Let's go!
        </CardButton>
      </div>
    </LobbyCard>
  )
}
