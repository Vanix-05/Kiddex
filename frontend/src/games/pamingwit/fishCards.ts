// Pamingwit plays the pair cards (matching_pair) as one question each: the
// card's left side (prompt) is the word on the card, its right side (answer)
// is on one fish, and up to 3 other fish carry the OTHER pairs' answers from
// the same lesson. Pure functions.
import type { QuestionCard } from '../../content/questionCard'
import { shuffle } from '../session'

/** The most fish on the water: the right one + 3 others. */
export const MAX_FISH = 4

const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase()

/**
 * Each pair card with `choices` filled in: its own answer and up to 3 other
 * answers from the lesson's pairs, picked at random. Answers that read the same
 * as the right one (two pairs with the same right side) are never used, so
 * there is always exactly one right fish.
 */
export function pairsAsChoices(cards: readonly QuestionCard[], random = Math.random): QuestionCard[] {
  return cards.map((card) => {
    const own = norm(card.answer)
    const seen = new Set([own])
    const others: string[] = []
    for (const other of shuffle(cards, random)) {
      const key = norm(other.answer)
      if (other === card || seen.has(key)) continue
      seen.add(key)
      others.push(other.answer)
    }
    return { ...card, choices: [card.answer, ...others.slice(0, MAX_FISH - 1)] }
  })
}
