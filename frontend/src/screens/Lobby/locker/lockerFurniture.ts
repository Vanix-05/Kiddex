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
  /** Floor placement (default) or back-wall hanging/mounted slot (non-blocking to floor walk). */
  placement?: 'floor' | 'wall'
  /** Wall elevation in world px when `placement === 'wall'`. */
  wallZ?: number
  /** Interactive bounding height in world px for Decorate selection/drag. */
  hitH?: number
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
  lightsOn: boolean
}

/** Each piece's floor footprint. Names, prices and pictures: shop/shopItems.ts. */
export const FURNITURE_CATALOG: Record<FurnitureId, FurnitureCatalogItem> = {
  rug: { id: 'rug', kind: 'rug', w: 2.08, d: 1.52 },
  banig: { id: 'banig', kind: 'rug', w: 1.2, d: 1.92 },
  stool: { id: 'stool', kind: 'solid', w: 0.72, d: 0.72 },
  plant: { id: 'plant', kind: 'solid', hitH: 38, w: 0.72, d: 0.72 },
  bookshelf: { id: 'bookshelf', kind: 'solid', hitH: 38, w: 1.52, d: 0.64 },
  chest: { id: 'chest', kind: 'solid', w: 1.12, d: 0.72 },
  beanbag: { id: 'beanbag', kind: 'solid', w: 0.96, d: 0.96 },
  bench: { id: 'bench', kind: 'solid', w: 0.72, d: 1.52 },
  // Seating (01..10)
  'room-rattan-reading-chair': { id: 'room-rattan-reading-chair', kind: 'solid', hitH: 37, w: 0.88, d: 0.88 },
  'room-sage-tufted-ottoman': { id: 'room-sage-tufted-ottoman', kind: 'solid', hitH: 24, w: 0.8, d: 0.8 },
  'room-teal-rocking-chair': { id: 'room-teal-rocking-chair', kind: 'solid', hitH: 37, w: 0.88, d: 0.92 },
  'room-peach-floor-cushion': { id: 'room-peach-floor-cushion', kind: 'solid', hitH: 18, w: 0.8, d: 0.8 },
  'room-honey-step-stool': { id: 'room-honey-step-stool', kind: 'solid', hitH: 29, w: 0.76, d: 0.76 },
  'room-cream-loveseat': { id: 'room-cream-loveseat', kind: 'solid', hitH: 35, w: 0.84, d: 1.56 },
  'room-lilac-desk-chair': { id: 'room-lilac-desk-chair', kind: 'solid', hitH: 35, w: 0.76, d: 0.76 },
  'room-flip-seat-piano-bench': { id: 'room-flip-seat-piano-bench', kind: 'solid', hitH: 30, w: 0.68, d: 1.2 },
  'room-mini-hammock-chair': { id: 'room-mini-hammock-chair', kind: 'solid', hitH: 43, w: 0.92, d: 0.92 },
  'room-cloud-pouf': { id: 'room-cloud-pouf', kind: 'solid', hitH: 22, w: 0.84, d: 0.84 },
  // Study and Tables (11..20)
  'room-flip-top-school-desk': { id: 'room-flip-top-school-desk', kind: 'solid', hitH: 37, w: 0.76, d: 1.0 },
  'room-rounded-study-desk': { id: 'room-rounded-study-desk', kind: 'solid', hitH: 35, w: 0.76, d: 1.4 },
  'room-bamboo-writing-table': { id: 'room-bamboo-writing-table', kind: 'solid', hitH: 34, w: 0.76, d: 1.4 },
  'room-round-activity-table': { id: 'room-round-activity-table', kind: 'solid', hitH: 30, w: 1.2, d: 1.2 },
  'room-clover-craft-table': { id: 'room-clover-craft-table', kind: 'solid', hitH: 30, w: 1.16, d: 1.16 },
  'room-fold-out-drawing-desk': { id: 'room-fold-out-drawing-desk', kind: 'solid', hitH: 37, w: 0.8, d: 1.2 },
  'room-maple-side-table': { id: 'room-maple-side-table', kind: 'solid', hitH: 30, w: 0.76, d: 0.76 },
  'room-low-puzzle-table': { id: 'room-low-puzzle-table', kind: 'solid', hitH: 26, w: 0.8, d: 1.16 },
  'room-rolling-art-cart': { id: 'room-rolling-art-cart', kind: 'solid', hitH: 37, w: 0.68, d: 0.84 },
  'room-mini-easel': { id: 'room-mini-easel', kind: 'solid', hitH: 42, w: 0.72, d: 0.8 },
  // Storage and Display (21..30)
  'room-three-cubby-organizer': { id: 'room-three-cubby-organizer', kind: 'solid', hitH: 32, w: 1.4, d: 0.64 },
  'room-tall-library-bookcase': { id: 'room-tall-library-bookcase', kind: 'solid', hitH: 51, w: 1.08, d: 0.64 },
  'room-open-shoe-rack': { id: 'room-open-shoe-rack', kind: 'solid', hitH: 30, w: 1.24, d: 0.64 },
  'room-woven-storage-basket': { id: 'room-woven-storage-basket', kind: 'solid', hitH: 27, w: 0.76, d: 0.76 },
  'room-map-drawer-cabinet': { id: 'room-map-drawer-cabinet', kind: 'solid', hitH: 35, w: 1.32, d: 0.72 },
  'room-teal-filing-cabinet': { id: 'room-teal-filing-cabinet', kind: 'solid', hitH: 45, w: 0.8, d: 0.72 },
  'room-sliding-door-sideboard': { id: 'room-sliding-door-sideboard', kind: 'solid', hitH: 34, w: 1.52, d: 0.68 },
  'room-tiered-display-stand': { id: 'room-tiered-display-stand', kind: 'solid', hitH: 38, w: 1.08, d: 0.72 },
  'room-glass-trophy-cabinet': { id: 'room-glass-trophy-cabinet', kind: 'solid', hitH: 50, w: 1.04, d: 0.68 },
  'room-rolling-book-bin': { id: 'room-rolling-book-bin', kind: 'solid', hitH: 30, w: 0.96, d: 0.72 },
  // Rugs and Mats (31..40, walkable)
  'room-sunflower-round-rug': { id: 'room-sunflower-round-rug', kind: 'rug', w: 1.76, d: 1.44 },
  'room-cloud-outline-rug': { id: 'room-cloud-outline-rug', kind: 'rug', w: 2.0, d: 1.44 },
  'room-teal-checker-rug': { id: 'room-teal-checker-rug', kind: 'rug', w: 1.44, d: 1.92 },
  'room-pebble-gray-oval-rug': { id: 'room-pebble-gray-oval-rug', kind: 'rug', w: 1.36, d: 1.84 },
  'room-hopscotch-runner': { id: 'room-hopscotch-runner', kind: 'rug', w: 1.04, d: 2.24 },
  'room-soft-rainbow-rug': { id: 'room-soft-rainbow-rug', kind: 'rug', w: 2.0, d: 1.36 },
  'room-starburst-rug': { id: 'room-starburst-rug', kind: 'rug', w: 1.76, d: 1.52 },
  'room-lilac-paw-mat': { id: 'room-lilac-paw-mat', kind: 'rug', w: 1.68, d: 1.44 },
  'room-ocean-wave-runner': { id: 'room-ocean-wave-runner', kind: 'rug', w: 1.08, d: 2.24 },
  'room-solihiya-diamond-mat': { id: 'room-solihiya-diamond-mat', kind: 'rug', w: 1.92, d: 1.4 },
  // Lighting and Greenery (41..50)
  'room-mushroom-desk-lamp': { id: 'room-mushroom-desk-lamp', kind: 'solid', hitH: 29, w: 0.624, d: 0.624 },
  'room-brass-reading-lamp': { id: 'room-brass-reading-lamp', kind: 'solid', hitH: 38, w: 0.68, d: 0.68 },
  'room-capiz-floor-lamp': { id: 'room-capiz-floor-lamp', kind: 'solid', hitH: 51, w: 0.68, d: 0.68 },
  'room-paper-lantern-stand': { id: 'room-paper-lantern-stand', kind: 'solid', hitH: 42, w: 0.68, d: 0.68 },
  'room-mini-globe-lamp': { id: 'room-mini-globe-lamp', kind: 'solid', hitH: 29, w: 0.624, d: 0.624 },
  'room-fern-on-stand': { id: 'room-fern-on-stand', kind: 'solid', hitH: 42, w: 0.76, d: 0.76 },
  'room-hanging-pothos': { id: 'room-hanging-pothos', kind: 'solid', placement: 'wall', wallZ: 74, hitH: 42, w: 0.44, d: 0.72 },
  'room-succulent-tray': { id: 'room-succulent-tray', kind: 'solid', hitH: 21, w: 0.6, d: 0.88 },
  'room-bamboo-planter-box': { id: 'room-bamboo-planter-box', kind: 'solid', hitH: 42, w: 0.68, d: 0.92 },
  'room-window-herb-box': { id: 'room-window-herb-box', kind: 'solid', placement: 'wall', wallZ: 34, hitH: 30, w: 0.44, d: 0.88 },
}

export const FURNITURE_ORDER: readonly FurnitureId[] = [
  'rug',
  'stool',
  'plant',
  'bookshelf',
  'chest',
  'banig',
  'beanbag',
  'bench',
  'room-rattan-reading-chair',
  'room-sage-tufted-ottoman',
  'room-teal-rocking-chair',
  'room-peach-floor-cushion',
  'room-honey-step-stool',
  'room-cream-loveseat',
  'room-lilac-desk-chair',
  'room-flip-seat-piano-bench',
  'room-mini-hammock-chair',
  'room-cloud-pouf',
  'room-flip-top-school-desk',
  'room-rounded-study-desk',
  'room-bamboo-writing-table',
  'room-round-activity-table',
  'room-clover-craft-table',
  'room-fold-out-drawing-desk',
  'room-maple-side-table',
  'room-low-puzzle-table',
  'room-rolling-art-cart',
  'room-mini-easel',
  'room-three-cubby-organizer',
  'room-tall-library-bookcase',
  'room-open-shoe-rack',
  'room-woven-storage-basket',
  'room-map-drawer-cabinet',
  'room-teal-filing-cabinet',
  'room-sliding-door-sideboard',
  'room-tiered-display-stand',
  'room-glass-trophy-cabinet',
  'room-rolling-book-bin',
  'room-sunflower-round-rug',
  'room-cloud-outline-rug',
  'room-teal-checker-rug',
  'room-pebble-gray-oval-rug',
  'room-hopscotch-runner',
  'room-soft-rainbow-rug',
  'room-starburst-rug',
  'room-lilac-paw-mat',
  'room-ocean-wave-runner',
  'room-solihiya-diamond-mat',
  'room-mushroom-desk-lamp',
  'room-brass-reading-lamp',
  'room-capiz-floor-lamp',
  'room-paper-lantern-stand',
  'room-mini-globe-lamp',
  'room-fern-on-stand',
  'room-hanging-pothos',
  'room-succulent-tray',
  'room-bamboo-planter-box',
  'room-window-herb-box',
]

/** Free from day 1. */
export const STARTER_OWNED_FURNITURE: readonly FurnitureId[] = ['rug', 'stool']

/** Default layout keeps the middle clear. */
export const DEFAULT_PLACED_FURNITURE: readonly PlacedFurniture[] = [{ id: 'stool', x: 11.2, y: 2.2, turn: 0 }]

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

/** Clamps a furniture center onto the nearest valid 1/8-tile grid point inside room boundaries. */
export function clampFurnitureCenter(id: FurnitureId, turn: FurnitureTurn, x: number, y: number): LockerPoint {
  const { w, d } = rotatedSize(id, turn)
  const minX = Math.ceil((w / 2 + FLOOR_WALL_MARGIN) * 8) / 8
  const maxX = Math.floor((LOCKER_RW - w / 2 - FLOOR_WALL_MARGIN) * 8) / 8
  const minY = Math.ceil((d / 2 + FLOOR_WALL_MARGIN) * 8) / 8
  const maxY = Math.floor((LOCKER_RD - d / 2 - FLOOR_WALL_MARGIN) * 8) / 8
  const sx = snapCoord(x)
  const sy = snapCoord(y)
  return {
    x: Math.max(minX, Math.min(maxX, sx)),
    y: Math.max(minY, Math.min(maxY, sy)),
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

  const candDef = FURNITURE_CATALOG[candidate.id]
  const candWall = candDef.placement === 'wall'
  if (candWall) {
    // Wall-mounted items must sit hugged against either back-left (x ~ 0) or back-right (y ~ 0) wall.
    const onLeftWall = box.x0 <= 0.65
    const onBackWall = box.y0 <= 0.65
    if (!onLeftWall && !onBackWall) return false
  }

  const candKind = candDef.kind
  for (const other of placedList) {
    if (other.id === candidate.id) continue
    const otherDef = FURNITURE_CATALOG[other.id]
    const otherWall = otherDef.placement === 'wall'
    if (candWall !== otherWall) continue
    const otherKind = otherDef.kind
    // Block overlaps involving solid furniture, wall items, or overlapping rugs cleanly.
    if (candWall || candKind === 'solid' || otherKind === 'solid' || candKind === otherKind) {
      if (rectsOverlap(box, furnitureBounds(other))) return false
    }
  }

  // Ensure solid floor furniture never seals off the companion's path to either locker.
  if (!candWall && candKind === 'solid' && pathCheck) {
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
 * Solid floor furniture obstacle rects used for companion pathfinding.
 * Rugs (`kind === 'rug'`) and wall-mounted pieces (`placement === 'wall'`) remain walkable.
 */
export function solidFurnitureRects(placed: readonly PlacedFurniture[]): LockerRect[] {
  const out: LockerRect[] = []
  for (const item of placed) {
    const def = FURNITURE_CATALOG[item.id]
    if (def.kind === 'solid' && def.placement !== 'wall') {
      out.push(furnitureBounds(item))
    }
  }
  return out
}

/**
 * Finds the nearest valid floor (or wall) spot for `id` starting from `preferred`,
 * used when tapping a tray item or turning near an edge.
 */
export function findFitSpot(
  id: FurnitureId,
  turn: FurnitureTurn,
  placedList: readonly PlacedFurniture[],
  preferred?: LockerPoint,
): LockerPoint | null {
  const def = FURNITURE_CATALOG[id]
  if (def.placement === 'wall') {
    const start = preferred ?? { x: 0.45, y: 5.9 }
    const candidates: LockerPoint[] = [
      start,
      ...Array.from({ length: Math.floor((LOCKER_RD - 1.5) / 0.25) }, (_, i) => ({ x: 0.42, y: snapCoord(1.0 + i * 0.25) })),
      ...Array.from({ length: Math.floor((LOCKER_RW - 4.5) / 0.25) }, (_, i) => ({ x: snapCoord(4.0 + i * 0.25), y: 0.42 })),
    ]
    for (const pt of candidates) {
      if (canPlaceFurniture({ id, x: snapCoord(pt.x), y: snapCoord(pt.y), turn }, placedList)) {
        return { x: snapCoord(pt.x), y: snapCoord(pt.y) }
      }
    }
    return null
  }
  const step = 0.25
  const anchor = preferred ?? { x: LOCKER_RW / 2, y: LOCKER_RD / 2 }
  const cx = snapCoord(anchor.x)
  const cy = snapCoord(anchor.y)
  if (canPlaceFurniture({ id, x: cx, y: cy, turn }, placedList)) {
    return { x: cx, y: cy }
  }
  for (let radius = step; radius <= 11; radius += step) {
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
    lightsOn: true,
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
      lightsOn: parsed.lightsOn !== false,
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
