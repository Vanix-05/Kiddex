/**
 * Locker furniture catalog, free floor placement validation, solid collision
 * extraction, and per-student localStorage persistence.
 */
import { SHOP_ITEMS, type FurnitureId } from '../shop/shopItems'
import { findLockerPath } from './lockerPathfind'
import {
  LOCKER_RD,
  LOCKER_RESERVED_ZONES,
  LOCKER_RW,
  LOCKER_TARGETS,
  rectsOverlap,
  type LockerDoorState,
  type LockerPoint,
  type LockerRect,
} from './lockerRoom'

export type { FurnitureId }
/** 0 = as drawn (front faces down-left), 1 = flipped left-right (front faces down-right). */
export type FurnitureTurn = 0 | 1

export interface FurnitureCatalogItem {
  id: FurnitureId
  kind: 'solid' | 'rug'
  /** Width (along x when turn is 0) in floor tiles. */
  w: number
  /** Depth (along y when turn is 0) in floor tiles. */
  d: number
}

export interface PlacedFurniture {
  id: FurnitureId
  /** Center X in floor tiles. */
  x: number
  /** Center Y in floor tiles. */
  y: number
  turn: FurnitureTurn
}

export interface LockerRoomSavedState {
  /** Furniture this Student may place (free, unlocked by level, or bought): worked out from the session. */
  owned: FurnitureId[]
  placed: PlacedFurniture[]
  namesVisible: boolean
}

/** Each piece's floor footprint. Names, prices and pictures: shop/shopItems.ts. */
export const FURNITURE_CATALOG: Record<FurnitureId, FurnitureCatalogItem> = {
  rug: { id: 'rug', kind: 'rug', w: 2.6, d: 1.9 },
  banig: { id: 'banig', kind: 'rug', w: 2.4, d: 1.5 },
  stool: { id: 'stool', kind: 'solid', w: 0.9, d: 0.9 },
  plant: { id: 'plant', kind: 'solid', w: 0.9, d: 0.9 },
  bookshelf: { id: 'bookshelf', kind: 'solid', w: 1.9, d: 0.8 },
  chest: { id: 'chest', kind: 'solid', w: 1.4, d: 0.9 },
  beanbag: { id: 'beanbag', kind: 'solid', w: 1.2, d: 1.2 },
  bench: { id: 'bench', kind: 'solid', w: 1.9, d: 0.9 },
}

export const FURNITURE_ORDER: readonly FurnitureId[] = ['rug', 'stool', 'plant', 'bookshelf', 'chest', 'banig', 'beanbag', 'bench']

/** Free from day 1. */
export const STARTER_OWNED_FURNITURE: readonly FurnitureId[] = ['rug', 'stool']

/** Default layout keeps the middle clear. */
export const DEFAULT_PLACED_FURNITURE: readonly PlacedFurniture[] = [{ id: 'stool', x: 8.6, y: 1.8, turn: 0 }]

const FLOOR_WALL_MARGIN = 0.08
const STORAGE_PREFIX = 'kiddex.locker.room.v1:'

export function isFurnitureId(value: unknown): value is FurnitureId {
  return typeof value === 'string' && Object.hasOwn(SHOP_ITEMS, value) && SHOP_ITEMS[value as keyof typeof SHOP_ITEMS].kind === 'furniture'
}

export function snapCoord(v: number): number {
  return Math.round(v * 8) / 8
}

/** Flip left-right (each picture has one side: a quarter turn shows the same piece mirrored). */
export function nextTurn(turn: FurnitureTurn): FurnitureTurn {
  return turn === 0 ? 1 : 0
}

/** Footprint dimensions in tile X/Y: flipped, the long side runs along y. */
export function rotatedSize(id: FurnitureId, turn: FurnitureTurn): { w: number; d: number } {
  const def = FURNITURE_CATALOG[id]
  return turn === 1 ? { w: def.d, d: def.w } : { w: def.w, d: def.d }
}

/** Floor bounding box in tile coordinates for a placed or previewed furniture piece. */
export function furnitureBounds(item: Pick<PlacedFurniture, 'id' | 'x' | 'y' | 'turn'>): LockerRect {
  const { w, d } = rotatedSize(item.id, item.turn)
  return {
    x0: item.x - w / 2,
    y0: item.y - d / 2,
    x1: item.x + w / 2,
    y1: item.y + d / 2,
  }
}

/**
 * Validates whether `candidate` can be placed at `(candidate.x, candidate.y)`
 * without overlapping perimeter walls, reserved locker bodies / door swings /
 * entrances, or other solid (or conflicting) placed items.
 */
export function canPlaceFurniture(
  candidate: PlacedFurniture,
  placedList: readonly PlacedFurniture[],
  pathCheck?: { companionPos: LockerPoint; doors: LockerDoorState },
): boolean {
  const box = furnitureBounds(candidate)
  if (
    box.x0 < FLOOR_WALL_MARGIN ||
    box.x1 > LOCKER_RW - FLOOR_WALL_MARGIN ||
    box.y0 < FLOOR_WALL_MARGIN ||
    box.y1 > LOCKER_RD - FLOOR_WALL_MARGIN
  ) {
    return false
  }

  for (const reserved of LOCKER_RESERVED_ZONES) {
    if (rectsOverlap(box, reserved)) return false
  }

  const candKind = FURNITURE_CATALOG[candidate.id].kind
  for (const other of placedList) {
    if (other.id === candidate.id) continue
    const otherKind = FURNITURE_CATALOG[other.id].kind
    // Block overlaps involving solid furniture or overlapping items cleanly.
    if (candKind === 'solid' || otherKind === 'solid' || candKind === otherKind) {
      if (rectsOverlap(box, furnitureBounds(other))) return false
    }
  }

  // Ensure solid furniture never seals off the companion's path to either locker.
  if (candKind === 'solid' && pathCheck) {
    const nextPlaced = [...placedList.filter((p) => p.id !== candidate.id), candidate]
    const nextSolids = solidFurnitureRects(nextPlaced)
    const { companionPos, doors } = pathCheck
    const reachDress = findLockerPath(
      companionPos.x,
      companionPos.y,
      LOCKER_TARGETS.dressUp.spot.x,
      LOCKER_TARGETS.dressUp.spot.y,
      nextSolids,
      doors,
    )
    if (!reachDress) return false
    const reachShop = findLockerPath(
      companionPos.x,
      companionPos.y,
      LOCKER_TARGETS.starShop.spot.x,
      LOCKER_TARGETS.starShop.spot.y,
      nextSolids,
      doors,
    )
    if (!reachShop) return false
  }

  return true
}

/**
 * Solid furniture obstacle rects used for companion pathfinding.
 * Rugs (`kind === 'rug'`) are intentionally excluded so they remain walkable.
 */
export function solidFurnitureRects(placed: readonly PlacedFurniture[]): LockerRect[] {
  const out: LockerRect[] = []
  for (const item of placed) {
    if (FURNITURE_CATALOG[item.id].kind === 'solid') {
      out.push(furnitureBounds(item))
    }
  }
  return out
}

/**
 * Finds the nearest valid floor spot for `id` starting from `preferred`
 * (or the center of the room), used when tapping a tray item or turning near an edge.
 */
export function findFitSpot(
  id: FurnitureId,
  turn: FurnitureTurn,
  placedList: readonly PlacedFurniture[],
  preferred: LockerPoint = { x: 5.0, y: 5.0 },
): LockerPoint | null {
  const step = 0.25
  const cx = snapCoord(preferred.x)
  const cy = snapCoord(preferred.y)
  if (canPlaceFurniture({ id, x: cx, y: cy, turn }, placedList)) {
    return { x: cx, y: cy }
  }
  for (let radius = step; radius <= 7.5; radius += step) {
    for (let dy = -radius; dy <= radius + 1e-6; dy += step) {
      for (let dx = -radius; dx <= radius + 1e-6; dx += step) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < radius - step * 0.5) continue
        const x = snapCoord(cx + dx)
        const y = snapCoord(cy + dy)
        if (canPlaceFurniture({ id, x, y, turn }, placedList)) {
          return { x, y }
        }
      }
    }
  }
  return null
}

/** Computes a stable per-student storage key. */
export function lockerStudentKey(student: { id?: string; name?: string; avatar?: string; buddy?: string }): string {
  const raw = student.id?.trim() || `${student.avatar || 'kid'}:${student.buddy || 'buddy'}:${student.name || 'anon'}`
  return `${STORAGE_PREFIX}${raw}`
}

export function defaultLockerRoomState(): LockerRoomSavedState {
  return {
    owned: [...STARTER_OWNED_FURNITURE],
    placed: DEFAULT_PLACED_FURNITURE.map((item) => ({ ...item })),
    namesVisible: true,
  }
}

function sanitizeTurn(val: unknown): FurnitureTurn {
  // Older saves had 4 turns: odd ones are the flipped side.
  return val === 1 || val === 3 ? 1 : 0
}

/**
 * A saved layout (the server's or this browser's) with only pieces this Student may
 * place, each once, where it fits. Null when `raw` isn't a list (nothing saved yet).
 */
export function cleanPlacedList(raw: unknown, canUse: (id: FurnitureId) => boolean = () => true): PlacedFurniture[] | null {
  if (!Array.isArray(raw)) return null
  const placed: PlacedFurniture[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const e = entry as Partial<PlacedFurniture>
    if (!isFurnitureId(e.id) || !canUse(e.id) || placed.some((p) => p.id === e.id)) continue
    if (typeof e.x !== 'number' || !Number.isFinite(e.x)) continue
    if (typeof e.y !== 'number' || !Number.isFinite(e.y)) continue
    const candidate: PlacedFurniture = { id: e.id, x: snapCoord(e.x), y: snapCoord(e.y), turn: sanitizeTurn(e.turn) }
    if (canPlaceFurniture(candidate, placed)) placed.push(candidate)
  }
  return placed
}

export function readLockerRoomState(storageKey: string): LockerRoomSavedState {
  const fallback = defaultLockerRoomState()
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<LockerRoomSavedState>

    const ownedSet = new Set<FurnitureId>(STARTER_OWNED_FURNITURE)
    if (Array.isArray(parsed.owned)) {
      for (const id of parsed.owned) {
        if (isFurnitureId(id)) ownedSet.add(id)
      }
    }

    const placed: PlacedFurniture[] = []
    if (Array.isArray(parsed.placed)) {
      const seen = new Set<FurnitureId>()
      for (const entry of parsed.placed) {
        if (!entry || typeof entry !== 'object') continue
        const e = entry as Partial<PlacedFurniture>
        if (!isFurnitureId(e.id) || seen.has(e.id)) continue
        if (typeof e.x !== 'number' || !Number.isFinite(e.x)) continue
        if (typeof e.y !== 'number' || !Number.isFinite(e.y)) continue
        const candidate: PlacedFurniture = {
          id: e.id,
          x: snapCoord(e.x),
          y: snapCoord(e.y),
          turn: sanitizeTurn(e.turn),
        }
        if (canPlaceFurniture(candidate, placed)) {
          placed.push(candidate)
          ownedSet.add(e.id)
          seen.add(e.id)
        }
      }
    } else {
      placed.push(...fallback.placed)
    }

    return {
      owned: Array.from(ownedSet),
      placed,
      namesVisible: parsed.namesVisible !== false,
    }
  } catch {
    return fallback
  }
}

export function writeLockerRoomState(storageKey: string, state: LockerRoomSavedState): boolean {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}
