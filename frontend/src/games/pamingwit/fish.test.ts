import { describe, expect, it } from 'vitest'
import { AUTO_AIM_AFTER, landingPoint, ORIGIN, throwAt, throwFromPull, MAX_PULL } from '../tumbang-lata/throw'
import { autoAimFish, castCatch, fishLayout, fishTarget, FISH_SIZES } from './fish'

describe('fishLayout', () => {
  it('puts 4, 3 or 2 fish apart from each other and above the float', () => {
    for (const count of [2, 3, 4]) {
      for (const hw of FISH_SIZES) {
        const fish = fishLayout(count, hw)
        expect(fish).toHaveLength(count)
        // Above the float's line; a fish straight above the float stays clear of it.
        for (const f of fish) expect(f.y + (f.x === ORIGIN.x ? f.ry + 20 : 0)).toBeLessThan(ORIGIN.y)
        // Rows never touch, even for tall fish.
        for (const ry of [35, 50, 60]) {
          const tall = fishLayout(count, hw, ry)
          for (const a of tall) for (const b of tall) if (a.y < b.y - 40) expect(b.y - b.ry - 16).toBeGreaterThan(a.y + a.ry)
        }
        // Same row: bodies + tails never overlap.
        for (const a of fish)
          for (const b of fish)
            if (a !== b && Math.abs(a.y - b.y) < 40) expect(Math.abs(a.x - b.x)).toBeGreaterThan(a.hw + b.hw + 20)
      }
    }
  })
})

describe('castCatch', () => {
  const fish = fishLayout(4)

  it('an aimed cast catches that fish', () => {
    for (const f of fish) expect(castCatch(throwAt(fishTarget(f)), fish)).toEqual({ kind: 'hit', index: f.index })
  })

  it('a cast into open water catches nothing', () => {
    expect(castCatch(throwAt({ x: 400, y: 228 }), fish)).toEqual({ kind: 'whiff' })
  })

  it('a fish the buddy sent away never bites', () => {
    const helped = fish.map((f) => (f.index === 1 ? { ...f, out: true } : f))
    expect(castCatch(throwAt(fishTarget(fish[1])), helped)).toEqual({ kind: 'whiff' })
  })

  it('every fish can be reached by pulling back (full pull straight down reaches the top row)', () => {
    const t = throwFromPull({ x: 0, y: MAX_PULL })!
    expect(landingPoint(t).y).toBeLessThan(fish[0].y)
  })

  it('auto-aims at the nearest fish after the misses', () => {
    const t = throwAt({ x: 400, y: 200 })
    expect(castCatch(t, fish).kind).toBe('whiff')
    expect(castCatch(autoAimFish(t, fish, AUTO_AIM_AFTER), fish).kind).toBe('hit')
    expect(autoAimFish(t, fish, AUTO_AIM_AFTER - 1)).toBe(t)
  })
})
