// Jeepney's runner: the road that never stops. Pure state + one tick function
// (no React), so it's tested. World units: the world is WORLD_W wide (road.ts)
// and as tall as the board's shape allows (Env.h); y grows down the screen.
//
// One question goes like this:
//   run  – the road scrolls; coins and obstacles come down the lanes. No question yet.
//   ask  – the question shows; four answer arches come down the road. If the Student
//          hasn't pressed GO!, the road slows down and stops with the arches in front
//          of the jeepney, and it waits (no timer).
//   go   – GO! pressed: the jeepney speeds up the road through its lane's arch.
//   done – it went through: that lane's answer is the answer. The road stops while
//          the feedback shows. Next starts the next run.
// Coins and bumps never touch the answers: they only change the coin score and the combo.

import { ALL_OPEN, JEEP, LANE_W, LANES, laneX, nearestLane, stepLane } from './road'

export type ThingKind = 'coin' | 'pothole' | 'chicken' | 'trike'

export interface Thing {
  id: number
  kind: ThingKind
  lane: number
  y: number
  /** A picked-up coin, or an obstacle the jeepney already bumped into. */
  hit?: boolean
}

export type Phase = 'run' | 'ask' | 'go' | 'done'

/** A "+1" / "+20" floating up, or a burst ("Bump!"), born at time `at`. */
export interface Pop {
  id: number
  x: number
  y: number
  text: string
  at: number
}

export interface Sim {
  phase: Phase
  /** Time since the start (ms). */
  t: number
  /** How far the road has scrolled (for the dashes and trees). */
  scroll: number
  /** The road's speed now (units per second). */
  speed: number
  /** The road left to drive before the next question shows. */
  runLeft: number
  /** The road driven since the last row of things. */
  sinceRow: number
  things: Thing[]
  nextId: number
  /** The middle of the answer signs (ask, go, done), or of the arches still leaving (run); null = no arches. */
  archY: number | null
  /** The lane the jeepney drives in (or steers to) and where it is now. */
  lane: number
  jeepX: number
  jeepY: number
  /** It leans while it changes lanes (degrees). */
  tilt: number
  coins: number
  /** Right answers (and clean driving) in a row: x1, x2, … A bump or a wrong answer: back to x1. */
  combo: number
  /** Time of the last bump (the jeepney shakes; no bump again for a moment). */
  bumpAt: number
  pops: Pop[]
}

/** The board's shape and the question's lanes, in world units. */
export interface Env {
  /** The world's height. */
  h: number
  /** Where the question card ends (the arches show below it). */
  top: number
  /** The answer signs' height (with their banderitas). */
  signH: number
  /** Lanes the jeepney may use now (Buddy Help closes one during a question). */
  open: readonly boolean[]
  /** Less motion: a slower road, no tilt. */
  calm: boolean
  /** 0…1 (Math.random), for the rows of things. */
  rand: () => number
}

export type SimEvent =
  | { type: 'coin' }
  | { type: 'bump' }
  /** The question shows (ask starts). */
  | { type: 'ask' }
  /** The jeepney went through lane `lane`'s arch. */
  | { type: 'pick'; lane: number }

/** The road's speed (units per second). */
export const CRUISE = 330
export const CRUISE_CALM = 230
/** How fast the jeepney drives up the road after GO! */
export const RISE = 560
/** The road driven before the first question, and between questions. */
export const FIRST_RUN = 1500
export const RUN = 2300
/** A row of things every this much road. */
export const ROW_GAP = 300
/** The road slows down over this much before the arches stop. */
export const BRAKE = 300
/** Sideways speed while changing lanes (units per second). */
const STEER = 1500
const SPEED_UP = 520
/** No new bump for this long after one (ms). */
export const BUMP_MS = 1100
/** A pop lives this long (ms). */
export const POP_MS = 800
/** A coin is worth 1; a right answer is worth this times the combo. */
export const RIGHT_COINS = 5

/** The jeepney's spot near the bottom of the road. */
export const homeY = (env: Pick<Env, 'h'>) => env.h - JEEP.h / 2 - 30

/** Where the arches stop: just in front of the jeepney (never under the question card). */
export function archStop(env: Pick<Env, 'h' | 'top' | 'signH'>) {
  const front = homeY(env) - JEEP.h / 2 - 50 - env.signH / 2
  return Math.max(front, env.top + env.signH / 2 + 24)
}

/** The arches are all on screen, under the question card: GO! works from here on. */
export const archesShown = (sim: Sim, env: Pick<Env, 'top' | 'signH'>) =>
  sim.archY !== null && sim.archY - env.signH / 2 >= env.top + 4

export function newSim(lane = 1): Sim {
  return {
    phase: 'run',
    t: 0,
    scroll: 0,
    speed: 0,
    runLeft: FIRST_RUN,
    sinceRow: 0,
    things: [],
    nextId: 1,
    archY: null,
    lane,
    jeepX: laneX(lane),
    jeepY: Number.NaN,
    tilt: 0,
    coins: 0,
    combo: 1,
    bumpAt: -1e9,
    pops: [],
  }
}

/** A thing's size along the road (for bumping into it). */
const thingH = (kind: ThingKind) => (kind === 'coin' ? 30 : kind === 'trike' ? 100 : kind === 'chicken' ? 40 : 56)

/** Where a thing is across the road (a chicken waddles a little). */
export const thingX = (th: Thing, t: number) => laneX(th.lane) + (th.kind === 'chicken' ? Math.sin(t / 260 + th.id) * 14 : 0)

/**
 * A row of things at the top of the road: one or two obstacles (never more, so at
 * least two lanes stay free) and, often, a short line of coins in a free lane.
 */
export function addRow(sim: Sim, rand: () => number) {
  const lanes = [0, 1, 2, 3].sort(() => rand() - 0.5)
  const blocked = lanes.slice(0, rand() < 0.4 ? 2 : 1)
  for (const lane of blocked) {
    const r = rand()
    const kind: ThingKind = r < 0.5 ? 'pothole' : r < 0.75 ? 'chicken' : 'trike'
    sim.things.push({ id: sim.nextId++, kind, lane, y: kind === 'trike' ? -80 : -50 })
  }
  if (rand() < 0.75) {
    const free = lanes.filter((l) => !blocked.includes(l))
    const lane = free[Math.floor(rand() * free.length)]
    for (let k = 0; k < 3; k++) sim.things.push({ id: sim.nextId++, kind: 'coin', lane, y: -40 - k * 62 })
  }
}

/** Steer to lane i (only an open lane). */
export function steerTo(sim: Sim, lane: number, open: readonly boolean[]) {
  if (sim.phase === 'go' || sim.phase === 'done') return
  if (lane < 0 || lane >= LANES || !open[lane]) return
  sim.lane = lane
}

/** One lane left or right (skipping closed lanes). */
export function stepBy(sim: Sim, dir: -1 | 1, open: readonly boolean[]) {
  if (sim.phase === 'go' || sim.phase === 'done') return
  sim.lane = stepLane(sim.lane, dir, open)
}

/** GO!: only while the question shows and its arches are on screen, in an open lane. */
export function canGo(sim: Sim, env: Env) {
  return sim.phase === 'ask' && archesShown(sim, env) && !!env.open[sim.lane]
}

export function pressGo(sim: Sim, env: Env) {
  if (!canGo(sim, env)) return false
  sim.phase = 'go'
  return true
}

/** The answer was right (or not): the combo and the coins. */
export function scoreAnswer(sim: Sim, right: boolean) {
  if (right) {
    sim.combo += 1
    const won = RIGHT_COINS * sim.combo
    sim.coins += won
    sim.pops.push({ id: sim.nextId++, x: sim.jeepX, y: sim.jeepY + JEEP.h / 2 + 20, text: `+${won}`, at: sim.t })
  } else {
    sim.combo = 1
  }
}

/** Next: the next run starts (the old arches drive away down the road). */
export function nextRun(sim: Sim) {
  sim.phase = 'run'
  sim.runLeft = RUN
  sim.sinceRow = ROW_GAP * 0.6
}

/** The question shows at once (dev pages open on a question). */
export function askNow(sim: Sim, env: Env) {
  sim.phase = 'ask'
  sim.runLeft = 0
  sim.things = []
  sim.archY = archStop(env)
  sim.speed = 0
}

/**
 * Moves everything by dt ms. Returns what happened (coins picked up, a bump, the
 * question showing, the pick). Mutates sim.
 */
export function tick(sim: Sim, dtMs: number, env: Env): SimEvent[] {
  const events: SimEvent[] = []
  const dt = Math.min(dtMs, 50) / 1000
  sim.t += dt * 1000
  const home = homeY(env)
  if (Number.isNaN(sim.jeepY)) sim.jeepY = home
  const cruise = env.calm ? CRUISE_CALM : CRUISE
  const stop = archStop(env)
  const signHalf = env.signH / 2

  // ---------- The road's speed ----------
  let target = cruise
  if (sim.phase === 'ask' && sim.archY !== null) {
    const d = stop - sim.archY
    target = d <= 0 ? 0 : d < BRAKE ? Math.max(45, cruise * Math.sqrt(d / BRAKE)) : cruise
  } else if (sim.phase === 'go') {
    // Stopped arches stay put (the jeepney drives up to them); moving ones keep coming.
    target = sim.archY !== null && sim.archY >= stop ? 0 : sim.speed
  } else if (sim.phase === 'done') {
    target = 0
  }
  const rate = sim.phase === 'done' ? 1400 : target < sim.speed ? 2000 : SPEED_UP
  sim.speed = target > sim.speed ? Math.min(target, sim.speed + rate * dt) : Math.max(target, sim.speed - rate * dt)
  if (sim.phase === 'ask' && sim.archY !== null && sim.archY >= stop) sim.speed = 0
  const move = sim.speed * dt

  // ---------- Everything comes down the road ----------
  sim.scroll += move
  for (const th of sim.things) th.y += move
  sim.things = sim.things.filter((th) => th.y < env.h + 120)
  if (sim.archY !== null) {
    sim.archY += move
    if (sim.phase === 'ask' && sim.archY > stop) sim.archY = stop
    if (sim.phase === 'run' && sim.archY - signHalf > env.h + 40) sim.archY = null
  }

  // ---------- A run: rows of things, then the question ----------
  if (sim.phase === 'run') {
    sim.runLeft -= move
    sim.sinceRow += move
    // No new rows near the end, so the road is clear when the arches come.
    if (sim.sinceRow >= ROW_GAP && sim.runLeft > env.h + 200) {
      sim.sinceRow = 0
      addRow(sim, env.rand)
    }
    if (sim.runLeft <= 0 && sim.archY === null) {
      sim.phase = 'ask'
      sim.archY = env.top - signHalf - 40
      events.push({ type: 'ask' })
    }
  }

  // ---------- Steering ----------
  if (!env.open[sim.lane] && sim.phase === 'ask') {
    sim.lane = nearestLane(sim.jeepX, env.open) ?? sim.lane
  }
  const toX = laneX(sim.lane)
  const dx = toX - sim.jeepX
  const stepX = STEER * dt
  sim.jeepX = Math.abs(dx) <= stepX ? toX : sim.jeepX + Math.sign(dx) * stepX
  sim.tilt = env.calm || Math.abs(dx) < 2 ? 0 : Math.sign(dx) * 10

  // ---------- The jeepney's spot on the road ----------
  if (sim.phase === 'go' && sim.archY !== null) {
    sim.jeepY -= RISE * dt
    if (sim.jeepY <= sim.archY) {
      sim.phase = 'done'
      events.push({ type: 'pick', lane: sim.lane })
    }
  } else if (sim.phase === 'done' && sim.archY !== null) {
    // Just past the arch, then it stops (the arch and its tag stay in view). On a
    // short screen there's no room above the arch: it drives on, off the top.
    const rest = sim.archY - signHalf - JEEP.h / 2 - 16
    const target = rest - JEEP.h / 2 >= env.top ? rest : -JEEP.h
    sim.jeepY = Math.max(target, sim.jeepY - RISE * (target < 0 ? 1 : 0.6) * dt)
  } else if (sim.phase === 'run' || sim.phase === 'ask') {
    // Back to its spot after a question (from below, if it drove off the top).
    if (sim.jeepY < -JEEP.h / 2) sim.jeepY = env.h + JEEP.h / 2
    const back = 300 * dt
    sim.jeepY = sim.jeepY < home ? Math.min(home, sim.jeepY + back) : Math.max(home, sim.jeepY - back)
  }

  // ---------- Coins and bumps (never during GO!: the answer is all that counts then) ----------
  if (sim.phase === 'run' || sim.phase === 'ask') {
    for (const th of sim.things) {
      if (th.hit) continue
      const near = Math.abs(thingX(th, sim.t) - sim.jeepX) < LANE_W * 0.5 && Math.abs(th.y - sim.jeepY) < (JEEP.h + thingH(th.kind)) / 2 - 8
      if (!near) continue
      if (th.kind === 'coin') {
        th.hit = true
        sim.coins += 1
        sim.pops.push({ id: sim.nextId++, x: sim.jeepX + 46, y: sim.jeepY - JEEP.h / 2, text: '+1', at: sim.t })
        events.push({ type: 'coin' })
      } else if (sim.t - sim.bumpAt > BUMP_MS) {
        th.hit = true
        sim.bumpAt = sim.t
        sim.combo = 1
        sim.speed *= 0.55
        sim.pops.push({ id: sim.nextId++, x: sim.jeepX, y: sim.jeepY - JEEP.h / 2 - 40, text: 'Bump!', at: sim.t })
        events.push({ type: 'bump' })
      }
    }
  }
  sim.pops = sim.pops.filter((p) => sim.t - p.at < POP_MS)
  return events
}

/** Lanes open between questions (all four). */
export const RUN_LANES = ALL_OPEN
