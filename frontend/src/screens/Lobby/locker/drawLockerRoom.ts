/**
 * Draws Locker's angled 2D room in separate PixiJS layers:
 * - Warm wooden plank floor with front thickness & center plain cream mat
 * - Cream beadboard walls with wood trim & frosted arched wooden window
 * - Shared-frame two-compartment metal lockers (Dress Up teal + Star Shop blue-gray)
 *   with open vented doors and full-locker interactive hit targets
 */
import { Container, Graphics, Matrix, Polygon, Text } from 'pixi.js'
import type { Projection } from '../game/projection'
import { OUTLINE, box, flat, floorCircle, shade, type Scene } from '../game/scene'
import {
  LOCKER_DOORS,
  LOCKER_MAT,
  LOCKER_RD,
  LOCKER_RW,
  LOCKER_UNIT,
  LOCKER_WALL,
  LOCKER_WINDOW,
  type LockerId,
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

/** Warm wooden floor with planks, front edge thickness, and a plain cream center mat. */
export function drawLockerFloor({ proj, layers }: Scene): Container {
  const { P } = proj
  const view = new Container()
  const g = new Graphics()

  // Front edge thickness along bottom-left (y = RD) and bottom-right (x = RW)
  const edgeD = 15
  g.poly(flat(P(0, LOCKER_RD), P(LOCKER_RW, LOCKER_RD), P(LOCKER_RW, LOCKER_RD, -edgeD), P(0, LOCKER_RD, -edgeD)))
    .fill(0xc48248)
    .stroke({ width: 2.4, color: OUTLINE, join: 'round' })
  g.poly(flat(P(LOCKER_RW, 0), P(LOCKER_RW, LOCKER_RD), P(LOCKER_RW, LOCKER_RD, -edgeD), P(LOCKER_RW, 0, -edgeD)))
    .fill(0xb1713b)
    .stroke({ width: 2.4, color: OUTLINE, join: 'round' })

  // Warm wood floor base
  g.poly(flat(P(0, 0), P(LOCKER_RW, 0), P(LOCKER_RW, LOCKER_RD), P(0, LOCKER_RD))).fill(0xf3b474)

  // Wood planks running parallel to the back-right wall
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

  // Crisp perimeter floor outline
  g.poly(flat(P(0, 0), P(LOCKER_RW, 0), P(LOCKER_RW, LOCKER_RD), P(0, LOCKER_RD))).stroke({
    width: 2.5,
    color: OUTLINE,
    join: 'round',
  })

  // Plain cream oval floor mat in the center (open room, no other floor props)
  const [mx, my] = P(LOCKER_MAT.x, LOCKER_MAT.y)
  const [rx, ry] = proj.floorEllipse(LOCKER_MAT.r)
  g.ellipse(mx, my + 3, rx, ry).fill({ color: 0x4a2c17, alpha: 0.14 })
  floorCircle(g, proj, LOCKER_MAT.x, LOCKER_MAT.y, LOCKER_MAT.r)
    .fill(0xfcf3df)
    .stroke({ width: 2.5, color: OUTLINE })

  view.addChild(g)
  layers.floor.addChild(view)
  return view
}

/** Cream striped walls with wood trim, top thickness cap, and a frosted arched left window. */
export function drawLockerWalls({ proj, layers }: Scene): Container {
  const { P, unit: U } = proj
  const view = new Container()
  const t = 0.22 // wall thickness in tiles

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
    // Narrow wooden baseboard along the floor
    g.rect(0, -12, len, 12).fill(baseboard).stroke({ width: 1.8, color: OUTLINE })
    g.rect(0, -LOCKER_WALL, len, LOCKER_WALL).stroke({ width: 2.5, color: OUTLINE })
    wall.addChild(g)

    if (side === 'left') {
      drawFrostedArchedWindow(wall, U)
    }
    view.addChild(wall)
  }

  // Wooden top thickness cap & outer vertical wall ends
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

/** Frosted arched wooden window on the back-left wall. */
function drawFrostedArchedWindow(wall: Container, U: number) {
  const { y0, y1, z0, z1 } = LOCKER_WINDOW
  const uLeft = (LOCKER_RD - y1) * U
  const w = (y1 - y0) * U
  const cx = uLeft + w / 2
  const rOuter = w / 2 + 5
  const rInner = w / 2 - 2
  const springY = -(z1 - w / 2)

  const g = new Graphics()

  // Outer wood arch frame
  g.moveTo(cx - rOuter, -z0 + 3)
    .lineTo(cx - rOuter, springY)
    .arc(cx, springY, rOuter, Math.PI, 0)
    .lineTo(cx + rOuter, -z0 + 3)
    .closePath()
    .fill(0xc98444)
    .stroke({ width: 2.4, color: OUTLINE, join: 'round' })

  // Frosted glass opening (milky frosted panes, no external scenery)
  g.moveTo(cx - rInner, -z0)
    .lineTo(cx - rInner, springY)
    .arc(cx, springY, rInner, Math.PI, 0)
    .lineTo(cx + rInner, -z0)
    .closePath()
    .fill(0xf8f3e6)

  // Subtle lower frost tone + soft diagonal frosted highlights
  g.rect(cx - rInner, springY + 6, rInner * 2, -(springY + 6) - z0)
    .fill({ color: 0xece5d4, alpha: 0.72 })

  // Frosted sheen inside the arch
  g.moveTo(cx - rInner + 8, -z0 - 12)
    .lineTo(cx + 4, springY - rInner + 16)
    .lineTo(cx + 16, springY - rInner + 20)
    .lineTo(cx - rInner + 22, -z0 - 8)
    .closePath()
    .fill({ color: 0xffffff, alpha: 0.45 })

  // Wood mullions (vertical + horizontal crossbars)
  g.rect(cx - 2.5, springY - rInner, 5, -(springY - rInner) - z0)
    .fill(0xc98444)
    .stroke({ width: 1.6, color: OUTLINE })
  g.rect(cx - rInner, springY + 3, rInner * 2, 5)
    .fill(0xc98444)
    .stroke({ width: 1.6, color: OUTLINE })

  // Inner glass perimeter stroke
  g.moveTo(cx - rInner, -z0)
    .lineTo(cx - rInner, springY)
    .arc(cx, springY, rInner, Math.PI, 0)
    .lineTo(cx + rInner, -z0)
    .closePath()
    .stroke({ width: 2, color: OUTLINE, join: 'round' })

  // Wooden window sill
  g.roundRect(cx - rOuter - 5, -z0, rOuter * 2 + 10, 7, 3)
    .fill(0xd69354)
    .stroke({ width: 2.2, color: OUTLINE })

  wall.addChild(g)
}

export interface LockerViews {
  setHover: (id: LockerId | null) => void
}

/**
 * Draws the shared-frame two-compartment metal lockers (Dress Up teal + Star Shop blue-gray)
 * with open vented doors and full-locker clickable/tappable hit targets.
 */
export function drawLockerUnit(scene: Scene, onTapLocker: (id: LockerId) => void): LockerViews {
  const { proj } = scene
  const { P } = proj
  const { x0, xMid, x1, y0, y1, h } = LOCKER_UNIT
  const stroke = { width: 2.2, color: OUTLINE, join: 'round' } as const
  const thin = { width: 1.6, color: OUTLINE, join: 'round' } as const

  const cabinet = new Container()
  const bg = new Graphics()
  cabinet.addChild(bg)

  // Shared outer right wall & roof
  bg.poly(flat(P(x1, y0, 0), P(x1, y1, 0), P(x1, y1, h), P(x1, y0, h)))
    .fill(0xb9b0a3)
    .stroke(stroke)
  bg.poly(flat(P(x0, y0, h), P(x1, y0, h), P(x1, y1, h), P(x0, y1, h)))
    .fill(0xe6dfd3)
    .stroke(stroke)
  // Subtle roof center seam between Dress Up & Star Shop
  bg.moveTo(...P(xMid, y0, h)).lineTo(...P(xMid, y1, h)).stroke({ width: 1.4, color: OUTLINE, alpha: 0.45 })

  // --- Left interior: Dress Up (teal) ---
  const lIn0 = x0 + 0.08
  const lIn1 = xMid - 0.05
  const yBack = y0 + 0.1
  const zFloor = 5
  const zCeil = h - 9

  bg.poly(flat(P(lIn0, yBack, zFloor), P(lIn1, yBack, zFloor), P(lIn1, yBack, zCeil), P(lIn0, yBack, zCeil)))
    .fill(0x479288)
    .stroke(thin)
  bg.poly(flat(P(lIn0, yBack, zFloor), P(lIn0, y1, zFloor), P(lIn0, y1, zCeil), P(lIn0, yBack, zCeil)))
    .fill(0x3a7d74)
    .stroke(thin)
  bg.poly(flat(P(lIn0, yBack, zFloor), P(lIn1, yBack, zFloor), P(lIn1, y1, zFloor), P(lIn0, y1, zFloor)))
    .fill(0x5ba89d)
    .stroke(thin)

  // Clothes rod
  const yRod = yBack + 0.28
  const zRod = 88
  bg.moveTo(...P(lIn0 + 0.05, yRod, zRod))
    .lineTo(...P(lIn1 - 0.04, yRod, zRod))
    .stroke({ width: 4.5, color: OUTLINE, cap: 'round' })
  bg.moveTo(...P(lIn0 + 0.05, yRod, zRod))
    .lineTo(...P(lIn1 - 0.04, yRod, zRod))
    .stroke({ width: 2.5, color: 0xc2864f, cap: 'round' })

  // Hanging cream tee (left)
  drawHangingTee(bg, proj, x0 + 0.44, yRod, zRod)
  // Hanging lavender hoodie (right)
  drawHangingHoodie(bg, proj, x0 + 0.88, yRod, zRod)

  // --- Right interior: Star Shop (blue-gray) ---
  const rIn0 = xMid + 0.05
  const rIn1 = x1 - 0.08
  bg.poly(flat(P(rIn0, yBack, zFloor), P(rIn1, yBack, zFloor), P(rIn1, yBack, zCeil), P(rIn0, yBack, zCeil)))
    .fill(0x7d91a6)
    .stroke(thin)
  bg.poly(flat(P(rIn0, yBack, zFloor), P(rIn0, y1, zFloor), P(rIn0, y1, zCeil), P(rIn0, yBack, zCeil)))
    .fill(0x697c90)
    .stroke(thin)
  bg.poly(flat(P(rIn0, yBack, zFloor), P(rIn1, yBack, zFloor), P(rIn1, y1, zFloor), P(rIn0, y1, zFloor)))
    .fill(0x95a8bd)
    .stroke(thin)

  // Two clean display shelves inside Star Shop (no purchasable items)
  for (const zShelf of [38, 72]) {
    box(bg, proj, rIn0 + 0.01, yBack + 0.02, zShelf, rIn1 - rIn0 - 0.02, y1 - yBack - 0.06, 6, 0xc4beb5, {
      top: 0xd9d3ca,
      right: 0xafa9a0,
      stroke: 1.6,
    })
  }

  // --- Shared Front Metal Frame Rails & Divider ---
  const frameColor = 0xd8cfc2
  // Bottom sill
  bg.poly(flat(P(x0, y1, 0), P(x1, y1, 0), P(x1, y1, zFloor), P(x0, y1, zFloor)))
    .fill(frameColor)
    .stroke(stroke)
  // Top shared header beam
  bg.poly(flat(P(x0, y1, h - 22), P(x1, y1, h - 22), P(x1, y1, h), P(x0, y1, h)))
    .fill(frameColor)
    .stroke(stroke)
  // Left stile
  bg.poly(flat(P(x0, y1, 0), P(x0 + 0.08, y1, 0), P(x0 + 0.08, y1, h), P(x0, y1, h)))
    .fill(frameColor)
    .stroke(stroke)
  // Center shared mullion dividing Dress Up and Star Shop
  bg.poly(flat(P(xMid - 0.055, y1, 0), P(xMid + 0.055, y1, 0), P(xMid + 0.055, y1, h), P(xMid - 0.055, y1, h)))
    .fill(frameColor)
    .stroke(stroke)
  // Right stile
  bg.poly(flat(P(x1 - 0.08, y1, 0), P(x1, y1, 0), P(x1, y1, h), P(x1 - 0.08, y1, h)))
    .fill(frameColor)
    .stroke(stroke)

  // Cream label plaques sheared along the isometric front plane
  addLockerPlaque(cabinet, proj, (x0 + xMid) / 2, y1, h - 10, 'Dress Up', 'hanger')
  addLockerPlaque(cabinet, proj, (xMid + x1) / 2, y1, h - 10, 'Star Shop', 'star')

  // Subtle hover outline overlay (hidden unless pointer is over that locker)
  const dressHover = new Graphics()
  drawLockerHoverFrame(dressHover, proj, x0, xMid, y0, y1, h)
  dressHover.visible = false
  cabinet.addChild(dressHover)

  const shopHover = new Graphics()
  drawLockerHoverFrame(shopHover, proj, xMid, x1, y0, y1, h)
  shopHover.visible = false
  cabinet.addChild(shopHover)

  // Cabinet depth footprint
  scene.add(cabinet, x0, y0, x1, y1)

  // --- Open Vented Doors (separate DepthItems so depth sorting against companion is exact) ---
  const leftDoorView = drawVentedDoor(proj, LOCKER_DOORS.dressUp, 0x5fb3a6, 0x26544e, -1)
  const lDoor = LOCKER_DOORS.dressUp
  scene.add(
    leftDoorView,
    Math.min(lDoor.hx, lDoor.tx),
    lDoor.hy,
    Math.max(lDoor.hx, lDoor.tx),
    lDoor.ty,
  )

  const rightDoorView = drawVentedDoor(proj, LOCKER_DOORS.starShop, 0x8ca2b8, 0x3f5062, 1)
  const rDoor = LOCKER_DOORS.starShop
  scene.add(
    rightDoorView,
    Math.min(rDoor.hx, rDoor.tx),
    rDoor.hy,
    Math.max(rDoor.hx, rDoor.tx),
    rDoor.ty,
  )

  // --- Full-locker interactive hit polygons (covering full body + interior + label + open door) ---
  const wireTap = (target: Container, poly: Polygon, id: LockerId) => {
    target.hitArea = poly
    target.eventMode = 'static'
    target.cursor = 'pointer'
    target.on('pointerover', () => setHover(id))
    target.on('pointerout', () => setHover(null))
    target.on('pointertap', (e) => {
      e.stopPropagation()
      onTapLocker(id)
    })
  }

  const leftCabCorners: [number, number][] = []
  for (const x of [x0, xMid]) for (const y of [y0, y1]) for (const z of [0, h]) leftCabCorners.push(P(x, y, z))
  const leftCabPoly = new Polygon(convexHull(leftCabCorners).flat())
  const leftTap = new Container()
  leftTap.addChild(new Graphics())
  wireTap(leftTap, leftCabPoly, 'dressUp')
  cabinet.addChild(leftTap)

  const leftDoorCorners: [number, number][] = [
    P(lDoor.hx, lDoor.hy, 0),
    P(lDoor.tx, lDoor.ty, 0),
    P(lDoor.tx, lDoor.ty, lDoor.h),
    P(lDoor.hx, lDoor.hy, lDoor.h),
  ]
  wireTap(leftDoorView, new Polygon(convexHull(leftDoorCorners).flat()), 'dressUp')

  const rightCabCorners: [number, number][] = []
  for (const x of [xMid, x1]) for (const y of [y0, y1]) for (const z of [0, h]) rightCabCorners.push(P(x, y, z))
  const rightCabPoly = new Polygon(convexHull(rightCabCorners).flat())
  const rightTap = new Container()
  rightTap.addChild(new Graphics())
  wireTap(rightTap, rightCabPoly, 'starShop')
  cabinet.addChild(rightTap)

  const rightDoorCorners: [number, number][] = [
    P(rDoor.hx, rDoor.hy, 0),
    P(rDoor.tx, rDoor.ty, 0),
    P(rDoor.tx, rDoor.ty, rDoor.h),
    P(rDoor.hx, rDoor.hy, rDoor.h),
  ]
  wireTap(rightDoorView, new Polygon(convexHull(rightDoorCorners).flat()), 'starShop')

  const setHover = (id: LockerId | null) => {
    dressHover.visible = id === 'dressUp'
    shopHover.visible = id === 'starShop'
  }

  return { setHover }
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

function addLockerPlaque(
  parent: Container,
  { P }: Projection,
  cx: number,
  y: number,
  z: number,
  label: string,
  icon: 'hanger' | 'star',
) {
  const [X, Y] = P(cx, y, z)
  const plaque = new Container()
  plaque.setFromMatrix(new Matrix(1, 0.5, 0, 1, X, Y))

  const g = new Graphics()
  g.roundRect(-27, -9, 54, 18, 9).fill(0xfff9ec).stroke({ width: 1.8, color: OUTLINE })
  if (icon === 'hanger') {
    g.moveTo(-21, -2)
      .quadraticCurveTo(-18.5, -5.5, -16, -2.5)
      .lineTo(-13, 1.5)
      .lineTo(-23.5, 1.5)
      .lineTo(-18.5, -2)
      .stroke({ width: 1.3, color: STROKE_DARK, join: 'round', cap: 'round' })
  } else {
    g.star(-18.5, 0, 5, 5, 2.3).fill(0xffcf40).stroke({ width: 1.1, color: OUTLINE })
  }
  plaque.addChild(g)

  const txt = new Text({
    text: label,
    style: { fontFamily: 'Fredoka', fontWeight: '700', fontSize: 9.5, fill: STROKE_DARK },
    resolution: 2,
  })
  txt.anchor.set(0.5)
  txt.position.set(5, 0)
  plaque.addChild(txt)
  parent.addChild(plaque)
}

function drawHangingTee(g: Graphics, { P }: Projection, x: number, y: number, zRod: number) {
  const [hx, hy] = P(x, y, zRod)
  const outline = { width: 1.5, color: OUTLINE, join: 'round' } as const
  // Hanger hook & shoulders
  g.moveTo(hx, hy - 2)
    .lineTo(hx, hy + 4)
    .lineTo(hx - 7, hy + 9)
    .moveTo(hx, hy + 4)
    .lineTo(hx + 7, hy + 9)
    .stroke({ width: 1.4, color: 0x8f5d34, cap: 'round' })
  // Cream t-shirt body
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
  // Hanger
  g.moveTo(hx, hy - 2)
    .lineTo(hx, hy + 4)
    .lineTo(hx - 7, hy + 9)
    .moveTo(hx, hy + 4)
    .lineTo(hx + 7, hy + 9)
    .stroke({ width: 1.4, color: 0x8f5d34, cap: 'round' })
  // Lavender hoodie body + sleeves + hood + pocket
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

function drawVentedDoor(
  { P }: Projection,
  door: { hx: number; hy: number; tx: number; ty: number; h: number },
  color: number,
  ventColor: number,
  side: -1 | 1,
): Container {
  const view = new Container()
  const g = new Graphics()
  const { hx, hy, tx, ty, h } = door
  const dx = tx - hx
  const dy = ty - hy
  const pt = (t: number, z: number) => P(hx + dx * t, hy + dy * t, z)
  const stroke = { width: 2.1, color: OUTLINE, join: 'round' } as const

  // Door thickness edge along tip
  const thick = side === -1 ? 0.06 : -0.06
  g.poly(flat(P(tx, ty, 2), P(tx + thick, ty, 2), P(tx + thick, ty, h), P(tx, ty, h)))
    .fill(shade(color, -0.22))
    .stroke(stroke)

  // Main door panel
  g.poly(flat(pt(0, 2), pt(1, 2), pt(1, h), pt(0, h)))
    .fill(color)
    .stroke(stroke)

  // 3 upper vents + 3 lower vents
  for (const zBase of [h - 28, 12]) {
    for (let k = 0; k < 3; k++) {
      const z = zBase + k * 6
      g.moveTo(...pt(0.24, z))
        .lineTo(...pt(0.76, z))
        .stroke({ width: 2.6, color: ventColor, cap: 'round' })
    }
  }

  // Metal latch plate & handle
  const [lx0, ly0] = pt(0.68, h * 0.45)
  const [lx1, ly1] = pt(0.86, h * 0.45)
  const [lx2, ly2] = pt(0.86, h * 0.56)
  const [lx3, ly3] = pt(0.68, h * 0.56)
  g.poly([lx0, ly0, lx1, ly1, lx2, ly2, lx3, ly3])
    .fill(0xd9d2c7)
    .stroke({ width: 1.5, color: OUTLINE, join: 'round' })
  const [hxC, hyC] = pt(0.77, h * 0.505)
  g.circle(hxC, hyC, 1.8).fill(OUTLINE)

  view.addChild(g)
  return view
}
