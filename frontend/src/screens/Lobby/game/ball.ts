/**
 * The sipa ball in the Play Corner: how it rolls, slows down and bounces. Pure
 * (no drawing), in floor tiles, so every screen in the section moves the ball
 * the same way from the same kick.
 */
import { BALL_HOME, BALL_PUT_AWAY, RD, RW, SOLIDS, STAGE, type Rect } from './room'

/** The ball's radius in tiles. */
export const BALL_R = 0.24
/** Friction: speed left after one second. */
const KEEP_PER_S = 0.32
/** How much speed a bounce keeps. */
const BOUNCE = 0.62
/** Slower than this (tiles/s), the ball stops. */
const STOP = 0.08
/** Gravity for a lifted kick, px/s². */
const GRAVITY = 900
/** Hard kick speed (tiles/s) and how high it lifts (px/s up). */
export const KICK_SPEED = 7.5
const KICK_LIFT = 260
/** Walking into the ball pushes it at the walker's speed times this. */
const BUMP = 1.35
/** Fastest the ball may go (tiles/s), so a bad message can't fling it. */
export const MAX_SPEED = 9
/** Fixed physics step (s): the same on every screen. */
export const STEP = 1 / 60

export interface BallState {
  x: number
  y: number
  /** Height above the floor, px (a hard kick lifts it a little). */
  z: number
  vx: number
  vy: number
  vz: number
  /** Spin, for drawing only: how far it has rolled (tiles). */
  rolled: number
}

/** Waiting on the floor in the middle of the play circle (a fresh room). */
export const restingBall = (): BallState => ({ x: BALL_HOME.x, y: BALL_HOME.y, z: 0, vx: 0, vy: 0, vz: 0, rolled: 0 })

/** In its basket (the Teacher's switch is off). */
export const putAwayBall = (): BallState => ({ x: BALL_PUT_AWAY.x, y: BALL_PUT_AWAY.y, z: 0, vx: 0, vy: 0, vz: 0, rolled: 0 })

/** Things the ball bounces off: the furniture (the basket too), the stage's edge. */
const BLOCKS: readonly Rect[] = [...SOLIDS, STAGE]

/** Is the ball moving (rolling or in the air)? */
export const moving = (b: BallState) => b.vx !== 0 || b.vy !== 0 || b.z > 0.5

/** Gives the ball a speed, capped. */
function launch(b: BallState, vx: number, vy: number, lift: number) {
  const speed = Math.hypot(vx, vy)
  const k = speed > MAX_SPEED ? MAX_SPEED / speed : 1
  b.vx = vx * k
  b.vy = vy * k
  if (lift > 0) b.vz = lift
}

/** A kick from someone standing at (fromX, fromY): the ball flies away from them. */
export function kick(b: BallState, fromX: number, fromY: number) {
  let dx = b.x - fromX
  let dy = b.y - fromY
  const d = Math.hypot(dx, dy) || 1
  dx /= d
  dy /= d
  launch(b, dx * KICK_SPEED, dy * KICK_SPEED, KICK_LIFT)
}

/**
 * Someone walked into the ball: push it out of them and roll it along at their
 * speed. `r` is the walker's radius. Returns true if it pushed the ball.
 */
export function bump(b: BallState, x: number, y: number, r: number, vx: number, vy: number): boolean {
  if (b.z > 30) return false
  const dx = b.x - x
  const dy = b.y - y
  const d = Math.hypot(dx, dy)
  const min = r + BALL_R
  if (d >= min || d === 0) return false
  const nx = dx / d
  const ny = dy / d
  // Only the part of the walk that goes into the ball pushes it. A kid standing
  // still (or walking away) lets it roll past: only pushes change the ball, and
  // every push is sent, so all screens keep the same ball.
  const push = Math.max(0, vx * nx + vy * ny)
  if (push * BUMP <= Math.hypot(b.vx, b.vy)) return false
  b.x = x + nx * min
  b.y = y + ny * min
  launch(b, nx * push * BUMP, ny * push * BUMP, 0)
  return true
}

/** One fixed step. */
export function step(b: BallState, dt = STEP) {
  // Up in the air, then down with a small bounce.
  if (b.z > 0 || b.vz !== 0) {
    b.vz -= GRAVITY * dt
    b.z += b.vz * dt
    if (b.z <= 0) {
      b.z = 0
      b.vz = b.vz < -120 ? -b.vz * 0.4 : 0
    }
  }
  if (b.vx === 0 && b.vy === 0) return
  const keep = Math.pow(KEEP_PER_S, dt)
  b.vx *= keep
  b.vy *= keep
  if (Math.hypot(b.vx, b.vy) < STOP && b.z === 0) {
    b.vx = 0
    b.vy = 0
    return
  }
  const nx = b.x + b.vx * dt
  const ny = b.y + b.vy * dt
  b.rolled += Math.hypot(nx - b.x, ny - b.y)
  b.x = nx
  b.y = ny
  // The walls and the railing.
  const lo = BALL_R + 0.05
  if (b.x < lo) bounceX(b, lo)
  else if (b.x > RW - lo) bounceX(b, RW - lo)
  if (b.y < lo) bounceY(b, lo)
  else if (b.y > RD - lo) bounceY(b, RD - lo)
  // Furniture: push out along the shallow side and bounce.
  for (const r of BLOCKS) {
    const cx = Math.max(r.x0, Math.min(b.x, r.x1))
    const cy = Math.max(r.y0, Math.min(b.y, r.y1))
    const dx = b.x - cx
    const dy = b.y - cy
    const d2 = dx * dx + dy * dy
    if (d2 >= BALL_R * BALL_R) continue
    if (d2 === 0) {
      // Centre inside: out the nearest side.
      const out = [b.x - r.x0, r.x1 - b.x, b.y - r.y0, r.y1 - b.y]
      const i = out.indexOf(Math.min(...out))
      if (i === 0) bounceX(b, r.x0 - BALL_R)
      else if (i === 1) bounceX(b, r.x1 + BALL_R)
      else if (i === 2) bounceY(b, r.y0 - BALL_R)
      else bounceY(b, r.y1 + BALL_R)
      continue
    }
    const d = Math.sqrt(d2)
    const ux = dx / d
    const uy = dy / d
    b.x = cx + ux * BALL_R
    b.y = cy + uy * BALL_R
    const vn = b.vx * ux + b.vy * uy
    if (vn < 0) {
      b.vx -= (1 + BOUNCE) * vn * ux
      b.vy -= (1 + BOUNCE) * vn * uy
    }
  }
}

function bounceX(b: BallState, x: number) {
  b.x = x
  b.vx = -b.vx * BOUNCE
}
function bounceY(b: BallState, y: number) {
  b.y = y
  b.vy = -b.vy * BOUNCE
}

/** Runs the ball forward `seconds` (someone opened the Lobby after a kick). */
export function fastForward(b: BallState, seconds: number) {
  const steps = Math.min(Math.round(seconds / STEP), 60 * 20)
  for (let i = 0; i < steps && moving(b); i++) step(b)
}
