import { describe, expect, it } from 'vitest'
import { fitLabels, fitsWell, labelHeight, wrap, type Measure } from './canLabel'
import {
  arcPoints,
  autoAim,
  canLayout,
  canTarget,
  clampPull,
  FLIGHT_S,
  landing,
  landingPoint,
  MAX_PULL,
  MAX_SPEED,
  MIN_PULL,
  ORIGIN,
  PLANK_Y,
  POWER,
  throwAt,
  throwFromPull,
  type CanSpot,
} from './throw'

const cans = canLayout(4, 0)
const at = (x: number, y: number) => throwAt({ x, y })

describe('throwFromPull', () => {
  it('throws the opposite way of the pull, POWER times as fast', () => {
    expect(throwFromPull({ x: 30, y: 60 })).toEqual({ vx: -30 * POWER, vy: -60 * POWER })
  })

  it('a pull shorter than MIN_PULL cancels', () => {
    expect(throwFromPull({ x: 0, y: MIN_PULL - 1 })).toBeNull()
    expect(throwFromPull({ x: 3, y: 4 })).toBeNull()
    expect(throwFromPull({ x: 0, y: MIN_PULL })).not.toBeNull()
  })

  it('a very long pull is clamped to MAX_SPEED, in the same direction', () => {
    const t = throwFromPull({ x: 300, y: 400 })!
    expect(Math.hypot(t.vx, t.vy)).toBeCloseTo(MAX_SPEED, 6)
    expect(t.vx / t.vy).toBeCloseTo(300 / 400, 6)
    expect(Math.hypot(clampPull({ x: 300, y: 400 }).x, clampPull({ x: 300, y: 400 }).y)).toBeCloseTo(MAX_PULL, 6)
  })

  it('a full pull can reach the far cans', () => {
    for (const can of cans) {
      const needed = throwAt(canTarget(can))
      expect(Math.hypot(needed.vx, needed.vy)).toBeLessThanOrEqual(MAX_SPEED)
    }
  })
})

describe('the arc', () => {
  it('starts at the hand and ends where it lands', () => {
    const t = at(148, 160)
    const points = arcPoints(t, 10)
    expect(points).toHaveLength(11)
    expect(points[0]).toEqual(ORIGIN)
    expect(points[10].x).toBeCloseTo(148, 6)
    expect(points[10].y).toBeCloseTo(160, 6)
  })

  it('is a lob: it goes higher than where it lands', () => {
    const t = at(316, 160)
    expect(Math.min(...arcPoints(t).map((p) => p.y))).toBeLessThan(160)
  })

  it('throwAt lands exactly on its target after FLIGHT_S', () => {
    const p = landingPoint(at(500, 120))
    expect(p.x).toBeCloseTo(500, 6)
    expect(p.y).toBeCloseTo(120, 6)
    expect(FLIGHT_S).toBeGreaterThan(0)
  })
})

describe('landing', () => {
  it('a throw at a can hits it', () => {
    for (const can of cans) expect(landing(throwAt(canTarget(can)), cans)).toEqual({ kind: 'hit', index: can.index })
  })

  it('is forgiving: within the can’s width plus 12% each side is a hit', () => {
    const b = cans[1]
    const y = PLANK_Y - b.h / 2
    expect(landing(at(b.x + b.w / 2 + b.w * 0.1, y), cans)).toEqual({ kind: 'hit', index: 1 })
    expect(landing(at(b.x - b.w / 2 - b.w * 0.11, y), cans)).toEqual({ kind: 'hit', index: 1 })
  })

  it('past the margin, between two cans, is a whiff', () => {
    const [a, b] = cans
    const middle = (a.x + a.w / 2 + b.x - b.w / 2) / 2
    expect(landing(at(middle, PLANK_Y - 60), cans)).toEqual({ kind: 'whiff' })
  })

  it('above the cans, below the plank or off to the side is a whiff', () => {
    expect(landing(at(cans[0].x, PLANK_Y - cans[0].h * 1.5), cans)).toEqual({ kind: 'whiff' })
    expect(landing(at(cans[0].x, PLANK_Y + 40), cans)).toEqual({ kind: 'whiff' })
    expect(landing(at(780, PLANK_Y - 60), cans)).toEqual({ kind: 'whiff' })
  })

  it('a can Buddy Help knocked away counts as a whiff', () => {
    const helped: CanSpot[] = cans.map((c) => (c.index === 3 ? { ...c, out: true } : c))
    expect(landing(throwAt(canTarget(cans[3])), helped)).toEqual({ kind: 'whiff' })
    expect(landing(throwAt(canTarget(cans[2])), helped)).toEqual({ kind: 'hit', index: 2 })
  })
})

describe('auto-aim', () => {
  const nearB = at(cans[1].x + 70, PLANK_Y - 200)

  it('changes nothing before 2 whiffs', () => {
    expect(autoAim(nearB, cans, 0)).toBe(nearB)
    expect(autoAim(nearB, cans, 1)).toBe(nearB)
    expect(landing(nearB, cans)).toEqual({ kind: 'whiff' })
  })

  it('after 2 whiffs, snaps to the nearest can', () => {
    const aimed = autoAim(nearB, cans, 2)
    expect(landing(aimed, cans)).toEqual({ kind: 'hit', index: 1 })
    expect(landing(autoAim(nearB, cans, 5), cans)).toEqual({ kind: 'hit', index: 1 })
  })

  it('never snaps to a can Buddy Help knocked away', () => {
    const helped: CanSpot[] = cans.map((c) => (c.index === 1 ? { ...c, out: true } : c))
    const aimed = autoAim(nearB, helped, 2)
    const hit = landing(aimed, helped)
    expect(hit.kind).toBe('hit')
    expect(hit.kind === 'hit' && hit.index).not.toBe(1)
  })
})

describe('canLayout', () => {
  it('4 cans at 148, 316, 484, 652, 112 wide', () => {
    expect(cans.map((c) => c.x)).toEqual([148, 316, 484, 652])
    expect(cans.every((c) => c.w === 112 && c.h === 150)).toBe(true)
  })

  it('2 or 3 cans are centered', () => {
    expect(canLayout(3, 0).map((c) => c.x)).toEqual([232, 400, 568])
    expect(canLayout(2, 0).map((c) => c.x)).toEqual([316, 484])
  })

  it('long answers: wider cans (up to 170), closer together, still inside the play area', () => {
    for (const long of [1, 2] as const) {
      const wide = canLayout(4, long)
      expect(wide[0].w).toBeGreaterThan(112)
      expect(wide[0].w).toBeLessThanOrEqual(170)
      expect(wide[1].x - wide[0].x - wide[0].w).toBeLessThan(56)
      expect(wide[0].x - wide[0].w / 2).toBeGreaterThan(0)
      expect(wide[3].x + wide[3].w / 2).toBeLessThan(796)
    }
  })
})

describe('can labels', () => {
  // 1 px per letter per px of size / 2: easy to count.
  const half: Measure = (text, size) => [...text].length * size * 0.5

  it('wraps whole words to the label width', () => {
    // 12 letters fit at size 2 in 12 px.
    expect(wrap('Divide the numerator by the denominator', 12, 2, half)).toEqual(['Divide the', 'numerator by', 'the', 'denominator'])
  })

  it('splits a word only when it is wider than the label by itself', () => {
    expect(wrap('abcdefghij', 4, 2, half)).toEqual(['abcd', 'efgh', 'ij'])
  })

  it('a short answer keeps the big size on one line', () => {
    const fit = fitLabels(['2/4', '1/4'], 96, 72, 38, 22, half)
    expect(fit.size).toBe(38)
    expect(fit.lines).toEqual([['2/4'], ['1/4']])
  })

  it('long answers get one smaller size for all, at most 3 lines, words never split', () => {
    const fit = fitLabels(['Divide the numerator by the denominator', '0.5'], 154, 72, 38, 14, half)
    expect(fit.size).toBeLessThan(38)
    expect(fit.size).toBeGreaterThanOrEqual(14)
    expect(Math.max(...fit.lines.map((l) => l.length))).toBeLessThanOrEqual(3)
    expect(fit.lines[0].join(' ')).toBe('Divide the numerator by the denominator')
    expect(fit.lines[0].every((line) => half(line, fit.size) <= 154)).toBe(true)
    expect(labelHeight(fit)).toBeLessThanOrEqual(72)
  })

  it('never goes below the smallest size: the label grows taller instead, words kept whole', () => {
    const text = 'Multiply the numerator by the denominator of the fraction'
    const fit = fitLabels([text], 144, 72, 38, 24, half)
    expect(fit.size).toBeGreaterThanOrEqual(24)
    expect(labelHeight(fit)).toBeGreaterThan(72)
    expect(fit.lines[0].join(' ')).toBe(text)
  })

  it('fitsWell: whole words in up to 3 lines (else the board makes the cans wider)', () => {
    expect(fitsWell(fitLabels(['2/4'], 96, 72, 38, 22, half), ['2/4'], 72)).toBe(true)
    // "denominator" is 11 letters: 132 px at size 24, wider than a 120 px label.
    expect(fitsWell(fitLabels(['the denominator'], 120, 72, 24, 24, half), ['the denominator'], 72)).toBe(false)
    expect(fitsWell(fitLabels(['the denominator'], 140, 72, 24, 24, half), ['the denominator'], 72)).toBe(true)
  })
})

describe('a full pull straight back (tl-3)', () => {
  const full = throwFromPull({ x: 0, y: MAX_PULL })!
  const p = landingPoint(full)

  it('lands in the can row, never above the cans', () => {
    // A usual can reaches from its lid (plus a little, see inReach) down to the plank.
    const [can] = canLayout(1, 0)
    expect(landing(full, [can])).toEqual({ kind: 'hit', index: 0 })
    expect(p.y).toBeLessThanOrEqual(PLANK_Y)
    expect(p.y).toBeGreaterThanOrEqual(PLANK_Y - can.h * 1.2)
    expect(p.x).toBeCloseTo(ORIGIN.x, 6)
  })

  it('hits the middle can; with an even count it lands between two cans only because of x', () => {
    expect(landing(full, canLayout(3, 0))).toEqual({ kind: 'hit', index: 1 })
    // Four cans: the middle is a gap. The same throw a little to the side hits B or C.
    const four = canLayout(4, 0)
    const side = (dx: number) => landing(throwFromPull({ x: dx, y: MAX_PULL })!, four)
    expect(side(-25)).toEqual({ kind: 'hit', index: 2 })
    expect(side(25)).toEqual({ kind: 'hit', index: 1 })
  })
})
