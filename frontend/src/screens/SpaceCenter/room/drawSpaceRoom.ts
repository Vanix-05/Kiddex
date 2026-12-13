/**
 * Draws the Space Center Museum room (diagonal view):
 * - Deep navy starry cosmos outside the arched observatory windows
 * - Warm maple floor with a central cosmic ring mosaic & entrance star mat
 * - Cream-lavender walls with arched observatory windows looking out to space
 * - 6 recognizable physical exhibits (Origins timeline, Sun beam display,
 *   8-planet Gallery pedestals, Earth-Moon orbit + phase plaques, Gravity Lab
 *   drop tower, Mission Control Challenge console) + Reception & Story Theater.
 */
import { Container, Graphics, Matrix, Sprite, type Texture } from 'pixi.js'
import { box, cylinder, flat, floorCircle, OUTLINE, type Scene } from '../../Lobby/game/scene'
import type { CelestialId } from '../spaceAssets'
import {
  CORNERS_PLANTS,
  EXHIBIT_RECTS,
  GUIDES,
  ORRERY,
  RECEPTION_DESK,
  RECEPTION_DESK_H,
  SD,
  SPACE_START,
  SW,
  THEATER_KIOSK,
} from './spaceRoomData'

const WALL_H = 196
const WAINSCOT_H = 54
const UNIT = 48

const LAVENDER = 0xe9e3fa
const LAVENDER_LIGHT = 0xf4f0ff
const WAINSCOT = 0xc9bee8
const BRASS = 0xe4b856
const NAVY = 0x20274c

const line = (width = 2.5) => ({ width, color: OUTLINE, join: 'round' as const, cap: 'round' as const })

export interface SpaceRoomTextures {
  planets: Record<CelestialId | 'moon', Texture>
}

export interface SpaceRoomDynamics {
  orreryPlanets: { holder: Container; radius: number; speed: number; angle0: number }[]
  earthMoonOrbit: { moon: Sprite; centerX: number; centerY: number }
  gravityBob: Sprite
}

export function spaceRoomBounds(proj: Scene['proj']) {
  const corners = [proj.P(-3, SD + 3), proj.P(SW + 3, -3), proj.P(-3, -3), proj.P(SW + 3, SD + 3)]
  const xs = corners.map((p) => p[0])
  const ys = corners.map((p) => p[1])
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys) - 180, y1: Math.max(...ys) }
}

function wallSpace(scene: Scene, side: 'left' | 'back'): Container {
  const { P } = scene.proj
  const c = new Container()
  if (side === 'left') {
    const [X, Y] = P(0, SD)
    c.setFromMatrix(new Matrix(1, -0.5, 0, 1, X, Y))
  } else {
    const [X, Y] = P(0, 0)
    c.setFromMatrix(new Matrix(1, 0.5, 0, 1, X, Y))
  }
  return c
}

function drawCosmosOutside(scene: Scene) {
  const { P } = scene.proj
  const g = new Graphics()
  const c = P(SW / 2, SD / 2)
  // Soft deep-navy storybook outer background around the museum cut-away.
  g.ellipse(c[0], c[1] + 20, 2100, 1300).fill(0x191f3d)
  g.ellipse(c[0] - 260, c[1] - 180, 900, 480).fill({ color: 0x2a2f5e, alpha: 0.45 })
  g.ellipse(c[0] + 340, c[1] + 140, 820, 420).fill({ color: 0x352c63, alpha: 0.35 })

  // Scatter crisp pastel stars around the outside horizon (seeded deterministic).
  for (let i = 0; i < 95; i++) {
    const x = c[0] + (scene.rnd() - 0.5) * 2600
    const y = c[1] + (scene.rnd() - 0.5) * 1600
    const r = 1.4 + scene.rnd() * 2.4
    const color = i % 3 === 0 ? 0xffe896 : i % 3 === 1 ? 0xd9d2ff : 0xfff8e7
    g.circle(x, y, r).fill({ color, alpha: 0.72 })
  }
  scene.layers.ground.addChild(g)
}

function drawFloor(scene: Scene) {
  const { P } = scene.proj
  const g = new Graphics()
  const down = (p: [number, number], k: number) => [p[0], p[1] + k]

  // Museum wooden slab edge thickness.
  g.poly(flat(P(0, SD), P(SW, SD), down(P(SW, SD), 18), down(P(0, SD), 18))).fill(0xc48c55).stroke(line(3))
  g.poly(flat(P(SW, 0), P(SW, SD), down(P(SW, SD), 18), down(P(SW, 0), 18))).fill(0xb27a44).stroke(line(3))
  g.poly(flat(P(0, 0), P(SW, 0), P(SW, SD), P(0, SD))).fill(0xefd0a6)

  // Subtle plank lines.
  for (let j = 0.65; j < SD; j += 0.65) {
    g.moveTo(...P(0, j)).lineTo(...P(SW, j))
    for (let i = (Math.round(j * 2) % 2 ? 1.3 : 0.4); i < SW; i += 2.0) {
      g.moveTo(...P(i, j - 0.65)).lineTo(...P(i, j))
    }
  }
  g.stroke({ width: 1.8, color: 0xddb683 })
  g.poly(flat(P(0, 0), P(SW, 0), P(SW, SD), P(0, SD))).stroke(line(3))

  // Central cosmic inlay medallion beneath the suspended Orrery.
  floorCircle(g, scene.proj, ORRERY.x, ORRERY.y, 2.75).fill(0x28325f).stroke({ width: 5, color: BRASS })
  floorCircle(g, scene.proj, ORRERY.x, ORRERY.y, 2.25).stroke({ width: 2.5, color: 0x7e8cd4 })
  floorCircle(g, scene.proj, ORRERY.x, ORRERY.y, 1.45).fill(0x364278).stroke({ width: 3, color: 0xf4cf76 })

  // Soft purple welcome mat near the museum entrance / guides.
  floorCircle(g, scene.proj, SPACE_START.x, SPACE_START.y, 1.25).fill(0xe4dbfb).stroke({ width: 4, color: 0x9c8ad6 })
  floorCircle(g, scene.proj, GUIDES.x + 0.5, GUIDES.y + 0.1, 1.3).fill(0xede6ff).stroke({ width: 3.5, color: 0xb09ee6 })

  scene.layers.floor.addChild(g)
}

function drawObservatoryWindow(g: Graphics, cx: number, bottomY: number, w: number, h: number) {
  const half = w / 2
  const archR = half
  const topRect = bottomY - h + archR
  // Frame backing showing starry cosmos.
  g.roundRect(cx - half - 7, bottomY - h - 7, w + 14, h + 14, half + 7).fill(0xfff9ee).stroke(line(3))
  g.poly([cx - half, bottomY, cx - half, topRect]).stroke({ width: 0.1 })
  // Arched night-sky glass.
  g.roundRect(cx - half, bottomY - h, w, h, half).fill(NAVY).stroke(line(2.8))
  // Soft crescent moon & stars inside window.
  g.circle(cx - half * 0.35, bottomY - h * 0.68, 12).fill(0xffe79b)
  g.circle(cx - half * 0.35 + 5, bottomY - h * 0.68 - 3, 10).fill(NAVY)
  g.circle(cx + half * 0.32, bottomY - h * 0.55, 10).fill(0xc4b0f6)
  g.ellipse(cx + half * 0.32, bottomY - h * 0.55, 19, 5.5).stroke({ width: 2.4, color: 0xf5d689 })
  g.circle(cx + half * 0.05, bottomY - h * 0.78, 2.5).fill(0xfff5c0)
  g.circle(cx - half * 0.42, bottomY - h * 0.32, 2.2).fill(0xffffff)
  g.circle(cx + half * 0.42, bottomY - h * 0.25, 2.5).fill(0xfff5c0)
  // Mullions.
  g.moveTo(cx, bottomY - h).lineTo(cx, bottomY).moveTo(cx - half, bottomY - h * 0.45).lineTo(cx + half, bottomY - h * 0.45).stroke(line(2.4))
}

function drawWalls(scene: Scene) {
  const { P } = scene.proj
  const g = new Graphics()
  const left = flat(P(0, SD), P(0, 0), P(0, 0, WALL_H), P(0, SD, WALL_H))
  const back = flat(P(0, 0), P(SW, 0), P(SW, 0, WALL_H), P(0, 0, WALL_H))
  g.poly(left).fill(LAVENDER_LIGHT).stroke(line(3))
  g.poly(back).fill(LAVENDER).stroke(line(3))
  scene.layers.walls.addChild(g)

  // Wainscoting along bottom of both walls.
  for (const [side, length, color] of [
    ['left', SD * UNIT, 0xd8cef5],
    ['back', SW * UNIT, WAINSCOT],
  ] as const) {
    const w = wallSpace(scene, side)
    const t = new Graphics()
    t.rect(0, -WAINSCOT_H, length, WAINSCOT_H).fill(color)
    for (let x = 44; x < length; x += 44) t.moveTo(x, -WAINSCOT_H).lineTo(x, 0)
    t.stroke({ width: 1.8, color: 0xb2a4de })
    t.moveTo(0, -WAINSCOT_H).lineTo(length, -WAINSCOT_H).stroke({ width: 6, color: BRASS })
    w.addChild(t)
    scene.layers.walls.addChild(w)
  }

  // Left wall arched observatory window (near entrance-left, away from Origins exhibit).
  const lw = wallSpace(scene, 'left')
  const lwDeco = new Graphics()
  // x along left wall goes from front (SD -> 0) to back (0 -> SD*UNIT)
  drawObservatoryWindow(lwDeco, (SD - 9.8) * UNIT, -WAINSCOT_H - 14, 2.2 * UNIT, 108)
  drawObservatoryWindow(lwDeco, (SD - 2.3) * UNIT, -WAINSCOT_H - 14, 1.9 * UNIT, 104)
  lw.addChild(lwDeco)
  scene.layers.walls.addChild(lw)

  // Back wall arched windows flanking the Planet Gallery + decorative Moon phase frieze.
  const bw = wallSpace(scene, 'back')
  const bwDeco = new Graphics()
  drawObservatoryWindow(bwDeco, 5.05 * UNIT, -WAINSCOT_H - 14, 1.45 * UNIT, 104)
  drawObservatoryWindow(bwDeco, 12.9 * UNIT, -WAINSCOT_H - 14, 1.45 * UNIT, 104)

  // Planet Gallery backdrop banner on back wall behind Stations 3 exhibit.
  bwDeco.roundRect(6.2 * UNIT, -WALL_H + 18, 5.6 * UNIT, 104, 12).fill(NAVY).stroke(line(3))
  bwDeco.circle(6.8 * UNIT, -WALL_H + 42, 2.5).fill(0xfff5c0)
  bwDeco.circle(9.5 * UNIT, -WALL_H + 34, 2).fill(0xd9d2ff)
  bwDeco.circle(11.1 * UNIT, -WALL_H + 54, 2.5).fill(0xffe79b)

  // Moon Phase illustrated frieze above Station 4 on back wall.
  bwDeco.roundRect(14.1 * UNIT, -WALL_H + 18, 2.2 * UNIT, 58, 10).fill(0x28325f).stroke(line(2.6))
  const phases = [0.2, 0.4, 0.6, 0.8]
  phases.forEach((f, idx) => {
    const px = (14.1 + 2.2 * f) * UNIT
    const py = -WALL_H + 47
    bwDeco.circle(px, py, 10).fill(idx === 0 ? 0x3b4880 : 0xfff0a6).stroke(line(1.6))
    if (idx === 1) bwDeco.circle(px - 4, py, 9).fill(0x3b4880)
    if (idx === 2) bwDeco.rect(px - 10, py - 10, 10, 20).fill(0x3b4880)
  })

  bw.addChild(bwDeco)
  scene.layers.walls.addChild(bw)
}

function addPlant(scene: Scene, x: number, y: number) {
  const c = new Container()
  const g = new Graphics()
  cylinder(g, scene.proj, 0, 0, 0, 0.28, 26, 0xd4a4e2)
  g.circle(0, -34, 18).fill(0x7cc489).stroke(line(2.2))
  g.circle(-11, -28, 13).fill(0x6ab378).stroke(line(2.2))
  g.circle(11, -29, 13).fill(0x8ed199).stroke(line(2.2))
  c.addChild(g)
  c.position.set(...scene.proj.P(x, y))
  scene.add(c, x - 0.3, y - 0.3, x + 0.3, y + 0.3)
}

function drawExhibits(scene: Scene, tex: SpaceRoomTextures): SpaceRoomDynamics {
  const { P } = scene.proj

  // --- Central Suspended Solar System Orrery ---
  const orreryContainer = new Container()
  const og = new Graphics()
  cylinder(og, scene.proj, 0, 0, 0, 0.72, 26, 0xded4f7)
  cylinder(og, scene.proj, 0, 0, 26, 0.58, 10, BRASS)
  // Vertical brass spire holding suspended rings above walker height.
  og.moveTo(0, -26).lineTo(0, -118).stroke({ width: 5, color: OUTLINE, cap: 'round' })
  og.moveTo(0, -26).lineTo(0, -118).stroke({ width: 2.5, color: BRASS, cap: 'round' })
  // Orbit rings floating above.
  for (const r of [38, 62, 86]) {
    og.ellipse(0, -118, r * 1.4, r * 0.56).stroke({ width: 2, color: 0xb7a7eb, alpha: 0.75 })
  }
  orreryContainer.addChild(og)

  const sunCenter = new Sprite(tex.planets.sun)
  sunCenter.anchor.set(0.5)
  sunCenter.scale.set(42 / sunCenter.texture.height)
  sunCenter.position.set(0, -118)
  orreryContainer.addChild(sunCenter)

  const orrerySpecs: { id: CelestialId; radius: number; speed: number; angle0: number; px: number }[] = [
    { id: 'mercury', radius: 36, speed: 0.9, angle0: 0.4, px: 16 },
    { id: 'earth', radius: 58, speed: 0.55, angle0: 2.4, px: 24 },
    { id: 'jupiter', radius: 82, speed: 0.34, angle0: 4.2, px: 30 },
    { id: 'saturn', radius: 104, speed: 0.24, angle0: 1.1, px: 34 },
  ]
  const orreryPlanets = orrerySpecs.map((spec) => {
    const holder = new Container()
    const sp = new Sprite(tex.planets[spec.id])
    sp.anchor.set(0.5)
    sp.scale.set(spec.px / sp.texture.height)
    holder.addChild(sp)
    orreryContainer.addChild(holder)
    return { holder, radius: spec.radius, speed: spec.speed, angle0: spec.angle0 }
  })

  orreryContainer.position.set(...P(ORRERY.x, ORRERY.y))
  scene.add(orreryContainer, ORRERY.solid.x0, ORRERY.solid.y0, ORRERY.solid.x1, ORRERY.solid.y1)

  // --- Station 1: Solar System Origins (left wall) ---
  {
    const r = EXHIBIT_RECTS.origins
    const c = new Container()
    const g = new Graphics()
    box(g, scene.proj, 0, 0, 0, r.x1 - r.x0, r.y1 - r.y0, 34, 0xd9cef7, { top: 0xf4efff })
    // Upright nebula timeline board behind plinth.
    box(g, scene.proj, 0.1, 0.2, 34, 0.35, 2.35, 58, 0x262e59, { top: 0x3b4780 })
    const boardCenter = P(0.65, 1.45, 64)
    g.circle(boardCenter[0], boardCenter[1], 18).stroke({ width: 3, color: 0xe6c7ff })
    g.circle(boardCenter[0], boardCenter[1], 10).fill(0xffdf80).stroke(line(1.8))
    c.addChild(g)
    c.position.set(...P(r.x0, r.y0))
    scene.add(c, r.x0, r.y0, r.x1, r.y1)
  }

  // --- Station 2: Meet the Sun (back-left) ---
  {
    const r = EXHIBIT_RECTS.sun
    const c = new Container()
    const g = new Graphics()
    box(g, scene.proj, 0, 0, 0, r.x1 - r.x0, r.y1 - r.y0, 34, 0xf6deae, { top: 0xfff3d4 })
    c.addChild(g)
    const sunModel = new Sprite(tex.planets.sun)
    sunModel.anchor.set(0.5)
    sunModel.scale.set(52 / sunModel.texture.height)
    const [sx, sy] = P((r.x1 - r.x0) * 0.38, (r.y1 - r.y0) * 0.5, 62)
    sunModel.position.set(sx, sy)
    const miniEarth = new Sprite(tex.planets.earth)
    miniEarth.anchor.set(0.5)
    miniEarth.scale.set(22 / miniEarth.texture.height)
    const [ex, ey] = P((r.x1 - r.x0) * 0.78, (r.y1 - r.y0) * 0.58, 52)
    miniEarth.position.set(ex, ey)
    const rays = new Graphics()
    rays.moveTo(sx + 16, sy - 4).lineTo(ex - 10, ey).stroke({ width: 4, color: 0xffd76b, alpha: 0.75 })
    c.addChild(rays, sunModel, miniEarth)
    c.position.set(...P(r.x0, r.y0))
    scene.add(c, r.x0, r.y0, r.x1, r.y1)
  }

  // --- Station 3: Planet Gallery (back wall 8-planet showcase) ---
  {
    const r = EXHIBIT_RECTS.planets
    const c = new Container()
    const g = new Graphics()
    box(g, scene.proj, 0, 0, 0, r.x1 - r.x0, r.y1 - r.y0, 32, 0xc8daf7, { top: 0xe6effc })
    c.addChild(g)
    const galleryOrder: Exclude<CelestialId, 'sun'>[] = [
      'mercury',
      'venus',
      'earth',
      'mars',
      'jupiter',
      'saturn',
      'uranus',
      'neptune',
    ]
    galleryOrder.forEach((pid, i) => {
      const sp = new Sprite(tex.planets[pid])
      sp.anchor.set(0.5)
      const h = pid === 'jupiter' || pid === 'saturn' ? 30 : pid === 'mercury' ? 18 : 22
      sp.scale.set(h / sp.texture.height)
      const [px, py] = P(0.45 + i * 0.69, 0.62, 52 + (i % 2) * 8)
      sp.position.set(px, py)
      c.addChild(sp)
    })
    c.position.set(...P(r.x0, r.y0))
    scene.add(c, r.x0, r.y0, r.x1, r.y1)
  }

  // --- Station 4: Earth and the Moon (back-right) ---
  let earthMoonOrbit: SpaceRoomDynamics['earthMoonOrbit']
  {
    const r = EXHIBIT_RECTS['earth-moon']
    const c = new Container()
    const g = new Graphics()
    box(g, scene.proj, 0, 0, 0, r.x1 - r.x0, r.y1 - r.y0, 34, 0xcceee0, { top: 0xe9faf2 })
    c.addChild(g)
    const earthSp = new Sprite(tex.planets.earth)
    earthSp.anchor.set(0.5)
    earthSp.scale.set(40 / earthSp.texture.height)
    const [cx, cy] = P((r.x1 - r.x0) * 0.5, (r.y1 - r.y0) * 0.52, 62)
    earthSp.position.set(cx, cy)
    const moonSp = new Sprite(tex.planets.moon)
    moonSp.anchor.set(0.5)
    moonSp.scale.set(20 / moonSp.texture.height)
    c.addChild(earthSp, moonSp)
    earthMoonOrbit = { moon: moonSp, centerX: cx, centerY: cy }
    c.position.set(...P(r.x0, r.y0))
    scene.add(c, r.x0, r.y0, r.x1, r.y1)
  }

  // --- Station 5: Gravity Lab (mid-right drop tower) ---
  let gravityBob: Sprite
  {
    const r = EXHIBIT_RECTS.gravity
    const c = new Container()
    const g = new Graphics()
    box(g, scene.proj, 0, 0, 0, r.x1 - r.x0, r.y1 - r.y0, 32, 0xf7cfd8, { top: 0xffeef2 })
    // Twin drop cylinder rails.
    box(g, scene.proj, 0.45, 0.35, 32, 0.22, 0.22, 74, 0x99b3e8)
    box(g, scene.proj, 0.45, 1.9, 32, 0.22, 0.22, 74, 0x99b3e8)
    box(g, scene.proj, 0.38, 0.25, 102, 0.4, 2.0, 12, BRASS)
    c.addChild(g)

    const dropBall = new Sprite(tex.planets.mars)
    dropBall.anchor.set(0.5)
    dropBall.scale.set(24 / dropBall.texture.height)
    const [bx, by] = P(0.75, 1.25, 68)
    dropBall.position.set(bx, by)
    c.addChild(dropBall)
    gravityBob = dropBall

    c.position.set(...P(r.x0, r.y0))
    scene.add(c, r.x0, r.y0, r.x1, r.y1)
  }

  // --- Station 6: Space Explorer Challenge (front-right Mission Control Console) ---
  {
    const r = EXHIBIT_RECTS.challenge
    const c = new Container()
    const g = new Graphics()
    box(g, scene.proj, 0, 0, 0, r.x1 - r.x0, r.y1 - r.y0, 38, 0xf7cf9c, { top: 0xfff0d6 })
    // Console screen & trophy pedestal.
    box(g, scene.proj, 0.4, 0.45, 38, 1.1, 0.9, 36, 0x262e59, { top: 0x455399 })
    // Golden trophy star cup.
    const [tx, ty] = P(1.6, 1.7, 52)
    g.circle(tx, ty, 12).fill(0xf7c845).stroke(line(2.2))
    c.addChild(g)
    c.position.set(...P(r.x0, r.y0))
    scene.add(c, r.x0, r.y0, r.x1, r.y1)
  }

  // --- Reception Desk ---
  {
    const c = new Container()
    const g = new Graphics()
    box(g, scene.proj, 0, 0, 0, RECEPTION_DESK.x1 - RECEPTION_DESK.x0, RECEPTION_DESK.y1 - RECEPTION_DESK.y0, RECEPTION_DESK_H, 0xddd1fa, {
      top: 0xf7f2ff,
    })
    const [lx, ly] = P(1.5, 0.5, RECEPTION_DESK_H + 10)
    g.circle(lx, ly, 9).fill(0xffdc75).stroke(line(2))
    c.addChild(g)
    c.position.set(...P(RECEPTION_DESK.x0, RECEPTION_DESK.y0))
    scene.add(c, RECEPTION_DESK.x0, RECEPTION_DESK.y0, RECEPTION_DESK.x1, RECEPTION_DESK.y1)
  }

  // --- Story Theater Kiosk (Part A Replay + Certificate Kiosk) ---
  {
    const c = new Container()
    const g = new Graphics()
    box(g, scene.proj, 0, 0, 0, THEATER_KIOSK.x1 - THEATER_KIOSK.x0, THEATER_KIOSK.y1 - THEATER_KIOSK.y0, 38, 0x2d3666, {
      top: 0x4b589c,
    })
    const [sx, sy] = P(1.05, 0.5, 58)
    g.roundRect(sx - 22, sy - 15, 44, 30, 6).fill(0xffeba3).stroke(line(2.2))
    g.poly([sx - 5, sy - 7, sx + 9, sy, sx - 5, sy + 7]).fill(0xf28735).stroke(line(1.6))
    c.addChild(g)
    c.position.set(...P(THEATER_KIOSK.x0, THEATER_KIOSK.y0))
    scene.add(c, THEATER_KIOSK.x0, THEATER_KIOSK.y0, THEATER_KIOSK.x1, THEATER_KIOSK.y1)
  }

  for (const plant of CORNERS_PLANTS) addPlant(scene, plant.x, plant.y)

  return { orreryPlanets, earthMoonOrbit, gravityBob }
}

export function drawSpaceRoom(scene: Scene, tex: SpaceRoomTextures): SpaceRoomDynamics {
  drawCosmosOutside(scene)
  drawFloor(scene)
  drawWalls(scene)
  return drawExhibits(scene, tex)
}
