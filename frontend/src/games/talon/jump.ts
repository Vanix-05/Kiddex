/**
 * Talon's jump, as pure functions (no React, no DOM), in the board's design
 * units (an SVG viewBox VIEW.w x VIEW.h, y down).
 *
 * - The buddy stands on a stump on the left. Two to four bamboo platforms
 *   (one per answer, A nearest and lowest) rise to the right.
 * - Hold to charge: the charge swings 0 → 1 → 0 → … while held (no timer),
 *   and a dot shows where the buddy would land. Let go to jump.
 * - Landing on a platform answers with it. Landing anywhere else (short, long,
 *   between two platforms, or on the platform the buddy closed with Buddy Help)
 *   is a free miss: the buddy drops into the leaves and tries again.
 */

export const VIEW = { w: 796, h: 400 } as const
/** The widest the play area gets (sideways phones are wider than 796x400: the platforms spread out, so the signs get wider). */
export const MAX_W = 1000
/** Where the buddy stands on the stump (its feet). */
export const START = { x: 92, y: 318 } as const
/** The leaves at the bottom: a missed jump lands here. */
export const GROUND_Y = 384
/** A platform's top is this wide; feet anywhere on it count. */
export const PAD_W = 124
/** The charge swings from 0 to 1 in this long (then back): slow enough for small hands. */
export const CHARGE_MS = 1700
/** The nearest the buddy can land (the charge maps from here to just past the right edge). */
export const REACH_MIN = 140

export interface Point {
  x: number
  y: number
}

export interface Pad extends Point {
  /** The answer's place in the question's choices. */
  index: number
  /** Closed by Buddy Help: can't be landed on. */
  closed: boolean
}

/** First and last platform tops (A low and near, the last one high and far, `LAST_IN` from the right edge). */
const FIRST = { x: 236, y: 296 }
const LAST_IN = 110
const LAST_Y = 172

/** How far apart the platforms are, for `n` answers in a play area `width` wide. */
export const padGap = (n: number, width: number = VIEW.w) => (n > 1 ? (width - LAST_IN - FIRST.x) / (n - 1) : 0)

/** The platforms for `n` answers, spread evenly from FIRST to the last one. `closed` = the index Buddy Help closed. */
export function padLayout(n: number, closed: readonly number[] = [], width: number = VIEW.w): Pad[] {
  const count = Math.max(1, Math.min(4, n))
  const lastX = width - LAST_IN
  return Array.from({ length: count }, (_, i) => {
    const t = count === 1 ? 0.5 : i / (count - 1)
    return { index: i, x: FIRST.x + (lastX - FIRST.x) * t, y: FIRST.y + (LAST_Y - FIRST.y) * t, closed: closed.includes(i) }
  })
}

/** How full the charge is after holding `ms`: 0 → 1 → 0 → 1 …, linear (a triangle wave). */
export function chargeAt(ms: number): number {
  if (!(ms > 0)) return 0
  const p = (ms / CHARGE_MS) % 2
  return p <= 1 ? p : 2 - p
}

/** The x the buddy lands at for a charge (0 to 1), in a play area `width` wide. */
export const reachX = (charge: number, width: number = VIEW.w) => REACH_MIN + (width + 4 - REACH_MIN) * Math.max(0, Math.min(1, charge))

/** The charge that lands right on the middle of a platform (keyboard and button jumps). */
export const chargeFor = (x: number, width: number = VIEW.w) => Math.max(0, Math.min(1, (x - REACH_MIN) / (width + 4 - REACH_MIN)))

export type Landing =
  /** On an open platform: that answer. */
  | { kind: 'pad'; index: number; at: Point }
  /** On the platform Buddy Help closed: a free miss. */
  | { kind: 'closed'; index: number; at: Point }
  /** Short, long or between platforms: a free miss in the leaves. */
  | { kind: 'miss'; at: Point }

/** Where a jump that reaches `x` ends. */
export function landingFor(x: number, pads: readonly Pad[], width: number = VIEW.w): Landing {
  const pad = pads.find((p) => Math.abs(x - p.x) <= PAD_W / 2)
  if (!pad) return { kind: 'miss', at: { x: Math.max(40, Math.min(width - 40, x)), y: GROUND_Y } }
  return pad.closed ? { kind: 'closed', index: pad.index, at: { x, y: pad.y } } : { kind: 'pad', index: pad.index, at: { x, y: pad.y } }
}

/** The pad the landing dot is on now (for the ring around its sign), or null. */
export const padUnder = (x: number, pads: readonly Pad[]) => pads.find((p) => !p.closed && Math.abs(x - p.x) <= PAD_W / 2) ?? null

/**
 * A jump's arc: a real projectile (x moves at a steady speed, y falls with
 * gravity), from the stump up over the top and down onto `to`. It always
 * clears the higher of the two ends by `lift` or more, so the buddy goes up
 * and over the platform's edge, never through it. `hop` sets that lift
 * (a small one = sliding off a tipped platform).
 */
export interface Arc {
  from: Point
  to: Point
  /** The top of the arc (smallest y). */
  apexY: number
  /** Total flight time (ms). */
  ms: number
}

/** Gravity in design units per ms² (tuned so a jump to the furthest platform takes about 0.85 s). */
const G = 0.0017
/** The highest the buddy's feet go (its head is about 130 above them). */
const APEX_TOP = 116

export function arcTo(from: Point, to: Point, hop?: number): Arc {
  const dist = Math.abs(to.x - from.x)
  const lift = hop ?? 46 + dist * 0.07
  // Never so high that the buddy's head leaves the play area (it stays under the question card).
  const apexY = Math.max(Math.min(from.y, to.y) - lift, Math.min(APEX_TOP, Math.min(from.y, to.y) - 40))
  const up = Math.sqrt((2 * (from.y - apexY)) / G)
  const down = Math.sqrt((2 * (to.y - apexY)) / G)
  return { from, to, apexY, ms: up + down }
}

/** Where the buddy is `ms` into the arc, how fast it's falling (vy, + = down) and its lean (degrees). */
export function arcAt(arc: Arc, ms: number): Point & { vy: number; done: boolean } {
  const t = Math.max(0, Math.min(arc.ms, ms))
  const vy0 = -Math.sqrt(2 * G * (arc.from.y - arc.apexY))
  const y = arc.from.y + vy0 * t + 0.5 * G * t * t
  const x = arc.from.x + ((arc.to.x - arc.from.x) * t) / arc.ms
  return { x, y, vy: vy0 + G * t, done: ms >= arc.ms }
}

/** Dots along the whole arc (the trail, and the path shown instead of the flight with less motion). */
export function arcPoints(arc: Arc, n = 14): Point[] {
  return Array.from({ length: n }, (_, k) => {
    const p = arcAt(arc, (arc.ms * (k + 1)) / (n + 1))
    return { x: p.x, y: p.y }
  })
}

/**
 * Squash and stretch for the buddy (the rigs can't bend their legs, so the
 * whole body squashes). sx * sy stays about 1 so it keeps its volume.
 * - charging: crouches lower the fuller the charge
 * - flying: stretched going up fast, round at the top, stretched again falling
 * - landing: a short squash that springs back
 */
export function squashFor(phase: 'idle' | 'charge' | 'fly' | 'land', amount: number): { sx: number; sy: number } {
  if (phase === 'charge') {
    const sy = 1 - 0.22 * Math.max(0, Math.min(1, amount))
    return { sx: 1 / Math.sqrt(sy), sy }
  }
  if (phase === 'fly') {
    // amount = |vy| / launch speed (0 at the top, about 1 at take-off).
    const sy = 1 + 0.16 * Math.max(0, Math.min(1, amount))
    return { sx: 1 / Math.sqrt(sy), sy }
  }
  if (phase === 'land') {
    // amount = 0 → 1 through the landing: down to 0.74, a small overshoot, then 1.
    const t = Math.max(0, Math.min(1, amount))
    const sy = 1 - 0.26 * Math.exp(-5 * t) * Math.cos(t * Math.PI * 2.2)
    return { sx: 1 / Math.sqrt(sy), sy }
  }
  return { sx: 1, sy: 1 }
}
