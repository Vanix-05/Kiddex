import { describe, expect, it } from 'vitest'
import {
  askQuestion,
  closeGap,
  layoutOf,
  MIN_EMPTIES,
  newFlight,
  ready,
  RIGHT_POINTS,
  step,
  steerTo,
  STEP,
  type Flight,
  type FlightEvent,
  type Layout,
  wallGaps,
} from './flight'

const LAPTOP = layoutOf(1930, 900, false, 270)
const PHONE = layoutOf(900, 420, true, 130)

/** A careful player: flaps whenever it sinks below the next gap (or the answer it wants). */
function fly(f: Flight, L: Layout, seconds: number, want = -1, stop?: (e: FlightEvent) => boolean): { f: Flight; events: FlightEvent[] } {
  const events: FlightEvent[] = []
  for (let t = 0; t < seconds; t += STEP) {
    const next = f.columns.filter((c) => !c.open && c.x + L.wd > L.bx - L.r && !(c.kind === 'wall' && c.passed)).sort((a, b) => a.x - b.x)[0]
    let aim = (L.top + L.sea) / 2
    if (next?.kind === 'wall') aim = next.gaps[Math.max(0, want)]
    else if (next?.gaps.length) aim = next.gaps[0]
    const flap = f.y > aim + 16 * L.k && f.vy > 0
    f = step(f, { flap }, L)
    events.push(...f.events)
    if (stop && f.events.some(stop)) break
  }
  return { f, events }
}

function start(L: Layout, choices = 4, right = 1, tap = true): Flight {
  const f = askQuestion(newFlight(L, { seed: 7 }), L, choices, right)
  return tap ? step(f, { flap: true }, L) : f
}

describe('Flappy Buddy flight', () => {
  it('lays out more room between columns, and more before the answer wall', () => {
    for (const L of [LAPTOP, PHONE, layoutOf(1440, 900, false, 270)]) {
      expect(L.spacing).toBeGreaterThanOrEqual(210 * L.k)
      expect(L.wallSpacing).toBeGreaterThan(L.spacing * 1.5)
      expect(L.emptyGap).toBeGreaterThan(L.r * 2 + (L.flap * L.flap) / (2 * L.gravity))
      // An answer gap leaves room for one flap and a half (fair, not twitchy).
      const rise = (L.flap * L.flap) / (2 * L.gravity)
      expect(wallGaps(L, 4).gapH - 2 * L.r).toBeGreaterThan(rise * 1.5)
      // At least 5 columns across the play area.
      expect((L.R - L.L) / L.spacing).toBeGreaterThanOrEqual(5)
    }
  })

  it('waits for the first tap before anything moves', () => {
    let f = start(LAPTOP, 4, 1, false)
    const x = f.columns[0].x
    for (let i = 0; i < 600; i++) f = step(f, { flap: false }, LAPTOP)
    expect(f.columns[0].x).toBe(x)
    expect(f.autopilot).toBe(true)
    f = step(f, { flap: true }, LAPTOP)
    for (let i = 0; i < 60; i++) f = step(f, { flap: false }, LAPTOP)
    expect(f.columns[0].x).toBeLessThan(x)
    expect(f.autopilot).toBe(false)
  })

  it('falls without taps and rises after a flap', () => {
    let f = start(LAPTOP)
    f = { ...f, autopilot: false, vy: 0 }
    const y0 = f.y
    for (let i = 0; i < 30; i++) f = step(f, { flap: false }, LAPTOP)
    expect(f.y).toBeGreaterThan(y0)
    const y1 = f.y
    f = step(f, { flap: true }, LAPTOP)
    for (let i = 0; i < 20; i++) f = step(f, { flap: false }, LAPTOP)
    expect(f.y).toBeLessThan(y1)
  })

  it('keeps empty columns coming until Ready, then the wall after at least 5 empties', () => {
    let f = start(LAPTOP, 4, 1, false)
    expect(f.columns.length).toBeGreaterThan(0)
    expect(f.columns.every((c) => c.kind === 'empty' && c.grow === 0)).toBe(true)
    // 40 seconds without Ready: no wall.
    let r = fly(f, LAPTOP, 40)
    expect(r.f.columns.some((c) => c.kind === 'wall')).toBe(false)
    expect(r.events.some((e) => e.kind === 'wall')).toBe(false)
    // Ready right away on a new question: still at least MIN_EMPTIES first.
    f = ready(start(LAPTOP))
    r = fly(f, LAPTOP, 60, 1, (e) => e.kind === 'wall')
    expect(r.f.phase).toBe('wall')
    expect(r.f.spawned).toBeGreaterThanOrEqual(MIN_EMPTIES)
    const wall = r.f.columns.find((c) => c.kind === 'wall')!
    const before = Math.max(...r.f.columns.filter((c) => c.kind === 'empty').map((c) => c.x))
    expect(wall.x - before).toBeCloseTo(LAPTOP.wallSpacing, 0)
    expect(wall.gaps).toHaveLength(4)
  })

  it('answers when flying through a gap: right flies on, wrong ends at a dead end', () => {
    for (const L of [LAPTOP, PHONE]) {
      let r = fly(ready(start(L, 4, 1)), L, 90, 1, (e) => e.kind === 'choose')
      const chose = r.events.find((e) => e.kind === 'choose')
      expect(chose).toEqual({ kind: 'choose', index: 1, right: true })
      expect(r.f.columns.some((c) => c.kind === 'gate')).toBe(false)
      const pts = r.f.points
      r = fly(r.f, L, 3)
      expect(r.f.points).toBe(pts)
      expect(r.f.phase).toBe('after')

      r = fly(ready(start(L, 4, 1)), L, 90, 2, (e) => e.kind === 'choose')
      expect(r.events.find((e) => e.kind === 'choose')).toEqual({ kind: 'choose', index: 2, right: false })
      expect(r.f.columns.some((c) => c.kind === 'gate')).toBe(true)
      r = fly(r.f, L, 4, 2, (e) => e.kind === 'stuck')
      expect(r.f.phase).toBe('stuck')
      r = fly(r.f, L, 1)
      expect(Math.abs(r.f.speed)).toBeLessThan(1)
      // The next question: the gate lifts away and the world flies on.
      let f = askQuestion(r.f, L, 4, 0)
      expect(f.columns.find((c) => c.kind === 'gate')!.open).toBe(true)
      f = fly(f, L, 3).f
      expect(f.speed).toBeGreaterThan(L.speed * 0.5)
      expect(f.columns.some((c) => c.kind === 'gate')).toBe(false)
    }
  })

  it('gives the right answer points once', () => {
    const r = fly(ready(start(LAPTOP, 3, 0)), LAPTOP, 90, 0, (e) => e.kind === 'choose')
    const picked = r.events.filter((e) => e.kind === 'pick').length
    expect(r.f.points).toBeGreaterThanOrEqual(RIGHT_POINTS + picked * 10)
    expect(r.f.columns.find((c) => c.kind === 'wall')!.gaps).toHaveLength(3)
  })

  it('a bump costs one heart (then a safe time), never an answer', () => {
    let f = start(LAPTOP)
    f = { ...f, autopilot: false }
    // Fly straight along the top: the first column's upper pole is in the way.
    const events: FlightEvent[] = []
    for (let t = 0; t < 8 && !f.events.some((e) => e.kind === 'bonk'); t += STEP) {
      f = step(f, { flap: f.vy > 0 && f.y > LAPTOP.top + 30 }, LAPTOP)
      events.push(...f.events)
    }
    expect(f.hearts).toBe(2)
    expect(f.safe).toBeGreaterThan(1)
    // Still touching during the safe time: no second heart.
    for (let i = 0; i < 60; i++) {
      f = step(f, { flap: f.vy > 0 && f.y > LAPTOP.top + 30 }, LAPTOP)
      events.push(...f.events)
    }
    expect(f.hearts).toBe(2)
    expect(events.some((e) => e.kind === 'choose')).toBe(false)
  })

  it('touching the sea costs a heart and bounces the buddy up', () => {
    let f = { ...start(PHONE), autopilot: false, y: PHONE.sea - PHONE.r - 1, vy: 200 }
    f = step(f, { flap: false }, PHONE)
    expect(f.events.some((e) => e.kind === 'splash')).toBe(true)
    expect(f.hearts).toBe(2)
    expect(f.vy).toBeLessThan(0)
  })

  it('out of hearts: the hearts come back and a few points go', () => {
    let f = { ...start(PHONE), autopilot: false, hearts: 1, points: 100, y: PHONE.sea - PHONE.r - 1, vy: 200 }
    f = step(f, { flap: false }, PHONE)
    expect(f.events.map((e) => e.kind)).toContain('wiped')
    expect(f.hearts).toBe(3)
    expect(f.points).toBe(70)
  })

  it('Buddy Help closes a wrong gap; keys 1–4 fly to an open gap', () => {
    let f = closeGap(ready(start(LAPTOP, 4, 1)), 3)
    expect(steerTo(f, 3)).toBe(f)
    f = steerTo(f, 1)
    expect(f.steer).toBe(1)
    const r = fly(f, LAPTOP, 90, 1, (e) => e.kind === 'choose')
    expect(r.f.columns.find((c) => c.kind === 'wall')!.closed).toBe(3)
    expect(r.events.find((e) => e.kind === 'choose')).toEqual({ kind: 'choose', index: 1, right: true })
  })

  it('collects stars in the gaps', () => {
    const r = fly(start(LAPTOP), LAPTOP, 20)
    expect(r.events.filter((e) => e.kind === 'pick').length).toBeGreaterThanOrEqual(3)
    expect(r.f.hearts).toBe(3)
  })
})
