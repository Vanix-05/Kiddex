import { describe, expect, it } from 'vitest'
import { BALL_R, bump, fastForward, kick, MAX_SPEED, moving, putAwayBall, restingBall, step, type BallState } from './ball'
import { BALL_HOME, BALL_PUT_AWAY, isFree, PLAY_CORNER, RD, RW, SOLIDS, ZONES } from './room'

const ballAt = (x: number, y: number): BallState => ({ x, y, z: 0, vx: 0, vy: 0, vz: 0, rolled: 0 })
const roll = (b: BallState, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) step(b)
}

describe('the sipa ball', () => {
  it('waits on the floor in the middle of the play circle, and goes in its basket when put away', () => {
    const b = restingBall()
    expect([b.x, b.y]).toEqual([PLAY_CORNER.x, PLAY_CORNER.y])
    expect(moving(b)).toBe(false)
    expect(isFree(BALL_HOME.x, BALL_HOME.y)).toBe(true)
    const away = putAwayBall()
    expect([away.x, away.y]).toEqual([BALL_PUT_AWAY.x, BALL_PUT_AWAY.y])
  })

  it('a kick sends it away from the kicker, no faster than the top speed', () => {
    const b = ballAt(12, 7)
    kick(b, 11, 7)
    expect(b.vx).toBeGreaterThan(0)
    expect(Math.abs(b.vy)).toBeLessThan(1e-9)
    expect(Math.hypot(b.vx, b.vy)).toBeLessThanOrEqual(MAX_SPEED)
    expect(b.vz).toBeGreaterThan(0)
  })

  it('slows down and stops by itself', () => {
    const b = ballAt(12, 7)
    kick(b, 12, 6)
    roll(b, 12)
    expect(b.vx).toBe(0)
    expect(b.vy).toBe(0)
    expect(b.z).toBe(0)
  })

  it('never leaves the room and never ends inside furniture', () => {
    for (const [fx, fy] of [
      [11, 7],
      [13, 7],
      [12, 6],
      [12, 8],
      [11, 6],
      [13, 8],
    ]) {
      const b = ballAt(12, 7)
      kick(b, fx, fy)
      for (let i = 0; i < 60 * 10; i++) {
        step(b)
        expect(b.x).toBeGreaterThan(0)
        expect(b.y).toBeGreaterThan(0)
        expect(b.x).toBeLessThan(RW)
        expect(b.y).toBeLessThan(RD)
      }
      for (const r of SOLIDS) {
        const inside = b.x > r.x0 + 0.01 && b.x < r.x1 - 0.01 && b.y > r.y0 + 0.01 && b.y < r.y1 - 0.01
        expect(inside).toBe(false)
      }
    }
  })

  it('walking into it pushes it along; walking away does not', () => {
    const b = ballAt(10, 7)
    expect(bump(b, 10 - 0.3, 7, 0.3, 3, 0)).toBe(true)
    expect(b.vx).toBeGreaterThan(3)
    const c = ballAt(10, 7)
    expect(bump(c, 10 - 0.3, 7, 0.3, -3, 0)).toBe(false)
    expect(c.vx).toBe(0)
    expect(c.x).toBe(10)
    // Walking into a ball that waits on the floor starts it rolling (no button needed).
    const d = restingBall()
    expect(bump(d, d.x - 0.4, d.y, 0.3, 3.4, 0)).toBe(true)
    roll(d, 0.5)
    expect(d.x).toBeGreaterThan(BALL_HOME.x + 0.5)
    // Far away: no touch.
    expect(bump(ballAt(10, 7), 5, 7, 0.3, 3, 0)).toBe(false)
  })

  it('the same kick rolls the same way on every screen (fast forward = step by step)', () => {
    const a = ballAt(8, 5)
    const b = ballAt(8, 5)
    kick(a, 7.5, 4.6)
    kick(b, 7.5, 4.6)
    roll(a, 1.5)
    fastForward(b, 1.5)
    expect(b.x).toBeCloseTo(a.x, 2)
    expect(b.y).toBeCloseTo(a.y, 2)
  })

  it('the Play Corner is open floor, the basket is by the railing, and its zone spot is free', () => {
    expect(isFree(PLAY_CORNER.x, PLAY_CORNER.y)).toBe(true)
    expect(isFree(BALL_PUT_AWAY.x, BALL_PUT_AWAY.y)).toBe(false)
    expect(isFree(ZONES.match.spot.x, ZONES.match.spot.y)).toBe(true)
    expect(BALL_R).toBeGreaterThan(0)
  })
})
