import { useEffect, useRef, useState } from 'react'
import { FluentEmoji } from '../../../components/FluentEmoji/FluentEmoji'
import { EMOJI_EMOTES, EMOTE_KEYS, WORD_EMOTES } from '../game/emotes'
import styles from './ui.module.css'

/**
 * Bottom middle: the emojis in one row (keys 1-0 for the first 10), then 💬,
 * which opens the preset words just above the bar. Each one shows a bubble
 * over the Student. Picking a word, Escape or a tap elsewhere closes the words.
 */
export function EmoteBar({ onEmote }: { onEmote: (text: string, emoji: boolean) => void }) {
  const [wordsOpen, setWordsOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!wordsOpen) return
    const away = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setWordsOpen(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWordsOpen(false)
    }
    window.addEventListener('pointerdown', away)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', away)
      window.removeEventListener('keydown', esc)
    }
  }, [wordsOpen])

  return (
    <div ref={ref} className={styles.tray} role="toolbar" aria-label="Emotes">
      {wordsOpen && (
        <div className={styles.words} role="group" aria-label="Words">
          {WORD_EMOTES.map((word) => (
            <button
              key={word.text}
              type="button"
              className={styles.phrase}
              onClick={() => {
                onEmote(word.text, false)
                setWordsOpen(false)
              }}
            >
              {word.text}
            </button>
          ))}
        </div>
      )}
      {EMOJI_EMOTES.map((emote, i) => (
        <button
          key={emote.text}
          type="button"
          className={styles.emo}
          aria-label={emote.label}
          title={i < EMOTE_KEYS.length ? `${emote.label} (${EMOTE_KEYS[i]})` : emote.label}
          onClick={() => onEmote(emote.text, true)}
        >
          <FluentEmoji emoji={emote.text} size="1.15em" />
        </button>
      ))}
      <span className={styles.trayLine} aria-hidden="true" />
      <button
        type="button"
        className={`${styles.emo} ${styles.wordsBtn} ${wordsOpen ? styles.wordsBtnOn : ''}`}
        aria-label={wordsOpen ? 'Close words' : 'Words'}
        aria-expanded={wordsOpen}
        onClick={() => setWordsOpen((open) => !open)}
      >
        {wordsOpen ? <span className={styles.wordsX}>✕</span> : <FluentEmoji emoji="speechBalloon" size="1.05em" />}
      </button>
    </div>
  )
}
