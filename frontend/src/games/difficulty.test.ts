import { describe, expect, it } from 'vitest'
import {
  decideDuringRound,
  decideNextRound,
  isReviewTurn,
  levelDuringRound,
  levelFromMastery,
  levelOrder,
  nextCard,
  pickCards,
  roundScore,
  streakMoves,
} from './difficulty'

const R = true
const W = false

describe('during a round: 3 right in a row up, 2 wrong in a row down', () => {
  it('3 right in a row goes up', () => {
    expect(decideDuringRound([R, R, R], 'easy')).toEqual({ level: 'medium', change: 'up', reason: '3 right in a row' })
  })

  it('2 wrong in a row goes down', () => {
    expect(decideDuringRound([W, W], 'medium')).toEqual({ level: 'easy', change: 'down', reason: '2 wrong in a row' })
  })

  it('only decides on the answer that finishes a streak', () => {
    expect(decideDuringRound([R, R], 'easy')).toBeNull()
    expect(decideDuringRound([R, R, W], 'easy')).toBeNull()
    expect(decideDuringRound([R, R, R, R], 'easy')).toBeNull()
  })

  it('the count starts again after a move', () => {
    expect(levelDuringRound([R, R, R, R, R], 'easy')).toBe('medium')
    expect(levelDuringRound([R, R, R, R, R, R], 'easy')).toBe('hard')
    expect(streakMoves([R, R, R, W, W], 'easy').map((m) => [m.from, m.to, m.levelAfter])).toEqual([
      [1, 3, 'medium'],
      [4, 5, 'easy'],
    ])
  })

  it('hard can’t go higher and easy can’t go lower', () => {
    expect(decideDuringRound([R, R, R], 'hard')).toMatchObject({ level: 'hard', change: 'keep', reason: '3 right in a row, already the hardest level' })
    expect(decideDuringRound([W, W], 'easy')).toMatchObject({ level: 'easy', change: 'keep', reason: '2 wrong in a row, already the easiest level' })
  })

  it('answers after the last streak are not a decision', () => {
    const moves = streakMoves([R, R, R, W], 'easy')
    expect(moves[1]).toMatchObject({ from: 4, to: 4, decided: false, change: 'keep', levelAfter: 'medium' })
  })
})

describe('the next round: from the topic mastery (DepEd cut-offs)', () => {
  it('under 75% or not enough answers → easy, 75–89 → medium, 90+ → hard', () => {
    expect([null, 74, 75, 89, 90].map((p) => levelFromMastery(p))).toEqual(['easy', 'easy', 'medium', 'medium', 'hard'])
  })

  it('says the change from the level the round started at, with the round score', () => {
    expect(decideNextRound([R, R, R, W], 'easy', 80)).toEqual({ level: 'medium', change: 'up', reason: '3 of 4 right (75%)' })
    expect(decideNextRound([R, W], 'hard', 70)).toMatchObject({ level: 'easy', change: 'down' })
  })

  it('before the server answers, Results says keep', () => {
    expect(roundScore([R, R, W], 'medium')).toEqual({ level: 'medium', change: 'keep', reason: '2 of 3 right (67%)' })
  })
})

describe('picking cards', () => {
  it('takes the current level first, then the nearest', () => {
    expect(levelOrder('easy')).toEqual(['easy', 'medium', 'hard'])
    expect(levelOrder('hard')).toEqual(['hard', 'medium', 'easy'])
    const cards = [
      { id: 'h1', level: 'hard' as const },
      { id: 'm1', level: 'medium' as const },
      { id: 'e1', level: 'easy' as const },
      { id: 'e2', level: 'easy' as const },
    ]
    const picked = pickCards(cards, 'easy', 3, () => 0)
    expect(picked.map((c) => c.level)).toEqual(['easy', 'easy', 'medium'])
  })

  it('asks competencies not mastered yet first, and a mastered one every 4th card', () => {
    const mastered = new Set(['M1'])
    const cards = [
      { id: 'a', level: 'easy' as const, competencyId: 'M1' },
      { id: 'b', level: 'easy' as const, competencyId: 'M2' },
      { id: 'c', level: 'easy' as const },
    ]
    expect(nextCard(cards, 'easy', () => 0, mastered, false)?.id).toBe('b')
    expect(nextCard(cards, 'easy', () => 0, mastered, true)?.id).toBe('a')
    // No mastered card left: any card of the level.
    expect(nextCard(cards.slice(1), 'easy', () => 0, mastered, true)?.id).toBe('b')
    expect([0, 1, 2, 3, 4, 7].map(isReviewTurn)).toEqual([false, false, false, true, false, true])
  })

  it('the level still comes first', () => {
    const cards = [
      { id: 'a', level: 'easy' as const, competencyId: 'M1' },
      { id: 'b', level: 'medium' as const, competencyId: 'M2' },
    ]
    expect(nextCard(cards, 'easy', () => 0, new Set(['M1']), false)?.id).toBe('a')
  })
})

describe('Buddy Help: a helped answer counts as not right (rule 6)', () => {
  const ok = { right: true, helped: false }
  const helped = { right: true, helped: true }

  it('a helped answer breaks a right streak', () => {
    expect(decideDuringRound([ok, ok, helped], 'easy')).toBeNull()
    expect(levelDuringRound([ok, ok, helped, ok, ok, ok], 'easy')).toBe('medium')
  })

  it('two helped answers in a row count as 2 wrong', () => {
    expect(decideDuringRound([helped, helped], 'medium')?.change).toBe('down')
  })
})
