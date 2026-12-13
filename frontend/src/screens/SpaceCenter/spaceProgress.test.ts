import { describe, expect, it } from 'vitest'
import {
  computeAccuracyPct,
  getCompletedStationIds,
  loadSpaceProgress,
  reconcileWithBadges,
  saveSpaceProgress,
  sumSpaceTotals,
  type SpaceProgressStore,
} from './spaceProgress'

function memoryStore(): SpaceProgressStore {
  const map = new Map<string, string>()
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v)
    },
    removeItem: (k) => {
      map.delete(k)
    },
  }
}

describe('Space Center progress & reward reconciliation', () => {
  it('persists per-student progress and computes totals accurately', () => {
    const store = memoryStore()
    const initial = loadSpaceProgress('2026-0144', () => store)
    expect(getCompletedStationIds(initial)).toEqual([])

    saveSpaceProgress(
      '2026-0144',
      {
        cutsceneSeen: true,
        stations: {
          origins: { completed: true, correctAnswers: 8, incorrectAttempts: 2, scorePct: 80, xpEarned: 50, coinsEarned: 30 },
        },
      },
      () => store,
    )

    const loaded = loadSpaceProgress('2026-0144', () => store)
    expect(loaded.cutsceneSeen).toBe(true)
    expect(getCompletedStationIds(loaded)).toEqual(['origins'])
    expect(sumSpaceTotals(loaded)).toEqual({
      completedCount: 1,
      totalStations: 6,
      progressPct: 17,
      totalCorrect: 8,
      totalIncorrect: 2,
      totalXp: 50,
      totalCoins: 30,
    })
  })

  it('reconciles authoritative server badges without duplicating already-recorded rewards', () => {
    const base = {
      cutsceneSeen: true,
      stations: {
        origins: { completed: true, correctAnswers: 8, incorrectAttempts: 0, scorePct: 100, xpEarned: 50, coinsEarned: 30 },
      },
    }
    const merged = reconcileWithBadges(base, ['space:origins', 'space:sun', 'space:challenge', 'space'])
    expect(getCompletedStationIds(merged)).toEqual(['origins', 'sun', 'challenge'])
    expect(merged.certificateEarnedAt).toBeDefined()
    expect(sumSpaceTotals(merged).totalXp).toBe(50 + 50 + 100)
    expect(sumSpaceTotals(merged).totalCoins).toBe(30 + 30 + 60)
  })

  it('computes accuracy safely', () => {
    expect(computeAccuracyPct(0, 0)).toBe(100)
    expect(computeAccuracyPct(8, 2)).toBe(80)
  })
})
