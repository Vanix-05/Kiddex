import { describe, expect, it } from 'vitest'
import { angleTo, HEARTS, layoutOf, NO_INPUT, newCourt, padHalfOf, tick, toStone, WIPED_POINTS, type Court, type CourtEvent, type Layout } from './court'

const steady = () => 0.3
const L = layoutOf(1440, 900, false, 4)

function run(c: Court, L: Layout, seconds: number, input = NO_INPUT, stop?: (e: CourtEvent) => boolean): { c: Court; events: CourtEvent[] } {
  const events: CourtEvent[] = []
  for (let t = 0; t < seconds; t += 1 / 60) {
    c = tick(c, input, 1 / 60, L)
    events.push(...c.events)
    if (stop && c.events.some(stop)) break
  }
  return { c, events }
}

/** A court with no tiles, so the sipa flies straight to the bricks. */
function clear(c: Court): Court {
  return { ...c, tiles: c.tiles.map(() => false) }
}

describe('Sipa court', () => {
  it('lays out 4 bricks inside the walls, tiles below them, the bilao far below', () => {
    expect(L.bricks).toHaveLength(4)
    expect(L.bricks[0].x).toBeGreaterThan(L.left)
    expect(L.bricks[3].x + L.bricks[3].w).toBeLessThan(L.right)
    const tileBottom = Math.max(...L.tiles.map((t) => t.y + t.h))
    expect(L.tiles[0].y).toBeGreaterThan(L.bricks[0].y + L.bricks[0].h)
    expect(L.padY - tileBottom).toBeGreaterThan(380)
    const phone = layoutOf(900, 420, true, 4)
    expect(phone.padY - Math.max(...phone.tiles.map((t) => t.y + t.h))).toBeGreaterThan(140)
    expect(420 - phone.padY).toBeGreaterThanOrEqual(50)
    expect(phone.right).toBeLessThan(628)
  })

  it('waits on the bilao until served (no timer)', () => {
    const { c } = run(newCourt(L, { random: steady }), L, 5)
    expect(c.serving).toBe(true)
    expect(c.y).toBeLessThan(L.padY)
  })

  it('one hit cracks a brick; a second hit on the same brick chooses it', () => {
    let c = clear(newCourt(L, { random: steady }))
    c = tick(c, { ...NO_INPUT, serve: angleTo(L, c, 1) }, 1 / 60, L)
    const first = run(c, L, 3, NO_INPUT, (e) => e.kind === 'crack')
    expect(first.events).toContainEqual({ kind: 'crack', index: 1 })
    expect(first.c.lock).toBe(1)
    expect(first.c.chosen).toBe(-1)
    // Send it straight back to the same brick.
    const again: Court = { ...first.c, x: L.bricks[1].x + L.bricks[1].w / 2, y: L.padY - 200, vx: 0, vy: -L.speed }
    const second = run(again, L, 3, NO_INPUT, (e) => e.kind === 'choose')
    expect(second.events).toContainEqual({ kind: 'choose', index: 1 })
    expect(second.c.chosen).toBe(1)
  })

  it('hitting another answer brick moves the crack (a stray bounce never answers)', () => {
    const c: Court = { ...clear(newCourt(L, { random: steady })), serving: false, lock: 0, x: L.bricks[2].x + L.bricks[2].w / 2, y: L.padY - 200, vx: 0, vy: -L.speed }
    const { c: after, events } = run(c, L, 3, NO_INPUT, (e) => e.kind === 'crack')
    expect(events).toContainEqual({ kind: 'crack', index: 2 })
    expect(after.lock).toBe(2)
    expect(after.chosen).toBe(-1)
  })

  it('a stone brick (Buddy Help) only bounces', () => {
    const c: Court = { ...toStone(clear(newCourt(L, { random: steady })), 3), serving: false, lock: 3, x: L.bricks[3].x + L.bricks[3].w / 2, y: L.padY - 200, vx: 0, vy: -L.speed }
    expect(c.lock).toBe(3)
    const fixed = { ...c, lock: -1 }
    const { c: after, events } = run(fixed, L, 1.2, NO_INPUT, (e) => e.kind === 'stone')
    expect(events).toContainEqual({ kind: 'stone', index: 3 })
    expect(after.lock).toBe(-1)
    expect(after.chosen).toBe(-1)
  })

  it('tiles break for points; the Wide tile widens the bilao', () => {
    const c0 = newCourt(L, { random: () => 0.6 })
    const wide = c0.powers.indexOf('wide')
    const t = L.tiles[wide]
    const c: Court = { ...c0, serving: false, x: t.x + t.w / 2, y: t.y + t.h + 120, vx: 0, vy: -L.speed }
    const { c: after, events } = run(c, L, 1, NO_INPUT, (e) => e.kind === 'tile')
    expect(events).toContainEqual({ kind: 'tile', index: wide, power: 'wide' })
    expect(after.tiles[wide]).toBe(false)
    expect(after.points).toBe(10)
    expect(padHalfOf(L, after)).toBeGreaterThan(L.padHalf)
  })

  it('the bilao bounces the sipa back up; the rim sends it sideways', () => {
    const centre = (L.left + L.right) / 2
    const fall = (off: number): Court => ({ ...newCourt(L, { random: steady }), serving: false, x: centre + off, y: L.padY - 150, vx: 0, vy: L.speed })
    const mid = run(fall(0), L, 1, NO_INPUT, (e) => e.kind === 'bounce').c
    expect(mid.vy).toBeLessThan(0)
    expect(Math.abs(mid.vx)).toBeLessThan(5)
    expect(mid.rally).toBe(1)
    const rim = run(fall(80), L, 1, NO_INPUT, (e) => e.kind === 'bounce').c
    expect(rim.vy).toBeLessThan(0)
    expect(rim.vx).toBeGreaterThan(L.speed * 0.6)
  })

  it('a miss costs a heart and the crack, never an answer; no hearts left = points wash away', () => {
    const c: Court = { ...newCourt(L, { random: steady, carry: { hearts: 1, points: 100, rally: 7, bestRally: 7, misses: 0 } }), serving: false, lock: 2, x: L.left + 40, y: L.padY - 40, vx: 0, vy: L.speed }
    const { c: after, events } = run(c, L, 1.5)
    expect(events.map((e) => e.kind)).toEqual(expect.arrayContaining(['miss', 'wiped']))
    expect(after.serving).toBe(true)
    expect(after.chosen).toBe(-1)
    expect(after.lock).toBe(-1)
    expect(after.hearts).toBe(HEARTS)
    expect(after.points).toBe(100 - WIPED_POINTS)
    expect(after.rally).toBe(0)
    expect(after.bestRally).toBe(7)
  })

  it('never flies almost flat', () => {
    const c: Court = { ...clear(newCourt(L, { random: steady })), serving: false, x: 800, y: 600, vx: L.speed, vy: -5 }
    const after = tick(c, NO_INPUT, 1 / 60, L)
    expect(Math.abs(after.vy)).toBeGreaterThan(Math.hypot(after.vx, after.vy) * 0.3)
  })

  it('keeps hearts and points from the last question', () => {
    const c = newCourt(L, { carry: { hearts: 2, points: 140, rally: 3, bestRally: 9, misses: 1 }, random: steady })
    expect(c.hearts).toBe(2)
    expect(c.points).toBe(140)
    expect(c.tiles.every(Boolean)).toBe(true)
  })
})
