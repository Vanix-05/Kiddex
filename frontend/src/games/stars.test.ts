import { describe, expect, it } from 'vitest'
import { nextStarLine } from './session'
import { starsFor } from './stars'

describe('stars on the DepEd cut-offs (75 / 80 / 90)', () => {
  it('a round of 8: 6 right 1 star, 7 right 2 stars, 8 right 3 stars, 5 right none', () => {
    expect([5, 6, 7, 8].map((r) => starsFor(r, 8))).toEqual([0, 1, 2, 3])
  })

  it('Match Up (5 cards): 4 right 2 stars, 5 right 3 stars, 3 right none', () => {
    expect([3, 4, 5].map((r) => starsFor(r, 5))).toEqual([0, 2, 3])
  })

  it('the line under the title says how to get the next star', () => {
    expect(nextStarLine(5, 8)).toBe('Get 6 of 8 right for a star.')
    expect(nextStarLine(6, 8)).toBe('Get 7 of 8 right for the next star.')
    expect(nextStarLine(7, 8)).toBe('Get 8 of 8 right for the next star.')
    expect(nextStarLine(8, 8)).toBe('Perfect round!')
    expect(nextStarLine(3, 5)).toBe('Get 4 of 5 right for a star.')
  })
})
