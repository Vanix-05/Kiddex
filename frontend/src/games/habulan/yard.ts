/**
 * Habulan's farmyard, as pure functions (no React, no DOM), in design units
 * (the play area is YARD_W x YARD_H, y down; things further down are nearer).
 *
 * One question at a time:
 * - The Student's kid starts in the pen (bottom left) and moves freely
 *   (keys or a thumb joystick). There is no timer.
 * - Each answer is an egg in a nest with a sleeping hen beside it. Walking
 *   near a sleeping hen fills her wake meter; when it's full she shoos the kid
 *   away for a moment, then goes back to sleep.
 * - Touching a nest picks up its egg, and that hen chases the kid. Caught =
 *   the egg goes back to its nest and the kid is bumped (never an answer).
 * - Bringing an egg into the pen answers with it.
 * - Buddy Help: one wrong nest is guarded (no egg, the hen stands awake).
 */

export const YARD_W = 796
export const YARD_H = 480
/** The widest the yard gets (wide play areas stretch it sideways; the pen stays at the left). */
export const MAX_YARD_W = 1360

/** Wider yards stretch everything right of the pen (x > STRETCH_FROM) sideways. */
const STRETCH_FROM = 220
export const stretchX = (x: number, w: number) => (x <= STRETCH_FROM ? x : STRETCH_FROM + ((x - STRETCH_FROM) * (w - STRETCH_FROM - 26)) / (YARD_W - STRETCH_FROM - 26))
const unstretchX = (x: number, w: number) => (x <= STRETCH_FROM ? x : STRETCH_FROM + ((x - STRETCH_FROM) * (YARD_W - STRETCH_FROM - 26)) / (w - STRETCH_FROM - 26))

export interface Point {
  x: number
  y: number
}

/** The pen (a diamond on the ground). */
export const PEN = { x: 112, y: 336, hw: 92, hh: 48 } as const
/** Where the kid starts (just inside the pen's gate). */
export const KID_START: Point = { x: 136, y: 330 }
/** The walkable yard (the kid's feet). */
export const BOUNDS = { x0: 26, x1: 770, y0: 100, y1: 466 } as const

/** Nests for 2, 3 or 4 answers (A first). */
const NEST_SPOTS: Record<number, Point[]> = {
  2: [{ x: 420, y: 150 }, { x: 600, y: 362 }],
  3: [{ x: 340, y: 140 }, { x: 650, y: 190 }, { x: 520, y: 376 }],
  4: [{ x: 300, y: 146 }, { x: 540, y: 118 }, { x: 688, y: 268 }, { x: 470, y: 368 }],
}
export const nestSpots = (n: number, w = YARD_W): Point[] => NEST_SPOTS[Math.max(2, Math.min(4, n))].map((p) => ({ x: stretchX(p.x, w), y: p.y }))

/** Hay bales: they block the way (round colliders). */
export const BALES: Point[] = [{ x: 296, y: 290 }, { x: 580, y: 250 }]
export const balesFor = (w = YARD_W): Point[] => BALES.map((b) => ({ x: stretchX(b.x, w), y: b.y }))
export const BALE_R = 34
const KID_R = 12

/** How close counts as touching a nest / being caught. */
const GRAB_R = 32
const CATCH_R = 26
/** A sleeping hen hears the kid inside this (an ellipse, flattened like the ground). */
export const WAKE_R = 84

/** Speeds in design units per second. */
export const KID_SPEED = 170
export const FAST_SPEED = 214
/** Wake meter per second near a hen (Quiet steps: slower), and how fast it falls away. */
const WAKE_RATE = 0.85
const QUIET_RATE = 0.45
const WAKE_FALL = 0.6
/** A shooing hen gives up after this long (s) or this far. */
const SHOO_S = 2.2
const SHOO_GIVE_UP = 180
/** After a bump the kid can't move for this long (s). */
const STUN_S = 0.7
const BUMP = 46
/** A hen whose egg was just taken flaps for this long (s) before she runs: the kid's head start. */
export const STARTLE_S = 1.2

export type HenMode = 'sleep' | 'shoo' | 'chase' | 'back' | 'guard'

export interface Hen {
  home: Point
  at: Point
  mode: HenMode
  /** 0 → 1: full = she wakes. */
  wake: number
  /** Seconds in the current mode. */
  t: number
  /** Facing left (her picture looks left by default). */
  left: boolean
}

export interface Nest extends Point {
  index: number
  egg: boolean
  closed: boolean
}

export interface Yard {
  /** The yard's width (YARD_W to MAX_YARD_W). */
  w: number
  bales: Point[]
  kid: Point
  /** Facing left. */
  kidLeft: boolean
  moving: boolean
  /** The egg the kid carries (its nest index), or null. */
  carrying: number | null
  stun: number
  nests: Nest[]
  hens: Hen[]
  /** How fast a chasing hen runs, as a share of the kid's base speed (it rises through the round). */
  henPace: number
  /** Things that happened this tick (the board reacts once). */
  events: YardEvent[]
}

export type YardEvent =
  | { kind: 'grab'; index: number }
  | { kind: 'caught'; index: number | null }
  | { kind: 'woke'; index: number }
  | { kind: 'deliver'; index: number }

export interface Input {
  /** Direction (-1..1 each); length over 1 is cut to 1. */
  dx: number
  dy: number
}

export interface Perks {
  fast: boolean
  quiet: boolean
  /** Walking by itself to a nest (keys 1–4, the nest buttons): bales and hens never stop it. */
  auto?: boolean
}

const henHome = (n: Point): Point => ({ x: n.x - 42, y: n.y + 6 })

/** A new yard for one question. `question` = 1..8 (hens get a little faster later in the round). */
export function newYard(choices: number, closed: readonly number[] = [], question = 1, w = YARD_W): Yard {
  const nests = nestSpots(choices, w).map((p, index) => ({ ...p, index, egg: !closed.includes(index), closed: closed.includes(index) }))
  return {
    w,
    bales: balesFor(w),
    kid: { ...KID_START },
    kidLeft: false,
    moving: false,
    carrying: null,
    stun: 0,
    nests,
    hens: nests.map((n) => {
      const home = henHome(n)
      return { home, at: { ...home }, mode: n.closed ? 'guard' : 'sleep', wake: 0, t: 0, left: false }
    }),
    henPace: henPaceFor(question),
    events: [],
  }
}

/**
 * A chasing hen's speed (share of the kid's base speed): 0.8 on question 1, up to 1.05.
 * Faster than the kid, so late in the round a long way home (or a bale in the way) can get the kid caught unless they bought Fast tsinelas;
 * her startle (STARTLE_S) is the kid's head start.
 */
export const henPaceFor = (question: number) => Math.min(1.05, 0.8 + 0.035 * Math.max(0, question - 1))

/** Buddy Help mid-question: that nest is guarded now (its egg drops back if carried). */
export function closeNest(y: Yard, index: number): Yard {
  const nests = y.nests.map((n) => (n.index === index ? { ...n, egg: false, closed: true } : n))
  const hens = y.hens.map((h, i) => (i === index ? { ...h, mode: 'guard' as const, at: { ...h.home }, wake: 0, t: 0 } : h))
  return { ...y, nests, hens, carrying: y.carrying === index ? null : y.carrying }
}

/** The same yard at another width (the play area was resized): everything right of the pen slides. */
export function resizeYard(y: Yard, w: number): Yard {
  if (w === y.w) return y
  const mx = (x: number) => stretchX(unstretchX(x, y.w), w)
  const mp = (p: Point): Point => ({ x: mx(p.x), y: p.y })
  return {
    ...y,
    w,
    bales: balesFor(w),
    kid: mp(y.kid),
    nests: y.nests.map((n) => ({ ...n, x: mx(n.x) })),
    hens: y.hens.map((h) => ({ ...h, home: mp(h.home), at: mp(h.at) })),
  }
}

/** Is the point inside the pen? */
export const inPen = (p: Point) => Math.abs(p.x - PEN.x) / PEN.hw + Math.abs(p.y - PEN.y) / PEN.hh <= 1

/** Ground distance (the ground is seen at a slant, so up-down counts double). */
export const groundDist = (a: Point, b: Point) => Math.hypot(a.x - b.x, (a.y - b.y) * 2)

function clampKid(p: Point, yard: Yard, through = false): Point {
  let { x, y } = p
  x = Math.max(BOUNDS.x0, Math.min(yard.w - (YARD_W - BOUNDS.x1), x))
  y = Math.max(BOUNDS.y0, Math.min(BOUNDS.y1, y))
  if (through) return { x, y }
  for (const b of yard.bales) {
    const dx = x - b.x
    const dy = (y - b.y) * 2
    const d = Math.hypot(dx, dy)
    const min = BALE_R + KID_R
    if (d < min) {
      const k = d === 0 ? 1 : min / d
      x = b.x + (d === 0 ? min : dx * k)
      y = b.y + (d === 0 ? 0 : (dy * k) / 2)
    }
  }
  return { x, y }
}

function moveToward(from: Point, to: Point, dist: number): Point {
  const dx = to.x - from.x
  const dy = (to.y - from.y) * 2
  const d = Math.hypot(dx, dy)
  if (d <= dist || d === 0) return { ...to }
  return { x: from.x + (dx / d) * dist, y: from.y + (dy / d) * (dist / 2) }
}

/**
 * One step of `dt` seconds. `frozen` = the question is answered (the kid stands
 * still; hens go home and sleep). Returns a new yard; `events` lists what happened.
 */
export function tick(y: Yard, input: Input, dt: number, perks: Perks, frozen = false): Yard {
  const events: YardEvent[] = []
  const step = Math.min(0.05, Math.max(0, dt))
  let kid = y.kid
  let kidLeft = y.kidLeft
  let moving = false
  let carrying = y.carrying
  let stun = Math.max(0, y.stun - step)
  const nests = y.nests.map((n) => ({ ...n }))

  // The kid.
  if (!frozen && stun === 0) {
    let { dx, dy } = input
    const len = Math.hypot(dx, dy)
    if (len > 1) {
      dx /= len
      dy /= len
    }
    if (len > 0.08) {
      const speed = perks.fast ? FAST_SPEED : KID_SPEED
      // Up-down is slower on screen (the ground is at a slant), so it feels even.
      kid = clampKid({ x: kid.x + dx * speed * step, y: kid.y + dy * speed * step * 0.62 }, y, perks.auto)
      moving = true
      if (Math.abs(dx) > 0.15) kidLeft = dx < 0
    }
  }

  // Grab an egg.
  if (!frozen && carrying === null && stun === 0) {
    const nest = nests.find((n) => n.egg && !n.closed && groundDist(kid, n) <= GRAB_R)
    if (nest) {
      nest.egg = false
      carrying = nest.index
      events.push({ kind: 'grab', index: nest.index })
    }
  }

  // Deliver it.
  if (!frozen && carrying !== null && inPen(kid)) {
    events.push({ kind: 'deliver', index: carrying })
    carrying = null
  }

  // The hens.
  const base = KID_SPEED
  const hens = y.hens.map((h, i): Hen => {
    let { at, mode, wake, t, left } = h
    t += step
    const toKid = groundDist(at, kid)
    if (frozen && mode !== 'guard' && mode !== 'sleep') {
      mode = 'back'
    }
    if (carrying === i && mode !== 'chase' && !frozen) {
      mode = 'chase'
      t = 0
    }
    switch (mode) {
      case 'sleep': {
        const near = !frozen && groundDist(kid, h.home) <= WAKE_R
        wake = near ? wake + (perks.quiet ? QUIET_RATE : WAKE_RATE) * step * (moving ? 1 : 0.35) : Math.max(0, wake - WAKE_FALL * step)
        if (wake >= 1) {
          wake = 1
          mode = 'shoo'
          t = 0
          events.push({ kind: 'woke', index: i })
        }
        break
      }
      case 'shoo':
      case 'chase': {
        if (mode === 'chase' && t < STARTLE_S) break
        const pace = mode === 'chase' ? y.henPace : y.henPace * 0.9
        const next = moveToward(at, kid, base * pace * step)
        left = next.x < at.x - 0.01 ? true : next.x > at.x + 0.01 ? false : left
        at = next
        if (groundDist(at, kid) <= CATCH_R && stun === 0 && !perks.auto) {
          // Caught: the egg (if any) goes back, the kid is bumped toward the pen.
          const lost = carrying
          if (lost !== null) {
            const n = nests.find((nn) => nn.index === lost)
            if (n) n.egg = true
            carrying = null
          }
          events.push({ kind: 'caught', index: lost })
          stun = STUN_S
          const away = moveToward(kid, KID_START, BUMP)
          kid = clampKid(away, y)
          mode = 'back'
          t = 0
        } else if (mode === 'chase' && carrying !== i) {
          mode = 'back'
          t = 0
        } else if (mode === 'shoo' && (t > SHOO_S || toKid > SHOO_GIVE_UP)) {
          mode = 'back'
          t = 0
        }
        break
      }
      case 'back': {
        const next = moveToward(at, h.home, base * 0.55 * step)
        left = next.x < at.x - 0.01 ? true : next.x > at.x + 0.01 ? false : left
        at = next
        if (at.x === h.home.x && at.y === h.home.y) {
          mode = 'sleep'
          wake = 0
          t = 0
          left = false
        }
        break
      }
      case 'guard':
        break
    }
    return { home: h.home, at, mode, wake, t, left }
  })

  return { ...y, kid, kidLeft, moving, carrying, stun, nests, hens, events }
}

/** The chick a right answer hatches: rarer the longer the streak of right answers (cosmetic only). */
export type ChickKind = 'yellow' | 'blue' | 'gold'
export const chickFor = (streak: number): ChickKind => (streak >= 4 ? 'gold' : streak >= 2 ? 'blue' : 'yellow')

/** Corn (this round only): a hatch gives some, and every chick in the pen lays more slowly. */
export const HATCH_CORN: Record<ChickKind, number> = { yellow: 4, blue: 6, gold: 9 }
export const CHICK_CORN_EVERY_S = 6

/** The round-only shop. */
export const SHOP = [
  { id: 'fast', name: 'Fast tsinelas', line: 'Run faster', cost: 10 },
  { id: 'quiet', name: 'Quiet steps', line: 'Hens wake slower', cost: 8 },
] as const
export type PerkId = (typeof SHOP)[number]['id']
