/**
 * Sipa's court: a pure, testable bounce simulation (no React, no DOM).
 *
 * Everything is in the board's design px. The Student slides the bilao
 * (woven tray) along the bottom; the sipa bounces off the court's walls, the
 * fiesta tiles (points, power-ups) and the answer bricks. Where the sipa lands
 * on the bilao sets the bounce angle (the middle sends it straight up, the
 * rim sends it sideways), like every bounce-and-break arcade game.
 *
 * An answer counts only when the sipa hits the SAME answer brick twice in a
 * row: the first hit cracks it, the second breaks it. Hitting another answer
 * brick moves the crack there; a miss heals it. So a lucky bounce never
 * answers. A brick turned to stone (Buddy Help) only bounces.
 * A missed sipa costs a heart, never an answer; with no hearts left some
 * points wash away and the hearts come back. The answers have no timer: the
 * sipa just keeps bouncing.
 */

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Layout {
  /** The court's inner walls (the sipa bounces off these). */
  left: number
  right: number
  top: number
  /** Below this the sipa is lost. */
  floor: number
  bricks: Rect[]
  tiles: Rect[]
  /** The bilao's centre line and its half width (before Wide). */
  padY: number
  padHalf: number
  /** Half the bilao's thickness. */
  padRy: number
  ball: number
  /** Sipa speed, design px a second, before the rally speeds it up. */
  speed: number
}

export const TILE_COLS = { normal: 16, short: 12 }
export const TILE_ROWS = 2
export const HEARTS = 3
export const TILE_POINTS = 10
export const STAR_POINTS = 30
export const RIGHT_POINTS = 50
export const WIPED_POINTS = 30
export const WIDE_S = 8
export const WIDE_K = 1.4
/** The most a bounce turns away from straight up (degrees). */
export const MAX_ANGLE = 62
/** Each bounce in a rally adds this much speed, up to RALLY_CAP bounces. */
export const RALLY_SPEEDUP = 0.03
export const RALLY_CAP = 15
/** The sipa never flies flatter than this share of its speed (no endless side to side). */
const MIN_UP = 0.34
const PAD_SPEED = 900

/**
 * Where everything sits. Laptop: the court starts right of the buddy column
 * (x 322); phone: the court is the left part, the buddy column on the right.
 * The court is drawn a little zoomed out (short bricks and tiles, a small
 * sipa and bilao) so the sipa has room to fly without the bilao at the edge.
 */
export function layoutOf(w: number, h: number, short: boolean, n: number, long = false): Layout {
  const base = short
    ? { left: 18, right: 606, top: 134, brickY: 142, brickH: 42, tileY: 192, tileH: 11, tileGap: 4, pad: 10, gap: 10, ball: 9, padHalf: 50, padRy: 7 }
    : { left: 350, right: w - 38, top: 282, brickY: 294, brickH: 76, tileY: 382, tileH: 22, tileGap: 7, pad: 18, gap: 18, ball: 16, padHalf: 90, padRy: 13 }
  // Long answers get taller bricks (the tiles move down with them).
  const grow = long ? (short ? 12 : 16) : 0
  const c = { ...base, brickH: base.brickH + grow, tileY: base.tileY + grow }
  // The bilao stays well above the screen's edge (thumbs, rounded phone corners).
  const padY = h - (short ? 52 : 70)
  const inner = c.right - c.left - c.pad * 2
  const bw = (inner - c.gap * (n - 1)) / n
  const bricks = Array.from({ length: n }, (_, i) => ({ x: c.left + c.pad + i * (bw + c.gap), y: c.brickY, w: bw, h: c.brickH }))
  const cols = short ? TILE_COLS.short : TILE_COLS.normal
  const tw = (inner - c.tileGap * (cols - 1)) / cols
  const tiles: Rect[] = []
  for (let r = 0; r < TILE_ROWS; r++) {
    for (let k = 0; k < cols; k++) tiles.push({ x: c.left + c.pad + k * (tw + c.tileGap), y: c.tileY + r * (c.tileH + c.tileGap), w: tw, h: c.tileH })
  }
  return {
    left: c.left,
    right: c.right,
    top: c.top,
    floor: h + c.ball * 2,
    bricks,
    tiles,
    padY,
    padHalf: c.padHalf,
    padRy: c.padRy,
    ball: c.ball,
    speed: (padY - c.top) * 0.95,
  }
}

export type Power = 'wide' | 'star'

export interface Court {
  x: number
  y: number
  vx: number
  vy: number
  /** The sipa rests on the bilao until served. */
  serving: boolean
  padX: number
  /** Seconds of Wide bilao left. */
  wide: number
  /** Tiles still standing, and which ones hold a power-up. */
  tiles: boolean[]
  powers: (Power | null)[]
  /** The answer brick hit once (cracked), or -1. */
  lock: number
  /** The brick Buddy Help turned to stone, or -1. */
  stone: number
  hearts: number
  points: number
  /** Bilao bounces since the last miss, and the best this round. */
  rally: number
  bestRally: number
  misses: number
  /** Slower sipa (first questions, calm motion). */
  ease: number
  /** The chosen brick, once answered. */
  chosen: number
  events: CourtEvent[]
}

export type CourtEvent =
  | { kind: 'serve' }
  | { kind: 'bounce' }
  | { kind: 'wall' }
  | { kind: 'tile'; index: number; power: Power | null }
  | { kind: 'crack'; index: number }
  | { kind: 'choose'; index: number }
  | { kind: 'stone'; index: number }
  | { kind: 'miss' }
  | { kind: 'wiped' }

export interface CourtInput {
  /** Where the bilao should be (mouse / finger), or null. */
  padTo: number | null
  /** Keys: -1 left, 1 right. */
  padDx: number
  /** Serve now, at this angle (degrees from straight up, + = right), or null. */
  serve: number | null
}

export const NO_INPUT: CourtInput = { padTo: null, padDx: 0, serve: null }

export interface Carry {
  hearts: number
  points: number
  rally: number
  bestRally: number
  misses: number
  padX?: number
}

/** A fresh court for one question. The tiles come back; hearts and points carry on. */
export function newCourt(L: Layout, opts: { carry?: Carry | null; ease?: number; random?: () => number } = {}): Court {
  const random = opts.random ?? Math.random
  const carry = opts.carry
  const n = L.tiles.length
  const powers: (Power | null)[] = Array.from({ length: n }, () => null)
  // One Wide and one star, in different halves of the court.
  const half = n / TILE_ROWS / 2
  const pick = (from: number) => Math.floor(random() * TILE_ROWS) * (n / TILE_ROWS) + from + Math.floor(random() * half)
  powers[pick(0)] = 'wide'
  powers[pick(half)] = 'star'
  const padX = clampPad(L, carry?.padX ?? (L.left + L.right) / 2, 1)
  return {
    x: padX,
    y: L.padY - L.padRy - L.ball,
    vx: 0,
    vy: 0,
    serving: true,
    padX,
    wide: 0,
    tiles: Array.from({ length: n }, () => true),
    powers,
    lock: -1,
    stone: -1,
    hearts: carry?.hearts ?? HEARTS,
    points: carry?.points ?? 0,
    rally: carry?.rally ?? 0,
    bestRally: carry?.bestRally ?? 0,
    misses: carry?.misses ?? 0,
    ease: opts.ease ?? 1,
    chosen: -1,
    events: [],
  }
}

export function carryOf(c: Court): Carry {
  return { hearts: c.hearts, points: c.points, rally: c.rally, bestRally: c.bestRally, misses: c.misses, padX: c.padX }
}

export function padHalfOf(L: Layout, c: Court): number {
  return L.padHalf * (c.wide > 0 ? WIDE_K : 1)
}

function clampPad(L: Layout, x: number, k: number): number {
  const half = L.padHalf * k
  return Math.max(L.left + half * 0.6, Math.min(L.right - half * 0.6, x))
}

export function speedOf(L: Layout, c: Court): number {
  return L.speed * c.ease * (1 + Math.min(c.rally, RALLY_CAP) * RALLY_SPEEDUP)
}

/** Serve angle that sends the sipa from the bilao to the middle of brick i (keys 1–4). */
export function angleTo(L: Layout, c: Court, i: number): number {
  const b = L.bricks[i]
  if (!b) return 0
  const dx = b.x + b.w / 2 - c.padX
  const dy = c.y - (b.y + b.h)
  const a = (Math.atan2(dx, dy) * 180) / Math.PI
  return Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, a))
}

function launch(c: Court, angle: number, speed: number) {
  const a = (Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle)) * Math.PI) / 180
  c.vx = Math.sin(a) * speed
  c.vy = -Math.cos(a) * speed
}

/** Circle vs rectangle: which way to bounce, or null when they don't touch. */
function hitRect(x: number, y: number, r: number, b: Rect): { nx: number; ny: number } | null {
  const cx = Math.max(b.x, Math.min(b.x + b.w, x))
  const cy = Math.max(b.y, Math.min(b.y + b.h, y))
  const dx = x - cx
  const dy = y - cy
  if (dx * dx + dy * dy > r * r) return null
  // Inside (very fast): push out the short way.
  if (dx === 0 && dy === 0) {
    const toL = x - b.x
    const toR = b.x + b.w - x
    const toT = y - b.y
    const toB = b.y + b.h - y
    const m = Math.min(toL, toR, toT, toB)
    return m === toL ? { nx: -1, ny: 0 } : m === toR ? { nx: 1, ny: 0 } : m === toT ? { nx: 0, ny: -1 } : { nx: 0, ny: 1 }
  }
  return Math.abs(dx) > Math.abs(dy) ? { nx: Math.sign(dx), ny: 0 } : { nx: 0, ny: Math.sign(dy) }
}

function bounceOff(c: Court, hit: { nx: number; ny: number }) {
  if (hit.nx !== 0 && Math.sign(c.vx) !== hit.nx) c.vx = -c.vx
  if (hit.ny !== 0 && Math.sign(c.vy) !== hit.ny) c.vy = -c.vy
}

/** Keep the sipa from flying almost flat. */
function steepen(c: Court) {
  const sp = Math.hypot(c.vx, c.vy)
  if (sp === 0) return
  if (Math.abs(c.vy) < sp * MIN_UP) {
    const vy = sp * MIN_UP * (c.vy < 0 ? -1 : 1)
    const vx = Math.sqrt(sp * sp - vy * vy) * Math.sign(c.vx || 1)
    c.vx = vx
    c.vy = vy
  }
}

/** One frame. Returns a new court; its events say what happened this frame. */
export function tick(prev: Court, input: CourtInput, dt: number, L: Layout): Court {
  const c: Court = { ...prev, tiles: prev.tiles, events: [] }
  if (c.chosen >= 0) return c
  const k = c.wide > 0 ? WIDE_K : 1
  // The bilao.
  if (input.padTo !== null) c.padX = clampPad(L, input.padTo, k)
  else if (input.padDx) c.padX = clampPad(L, c.padX + input.padDx * PAD_SPEED * dt, k)
  else c.padX = clampPad(L, c.padX, k)
  if (c.wide > 0) c.wide = Math.max(0, c.wide - dt)
  const half = padHalfOf(L, c)

  if (c.serving) {
    c.x = c.padX
    c.y = L.padY - L.padRy - L.ball
    if (input.serve !== null) {
      c.serving = false
      launch(c, input.serve, speedOf(L, c))
      c.events.push({ kind: 'serve' })
    }
    return c
  }

  const r = L.ball
  const sp = Math.hypot(c.vx, c.vy)
  const steps = Math.max(1, Math.ceil((sp * dt) / (r * 0.45)))
  const h = dt / steps
  let tiles = c.tiles
  for (let s = 0; s < steps; s++) {
    c.x += c.vx * h
    c.y += c.vy * h
    // Walls.
    if (c.x - r < L.left) {
      c.x = L.left + r
      c.vx = Math.abs(c.vx)
      c.events.push({ kind: 'wall' })
    } else if (c.x + r > L.right) {
      c.x = L.right - r
      c.vx = -Math.abs(c.vx)
      c.events.push({ kind: 'wall' })
    }
    if (c.y - r < L.top) {
      c.y = L.top + r
      c.vy = Math.abs(c.vy)
      c.events.push({ kind: 'wall' })
    }
    // Answer bricks.
    let hitSomething = false
    for (let i = 0; i < L.bricks.length && !hitSomething; i++) {
      const hit = hitRect(c.x, c.y, r, L.bricks[i])
      if (!hit) continue
      hitSomething = true
      bounceOff(c, hit)
      if (i === c.stone) {
        c.events.push({ kind: 'stone', index: i })
      } else if (c.lock === i) {
        c.chosen = i
        c.events.push({ kind: 'choose', index: i })
        return c
      } else {
        c.lock = i
        c.events.push({ kind: 'crack', index: i })
      }
    }
    // Tiles.
    for (let t = 0; t < L.tiles.length && !hitSomething; t++) {
      if (!tiles[t]) continue
      const hit = hitRect(c.x, c.y, r, L.tiles[t])
      if (!hit) continue
      hitSomething = true
      bounceOff(c, hit)
      if (tiles === c.tiles) tiles = [...tiles]
      tiles[t] = false
      const power = c.powers[t]
      c.points += TILE_POINTS + (power === 'star' ? STAR_POINTS : 0)
      if (power === 'wide') c.wide = WIDE_S
      c.events.push({ kind: 'tile', index: t, power })
    }
    // The bilao (only on the way down, only from above).
    if (c.vy > 0 && c.y + r >= L.padY - L.padRy && c.y - r <= L.padY + L.padRy && Math.abs(c.x - c.padX) <= half + r * 0.6) {
      const off = Math.max(-1, Math.min(1, (c.x - c.padX) / half))
      c.rally += 1
      c.bestRally = Math.max(c.bestRally, c.rally)
      c.y = L.padY - L.padRy - r
      launch(c, off * MAX_ANGLE, speedOf(L, c))
      c.events.push({ kind: 'bounce' })
    }
    steepen(c)
    // Lost.
    if (c.y - r > L.floor) {
      c.hearts -= 1
      c.misses += 1
      c.rally = 0
      c.lock = -1
      c.serving = true
      c.vx = 0
      c.vy = 0
      c.x = c.padX
      c.y = L.padY - L.padRy - r
      c.events.push({ kind: 'miss' })
      if (c.hearts <= 0) {
        c.hearts = HEARTS
        c.points = Math.max(0, c.points - WIPED_POINTS)
        c.events.push({ kind: 'wiped' })
      }
      break
    }
  }
  c.tiles = tiles
  return c
}

/** Buddy Help: brick i turns to stone (it only bounces now). */
export function toStone(c: Court, i: number): Court {
  return { ...c, stone: i, lock: c.lock === i ? -1 : c.lock }
}

/** The answer was right: points for it. */
export function scored(c: Court, right: boolean): Court {
  return right ? { ...c, points: c.points + RIGHT_POINTS } : c
}
