import { describe, expect, it } from 'vitest'
import {
  aimYOf,
  asleep,
  blobAngle,
  faceBlob,
  HEARTS,
  inView,
  newPlaza,
  nextPlaza,
  NO_INPUT,
  scored,
  tick,
  wrap,
  WIPED_POINTS,
  type Plaza,
  type PlazaEvent,
  type PlazaInput,
} from './plaza'

const HALF = 55
/** A steady pseudo-random, so the tests always play the same. */
function seeded(seed = 7) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}
const run = (p0: Plaza, s: number, input: PlazaInput | ((p: Plaza) => PlazaInput), random = seeded()) => {
  let p = p0
  const events: PlazaEvent[] = []
  for (let t = 0; t < s; t += 1 / 60) {
    p = tick(p, typeof input === 'function' ? input(p) : input, 1 / 60, HALF, random)
    events.push(...p.events)
  }
  return { p, events }
}
/** Aim straight at a blob (as if the Student moved the crosshair there). */
const aimAt = (p: Plaza, index: number): Plaza => {
  const b = p.blobs[index]
  return { ...p, yaw: blobAngle(b), aimX: 0, aimY: aimYOf(b) }
}

describe('Basaan plaza', () => {
  it('starts with one blob per answer, full water and 3 hearts', () => {
    const p = newPlaza(4, { random: seeded() })
    expect(p.blobs).toHaveLength(4)
    expect(p.water).toBe(1)
    expect(p.hearts).toBe(HEARTS)
    expect(newPlaza(3).blobs).toHaveLength(3)
    expect(newPlaza(2).blobs).toHaveLength(2)
  })

  it('first questions put every blob in front; later ones always keep one in view', () => {
    const easy = newPlaza(4, { easy: true, random: seeded(3) })
    expect(easy.blobs.every((b) => Math.abs(wrap(b.angle)) < 60)).toBe(true)
    for (let seed = 1; seed < 30; seed++) {
      const p = newPlaza(4, { random: seeded(seed) })
      expect(p.blobs.some((b) => Math.abs(wrap(b.angle)) < 40)).toBe(true)
    }
  })

  it('no input: no answer is ever taken (no timer)', () => {
    const { events } = run(newPlaza(4, { random: seeded() }), 60, NO_INPUT)
    expect(events.some((e) => e.kind === 'washed')).toBe(false)
  })

  it('a steady spray washes the blob under the crosshair: that is the answer', () => {
    let p = run(newPlaza(4, { random: seeded() }), 1.5, { ...NO_INPUT, duck: true }).p
    p = aimAt(p, 2)
    const { events } = run(p, 2, (q) => ({ ...NO_INPUT, spray: true, aimDx: 0, turn: 0, ...(q.done ? {} : {}) }))
    expect(events.find((e) => e.kind === 'washed')).toEqual({ kind: 'washed', index: 2 })
  })

  it('a quick splash does not count: the wash meter drains again', () => {
    let p = aimAt(run(newPlaza(4, { random: seeded() }), 1.5, { ...NO_INPUT, duck: true }).p, 1)
    p = run(p, 0.4, { ...NO_INPUT, spray: true }).p
    expect(p.blobs[1].wash).toBeGreaterThan(0.2)
    const after = run(p, 2, { ...NO_INPUT, duck: true })
    expect(after.p.blobs[1].wash).toBe(0)
    expect(after.events.some((e) => e.kind === 'washed')).toBe(false)
  })

  it('spraying uses water; with none left it stops; ducking refills', () => {
    let p = { ...newPlaza(4, { random: seeded() }), water: 0.05 }
    const dry = run(p, 1, { ...NO_INPUT, spray: true })
    expect(dry.p.water).toBe(0)
    expect(dry.p.spraying).toBe(false)
    expect(dry.events.some((e) => e.kind === 'empty')).toBe(true)
    p = run(dry.p, 2, { ...NO_INPUT, duck: true }).p
    expect(p.water).toBe(1)
  })

  it('mud: a warning first, then a splat costs one heart (never an answer); ducking dodges it', () => {
    const p0 = { ...run(newPlaza(4, { random: seeded() }), 1.5, NO_INPUT).p, nextThrow: 0 }
    const hit = run(p0, 3, NO_INPUT)
    const kinds = hit.events.map((e) => e.kind)
    expect(kinds.indexOf('warn')).toBeLessThan(kinds.indexOf('splat'))
    expect(hit.p.hearts).toBe(HEARTS - 1)
    expect(kinds).not.toContain('washed')
    const safe = run(p0, 3, { ...NO_INPUT, duck: true })
    expect(safe.events.some((e) => e.kind === 'dodged')).toBe(true)
    expect(safe.p.hearts).toBe(HEARTS)
  })

  it('only blobs on screen throw (the Student always sees the "!")', () => {
    for (let seed = 1; seed < 20; seed++) {
      const random = seeded(seed)
      let p = { ...run(newPlaza(4, { random }), 1.5, NO_INPUT, random).p, nextThrow: 0 }
      for (let i = 0; i < 60 * 20; i++) {
        p = tick(p, NO_INPUT, 1 / 60, HALF, random)
        const warn = p.events.find((e) => e.kind === 'warn')
        if (warn && warn.kind === 'warn') expect(inView(p, p.blobs[warn.index], HALF)).toBe(true)
      }
    }
  })

  it('no hearts left = wiped out: some points go, the hearts come back', () => {
    const p0 = { ...run(newPlaza(4, { random: seeded() }), 1.5, NO_INPUT).p, nextThrow: 0, hearts: 1, points: 100 }
    const { p, events } = run(p0, 3, NO_INPUT)
    expect(events.some((e) => e.kind === 'wiped')).toBe(true)
    expect(p.hearts).toBe(HEARTS)
    expect(p.points).toBe(100 - WIPED_POINTS)
  })

  it('Buddy Help: the blob that gave up cannot be washed', () => {
    let p = aimAt(run(newPlaza(4, { random: seeded() }), 1.5, { ...NO_INPUT, duck: true }).p, 0)
    p = asleep(p, 0)
    const { events } = run(p, 3, { ...NO_INPUT, spray: true })
    expect(events.some((e) => e.kind === 'washed' && e.index === 0)).toBe(false)
  })

  it('points: a right answer scores, with a bonus when no mud hit this question', () => {
    const p = newPlaza(4)
    expect(scored(p, true).points).toBe(70)
    expect(scored({ ...p, questionSplats: 1 }, true).points).toBe(50)
    expect(scored(p, false).points).toBe(0)
  })

  it('keys 1–4 turn the Student to face that blob', () => {
    const p = faceBlob(newPlaza(4, { random: seeded() }), 3)
    const { p: after } = run(p, 3, NO_INPUT)
    expect(Math.abs(wrap(after.yaw - p.turnTo!))).toBeLessThan(1)
  })

  it('the next question keeps hearts, points and facing', () => {
    const p = { ...newPlaza(4, { yaw: 40 }), hearts: 2, points: 120 }
    const n = nextPlaza(p, 4, false)
    expect(n.hearts).toBe(2)
    expect(n.points).toBe(120)
    expect(n.yaw).toBe(40)
    expect(n.done).toBe(false)
  })
})
