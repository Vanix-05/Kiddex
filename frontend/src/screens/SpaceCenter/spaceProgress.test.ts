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
          origins: { completed: true, correctAnswers: 8, incorrectAttempts: 2, scorePct: 80 },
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
    })
  })

  it('reconciles authoritative server badges into local progress', () => {
    const base = {
      cutsceneSeen: true,
      stations: {
        origins: { completed: true, correctAnswers: 8, incorrectAttempts: 0, scorePct: 100 },
      },
    }
    const merged = reconcileWithBadges(base, ['space:origins', 'space:sun', 'space:challenge', 'space'])
    expect(getCompletedStationIds(merged)).toEqual(['origins', 'sun', 'challenge'])
    expect(merged.certificateEarnedAt).toBeDefined()
    expect(sumSpaceTotals(merged).completedCount).toBe(3)
  })

  it('marks stations the server has as synced', () => {
    const merged = reconcileWithBadges({ cutsceneSeen: true, stations: { origins: { completed: true, correctAnswers: 8, incorrectAttempts: 0, scorePct: 100 } } }, ['space:origins'])
    expect(merged.stations.origins?.synced).toBe(true)
  })

  it('keeps a station finished offline until the server has it', () => {
    const offline = { cutsceneSeen: true, stations: { origins: { completed: true, correctAnswers: 8, incorrectAttempts: 0, scorePct: 100 } } }
    expect(getCompletedStationIds(reconcileWithBadges(offline, []))).toEqual(['origins'])
  })

  it('drops synced stations after the server reset the Space Center', () => {
    const done = reconcileWithBadges(
      { cutsceneSeen: true, stations: {} },
      ['health', 'space:origins', 'space:sun', 'space:planets', 'space:earth-moon', 'space:gravity', 'space:challenge', 'space'],
    )
    expect(getCompletedStationIds(done)).toHaveLength(6)
    expect(done.certificateEarnedAt).toBeDefined()
    const reset = reconcileWithBadges(done, ['health'])
    expect(getCompletedStationIds(reset)).toEqual([])
    expect(reset.certificateEarnedAt).toBeUndefined()
    expect(reset.cutsceneSeen).toBe(true)
  })

  it('forgets progress saved before the reset rule (old key)', () => {
    const store = memoryStore()
    store.setItem('kiddex.spaceCenter.progress.2026-0144', JSON.stringify({ cutsceneSeen: true, stations: { origins: { completed: true } } }))
    expect(getCompletedStationIds(loadSpaceProgress('2026-0144', () => store))).toEqual([])
    expect(store.getItem('kiddex.spaceCenter.progress.2026-0144')).toBeNull()
  })

  it('computes accuracy safely', () => {
    expect(computeAccuracyPct(0, 0)).toBe(100)
    expect(computeAccuracyPct(8, 2)).toBe(80)
  })
})
