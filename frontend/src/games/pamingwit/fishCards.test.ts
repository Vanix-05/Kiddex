import { describe, expect, it } from 'vitest'
import type { QuestionCard } from '../../content/questionCard'
import { MAX_FISH, pairsAsChoices } from './fishCards'

const pair = (id: string, prompt: string, answer: string): QuestionCard => ({
  id,
  lessonId: 'l1',
  type: 'matching_pair',
  prompt,
  choices: [],
  answer,
  subject: 'English',
  topic: 'Synonyms',
  grade: 4,
  level: 'easy',
  status: 'approved',
})

const cards = [
  pair('1', 'enormous', 'very big'),
  pair('2', 'tiny', 'very small'),
  pair('3', 'glad', 'happy'),
  pair('4', 'swift', 'very fast'),
  pair('5', 'ancient', 'very old'),
  pair('6', 'joyful', 'Happy'),
]

describe('pairsAsChoices', () => {
  it('gives every pair its own answer plus up to 3 others', () => {
    const out = pairsAsChoices(cards, () => 0.3)
    expect(out).toHaveLength(cards.length)
    for (const [i, card] of out.entries()) {
      expect(card.id).toBe(cards[i].id)
      expect(card.choices).toContain(card.answer)
      expect(card.choices.length).toBe(MAX_FISH)
      expect(new Set(card.choices).size).toBe(card.choices.length)
    }
  })

  it('never puts a second fish that reads the same as the right one', () => {
    for (let seed = 0; seed < 20; seed++) {
      const out = pairsAsChoices(cards, () => (seed % 10) / 10)
      const glad = out.find((c) => c.id === '3')!
      expect(glad.choices.filter((c) => c.replace(/\s/g, '').toLowerCase() === 'happy')).toHaveLength(1)
    }
  })

  it('uses fewer fish when the lesson has fewer pairs', () => {
    const out = pairsAsChoices(cards.slice(0, 3))
    expect(out.every((c) => c.choices.length === 3)).toBe(true)
  })

  it('does not change the cards it was given', () => {
    pairsAsChoices(cards)
    expect(cards.every((c) => c.choices.length === 0)).toBe(true)
  })
})
