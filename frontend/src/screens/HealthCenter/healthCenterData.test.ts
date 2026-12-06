import { describe, expect, it } from 'vitest'
import { BODY_PARTS, FOODS, SITUATIONS, STATIONS, TRAYS, WASH_BONUS, WASH_STEPS, shuffled } from './healthCenterData'

const unique = (ids: readonly string[]) => new Set(ids).size === ids.length

describe('Health Center questions', () => {
  it('has 4 stations with unique ids', () => {
    expect(STATIONS).toHaveLength(4)
    expect(unique(STATIONS.map((s) => s.id))).toBe(true)
  })

  it('has unique body parts, wash steps and foods', () => {
    expect(unique(BODY_PARTS.map((p) => p.id))).toBe(true)
    expect(unique(WASH_STEPS.map((s) => s.id))).toBe(true)
    expect(unique(FOODS.map((f) => f.id))).toBe(true)
  })

  it('puts 3 foods on every tray', () => {
    for (const t of TRAYS) expect(FOODS.filter((f) => f.tray === t.id)).toHaveLength(3)
  })

  it('gives every question one right answer and at least one wrong one, all different', () => {
    for (const q of [WASH_BONUS, ...SITUATIONS]) {
      expect(q.answers.length).toBeGreaterThanOrEqual(2)
      expect(unique(q.answers)).toBe(true)
    }
  })

  it('shuffles without losing or adding cards', () => {
    const list = [1, 2, 3, 4, 5]
    expect(shuffled(list).sort()).toEqual(list)
  })
})
