import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_PLACED_FURNITURE,
  FURNITURE_CATALOG,
  FURNITURE_ORDER,
  STARTER_OWNED_FURNITURE,
  canPlaceFurniture,
  clampFurnitureCenter,
  cleanPlacedList,
  furnitureBounds,
  nextTurn,
  rotatedSize,
  findFitSpot,
  lockerStudentKey,
  readLockerRoomState,
  snapCoord,
  solidFurnitureRects,
  writeLockerRoomState,
} from './lockerFurniture'
import { furnitureHitPolygon } from './drawLockerRoom'
import { sortDepth } from '../game/depth'
import { makeProjection } from '../game/projection'
import { LAMP_PROFILES, computeDirectionalShadows, resolveLampSources } from './lockerLighting'
import { FURNITURE_ITEMS } from '../shop/shopItems'
import { findLockerPath } from './lockerPathfind'
import {
  LOCKER_DOORS,
  LOCKER_RD,
  LOCKER_RW,
  LOCKER_START,
  LOCKER_TARGETS,
  LOCKER_UNIT,
  insideLockerFloor,
  isLockerFree,
} from './lockerRoom'
import { LockerWalkController, REDUCED_LOCKER_CUE_S } from './lockerWalker'
import { LOCKER_MAX_ZOOM, LOCKER_MIN_ZOOM, PinchZoomController } from './pinchZoom'

function installMemoryStorage() {
  const store = new Map<string, string>()
  const storage = {
    get length() {
      return store.size
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    removeItem: (key: string) => {
      store.delete(key)
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value))
    },
  }
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
  return store
}

describe('Locker room geometry & collision', () => {
  it('keeps the center floor and both front-of-locker arrival spots walkable', () => {
    expect(isLockerFree(LOCKER_START.x, LOCKER_START.y)).toBe(true)
    expect(isLockerFree(LOCKER_TARGETS.dressUp.spot.x, LOCKER_TARGETS.dressUp.spot.y)).toBe(true)
    expect(isLockerFree(LOCKER_TARGETS.starShop.spot.x, LOCKER_TARGETS.starShop.spot.y)).toBe(true)
  })

  it('blocks perimeter walls, the locker body, and open doors (unblocking door swing only when closed)', () => {
    expect(LOCKER_RW).toBe(14)
    expect(LOCKER_RD).toBe(14)
    expect(insideLockerFloor(-0.2, 5)).toBe(false)
    expect(insideLockerFloor(LOCKER_RW + 0.2, 5)).toBe(false)
    expect(isLockerFree(12.2, 12.2)).toBe(true)
    expect(isLockerFree(0.1, 5)).toBe(false)
    expect(isLockerFree(LOCKER_RW - 0.1, 5)).toBe(false)
    expect(isLockerFree(5, 0.1)).toBe(false)
    expect(isLockerFree(5, LOCKER_RD - 0.1)).toBe(false)

    expect(isLockerFree((LOCKER_UNIT.x0 + LOCKER_UNIT.x1) / 2, 0.4)).toBe(false)
    expect(isLockerFree(LOCKER_DOORS.dressUp.tx, LOCKER_DOORS.dressUp.ty, [], { dressUp: true, starShop: true })).toBe(false)
    expect(isLockerFree(LOCKER_DOORS.starShop.tx, LOCKER_DOORS.starShop.ty, [], { dressUp: true, starShop: true })).toBe(false)

    // With Star Shop door closed, the area past x=3.75 along wall clearance isn't blocked by the open door leaf
    expect(isLockerFree(3.75, 1.35, [], { dressUp: true, starShop: false })).toBe(true)
  })

  it('finds a collision-free path around solid furniture while walking freely across rugs', () => {
    const withRugAndShelf = [
      { id: 'bookshelf' as const, x: 5.0, y: 5.0, turn: 0 as const },
      { id: 'rug' as const, x: 5.0, y: 7.5, turn: 0 as const },
    ]
    const solids = solidFurnitureRects(withRugAndShelf)
    // Solid shelf center is blocked
    expect(isLockerFree(5.0, 5.0, solids)).toBe(false)
    // Walkable rug center stays walkable!
    expect(isLockerFree(5.0, 7.5, solids)).toBe(true)

    const route = findLockerPath(5.0, 3.0, 5.0, 7.5, solids)
    expect(route).not.toBeNull()
    expect(route!.length).toBeGreaterThanOrEqual(2)
    expect(route!.at(-1)).toEqual({ x: 5.0, y: 7.5 })
  })
})

describe('PinchZoomController (two-finger pinch safety)', () => {
  it('zooms on pinch and suppresses taps even when one finger lifts first', () => {
    const pinch = new PinchZoomController()

    // Finger 1 lands
    expect(pinch.onPointerDown(1, 200, 200).startedPinch).toBe(false)
    expect(pinch.shouldSuppressTap).toBe(false)

    // Finger 2 lands -> pinch starts and tap suppression latches
    expect(pinch.onPointerDown(2, 260, 200).startedPinch).toBe(true)
    expect(pinch.shouldSuppressTap).toBe(true)

    // Spread fingers apart -> zoom increases cleanly
    pinch.onPointerMove(1, 150, 200, 422, 195)
    pinch.onPointerMove(2, 310, 200, 422, 195)
    expect(pinch.zoom).toBeGreaterThan(LOCKER_MIN_ZOOM)
    expect(pinch.zoom).toBeLessThanOrEqual(LOCKER_MAX_ZOOM)

    // Finger 1 lifts first -> suppression STILL holds!
    pinch.onPointerUp(1)
    expect(pinch.shouldSuppressTap).toBe(true)
    // Moving remaining finger 2 never turns into a single-finger drag
    pinch.onPointerMove(2, 330, 210, 422, 195)
    expect(pinch.shouldSuppressTap).toBe(true)

    // Finger 2 lifts -> STILL suppresses trailing click/tap until next fresh touch!
    pinch.onPointerUp(2)
    expect(pinch.shouldSuppressTap).toBe(true)

    // Next brand-new single tap resets suppression cleanly
    pinch.onPointerDown(3, 400, 250)
    expect(pinch.shouldSuppressTap).toBe(false)
  })
})

describe('Decorate furniture placement & per-student persistence', () => {
  beforeEach(() => installMemoryStorage())
  afterEach(() => {
    delete (globalThis as { localStorage?: unknown }).localStorage
  })

  it('starts with the stool near a wall, and the free rug + stool in the bag', () => {
    expect(DEFAULT_PLACED_FURNITURE.map((p) => p.id)).toEqual(['stool'])
    expect(STARTER_OWNED_FURNITURE).toEqual(['rug', 'stool'])

    const mid = { id: 'bookshelf' as const, x: 5.0, y: 5.0, turn: 0 as const }
    expect(canPlaceFurniture(mid, DEFAULT_PLACED_FURNITURE)).toBe(true)
  })

  it('blocks overlaps with walls, solid furniture, locker door swings, and entrances', () => {
    const placed = [...DEFAULT_PLACED_FURNITURE, { id: 'plant' as const, x: 1.1, y: 7.4, turn: 0 as const }]

    // Wall overlap
    expect(canPlaceFurniture({ id: 'bookshelf', x: 0.4, y: 5.0, turn: 0 }, placed)).toBe(false)
    // Existing solid furniture (plant is at 1.1, 7.4)
    expect(canPlaceFurniture({ id: 'bookshelf', x: 1.2, y: 7.4, turn: 0 }, placed)).toBe(false)
    // Locker door swing / entrance overlap
    expect(canPlaceFurniture({ id: 'stool', x: LOCKER_TARGETS.dressUp.spot.x, y: LOCKER_TARGETS.dressUp.spot.y, turn: 0 }, placed)).toBe(false)
    expect(canPlaceFurniture({ id: 'stool', x: 0.5, y: 1.2, turn: 0 }, placed)).toBe(false)
    expect(canPlaceFurniture({ id: 'stool', x: LOCKER_TARGETS.starShop.spot.x, y: LOCKER_TARGETS.starShop.spot.y, turn: 0 }, placed)).toBe(false)

    // Turning fits somewhere open cleanly
    const spot = findFitSpot('bookshelf', 1, placed)
    expect(spot).not.toBeNull()
  })

  it('persists layout and Names toggle separately per student', () => {
    const keyAna = lockerStudentKey({ id: 'stu-ana' })
    const keyBen = lockerStudentKey({ id: 'stu-ben' })

    writeLockerRoomState(keyAna, {
      owned: ['stool', 'plant', 'bookshelf', 'rug'],
      placed: [
        { id: 'stool', x: 7.5, y: 4.5, turn: 1 },
        { id: 'rug', x: 5.0, y: 5.5, turn: 0 },
      ],
      namesVisible: false,
      lightsOn: false,
    })

    const loadedAna = readLockerRoomState(keyAna)
    const loadedBen = readLockerRoomState(keyBen)

    expect(loadedAna.namesVisible).toBe(false)
    expect(loadedAna.lightsOn).toBe(false)
    expect(loadedAna.owned).toContain('rug')
    expect(loadedAna.placed).toEqual([
      { id: 'stool', x: 7.5, y: 4.5, turn: 1 },
      { id: 'rug', x: 5.0, y: 5.5, turn: 0 },
    ])

    // Student Ben remains completely isolated with starter defaults
    expect(loadedBen.namesVisible).toBe(true)
    expect(loadedBen.lightsOn).toBe(true)
    expect(loadedBen.placed).toEqual(DEFAULT_PLACED_FURNITURE)
  })
})

describe('LockerWalkController walkable behavior & reduced motion', () => {
  it('starts centered, walks floor spots around solids, and faces travel direction', () => {
    const arrived: string[] = []
    const walker = new LockerWalkController({ onArriveLocker: (id) => arrived.push(id) })
    expect(walker.pos).toEqual(LOCKER_START)

    expect(walker.tapFloor(1.5, 5.5)).toBe(true)
    expect(walker.face).toBe(-1)
    for (let i = 0; i < 60; i++) walker.step(0.05)
    expect(walker.walking).toBe(false)
    expect(walker.pos.x).toBeCloseTo(1.5, 2)
    expect(walker.pos.y).toBeCloseTo(5.5, 2)

    expect(walker.tapFloor(7.5, 4.0)).toBe(true)
    expect(walker.face).toBe(1)
    expect(arrived).toEqual([])
  })

  it('reroutes mid-walk, opens locker once on arrival, and preserves position', () => {
    const arrived: string[] = []
    const walker = new LockerWalkController({ onArriveLocker: (id) => arrived.push(id) })

    walker.tapLocker('dressUp')
    walker.step(0.25)
    walker.tapLocker('starShop')
    for (let i = 0; i < 120; i++) walker.step(0.05)

    expect(arrived).toEqual(['starShop'])
    expect(walker.pos.x).toBeCloseTo(LOCKER_TARGETS.starShop.spot.x, 2)
  })

  it('honors reduced motion with instant placement and static destination cue', () => {
    const onArrive = vi.fn()
    const walker = new LockerWalkController({ reducedMotion: true, onArriveLocker: onArrive })

    walker.tapFloor(2.5, 6.0)
    expect(walker.walking).toBe(false)
    expect(walker.marker.visible).toBe(true)
    expect(walker.marker.isStatic).toBe(true)

    walker.tapLocker('dressUp')
    walker.tapLocker('starShop')
    walker.step(REDUCED_LOCKER_CUE_S)
    expect(onArrive).toHaveBeenCalledTimes(1)
    expect(onArrive).toHaveBeenCalledWith('starShop')
  })
})

describe('Furniture from the server', () => {
  it('keeps only pieces the Student may use, each once, and flips old 4-turn saves to 2 sides', () => {
    const raw = [
      { id: 'stool', x: 7.5, y: 4.5, turn: 3 },
      { id: 'stool', x: 2, y: 2, turn: 0 },
      { id: 'bench', x: 5, y: 5, turn: 0 },
      { id: 'sofa', x: 3, y: 3, turn: 0 },
    ]
    expect(cleanPlacedList(raw, (id) => id !== 'bench')).toEqual([{ id: 'stool', x: 7.5, y: 4.5, turn: 1 }])
    expect(cleanPlacedList(null)).toBeNull()
  })

  it('flipping a piece swaps its footprint and clamping stays inside room boundaries', () => {
    expect(nextTurn(0)).toBe(1)
    expect(nextTurn(1)).toBe(0)
    expect(rotatedSize('bench', 1)).toEqual({ w: 1.52, d: 0.72 })

    const clamped = clampFurnitureCenter('bench', 0, -5, 25)
    const box = furnitureBounds({ id: 'bench', x: clamped.x, y: clamped.y, turn: 0 })
    expect(box.x0).toBeGreaterThanOrEqual(0.07)
    expect(box.y1).toBeLessThanOrEqual(LOCKER_RD - 0.07)
  })

  it('keeps resized 80% footprints, aspect ratios, hitboxes, wallZ, and grid snapping consistent across all 58 items', () => {
    const proj = makeProjection('diag')
    const ids = Object.keys(FURNITURE_CATALOG) as Array<keyof typeof FURNITURE_CATALOG>
    expect(ids).toHaveLength(58)

    // Verify spot-checked aspect ratios (w / d) and proportional hitH reductions
    expect(FURNITURE_CATALOG.rug.w / FURNITURE_CATALOG.rug.d).toBeCloseTo(2.6 / 1.9, 6)
    expect(FURNITURE_CATALOG['room-cream-loveseat'].w / FURNITURE_CATALOG['room-cream-loveseat'].d).toBeCloseTo(1.05 / 1.95, 6)
    expect(FURNITURE_CATALOG['room-mushroom-desk-lamp'].w).toBeCloseTo(0.78 * 0.8, 6)
    expect(FURNITURE_CATALOG['room-hanging-pothos'].wallZ).toBe(74)
    expect(FURNITURE_CATALOG['room-hanging-pothos'].placement).toBe('wall')
    expect(FURNITURE_CATALOG['room-hanging-pothos'].hitH).toBe(42)
    expect(FURNITURE_CATALOG['room-window-herb-box'].wallZ).toBe(34)
    expect(FURNITURE_CATALOG['room-window-herb-box'].placement).toBe('wall')
    expect(FURNITURE_CATALOG['room-window-herb-box'].hitH).toBe(30)

    // Every item fits on the 14x14 grid, rotates cleanly, clamps to grid increments, and has valid 6-point hitbox
    for (const id of ids) {
      const def = FURNITURE_CATALOG[id]
      expect(def.w).toBeGreaterThan(0.4)
      expect(def.w).toBeLessThan(2.5)
      expect(def.d).toBeGreaterThan(0.4)
      expect(def.d).toBeLessThan(2.5)
      const r0 = rotatedSize(id, 0)
      const r1 = rotatedSize(id, 1)
      expect(r1).toEqual({ w: r0.d, d: r0.w })

      const snapped = clampFurnitureCenter(id, 0, snapCoord(6.13), snapCoord(7.88))
      const poly = furnitureHitPolygon(proj, { id, x: snapped.x, y: snapped.y, turn: 0 })
      expect(poly.points).toHaveLength(12)
    }

    // Dragging/moving near another piece detects collision accurately with resized bounds
    const anchor = { id: 'stool' as const, x: 7.0, y: 7.0, turn: 0 as const }
    expect(canPlaceFurniture({ id: 'plant', x: 7.375, y: 7.0, turn: 0 }, [anchor])).toBe(false)
    expect(canPlaceFurniture({ id: 'plant', x: 8.0, y: 7.0, turn: 0 }, [anchor])).toBe(true)
  })

  it('depth-sorts characters correctly behind and in front of wide furniture', () => {
    const benchView = { zIndex: 0 } as never
    const behindKidView = { zIndex: 0 } as never
    const frontKidView = { zIndex: 0 } as never
    const items = [
      { view: benchView, x0: 6.5, y0: 6.0, x1: 7.4, y1: 7.9 },
      { view: behindKidView, x0: 5.8, y0: 6.5, x1: 6.2, y1: 6.9 },
      { view: frontKidView, x0: 7.5, y0: 6.5, x1: 7.9, y1: 6.9 },
    ]
    sortDepth(items, true)
    expect((behindKidView as { zIndex: number }).zIndex).toBeLessThan((benchView as { zIndex: number }).zIndex)
    expect((frontKidView as { zIndex: number }).zIndex).toBeGreaterThan((benchView as { zIndex: number }).zIndex)
  })

  it('registers all 58 furniture catalog items with wall-mount and walkable rug rules', () => {
    expect(FURNITURE_ORDER).toHaveLength(FURNITURE_ITEMS.length)
    for (const item of FURNITURE_ITEMS) {
      expect(FURNITURE_CATALOG[item.id as keyof typeof FURNITURE_CATALOG]).toBeDefined()
    }

    // Wall-mounted items hang along back walls only and stay walkable underneath.
    expect(canPlaceFurniture({ id: 'room-hanging-pothos', x: 5.0, y: 5.0, turn: 0 }, [])).toBe(false)
    expect(canPlaceFurniture({ id: 'room-hanging-pothos', x: 0.45, y: 4.2, turn: 0 }, [])).toBe(true)
    expect(canPlaceFurniture({ id: 'room-window-herb-box', x: 5.0, y: 0.45, turn: 1 }, [])).toBe(true)
    expect(findFitSpot('room-hanging-pothos', 0, [])).not.toBeNull()

    const mixedSolids = solidFurnitureRects([
      { id: 'room-hanging-pothos', x: 0.55, y: 4.2, turn: 0 },
      { id: 'room-sunflower-round-rug', x: 5.0, y: 5.5, turn: 0 },
      { id: 'room-rattan-reading-chair', x: 7.5, y: 5.5, turn: 0 },
    ])
    expect(mixedSolids).toHaveLength(1)
  })

  it('gives each lamp type distinct lighting and updates directional soft shadows dynamically', () => {
    const proj = makeProjection('diag')
    const profiles = Object.values(LAMP_PROFILES)
    expect(new Set(profiles.map((p) => p.radiusTiles)).size).toBe(5)
    expect(new Set(profiles.map((p) => p.glowHex)).size).toBe(5)
    expect(LAMP_PROFILES['room-brass-reading-lamp'].beamForward).toBeGreaterThan(0)
    expect(LAMP_PROFILES['room-capiz-floor-lamp'].radiusTiles).toBeGreaterThan(LAMP_PROFILES['room-mini-globe-lamp'].radiusTiles)

    // Moving/previewing a lamp replaces its active light source instead of duplicating it.
    const placed = [{ id: 'room-brass-reading-lamp' as const, x: 5.0, y: 5.0, turn: 0 as const }]
    const movedSources = resolveLampSources(placed, {
      item: { id: 'room-brass-reading-lamp', x: 7.0, y: 7.0, turn: 1 },
      valid: true,
    })
    expect(movedSources).toHaveLength(1)
    expect(movedSources[0].poolX).toBeLessThan(7.0)

    const casters = [{ id: '__primary__', x: 7.0, y: 5.5, radius: 0.4, heightPx: 120 }]
    const darkShadows = computeDirectionalShadows(casters, movedSources, false, proj)
    const dayShadows = computeDirectionalShadows(casters, movedSources, true, proj)
    expect(darkShadows).toHaveLength(1)
    // Caster at y=5.5 casts shadow away from lamp at y=7.0 -> y < 5.5
    expect(darkShadows[0].y).toBeLessThan(5.5)
    expect(darkShadows[0].alpha).toBeGreaterThan(dayShadows[0].alpha)

    // Removing all lamps immediately removes dynamic directional shadows.
    expect(computeDirectionalShadows(casters, resolveLampSources([]), false, proj)).toEqual([])
  })
})
