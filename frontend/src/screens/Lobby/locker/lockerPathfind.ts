/**
 * A* + line-of-sight pathfinding on Locker's walkable wooden floor grid.
 * Keeps movement on the wood floor while steering cleanly around the
 * locker frame and both open vented doors.
 */
import { LOCKER_RD, LOCKER_RW, isLockerFree, type LockerPoint } from './lockerRoom'

const CELL = 0.25
const COLS = Math.round(LOCKER_RW / CELL)
const ROWS = Math.round(LOCKER_RD / CELL)
const SQRT2 = Math.SQRT2

const grid = new Uint8Array(COLS * ROWS)
for (let j = 0; j < ROWS; j++) {
  for (let i = 0; i < COLS; i++) {
    grid[j * COLS + i] = isLockerFree((i + 0.5) * CELL, (j + 0.5) * CELL) ? 0 : 1
  }
}

const clamp = (v: number, max: number) => Math.min(max, Math.max(0, v))
const cellOf = (x: number, y: number): [number, number] => [
  clamp(Math.floor(x / CELL), COLS - 1),
  clamp(Math.floor(y / CELL), ROWS - 1),
]
const centerOf = (n: number): LockerPoint => ({
  x: ((n % COLS) + 0.5) * CELL,
  y: (Math.floor(n / COLS) + 0.5) * CELL,
})

function nearestFreeCell(i: number, j: number): number | null {
  if (!grid[j * COLS + i]) return j * COLS + i
  for (let r = 1; r < 28; r++) {
    for (let dj = -r; dj <= r; dj++) {
      for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue
        const a = i + di
        const b = j + dj
        if (a >= 0 && b >= 0 && a < COLS && b < ROWS && !grid[b * COLS + a]) {
          return b * COLS + a
        }
      }
    }
  }
  return null
}

/** True when a straight line between `a` and `b` stays entirely walkable. */
export function lineLockerFree(ax: number, ay: number, bx: number, by: number): boolean {
  const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.08))
  for (let k = 1; k <= steps; k++) {
    const t = k / steps
    if (!isLockerFree(ax + (bx - ax) * t, ay + (by - ay) * t)) return false
  }
  return true
}

class MinHeap {
  private items: [number, number][] = []
  get size() {
    return this.items.length
  }
  push(priority: number, cell: number) {
    const h = this.items
    h.push([priority, cell])
    let i = h.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (h[p][0] <= h[i][0]) break
      ;[h[p], h[i]] = [h[i], h[p]]
      i = p
    }
  }
  pop(): number {
    const h = this.items
    const top = h[0]
    const last = h.pop()!
    if (h.length) {
      h[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        const r = l + 1
        let m = i
        if (l < h.length && h[l][0] < h[m][0]) m = l
        if (r < h.length && h[r][0] < h[m][0]) m = r
        if (m === i) break
        ;[h[m], h[i]] = [h[i], h[m]]
        i = m
      }
    }
    return top[1]
  }
}

const STEPS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQRT2],
  [1, -1, SQRT2],
  [-1, 1, SQRT2],
  [-1, -1, SQRT2],
] as const

/**
 * Finds a walkable path of tile points from `(sx, sy)` toward `(tx, ty)`.
 * If `(tx, ty)` lands inside a wall or locker solid, targets the nearest free floor spot.
 */
export function findLockerPath(sx: number, sy: number, tx: number, ty: number): LockerPoint[] | null {
  const start = nearestFreeCell(...cellOf(sx, sy))
  const goal = nearestFreeCell(...cellOf(tx, ty))
  if (start === null || goal === null) return null

  const end = isLockerFree(tx, ty) ? { x: tx, y: ty } : centerOf(goal)
  if (isLockerFree(sx, sy) && lineLockerFree(sx, sy, end.x, end.y)) return [end]
  if (start === goal) return [end]

  const n = COLS * ROWS
  const cost = new Float32Array(n).fill(Infinity)
  const parent = new Int32Array(n).fill(-1)
  const seen = new Uint8Array(n)
  const heap = new MinHeap()
  const gx = goal % COLS
  const gy = Math.floor(goal / COLS)

  cost[start] = 0
  heap.push(Math.hypot(gx - (start % COLS), gy - Math.floor(start / COLS)), start)

  while (heap.size) {
    const cur = heap.pop()
    if (seen[cur]) continue
    seen[cur] = 1
    if (cur === goal) break
    const cx = cur % COLS
    const cy = Math.floor(cur / COLS)
    for (const [dx, dy, d] of STEPS) {
      const nx = cx + dx
      const ny = cy + dy
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue
      const next = ny * COLS + nx
      if (grid[next]) continue
      if (dx && dy && (grid[cy * COLS + nx] || grid[ny * COLS + cx])) continue
      const g = cost[cur] + d
      if (g < cost[next]) {
        cost[next] = g
        parent[next] = cur
        heap.push(g + Math.hypot(gx - nx, gy - ny), next)
      }
    }
  }
  if (parent[goal] < 0) return null

  const raw: LockerPoint[] = [{ x: sx, y: sy }]
  const chain: LockerPoint[] = []
  for (let c = goal; c !== start; c = parent[c]) chain.push(centerOf(c))
  chain.reverse()
  if (chain.length) chain[chain.length - 1] = end
  raw.push(...chain)

  const smooth: LockerPoint[] = []
  let i = 0
  while (i < raw.length - 1) {
    let j = raw.length - 1
    while (j > i + 1 && !lineLockerFree(raw[i].x, raw[i].y, raw[j].x, raw[j].y)) j--
    smooth.push(raw[j])
    i = j
  }
  return smooth
}
