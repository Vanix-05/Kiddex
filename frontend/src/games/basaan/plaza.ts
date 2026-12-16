/**
 * Basaan's fiesta plaza, as pure functions (no React, no DOM).
 *
 * First person: the Student stands in the middle of a round plaza and turns
 * (yaw, in degrees). Each answer is a mud blob holding a sign, standing at an
 * angle around the Student beside a piece of cover (a stall, a barrel…).
 * One question at a time, and there is no timer:
 * - Blobs come out from their cover, sway, and hide again. A blob being
 *   sprayed stays out.
 * - Spraying a blob that is out fills its wash meter; a steady spray (about a
 *   second) washes it, and that blob's sign is the answer. A stray splash
 *   never counts: the meter drains when the spray leaves.
 * - Spraying uses water. Ducking behind the cart refills it.
 * - A blob on screen sometimes winds up ("!") and throws mud. Ducked = safe;
 *   not ducked = a splat: one heart, never an answer. With no hearts left the
 *   Student is "wiped out": some splash points go, the hearts come back.
 * - Buddy Help: one wrong blob gives up (asleep, white flag), it can't be washed.
 * Units: angles in degrees; heights in scene units (the view is 600 tall, y down).
 */

/** Scene units per degree of turning (the plaza is 360 * PPD around). */
export const PPD = 9
/** The horizon and the ground (blobs stand between NEAR_Y far and FAR_Y near…). */
export const HORIZON = 250
const FAR_Y = 320
const NEAR_Y = 500

/** Water per second while spraying, and refilled per second while ducked. */
export const WATER_USE = 0.22
export const WATER_REFILL = 0.6
/** Wash meter per second while hit, and lost per second when the spray leaves. */
export const WASH_RATE = 1 / 1.0
const WASH_FALL = 0.6
/** A throw: the "!" warning (s), then the mud flies (s). */
export const WARN_S = 1.3
export const FLY_S = 0.9
/** Mud on the screen after a splat (s). */
export const SPLAT_S = 1.6
export const HEARTS = 3
/** Splash points. */
export const RIGHT_POINTS = 50
export const CLEAN_BONUS = 20
export const WIPED_POINTS = 30
/** Turning speed (degrees per second) at full stick / key. */
export const TURN_SPEED = 95
/** Crosshair speed (scene units per second) at full stick. */
export const AIM_SPEED = 520
export const AIM_Y = { min: 210, max: 560 } as const

export type CoverKind = 'stall' | 'barrel' | 'crates' | 'cart'

export interface Blob {
  /** Which choice (0 = A). */
  index: number
  /** Where its cover stands. */
  angle: number
  /** 0 = far, 1 = near. */
  depth: number
  cover: CoverKind
  /** Which side of the cover it steps out to (-1 left, 1 right). */
  side: -1 | 1
  /** 0 = hidden behind cover, 1 = fully out (moves smoothly between). */
  out: number
  wantOut: boolean
  /** Seconds until it changes its mind (out / hide). */
  timer: number
  /** Sway phase (s). */
  sway: number
  wash: number
  /** Buddy Help: this one gave up. */
  asleep: boolean
}

export interface Mud {
  from: number
  /** Seconds since the "!" showed (warning, then flying). */
  t: number
}

export type PlazaEvent =
  | { kind: 'washed'; index: number }
  | { kind: 'warn'; index: number }
  | { kind: 'throw'; index: number }
  | { kind: 'splat' }
  | { kind: 'wiped' }
  | { kind: 'dodged' }
  | { kind: 'empty' }

export interface Plaza {
  yaw: number
  /** Crosshair: degrees from the view center, and scene y. */
  aimX: number
  aimY: number
  /** A turn by itself to this angle (keys 1–4, or showing the right answer). */
  turnTo: number | null
  blobs: Blob[]
  water: number
  hearts: number
  points: number
  splats: number
  /** Splats in this question (no splat = a clean bonus). */
  questionSplats: number
  mud: Mud | null
  /** Seconds until the next throw may start. */
  nextThrow: number
  /** Mud on the screen (s left). */
  splat: number
  spraying: boolean
  ducked: boolean
  /** The blob being washed right now (or null). */
  hit: number | null
  /** After an answer nothing moves or throws. */
  done: boolean
  /** Gentle first questions: blobs out longer, fewer and later throws. */
  easy: boolean
  events: PlazaEvent[]
}

export interface PlazaInput {
  /** Turn: -1 left … 1 right (keys, or the crosshair pushing the view edge). */
  turn: number
  /** Crosshair move per second as a share of full speed (stick). */
  aimDx: number
  aimDy: number
  spray: boolean
  duck: boolean
}

export const NO_INPUT: PlazaInput = { turn: 0, aimDx: 0, aimDy: 0, spray: false, duck: false }

/** An angle into -180..180. */
export const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180

/** Blob scene place: its feet (y) and size (scale) from its depth. */
export const blobY = (depth: number) => FAR_Y + (NEAR_Y - FAR_Y) * depth
export const blobScale = (depth: number) => 0.72 + 0.45 * depth

/** How tall each cover is (scene units, unscaled): a blob hides behind it and pops up over it. */
export const COVER_H: Record<CoverKind, number> = { stall: 69, barrel: 100, crates: 72, cart: 104 }
const BLOB_H = 96

/** Where a blob is now (angle): it sways a little while it is up. */
export function blobAngle(b: Blob): number {
  const sway = b.out > 0.95 && !b.asleep ? Math.sin(b.sway * 1.3) * 2.5 * b.side : 0
  return b.angle + sway
}

/**
 * How far a blob's body is moved down from standing (unscaled scene units):
 * hidden = just below its cover's top, up = popped over it (its feet still behind).
 */
export function sinkOf(b: Pick<Blob, 'cover' | 'out'>): number {
  const top = COVER_H[b.cover]
  const hidden = BLOB_H - top + 14
  const up = -(top - 22)
  return hidden + (up - hidden) * b.out
}

const COVERS: CoverKind[] = ['stall', 'barrel', 'crates', 'cart']

/** Spots around the Student for n blobs: first questions all in front, later all around. */
function spots(n: number, yaw: number, easy: boolean, half: number, gap: number, random: () => number): number[] {
  // First questions: side by side in front (a little left of the blaster), at least `gap` apart (long answers spread wider).
  const step = Math.max(gap, half * 0.47)
  const slots = easy ? [-1.5, -0.5, 0.5, 1.5].map((f) => f * step - half * 0.16) : [-130, -78, -26, 26, 78, 130].map((a) => a * Math.max(1, gap / 46))
  const picked: number[] = []
  const pool = [...slots]
  // Later questions: always one in view, so the Student knows what to look for.
  if (!easy) {
    const front = pool.splice(random() < 0.5 ? 2 : 3, 1)[0]
    picked.push(front)
  }
  while (picked.length < n && pool.length > 0) picked.push(pool.splice(Math.floor(random() * pool.length), 1)[0])
  picked.sort((a, b) => a - b)
  return picked.map((s) => wrap(yaw + s + (random() - 0.5) * (easy ? 3 : 8)))
}

export function newPlaza(
  n: number,
  opts: {
    yaw?: number
    easy?: boolean
    half?: number
    /** The nearest a blob may stand (0..1): phones keep blobs back, so the signs clear the buttons. */
    near?: number
    /** The least angle between two blobs (degrees): their signs never overlap. */
    gap?: number
    random?: () => number
    keep?: Pick<Plaza, 'hearts' | 'points' | 'splats' | 'water'>
  } = {},
): Plaza {
  const random = opts.random ?? Math.random
  const yaw = opts.yaw ?? 0
  const easy = !!opts.easy
  const count = Math.max(2, Math.min(4, n))
  const at = spots(count, yaw, easy, opts.half ?? 52, opts.gap ?? 0, random)
  const covers = [...COVERS].sort(() => random() - 0.5)
  const blobs: Blob[] = at.map((angle, index) => ({
    index,
    angle,
    // Neighbors stand at different depths, so their signs never sit side by side.
    depth: ((index % 2 ? 0.6 : 0.12) + random() * 0.3) * (opts.near ?? 1),
    cover: covers[index % covers.length],
    side: random() < 0.5 ? -1 : 1,
    out: 0,
    wantOut: true,
    timer: easy ? 6 + random() * 3 : 3 + random() * 3,
    sway: random() * 6,
    wash: 0,
    asleep: false,
  }))
  return {
    yaw,
    aimX: 0,
    aimY: 300,
    turnTo: null,
    blobs,
    water: opts.keep?.water ?? 1,
    hearts: opts.keep?.hearts ?? HEARTS,
    points: opts.keep?.points ?? 0,
    splats: opts.keep?.splats ?? 0,
    questionSplats: 0,
    mud: null,
    nextThrow: easy ? 8 : 4,
    splat: 0,
    spraying: false,
    ducked: false,
    hit: null,
    done: false,
    easy,
    events: [],
  }
}

/** The blob the crosshair is on (out, awake), given the view's half width in degrees. */
export function blobUnderAim(p: Plaza): number | null {
  const aimAngle = p.yaw + p.aimX
  let best: { i: number; d: number } | null = null
  for (const b of p.blobs) {
    if (b.asleep || b.out < 0.7) continue
    const s = blobScale(b.depth)
    const dx = Math.abs(wrap(aimAngle - blobAngle(b))) * PPD
    const feet = blobY(b.depth) + sinkOf(b) * s
    const top = feet - BLOB_H * s
    // Only the part above the cover can be hit.
    const coverTop = blobY(b.depth) - COVER_H[b.cover] * s
    if (dx > 58 * s || p.aimY < top - 10 || p.aimY > Math.min(feet, coverTop + 6)) continue
    // The nearer blob wins when two overlap.
    const d = dx - b.depth * 40
    if (!best || d < best.d) best = { i: b.index, d }
  }
  return best ? best.i : null
}

/** Is this blob inside the view (half width in degrees)? */
export const inView = (p: Plaza, b: Blob, half: number) => Math.abs(wrap(blobAngle(b) - p.yaw)) < half - 4

/**
 * One step. `half` is half the view's width in degrees (the crosshair stays
 * inside it; pushing it further turns the Student).
 */
export function tick(p0: Plaza, input: PlazaInput, dt: number, half: number, random: () => number = Math.random): Plaza {
  const p: Plaza = { ...p0, blobs: p0.blobs.map((b) => ({ ...b })), events: [] }
  p.splat = Math.max(0, p.splat - dt)
  for (const b of p.blobs) b.sway += dt

  // Turning: by itself (keys 1–4, the right answer), by keys/stick, or by pushing the crosshair at the edge.
  const edge = half * 0.9
  if (p.turnTo !== null) {
    const d = wrap(p.turnTo - p.yaw)
    const step = Math.sign(d) * Math.min(Math.abs(d), TURN_SPEED * 1.6 * dt)
    p.yaw = wrap(p.yaw + step)
    p.aimX += (0 - p.aimX) * Math.min(1, dt * 8)
    if (Math.abs(d) < 0.5) p.turnTo = null
  } else {
    let turn = input.turn
    p.aimX += (input.aimDx * AIM_SPEED * dt) / PPD
    if (p.aimX > edge) {
      turn += (p.aimX - edge) / (half * 0.1)
      p.aimX = edge
    } else if (p.aimX < -edge) {
      turn += (p.aimX + edge) / (half * 0.1)
      p.aimX = -edge
    }
    p.yaw = wrap(p.yaw + Math.max(-1, Math.min(1, turn)) * TURN_SPEED * dt)
  }
  p.aimY = Math.max(AIM_Y.min, Math.min(AIM_Y.max, p.aimY + input.aimDy * AIM_SPEED * dt))

  // Duck (refill) or spray (not both).
  p.ducked = input.duck && !p.done
  p.spraying = !p.ducked && !p.done && input.spray && p.water > 0
  if (p.ducked) p.water = Math.min(1, p.water + WATER_REFILL * dt)
  if (p.spraying) {
    p.water = Math.max(0, p.water - WATER_USE * dt)
    if (p.water === 0) {
      p.spraying = false
      p.events.push({ kind: 'empty' })
    }
  }

  // Washing.
  p.hit = p.spraying ? blobUnderAim(p) : null
  for (const b of p.blobs) {
    if (b.index === p.hit) {
      b.wash = Math.min(1, b.wash + WASH_RATE * dt)
      if (b.wash >= 1 && !p.done) {
        p.done = true
        p.events.push({ kind: 'washed', index: b.index })
      }
    } else b.wash = Math.max(0, b.wash - WASH_FALL * dt)
  }

  if (p.done) {
    p.mud = null
    for (const b of p.blobs) b.out = Math.min(1, b.out + dt * 3)
    return p
  }

  // Blobs come out and hide. One being sprayed stays out; one throwing stays out.
  for (const b of p.blobs) {
    if (b.asleep) {
      b.out = Math.min(1, b.out + dt * 3)
      continue
    }
    const busy = b.index === p.hit || b.wash > 0.05 || p.mud?.from === b.index
    b.timer -= dt
    if (b.timer <= 0 && !busy) {
      b.wantOut = !b.wantOut
      b.timer = b.wantOut ? (p.easy ? 6 + random() * 3 : 3 + random() * 3) : p.easy ? 0.8 + random() * 0.6 : 1.4 + random() * 1.4
    }
    if (busy) b.wantOut = true
    b.out = b.wantOut ? Math.min(1, b.out + dt * 2.4) : Math.max(0, b.out - dt * 2.4)
  }

  // Mud: a blob on screen winds up, then throws.
  if (p.mud) {
    p.mud = { ...p.mud, t: p.mud.t + dt }
    const prev = p0.mud ? p0.mud.t : 0
    if (prev < WARN_S && p.mud.t >= WARN_S) p.events.push({ kind: 'throw', index: p.mud.from })
    if (p.mud.t >= WARN_S + FLY_S) {
      if (p.ducked) p.events.push({ kind: 'dodged' })
      else {
        p.hearts -= 1
        p.splats += 1
        p.questionSplats += 1
        p.splat = SPLAT_S
        p.events.push({ kind: 'splat' })
        if (p.hearts <= 0) {
          p.hearts = HEARTS
          p.points = Math.max(0, p.points - WIPED_POINTS)
          p.events.push({ kind: 'wiped' })
        }
      }
      p.mud = null
      p.nextThrow = p.easy ? 8 + random() * 3 : 4.5 + random() * 2.5
    }
  } else {
    p.nextThrow -= dt
    if (p.nextThrow <= 0) {
      const ready = p.blobs.filter((b) => !b.asleep && b.out > 0.95 && b.index !== p.hit && b.wash < 0.05 && inView(p, b, half))
      if (ready.length > 0) {
        const from = ready[Math.floor(random() * ready.length)].index
        p.mud = { from, t: 0 }
        p.events.push({ kind: 'warn', index: from })
      } else p.nextThrow = 0.5
    }
  }
  return p
}

/** The answer was taken: points for a right one (+ a bonus with no splat in this question). */
export function scored(p: Plaza, right: boolean): Plaza {
  if (!right) return p
  return { ...p, points: p.points + RIGHT_POINTS + (p.questionSplats === 0 ? CLEAN_BONUS : 0) }
}

/** Buddy Help: this blob gives up (it can't be washed, it never throws). */
export function asleep(p: Plaza, index: number): Plaza {
  return {
    ...p,
    mud: p.mud?.from === index ? null : p.mud,
    blobs: p.blobs.map((b) => (b.index === index ? { ...b, asleep: true, wash: 0, wantOut: true } : b)),
  }
}

/** Where to aim at a blob that is up (the middle of what shows over its cover). */
export const aimYOf = (b: Pick<Blob, 'depth' | 'cover'>) => blobY(b.depth) + (sinkOf({ cover: b.cover, out: 1 }) - BLOB_H * 0.45) * blobScale(b.depth)

/** Turn by itself to face this blob (keys 1–4, or after a wrong answer to show the right one). */
export function faceBlob(p: Plaza, index: number): Plaza {
  const b = p.blobs.find((x) => x.index === index)
  if (!b) return p
  return { ...p, turnTo: wrap(b.angle), aimY: aimYOf(b) }
}

/** The next question: new blobs, the same Student (hearts, points, water, facing). */
export function nextPlaza(p: Plaza, n: number, easy: boolean, half = 52, near = 1, gap = 0, random: () => number = Math.random): Plaza {
  return newPlaza(n, { yaw: p.yaw, easy, half, near, gap, random, keep: { hearts: p.hearts, points: p.points, splats: p.splats, water: Math.max(p.water, 0.5) } })
}
