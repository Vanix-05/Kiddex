/**
 * Draws Locker's angled 2D room in separate PixiJS layers:
 * - Warm wooden plank floor with front thickness (no default carpet)
 * - Cream beadboard walls with wood trim & frosted arched wooden window
 * - Color-matched lockers (Dress Up teal family, Star Shop slate-blue family)
 *   with open/closed vented doors (closed completely hides interior) and
 *   togglable floating labels
 * - Movable KIDDEX furniture (stool, small plant, low shelf, optional rug) +
 *   Decorate placement preview & selection highlights
 */
import { Container, Graphics, Matrix, Polygon, Text } from 'pixi.js'
import type { Projection } from '../game/projection'
import { OUTLINE, box, flat, shade, type Scene } from '../game/scene'
import {
  FURNITURE_CATALOG,
  furnitureBounds,
  type FurnitureTurn,
  type PlacedFurniture,
} from './lockerFurniture'
import {
  LOCKER_DOORS,
  LOCKER_RD,
  LOCKER_RW,
  LOCKER_UNIT,
  LOCKER_WALL,
  LOCKER_WINDOW,
  type LockerDoorState,
  type LockerId,
  type LockerRect,
} from './lockerRoom'

const STROKE_DARK = 0x5b3a22

function convexHull(points: [number, number][]): [number, number][] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list: [number, number][]) => {
    const out: [number, number][] = []
    for (const pt of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], pt) <= 0) out.pop()
      out.push(pt)
    }
    out.pop()
    return out
  }
  return [...half(p), ...half([...p].reverse())]
}

/** Warm wooden floor with planks and front edge thickness (open wood floor by default). */
export function drawLockerFloor({ proj, layers }: Scene): Container {
  const { P } = proj
  const view = new Container()
  const g = new Graphics()

  const edgeD = 15
  g.poly(flat(P(0, LOCKER_RD), P(LOCKER_RW, LOCKER_RD), P(LOCKER_RW, LOCKER_RD, -edgeD), P(0, LOCKER_RD, -edgeD)))
    .fill(0xc48248)
    .stroke({ width: 2.4, color: OUTLINE, join: 'round' })
  g.poly(flat(P(LOCKER_RW, 0), P(LOCKER_RW, LOCKER_RD), P(LOCKER_RW, LOCKER_RD, -edgeD), P(LOCKER_RW, 0, -edgeD)))
    .fill(0xb1713b)
    .stroke({ width: 2.4, color: OUTLINE, join: 'round' })

  g.poly(flat(P(0, 0), P(LOCKER_RW, 0), P(LOCKER_RW, LOCKER_RD), P(0, LOCKER_RD))).fill(0xf3b474)

  const plankLine = { width: 1.3, color: 0xd48b4e, alpha: 0.7 }
  for (let y = 0, row = 0; y < LOCKER_RD; y += 0.5, row++) {
    if (row % 2) {
      g.poly(flat(P(0, y), P(LOCKER_RW, y), P(LOCKER_RW, y + 0.5), P(0, y + 0.5))).fill({
        color: 0xecaa69,
        alpha: 0.72,
      })
    }
    g.moveTo(...P(0, y)).lineTo(...P(LOCKER_RW, y)).stroke(plankLine)
    for (let x = ((row * 1.35) % 2.8) + 0.7; x < LOCKER_RW; x += 3.1) {
      g.moveTo(...P(x, y)).lineTo(...P(x, y + 0.5)).stroke(plankLine)
    }
  }

  g.poly(flat(P(0, 0), P(LOCKER_RW, 0), P(LOCKER_RW, LOCKER_RD), P(0, LOCKER_RD))).stroke({
    width: 2.5,
    color: OUTLINE,
    join: 'round',
  })

  view.addChild(g)
  layers.floor.addChild(view)
  return view
}

/** Cream striped walls with wood trim, top thickness cap, and a frosted arched left window. */
export function drawLockerWalls({ proj, layers }: Scene): Container {
  const { P, unit: U } = proj
  const view = new Container()
  const t = 0.22

  for (const side of ['left', 'back'] as const) {
    const wall = new Container()
    if (side === 'back') {
      const [X, Y] = P(0, 0)
      wall.setFromMatrix(new Matrix(1, 0.5, 0, 1, X, Y))
    } else {
      const [X, Y] = P(0, LOCKER_RD)
      wall.setFromMatrix(new Matrix(1, -0.5, 0, 1, X, Y))
    }

    const len = (side === 'back' ? LOCKER_RW : LOCKER_RD) * U
    const paper = side === 'back' ? 0xfff6e5 : 0xf7ebd4
    const stripe = side === 'back' ? 0xf2e2c7 : 0xe9d6b6
    const baseboard = side === 'back' ? 0xd99e62 : 0xcf9458

    const g = new Graphics()
    g.rect(0, -LOCKER_WALL, len, LOCKER_WALL).fill(paper)
    for (let u = 15; u < len; u += 18) {
      g.moveTo(u, -LOCKER_WALL + 4).lineTo(u, -12).stroke({ width: 1.2, color: stripe, alpha: 0.85 })
    }
    g.rect(0, -12, len, 12).fill(baseboard).stroke({ width: 1.8, color: OUTLINE })
    g.rect(0, -LOCKER_WALL, len, LOCKER_WALL).stroke({ width: 2.5, color: OUTLINE })
    wall.addChild(g)

    if (side === 'left') {
      drawFrostedArchedWindow(wall, U)
    }
    view.addChild(wall)
  }

  const caps = new Graphics()
  const stroke = { width: 2.2, color: OUTLINE, join: 'round' } as const
  caps
    .poly(
      flat(
        P(-t, -t, LOCKER_WALL),
        P(LOCKER_RW, -t, LOCKER_WALL),
        P(LOCKER_RW, 0, LOCKER_WALL),
        P(0, 0, LOCKER_WALL),
        P(0, LOCKER_RD, LOCKER_WALL),
        P(-t, LOCKER_RD, LOCKER_WALL),
      ),
    )
    .fill(0xe1a86d)
    .stroke(stroke)
  caps
    .poly(flat(P(0, LOCKER_RD, 0), P(-t, LOCKER_RD, 0), P(-t, LOCKER_RD, LOCKER_WALL), P(0, LOCKER_RD, LOCKER_WALL)))
    .fill(0xd09257)
    .stroke(stroke)
  caps
    .poly(flat(P(LOCKER_RW, 0, 0), P(LOCKER_RW, -t, 0), P(LOCKER_RW, -t, LOCKER_WALL), P(LOCKER_RW, 0, LOCKER_WALL)))
    .fill(0xbe8249)
    .stroke(stroke)

  view.addChild(caps)
  layers.walls.addChild(view)
  return view
}

function drawFrostedArchedWindow(wall: Container, U: number) {
  const { y0, y1, z0, z1 } = LOCKER_WINDOW
  const uLeft = (LOCKER_RD - y1) * U
  const w = (y1 - y0) * U
  const cx = uLeft + w / 2
  const rOuter = w / 2 + 5
  const rInner = w / 2 - 2
  const springY = -(z1 - w / 2)

  const g = new Graphics()

  g.moveTo(cx - rOuter, -z0 + 3)
    .lineTo(cx - rOuter, springY)
    .arc(cx, springY, rOuter, Math.PI, 0)
    .lineTo(cx + rOuter, -z0 + 3)
    .closePath()
    .fill(0xc98444)
    .stroke({ width: 2.4, color: OUTLINE, join: 'round' })

  g.moveTo(cx - rInner, -z0)
    .lineTo(cx - rInner, springY)
    .arc(cx, springY, rInner, Math.PI, 0)
    .lineTo(cx + rInner, -z0)
    .closePath()
    .fill(0xf8f3e6)

  g.rect(cx - rInner, springY + 6, rInner * 2, -(springY + 6) - z0).fill({ color: 0xece5d4, alpha: 0.72 })

  g.moveTo(cx - rInner + 8, -z0 - 12)
    .lineTo(cx + 4, springY - rInner + 16)
    .lineTo(cx + 16, springY - rInner + 20)
    .lineTo(cx - rInner + 22, -z0 - 8)
    .closePath()
    .fill({ color: 0xffffff, alpha: 0.45 })

  g.rect(cx - 2.5, springY - rInner, 5, -(springY - rInner) - z0)
    .fill(0xc98444)
    .stroke({ width: 1.6, color: OUTLINE })
  g.rect(cx - rInner, springY + 3, rInner * 2, 5)
    .fill(0xc98444)
    .stroke({ width: 1.6, color: OUTLINE })

  g.moveTo(cx - rInner, -z0)
    .lineTo(cx - rInner, springY)
    .arc(cx, springY, rInner, Math.PI, 0)
    .lineTo(cx + rInner, -z0)
    .closePath()
    .stroke({ width: 2, color: OUTLINE, join: 'round' })

  g.roundRect(cx - rOuter - 5, -z0, rOuter * 2 + 10, 7, 3)
    .fill(0xd69354)
    .stroke({ width: 2.2, color: OUTLINE })

  wall.addChild(g)
}

export interface LockerViews {
  setHover: (id: LockerId | null) => void
  setDoors: (doors: LockerDoorState) => void
  setNamesVisible: (visible: boolean) => void
  setLabelsInteractive: (enabled: boolean) => void
}

export interface LockerCallbacks {
  onToggleDoor: (id: LockerId) => void
  onEnterLocker: (id: LockerId) => void
}

/**
 * Draws Dress Up (teal family) and Star Shop (slate blue family) metal lockers,
 * open & closed vented doors, interior interactions, and togglable floating labels.
 */
export function drawLockerUnit(scene: Scene, callbacks: LockerCallbacks): LockerViews {
  const { proj, layers } = scene
  const { P } = proj
  const { x0, xMid, x1, y0, y1, h } = LOCKER_UNIT
  const stroke = { width: 2.2, color: OUTLINE, join: 'round' } as const
  const thin = { width: 1.6, color: OUTLINE, join: 'round' } as const

  const TEAL = {
    roof: 0x74c6ba,
    frame: 0x55ab9e,
    back: 0x36756b,
    sideInner: 0x2b5e56,
    floor: 0x4b9b8f,
    ceil: 0x24524a,
    door: 0x60b7aa,
    vent: 0x214a44,
    latch: 0xd9f2ec,
  }

  const SLATE = {
    roof: 0x9cb2c8,
    sideOuter: 0x62778d,
    frame: 0x7e96ad,
    back: 0x52677c,
    sideInner: 0x435668,
    floor: 0x70889f,
    ceil: 0x384858,
    shelfTop: 0xb7c7d8,
    shelfFront: 0x8ea4ba,
    shelfSide: 0x71879d,
    door: 0x89a1b8,
    vent: 0x344556,
    latch: 0xd7e3ee,
  }

  const cabinet = new Container()
  const bg = new Graphics()
  cabinet.addChild(bg)

  // --- Shared-footing Dual Cabinet Bodies (color-matched per locker) ---
  // Left (Dress Up, teal roof)
  bg.poly(flat(P(x0, y0, h), P(xMid, y0, h), P(xMid, y1, h), P(x0, y1, h)))
    .fill(TEAL.roof)
    .stroke(stroke)
  // Right (Star Shop, slate blue roof & outer side wall)
  bg.poly(flat(P(x1, y0, 0), P(x1, y1, 0), P(x1, y1, h), P(x1, y0, h)))
    .fill(SLATE.sideOuter)
    .stroke(stroke)
  bg.poly(flat(P(xMid, y0, h), P(x1, y0, h), P(x1, y1, h), P(xMid, y1, h)))
    .fill(SLATE.roof)
    .stroke(stroke)

  // --- Left interior: Dress Up (teal family) ---
  const lIn0 = x0 + 0.08
  const lIn1 = xMid - 0.05
  const yBack = y0 + 0.1
  const zFloor = 5
  const zCeil = h - 7

  bg.poly(flat(P(lIn0, yBack, zFloor), P(lIn1, yBack, zFloor), P(lIn1, yBack, zCeil), P(lIn0, yBack, zCeil)))
    .fill(TEAL.back)
    .stroke(thin)
  bg.poly(flat(P(lIn0, yBack, zFloor), P(lIn0, y1, zFloor), P(lIn0, y1, zCeil), P(lIn0, yBack, zCeil)))
    .fill(TEAL.sideInner)
    .stroke(thin)
  bg.poly(flat(P(lIn0, yBack, zCeil), P(lIn1, yBack, zCeil), P(lIn1, y1, zCeil), P(lIn0, y1, zCeil)))
    .fill(TEAL.ceil)
    .stroke(thin)
  bg.poly(flat(P(lIn0, yBack, zFloor), P(lIn1, yBack, zFloor), P(lIn1, y1, zFloor), P(lIn0, y1, zFloor)))
    .fill(TEAL.floor)
    .stroke(thin)

  // Clothes rod & hanging clothes inside Dress Up
  const yRod = yBack + 0.28
  const zRod = 92
  bg.moveTo(...P(lIn0 + 0.05, yRod, zRod))
    .lineTo(...P(lIn1 - 0.04, yRod, zRod))
    .stroke({ width: 4.5, color: OUTLINE, cap: 'round' })
  bg.moveTo(...P(lIn0 + 0.05, yRod, zRod))
    .lineTo(...P(lIn1 - 0.04, yRod, zRod))
    .stroke({ width: 2.5, color: 0xc2864f, cap: 'round' })

  drawHangingTee(bg, proj, x0 + 0.44, yRod, zRod)
  drawHangingHoodie(bg, proj, x0 + 0.88, yRod, zRod)

  // --- Right interior: Star Shop (slate blue family) ---
  const rIn0 = xMid + 0.05
  const rIn1 = x1 - 0.08
  bg.poly(flat(P(rIn0, yBack, zFloor), P(rIn1, yBack, zFloor), P(rIn1, yBack, zCeil), P(rIn0, yBack, zCeil)))
    .fill(SLATE.back)
    .stroke(thin)
  bg.poly(flat(P(rIn0, yBack, zFloor), P(rIn0, y1, zFloor), P(rIn0, y1, zCeil), P(rIn0, yBack, zCeil)))
    .fill(SLATE.sideInner)
    .stroke(thin)
  bg.poly(flat(P(rIn0, yBack, zCeil), P(rIn1, yBack, zCeil), P(rIn1, y1, zCeil), P(rIn0, y1, zCeil)))
    .fill(SLATE.ceil)
    .stroke(thin)
  bg.poly(flat(P(rIn0, yBack, zFloor), P(rIn1, yBack, zFloor), P(rIn1, y1, zFloor), P(rIn0, y1, zFloor)))
    .fill(SLATE.floor)
    .stroke(thin)

  for (const zShelf of [40, 76]) {
    box(bg, proj, rIn0 + 0.01, yBack + 0.02, zShelf, rIn1 - rIn0 - 0.02, y1 - yBack - 0.06, 6, SLATE.shelfFront, {
      top: SLATE.shelfTop,
      right: SLATE.shelfSide,
      stroke: 1.6,
    })
  }

  // --- Color-matched Front Metal Frame Rails ---
  // Left (Teal) frame front
  bg.poly(flat(P(x0, y1, 0), P(xMid, y1, 0), P(xMid, y1, zFloor), P(x0, y1, zFloor)))
    .fill(TEAL.frame)
    .stroke(stroke)
  bg.poly(flat(P(x0, y1, zCeil), P(xMid, y1, zCeil), P(xMid, y1, h), P(x0, y1, h)))
    .fill(TEAL.frame)
    .stroke(stroke)
  bg.poly(flat(P(x0, y1, 0), P(x0 + 0.08, y1, 0), P(x0 + 0.08, y1, h), P(x0, y1, h)))
    .fill(TEAL.frame)
    .stroke(stroke)
  bg.poly(flat(P(xMid - 0.055, y1, 0), P(xMid, y1, 0), P(xMid, y1, h), P(xMid - 0.055, y1, h)))
    .fill(TEAL.frame)
    .stroke(stroke)

  // Right (Slate blue) frame front
  bg.poly(flat(P(xMid, y1, 0), P(x1, y1, 0), P(x1, y1, zFloor), P(xMid, y1, zFloor)))
    .fill(SLATE.frame)
    .stroke(stroke)
  bg.poly(flat(P(xMid, y1, zCeil), P(x1, y1, zCeil), P(x1, y1, h), P(xMid, y1, h)))
    .fill(SLATE.frame)
    .stroke(stroke)
  bg.poly(flat(P(xMid, y1, 0), P(xMid + 0.055, y1, 0), P(xMid + 0.055, y1, h), P(xMid, y1, h)))
    .fill(SLATE.frame)
    .stroke(stroke)
  bg.poly(flat(P(x1 - 0.08, y1, 0), P(x1, y1, 0), P(x1, y1, h), P(x1 - 0.08, y1, h)))
    .fill(SLATE.frame)
    .stroke(stroke)

  // --- Interior Tap Targets (active when door is open) ---
  const leftInteriorTap = new Container()
  const lIntCorners: [number, number][] = [
    P(x0 + 0.05, y1, zFloor),
    P(xMid - 0.04, y1, zFloor),
    P(xMid - 0.04, y1, zCeil),
    P(x0 + 0.05, y1, zCeil),
  ]
  leftInteriorTap.hitArea = new Polygon(lIntCorners.flat())
  leftInteriorTap.eventMode = 'static'
  leftInteriorTap.cursor = 'pointer'
  leftInteriorTap.on('pointerover', () => setHover('dressUp'))
  leftInteriorTap.on('pointerout', () => setHover(null))
  leftInteriorTap.on('pointertap', (e) => {
    e.stopPropagation()
    callbacks.onEnterLocker('dressUp')
  })
  cabinet.addChild(leftInteriorTap)

  const rightInteriorTap = new Container()
  const rIntCorners: [number, number][] = [
    P(xMid + 0.04, y1, zFloor),
    P(x1 - 0.05, y1, zFloor),
    P(x1 - 0.05, y1, zCeil),
    P(xMid + 0.04, y1, zCeil),
  ]
  rightInteriorTap.hitArea = new Polygon(rIntCorners.flat())
  rightInteriorTap.eventMode = 'static'
  rightInteriorTap.cursor = 'pointer'
  rightInteriorTap.on('pointerover', () => setHover('starShop'))
  rightInteriorTap.on('pointerout', () => setHover(null))
  rightInteriorTap.on('pointertap', (e) => {
    e.stopPropagation()
    callbacks.onEnterLocker('starShop')
  })
  cabinet.addChild(rightInteriorTap)

  // --- Closed Flush Doors (completely cover the front opening & hide all contents) ---
  const leftClosedDoor = drawClosedVentedDoor(
    proj,
    x0 + 0.04,
    xMid - 0.03,
    y1 + 0.02,
    2,
    h - 3,
    TEAL.door,
    TEAL.vent,
    TEAL.latch,
    'left',
  )
  leftClosedDoor.visible = false
  cabinet.addChild(leftClosedDoor)

  const rightClosedDoor = drawClosedVentedDoor(
    proj,
    xMid + 0.03,
    x1 - 0.04,
    y1 + 0.02,
    2,
    h - 3,
    SLATE.door,
    SLATE.vent,
    SLATE.latch,
    'right',
  )
  rightClosedDoor.visible = false
  cabinet.addChild(rightClosedDoor)

  // Hover highlight frame over cabinet body
  const dressHover = new Graphics()
  drawLockerHoverFrame(dressHover, proj, x0, xMid, y0, y1, h)
  dressHover.visible = false
  cabinet.addChild(dressHover)

  const shopHover = new Graphics()
  drawLockerHoverFrame(shopHover, proj, xMid, x1, y0, y1, h)
  shopHover.visible = false
  cabinet.addChild(shopHover)

  scene.add(cabinet, x0, y0, x1, y1)

  // --- Open Vented Doors (depth-sorted in `objects` layer) ---
  const lDoor = LOCKER_DOORS.dressUp
  const leftOpenDoor = drawOpenVentedDoor(proj, lDoor, TEAL.door, TEAL.vent, TEAL.latch, -1)
  scene.add(
    leftOpenDoor,
    Math.min(lDoor.hx, lDoor.tx),
    lDoor.hy,
    Math.max(lDoor.hx, lDoor.tx),
    lDoor.ty,
  )

  const rDoor = LOCKER_DOORS.starShop
  const rightOpenDoor = drawOpenVentedDoor(proj, rDoor, SLATE.door, SLATE.vent, SLATE.latch, 1)
  scene.add(
    rightOpenDoor,
    Math.min(rDoor.hx, rDoor.tx),
    rDoor.hy,
    Math.max(rDoor.hx, rDoor.tx),
    rDoor.ty,
  )

  // Wire Door Toggles (both open & closed door views toggle door open/close!)
  const wireDoorTap = (target: Container, poly: Polygon, id: LockerId) => {
    target.hitArea = poly
    target.eventMode = 'static'
    target.cursor = 'pointer'
    target.on('pointerover', () => setHover(id))
    target.on('pointerout', () => setHover(null))
    target.on('pointertap', (e) => {
      e.stopPropagation()
      callbacks.onToggleDoor(id)
    })
  }

  wireDoorTap(
    leftOpenDoor,
    new Polygon(
      convexHull([
        P(lDoor.hx, lDoor.hy, 0),
        P(lDoor.tx, lDoor.ty, 0),
        P(lDoor.tx, lDoor.ty, lDoor.h),
        P(lDoor.hx, lDoor.hy, lDoor.h),
      ]).flat(),
    ),
    'dressUp',
  )
  wireDoorTap(
    leftClosedDoor,
    new Polygon(
      convexHull([
        P(x0, y1 + 0.02, 0),
        P(xMid, y1 + 0.02, 0),
        P(xMid, y1 + 0.02, h),
        P(x0, y1 + 0.02, h),
      ]).flat(),
    ),
    'dressUp',
  )

  wireDoorTap(
    rightOpenDoor,
    new Polygon(
      convexHull([
        P(rDoor.hx, rDoor.hy, 0),
        P(rDoor.tx, rDoor.ty, 0),
        P(rDoor.tx, rDoor.ty, rDoor.h),
        P(rDoor.hx, rDoor.hy, rDoor.h),
      ]).flat(),
    ),
    'starShop',
  )
  wireDoorTap(
    rightClosedDoor,
    new Polygon(
      convexHull([
        P(xMid, y1 + 0.02, 0),
        P(x1, y1 + 0.02, 0),
        P(x1, y1 + 0.02, h),
        P(xMid, y1 + 0.02, h),
      ]).flat(),
    ),
    'starShop',
  )

  // --- Floating Labels (`Names` toggle) ---
  const labelsContainer = new Container()
  const dressLabel = makeFloatingLockerLabel(proj, (x0 + xMid) / 2, y1 * 0.5, h + 18, 'Dress Up', 'hanger')
  const shopLabel = makeFloatingLockerLabel(proj, (xMid + x1) / 2, y1 * 0.5, h + 18, 'Star Shop', 'star')

  dressLabel.on('pointerover', () => setHover('dressUp'))
  dressLabel.on('pointerout', () => setHover(null))
  dressLabel.on('pointertap', (e) => {
    e.stopPropagation()
    callbacks.onEnterLocker('dressUp')
  })

  shopLabel.on('pointerover', () => setHover('starShop'))
  shopLabel.on('pointerout', () => setHover(null))
  shopLabel.on('pointertap', (e) => {
    e.stopPropagation()
    callbacks.onEnterLocker('starShop')
  })

  labelsContainer.addChild(dressLabel, shopLabel)
  layers.fx.addChild(labelsContainer)

  const setHover = (id: LockerId | null) => {
    dressHover.visible = id === 'dressUp'
    shopHover.visible = id === 'starShop'
  }

  const setDoors = (doors: LockerDoorState) => {
    leftOpenDoor.visible = doors.dressUp
    leftClosedDoor.visible = !doors.dressUp
    leftInteriorTap.eventMode = doors.dressUp ? 'static' : 'none'
    leftInteriorTap.visible = doors.dressUp

    rightOpenDoor.visible = doors.starShop
    rightClosedDoor.visible = !doors.starShop
    rightInteriorTap.eventMode = doors.starShop ? 'static' : 'none'
    rightInteriorTap.visible = doors.starShop
  }

  const setNamesVisible = (visible: boolean) => {
    labelsContainer.visible = visible
  }

  const setLabelsInteractive = (enabled: boolean) => {
    dressLabel.eventMode = enabled ? 'static' : 'none'
    shopLabel.eventMode = enabled ? 'static' : 'none'
  }

  return { setHover, setDoors, setNamesVisible, setLabelsInteractive }
}

function makeFloatingLockerLabel(
  { P }: Projection,
  cx: number,
  cy: number,
  z: number,
  text: string,
  icon: 'hanger' | 'star',
): Container {
  const [X, Y] = P(cx, cy, z)
  const pill = new Container()
  pill.position.set(X, Y)
  pill.eventMode = 'static'
  pill.cursor = 'pointer'

  const w = 78
  const h = 24
  const g = new Graphics()
  g.ellipse(0, 14, 16, 4).fill({ color: 0x2b1b10, alpha: 0.14 })
  g.poly([-5, h / 2 - 2, 5, h / 2 - 2, 0, h / 2 + 5])
    .fill(0xfff9ec)
    .stroke({ width: 1.8, color: OUTLINE, join: 'round' })
  g.roundRect(-w / 2, -h / 2, w, h, 12).fill(0xfff9ec).stroke({ width: 2, color: OUTLINE })
  // Clean up pointer join seam
  g.poly([-4, h / 2 - 2.2, 4, h / 2 - 2.2, 0, h / 2 + 3.2]).fill(0xfff9ec)

  if (icon === 'hanger') {
    const ix = -w / 2 + 13
    g.moveTo(ix - 2.5, -2)
      .quadraticCurveTo(ix, -6, ix + 2.5, -2.5)
      .lineTo(ix + 5.5, 2)
      .lineTo(ix - 5.5, 2)
      .lineTo(ix, -2)
      .stroke({ width: 1.5, color: STROKE_DARK, join: 'round', cap: 'round' })
  } else {
    g.star(-w / 2 + 13, 0, 5, 5.5, 2.5).fill(0xffcf40).stroke({ width: 1.2, color: OUTLINE })
  }

  pill.addChild(g)
  const label = new Text({
    text,
    style: { fontFamily: 'Fredoka', fontWeight: '700', fontSize: 11, fill: STROKE_DARK },
    resolution: 2,
  })
  label.anchor.set(0.5)
  label.position.set(7, 0)
  pill.addChild(label)
  pill.hitArea = new Polygon([-w / 2 - 4, -h / 2 - 4, w / 2 + 4, -h / 2 - 4, w / 2 + 4, h / 2 + 8, -w / 2 - 4, h / 2 + 8])
  return pill
}

function drawLockerHoverFrame(
  g: Graphics,
  { P }: Projection,
  xA: number,
  xB: number,
  y0: number,
  y1: number,
  h: number,
) {
  const glow = { width: 3, color: 0xffd34d, alpha: 0.9, join: 'round' } as const
  g.poly(flat(P(xA, y1, 0), P(xB, y1, 0), P(xB, y1, h), P(xA, y1, h))).stroke(glow)
  g.poly(flat(P(xA, y0, h), P(xB, y0, h), P(xB, y1, h), P(xA, y1, h))).stroke(glow)
}

function drawHangingTee(g: Graphics, { P }: Projection, x: number, y: number, zRod: number) {
  const [hx, hy] = P(x, y, zRod)
  const outline = { width: 1.5, color: OUTLINE, join: 'round' } as const
  g.moveTo(hx, hy - 2)
    .lineTo(hx, hy + 4)
    .lineTo(hx - 7, hy + 9)
    .moveTo(hx, hy + 4)
    .lineTo(hx + 7, hy + 9)
    .stroke({ width: 1.4, color: 0x8f5d34, cap: 'round' })
  g.poly([
    hx - 5,
    hy + 7,
    hx + 5,
    hy + 7,
    hx + 11,
    hy + 12,
    hx + 8,
    hy + 17,
    hx + 6,
    hy + 16,
    hx + 6,
    hy + 29,
    hx - 6,
    hy + 29,
    hx - 6,
    hy + 16,
    hx - 8,
    hy + 17,
    hx - 11,
    hy + 12,
  ])
    .fill(0xfffaf0)
    .stroke(outline)
}

function drawHangingHoodie(g: Graphics, { P }: Projection, x: number, y: number, zRod: number) {
  const [hx, hy] = P(x, y, zRod)
  const outline = { width: 1.5, color: OUTLINE, join: 'round' } as const
  g.moveTo(hx, hy - 2)
    .lineTo(hx, hy + 4)
    .lineTo(hx - 7, hy + 9)
    .moveTo(hx, hy + 4)
    .lineTo(hx + 7, hy + 9)
    .stroke({ width: 1.4, color: 0x8f5d34, cap: 'round' })
  g.poly([
    hx - 5,
    hy + 7,
    hx + 5,
    hy + 7,
    hx + 11,
    hy + 14,
    hx + 11,
    hy + 26,
    hx + 7,
    hy + 26,
    hx + 6,
    hy + 17,
    hx + 6,
    hy + 32,
    hx - 6,
    hy + 32,
    hx - 6,
    hy + 17,
    hx - 7,
    hy + 26,
    hx - 11,
    hy + 26,
    hx - 11,
    hy + 14,
  ])
    .fill(0xcab6ec)
    .stroke(outline)
  g.ellipse(hx, hy + 7, 4.5, 3).fill(0xb199db).stroke({ width: 1.2, color: OUTLINE })
  g.roundRect(hx - 4, hy + 21, 8, 7, 2).fill(0xb9a2e0).stroke({ width: 1.1, color: OUTLINE })
}

function drawClosedVentedDoor(
  { P }: Projection,
  xA: number,
  xB: number,
  y: number,
  z0: number,
  z1: number,
  color: number,
  ventColor: number,
  latchColor: number,
  hingeSide: 'left' | 'right',
): Container {
  const view = new Container()
  const g = new Graphics()
  const stroke = { width: 2.1, color: OUTLINE, join: 'round' } as const
  const h = z1 - z0
  const pt = (t: number, z: number) => P(xA + (xB - xA) * t, y, z)

  // Solid front door panel completely concealing interior contents
  g.poly(flat(pt(0, z0), pt(1, z0), pt(1, z1), pt(0, z1)))
    .fill(color)
    .stroke(stroke)

  // Subtle recessed inner bevel line
  g.poly(flat(pt(0.08, z0 + 6), pt(0.92, z0 + 6), pt(0.92, z1 - 6), pt(0.08, z1 - 6))).stroke({
    width: 1.3,
    color: shade(color, -0.18),
    alpha: 0.65,
    join: 'round',
  })

  // 3 upper vents + 3 lower vents
  for (const zBase of [z1 - 24, z0 + 11]) {
    for (let k = 0; k < 3; k++) {
      const z = zBase + k * 6
      g.moveTo(...pt(0.24, z))
        .lineTo(...pt(0.76, z))
        .stroke({ width: 2.6, color: ventColor, cap: 'round' })
    }
  }

  // Latch plate on handle side (opposite hinges)
  const lt0 = hingeSide === 'left' ? 0.72 : 0.14
  const lt1 = hingeSide === 'left' ? 0.88 : 0.30
  g.poly(flat(pt(lt0, z0 + h * 0.44), pt(lt1, z0 + h * 0.44), pt(lt1, z0 + h * 0.56), pt(lt0, z0 + h * 0.56)))
    .fill(latchColor)
    .stroke({ width: 1.5, color: OUTLINE, join: 'round' })
  const [hxC, hyC] = pt((lt0 + lt1) / 2, z0 + h * 0.5)
  g.circle(hxC, hyC, 1.8).fill(OUTLINE)

  view.addChild(g)
  return view
}

function drawOpenVentedDoor(
  { P }: Projection,
  door: { hx: number; hy: number; tx: number; ty: number; h: number },
  color: number,
  ventColor: number,
  latchColor: number,
  side: -1 | 1,
): Container {
  const view = new Container()
  const g = new Graphics()
  const { hx, hy, tx, ty, h } = door
  const dx = tx - hx
  const dy = ty - hy
  const pt = (t: number, z: number) => P(hx + dx * t, hy + dy * t, z)
  const stroke = { width: 2.1, color: OUTLINE, join: 'round' } as const

  const thick = side === -1 ? 0.06 : -0.06
  g.poly(flat(P(tx, ty, 2), P(tx + thick, ty, 2), P(tx + thick, ty, h), P(tx, ty, h)))
    .fill(shade(color, -0.22))
    .stroke(stroke)

  g.poly(flat(pt(0, 2), pt(1, 2), pt(1, h), pt(0, h)))
    .fill(color)
    .stroke(stroke)

  for (const zBase of [h - 28, 12]) {
    for (let k = 0; k < 3; k++) {
      const z = zBase + k * 6
      g.moveTo(...pt(0.24, z))
        .lineTo(...pt(0.76, z))
        .stroke({ width: 2.6, color: ventColor, cap: 'round' })
    }
  }

  g.poly(flat(pt(0.68, h * 0.45), pt(0.86, h * 0.45), pt(0.86, h * 0.56), pt(0.68, h * 0.56)))
    .fill(latchColor)
    .stroke({ width: 1.5, color: OUTLINE, join: 'round' })
  const [hxC, hyC] = pt(0.77, h * 0.505)
  g.circle(hxC, hyC, 1.8).fill(OUTLINE)

  view.addChild(g)
  return view
}

// ---------- Decorate Furniture & Placement Previews ----------

export function drawFurnitureGraphic(
  proj: Projection,
  item: PlacedFurniture,
  options?: { alpha?: number },
): Container {
  const view = new Container()
  view.alpha = options?.alpha ?? 1
  const g = new Graphics()
  view.addChild(g)

  if (item.id === 'rug') {
    drawRug(g, proj, item.x, item.y, item.turn)
  } else if (item.id === 'stool') {
    drawWoodenStool(g, proj, item.x, item.y, item.turn)
  } else if (item.id === 'smallPlant') {
    drawSmallPlant(g, proj, item.x, item.y, item.turn)
  } else if (item.id === 'lowShelf') {
    drawLowShelf(g, proj, item.x, item.y, item.turn)
  }

  return view
}

function drawRug(g: Graphics, proj: Projection, cx: number, cy: number, turn: FurnitureTurn) {
  const { P } = proj
  const b = furnitureBounds({ id: 'rug', x: cx, y: cy, turn })
  const rPad = 0.08
  const corners = [
    P(b.x0 + rPad, b.y0 + rPad),
    P(b.x1 - rPad, b.y0 + rPad),
    P(b.x1 - rPad, b.y1 - rPad),
    P(b.x0 + rPad, b.y1 - rPad),
  ]

  // Soft floor drop shadow
  g.poly(
    flat(
      P(b.x0 + rPad, b.y0 + rPad, -2),
      P(b.x1 - rPad, b.y0 + rPad, -2),
      P(b.x1 - rPad, b.y1 - rPad, -2),
      P(b.x0 + rPad, b.y1 - rPad, -2),
    ),
  ).fill({ color: 0x4a2c17, alpha: 0.13 })

  // Warm cream base + cozy inner stitch trim
  g.poly(flat(...corners)).fill(0xfcf3df).stroke({ width: 2.3, color: OUTLINE, join: 'round' })

  const inPad = 0.24
  g.poly(
    flat(
      P(b.x0 + inPad, b.y0 + inPad),
      P(b.x1 - inPad, b.y0 + inPad),
      P(b.x1 - inPad, b.y1 - inPad),
      P(b.x0 + inPad, b.y1 - inPad),
    ),
  ).stroke({ width: 1.7, color: 0xe2c79a, join: 'round' })

  // Subtle geometric center diamond pattern aligned cleanly with rug direction
  const midX = (b.x0 + b.x1) / 2
  const midY = (b.y0 + b.y1) / 2
  const rx = (b.x1 - b.x0) * 0.22
  const ry = (b.y1 - b.y0) * 0.22
  g.poly(flat(P(midX, midY - ry), P(midX + rx, midY), P(midX, midY + ry), P(midX - rx, midY)))
    .fill(turn % 2 === 0 ? 0xf5dcb3 : 0xe9eef4)
    .stroke({ width: 1.4, color: 0xd4b281, join: 'round' })
}

function drawWoodenStool(g: Graphics, proj: Projection, cx: number, cy: number, turn: FurnitureTurn) {
  const { P } = proj
  const [sx, sy] = P(cx, cy)
  const stroke = { width: 2, color: OUTLINE, join: 'round' } as const

  // Floor shadow
  g.ellipse(sx, sy + 2, 22, 11).fill({ color: 0x4a2c17, alpha: 0.16 })

  // 4 wooden legs slightly flared
  const legOffsets: [number, number][] = [
    [-0.25, 0.25],
    [0.25, 0.25],
    [0.25, -0.25],
    [-0.25, -0.25],
  ]
  for (const [ox, oy] of legOffsets) {
    const [bx, by] = P(cx + ox * 1.15, cy + oy * 1.15, 0)
    const [tx, ty] = P(cx + ox * 0.85, cy + oy * 0.85, 22)
    g.moveTo(bx, by).lineTo(tx, ty).stroke({ width: 5.5, color: OUTLINE, cap: 'round' })
    g.moveTo(bx, by).lineTo(tx, ty).stroke({ width: 3.1, color: 0xb6763f, cap: 'round' })
  }

  // Footrest rung crossbar rotated per turn
  const [rA, rB] =
    turn % 2 === 0
      ? [P(cx - 0.24, cy + 0.24, 9), P(cx + 0.24, cy + 0.24, 9)]
      : [P(cx + 0.24, cy - 0.24, 9), P(cx + 0.24, cy + 0.24, 9)]
  g.moveTo(...rA).lineTo(...rB).stroke({ width: 4, color: OUTLINE, cap: 'round' })
  g.moveTo(...rA).lineTo(...rB).stroke({ width: 2.2, color: 0xc98b52, cap: 'round' })

  // Stool seat top (rounded isometric wood cushion/disk)
  const seatH = 24
  const [hx, hy] = P(cx, cy, seatH)
  g.ellipse(hx, hy + 4, 21, 10.5).fill(0xb97b44).stroke(stroke)
  g.ellipse(hx, hy, 21, 10.5).fill(0xe3a76b).stroke(stroke)
  // Wood grain stripe oriented by turn
  const grainAngle = turn * 0.55
  const gx = Math.cos(grainAngle) * 11
  const gy = Math.sin(grainAngle) * 4.5
  g.moveTo(hx - gx, hy - gy).lineTo(hx + gx, hy + gy).stroke({ width: 1.5, color: 0xc48449, cap: 'round' })
}

function drawSmallPlant(g: Graphics, proj: Projection, cx: number, cy: number, turn: FurnitureTurn) {
  const { P } = proj
  const [sx, sy] = P(cx, cy)
  const outline = { width: 2, color: OUTLINE, join: 'round' } as const

  g.ellipse(sx, sy + 2, 20, 10).fill({ color: 0x4a2c17, alpha: 0.16 })

  // Terracotta pot
  const [px, py] = P(cx, cy, 0)
  const potH = 22
  g.poly([px - 11, py - 2, px + 11, py - 2, px + 14, py - potH, px - 14, py - potH])
    .fill(0xd98454)
    .stroke(outline)
  g.roundRect(px - 15.5, py - potH - 5, 31, 8, 3).fill(0xe69868).stroke(outline)
  g.ellipse(px, py - potH - 3, 12, 5).fill(0x7c4e2e).stroke({ width: 1.5, color: OUTLINE })

  // Lush leaves rotated cleanly with `turn`
  const angleOffset = turn * (Math.PI / 2)
  const leaves: { dx: number; dy: number; len: number; col: number }[] = [
    { dx: -12, dy: -22, len: 1.0, col: 0x56a345 },
    { dx: 12, dy: -20, len: 0.95, col: 0x62b44e },
    { dx: -6, dy: -32, len: 1.15, col: 0x72c65c },
    { dx: 7, dy: -31, len: 1.1, col: 0x69bc54 },
    { dx: 0, dy: -37, len: 1.2, col: 0x7fd268 },
  ]
  const stemX = px
  const stemY = py - potH - 3
  for (let i = 0; i < leaves.length; i++) {
    const lf = leaves[(i + turn) % leaves.length]
    const rx = Math.cos(angleOffset) * lf.dx * 0.9 + Math.sin(angleOffset) * 5
    const tx = stemX + rx
    const ty = stemY + lf.dy
    g.moveTo(stemX, stemY)
      .quadraticCurveTo((stemX + tx) / 2 - 7, (stemY + ty) / 2, tx, ty)
      .quadraticCurveTo((stemX + tx) / 2 + 7, (stemY + ty) / 2, stemX, stemY)
      .fill(lf.col)
      .stroke({ width: 1.7, color: 0x3b6f30, join: 'round' })
  }
}

function drawLowShelf(g: Graphics, proj: Projection, cx: number, cy: number, turn: FurnitureTurn) {
  const { P } = proj
  const b = furnitureBounds({ id: 'lowShelf', x: cx, y: cy, turn })
  const w = b.x1 - b.x0
  const d = b.y1 - b.y0
  const h = 44

  // Floor drop shadow
  g.poly(
    flat(
      P(b.x0 - 0.04, b.y0 + 0.04, -1),
      P(b.x1 + 0.04, b.y0 + 0.04, -1),
      P(b.x1 + 0.04, b.y1 + 0.06, -1),
      P(b.x0 - 0.04, b.y1 + 0.06, -1),
    ),
  ).fill({ color: 0x4a2c17, alpha: 0.14 })

  // Outer wood cabinet box
  box(g, proj, b.x0, b.y0, 0, w, d, h, 0xc7894f, {
    top: 0xe3ad73,
    right: 0xb1743e,
    stroke: 2.2,
  })

  // Cubby openings + tiny colorful books on visible face (y1 when turn even, x1 when turn odd)
  const bookColors = turn >= 2 ? [0xef6f5e, 0xffd34d, 0x7fc4ea] : [0x7fc4ea, 0xef6f5e, 0xffd34d]
  if (turn % 2 === 0) {
    for (const [z0, z1] of [
      [5, 20],
      [23, 38],
    ]) {
      g.poly(flat(P(b.x0 + 0.12, b.y1, z0), P(b.x1 - 0.12, b.y1, z0), P(b.x1 - 0.12, b.y1, z1), P(b.x0 + 0.12, b.y1, z1)))
        .fill(0x8e572b)
        .stroke({ width: 1.5, color: OUTLINE, join: 'round' })
    }
    // Colorful tiny books standing inside upper cubby
    for (let i = 0; i < 3; i++) {
      const bx0 = b.x0 + 0.22 + i * 0.22
      const bx1 = bx0 + 0.17
      g.poly(flat(P(bx0, b.y1, 23), P(bx1, b.y1, 23), P(bx1, b.y1, 36), P(bx0, b.y1, 36)))
        .fill(bookColors[i])
        .stroke({ width: 1.3, color: OUTLINE, join: 'round' })
    }
  } else {
    for (const [z0, z1] of [
      [5, 20],
      [23, 38],
    ]) {
      g.poly(flat(P(b.x1, b.y0 + 0.12, z0), P(b.x1, b.y1 - 0.12, z0), P(b.x1, b.y1 - 0.12, z1), P(b.x1, b.y0 + 0.12, z1)))
        .fill(0x7e4d25)
        .stroke({ width: 1.5, color: OUTLINE, join: 'round' })
    }
    for (let i = 0; i < 3; i++) {
      const by0 = b.y0 + 0.22 + i * 0.22
      const by1 = by0 + 0.17
      g.poly(flat(P(b.x1, by0, 23), P(b.x1, by1, 23), P(b.x1, by1, 36), P(b.x1, by0, 36)))
        .fill(bookColors[i])
        .stroke({ width: 1.3, color: OUTLINE, join: 'round' })
    }
  }
}

export function drawPlacementFootprint(
  g: Graphics,
  proj: Projection,
  bounds: LockerRect,
  kind: 'valid' | 'invalid' | 'selected',
) {
  const { P } = proj
  const corners = [
    P(bounds.x0, bounds.y0),
    P(bounds.x1, bounds.y0),
    P(bounds.x1, bounds.y1),
    P(bounds.x0, bounds.y1),
  ]
  const color = kind === 'invalid' ? 0xef5b50 : kind === 'selected' ? 0xffcf40 : 0x57c77f
  const fillAlpha = kind === 'selected' ? 0.2 : 0.34
  g.poly(flat(...corners))
    .fill({ color, alpha: fillAlpha })
    .stroke({ width: 3, color, join: 'round' })

  if (kind === 'invalid') {
    g.moveTo(...corners[0]).lineTo(...corners[2]).stroke({ width: 2.8, color: 0xd9382e, cap: 'round' })
    g.moveTo(...corners[1]).lineTo(...corners[3]).stroke({ width: 2.8, color: 0xd9382e, cap: 'round' })
  }
}

export function furnitureHitPolygon(proj: Projection, item: PlacedFurniture): Polygon {
  const { P } = proj
  const b = furnitureBounds(item)
  const h = FURNITURE_CATALOG[item.id].kind === 'rug' ? 4 : item.id === 'lowShelf' ? 44 : 32
  const pad = 0.08
  const corners: [number, number][] = []
  for (const x of [b.x0 - pad, b.x1 + pad]) {
    for (const y of [b.y0 - pad, b.y1 + pad]) {
      for (const z of [0, h]) corners.push(P(x, y, z))
    }
  }
  return new Polygon(convexHull(corners).flat())
}
