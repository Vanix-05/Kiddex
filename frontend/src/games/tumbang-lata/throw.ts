// Tumbang Lata's throw, as pure functions. Everything is in the play area's
// design px (its SVG viewBox is 796x420): the cans stand on a plank, the
// tsinelas rests below them, and the Student pulls it back like a slingshot.
//
// The kid faces the cans, so the throw is a lob seen from behind: it flies for a
// fixed time, and where it comes down is where it lands. Pull further back to
// throw further (higher on the screen); pull left to throw right.
import type { LongLevel } from '../longText'

/** The play area's SVG viewBox. */
export const VIEW = { w: 796, h: 420 } as const
/** The top of the plank the cans stand on. */
export const PLANK_Y = 232
/** A can's usual size (long answers make it wider, see canLayout). */
export const CAN_W = 112
export const CAN_H = 150
/** The middle of the plank: the cans are centered on it. */
export const CENTER_X = 400
/** Where the tsinelas rests, ready to throw. */
export const ORIGIN = { x: CENTER_X, y: 336 } as const

/** A pull shorter than this cancels: no throw. */
export const MIN_PULL = 20
/** Pulling further than this throws no harder. */
export const MAX_PULL = 165
/**
 * Throw speed (px/s) per px of pull. A full pull straight back lands on the
 * cans (near the top of a usual can), never over them: "pull all the way back"
 * always reaches, and the skill is aiming left and right.
 */
export const POWER = 6.15
export const MAX_SPEED = MAX_PULL * POWER
/** Seconds in the air. */
export const FLIGHT_S = 0.9
/** px/s²: pulls the arc down, so the throw is a lob. */
export const GRAVITY = 1600
/** Forgiving hits: a landing within the can's width plus 12% on each side counts. */
export const HIT_MARGIN = 0.12
/** After this many whiffs on one question, the aim snaps to the nearest can. */
export const AUTO_AIM_AFTER = 2

export interface Point {
  x: number
  y: number
}

/** A throw: the tsinelas's speed when it leaves the Student's hand (px/s; up is negative y). */
export interface Throw {
  vx: number
  vy: number
}

/** One can on the plank: its center x, width and height. `out`: Buddy Help knocked it away (it can't be hit). */
export interface CanSpot {
  index: number
  x: number
  w: number
  h: number
  out?: boolean
}

export type Landing = { kind: 'hit'; index: number } | { kind: 'whiff' }

/**
 * The throw for a pull (the pointer minus ORIGIN): the opposite way, faster the
 * further it is pulled, never faster than MAX_SPEED. Null when the pull is
 * shorter than MIN_PULL (let go without really pulling: no throw).
 */
export function throwFromPull(pull: Point): Throw | null {
  const length = Math.hypot(pull.x, pull.y)
  if (length < MIN_PULL) return null
  const scale = Math.min(length, MAX_PULL) / length
  return { vx: -pull.x * scale * POWER, vy: -pull.y * scale * POWER }
}

/** The pull, shortened to MAX_PULL (where the tsinelas is drawn while pulled back). */
export function clampPull(pull: Point): Point {
  const length = Math.hypot(pull.x, pull.y)
  if (length <= MAX_PULL) return pull
  return { x: (pull.x / length) * MAX_PULL, y: (pull.y / length) * MAX_PULL }
}

/** Where the tsinelas is `s` seconds after the throw. */
export function pointAt(t: Throw, s: number): Point {
  return { x: ORIGIN.x + t.vx * s, y: ORIGIN.y + t.vy * s + 0.5 * GRAVITY * s * s }
}

/** Where it comes down. */
export const landingPoint = (t: Throw): Point => pointAt(t, FLIGHT_S)

/** The arc from the hand to the landing, as `steps + 1` points (the aim line and the flight). */
export function arcPoints(t: Throw, steps = 24): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => pointAt(t, (FLIGHT_S * i) / steps))
}

/** The throw that lands exactly on `target` (the keyboard and auto-aim use it). */
export function throwAt(target: Point): Throw {
  return {
    vx: (target.x - ORIGIN.x) / FLIGHT_S,
    vy: (target.y - ORIGIN.y - 0.5 * GRAVITY * FLIGHT_S * FLIGHT_S) / FLIGHT_S,
  }
}

/** The middle of a can's label: where an aimed throw goes. */
export const canTarget = (can: CanSpot): Point => ({ x: can.x, y: PLANK_Y - can.h * 0.55 })

/** Does a landing point count for this can (its width plus HIT_MARGIN each side; a little above the lid too)? */
function inReach(p: Point, can: CanSpot): boolean {
  const halfW = can.w / 2 + can.w * HIT_MARGIN
  const top = PLANK_Y - can.h - can.h * HIT_MARGIN
  return Math.abs(p.x - can.x) <= halfW && p.y >= top && p.y <= PLANK_Y
}

/**
 * Where the throw lands: on a can (the nearest one in reach), or a whiff. A can
 * Buddy Help knocked away can't be hit: landing on it is a whiff.
 */
export function landing(t: Throw, cans: readonly CanSpot[]): Landing {
  const p = landingPoint(t)
  const hit = cans.filter((c) => inReach(p, c)).sort((a, b) => Math.abs(p.x - a.x) - Math.abs(p.x - b.x))[0]
  return hit && !hit.out ? { kind: 'hit', index: hit.index } : { kind: 'whiff' }
}

/** The can (not knocked away) whose center is nearest to where the throw lands. */
export function nearestCan(t: Throw, cans: readonly CanSpot[]): CanSpot | undefined {
  const p = landingPoint(t)
  const target = (c: CanSpot) => canTarget(c)
  return cans
    .filter((c) => !c.out)
    .sort((a, b) => Math.hypot(p.x - target(a).x, p.y - target(a).y) - Math.hypot(p.x - target(b).x, p.y - target(b).y))[0]
}

/**
 * Auto-aim: after AUTO_AIM_AFTER whiffs on the same question, the throw snaps
 * to the nearest can (the aim line shows it before letting go). Otherwise the
 * throw as it is.
 */
export function autoAim(t: Throw, cans: readonly CanSpot[], whiffs: number): Throw {
  if (whiffs < AUTO_AIM_AFTER) return t
  const can = nearestCan(t, cans)
  return can ? throwAt(canTarget(can)) : t
}

/** Can sizes by answer length: long answers make every can wider and the gaps smaller. */
const SIZES: Record<LongLevel, { w: number; gap: number }> = {
  0: { w: CAN_W, gap: 56 },
  1: { w: 160, gap: 28 },
  2: { w: 170, gap: 18 },
}

/**
 * The cans on the plank: 4 at x = 148, 316, 484, 652 as usual; 2 or 3 are
 * centered. `h`: the cans' height (taller only when very long answers need it).
 */
export function canLayout(count: number, long: LongLevel, h = CAN_H): CanSpot[] {
  const { w, gap } = SIZES[long]
  const step = w + gap
  return Array.from({ length: count }, (_, index) => ({ index, x: CENTER_X + (index - (count - 1) / 2) * step, w, h }))
}
