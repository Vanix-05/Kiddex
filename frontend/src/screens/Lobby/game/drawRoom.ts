/**
 * Draws the classroom: the wooden floor with rugs and the Quiz Stage, the back
 * walls with their windows, chalkboard, banner and door, every piece of
 * furniture, and the low railing at the front. Positions come from room.ts.
 */
import { Container, Graphics, Matrix, Text } from 'pixi.js'
import { WALL, type Projection } from './projection'
import {
  CHAIR_BACK_DY,
  CHAIR_DX,
  CHAIR_FRONT_DY,
  CHAIR_SIZE,
  CUBBIES,
  DESK_GROUPS,
  DOOR_MAT,
  BALL_BASKET,
  PLAY_CORNER,
  PLANT_SIZE,
  PLANTS,
  STAR_STAND,
  RD,
  RW,
  STAGE,
  CORK_BOARD,
  STAR_SHOP,
  TEACHER_DESK,
  XMAS_TREE,
} from './room'
import { box, cylinder, flat, floorCircle, OUTLINE, shade, type Scene } from './scene'

/**
 * The Star Shop stall, a small sari-sari style shop: a back panel with 2 shelves
 * of boxes, a striped counter with a gold star, a cap, a bow and a jar of stars
 * on it, 2 posts holding a red and cream awning, and the yellow STAR SHOP sign.
 * The side facing the room is the right side (x1) when diagonal, the front (y1)
 * when straight. Buying is not built yet: the stall opens a Coming soon card.
 */
function drawStarShop(proj: Projection): Container {
  const { P, diag } = proj
  const view = new Container()
  const g = new Graphics()
  view.addChild(g)
  const s = STAR_SHOP
  const H = 46 // counter height (px)
  const x0 = s.x0
  const x1 = s.x1 + 0.15
  const y0 = s.y0 + 0.2
  const y1 = s.y1 - 0.2
  const stroke = (width: number) => ({ width, color: OUTLINE })

  // The back panel (light wood) against the wall, with 2 shelves of colorful boxes.
  box(g, proj, x0, y0, 0, 0.18, y1 - y0, 150, 0xdba26a, { top: 0xe8b882 })
  const boxColors = [0xef6f5e, 0x7fc4ea, 0xffc94d, 0xc9b6f0, 0x7dbf7a, 0xf0a050, 0xff9fbf]
  ;[74, 108].forEach((z, row) => {
    g.poly(flat(P(0.18, y0 + 0.1, z), P(0.18, y1 - 0.1, z), P(0.42, y1 - 0.1, z), P(0.42, y0 + 0.1, z)))
      .fill(0xa86c3a)
      .stroke(stroke(1.3))
    const count = row === 0 ? 4 : 3
    for (let i = 0; i < count; i++) {
      const y = y0 + 0.45 + ((y1 - y0 - 0.9) * (i + (row === 0 ? 0 : 0.5))) / (count - (row === 0 ? 1 : 0))
      const [X, Y] = P(0.3, y, z + 2)
      g.roundRect(X - 9, Y - 16, 18, 16, 5).fill(boxColors[(i + row * 4) % boxColors.length]).stroke(stroke(1.5))
    }
  })

  // The counter, with pale yellow stripes and a gold star on the side facing the room.
  box(g, proj, x0 + 0.2, y0, 0, x1 - x0 - 0.2, y1 - y0, H, 0xc98f5a, { top: 0xe8b882 })
  const stripes = diag ? 6 : 3
  for (let i = 0; i < stripes; i += 2) {
    if (diag) {
      const ya = y0 + ((y1 - y0) * i) / stripes
      const yb = y0 + ((y1 - y0) * (i + 1)) / stripes
      g.poly(flat(P(x1, ya, 6), P(x1, yb, 6), P(x1, yb, H - 8), P(x1, ya, H - 8))).fill({ color: 0xffe3a3, alpha: 0.85 })
    } else {
      const xa = x0 + 0.2 + ((x1 - x0 - 0.2) * i) / stripes
      const xb = x0 + 0.2 + ((x1 - x0 - 0.2) * (i + 1)) / stripes
      g.poly(flat(P(xa, y1, 6), P(xb, y1, 6), P(xb, y1, H - 8), P(xa, y1, H - 8))).fill({ color: 0xffe3a3, alpha: 0.85 })
    }
  }
  const [sx, sy] = diag ? P(x1, (y0 + y1) / 2, H / 2) : P((x0 + 0.2 + x1) / 2, y1, H / 2)
  g.star(sx, sy, 5, 13, 6).fill(0xffd34d).stroke(stroke(2))

  // On the counter: a red cap, a pink bow and a glass jar of gold stars.
  const onTop = (t: number) => (diag ? P(x0 + 0.55, y0 + (y1 - y0) * t, H) : P(x0 + 0.5, y0 + (y1 - y0) * t, H))
  const [cx, cy] = onTop(0.2)
  g.ellipse(cx, cy - 6, 12, 9).fill(0xef6f5e).stroke(stroke(1.6))
  g.ellipse(cx + 9, cy - 2, 8, 3).fill(0xd8584a).stroke(stroke(1.4))
  const [bx, by] = onTop(0.55)
  g.poly([bx - 13, by - 12, bx, by - 6, bx - 13, by]).fill(0xff9fbf).stroke(stroke(1.5))
  g.poly([bx + 13, by - 12, bx, by - 6, bx + 13, by]).fill(0xff9fbf).stroke(stroke(1.5))
  g.circle(bx, by - 6, 4).fill(0xff7fa8).stroke(stroke(1.4))
  const [jx, jy] = onTop(0.85)
  g.roundRect(jx - 10, jy - 26, 20, 26, 6).fill({ color: 0xe8f6ff, alpha: 0.9 }).stroke(stroke(1.6))
  g.star(jx - 3, jy - 10, 5, 5, 2.4).fill(0xffd34d)
  g.star(jx + 4, jy - 16, 5, 5, 2.4).fill(0xffd34d)
  g.star(jx + 1, jy - 5, 5, 4, 2).fill(0xffd34d)

  // 2 wooden posts at the front corners.
  const posts = diag
    ? [P(x1 + 0.05, y0, H), P(x1 + 0.05, y0, 128), P(x1 + 0.05, y1, H), P(x1 + 0.05, y1, 128)]
    : [P(x0 + 0.22, y1 + 0.05, H), P(x0 + 0.22, y1 + 0.05, 128), P(x1, y1 + 0.05, H), P(x1, y1 + 0.05, 128)]
  for (let i = 0; i < 4; i += 2) {
    g.moveTo(...posts[i]).lineTo(...posts[i + 1]).stroke(stroke(5))
    g.moveTo(...posts[i]).lineTo(...posts[i + 1]).stroke({ width: 3, color: 0xa86c3a })
  }

  // The red and cream striped awning, sloping from the wall down to the posts, with a scalloped front edge.
  const segs = 7
  for (let i = 0; i < segs; i++) {
    const ya = y0 - 0.15 + ((y1 - y0 + 0.3) * i) / segs
    const yb = y0 - 0.15 + ((y1 - y0 + 0.3) * (i + 1)) / segs
    const color = i % 2 ? 0xfff6e6 : 0xef6f5e
    g.poly(flat(P(x0, ya, 150), P(x0, yb, 150), P(x1 + 0.35, yb, 124), P(x1 + 0.35, ya, 124))).fill(color).stroke(stroke(1.6))
    const [mx, my] = P(x1 + 0.35, (ya + yb) / 2, 124)
    // Straight view: the scallops hang along the side; the front edge gets them below.
    if (diag) g.ellipse(mx, my + 3, 11, 6).fill(color).stroke(stroke(1.4))
  }
  if (!diag) {
    // The awning's front edge faces the room in the straight view.
    const n = 3
    for (let i = 0; i < n; i++) {
      const xa = x0 + ((x1 + 0.35 - x0) * i) / n
      const xb = x0 + ((x1 + 0.35 - x0) * (i + 1)) / n
      const za = 150 - (26 * (xa - x0)) / (x1 + 0.35 - x0)
      const zb = 150 - (26 * (xb - x0)) / (x1 + 0.35 - x0)
      const [ax, ay] = P(xa, y1 + 0.15, za)
      const [bx2, by2] = P(xb, y1 + 0.15, zb)
      g.ellipse((ax + bx2) / 2, (ay + by2) / 2 + 4, (bx2 - ax) / 2, 7).fill(i % 2 ? 0xfff6e6 : 0xef6f5e).stroke(stroke(1.4))
    }
  }

  // The yellow sign above the awning: a white star and STAR SHOP.
  // Straight view: it hangs at the back of the stall, so a Student at the counter (and their action button) doesn't cover it.
  const [tx, ty] = diag ? P(0.12, (y0 + y1) / 2, 168) : P(0.95, y0 + 0.3, 175)
  g.roundRect(tx - 70, ty - 20, 140, 34, 10).fill(0xffd34d).stroke(stroke(2.4))
  g.star(tx - 50, ty - 3, 5, 9, 4.2).fill(0xffffff).stroke(stroke(1.5))
  const label = new Text({ text: 'STAR SHOP', style: { fontFamily: 'Fredoka', fontWeight: '700', fontSize: 17, fill: 0x4a3426 }, resolution: 2 })
  label.anchor.set(0.5)
  label.position.set(tx + 12, ty - 3)
  view.addChild(label)
  return view
}

/** The words on the walls. */
export interface RoomText {
  /** Chalkboard, big line. */
  hello: string
  /** Chalkboard, second line. */
  today: string
  /** The banner over the Quiz Stage. */
  banner: string
}

const CHAIR_COLORS = [0x7fc4ea, 0x7dbf7a, 0xef8a7e, 0xffc94d]
const BOOK_COLORS = [0xef6f5e, 0x7fc4ea, 0x7dbf7a, 0xffc94d]
const FLAG_COLORS = [0xef6f5e, 0xffd34d, 0x7dbf7a, 0x7fc4ea, 0xc9b6f0, 0xf0a050]

// ---------- Floor ----------

/** The floor, rugs, door mat and Quiz Stage. Static: one container to cache. */
export function drawFloor({ proj, layers }: Scene): Container {
  const { P, diag } = proj
  const view = new Container()

  const g = new Graphics()
  // The floor's thickness along the front edges.
  g.poly(flat(P(0, RD), P(RW, RD), P(RW, RD, -16), P(0, RD, -16))).fill(0xb87a45).stroke({ width: 2.2, color: OUTLINE })
  g.poly(flat(P(RW, 0), P(RW, RD), P(RW, RD, -16), P(RW, 0, -16))).fill(0xa86c3a).stroke({ width: 2.2, color: OUTLINE })
  g.poly(flat(P(0, 0), P(RW, 0), P(RW, RD), P(0, RD))).fill(0xeab77a)
  // Planks run along x.
  const line = { width: 1.4, color: 0xc98f55, alpha: 0.75 }
  for (let y = 0, row = 0; y < RD; y += 0.5, row++) {
    if (row % 2) g.poly(flat(P(0, y), P(RW, y), P(RW, y + 0.5), P(0, y + 0.5))).fill({ color: 0xe2ad6f, alpha: 0.8 })
    g.moveTo(...P(0, y)).lineTo(...P(RW, y)).stroke(line)
    for (let x = (row % 3) * 1.3 + 0.6; x < RW; x += 3.9) g.moveTo(...P(x, y)).lineTo(...P(x, y + 0.5)).stroke(line)
  }
  g.poly(flat(P(0, 0), P(RW, 0), P(RW, RD), P(0, RD))).stroke({ width: 2.5, color: OUTLINE })

  // Sun patches from the windows.
  const beam = (...corners: [number, number][]) => g.poly(flat(...corners)).fill({ color: 0xfff6d6, alpha: 0.28 })
  if (diag) {
    beam(P(0, 0.9), P(0, 2.5), P(3.4, 4.3), P(3.4, 2.7))
    beam(P(0, 12.6), P(0, 14.2), P(3.2, 15), P(3.2, 13.9))
  }
  beam(P(1.1, 0), P(2.7, 0), P(4.6, 3.3), P(3, 3.3))
  beam(P(12.4, 0), P(13.6, 0), P(15.4, 3.1), P(14.2, 3.1))

  // Rugs: Teacher's Desk, the pink one in front of the Star Shop (a welcome mat), Match Corner.
  const rug = (x: number, y: number, r: number, color: number) => {
    floorCircle(g, proj, x, y, r).fill(color).stroke({ width: 2.5, color: OUTLINE })
    floorCircle(g, proj, x, y, r - 0.5).stroke({ width: 2, color: 0xffffff, alpha: 0.7 })
  }
  rug(2.9, 2.5, 2.6, 0xf7d58a)
  rug(2.6, 10.9, 2.9, 0xffc9c4)
  drawPlayCircle(g, proj)
  const m = DOOR_MAT
  g.poly(flat(P(m.x0, m.y0), P(m.x1, m.y0), P(m.x1, m.y1), P(m.x0, m.y1))).fill(0x7dbf7a).stroke({ width: 2, color: OUTLINE })

  // The Quiz Stage: a low platform with lights along its front.
  const s = STAGE
  box(g, proj, s.x0, s.y0, 0, s.x1 - s.x0, s.y1 - s.y0, s.h, 0xb9a2e8, { top: 0xcdbaf3 })
  for (let i = 0; i < 6; i++) {
    const [X, Y] = P(s.x0 + 0.5 + i * 0.95, s.y1, s.h / 2)
    g.circle(X, Y, 3.2).fill(0xffd34d).stroke({ width: 1.5, color: OUTLINE })
  }
  const zs = s.h + 0.5
  g.poly(flat(P(s.x0 + 0.8, 0.6, zs), P(s.x1 - 0.8, 0.6, zs), P(s.x1 - 0.8, 2.4, zs), P(s.x0 + 0.8, 2.4, zs))).stroke({ width: 2, color: 0xffffff, alpha: 0.6 })

  view.addChild(g)
  layers.floor.addChild(view)
  return view
}

// ---------- Walls ----------

/** The back walls with everything hanging on them. Static: one container to cache. */
export function drawWalls({ proj, layers }: Scene, text: RoomText): Container {
  const { P, diag, unit: U } = proj
  const view = new Container()
  const t = 0.3 // wall thickness in tiles

  // In the diagonal view the left wall stands too; front-on, only the back wall.
  for (const side of diag ? (['left', 'back'] as const) : (['back'] as const)) {
    const wall = new Container()
    // Wall-local px: u runs along the wall, y is 0 at the floor and -WALL at the top.
    if (side === 'back') {
      const [X, Y] = P(0, 0)
      wall.setFromMatrix(new Matrix(1, diag ? 0.5 : 0, 0, 1, X, Y))
    } else {
      const [X, Y] = P(0, RD)
      wall.setFromMatrix(new Matrix(1, -0.5, 0, 1, X, Y))
    }
    const len = (side === 'back' ? RW : RD) * U
    const paper = side === 'back' ? 0xfdf0dc : 0xf4e2c8
    const panel = side === 'back' ? 0xdca46a : 0xcf955c
    const g = new Graphics()
    g.rect(0, -WALL, len, WALL).fill(paper)
    for (let u = 14; u < len; u += 28) g.moveTo(u, -WALL + 6).lineTo(u, -54).stroke({ width: 1.2, color: 0xe9d3b4, alpha: 0.8 })
    g.rect(0, -52, len, 52).fill(panel)
    for (let u = 16; u < len; u += 16) g.moveTo(u, -50).lineTo(u, 0).stroke({ width: 1.2, color: shade(panel, -0.12) })
    g.rect(0, -56, len, 7).fill(shade(panel, -0.08)).stroke({ width: 2, color: OUTLINE })
    g.rect(0, -WALL, len, WALL).stroke({ width: 2.5, color: OUTLINE })
    wall.addChild(g)
    if (side === 'back') decorateBackWall(wall, U, text)
    else decorateLeftWall(wall, U)
    drawBunting(wall, len)
    view.addChild(wall)
  }

  // The walls' top edge (their thickness).
  const caps = new Graphics()
  const stroke = { width: 2.2, color: OUTLINE, join: 'round' } as const
  if (diag) {
    caps.poly(flat(P(-t, -t, WALL), P(RW, -t, WALL), P(RW, 0, WALL), P(0, 0, WALL), P(0, RD, WALL), P(-t, RD, WALL))).fill(0xc98f5a).stroke(stroke)
    caps.poly(flat(P(0, RD, 0), P(-t, RD, 0), P(-t, RD, WALL), P(0, RD, WALL))).fill(0xd7a06a).stroke(stroke)
    caps.poly(flat(P(RW, 0, 0), P(RW, -t, 0), P(RW, -t, WALL), P(RW, 0, WALL))).fill(0xb98050).stroke(stroke)
  } else {
    caps.poly(flat(P(-0.16, -t, WALL), P(RW + 0.16, -t, WALL), P(RW + 0.16, 0, WALL), P(-0.16, 0, WALL))).fill(0xc98f5a).stroke(stroke)
  }
  view.addChild(caps)

  layers.walls.addChild(view)
  return view
}

function wallText(wall: Container, text: string, x: number, y: number, size: number, color: number, weight: '400' | '500' | '600' | '700' = '700', anchorX = 0.5) {
  const t = new Text({ text, style: { fontFamily: 'Fredoka', fontWeight: weight, fontSize: size, fill: color }, resolution: 2 })
  t.anchor.set(anchorX, 0.5)
  t.position.set(x, y)
  wall.addChild(t)
}

/** A window looking out at the sea: u = left edge, w = width, z0..z1 = height above the floor. */
function drawWindow(g: Graphics, u: number, w: number, z0: number, z1: number) {
  const h = z1 - z0
  g.roundRect(u - 4, -z1 - 4, w + 8, h + 8, 6).fill(0xffffff).stroke({ width: 2.5, color: OUTLINE })
  g.rect(u, -z1, w, h * 0.58).fill(0xbfe8f7)
  g.rect(u, -z1 + h * 0.58, w, h * 0.42).fill(0x6cc3e2)
  g.moveTo(u, -z1 + h * 0.58).lineTo(u + w, -z1 + h * 0.58).stroke({ width: 1.5, color: 0x4aa8cc })
  g.ellipse(u + w * 0.3, -z1 + h * 0.26, w * 0.14, 5).fill(0xffffff)
  g.ellipse(u + w * 0.42, -z1 + h * 0.22, w * 0.1, 6).fill(0xffffff)
  g.moveTo(u + w / 2, -z1).lineTo(u + w / 2, -z0).moveTo(u, -z1 + h / 2).lineTo(u + w, -z1 + h / 2).stroke({ width: 5, color: 0xffffff })
  g.rect(u, -z1, w, h).stroke({ width: 2, color: OUTLINE })
  g.roundRect(u - 8, -z0 + 2, w + 16, 8, 3).fill(0xffffff).stroke({ width: 2, color: OUTLINE })
}

function decorateBackWall(wall: Container, U: number, text: RoomText) {
  const g = new Graphics()
  wall.addChild(g)
  drawWindow(g, 1.2 * U, 1.4 * U, 62, 126)
  drawWindow(g, 12.5 * U, 1.0 * U, 62, 126)

  // The green chalkboard.
  const u0 = 4.6 * U
  const w = 6.1 * U
  g.roundRect(u0 - 6, -132, w + 12, 86, 6).fill(0xb98050).stroke({ width: 2.5, color: OUTLINE })
  g.rect(u0, -126, w, 74).fill(0x3f7a5a).stroke({ width: 2, color: 0x2c5a41 })
  g.rect(u0 + w * 0.1, -50, w * 0.8, 6).fill(0xb98050).stroke({ width: 2, color: OUTLINE })
  g.rect(u0 + 30, -53, 14, 3).fill(0xffffff)
  g.rect(u0 + 52, -53, 10, 3).fill(0xffd34d)
  wallText(wall, text.hello, u0 + 16, -101, 21, 0xffffff, '600', 0)
  wallText(wall, text.today, u0 + 16, -81, 14, 0xffe59a, '500', 0)
  wallText(wall, 'Finish your mission, then check the Star Students!', u0 + 16, -65, 12, 0xd9f0e3, '400', 0)
  // A chalk sun.
  const sun = new Graphics()
  const sx = u0 + w - 34
  const sy = -96
  sun.circle(sx, sy, 11)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    sun.moveTo(sx + Math.cos(a) * 15, sy + Math.sin(a) * 15).lineTo(sx + Math.cos(a) * 20, sy + Math.sin(a) * 20)
  }
  sun.stroke({ width: 2, color: 0xffe59a })
  wall.addChild(sun)

  // Quiz Stage: curtains, a valance and the section banner.
  const curtain = (u: number, dir: 1 | -1) => {
    g.poly([u, -WALL + 8, u + 30 * dir, -WALL + 8, u + 22 * dir, -14, u + 4 * dir, -6]).fill(0xef6f5e).stroke({ width: 2.2, color: OUTLINE, join: 'round' })
    for (let k = 1; k < 3; k++) {
      g.moveTo(u + k * 9 * dir, -WALL + 12).lineTo(u + k * 7 * dir + 2 * dir, -14).stroke({ width: 1.5, color: 0xc9483c })
    }
  }
  curtain(STAGE.x0 * U + 0.05 * U, 1)
  curtain(STAGE.x1 * U - 0.05 * U, -1)
  g.roundRect(STAGE.x0 * U, -WALL + 2, (STAGE.x1 - STAGE.x0) * U, 16, 4).fill(0xc9483c).stroke({ width: 2, color: OUTLINE })
  // The banner hangs high, so the Star Students board stands under it.
  const mid = ((STAGE.x0 + STAGE.x1) / 2) * U
  g.roundRect(mid - 1.8 * U, -130, 3.6 * U, 26, 8).fill(0xfff3d6).stroke({ width: 2.5, color: OUTLINE })
  wallText(wall, text.banner, mid, -117, 15, 0x5b3a22)

  // The green door to Outside.
  const d0 = DOOR_MAT.x0 * U
  const dw = 1.45 * U
  g.roundRect(d0 - 6, -118, dw + 12, 118, 6).fill(0xffffff).stroke({ width: 2.5, color: OUTLINE })
  g.rect(d0, -112, dw, 112).fill(0x6fbf6c).stroke({ width: 2.2, color: OUTLINE })
  g.roundRect(d0 + 10, -100, dw - 20, 34, 5).fill(0xbfe8f7).stroke({ width: 2, color: OUTLINE })
  g.rect(d0 + 10, -56, dw - 20, 36).stroke({ width: 2, color: 0x4f9a54 })
  g.circle(d0 + dw - 12, -52, 4.5).fill(0xffd34d).stroke({ width: 2, color: OUTLINE })
}

function decorateLeftWall(wall: Container, U: number) {
  const g = new Graphics()
  wall.addChild(g)
  // On the left wall, u grows toward the back corner.
  const u = (y: number) => (RD - y) * U
  drawWindow(g, u(2.5), 1.6 * U, 62, 126)
  drawWindow(g, u(14.2), 1.6 * U, 58, 122)

  // A cork board with pinned class notes (decoration: the Star Students board is on the Quiz Stage).
  const b0 = u(CORK_BOARD.y1)
  const bw = (CORK_BOARD.y1 - CORK_BOARD.y0) * U
  g.roundRect(b0, -128, bw, 64, 6).fill(0xd9a86c).stroke({ width: 2.5, color: OUTLINE })
  g.rect(b0 + 6, -122, bw - 12, 52).fill(0xe8c08a)
  for (const [x, y, color] of [
    [14, -114, 0xffe59a],
    [52, -110, 0xc9e7fa],
    [92, -116, 0xffc9c4],
    [30, -92, 0xc9f0d9],
    [70, -94, 0xe4d6fa],
    [110, -92, 0xffe59a],
  ]) {
    g.rect(b0 + x, y, 26, 20).fill(color).stroke({ width: 1.5, color: OUTLINE })
    g.circle(b0 + x + 13, y + 2, 2.5).fill(0xef6f5e)
  }

  // ABC strip.
  const tiles = [0xffc9c4, 0xffe59a, 0xc9f0d9, 0xc9e7fa, 0xe4d6fa, 0xffd8b0]
  'ABCDEF'.split('').forEach((letter, i) => {
    const x = u(11.0) + i * 22
    g.roundRect(x, -146, 18, 18, 4).fill(tiles[i]).stroke({ width: 1.6, color: OUTLINE })
    wallText(wall, letter, x + 9, -137, 12, 0x5b3a22)
  })
}

function drawBunting(wall: Container, len: number) {
  const g = new Graphics()
  for (let u = 10, i = 0; u < len - 20; u += 30, i++) {
    g.poly([u, -WALL + 6 + Math.sin(u * 0.05) * 2, u + 22, -WALL + 7 + Math.sin(u * 0.05 + 1) * 2, u + 11, -WALL + 26])
      .fill(FLAG_COLORS[i % FLAG_COLORS.length])
      .stroke({ width: 1.6, color: OUTLINE, join: 'round' })
  }
  g.moveTo(0, -WALL + 6).lineTo(len, -WALL + 6).stroke({ width: 1.6, color: OUTLINE })
  wall.addChild(g)
}

// ---------- Furniture ----------

/** Every piece of furniture, each one depth-sorted on its own footprint. */
export function drawFurniture(scene: Scene): Furniture {
  const { proj } = scene
  const { P, diag } = proj
  const prop = (x0: number, y0: number, x1: number, y1: number, draw: (g: Graphics) => void) => {
    const g = new Graphics()
    draw(g)
    scene.add(g, x0, y0, x1, y1)
  }

  // Teacher's Desk, with books, a paper and an apple.
  const td = TEACHER_DESK
  prop(td.x0, td.y0, td.x1, td.y1, (g) => {
    box(g, proj, td.x0, td.y0, 0, td.x1 - td.x0, td.y1 - td.y0, 36, 0xc0824a, { top: 0xd99d62 })
    box(g, proj, 1.9, 2.15, 36, 0.55, 0.4, 12, 0x7fc4ea)
    box(g, proj, 1.92, 2.17, 48, 0.5, 0.36, 8, 0xef6f5e)
    const [ax, ay] = P(3.4, 2.3, 44)
    g.circle(ax, ay, 7).fill(0xef5a4b).stroke({ width: 2, color: OUTLINE })
    g.moveTo(ax, ay - 7).lineTo(ax + 2, ay - 12).stroke({ width: 2, color: OUTLINE })
    const [px, py] = P(2.9, 2.5, 37)
    g.poly([px - 14, py, px, py - 7, px + 14, py, px, py + 7]).fill(0xfffaf0).stroke({ width: 1.5, color: OUTLINE })
  })

  // The Star Shop stall along the left wall (was the bookshelf).
  const shop = STAR_SHOP
  scene.add(drawStarShop(proj), shop.x0, shop.y0, shop.x1, shop.y1)

  // Quiz Stage: the Star Students board on its easel (tapping it opens the board, see LobbyGame).
  const starStand = drawStarStand(scene)

  // The Play Corner's woven basket, where the sipa ball rests (the ball itself is drawn by LobbyGame).
  const bk = BALL_BASKET
  prop(bk.solid.x0, bk.solid.y0, bk.solid.x1, bk.solid.y1, (g) => drawBasket(g, proj))

  DESK_GROUPS.forEach((group, k) => drawDeskGroup(scene, group.x, group.y, k))

  // Cubbies under the cork board.
  const cb = CUBBIES
  prop(cb.x0, cb.y0, cb.x1, cb.y1, (g) => {
    box(g, proj, cb.x0, cb.y0, 0, cb.x1 - cb.x0, cb.y1 - cb.y0, 40, 0xc98f5a, { top: 0xdba26a })
    const door = { width: 1.5, color: OUTLINE }
    if (!diag) {
      g.poly(flat(P(0.08, cb.y1, 6), P(0.47, cb.y1, 6), P(0.47, cb.y1, 32), P(0.08, cb.y1, 32))).fill(0xffc9c4).stroke(door)
      return
    }
    const colors = [0xffc9c4, 0xc9e7fa, 0xc9f0d9, 0xffe59a]
    for (let i = 0; i < 4; i++) {
      const y = cb.y0 + 0.12 + i * 0.68
      g.poly(flat(P(cb.x1, y, 6), P(cb.x1, y + 0.55, 6), P(cb.x1, y + 0.55, 32), P(cb.x1, y, 32))).fill(colors[i]).stroke(door)
    }
  })

  for (const p of PLANTS) {
    prop(p.x, p.y, p.x + PLANT_SIZE, p.y + PLANT_SIZE, (g) => drawPlant(g, proj, p.x, p.y, p.big))
  }

  // The Christmas tree under the back window (decoration only, not tappable).
  const tree = drawXmasTree(proj)
  const ts = XMAS_TREE.solid
  scene.add(tree.view, ts.x0, ts.y0, ts.x1, ts.y1)

  return { starStand, treeLights: tree.lights }
}

/** The room's tappable furniture, and the parts that move. */
export interface Furniture {
  /** The Star Students board on the Quiz Stage. */
  starStand: Container
  /** The Christmas tree's light bulbs, each with its own twinkle (see twinkleTreeLights). */
  treeLights: TreeLight[]
}

// ---------- Christmas tree ----------

/** One bulb on the tree: the bulb and its glow twinkle at their own speed. */
export interface TreeLight {
  view: Container
  glow: Graphics
  speed: number
  phase: number
}

const LIGHT_COLORS = [0xff5d5d, 0xffd84d, 0x6ec6ff, 0x8fe07a, 0xff9ad5] as const
/** How much bigger than drawn: about as tall as the window top. */
const TREE_SCALE = 1.2
const NEEDLES = 0x4fa65c
const NEEDLES_DARK = 0x3d8a4b
const NEEDLES_LIGHT = 0x74c477

/**
 * A round, friendly Christmas tree: a red pot with a gold band, 4 scalloped tiers of
 * green, baubles, a gold parol-style star on top, 2 small gifts at the base, and
 * strings of colored lights draped across each tier. Drawn facing the camera, so it
 * reads the same in the diagonal and straight views. Not tappable (eventMode none).
 */
function drawXmasTree({ P }: Projection): { view: Container; lights: TreeLight[] } {
  const view = new Container()
  view.eventMode = 'none'
  const g = new Graphics()
  view.addChild(g)
  // Drawn around (0, 0) at its trunk, then placed and scaled up a little.
  const [px, py] = P(XMAS_TREE.x, XMAS_TREE.y)
  view.position.set(px, py)
  view.scale.set(TREE_SCALE)
  const X = 0
  const Y = 0
  const line = (width: number) => ({ width: width / TREE_SCALE, color: OUTLINE, join: 'round' as const })

  // Shadow, then the pot.
  g.ellipse(X, Y + 3, 34, 11).fill({ color: 0x5b3a22, alpha: 0.16 })
  g.poly([X - 17, Y - 24, X + 17, Y - 24, X + 13, Y, X - 13, Y]).fill(0xd8504a).stroke(line(2.2))
  g.poly([X + 4, Y - 24, X + 17, Y - 24, X + 13, Y, X + 4, Y]).fill({ color: 0x000000, alpha: 0.1 })
  g.rect(X - 19, Y - 30, 38, 8).fill(0xffc94d).stroke(line(2.2))
  g.rect(X - 4, Y - 38, 8, 9).fill(0x8a5a35).stroke(line(1.8))

  // Tiers, bottom to top: [half width, bottom (px above floor), height].
  const tiers: [number, number, number][] = [
    [44, 34, 46],
    [36, 64, 42],
    [28, 92, 38],
    [19, 118, 34],
  ]
  const tierTop = (i: number) => tiers[i][1] + tiers[i][2]
  tiers.forEach(([w, z, h]) => {
    const by = Y - z
    const ty = by - h
    const bumps = w > 40 ? 5 : w > 30 ? 4 : 3
    const tier = new Graphics()
    const bottom = () => {
      tier.moveTo(X, ty).lineTo(X + w, by - 4)
      for (let k = 0; k < bumps; k++) {
        const x0 = X + w - (2 * w * k) / bumps
        const x1 = X + w - (2 * w * (k + 1)) / bumps
        tier.quadraticCurveTo((x0 + x1) / 2, by + 9, x1, by - 4)
      }
      tier.lineTo(X, ty)
    }
    bottom()
    tier.fill(NEEDLES).stroke(line(2.2))
    view.addChild(tier)
    // Shade on the right, a highlight on the left: a little roundness.
    const shadeSide = new Graphics()
    shadeSide.moveTo(X + 2, ty + 4).lineTo(X + w - 3, by - 5).quadraticCurveTo(X + w * 0.6, by + 5, X + w * 0.25, by - 2).lineTo(X + 2, ty + 4)
    shadeSide.fill({ color: NEEDLES_DARK, alpha: 0.55 })
    shadeSide.moveTo(X - w * 0.45, by - 10).quadraticCurveTo(X - w * 0.35, ty + h * 0.45, X - 5, ty + 9)
    shadeSide.stroke({ width: 3, color: NEEDLES_LIGHT, cap: 'round' })
    view.addChild(shadeSide)
  })

  // Baubles (still), tucked between the lights.
  const baubles = new Graphics()
  for (const [dx, z, color] of [
    [-22, 46, 0xef6f5e],
    [18, 74, 0xffc94d],
    [-14, 100, 0xc9b6f0],
    [8, 126, 0xef6f5e],
  ] as const) {
    baubles.rect(X + dx - 2, Y - z - 8, 4, 3).fill(0xffc94d).stroke(line(1.2))
    baubles.circle(X + dx, Y - z, 5.5).fill(color).stroke(line(1.5))
    baubles.circle(X + dx - 1.8, Y - z - 1.8, 1.5).fill({ color: 0xffffff, alpha: 0.85 })
  }
  view.addChild(baubles)

  // Strings of lights: a drooping wire across each tier, bulbs along it.
  const lights: TreeLight[] = []
  const wire = new Graphics()
  view.addChild(wire)
  let n = 0
  tiers.forEach(([w, z, h], i) => {
    const left = { x: X - w * 0.82, y: Y - z - h * 0.22 }
    const right = { x: X + w * 0.82, y: Y - z - h * 0.42 }
    const sag = 10
    const at = (t: number) => ({
      x: left.x + (right.x - left.x) * t,
      y: left.y + (right.y - left.y) * t + Math.sin(Math.PI * t) * sag,
    })
    wire.moveTo(left.x, left.y)
    for (let t = 0.05; t <= 1.001; t += 0.05) {
      const p = at(t)
      wire.lineTo(p.x, p.y)
    }
    wire.stroke({ width: 1.4, color: 0x2f5a33, alpha: 0.9 })
    const count = i === 3 ? 3 : i === 2 ? 4 : 5
    for (let k = 0; k < count; k++) {
      const p = at((k + 0.5) / count)
      const bulb = new Container()
      bulb.position.set(p.x, p.y)
      const color = LIGHT_COLORS[n % LIGHT_COLORS.length]
      const glow = new Graphics().circle(0, 1.5, 8).fill({ color, alpha: 0.28 }).circle(0, 1.5, 5).fill({ color, alpha: 0.35 })
      const b = new Graphics()
      b.rect(-1.3, -2.2, 2.6, 1.6).fill(0x2f5a33)
      b.ellipse(0, 1.5, 2.4, 3.2).fill(color).stroke({ width: 1, color: OUTLINE })
      b.circle(-0.7, 0.6, 0.9).fill({ color: 0xffffff, alpha: 0.95 })
      bulb.addChild(glow, b)
      view.addChild(bulb)
      lights.push({ view: bulb, glow, speed: 1.6 + ((n * 37) % 11) / 6, phase: n * 2.39 })
      n++
    }
  })

  // The gold star on top, parol-style with 2 little tassels, and its own glow.
  const top = Y - tierTop(3) - 3
  const starGlow = new Graphics().circle(X, top, 17).fill({ color: 0xfff1a8, alpha: 0.45 })
  const star = new Graphics()
  const pts: number[] = []
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5
    const r = k % 2 === 0 ? 12 : 5.2
    pts.push(X + Math.cos(a) * r, top + Math.sin(a) * r)
  }
  star.moveTo(X - 3, top + 4).quadraticCurveTo(X - 6, top + 14, X - 4, top + 19).stroke({ width: 2, color: 0xef6f5e, cap: 'round' })
  star.moveTo(X + 3, top + 4).quadraticCurveTo(X + 6, top + 14, X + 4, top + 19).stroke({ width: 2, color: 0xef6f5e, cap: 'round' })
  star.poly(pts).fill(0xffd23f).stroke(line(1.8))
  star.circle(X, top, 2.4).fill(0xfff6c9)
  const starLight = new Container()
  starLight.addChild(starGlow)
  view.addChild(starLight, star)
  lights.push({ view: starLight, glow: starGlow, speed: 0.9, phase: 0 })

  // 2 small gifts at the base.
  const gift = (x: number, w: number, h: number, color: number, ribbon: number) => {
    g.rect(x, Y - h + 6, w, h).fill(color).stroke(line(1.8))
    g.rect(x + w / 2 - 2, Y - h + 6, 4, h).fill(ribbon)
    g.rect(x, Y - h / 2 + 4, w, 3.5).fill(ribbon)
    g.ellipse(x + w / 2 - 4, Y - h + 4, 4, 2.6).stroke({ width: 2, color: ribbon })
    g.ellipse(x + w / 2 + 4, Y - h + 4, 4, 2.6).stroke({ width: 2, color: ribbon })
  }
  gift(X - 40, 18, 16, 0x7fc4ea, 0xffffff)
  gift(X + 22, 16, 13, 0xffc94d, 0xef6f5e)

  return { view, lights }
}

/**
 * Twinkles the tree's lights: each bulb fades softly at its own speed. With Less motion
 * (or the OS asking for reduced motion) they just stay on.
 */
export function twinkleTreeLights(lights: TreeLight[], time: number, still: boolean) {
  for (const l of lights) {
    if (still) {
      l.view.alpha = 1
      l.glow.alpha = 1
      continue
    }
    const t = 0.5 + 0.5 * Math.sin(time * l.speed + l.phase)
    l.view.alpha = 0.45 + 0.55 * t
    l.glow.alpha = 0.3 + 0.7 * t * t
  }
}

const CORK = 0xe8c08a
const FRAME = 0xb98050
/** Ribbon colors for ranks 1, 2 and 3 (gold, silver, bronze). */
const RIBBONS = [0xffc94d, 0xc9d3e0, 0xe0a070] as const

/**
 * The Star Students board standing at the back of the Quiz Stage: a wooden easel
 * with a cork board, a "STAR STUDENTS" sign and a gold star on top. Three cards are
 * pinned like a podium (1 in the middle, higher). Drawn facing the camera, so it reads
 * the same in the diagonal and straight views. It shows no real names: tapping it
 * opens the real board.
 */
function drawStarStand(scene: Scene): Container {
  const { proj } = scene
  const { P } = proj
  const s = STAR_STAND
  const view = new Container()
  const g = new Graphics()
  view.addChild(g)
  const line = { width: 2.2, color: OUTLINE, join: 'round' as const }

  // It stands right on the stage floor.
  const [bx, by] = P(s.x, s.y, STAGE.h)
  const W = 150
  const H = 76
  // Straight view: a bit shorter, so the gold star stays under the section banner on the wall.
  const top = by - (proj.diag ? 124 : 104)
  const left = bx - W / 2
  // Easel legs: two in front, splayed, and one behind.
  g.poly([bx - 6, top + 10, bx + 6, top + 10, bx + 4, by - 2, bx - 4, by - 2]).fill(shade(FRAME, -0.18)).stroke(line)
  g.poly([left + 14, top + 20, left + 26, top + 20, left + 18, by + 2, left + 6, by + 2]).fill(FRAME).stroke(line)
  g.poly([left + W - 26, top + 20, left + W - 14, top + 20, left + W - 6, by + 2, left + W - 18, by + 2]).fill(FRAME).stroke(line)
  // A ledge under the board.
  g.roundRect(left - 6, top + 18 + H, W + 12, 8, 3).fill(shade(FRAME, 0.12)).stroke(line)

  // The board: wooden frame, cork inside, with little cork dots.
  g.roundRect(left, top + 16, W, H + 4, 6).fill(FRAME).stroke({ width: 2.5, color: OUTLINE })
  g.rect(left + 6, top + 22, W - 12, H - 8).fill(CORK)
  for (let i = 0; i < 26; i++) {
    // Fixed spots (not scene.rnd, so the rest of the room keeps its look).
    const dx = 10 + ((i * 37) % 23) / 23 * (W - 20)
    const dy = 26 + ((i * 53) % 17) / 17 * (H - 16)
    g.circle(left + dx, top + dy, 0.9).fill(shade(CORK, -0.16))
  }

  // Three cards like a podium: 2 on the left, 1 in the middle (higher, gold), 3 on the right.
  const card = (cx: number, cy: number, w: number, h: number, rank: 0 | 1 | 2, paper: number, tilt: number) => {
    const c = new Graphics()
    c.roundRect(-w / 2, -h / 2, w, h, 3).fill(paper).stroke({ width: 1.6, color: OUTLINE })
    // A round photo: a face under a cap of hair.
    const fy = -h / 2 + 12
    c.circle(0, fy, 7).fill(0xf6d2b0).stroke({ width: 1.4, color: OUTLINE })
    c.arc(0, fy, 7, Math.PI * 1.05, Math.PI * 1.95).fill([0x5b3a22, 0x3d2a1e, 0x7a4a2c][rank])
    // Two lines: a name and the XP.
    c.roundRect(-w / 2 + 5, fy + 11, w - 10, 3, 1.5).fill(shade(OUTLINE, 0.35))
    c.roundRect(-w / 2 + 8, fy + 17, w - 16, 3, 1.5).fill(0xef9a4a)
    // The rank ribbon in the top corner, and the pin.
    c.circle(-w / 2 + 2, -h / 2 + 2, 5).fill(RIBBONS[rank]).stroke({ width: 1.4, color: OUTLINE })
    c.circle(0, -h / 2 + 1, 2.4).fill(rank === 0 ? 0xffc94d : 0xef6f5e).stroke({ width: 1, color: OUTLINE })
    c.position.set(cx, cy)
    c.rotation = tilt
    view.addChild(c)
  }
  const midY = top + 16 + H / 2 + 4
  card(bx - 44, midY + 4, 32, 44, 1, 0xffffff, -0.06)
  card(bx + 44, midY + 5, 32, 44, 2, 0xffffff, 0.06)
  card(bx, midY - 1, 36, 50, 0, 0xfff3c4, 0)

  // The sign on top, and a gold star above it.
  const sign = new Graphics()
  sign.roundRect(bx - 50, top - 2, 100, 20, 7).fill(0xfff3d6).stroke({ width: 2.2, color: OUTLINE })
  sign.star(bx, top - 14, 5, 12, 5.5).fill(0xffc94d).stroke({ width: 2, color: OUTLINE, join: 'round' })
  sign.star(bx - 1.5, top - 15.5, 5, 4, 1.8).fill(0xfff3c4)
  view.addChild(sign)
  const label = new Text({
    text: 'STAR STUDENTS',
    style: { fontFamily: 'Fredoka', fontWeight: '700', fontSize: 11, fill: 0xc9762c, letterSpacing: 0.6 },
    resolution: 3,
  })
  label.anchor.set(0.5)
  label.position.set(bx, top + 8)
  view.addChild(label)
  // Two tiny sparkles.
  const sp = new Graphics()
  sp.star(bx - 64, top + 2, 4, 4, 1.2).fill(0xffd34d)
  sp.star(bx + 65, top + 6, 4, 3.4, 1).fill(0xffd34d)
  view.addChild(sp)

  scene.add(view, s.solid.x0, s.solid.y0, s.solid.x1, s.solid.y1)
  return view
}

/**
 * The Play Corner on the floor: a big painted circle, like the ring sipa is
 * played in, with a dashed inner line and a small centre dot.
 */
function drawPlayCircle(g: Graphics, proj: Projection) {
  const { x, y, r } = PLAY_CORNER
  floorCircle(g, proj, x, y, r).fill(0xffe0a3).stroke({ width: 2.5, color: OUTLINE })
  floorCircle(g, proj, x, y, r - 0.28).stroke({ width: 3, color: 0xffffff, alpha: 0.85 })
  // Dashed middle ring.
  const [X, Y] = proj.P(x, y)
  const [rx, ry] = proj.floorEllipse(r * 0.52)
  for (let i = 0; i < 24; i += 2) {
    const a0 = (i / 24) * Math.PI * 2
    const a1 = ((i + 1) / 24) * Math.PI * 2
    g.moveTo(X + Math.cos(a0) * rx, Y + Math.sin(a0) * ry)
    for (let t = 1; t <= 4; t++) {
      const a = a0 + ((a1 - a0) * t) / 4
      g.lineTo(X + Math.cos(a) * rx, Y + Math.sin(a) * ry)
    }
  }
  g.stroke({ width: 3, color: 0xf0a24a, cap: 'round' })
  floorCircle(g, proj, x, y, 0.32).fill(0xf0a24a).stroke({ width: 2, color: OUTLINE })
}

/** The woven rattan basket the sipa ball rests in. */
function drawBasket(g: Graphics, proj: Projection) {
  const { x, y, r } = BALL_BASKET
  const H = 22
  const [X, Y] = proj.P(x, y)
  const rx = r * (proj.diag ? 48 : 46)
  const ry = r * (proj.diag ? 24 : 29)
  g.ellipse(X, Y + 3, rx + 6, ry + 4).fill({ color: 0x5b3a22, alpha: 0.16 })
  cylinder(g, proj, x, y, 0, r, H, 0xd9a25c)
  // Weave: rows of short dashes, every other row shifted.
  for (let row = 0; row < 3; row++) {
    const yy = Y - 5 - row * 6.5
    for (let i = 0; i < 7; i++) {
      const t = -1 + (i + (row % 2) * 0.5 + 0.25) * (2 / 7.5)
      const px = X + t * rx
      const py = yy + Math.sqrt(Math.max(0, 1 - t * t)) * ry * 0.92
      g.moveTo(px - 3, py).lineTo(px + 3, py)
    }
  }
  g.stroke({ width: 2, color: 0x9c6530, cap: 'round' })
  // Rim, then the inside.
  g.ellipse(X, Y - H, rx, ry).fill(0xb97a3c).stroke({ width: 2.2, color: OUTLINE })
  g.ellipse(X, Y - H + 2, rx - 4, ry - 3).fill(0x8a5428)
}

function drawDeskGroup(scene: Scene, cx: number, cy: number, k: number) {
  const { proj } = scene
  const { P } = proj
  const chair = (x: number, y: number, color: number, backrestDy: number) => {
    const g = new Graphics()
    box(g, proj, x, y, 0, CHAIR_SIZE, CHAIR_SIZE, 16, color)
    box(g, proj, x, y + backrestDy, 16, CHAIR_SIZE, 0.08, 22, color)
    scene.add(g, x, y, x + CHAIR_SIZE, y + CHAIR_SIZE)
  }
  // Chairs behind the desks: backrest on the far side, so sitters face the room.
  CHAIR_DX.forEach((dx, i) => chair(cx + dx, cy + CHAIR_BACK_DY, CHAIR_COLORS[(k + i) % 4], 0))
  ;[
    [0, 0],
    [1.05, 0],
    [0, 0.75],
    [1.05, 0.75],
  ].forEach(([dx, dy], i) => {
    const x = cx + dx
    const y = cy + dy
    const g = new Graphics()
    box(g, proj, x, y, 24, 1, 0.7, 7, 0xe7c08c, { top: 0xf6dcb4 })
    for (const [lx, ly] of [
      [0.06, 0.06],
      [0.86, 0.56],
      [0.86, 0.06],
      [0.06, 0.56],
    ]) {
      box(g, proj, x + lx, y + ly, 0, 0.08, 0.08, 24, 0xb98050)
    }
    // A book and a pencil on top.
    const [bx, by] = P(x + 0.35 + (i % 2) * 0.2, y + 0.3, 31)
    g.poly([bx - 12, by, bx, by - 6, bx + 12, by, bx, by + 6]).fill(BOOK_COLORS[(i + k) % 4]).stroke({ width: 1.5, color: OUTLINE })
    g.moveTo(bx + 4, by + 9).lineTo(bx + 18, by + 2).stroke({ width: 3, color: 0xffc94d, cap: 'round' })
    scene.add(g, x, y, x + 1, y + 0.7)
  })
  CHAIR_DX.forEach((dx, i) => chair(cx + dx, cy + CHAIR_FRONT_DY, CHAIR_COLORS[(k + 2 + i) % 4], 0.34))
}

function drawPlant(g: Graphics, { P }: Projection, x: number, y: number, big: boolean) {
  const [X, Y] = P(x + PLANT_SIZE / 2, y + PLANT_SIZE / 2)
  g.ellipse(X, Y + 2, 20, 8).fill({ color: 0x5b3a22, alpha: 0.15 })
  g.poly([X - 15, Y - 26, X + 15, Y - 26, X + 11, Y, X - 11, Y]).fill(0xe98a5c).stroke({ width: 2.2, color: OUTLINE, join: 'round' })
  g.rect(X - 17, Y - 31, 34, 7).fill(0xf4a676).stroke({ width: 2.2, color: OUTLINE })
  const s = big ? 1.25 : 1
  for (const [a, len] of [
    [-0.9, 30],
    [-0.3, 40],
    [0.3, 38],
    [0.9, 28],
    [0, 46],
  ]) {
    const dx = Math.sin(a) * len * s
    const dy = -Math.cos(a) * len * s - 30
    g.moveTo(X, Y - 30)
      .quadraticCurveTo(X + dx * 0.2 - 9, Y - 44 + dy * 0.2, X + dx, Y + dy)
      .quadraticCurveTo(X + dx * 0.7 + 8, Y - 30 + (dy + 30) * 0.4, X, Y - 30)
      .fill(0x6fbf5c)
      .stroke({ width: 2, color: 0x3f7a35, join: 'round' })
  }
}

// ---------- Railing ----------

/** The low wooden railing along the front edges, in 1-tile pieces so depth sorting stays right. */
export function drawRailing(scene: Scene) {
  const { proj } = scene
  const h = 30
  const t = 0.16
  const post = h + 8
  const piece = (x: number, y: number, w: number, d: number, height: number, color: number, top?: number) => {
    const g = new Graphics()
    box(g, proj, x, y, 0, w, d, height, color, top === undefined ? {} : { top })
    return g
  }
  for (let x = 0; x < RW; x++) scene.add(piece(x, RD, 1, t, h, 0xd28f52, 0xe9b077), x, RD, x + 1, RD + t)
  for (let y = 0; y < RD; y++) scene.add(piece(RW, y, t, 1, h, 0xc0824a, 0xe9b077), RW, y, RW + t, y + 1)
  scene.add(piece(RW, RD, t, t, post, 0xb07a4a), RW, RD, RW + t, RD + t)
  for (let x = 0; x <= RW; x += 2) scene.add(piece(x, RD - 0.02, 0.2, 0.2, post, 0xb07a4a, 0xd99d62), x, RD, x + 0.2, RD + 0.2)
  for (let y = 0; y <= RD; y += 2) scene.add(piece(RW - 0.02, y, 0.2, 0.2, post, 0xa86c3a, 0xd99d62), RW, y, RW + 0.2, y + 0.2)
  if (proj.diag) return
  // Straight view: the left side is a low railing too, so nothing on the floor is hidden.
  for (let y = 0; y < RD; y++) scene.add(piece(-t, y, t, 1, h, 0xc0824a, 0xe9b077), -t, y, 0, y + 1)
  for (let y = 0; y <= RD; y += 2) scene.add(piece(-t - 0.02, y, 0.2, 0.2, post, 0xa86c3a, 0xd99d62), -t - 0.02, y, 0.18 - t, y + 0.2)
  scene.add(piece(-t, RD, t, t, post, 0xb07a4a), -t, RD, 0, RD + t)
}
