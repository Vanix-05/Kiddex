import { Fragment } from 'react'
import { FLUENT_EMOJI_ART, resolveFluentEmojiName, type FluentEmojiKey } from './fluentEmojiMap'
import styles from './FluentEmoji.module.css'

export interface FluentEmojiProps {
  /** Semantic Fluent Emoji key (e.g. "sailboat") or raw Unicode emoji token (e.g. "👋"). */
  emoji: FluentEmojiKey
  /** Optional custom width/height (px number or CSS length like "1.4em"). Defaults to 1.15em. */
  size?: number | string
  /** Accessible alt text when not decorative. When omitted, image is aria-hidden. */
  label?: string
  className?: string
}

/**
 * Renders a centralized Microsoft Fluent Emoji (Color) SVG inline with
 * consistent baseline alignment so layout, button heights, and spacing stay uniform.
 */
export function FluentEmoji({ emoji, size, label, className }: FluentEmojiProps) {
  const name = resolveFluentEmojiName(emoji)
  if (!name) {
    return (
      <span className={className} aria-hidden={!label} aria-label={label}>
        {emoji}
      </span>
    )
  }
  const entry = FLUENT_EMOJI_ART[name]
  const style = size !== undefined ? { width: size, height: size } : undefined
  return (
    <img
      src={entry.url}
      alt={label ?? ''}
      aria-hidden={label ? undefined : true}
      draggable={false}
      style={style}
      className={className ? `${styles.icon} ${className}` : styles.icon}
    />
  )
}

const EMOJI_TOKEN_RE = /([\p{Extended_Pictographic}\u2600-\u27BF\u{1F000}-\u{1FAFF}](?:\uFE0F|\u200D[\p{Extended_Pictographic}\u{1F000}-\u{1FAFF}])?)/gu

/** Renders plain copy while replacing any embedded Unicode emojis inline with Fluent Emoji SVGs. */
export function FluentEmojiText({
  text,
  emojiSize,
  className,
}: {
  text: string
  emojiSize?: number | string
  className?: string
}) {
  const parts = text.split(EMOJI_TOKEN_RE)
  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null
        if (resolveFluentEmojiName(part)) {
          return <FluentEmoji key={idx} emoji={part} size={emojiSize} className={className} />
        }
        return <Fragment key={idx}>{part}</Fragment>
      })}
    </>
  )
}
