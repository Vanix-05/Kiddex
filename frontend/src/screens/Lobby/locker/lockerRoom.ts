/**
 * Locker room layout, collision footprints, and interaction targets (in floor tiles).
 * Matches the angled 2D room: warm wood floor, cream walls, frosted arched
 * left window, plain central oval mat, and one shared-frame dual metal locker
 * unit against the back-right wall.
 */

export interface LockerRect {
  x0: number
  y0: number
  x1: number
  y1: number
}

export interface LockerPoint {
  x: number
  y: number
}

export type LockerId = 'dressUp' | 'starShop'

/** Room dimensions in floor tiles (diagonal angled 2D view). */
export const LOCKER_RW = 10
export const LOCKER_RD = 10
/** Wall height in world px (matches projection.ts WALL). */
export const LOCKER_WALL = 150
/** Padding from perimeter walls so characters never clip wall edges or front rim. */
export const LOCKER_EDGE = 0.42

/** Plain cream oval mat in the center of the wooden floor. */
export const LOCKER_MAT = { x: 5.0, y: 5.0, r: 1.58 } as const

/** Companion starts centered on the floor mat upon entering Locker. */
export const LOCKER_START: LockerPoint = { x: LOCKER_MAT.x, y: LOCKER_MAT.y }

/** Frosted arched wooden window centered on the back-left wall. */
export const LOCKER_WINDOW = { y0: 3.1, y1: 5.3, z0: 54, z1: 126 } as const

/**
 * Shared-frame two-compartment metal locker against the back-right wall (y = 0).
 * Left: teal Dress Up. Right: blue-gray Star Shop.
 */
export const LOCKER_UNIT = {
  x0: 0.45,
  xMid: 1.75,
  x1: 3.05,
  y0: 0,
  y1: 0.72,
  h: 132,
} as const

/** Open vented doors swung forward-left (Dress Up) and forward-right (Star Shop). */
export const LOCKER_DOORS = {
  dressUp: { hx: LOCKER_UNIT.x0, hy: LOCKER_UNIT.y1, tx: 0.30, ty: 1.60, h: 124 },
  starShop: { hx: LOCKER_UNIT.x1, hy: LOCKER_UNIT.y1, tx: 3.75, ty: 1.16, h: 124 },
} as const

/** Clear floor arrival spots directly in front of each locker compartment. */
export const LOCKER_TARGETS: Record<LockerId, { id: LockerId; label: string; spot: LockerPoint }> = {
  dressUp: {
    id: 'dressUp',
    label: 'Dress Up',
    spot: { x: 1.25, y: 1.50 },
  },
  starShop: {
    id: 'starShop',
    label: 'Star Shop',
    spot: { x: 2.28, y: 1.68 },
  },
}

/** Floor solids that block movement: the locker cabinet body and both open doors. */
export const LOCKER_SOLIDS: readonly LockerRect[] = [
  // Shared metal locker cabinet body
  { x0: LOCKER_UNIT.x0, y0: LOCKER_UNIT.y0, x1: LOCKER_UNIT.x1, y1: LOCKER_UNIT.y1 },
  // Open vented Dress Up door (left, swinging forward-left)
  {
    x0: Math.min(LOCKER_DOORS.dressUp.hx, LOCKER_DOORS.dressUp.tx) - 0.04,
    y0: LOCKER_DOORS.dressUp.hy,
    x1: Math.max(LOCKER_DOORS.dressUp.hx, LOCKER_DOORS.dressUp.tx) + 0.04,
    y1: LOCKER_DOORS.dressUp.ty,
  },
  // Open vented Star Shop door (right, swinging forward-right)
  {
    x0: Math.min(LOCKER_DOORS.starShop.hx, LOCKER_DOORS.starShop.tx) - 0.04,
    y0: LOCKER_DOORS.starShop.hy,
    x1: Math.max(LOCKER_DOORS.starShop.hx, LOCKER_DOORS.starShop.tx) + 0.04,
    y1: LOCKER_DOORS.starShop.ty,
  },
]

const SOLID_PAD = 0.28

/** True if tile coordinates `(x, y)` lie on the wooden floor diamond (even near walls). */
export function insideLockerFloor(x: number, y: number): boolean {
  return x >= 0 && x <= LOCKER_RW && y >= 0 && y <= LOCKER_RD
}

/** True if `(x, y)` is clear of room walls, locker body, and open doors. */
export function isLockerFree(x: number, y: number): boolean {
  if (x < LOCKER_EDGE || x > LOCKER_RW - LOCKER_EDGE || y < LOCKER_EDGE || y > LOCKER_RD - LOCKER_EDGE) {
    return false
  }
  for (const s of LOCKER_SOLIDS) {
    if (x >= s.x0 - SOLID_PAD && x <= s.x1 + SOLID_PAD && y >= s.y0 - SOLID_PAD && y <= s.y1 + SOLID_PAD) {
      return false
    }
  }
  return true
}
