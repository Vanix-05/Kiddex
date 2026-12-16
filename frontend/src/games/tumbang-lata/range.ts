/**
 * Tirador's range: the world, the towers and the physics (matter-js), with no
 * React and no DOM, so it can be tested.
 *
 * World units: x grows to the right, y grows down, the ground is at GROUND_Y.
 * The slingshot stands on the left; four towers of bamboo, crates and palayok
 * stand on their own hills to the right, far enough apart that one falling
 * tower can't knock over another. Each tower holds an answer sign on top.
 * The first sign that falls is the answer. Birds never run out.
 */
import Matter from 'matter-js'

const { Bodies, Body, Composite, Engine } = Matter

export const WORLD_W = 1560
export const GROUND_Y = 700
export const HILL_H = 40
/** A hill's flat top and its foot (world units). */
export const HILL_TOP = 220
export const HILL_BOTTOM = 300
export const TOWER_X = [640, 900, 1160, 1420] as const
export const SLING = { x: 170, y: GROUND_Y - 150 }
/** How far back the bird can be pulled, and how fast that throws it (world units a step). */
export const MAX_PULL = 130
export const MAX_SPEED = 22
export const POWER = MAX_SPEED / MAX_PULL
/** matter-js gravity per step at 60 steps a second (gravity 1, scale 0.001). */
export const STEP_MS = 1000 / 60
export const G_STEP = 0.001 * STEP_MS * STEP_MS
/** A sign counts as fallen when it is knocked this far off its spot, or lies on its side and is still. */
export const FALL_DROP = 90
export const SIGN_W = 104
export const SIGN_H = 34

export type PieceKind = 'post' | 'plank' | 'crate' | 'pot' | 'sign'
export type BirdKind = 'maya' | 'split' | 'heavy'
export const BIRD_ORDER: readonly BirdKind[] = ['maya', 'split', 'heavy']
export const BIRD_R: Record<BirdKind, number> = { maya: 18, split: 15, heavy: 23 }

export interface Piece {
  kind: PieceKind
  tower: number
  x: number
  y: number
  w: number
  h: number
}

/**
 * The four tower shapes (bottom up): a bamboo frame, crates, palayok, a mix.
 * Each layer sits exactly on the one below it, so the towers stand still.
 */
export function towerPieces(tower: number, shape = tower % 4): Piece[] {
  const cx = TOWER_X[tower]
  const out: Piece[] = []
  let base = GROUND_Y - HILL_H
  const add = (kind: PieceKind, dx: number, w: number, h: number, on = base) => {
    out.push({ kind, tower, x: cx + dx, y: on - h / 2, w, h })
  }
  const layer = (h: number) => {
    base -= h
  }
  if (shape === 0) {
    add('post', -45, 16, 110)
    add('post', 45, 16, 110)
    add('crate', 0, 50, 50)
    layer(110)
    add('plank', 0, 130, 16)
    layer(16)
    add('post', -35, 16, 80)
    add('post', 35, 16, 80)
    layer(80)
    add('plank', 0, 110, 16)
    layer(16)
  } else if (shape === 1) {
    add('crate', -27, 52, 52)
    add('crate', 27, 52, 52)
    layer(52)
    add('plank', 0, 120, 16)
    layer(16)
    add('crate', -25, 48, 48)
    add('crate', 25, 48, 48)
    layer(48)
    add('plank', 0, 110, 16)
    layer(16)
    add('crate', 0, 46, 46)
    layer(46)
    add('plank', 0, 90, 16)
    layer(16)
  } else if (shape === 2) {
    add('pot', -30, 46, 44)
    add('pot', 30, 46, 44)
    layer(44)
    add('plank', 0, 124, 16)
    layer(16)
    add('pot', -26, 44, 42)
    add('pot', 26, 44, 42)
    layer(42)
    add('plank', 0, 110, 16)
    layer(16)
    add('pot', 0, 44, 42)
    layer(42)
    add('plank', 0, 90, 16)
    layer(16)
  } else {
    add('post', -48, 16, 120)
    add('post', 48, 16, 120)
    add('pot', 0, 46, 44)
    layer(120)
    add('plank', 0, 134, 16)
    layer(16)
    add('crate', -26, 50, 50)
    add('crate', 26, 50, 50)
    layer(50)
    add('plank', 0, 116, 16)
    layer(16)
  }
  add('sign', 0, SIGN_W, SIGN_H)
  return out
}

/** Where a tower's sign rests (its centre). */
export function signRest(tower: number): { x: number; y: number } {
  const s = towerPieces(tower).find((p) => p.kind === 'sign')!
  return { x: s.x, y: s.y }
}

/* ---------------- Aiming (pure) ---------------- */

export interface Vec {
  x: number
  y: number
}

/** A pull (from the slingshot, pointing back) to a launch velocity (forward). */
export function launchOf(pull: Vec): Vec {
  const len = Math.hypot(pull.x, pull.y)
  const k = len > MAX_PULL ? MAX_PULL / len : 1
  return { x: -pull.x * k * POWER, y: -pull.y * k * POWER }
}

export function clampPull(pull: Vec): Vec {
  const len = Math.hypot(pull.x, pull.y)
  if (len <= MAX_PULL) return pull
  return { x: (pull.x * MAX_PULL) / len, y: (pull.y * MAX_PULL) / len }
}

/** Where the bird goes, step by step (no air, no bounce): the dotted aim line. */
export function preview(from: Vec, v: Vec, steps = 70, every = 3): Vec[] {
  const out: Vec[] = []
  let x = from.x
  let y = from.y
  const vx = v.x
  let vy = v.y
  for (let i = 1; i <= steps * every; i++) {
    vy += G_STEP
    x += vx
    y += vy
    if (i % every === 0) out.push({ x, y })
    if (y > GROUND_Y || x > WORLD_W + 100) break
  }
  return out
}

/** The top of a tower (smallest y of its pieces). */
export function towerTop(tower: number): number {
  return Math.min(...towerPieces(tower).map((p) => p.y - p.h / 2))
}

/**
 * The pull that sends the bird from the slingshot through a target point
 * (keys 1–4 aim at that tower's sign). Picks the flattest arc that clears
 * every tower in front of the target.
 */
export function pullToward(target: Vec, from: Vec = SLING): Vec {
  const dx = target.x - from.x
  const dy = target.y - from.y // + = below
  const before = TOWER_X.map((x, t) => ({ x, top: towerTop(t) })).filter((tw) => tw.x < target.x - 60)
  let fallback: Vec | null = null
  for (let deg = 20; deg <= 75; deg += 1) {
    const th = (deg * Math.PI) / 180
    const denom = 2 * Math.cos(th) ** 2 * (dx * Math.tan(th) + dy)
    if (denom <= 0) continue
    const v = Math.sqrt((G_STEP * dx * dx) / denom)
    if (v > MAX_SPEED) continue
    const pull = { x: (-Math.cos(th) * v) / POWER, y: (Math.sin(th) * v) / POWER }
    fallback ??= pull
    const path = preview(from, launchOf(pull), 200, 1)
    const clear = before.every((tw) => path.every((q) => Math.abs(q.x - tw.x) > 90 || q.y < tw.top - 40))
    if (clear) return pull
  }
  return fallback ?? { x: -MAX_PULL * Math.cos(Math.PI / 4), y: MAX_PULL * Math.sin(Math.PI / 4) }
}

/* ---------------- The physics world ---------------- */

export interface Range {
  engine: Matter.Engine
  /** Every tower piece's body, by piece index (pieces[i]). */
  pieces: Piece[]
  bodies: Matter.Body[]
  /** The sign body of each tower. */
  signs: Matter.Body[]
  signRest: Vec[]
  /** Birds flying or lying around this question. */
  birds: { body: Matter.Body; kind: BirdKind }[]
  /** The first tower whose sign fell, or -1. */
  fallen: number
  /** Pieces already counted as knocked (points once each). */
  knocked: Set<number>
  /** The tower tied down by Buddy Help, or -1. */
  tied: number
}

const MATERIAL: Record<PieceKind, { density: number; friction: number }> = {
  post: { density: 0.0012, friction: 0.9 },
  plank: { density: 0.0012, friction: 0.9 },
  crate: { density: 0.0016, friction: 0.9 },
  pot: { density: 0.0024, friction: 0.9 },
  sign: { density: 0.001, friction: 0.9 },
}

/** A hill under each tower: a low, wide trapezoid (static). */
function hill(x: number): Matter.Body {
  const top = HILL_TOP
  const bottom = HILL_BOTTOM
  const b = Bodies.fromVertices(
    x,
    GROUND_Y - HILL_H / 2,
    [
      [
        { x: -bottom / 2, y: HILL_H / 2 },
        { x: -top / 2, y: -HILL_H / 2 },
        { x: top / 2, y: -HILL_H / 2 },
        { x: bottom / 2, y: HILL_H / 2 },
      ],
    ],
    { isStatic: true, friction: 1, label: 'hill' },
  )
  // fromVertices centres the body on its centroid: move it so the flat top is
  // exactly where the towers stand.
  Body.setPosition(b, { x, y: b.position.y + (GROUND_Y - HILL_H - b.bounds.min.y) })
  return b
}

/** A fresh range for one question: n towers (2–4), standing still. */
export function newRange(n: number): Range {
  const engine = Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8 })
  const pieces: Piece[] = []
  for (let t = 0; t < n; t++) pieces.push(...towerPieces(t))
  const bodies = pieces.map((p) =>
    Bodies.rectangle(p.x, p.y, p.w, p.h, {
      ...MATERIAL[p.kind],
      frictionStatic: 1.2,
      restitution: 0.05,
      label: p.kind,
      sleepThreshold: 40,
    }),
  )
  bodies.forEach((b) => Body.setStatic(b, false))
  const ground = Bodies.rectangle(WORLD_W / 2, GROUND_Y + 50, WORLD_W * 3, 100, { isStatic: true, friction: 1, label: 'ground' })
  const hills = TOWER_X.slice(0, n).map(hill)
  Composite.add(engine.world, [ground, ...hills, ...bodies])
  // Start asleep: a tower only moves when something hits it.
  bodies.forEach((b) => Matter.Sleeping.set(b, true))
  const signs = bodies.filter((_, i) => pieces[i].kind === 'sign')
  return {
    engine,
    pieces,
    bodies,
    signs,
    signRest: signs.map((s) => ({ x: s.position.x, y: s.position.y })),
    birds: [],
    fallen: -1,
    knocked: new Set(),
    tied: -1,
  }
}

/** Buddy Help: a tower is tied down (static): birds bounce off it, its sign never falls. */
export function tieDown(r: Range, tower: number) {
  r.tied = tower
  r.bodies.forEach((b, i) => {
    if (r.pieces[i].tower === tower) Body.setStatic(b, true)
  })
}

/** Throw a bird from the slingshot. */
export function launch(r: Range, kind: BirdKind, v: Vec, from: Vec = SLING): Matter.Body {
  const body = Bodies.circle(from.x, from.y, BIRD_R[kind], {
    density: kind === 'heavy' ? 0.012 : 0.004,
    friction: 0.6,
    frictionAir: 0,
    restitution: 0.3,
    label: 'bird',
  })
  Body.setVelocity(body, v)
  Composite.add(r.engine.world, body)
  r.birds.push({ body, kind })
  return body
}

/** The blue maya splits into three (tap while it flies). */
export function split(r: Range, bird: Matter.Body): Matter.Body[] {
  const v = bird.velocity
  const out: Matter.Body[] = []
  for (const turn of [-0.22, 0.22]) {
    const c = Math.cos(turn)
    const s = Math.sin(turn)
    const nb = Bodies.circle(bird.position.x, bird.position.y + turn * 40, BIRD_R.split * 0.8, {
      density: 0.004,
      friction: 0.6,
      frictionAir: 0,
      restitution: 0.3,
      label: 'bird',
    })
    Body.setVelocity(nb, { x: v.x * c - v.y * s, y: v.x * s + v.y * c })
    Composite.add(r.engine.world, nb)
    r.birds.push({ body: nb, kind: 'split' })
    out.push(nb)
  }
  return out
}

export type RangeEvent = { kind: 'fall'; tower: number } | { kind: 'knock'; piece: number }

/** One fixed step (1/60 s). Returns what happened: a sign fell (first only), pieces knocked. */
export function step(r: Range): RangeEvent[] {
  Engine.update(r.engine, STEP_MS)
  const events: RangeEvent[] = []
  r.bodies.forEach((b, i) => {
    const p = r.pieces[i]
    if (p.tower === r.tied || r.knocked.has(i) || p.kind === 'sign') return
    const moved = Math.hypot(b.position.x - p.x, b.position.y - p.y)
    if (moved > 30 || Math.abs(b.angle) > 0.6) {
      r.knocked.add(i)
      events.push({ kind: 'knock', piece: i })
    }
  })
  if (r.fallen < 0) {
    r.signs.forEach((_, t) => {
      if (r.fallen >= 0 || t === r.tied) return
      if (signFell(r, t)) {
        r.fallen = t
        events.push({ kind: 'fall', tower: t })
      }
    })
  }
  return events
}

/** A sign has fallen: it is knocked far off its spot, or lies on its side and has stopped. */
export function signFell(r: Range, tower: number): boolean {
  const s = r.signs[tower]
  const rest = r.signRest[tower]
  const off = Math.hypot(s.position.x - rest.x, s.position.y - rest.y)
  const side = Math.abs(Math.sin(s.angle)) > 0.94
  return off > FALL_DROP || (side && s.speed < 0.4) || s.position.y > GROUND_Y + 40
}

/** Is everything still (the shot is over)? */
export function settled(r: Range): boolean {
  const birdsStill = r.birds.every((b) => b.body.speed < 0.25 || b.body.position.x > WORLD_W + 200 || b.body.position.x < -200 || b.body.position.y > GROUND_Y + 200)
  const piecesStill = r.bodies.every((b) => b.isSleeping || b.isStatic || b.speed < 0.2)
  return birdsStill && piecesStill
}

/** Take the old birds away before the next one. */
export function clearBirds(r: Range) {
  r.birds.forEach((b) => Composite.remove(r.engine.world, b.body))
  r.birds = []
}

/** Points for a right answer: fewer birds, more points. */
export function answerPoints(birds: number): number {
  return Math.max(60, 150 - (Math.max(1, birds) - 1) * 30)
}
export const KNOCK_POINTS = 10
