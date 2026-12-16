import { describe, expect, it } from 'vitest'
import { BALES, chickFor, closeNest, groundDist, henPaceFor, inPen, KID_START, newYard, PEN, resizeYard, tick, type Yard, type YardEvent } from './yard'

const NONE = { fast: false, quiet: false }
const run = (y: Yard, to: { x: number; y: number }, s: number, perks = NONE, until?: YardEvent['kind']) => {
  let yard = y
  const events: YardEvent[] = []
  for (let t = 0; t < s; t += 1 / 60) {
    if (until && events.some((e) => e.kind === until)) break
    const dx = to.x - yard.kid.x
    const dy = (to.y - yard.kid.y) / 0.62
    const d = Math.hypot(dx, dy)
    yard = tick(yard, d < 3 ? { dx: 0, dy: 0 } : { dx: dx / d, dy: dy / d }, 1 / 60, perks)
    events.push(...yard.events)
  }
  return { yard, events }
}

describe('Habulan yard', () => {
  it('starts in the pen with every egg in its nest and every hen asleep', () => {
    const y = newYard(4)
    expect(inPen(y.kid)).toBe(true)
    expect(y.nests.every((n) => n.egg)).toBe(true)
    expect(y.hens.every((h) => h.mode === 'sleep')).toBe(true)
    expect(newYard(3).nests).toHaveLength(3)
    expect(newYard(2).nests).toHaveLength(2)
  })

  it('no input = nothing moves and nobody wakes (no timer)', () => {
    let y = newYard(4)
    for (let i = 0; i < 60 * 30; i++) y = tick(y, { dx: 0, dy: 0 }, 1 / 60, NONE)
    expect(y.kid).toEqual(KID_START)
    expect(y.hens.every((h) => h.mode === 'sleep')).toBe(true)
  })

  it('grab an egg: its hen chases; bring it into the pen: that is the answer', () => {
    const y0 = newYard(4)
    const nest = y0.nests[3]
    const a = run(y0, nest, 5, NONE, 'grab')
    expect(a.events.some((e) => e.kind === 'grab' && e.index === 3)).toBe(true)
    expect(a.yard.carrying).toBe(3)
    expect(a.yard.hens[3].mode).toBe('chase')
    // With Fast tsinelas the kid always outruns her home.
    const b = run(a.yard, { x: PEN.x, y: PEN.y }, 6, { fast: true, quiet: false })
    expect(b.events.some((e) => e.kind === 'deliver' && e.index === 3)).toBe(true)
  })

  it('caught = the egg goes back to its nest, never an answer', () => {
    let y = newYard(4)
    y = run(y, y.nests[0], 6, NONE, 'grab').yard
    expect(y.carrying).toBe(0)
    // Stand still: she catches up.
    const events: YardEvent[] = []
    for (let i = 0; i < 60 * 4; i++) {
      y = tick(y, { dx: 0, dy: 0 }, 1 / 60, NONE)
      events.push(...y.events)
    }
    expect(events.some((e) => e.kind === 'caught' && e.index === 0)).toBe(true)
    expect(events.some((e) => e.kind === 'deliver')).toBe(false)
    expect(y.carrying).toBeNull()
    expect(y.nests[0].egg).toBe(true)
  })

  it('walking near a sleeping hen wakes her; Quiet steps take longer', () => {
    const wakeTime = (quiet: boolean) => {
      let y = newYard(4)
      const hen = y.hens[1].home
      const spot = { x: hen.x + 10, y: hen.y + 30 }
      // walk back and forth near her
      for (let i = 0; i < 60 * 10; i++) {
        const dir = Math.floor(i / 20) % 2 ? 1 : -1
        const toward = groundDist(y.kid, spot) > 30 ? { dx: Math.sign(spot.x - y.kid.x), dy: Math.sign(spot.y - y.kid.y) } : { dx: dir, dy: 0 }
        y = tick(y, toward, 1 / 60, { fast: false, quiet })
        if (y.events.some((e) => e.kind === 'woke' && e.index === 1)) return i / 60
      }
      return Infinity
    }
    const loud = wakeTime(false)
    const quiet = wakeTime(true)
    expect(loud).toBeLessThan(10)
    expect(quiet).toBeGreaterThan(loud)
  })

  it('the kid never walks through a hay bale', () => {
    let y = newYard(4)
    const b = BALES[0]
    for (let i = 0; i < 60 * 6; i++) {
      y = tick(y, { dx: Math.sign(b.x - y.kid.x) || 0.01, dy: Math.sign(b.y - y.kid.y) * 0.5 }, 1 / 60, NONE)
      expect(groundDist(y.kid, b)).toBeGreaterThan(40)
    }
  })

  it('Buddy Help guards a nest: no egg to grab there', () => {
    let y = closeNest(newYard(4), 2)
    expect(y.nests[2].egg).toBe(false)
    expect(y.hens[2].mode).toBe('guard')
    y = run(y, y.nests[2], 6).yard
    expect(y.carrying).toBeNull()
  })

  it('hens get a little faster through the round, never as fast as the kid', () => {
    expect(henPaceFor(8)).toBeGreaterThan(henPaceFor(1))
    expect(henPaceFor(99)).toBeLessThanOrEqual(1.05)
  })

  it('a longer streak hatches a rarer chick', () => {
    expect(chickFor(0)).toBe('yellow')
    expect(chickFor(2)).toBe('blue')
    expect(chickFor(5)).toBe('gold')
  })
})

describe('wider yards', () => {
  it('stretch everything right of the pen, and the pen stays', () => {
    const narrow = newYard(4)
    const wide = newYard(4, [], 1, 1200)
    expect(wide.kid).toEqual(narrow.kid)
    narrow.nests.forEach((n, i) => expect(wide.nests[i].x).toBeGreaterThan(n.x))
    expect(Math.max(...wide.nests.map((n) => n.x))).toBeLessThan(1200 - 40)
  })
  it('resizing keeps the same yard, just wider', () => {
    const y = resizeYard(newYard(3), 1100)
    expect(y.w).toBe(1100)
    expect(resizeYard(y, 796).nests.map((n) => Math.round(n.x))).toEqual(newYard(3).nests.map((n) => n.x))
  })
})
