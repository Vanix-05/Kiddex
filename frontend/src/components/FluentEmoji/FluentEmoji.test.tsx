import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FluentEmoji, FluentEmojiText } from './FluentEmoji'
import {
  EMOJI_CHAR_TO_NAME,
  FLUENT_EMOJI_ART,
  fluentEmojiUrl,
  type FluentEmojiName,
} from './fluentEmojiMap'
import { EMOTES } from '../../screens/Lobby/game/emotes'
import { WHEEL_PRIZES } from '../../screens/Lobby/prizeWheel'
import { ITEMS, TABS } from '../../setup/customizeData'
import { skillRows } from '../../setup/petData'

describe('FluentEmoji registry & rendering', () => {
  it('binds all 35 Fluent Emoji assets cleanly', () => {
    const names = Object.keys(FLUENT_EMOJI_ART) as FluentEmojiName[]
    expect(names).toHaveLength(35)
    for (const name of names) {
      const entry = FLUENT_EMOJI_ART[name]
      expect(entry.url).toMatch(/(?:\.(?:png|webp)(\?.*)?$|^data:image\/(?:png|webp))/)
      expect(entry.label.length).toBeGreaterThan(0)
    }
  })

  it('maps every standard Unicode emoji used across HUD, rewards, traits, and customization', () => {
    const uiChars = [
      ...EMOTES.filter((e) => e.emoji).map((e) => e.text),
      ...WHEEL_PRIZES.map((p) => p.icon),
      ...TABS.you.map((t) => t.icon),
      ...TABS.buddy.map((t) => t.icon),
      ...ITEMS.youExtra.map((i) => i.icon).filter((i): i is string => Boolean(i)),
      ...ITEMS.buddyExtra.map((i) => i.icon).filter((i): i is string => Boolean(i)),
      ...skillRows.map((s) => s.icon),
      '🎉',
      '⛵',
      '⚠️',
      '🔒',
      '🌴',
      '⏭',
      '🙈',
      '😊',
      '🎫',
      '😄',
      '😎',
      '🤩',
      '👏',
      '😂',
      '🙌',
      '🥳',
    ]

    for (const ch of uiChars) {
      expect(EMOJI_CHAR_TO_NAME[ch], `Missing Fluent Emoji mapping for ${ch}`).toBeTruthy()
      const url = fluentEmojiUrl(ch)
      expect(url).toBeTruthy()

      const html = renderToStaticMarkup(<FluentEmoji emoji={ch} />)
      const unescaped = html.replace(/&#x27;/g, "'").replace(/&amp;/g, '&')
      expect(unescaped).toContain('<img')
      expect(unescaped).toContain(url!)
    }
  })

  it('renders inline emojis inside copy via FluentEmojiText without modifying surrounding text', () => {
    const html = renderToStaticMarkup(<FluentEmojiText text="Let’s sail to the Lobby! ⛵" />)
    expect(html).toContain('Let’s sail to the Lobby! ')
    expect(html).toContain('<img')
    expect(html).toContain(FLUENT_EMOJI_ART.sailboat.url)
  })
})
