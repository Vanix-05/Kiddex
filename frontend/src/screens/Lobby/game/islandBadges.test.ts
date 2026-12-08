import { describe, expect, it } from 'vitest'
import { BADGE_OF, MEDAL_TINT, isBuildingFinished } from './islandBadges'
import { ISLAND_LANDMARKS } from './islandMapData'

describe('island building badges', () => {
  it('shows no medal when the Student has no badges', () => {
    expect(ISLAND_LANDMARKS.some((lm) => isBuildingFinished(lm.id, []))).toBe(false)
  })

  it('shows only the Health Center medal for the health badge', () => {
    const done = ISLAND_LANDMARKS.filter((lm) => isBuildingFinished(lm.id, ['health'])).map((lm) => lm.id)
    expect(done).toEqual(['healthCenter'])
  })

  it('never shows a medal on places that are not buildings', () => {
    const all = Object.values(BADGE_OF) as string[]
    for (const id of ['classroom', 'lighthouse', 'campfire', 'trophyHall', 'pier'] as const) {
      expect(isBuildingFinished(id, all)).toBe(false)
    }
  })

  it('gives all 14 buildings their own badge and medal color', () => {
    const ids = Object.keys(BADGE_OF)
    expect(ids).toHaveLength(14)
    expect(new Set(Object.values(BADGE_OF)).size).toBe(14)
    for (const id of ids) expect(MEDAL_TINT[id as keyof typeof MEDAL_TINT]).toBeTruthy()
  })
})
