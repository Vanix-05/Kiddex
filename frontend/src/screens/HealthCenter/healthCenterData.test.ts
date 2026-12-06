import { describe, expect, it } from 'vitest'
import { BODY_PARTS, FOODS, GERMS, GREETER_EXTRAS, SCRUB_HINTS, SCRUB_STEPS, SITUATIONS, STATIONS, TRAYS, greeterLines, shuffled } from './healthCenterData'

const unique = (ids: readonly string[]) => new Set(ids).size === ids.length

describe('Health Center questions', () => {
  it('has 4 stations with unique ids', () => {
    expect(STATIONS).toHaveLength(4)
    expect(unique(STATIONS.map((s) => s.id))).toBe(true)
  })

  it('has unique body parts, scrub steps, germs and foods', () => {
    expect(unique(BODY_PARTS.map((p) => p.id))).toBe(true)
    expect(unique(SCRUB_STEPS.map((s) => s.id))).toBe(true)
    expect(unique(GERMS.map((g) => g.id))).toBe(true)
    expect(unique(FOODS.map((f) => f.id))).toBe(true)
  })

  it('puts 3 foods on every tray', () => {
    for (const t of TRAYS) expect(FOODS.filter((f) => f.tray === t.id)).toHaveLength(3)
  })

  it('gives every question one right answer and at least one wrong one, all different', () => {
    for (const q of SITUATIONS) {
      expect(q.answers.length).toBeGreaterThanOrEqual(2)
      expect(unique(q.answers)).toBe(true)
    }
  })

  it('Germ Scrub: 5 steps in order, a hint for each, germs on both sides of the hand', () => {
    expect(SCRUB_STEPS.map((s) => s.id)).toEqual(['wet', 'soap', 'scrub', 'rinse', 'dry'])
    for (const s of SCRUB_STEPS) expect(SCRUB_HINTS[s.id]).toBeTruthy()
    expect(GERMS.some((g) => g.side === 'palm')).toBe(true)
    expect(GERMS.some((g) => g.side === 'back')).toBe(true)
    // Inside the hand picture (265 x 360).
    for (const g of GERMS) {
      expect(g.x).toBeGreaterThan(0)
      expect(g.x).toBeLessThan(265)
      expect(g.y).toBeGreaterThan(0)
      expect(g.y).toBeLessThan(360)
    }
  })

  it('Balmond welcomes first, then says something new each talk', () => {
    expect(greeterLines('Ana', 0, 0)[0]).toContain('Welcome to the Health Center')
    expect(greeterLines('Ana', 2, 0)[0]).toContain('Welcome back, Ana')
    const extras = Array.from({ length: GREETER_EXTRAS.length }, (_, i) => greeterLines('Ana', 1, i + 1)[1])
    expect(unique(extras)).toBe(true)
    expect(extras.sort()).toEqual([...GREETER_EXTRAS].sort())
    expect(greeterLines('Ana', 1, GREETER_EXTRAS.length + 1)[1]).toBe(GREETER_EXTRAS[0])
    expect(greeterLines('Ana', 4, 1)[0]).toContain('all 4 stations')
    expect(greeterLines('Ana', 4, 0)[0]).toContain('Welcome back, Dr. Ana')
    expect(greeterLines('', 0, 0)[0]).toMatch(/^Hi there!/)
  })

  it('shuffles without losing or adding cards', () => {
    const list = [1, 2, 3, 4, 5]
    expect(shuffled(list).sort()).toEqual(list)
  })
})
