import { describe, expect, it } from 'vitest'
import {
  CHALLENGE_QUESTIONS,
  EARTH_MOON_QUESTIONS,
  GRAVITY_QUESTIONS,
  isStationUnlocked,
  nextUnlockedStation,
  ORIGIN_EVENTS,
  ORIGINS_QUESTIONS,
  PLANET_GALLERY_ITEMS,
  PLANET_MATCH_QUESTIONS,
  SPACE_STATIONS,
  SUN_HOTSPOTS,
  SUN_QUESTIONS,
} from './spaceData'

describe('Space Center curriculum & station progression', () => {
  it('defines 6 stations in exact unlock order with specified rewards', () => {
    expect(SPACE_STATIONS.map((s) => s.id)).toEqual([
      'origins',
      'sun',
      'planets',
      'earth-moon',
      'gravity',
      'challenge',
    ])
    // Badge only: island buildings never give stars or XP.
    expect(SPACE_STATIONS.every((s) => !('coins' in s.reward) && !('xp' in s.reward))).toBe(true)
    expect(SPACE_STATIONS.map((s) => s.reward.badgeKey)).toEqual(SPACE_STATIONS.map((s) => `space:${s.id}`))
    expect(SPACE_STATIONS[5].reward.certificate).toBe(true)
  })

  it('enforces sequential unlocking from Station 1 to Station 6', () => {
    expect(isStationUnlocked('origins', [])).toBe(true)
    expect(isStationUnlocked('sun', [])).toBe(false)
    expect(isStationUnlocked('sun', ['origins'])).toBe(true)
    expect(isStationUnlocked('challenge', ['origins', 'sun', 'planets', 'earth-moon'])).toBe(false)
    expect(isStationUnlocked('challenge', ['origins', 'sun', 'planets', 'earth-moon', 'gravity'])).toBe(true)
    expect(nextUnlockedStation(['origins', 'sun'])).toBe('planets')
    expect(nextUnlockedStation(['origins', 'sun', 'planets', 'earth-moon', 'gravity', 'challenge'])).toBeNull()
  })

  it('keeps curated educational questions & valid options across all 6 stations', () => {
    expect(ORIGIN_EVENTS.map((e) => e.step)).toEqual([1, 2, 3, 4, 5])
    expect(SUN_HOTSPOTS).toHaveLength(4)
    expect(PLANET_GALLERY_ITEMS.map((p) => p.id)).toEqual([
      'mercury',
      'venus',
      'earth',
      'mars',
      'jupiter',
      'saturn',
      'uranus',
      'neptune',
    ])

    const sets = [
      [ORIGINS_QUESTIONS, 3],
      [SUN_QUESTIONS, 3],
      [PLANET_MATCH_QUESTIONS, 5],
      [EARTH_MOON_QUESTIONS, 4],
      [GRAVITY_QUESTIONS, 3],
      [CHALLENGE_QUESTIONS, 8],
    ] as const

    for (const [qs, expectedCount] of sets) {
      expect(qs).toHaveLength(expectedCount)
      for (const q of qs) {
        expect(q.options).toHaveLength(3)
        expect(q.options.some((o) => o.id === q.correctId)).toBe(true)
        expect(q.correctExplanation.length).toBeGreaterThan(5)
        expect(q.wrongHint.length).toBeGreaterThan(5)
      }
    }
  })
})
