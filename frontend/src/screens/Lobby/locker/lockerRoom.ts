/**
 * Locker room layout, collision footprints, and interaction targets (in floor tiles).
 * Supports open/closed locker doors, reserved door-swing & entrance zones,
 * and dynamic solid furniture obstacle rects (while keeping rugs walkable).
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

export interface LockerDoorState {
  dressUp: boolean
  starShop: boolean
}

/** Room dimensions in floor tiles (expanded isometric 2D view). */
export const LOCKER_RW = 14
export const LOCKER_RD = 14
/** Wall height in world px (matches projection.ts WALL). */
export const LOCKER_WALL = 150
/** Padding from perimeter walls so characters never clip wall edges or front rim. */
export const LOCKER_EDGE = 0.42

/** Center point of the floor where the companion starts upon entering Locker. */
export const LOCKER_START: LockerPoint = { x: 7.0, y: 7.0 }

/** Frosted arched wooden window centered on the back-left wall. */
export const LOCKER_WINDOW = { y0: 4.7, y1: 7.0, z0: 54, z1: 126 } as const

/**
 * Dual metal locker unit against the back-right wall (y = 0).
 * Left: teal Dress Up. Right: slate blue Star Shop.
 */
export const LOCKER_UNIT = {
  x0: 0.45,
  xMid: 1.75,
  x1: 3.05,
  y0: 0,
  y1: 0.72,
  h: 132,
} as const

/** Open vented door leaf spans swung forward-left (Dress Up) and forward-right (Star Shop). */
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

const CABINET_RECT: LockerRect = {
  x0: LOCKER_UNIT.x0,
  y0: LOCKER_UNIT.y0,
  x1: LOCKER_UNIT.x1,
  y1: LOCKER_UNIT.y1,
}

const DRESS_DOOR_RECT: LockerRect = {
  x0: Math.min(LOCKER_DOORS.dressUp.hx, LOCKER_DOORS.dressUp.tx) - 0.04,
  y0: LOCKER_DOORS.dressUp.hy,
  x1: Math.max(LOCKER_DOORS.dressUp.hx, LOCKER_DOORS.dressUp.tx) + 0.04,
  y1: LOCKER_DOORS.dressUp.ty,
}

const SHOP_DOOR_RECT: LockerRect = {
  x0: Math.min(LOCKER_DOORS.starShop.hx, LOCKER_DOORS.starShop.tx) - 0.04,
  y0: LOCKER_DOORS.starShop.hy,
  x1: Math.max(LOCKER_DOORS.starShop.hx, LOCKER_DOORS.starShop.tx) + 0.04,
  y1: LOCKER_DOORS.starShop.ty,
}

/** Floor solids that block movement: always locker body, plus any open doors. */
export function lockerBaseSolids(doors: LockerDoorState = { dressUp: true, starShop: true }): LockerRect[] {
  const solids: LockerRect[] = [CABINET_RECT]
  if (doors.dressUp) solids.push(DRESS_DOOR_RECT)
  if (doors.starShop) solids.push(SHOP_DOOR_RECT)
  return solids
}

/**
 * Zones always kept clear from placed furniture/rugs so doors can always swing
 * cleanly and the companion can always walk into both locker entrances.
 */
export const LOCKER_RESERVED_ZONES: readonly LockerRect[] = [
  CABINET_RECT,
  // Dress Up door swing arc
  { x0: 0.15, y0: 0.68, x1: 0.80, y1: 1.72 },
  // Star Shop door swing arc
  { x0: 2.95, y0: 0.68, x1: 3.90, y1: 1.45 },
  // Dress Up entrance approach zone around (1.25, 1.50)
  { x0: 0.78, y0: 0.72, x1: 1.76, y1: 2.08 },
  // Star Shop entrance approach zone around (2.28, 1.68)
  { x0: 1.76, y0: 0.72, x1: 2.95, y1: 2.24 },
]

/** Default open-door solids kept exported for compatibility. */
export const LOCKER_SOLIDS: readonly LockerRect[] = [CABINET_RECT, DRESS_DOOR_RECT, SHOP_DOOR_RECT]

const SOLID_PAD = 0.28

/** True if tile coordinates `(x, y)` lie on the wooden floor diamond. */
export function insideLockerFloor(x: number, y: number): boolean {
  return x >= 0 && x <= LOCKER_RW && y >= 0 && y <= LOCKER_RD
}

export function rectsOverlap(a: LockerRect, b: LockerRect): boolean {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0
}

/**
 * True if `(x, y)` is clear of perimeter walls, locker cabinet, any open doors,
 * and any extra solid furniture rects (rugs are excluded so they stay walkable).
 */
export function isLockerFree(
  x: number,
  y: number,
  extraSolids: readonly LockerRect[] = [],
  doors: LockerDoorState = { dressUp: true, starShop: true },
): boolean {
  if (x < LOCKER_EDGE || x > LOCKER_RW - LOCKER_EDGE || y < LOCKER_EDGE || y > LOCKER_RD - LOCKER_EDGE) {
    return false
  }
  const baseSolids = lockerBaseSolids(doors)
  for (const s of baseSolids) {
    if (x >= s.x0 - SOLID_PAD && x <= s.x1 + SOLID_PAD && y >= s.y0 - SOLID_PAD && y <= s.y1 + SOLID_PAD) {
      return false
    }
  }
  for (const s of extraSolids) {
    if (x >= s.x0 - SOLID_PAD && x <= s.x1 + SOLID_PAD && y >= s.y0 - SOLID_PAD && y <= s.y1 + SOLID_PAD) {
      return false
    }
  }
  return true
}
