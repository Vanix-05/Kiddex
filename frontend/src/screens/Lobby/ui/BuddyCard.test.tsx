import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BuddyCard } from './BuddyCard'
import type { Classmate } from '../lobbyData'

const mate = (earned: Partial<Classmate>): Classmate => ({
  id: 'p1',
  name: 'Miguel',
  avatar: 'boy',
  look: {},
  buddy: 'otter',
  buddyName: 'Otter',
  level: 4,
  badges: [],
  stickers: [],
  ...earned,
})

const html = (earned: Partial<Classmate>) =>
  renderToStaticMarkup(<BuddyCard classmate={mate(earned)} kidUrl="kid.png" buddyUrl="buddy.png" onWave={() => {}} onClose={() => {}} />)

/** The aria-labels of the badge and sticker buttons, in order. */
const earnedButtons = (markup: string) => [...markup.matchAll(/aria-label="([^"]+)" aria-pressed/g)].map((m) => m[1])

describe('BuddyCard', () => {
  it('nothing earned: no badge or sticker rows (the card as before)', () => {
    const markup = html({})
    expect(markup).not.toContain('Island badges')
    expect(markup).not.toContain('Stickers')
    expect(markup).toContain('Wave')
    expect(markup).toContain('With Otter · Lv 4')
  })

  it('shows only earned badges and stickers, in Stats page order, with the count', () => {
    const markup = html({ badges: ['health', 'nope'], stickers: ['streak-3', 'first-game', 'not-a-sticker'] })
    expect(markup).toContain('Island badges')
    expect(markup).toContain('2 of 15')
    expect(earnedButtons(markup)).toEqual(['Health Center', 'First game', '3-day streak'])
  })

  it('stickers only: no badge row', () => {
    const markup = html({ stickers: ['first-game'] })
    expect(markup).not.toContain('Island badges')
    expect(markup).toContain('1 of 15')
  })
})
