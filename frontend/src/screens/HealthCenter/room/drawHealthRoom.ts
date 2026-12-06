/**
 * Draws the Health Center room (diagonal view only): the grass and bushes
 * around it, the wooden floor, the 2 mint walls with white tiles, and the
 * stations: the Body Map poster and bench, the sink and mirror, the food tray
 * table, the first-aid cabinet, plus the exam bed, plants and Balmond's rug.
 * Positions come from healthRoomData.ts.
 */
import { Container, Graphics, Matrix, Sprite, type Texture } from 'pixi.js'
import { box, flat, floorCircle, OUTLINE, shade, type Scene } from '../../Lobby/game/scene'
import {
  BALMOND,
  BENCH,
  CABINET,
  CABINET_H,
  EXAM_BED,
  EXAM_BED_H,
  HD,
  HW,
  PLANTS,
  SINK,
  SINK_H,
  TRAY_TABLE,
  TRAY_TABLE_H,
} from './healthRoomData'

/** Wall height in px. */
const WALL_H = 176
/** The white tiles' height on the walls (px). */
const TILES_H = 58
/** One tile along a wall on screen (px), in the diagonal view. */
const UNIT = 48

const MINT = 0xbfe3c8
const MINT_DARK = 0x8fcaa2
const line = (width = 2.5) => ({ width, color: OUTLINE, join: 'round' as const, cap: 'round' as const })

/** A wall's own flat drawing space: X along the wall (px), Y up is negative. */
function wallSpace(scene: Scene, side: 'left' | 'back'): Container {
  const { P } = scene.proj
  const c = new Container()
  if (side === 'left') {
    // From the front-left corner (0, HD) back to the corner (0, 0).
    const [X, Y] = P(0, HD)
    c.setFromMatrix(new Matrix(1, -0.5, 0, 1, X, Y))
  } else {
    const [X, Y] = P(0, 0)
    c.setFromMatrix(new Matrix(1, 0.5, 0, 1, X, Y))
  }
  return c
}

function drawGround(scene: Scene) {
  const { P } = scene.proj
  const g = new Graphics()
  // A soft lawn around the room.
  const c = P(HW / 2, HD / 2)
  g.ellipse(c[0], c[1] + 40, 1500, 900).fill(0xb5d99a)
  g.ellipse(c[0], c[1] + 40, 1000, 560).fill(0xc3e1a8)
  // Bushes around the room.
  const bushes: [number, number, number][] = [
    [-3, 6, 34],
    [-2.5, 12, 28],
    [4, 13.5, 32],
    [11, 13, 26],
    [15.5, 8, 34],
    [15, 2, 28],
    [8, -3.5, 26],
    [-3, -2, 30],
  ]
  for (const [x, y, r] of bushes) {
    const [X, Y] = P(x, y)
    g.circle(X - r * 0.8, Y + r * 0.2, r * 0.8).fill(0x7fbf6a).stroke(line(3))
    g.circle(X + r * 0.8, Y + r * 0.25, r * 0.75).fill(0x7fbf6a).stroke(line(3))
    g.circle(X, Y - r * 0.2, r).fill(0x8fcf7a).stroke(line(3))
    g.circle(X - r * 0.3, Y - r * 0.5, r * 0.25).fill(0xa9dc93)
  }
  scene.layers.ground.addChild(g)
}

function drawFloor(scene: Scene) {
  const { P } = scene.proj
  const g = new Graphics()
  const down = (p: [number, number], k: number) => [p[0], p[1] + k]
  // The floor's thickness at the 2 open edges.
  g.poly(flat(P(0, HD), P(HW, HD), down(P(HW, HD), 16), down(P(0, HD), 16))).fill(0xc98a4b).stroke(line(3))
  g.poly(flat(P(HW, 0), P(HW, HD), down(P(HW, HD), 16), down(P(HW, 0), 16))).fill(0xb97a3d).stroke(line(3))
  g.poly(flat(P(0, 0), P(HW, 0), P(HW, HD), P(0, HD))).fill(0xecc792)
  // Planks.
  for (let j = 0.5; j < HD; j += 0.5) {
    g.moveTo(...P(0, j)).lineTo(...P(HW, j))
    for (let i = (j * 2) % 2 ? 1.2 : 0.4; i < HW; i += 1.6) g.moveTo(...P(i, j - 0.5)).lineTo(...P(i, j))
  }
  g.stroke({ width: 2, color: 0xd8ae76 })
  g.poly(flat(P(0, 0), P(HW, 0), P(HW, HD), P(0, HD))).stroke(line(3))

  // Balmond's round mint rug.
  floorCircle(g, scene.proj, BALMOND.x, BALMOND.y, 1.5).fill(0xeaf6ea).stroke({ width: 5, color: 0xa8d6b4 })
  floorCircle(g, scene.proj, BALMOND.x, BALMOND.y, 1.2).stroke({ width: 4, color: MINT })
  scene.layers.floor.addChild(g)
}

function drawWalls(scene: Scene, body: Texture) {
  const { P } = scene.proj
  const g = new Graphics()
  const left = flat(P(0, HD), P(0, 0), P(0, 0, WALL_H), P(0, HD, WALL_H))
  const back = flat(P(0, 0), P(HW, 0), P(HW, 0, WALL_H), P(0, 0, WALL_H))
  g.poly(left).fill(0xe4f2e3)
  g.poly(back).fill(0xd6ecd6)
  scene.layers.walls.addChild(g)

  // White tiles along the bottom of both walls.
  for (const [side, length, color] of [
    ['left', HD * UNIT, 0xfbfdf8],
    ['back', HW * UNIT, 0xf3f9f0],
  ] as const) {
    const w = wallSpace(scene, side)
    const t = new Graphics()
    t.rect(0, -TILES_H, length, TILES_H).fill(color)
    for (let x = 26; x < length; x += 26) t.moveTo(x, -TILES_H).lineTo(x, 0)
    t.moveTo(0, -TILES_H / 2).lineTo(length, -TILES_H / 2)
    t.stroke({ width: 2, color: MINT })
    t.moveTo(0, -TILES_H).lineTo(length, -TILES_H).stroke({ width: 6, color: MINT_DARK })
    w.addChild(t)
    scene.layers.walls.addChild(w)
  }

  // Left wall: the Body Map poster (the same body picture as the station) and a height chart.
  const lw = wallSpace(scene, 'left')
  const poster = new Graphics()
  const px = (HD - 7) * UNIT
  const pw = 2 * UNIT
  const ph = 112
  const py = -WALL_H + 22
  poster.roundRect(px, py, pw, ph, 8).fill(0xfffdf6).stroke(line(3.5))
  poster.roundRect(px + 7, py + 7, pw - 14, ph - 14, 5).fill(0xeef7ee)
  lw.addChild(poster)
  const pic = new Sprite(body)
  const scale = Math.min((pw - 14) / body.width, (ph - 14) / body.height)
  pic.scale.set(scale)
  pic.anchor.set(0.5)
  pic.position.set(px + pw / 2, py + ph / 2)
  lw.addChild(pic)
  const frame = new Graphics().roundRect(px + 7, py + 7, pw - 14, ph - 14, 5).stroke(line(2))
  lw.addChild(frame)
  const chart = new Graphics()
  const cx = (HD - 2.9) * UNIT
  chart.roundRect(cx, -WALL_H + 30, 26, 118, 5).fill(0xfff3c4).stroke(line(3))
  for (let k = 0; k < 7; k++) chart.moveTo(cx, -WALL_H + 42 + k * 15).lineTo(cx + (k % 2 ? 9 : 15), -WALL_H + 42 + k * 15)
  chart.stroke(line(2.5))
  lw.addChild(chart)
  scene.layers.walls.addChild(lw)

  // Back wall: the round mirror over the sink and a window.
  const bw = wallSpace(scene, 'back')
  const deco = new Graphics()
  const mx = ((SINK.x0 + SINK.x1) / 2) * UNIT
  deco.ellipse(mx, -WALL_H + 66, 24, 28).fill(0xe6b04a).stroke(line(3.5))
  deco.ellipse(mx, -WALL_H + 66, 17, 21).fill(0xcfeaf6).stroke(line(2.5))
  deco.moveTo(mx - 8, -WALL_H + 60).lineTo(mx, -WALL_H + 52).moveTo(mx - 6, -WALL_H + 72).lineTo(mx + 6, -WALL_H + 60)
  deco.stroke({ width: 3, color: 0xffffff, cap: 'round' })
  const wx = 5.9 * UNIT
  deco.roundRect(wx, -WALL_H + 26, 96, 78, 9).fill(0xa9dcf3)
  deco.rect(wx + 4, -WALL_H + 74, 88, 26).fill(0x8ecf8a)
  deco.circle(wx + 26, -WALL_H + 76, 14).fill(0x6dbb78)
  deco.circle(wx + 68, -WALL_H + 79, 10).fill(0x6dbb78)
  deco.moveTo(wx + 48, -WALL_H + 26).lineTo(wx + 48, -WALL_H + 104).stroke(line(4))
  deco.roundRect(wx, -WALL_H + 26, 96, 78, 9).stroke(line(4))
  bw.addChild(deco)
  scene.layers.walls.addChild(bw)

  // Wall outlines and the thick cap on top.
  const o = new Graphics()
  o.poly(left).stroke(line(3))
  o.poly(back).stroke(line(3))
  o.moveTo(...P(0, HD, WALL_H))
    .lineTo(...P(0, 0, WALL_H))
    .lineTo(...P(HW, 0, WALL_H))
    .stroke({ width: 8, color: OUTLINE, join: 'round', cap: 'round' })
  scene.layers.walls.addChild(o)
}

/** One standing thing, depth-sorted by its footprint. */
function prop(scene: Scene, x0: number, y0: number, x1: number, y1: number, draw: (g: Graphics) => void) {
  const g = new Graphics()
  draw(g)
  scene.add(g, x0, y0, x1, y1)
}

function drawProps(scene: Scene) {
  const proj = scene.proj
  const { P } = proj

  // The mint bench under the poster.
  prop(scene, BENCH.x0, BENCH.y0, BENCH.x1, BENCH.y1, (g) => {
    box(g, proj, BENCH.x0, BENCH.y0, 0, BENCH.x1 - BENCH.x0, BENCH.y1 - BENCH.y0, 30, 0xa8d6b4, { top: MINT, right: MINT_DARK })
  })

  // The sink: a white counter, a blue basin, a tap and a pink soap bottle.
  prop(scene, SINK.x0, SINK.y0, SINK.x1, SINK.y1, (g) => {
    box(g, proj, SINK.x0, SINK.y0, 0, SINK.x1 - SINK.x0, SINK.y1 - SINK.y0, SINK_H, 0xe9eef0, { top: 0xffffff, right: 0xd6dde3 })
    const cx = (SINK.x0 + SINK.x1) / 2
    const [bx, by] = P(cx, 0.4, SINK_H)
    g.ellipse(bx, by, 20, 9).fill(0xcfeaf6).stroke(line(2.5))
    const [fx, fy] = P(cx, 0.1, SINK_H)
    g.moveTo(fx, fy).lineTo(fx, fy - 16).quadraticCurveTo(fx, fy - 23, fx + 9, fy - 23).lineTo(fx + 14, fy - 23).stroke(line(5))
    const [sx, sy] = P(SINK.x1 - 0.2, 0.25, SINK_H)
    g.roundRect(sx - 6, sy - 22, 12, 22, 4).fill(0xf19bb0).stroke(line(2.5))
  })

  // The food tray table.
  const t = TRAY_TABLE
  prop(scene, t.x0, t.y0, t.x1, t.y1, (g) => {
    box(g, proj, t.x0, t.y0, 0, t.x1 - t.x0, t.y1 - t.y0, TRAY_TABLE_H, 0xb97a3d, { top: 0xc98a4b, right: 0xa86c33 })
    const [X, Y] = P((t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2, TRAY_TABLE_H)
    g.ellipse(X, Y, 30, 14).fill(0xf6c94d).stroke(line(2.5))
    g.circle(X - 12, Y - 5, 7).fill(0xe8615a).stroke(line(2))
    g.moveTo(X - 2, Y).quadraticCurveTo(X + 2, Y - 14, X + 14, Y - 14).quadraticCurveTo(X + 14, Y - 3, X - 2, Y).fill(0x7fbf8e).stroke(line(2))
    g.moveTo(X + 6, Y + 5).arc(X + 14, Y + 5, 8, Math.PI, 0).closePath().fill(0xfffdf6).stroke(line(2))
  })

  // The exam bed with a pillow.
  const b = EXAM_BED
  prop(scene, b.x0, b.y0, b.x1, b.y1, (g) => {
    box(g, proj, b.x0, b.y0, 0, b.x1 - b.x0, b.y1 - b.y0, EXAM_BED_H, 0xa8d6b4, { top: MINT, right: MINT_DARK })
    const [X, Y] = P(b.x0 + 0.4, (b.y0 + b.y1) / 2, EXAM_BED_H)
    g.ellipse(X, Y - 4, 15, 9).fill(0xffffff).stroke(line(2.5))
  })

  // The first-aid cabinet: white, with a mint plus (not a red cross).
  const c = CABINET
  prop(scene, c.x0, c.y0, c.x1, c.y1, (g) => {
    box(g, proj, c.x0, c.y0, 0, c.x1 - c.x0, c.y1 - c.y0, CABINET_H, 0xffffff, { top: 0xf4f7f5, right: 0xe2e8e4 })
    const mid = (c.x0 + c.x1) / 2
    g.moveTo(...P(mid, c.y1, 6)).lineTo(...P(mid, c.y1, CABINET_H - 6)).stroke(line(2.5))
    const [X, Y] = P(mid, c.y1, CABINET_H - 40)
    g.circle(X, Y, 16).fill(MINT).stroke(line(2.5))
    g.moveTo(X, Y - 9).lineTo(X, Y + 9).moveTo(X - 9, Y).lineTo(X + 9, Y).stroke({ width: 6, color: 0x3f8a5c, cap: 'round' })
    const [kx, ky] = P(mid, c.y1, 44)
    g.circle(kx - 7, ky, 3).fill(OUTLINE)
    g.circle(kx + 7, ky, 3).fill(OUTLINE)
  })

  // Potted plants.
  for (const p of PLANTS) {
    prop(scene, p.x - 0.3, p.y - 0.3, p.x + 0.3, p.y + 0.3, (g) => {
      const [X, Y] = P(p.x, p.y)
      g.ellipse(X, Y, 15, 6).fill({ color: 0x000000, alpha: 0.12 })
      g.poly([X - 12, Y - 26, X + 12, Y - 26, X + 9, Y, X - 9, Y]).fill(0xd9774a).stroke(line(3))
      g.circle(X, Y - 40, 18).fill(0x7fbf8e).stroke(line(3))
      g.circle(X - 10, Y - 50, 11).fill(shade(0x7fbf8e, 0.12)).stroke(line(3))
    })
  }
}

export function drawHealthRoom(scene: Scene, body: Texture) {
  drawGround(scene)
  drawFloor(scene)
  drawWalls(scene, body)
  drawProps(scene)
}

/** How far the camera may look (world px): the room and a little lawn around it. */
export function healthRoomBounds(proj: Scene['proj']) {
  const corners = [proj.P(-2.5, HD + 2.5), proj.P(HW + 2.5, -2.5), proj.P(-2.5, -2.5), proj.P(HW + 2.5, HD + 2.5)]
  const xs = corners.map((p) => p[0])
  const ys = corners.map((p) => p[1])
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys) - WALL_H, y1: Math.max(...ys) }
}
