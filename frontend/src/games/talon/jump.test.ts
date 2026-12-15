import { describe, expect, it } from 'vitest'
import { arcAt, arcTo, chargeAt, chargeFor, CHARGE_MS, GROUND_Y, landingFor, PAD_W, padGap, padLayout, padUnder, reachX, squashFor, START } from './jump'

describe('Talon jump', () => {
  it('lays out 2 to 4 platforms, each further and higher', () => {
    for (const n of [2, 3, 4]) {
      const pads = padLayout(n)
      expect(pads).toHaveLength(n)
      for (let i = 1; i < n; i++) {
        expect(pads[i].x).toBeGreaterThan(pads[i - 1].x)
        expect(pads[i].y).toBeLessThan(pads[i - 1].y)
      }
    }
  })

  it('charge swings 0 → 1 → 0 with no end (no timer)', () => {
    expect(chargeAt(0)).toBe(0)
    expect(chargeAt(CHARGE_MS / 2)).toBeCloseTo(0.5)
    expect(chargeAt(CHARGE_MS)).toBeCloseTo(1)
    expect(chargeAt(CHARGE_MS * 1.5)).toBeCloseTo(0.5)
    expect(chargeAt(CHARGE_MS * 2)).toBeCloseTo(0)
    expect(chargeAt(CHARGE_MS * 40.25)).toBeCloseTo(0.25)
  })

  it('every platform can be reached, and its middle is a sure landing (any width)', () => {
    for (const width of [796, 900, 1000]) {
      const pads = padLayout(4, [], width)
      for (const p of pads) {
        const l = landingFor(reachX(chargeFor(p.x, width), width), pads, width)
        expect(l.kind).toBe('pad')
        if (l.kind === 'pad') expect(l.index).toBe(p.index)
        expect(l.at.x).toBeCloseTo(p.x)
      }
      // A full charge goes past the last platform (a miss), never off the board.
      const far = landingFor(reachX(1, width), pads, width)
      expect(far.kind).toBe('miss')
      expect(far.at.x).toBeLessThanOrEqual(width - 40)
    }
  })

  it('wider play areas spread the platforms (wider signs)', () => {
    expect(padGap(4, 1000)).toBeGreaterThan(padGap(4, 796))
    expect(padGap(4)).toBeGreaterThan(PAD_W + 20)
  })

  it('short, long and between platforms are free misses in the leaves', () => {
    const pads = padLayout(4)
    expect(landingFor(reachX(0), pads).kind).toBe('miss')
    expect(landingFor(reachX(1), pads).kind).toBe('miss')
    const gap = (pads[0].x + pads[1].x) / 2
    expect(landingFor(gap, pads)).toMatchObject({ kind: 'miss', at: { y: GROUND_Y } })
  })

  it('a platform closed by Buddy Help is never an answer', () => {
    const pads = padLayout(4, [1])
    expect(landingFor(pads[1].x, pads).kind).toBe('closed')
    expect(padUnder(pads[1].x, pads)).toBeNull()
    expect(padUnder(pads[2].x, pads)?.index).toBe(2)
  })

  it('the arc starts and ends where it should, goes over the top and is smooth', () => {
    for (const p of padLayout(4)) {
      const arc = arcTo(START, p)
      expect(arcAt(arc, 0)).toMatchObject({ x: START.x, y: START.y })
      const end = arcAt(arc, arc.ms)
      expect(end.x).toBeCloseTo(p.x)
      expect(end.y).toBeCloseTo(p.y)
      expect(end.done).toBe(true)
      expect(arc.apexY).toBeLessThan(Math.min(START.y, p.y))
      // No jumps between frames (60 fps): never more than 20 design px a frame.
      let last = arcAt(arc, 0)
      for (let t = 16; t <= arc.ms; t += 16) {
        const now = arcAt(arc, t)
        expect(Math.hypot(now.x - last.x, now.y - last.y)).toBeLessThan(20)
        last = now
      }
      expect(arc.ms).toBeGreaterThan(450)
      expect(arc.ms).toBeLessThan(1100)
    }
  })

  it('squash keeps the volume and springs back to normal', () => {
    for (const phase of ['charge', 'fly', 'land'] as const) {
      for (const a of [0, 0.3, 0.7, 1]) {
        const { sx, sy } = squashFor(phase, a)
        expect(sx * sx * sy).toBeCloseTo(1)
      }
    }
    expect(squashFor('charge', 1).sy).toBeLessThan(0.8)
    expect(squashFor('land', 0).sy).toBeLessThan(0.8)
    expect(squashFor('land', 1).sy).toBeCloseTo(1, 1)
  })
})
