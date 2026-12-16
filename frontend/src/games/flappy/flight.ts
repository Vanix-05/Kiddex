/**
 * Flappy Buddy's flight: a small pure simulation (no React, no DOM), run in
 * fixed steps so it plays the same on every screen and is easy to test.
 *
 * The buddy stays at one x (bx) and only moves up and down: gravity pulls it,
 * each tap sets its speed upward (a flap). The world scrolls left nonstop:
 * bamboo columns (poles from above and below, one gap each, a star in the
 * gap) keep coming while the Student reads the question. After Ready (and at
 * least MIN_EMPTIES columns this question), the answer wall comes, a little
 * farther away: one column with a gap for each answer. Passing the wall's
 * middle inside a gap is the answer. The right gap flies on; a wrong gap ends
 * at a bamboo gate (a dead end) dropped just behind it.
 *
 * Bumping bamboo or touching the sea costs a heart and a short safe time,
 * never an answer: from above or below the buddy is pushed back into the gap,
 * from the side the world is pushed back (a knock-back). Out of hearts: the
 * hearts come back and a few points go.
 */

/** Seconds per step. */
export const STEP = 1 / 120
/** Empty columns each question before the answer wall can come. */
export const MIN_EMPTIES = 5
const SAFE_TIME = 1.3
const WIPE_COST = 30
export const STAR_POINTS = 10
export const SHELL_POINTS = 30
export const RIGHT_POINTS = 50

export interface Layout {
  w: number
  h: number
  short: boolean
  /** Size scale: 1 on laptops, 0.5 on phones. */
  k: number
  /** The play area's left and right edges (the buddy column is left of L on laptops). */
  L: number
  R: number
  /** The highest the buddy can fly (under the question card and HUD). */
  top: number
  /** The sea's surface. */
  sea: number
  /** The buddy's x and body radius (wings don't count, to be fair). */
  bx: number
  r: number
  /** The buddy's drawn size. */
  size: number
  /** Bamboo width. */
  wd: number
  /** An empty column's gap, and the most an answer gap can be. */
  emptyGap: number
  wallGap: number
  /** Distance between columns, and before the answer wall. */
  spacing: number
  wallSpacing: number
  /** How far behind the wall a dead-end gate drops. */
  gateDist: number
  /** Physics (design px per second). */
  speed: number
  gravity: number
  flap: number
  maxFall: number
}

export function layoutOf(w: number, h: number, short: boolean, top: number): Layout {
  const k = short ? 0.5 : 1
  const L = short ? 10 : 340
  const R = short ? 618 : w - 30
  const pw = R - L
  const sea = short ? h - 34 : h - 80
  const size = short ? 32 : 64
  const spacing = Math.round(Math.min(330 * k, Math.max(210 * k, pw * 0.19)))
  return {
    w,
    h,
    short,
    k,
    L,
    R,
    top,
    sea,
    bx: L + pw * 0.14,
    r: size * 0.3,
    size,
    wd: 40 * k,
    emptyGap: 175 * k,
    wallGap: 112 * k,
    spacing,
    wallSpacing: Math.round(spacing * 1.8),
    gateDist: 120 * k,
    speed: 160 * k,
    gravity: 1100 * k,
    flap: 290 * k,
    maxFall: 520 * k,
  }
}

export type ColumnKind = 'empty' | 'wall' | 'gate'

export interface Column {
  id: number
  kind: ColumnKind
  x: number
  /** Gap centres (top to bottom); a wall has one per answer, a gate none. */
  gaps: number[]
  gapH: number
  /** An empty column's pick-up in its gap. */
  pick: 'star' | 'shell' | null
  got: boolean
  /** Wall: the answer gap a banig closed (Buddy Help), or -1. */
  closed: number
  /** Grows in (0 to 1) when it appears on screen; a gate lifts away (0 to 1) when opened. */
  grow: number
  lift: number
  open: boolean
  /** Wall: the buddy went past its middle. */
  passed: boolean
}

export type Phase = 'cruise' | 'ready' | 'wall' | 'after' | 'stuck'

export type FlightEvent =
  | { kind: 'flap' }
  | { kind: 'go' }
  | { kind: 'spawn' }
  | { kind: 'wall' }
  | { kind: 'pick'; pick: 'star' | 'shell'; x: number; y: number }
  | { kind: 'bonk'; x: number; y: number }
  | { kind: 'splash'; x: number; y: number }
  | { kind: 'wiped' }
  | { kind: 'choose'; index: number; right: boolean }
  | { kind: 'stuck' }

export interface Carry {
  hearts: number
  points: number
  stars: number
}

export interface Flight {
  t: number
  y: number
  vy: number
  /** Scroll speed now (it eases back after a knock-back) and the distance flown. */
  speed: number
  dist: number
  columns: Column[]
  nextId: number
  phase: Phase
  /** Flying by itself: at the start, after an answer, until the Student taps. */
  autopilot: boolean
  /** The round's start: nothing moves until the first tap. */
  waitTap: boolean
  /** Keys 1–4: fly to that gap once the wall is the next column (or -1). */
  steer: number
  lastFlap: number
  safe: number
  hearts: number
  points: number
  stars: number
  /** This question: answers, the right one, empties so far, the gap chosen, the gap closed. */
  choices: number
  right: number
  spawned: number
  chosen: number
  closed: number
  /** Slower for the first questions and for calm motion. */
  ease: number
  /** The last empty gap's centre (the next one stays near it). */
  lastGap: number
  seed: number
  events: FlightEvent[]
}

/** A small seeded random (so a round can be replayed in tests). */
function rand(f: Flight): number {
  f.seed = (f.seed * 16807) % 2147483647
  return (f.seed - 1) / 2147483646
}

export function carryOf(f: Flight): Carry {
  return { hearts: f.hearts, points: f.points, stars: f.stars }
}

function clone(f: Flight): Flight {
  return { ...f, columns: f.columns.map((c) => ({ ...c, gaps: c.gaps.slice() })), events: [] }
}

/** The answer gaps' centres for n answers between top and sea. */
export function wallGaps(L: Layout, n: number): { gaps: number[]; gapH: number } {
  const span = L.sea - L.top
  const gapH = Math.min(L.wallGap, span / n - (L.short ? 12 : 30))
  return { gaps: Array.from({ length: n }, (_, i) => L.top + (span * (i + 0.5)) / n), gapH }
}

function emptyColumn(f: Flight, L: Layout, x: number, grow: number): Column {
  const lo = L.top + L.emptyGap / 2 + 14 * L.k
  const hi = L.sea - L.emptyGap / 2 - 14 * L.k
  const reach = (L.sea - L.top) * 0.26
  const from = Math.max(lo, Math.min(hi, f.lastGap))
  const g = Math.max(lo, Math.min(hi, from + (rand(f) * 2 - 1) * reach))
  f.lastGap = g
  const n = f.nextId++
  return { id: n, kind: 'empty', x, gaps: [g], gapH: L.emptyGap, pick: n % 6 === 5 ? 'shell' : 'star', got: false, closed: -1, grow, lift: 0, open: false, passed: false }
}

function wallColumn(f: Flight, L: Layout, x: number): Column {
  const { gaps, gapH } = wallGaps(L, f.choices)
  return { id: f.nextId++, kind: 'wall', x, gaps, gapH, pick: null, got: false, closed: f.closed, grow: 1, lift: 0, open: false, passed: false }
}

/** Fill the screen ahead of the buddy with empty columns that grow in (round start, after an answer). */
function fillAhead(f: Flight, L: Layout) {
  const ahead = f.columns.filter((c) => !c.open && c.x > L.bx)
  let x = ahead.length ? Math.max(...ahead.map((c) => c.x)) + L.spacing : L.bx + L.spacing * 1.6
  while (x < L.w + L.wd && f.spawned < MIN_EMPTIES) {
    f.columns.push(emptyColumn(f, L, x, 0))
    f.spawned++
    x += L.spacing
  }
}

/** A new round: the buddy hovers by itself until the first tap. */
export function newFlight(L: Layout, opts: { carry?: Carry | null; seed?: number; ease?: number } = {}): Flight {
  const carry = opts.carry ?? { hearts: 3, points: 0, stars: 0 }
  const mid = (L.top + L.sea) / 2
  return {
    t: 0,
    y: mid,
    vy: 0,
    speed: 0,
    dist: 0,
    columns: [],
    nextId: 0,
    phase: 'after',
    autopilot: true,
    waitTap: true,
    steer: -1,
    lastFlap: -1,
    safe: 0,
    hearts: carry.hearts,
    points: carry.points,
    stars: carry.stars,
    choices: 4,
    right: 0,
    spawned: 0,
    chosen: -1,
    closed: -1,
    ease: opts.ease ?? 1,
    lastGap: mid,
    seed: Math.max(1, Math.floor(opts.seed ?? 1 + Math.random() * 2147483000)),
    events: [],
  }
}

/** A new question: empty columns start coming (the old dead-end gate lifts away). */
export function askQuestion(prev: Flight, L: Layout, choices: number, right: number, ease = prev.ease): Flight {
  const f = clone(prev)
  f.phase = 'cruise'
  f.choices = Math.max(1, choices)
  f.right = right
  f.spawned = 0
  f.chosen = -1
  f.closed = -1
  f.steer = -1
  f.ease = ease
  for (const c of f.columns) if (c.kind === 'gate') c.open = true
  fillAhead(f, L)
  return f
}

/** The Student tapped Ready: the answer wall comes after the next columns. */
export function ready(prev: Flight): Flight {
  if (prev.phase !== 'cruise') return prev
  return { ...prev, phase: 'ready', events: [] }
}

/** Keys 1–4: ask for the wall (if not yet) and fly to that gap once it is next. */
export function steerTo(prev: Flight, index: number): Flight {
  if (index < 0 || index >= prev.choices || index === prev.closed) return prev
  if (prev.phase !== 'cruise' && prev.phase !== 'ready' && prev.phase !== 'wall') return prev
  return { ...prev, phase: prev.phase === 'cruise' ? 'ready' : prev.phase, steer: index, events: [] }
}

/** Buddy Help: a banig closes one wrong gap (now, or when the wall comes). */
export function closeGap(prev: Flight, index: number): Flight {
  const f = clone(prev)
  f.closed = index
  if (f.steer === index) f.steer = -1
  for (const c of f.columns) if (c.kind === 'wall' && !c.passed) c.closed = index
  return f
}

/** The solid parts of a column, as rectangles [x0, y0, x1, y1]. */
export function solidRects(c: Column, L: Layout): [number, number, number, number][] {
  const half = (c.kind === 'wall' ? L.wd * 1.15 : c.kind === 'gate' ? L.wd * 0.8 : L.wd) / 2
  const x0 = c.x - half
  const x1 = c.x + half
  const topY = -40
  const botY = L.h + 40
  if (c.kind === 'gate') {
    if (c.open) return []
    return [[x0, topY, x1, botY]]
  }
  const out: [number, number, number, number][] = []
  let y = topY
  c.gaps.forEach((g, i) => {
    if (i === c.closed) return
    out.push([x0, y, x1, g - c.gapH / 2])
    y = g + c.gapH / 2
  })
  out.push([x0, y, x1, botY])
  return out.filter(([, a, , b]) => b > a)
}

function hurt(f: Flight, kind: 'bonk' | 'splash', L: Layout) {
  if (f.safe > 0 || f.autopilot) return
  f.safe = SAFE_TIME
  f.hearts -= 1
  f.events.push({ kind, x: L.bx, y: f.y })
  if (f.hearts <= 0) {
    f.hearts = 3
    f.points = Math.max(0, f.points - WIPE_COST)
    f.events.push({ kind: 'wiped' })
  }
}

/** The next column ahead of the buddy (not an open gate). */
function nextAhead(f: Flight, L: Layout): Column | undefined {
  let best: Column | undefined
  for (const c of f.columns) {
    if (c.open || c.x + L.wd < L.bx - L.r) continue
    if (c.kind === 'wall' && c.passed) continue
    if (!best || c.x < best.x) best = c
  }
  return best
}

/** Where the buddy flies by itself (autopilot, or keys 1–4 at the wall). */
function targetY(f: Flight, L: Layout): number | null {
  const mid = (L.top + L.sea) / 2
  if (f.phase === 'after' || f.phase === 'stuck') {
    const wall = f.columns.find((c) => c.kind === 'wall' && c.passed)
    if (wall && f.chosen >= 0 && wall.x > L.bx - L.spacing) return wall.gaps[f.chosen]
    return mid
  }
  const next = nextAhead(f, L)
  if (f.steer >= 0) {
    if (next?.kind === 'wall') return next.gaps[f.steer]
    return null
  }
  if (!f.autopilot) return null
  if (!next) return mid
  return next.gaps.length ? next.gaps[0] : mid
}

/** One fixed step. `flap` = the Student tapped since the last step. */
export function step(prev: Flight, input: { flap: boolean }, L: Layout): Flight {
  const f = clone(prev)
  const dt = STEP
  f.t += dt
  f.safe = Math.max(0, f.safe - dt)

  // ---------- Flapping ----------
  const control = f.phase === 'cruise' || f.phase === 'ready' || f.phase === 'wall'
  if (input.flap && control) {
    if (f.autopilot) {
      f.autopilot = false
      f.waitTap = false
      f.events.push({ kind: 'go' })
    }
    f.steer = -1
    f.vy = -L.flap
    f.lastFlap = f.t
    f.events.push({ kind: 'flap' })
  }
  // The autopilot hands over once a column comes near (a tap ends it sooner).
  if (f.autopilot && control && !f.waitTap) {
    const next = nextAhead(f, L)
    if (next && next.x - L.bx < L.spacing * 0.8) {
      f.autopilot = false
      f.events.push({ kind: 'go' })
    }
  }
  const aim = targetY(f, L)
  if (aim !== null && f.y > aim + 14 * L.k && f.vy > 0) {
    f.vy = -L.flap * 0.85
    f.lastFlap = f.t
  }

  // ---------- Falling ----------
  f.vy = Math.min(L.maxFall, f.vy + L.gravity * dt)
  f.y += f.vy * dt

  // ---------- Scrolling ----------
  const goal = f.phase === 'stuck' || f.waitTap ? 0 : L.speed * f.ease
  f.speed += (goal - f.speed) * Math.min(1, dt * 3)
  const dx = f.speed * dt
  f.dist += dx
  for (const c of f.columns) {
    c.x -= dx
    if (c.grow < 1) c.grow = Math.min(1, c.grow + dt * 2.5)
    if (c.open) c.lift = Math.min(1, c.lift + dt * 1.6)
  }
  f.columns = f.columns.filter((c) => c.x > -L.wd * 2 && !(c.open && c.lift >= 1))

  // ---------- Bamboo ----------
  for (const c of f.columns) {
    if (c.grow < 0.6) continue
    for (const [x0, y0, x1, y1] of solidRects(c, L)) {
      const nx = Math.max(x0, Math.min(x1, L.bx))
      const ny = Math.max(y0, Math.min(y1, f.y))
      const ddx = L.bx - nx
      const ddy = f.y - ny
      if (ddx * ddx + ddy * ddy >= L.r * L.r) continue
      if (c.kind === 'gate') {
        // The dead end: the buddy stops at the gate (no heart lost).
        const shift = L.bx + Math.sqrt(Math.max(0, L.r * L.r - ddy * ddy)) - x0
        for (const o of f.columns) o.x += shift
        f.speed = 0
        if (f.phase !== 'stuck') {
          f.phase = 'stuck'
          f.events.push({ kind: 'stuck' })
        }
        continue
      }
      if (L.bx >= x0 && L.bx <= x1) {
        // From above or below: back into the gap.
        if (f.y < (y0 + y1) / 2) {
          f.y = y0 - L.r
          f.vy = -L.flap * 0.55
        } else {
          f.y = y1 + L.r
          f.vy = Math.max(f.vy, 60 * L.k)
        }
      } else {
        // From the side: the world is pushed back.
        const reach = Math.sqrt(Math.max(0, L.r * L.r - ddy * ddy))
        const shift = L.bx < x0 ? L.bx + reach - x0 : L.bx - reach - x1
        for (const o of f.columns) o.x += shift
        f.speed = L.bx < x0 ? -L.speed * 0.7 : L.speed * 0.5
      }
      hurt(f, 'bonk', L)
    }
  }

  // ---------- Sea and sky ----------
  if (f.y + L.r > L.sea) {
    f.y = L.sea - L.r
    f.vy = -L.flap * 1.1
    hurt(f, 'splash', L)
  }
  if (f.y - L.r < L.top) {
    f.y = L.top + L.r
    f.vy = Math.max(0, f.vy)
  }

  // ---------- Stars and shells ----------
  for (const c of f.columns) {
    if (c.kind !== 'empty' || !c.pick || c.got || c.grow < 1) continue
    const ddx = c.x - L.bx
    const ddy = c.gaps[0] - f.y
    const reach = L.r + 16 * L.k
    if (ddx * ddx + ddy * ddy < reach * reach) {
      c.got = true
      f.points += c.pick === 'shell' ? SHELL_POINTS : STAR_POINTS
      f.stars += 1
      f.events.push({ kind: 'pick', pick: c.pick, x: c.x, y: c.gaps[0] })
    }
  }

  // ---------- The answer wall ----------
  for (const c of f.columns) {
    if (c.kind !== 'wall' || c.passed || c.x > L.bx) continue
    c.passed = true
    let index = 0
    c.gaps.forEach((g, i) => {
      if (i !== c.closed && (index === c.closed || Math.abs(g - f.y) < Math.abs(c.gaps[index] - f.y))) index = i
    })
    const right = index === f.right
    f.chosen = index
    f.phase = 'after'
    f.autopilot = true
    f.steer = -1
    if (right) f.points += RIGHT_POINTS
    else f.columns.push({ id: f.nextId++, kind: 'gate', x: c.x + L.gateDist, gaps: [], gapH: 0, pick: null, got: false, closed: -1, grow: 0, lift: 0, open: false, passed: false })
    f.events.push({ kind: 'choose', index, right })
  }

  // ---------- New columns ----------
  if (f.phase === 'cruise' || f.phase === 'ready') {
    const spawnX = L.w + L.wd
    const wantWall = f.phase === 'ready' && f.spawned >= MIN_EMPTIES
    const gap = wantWall ? L.wallSpacing : L.spacing
    const last = f.columns.reduce<Column | undefined>((m, c) => (!c.open && (!m || c.x > m.x) ? c : m), undefined)
    if (!last || last.x <= spawnX - gap) {
      const x = last ? last.x + gap : spawnX
      if (wantWall) {
        f.columns.push(wallColumn(f, L, x))
        f.phase = 'wall'
        f.events.push({ kind: 'wall' })
      } else {
        f.columns.push(emptyColumn(f, L, x, 1))
        f.spawned++
        f.events.push({ kind: 'spawn' })
      }
    }
  }
  return f
}

/** The wing's angle now (degrees): a quick down-stroke after each flap, a soft flutter between. */
export function wingAngle(f: Flight): number {
  const since = f.t - f.lastFlap
  if (f.lastFlap >= 0 && since < 0.26) return -30 + 58 * Math.sin((Math.PI * since) / 0.26)
  return -24 + 7 * Math.sin(f.t * 9)
}

/** The buddy's tilt (degrees): nose up when rising, down when falling. */
export function tiltOf(f: Flight, L: Layout): number {
  if (f.phase === 'stuck') return 12
  return Math.max(-14, Math.min(24, (f.vy / L.maxFall) * 24))
}

/** A careful pilot (dev screens, the demo moments): flap when below the next gap, or the answer gap `want`. */
export function pilot(f: Flight, L: Layout, want = -1): boolean {
  const next = nextAhead(f, L)
  let aim = (L.top + L.sea) / 2
  if (next?.kind === 'wall') aim = next.gaps[Math.max(0, want)]
  else if (next?.gaps.length) aim = next.gaps[0]
  return f.y > aim + 16 * L.k && f.vy > 0
}
