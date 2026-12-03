/**
 * Flat 2D PixiJS renderer for the expanded 16:9 KIDDEX Rene Island map.
 * Matches the official KIDDEX illustration style: flat 2D shapes, smooth warm-brown
 * outlines, soft cyan water, mint-green grass, buttery sand, coral/teal roofs,
 * roof seams, window frames, doorsteps, dock planks, soft contact shadows, sparse
 * grass tufts and flowers off walking paths, glowing route dots, and the Student's
 * saved companion sprite.
 */
import { Container, Graphics, ImageSource, Sprite, Text, Texture } from 'pixi.js'
import type { CharacterPicture } from '../characterTexture'
import {
  GRASS_RX,
  GRASS_RY,
  ISLAND_BUSHES,
  ISLAND_CENTER,
  ISLAND_EDGES,
  ISLAND_H,
  ISLAND_LANDMARKS,
  ISLAND_NODES,
  ISLAND_PALMS,
  ISLAND_W,
  ISLAND_WAVES,
  SHORE_RX,
  SHORE_RY,
  type IslandLandmarkId,
  type IslandPt,
} from './islandMapData'
import { OUTLINE, shade } from './scene'

const INK = 0x5c3924
const CREAM = 0xf8ecd3
const CREAM_SHADE = 0xe8d5b3
const CORAL = 0xe9775e
const CORAL_DARK = 0xd25c44
const CORAL_SEAM = 0xc3533d
const TEAL = 0x6db9b6
const TEAL_DARK = 0x4f9896
const TEAL_SEAM = 0x438381
const TIMBER = 0xc98a4b
const TIMBER_DARK = 0x9f6632
const GOLD = 0xf4c24e
const LEAF_LIGHT = 0x7dcf68
const LEAF_MID = 0x64b855
const LEAF_INK = 0x3b6e2f

const COMPANION_HEIGHT = 54
const BUDDY_LEAN = 0.07

export interface TrailDotData {
  x: number
  y: number
  dist: number
}

export interface CompanionArt {
  picture?: CharacterPicture | null
  ollie?: HTMLImageElement | null
}

export interface IslandSceneHandle {
  animate: (t: number, dt: number) => void
  setSelected: (id: IslandLandmarkId | null) => void
  setArrivalRing: (pt: IslandPt | null, t: number, still: boolean, pulseProgress?: number) => void
  setTrailDots: (dots: readonly TrailDotData[]) => void
  updateTrailDots: (walkedDist: number, revealDist: number, t: number, still: boolean) => void
  setCompanionArt: (art: CompanionArt) => void
  updateCompanion: (x: number, y: number, face: 1 | -1, moving: boolean, dt: number, still: boolean) => void
  destroy: () => void
}

function strokeInk(width = 2.2) {
  return { width, color: INK, join: 'round' as const, cap: 'round' as const }
}

/** Shortest distance from point (px, py) to segment (ax, ay)-(bx, by). */
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax
  const dy = by - ay
  const lenSq = dx * dx + dy * dy || 1
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq))
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t))
}

function nearAnyPath(px: number, py: number, clearance = 28): boolean {
  for (const [a, b] of ISLAND_EDGES) {
    const pa = ISLAND_NODES[a]
    const pb = ISLAND_NODES[b]
    if (!pa || !pb) continue
    if (segDist(px, py, pa.x, pa.y, pb.x, pb.y) < clearance) return true
  }
  return false
}

function nearAnyLandmarkOrLabel(px: number, py: number): boolean {
  for (const lm of ISLAND_LANDMARKS) {
    if (Math.hypot(px - lm.x, py - lm.y) < lm.hitRadius * 0.9) return true
    if (Math.hypot(px - lm.labelX, py - lm.labelY) < 62) return true
  }
  return false
}

export function buildIslandScene(
  root: Container,
  onSelect: (id: IslandLandmarkId) => void,
): IslandSceneHandle {
  const seaLayer = new Container()
  const terrainLayer = new Container()
  const riverLayer = new Container()
  const pathFxLayer = new Container()
  const landmarksLayer = new Container()
  landmarksLayer.sortableChildren = true

  root.addChild(seaLayer, terrainLayer, riverLayer, pathFxLayer, landmarksLayer)

  // ---------- 1. Cyan sea + shallow coastal halo + white wave marks ----------
  const seaBg = new Graphics()
  seaBg.rect(0, 0, ISLAND_W, ISLAND_H).fill(0x7fcbe6)
  seaBg.ellipse(ISLAND_CENTER.x, ISLAND_CENTER.y, SHORE_RX + 40, SHORE_RY + 32).fill({ color: 0xafe7f5, alpha: 0.72 })
  seaBg.ellipse(ISLAND_CENTER.x, ISLAND_CENTER.y, SHORE_RX + 14, SHORE_RY + 12).fill({ color: 0xffffff, alpha: 0.56 })
  seaLayer.addChild(seaBg)

  const waveNodes: { g: Graphics; baseX: number; phase: number }[] = []
  ISLAND_WAVES.forEach(([wx, wy], i) => {
    const g = new Graphics()
    g.moveTo(-16, 0)
      .quadraticCurveTo(-8, -5, 0, 0)
      .quadraticCurveTo(8, -5, 16, 0)
      .stroke({ width: 2.8, color: 0xffffff, alpha: 0.85, cap: 'round' })
    g.position.set(wx, wy)
    seaLayer.addChild(g)
    waveNodes.push({ g, baseX: wx, phase: i * 0.7 })
  })

  // ---------- 2. Oval sandy coast + flat green terrain + shared path network ----------
  const ground = new Graphics()
  const { x: cx, y: cy } = ISLAND_CENTER
  ground.ellipse(cx, cy, SHORE_RX, SHORE_RY).fill(0xf6dfaa).stroke(strokeInk(2.8))
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2
    const rx = SHORE_RX - 20 + ((i % 3) - 1) * 6
    const ry = SHORE_RY - 16 + ((i % 2) - 0.5) * 6
    ground.circle(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, 2.2).fill(0xdfc084)
  }
  ground.ellipse(cx, cy - 4, GRASS_RX, GRASS_RY).fill(0xa7d77e).stroke({ width: 2, color: 0x7cb85c })
  ground.ellipse(cx, cy - 8, GRASS_RX - 44, GRASS_RY - 28).fill(0xb3df88)

  // Draw every walkable edge from ISLAND_EDGES (grass curb + buttery sand center)
  // and round sharp junctions & corners with node discs + quadratic fillets.
  const neighborsByNode = new Map<string, string[]>()
  for (const id of Object.keys(ISLAND_NODES)) neighborsByNode.set(id, [])
  for (const [a, b] of ISLAND_EDGES) {
    neighborsByNode.get(a)?.push(b)
    neighborsByNode.get(b)?.push(a)
  }

  const drawFillets = (width: number, color: number) => {
    for (const [nodeId, nbs] of neighborsByNode) {
      const p = ISLAND_NODES[nodeId]
      if (!p) continue
      if (nbs.length >= 2) {
        for (let i = 0; i < nbs.length; i++) {
          for (let j = i + 1; j < nbs.length; j++) {
            const pa = ISLAND_NODES[nbs[i]]
            const pb = ISLAND_NODES[nbs[j]]
            if (!pa || !pb) continue
            const dax = pa.x - p.x
            const day = pa.y - p.y
            const dbx = pb.x - p.x
            const dby = pb.y - p.y
            const la = Math.hypot(dax, day)
            const lb = Math.hypot(dbx, dby)
            if (la < 16 || lb < 16) continue
            const dot = (dax * dbx + day * dby) / (la * lb)
            if (dot > -0.88 && dot < 0.85) {
              const r = Math.min(18, la * 0.35, lb * 0.35)
              ground
                .moveTo(p.x + (dax / la) * r, p.y + (day / la) * r)
                .quadraticCurveTo(p.x, p.y, p.x + (dbx / lb) * r, p.y + (dby / lb) * r)
                .stroke({ width, color, cap: 'round', join: 'round' })
            }
          }
        }
      }
      if (nbs.length >= 3) {
        ground.circle(p.x, p.y, width * 0.56).fill(color)
      }
    }
  }

  for (const [a, b] of ISLAND_EDGES) {
    const pa = ISLAND_NODES[a]
    const pb = ISLAND_NODES[b]
    if (!pa || !pb) continue
    ground.moveTo(pa.x, pa.y).lineTo(pb.x, pb.y).stroke({ width: 28, color: 0x8fc069, cap: 'round', join: 'round' })
  }
  drawFillets(28, 0x8fc069)
  for (const [a, b] of ISLAND_EDGES) {
    const pa = ISLAND_NODES[a]
    const pb = ISLAND_NODES[b]
    if (!pa || !pb) continue
    ground.moveTo(pa.x, pa.y).lineTo(pb.x, pb.y).stroke({ width: 21, color: 0xf2dbb0, cap: 'round', join: 'round' })
  }
  drawFillets(21, 0xf2dbb0)

  // Sparse grass tufts & small pastel meadow flowers kept strictly off paths, buildings & labels
  const tufts: [number, number][] = [
    [340, 386],
    [474, 344],
    [762, 340],
    [1028, 304],
    [1256, 360],
    [292, 568],
    [560, 610],
    [770, 514],
    [1044, 496],
    [1300, 540],
    [594, 728],
    [736, 758],
    [1112, 742],
  ]
  for (const [tx, ty] of tufts) {
    if (nearAnyPath(tx, ty, 26) || nearAnyLandmarkOrLabel(tx, ty)) continue
    ground
      .moveTo(tx - 6, ty)
      .lineTo(tx - 3, ty - 7)
      .lineTo(tx, ty - 2)
      .lineTo(tx + 3, ty - 8)
      .lineTo(tx + 6, ty)
      .stroke({ width: 2, color: 0x6ea850, cap: 'round', join: 'round' })
  }

  const flowers: [number, number, number][] = [
    [320, 376, 0xfff5b8],
    [596, 362, 0xffd2de],
    [742, 480, 0xfff5b8],
    [826, 488, 0xffffff],
    [1046, 518, 0xffd2de],
    [1276, 552, 0xfff5b8],
    [556, 676, 0xffffff],
    [720, 650, 0xffd2de],
    [1054, 720, 0xfff5b8],
  ]
  for (const [fx, fy, petal] of flowers) {
    if (nearAnyPath(fx, fy, 26) || nearAnyLandmarkOrLabel(fx, fy)) continue
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2
      ground.circle(fx + Math.cos(a) * 3.5, fy + Math.sin(a) * 3.5, 2.2).fill(petal)
    }
    ground.circle(fx, fy, 1.8).fill(0xf0a050)
  }

  terrainLayer.addChild(ground)

  // ---------- 3. River inlet & Marine Center wooden bridge ramp ----------
  const river = new Graphics()
  river
    .moveTo(1322, 816)
    .bezierCurveTo(1235, 764, 1138, 706, 1184, 650)
    .bezierCurveTo(1224, 608, 1304, 616, 1344, 666)
    .bezierCurveTo(1366, 696, 1342, 742, 1378, 796)
    .closePath()
    .fill(0xecd59e)
    .stroke({ width: 2, color: 0x89643c })

  river
    .moveTo(1338, 822)
    .bezierCurveTo(1250, 770, 1158, 710, 1198, 662)
    .bezierCurveTo(1234, 624, 1296, 632, 1326, 672)
    .bezierCurveTo(1346, 700, 1326, 746, 1368, 804)
    .closePath()
    .fill(0x88d4ec)
    .stroke(strokeInk(2))

  river
    .moveTo(1214, 692)
    .quadraticCurveTo(1234, 686, 1254, 692)
    .moveTo(1248, 736)
    .quadraticCurveTo(1272, 730, 1294, 736)
    .stroke({ width: 2, color: 0xffffff, alpha: 0.72, cap: 'round' })

  // Timber entry bridge linking j_marine (1152, 648) onto Marine Center deck (1212, 666)
  river.poly([1150, 640, 1216, 659, 1210, 676, 1144, 657]).fill(TIMBER).stroke(strokeInk(2))
  for (let i = 1; i <= 4; i++) {
    const t = i / 5
    const rx = 1150 + 66 * t
    const ry = 640 + 19 * t
    river.moveTo(rx, ry).lineTo(rx - 6, ry + 17).stroke(strokeInk(1.4))
  }
  riverLayer.addChild(river)

  // ---------- 4. Route trail dots & entrance arrival ring ----------
  const arrivalRing = new Graphics()
  arrivalRing.ellipse(0, 0, 22, 11).fill({ color: GOLD, alpha: 0.22 }).stroke({ width: 2.6, color: 0xd98a2b })
  arrivalRing.ellipse(0, 0, 14, 7).stroke({ width: 1.6, color: 0xfff8df })
  arrivalRing.visible = false
  pathFxLayer.addChild(arrivalRing)

  const dotsContainer = new Container()
  pathFxLayer.addChild(dotsContainer)

  interface RenderedDot {
    view: Container
    dist: number
  }
  let renderedDots: RenderedDot[] = []

  // ---------- 5. Decorative palms & bushes ----------
  const swayingFronds: { g: Container; phase: number; amount: number }[] = []
  ISLAND_PALMS.forEach(([px, py, s], i) => {
    const palm = createPalm(s)
    palm.view.position.set(px, py)
    palm.view.zIndex = py
    landmarksLayer.addChild(palm.view)
    swayingFronds.push({ g: palm.fronds, phase: i * 0.9, amount: 0.04 })
  })

  for (const [bx, by, s] of ISLAND_BUSHES) {
    const bush = createBush(s)
    bush.position.set(bx, by)
    bush.zIndex = by
    landmarksLayer.addChild(bush)
  }

  // ---------- 6. All 19 interactive landmarks ----------
  const halos = new Map<IslandLandmarkId, Graphics>()
  const animators: ((t: number) => void)[] = []

  const registerLandmark = (id: IslandLandmarkId, view: Container, x: number, y: number, hitRadius: number) => {
    const halo = new Graphics()
    halo.ellipse(0, 8, hitRadius * 0.78, hitRadius * 0.34).fill({ color: 0xffe484, alpha: 0.42 }).stroke({ width: 2.8, color: 0xd98a2b })
    halo.visible = false
    view.addChildAt(halo, 0)
    halos.set(id, halo)

    view.position.set(x, y)
    view.zIndex = y
    view.eventMode = 'static'
    view.cursor = 'pointer'
    view.hitArea = {
      contains: (hx: number, hy: number) => Math.hypot(hx, hy + 18) <= hitRadius,
    }
    view.on('pointertap', (e) => {
      e.stopPropagation()
      onSelect(id)
    })
    view.on('pointerenter', () => {
      view.scale.set(1.03)
    })
    view.on('pointerleave', () => {
      view.scale.set(1)
    })
    landmarksLayer.addChild(view)
  }

  for (const lm of ISLAND_LANDMARKS) {
    const built = buildLandmarkArt(lm.id)
    registerLandmark(lm.id, built.view, lm.x, lm.y, lm.hitRadius)
    if (built.animate) animators.push(built.animate)
  }

  // ---------- 7. Companion walker sprite ----------
  const companionView = new Container()
  const companionShadow = new Graphics()
  companionShadow.ellipse(0, 1, 21, 8).fill({ color: 0x4a3426, alpha: 0.22 })
  companionShadow.ellipse(0, 0, 13.5, 5.2).fill({ color: 0x4a3426, alpha: 0.24 })
  const companionRig = new Container()
  companionView.addChild(companionShadow, companionRig)
  companionView.visible = false
  landmarksLayer.addChild(companionView)

  let companionSprite: Sprite | null = null
  let companionTexture: Texture | null = null
  let companionPhase = 0

  const destroyCompanionTexture = () => {
    if (companionSprite) {
      companionSprite.destroy()
      companionSprite = null
    }
    if (companionTexture) {
      companionTexture.destroy(true)
      companionTexture = null
    }
  }

  return {
    animate(t: number, dt: number) {
      for (const w of waveNodes) {
        w.phase += dt
        w.g.x = w.baseX + Math.sin(w.phase * 0.9) * 9
        w.g.alpha = 0.45 + Math.sin(w.phase * 1.4) * 0.35
      }
      for (const f of swayingFronds) {
        f.g.rotation = Math.sin(t * 1.3 + f.phase) * f.amount
      }
      for (const fn of animators) fn(t)
    },

    setSelected(id: IslandLandmarkId | null) {
      for (const [key, halo] of halos) halo.visible = key === id
    },

    setArrivalRing(pt: IslandPt | null, t: number, still: boolean, pulseProgress?: number) {
      if (!pt) {
        arrivalRing.visible = false
        return
      }
      arrivalRing.visible = true
      arrivalRing.position.set(pt.x, pt.y)
      if (pulseProgress !== undefined) {
        const wave = Math.sin(pulseProgress * Math.PI)
        arrivalRing.scale.set(0.95 + wave * 0.35)
        arrivalRing.alpha = 1 - pulseProgress * 0.25
        return
      }
      arrivalRing.alpha = 1
      const pulse = still ? 1 : 0.94 + Math.sin(t * 4.5) * 0.08
      arrivalRing.scale.set(pulse)
    },

    setTrailDots(dots: readonly TrailDotData[]) {
      for (const child of dotsContainer.removeChildren()) child.destroy({ children: true })
      renderedDots = dots.map((d) => {
        const view = new Container()
        const g = new Graphics()
        // Soft gold halo (never neon) + warm-white center dot with warm-brown rim
        g.circle(0, 0, 8.5).fill({ color: GOLD, alpha: 0.32 })
        g.circle(0, 0, 4.4).fill(0xfffaf0).stroke({ width: 1.5, color: 0xc98a4b })
        view.addChild(g)
        view.position.set(d.x, d.y)
        view.alpha = 0
        dotsContainer.addChild(view)
        return { view, dist: d.dist }
      })
    },

    updateTrailDots(walkedDist: number, revealDist: number, t: number, still: boolean) {
      for (let i = 0; i < renderedDots.length; i++) {
        const dot = renderedDots[i]
        if (dot.dist > revealDist) {
          dot.view.alpha = 0
          continue
        }
        // Fade dots cleanly behind the companion so the remaining path stays obvious
        const deltaAhead = dot.dist - walkedDist
        const behindFade = deltaAhead >= 0 ? 1 : Math.max(0, 1 + deltaAhead / 18)
        const revealFade = Math.min(1, (revealDist - dot.dist + 18) / 18)
        dot.view.alpha = behindFade * revealFade
        const pulse = still ? 1 : 0.92 + Math.sin(t * 5 - i * 0.45) * 0.12
        dot.view.scale.set(pulse)
      }
    },

    setCompanionArt(art: CompanionArt) {
      destroyCompanionTexture()
      if (art.picture) {
        const tex = new Texture({ source: new ImageSource({ resource: art.picture.canvas }) })
        const sprite = new Sprite(tex)
        sprite.anchor.set(art.picture.anchorX, art.picture.anchorY)
        const baseScale = COMPANION_HEIGHT / art.picture.bodyPx
        sprite.scale.set(baseScale)
        companionRig.addChild(sprite)
        companionTexture = tex
        companionSprite = sprite
        companionView.visible = true
      } else if (art.ollie) {
        const tex = new Texture({ source: new ImageSource({ resource: art.ollie }) })
        const sprite = new Sprite(tex)
        sprite.anchor.set(0.5, 1)
        const baseScale = COMPANION_HEIGHT / art.ollie.height
        sprite.scale.set(baseScale)
        companionRig.addChild(sprite)
        companionTexture = tex
        companionSprite = sprite
        companionView.visible = true
      } else {
        companionView.visible = false
      }
    },

    updateCompanion(x: number, y: number, face: 1 | -1, moving: boolean, dt: number, still: boolean) {
      companionView.position.set(x, y)
      companionView.zIndex = y + 4

      if (!companionSprite) return
      companionPhase += dt * (moving ? 11 : 2.2)

      let lift = 0
      let squash = 1
      let tilt = 0

      if (!still) {
        if (moving) {
          const up = Math.abs(Math.sin(companionPhase))
          lift = up * 7
          squash = 1 - (1 - up) * 0.05
          tilt = Math.sin(companionPhase) * 0.04 + face * BUDDY_LEAN
        } else {
          squash = 1 + Math.sin(companionPhase) * 0.012
        }
      }

      // Match walker.ts sprite rule: keep sprite upright & never horizontally flipped;
      // show direction smoothly with a gentle lean instead.
      companionRig.position.set(0, -lift)
      companionRig.rotation = tilt
      companionRig.scale.set(Math.sqrt(2 - squash), squash)
      companionShadow.scale.set(moving ? 1 - (lift / 7) * 0.14 : 1)
    },

    destroy() {
      destroyCompanionTexture()
    },
  }
}

// ============================================================================
// Decorative Flora
// ============================================================================

function createPalm(s: number) {
  const view = new Container()
  const g = new Graphics()
  g.ellipse(0, 2 * s, 26 * s, 9 * s).fill({ color: 0x3b6e2f, alpha: 0.18 })
  for (let i = 0; i < 6; i++) {
    const t0 = i / 6
    const t1 = (i + 1) / 6
    const x0 = Math.sin(t0 * 1.8) * 9 * s
    const y0 = -t0 * 74 * s
    const x1 = Math.sin(t1 * 1.8) * 9 * s
    const y1 = -t1 * 74 * s
    const w0 = (5.5 - i * 0.35) * s
    const w1 = (5.1 - i * 0.35) * s
    g.poly([x0 - w0, y0, x0 + w0, y0, x1 + w1, y1, x1 - w1, y1])
      .fill(i % 2 ? TIMBER_DARK : TIMBER)
      .stroke(strokeInk(1.8))
  }
  const fronds = new Graphics()
  const angles = [-2.5, -1.8, -1.0, -0.3, 0.3, 1.0, 1.8, 2.5]
  angles.forEach((a, i) => {
    const len = (38 + (i % 2) * 7) * s
    const dx = Math.sin(a) * len
    const dy = -Math.cos(a) * len * 0.52 + Math.abs(a) * 9 * s
    fronds
      .moveTo(0, 0)
      .quadraticCurveTo(dx * 0.5, dy * 0.5 - 15 * s, dx, dy)
      .quadraticCurveTo(dx * 0.45, dy * 0.5 - 3 * s, 0, 0)
      .fill(i % 2 ? LEAF_MID : LEAF_LIGHT)
      .stroke({ width: 1.8, color: LEAF_INK, join: 'round' })
  })
  for (const [cx, cy] of [
    [-4, 4],
    [4, 4],
    [0, 6],
  ]) {
    fronds.circle(cx * s, cy * s, 3.8 * s).fill(TIMBER_DARK).stroke(strokeInk(1.5))
  }
  fronds.position.set(Math.sin(1.8) * 9 * s, -74 * s)
  view.addChild(g, fronds)
  return { view, fronds }
}

function createBush(s: number) {
  const g = new Graphics()
  g.ellipse(0, 2 * s, 26 * s, 9 * s).fill({ color: 0x3b6e2f, alpha: 0.16 })
  for (const [x, y, r, c] of [
    [-12, -7, 11, LEAF_MID],
    [12, -7, 10, LEAF_MID],
    [0, -14, 14, LEAF_LIGHT],
    [-4, -6, 11, LEAF_LIGHT],
  ] as const) {
    g.circle(x * s, y * s, r * s).fill(c).stroke({ width: 1.8, color: LEAF_INK })
  }
  return g
}

// ============================================================================
// Landmarks (with roof seams, window frames, doorsteps, dock planks & contact shadows)
// ============================================================================

function buildLandmarkArt(id: IslandLandmarkId): { view: Container; animate?: (t: number) => void } {
  switch (id) {
    case 'classroom':
      return { view: drawClassroom() }
    case 'wildlifePark':
      return { view: drawWildlifePark() }
    case 'trackField':
      return { view: drawTrackField() }
    case 'constructionSite':
      return { view: drawConstructionSite() }
    case 'healthCenter':
      return { view: drawHealthCenter() }
    case 'barangayCenter':
      return drawBarangayCenter()
    case 'library':
      return { view: drawLibrary() }
    case 'activityCenter':
      return { view: drawActivityCenter() }
    case 'palengke':
      return { view: drawPalengke() }
    case 'heritageVillage':
      return { view: drawHeritageVillage() }
    case 'scienceLab':
      return { view: drawScienceLab() }
    case 'weatherStation':
      return drawWeatherStation()
    case 'spaceCenter':
      return { view: drawSpaceCenter() }
    case 'farmFishpond':
      return { view: drawFarmFishpond() }
    case 'marineCenter':
      return { view: drawMarineCenter() }
    case 'lighthouse':
      return { view: drawLighthouse() }
    case 'campfire':
      return drawCampfire()
    case 'trophyHall':
      return { view: drawTrophyHall() }
    case 'pier':
      return drawPier()
  }
}

function drawClassroom() {
  const view = new Container()
  const g = new Graphics()
  g.ellipse(4, 18, 108, 30).fill({ color: 0x3b6e2f, alpha: 0.18 })
  g.poly([-86, 4, 24, 34, 24, -26, -86, -56]).fill(CREAM).stroke(strokeInk())
  g.poly([24, 34, 94, 4, 94, -52, 24, -26]).fill(CREAM_SHADE).stroke(strokeInk())
  g.poly([24, -26, 94, -52, 59, -86]).fill(0xefe0bf).stroke(strokeInk())
  // Coral pitched roof + roof seams
  g.poly([-98, -54, 24, -20, 59, -86, -58, -116]).fill(CORAL).stroke(strokeInk(2.4))
  for (const t of [0.25, 0.5, 0.75]) {
    g.moveTo(-98 + 122 * t, -54 + 34 * t)
      .lineTo(-58 + 117 * t, -116 + 30 * t)
      .stroke({ width: 1.6, color: CORAL_SEAM })
  }
  g.moveTo(-58, -116).lineTo(59, -86).stroke(strokeInk(2.4))
  g.poly([24, -20, 59, -86, 102, -50, 94, -52, 24, -26]).fill(CORAL_DARK).stroke(strokeInk())
  // Bell cupola
  g.rect(-24, -124, 24, 22).fill(CREAM).stroke(strokeInk(2))
  g.poly([-28, -124, 4, -124, -12, -142]).fill(CORAL).stroke(strokeInk(2))
  g.rect(-15, -116, 6, 10).fill(TIMBER_DARK).stroke(strokeInk(1.4))
  // Door & ochre doorstep aligned with entrance (885, 392)
  g.poly([-38, 17, -14, 23, -14, -8, -38, -14]).fill(TEAL).stroke(strokeInk(2))
  g.poly([-44, 21, -8, 30, -14, 37, -50, 28]).fill(TIMBER).stroke(strokeInk(1.8))
  // Front windows with frames
  for (const [wx, wy] of [
    [-72, -32],
    [-2, -13],
  ] as const) {
    g.poly([wx, wy, wx + 22, wy + 6, wx + 22, wy + 24, wx, wy + 18]).fill(0xb9e4f8).stroke(strokeInk(1.8))
    g.moveTo(wx + 11, wy + 3).lineTo(wx + 11, wy + 21).moveTo(wx, wy + 9).lineTo(wx + 22, wy + 15).stroke(strokeInk(1.2))
  }
  // Right wall windows with frames
  for (const ox of [36, 62]) {
    const dy = (ox - 24) * -0.38
    g.poly([ox, -6 + dy, ox + 18, -13 + dy, ox + 18, 6 + dy, ox, 13 + dy]).fill(0xb9e4f8).stroke(strokeInk(1.8))
    g.moveTo(ox + 9, -9.5 + dy).lineTo(ox + 9, 9.5 + dy).stroke(strokeInk(1.2))
  }
  g.poly([-58, -42, 6, -24, 6, -8, -58, -26]).fill(TEAL_DARK).stroke(strokeInk(2))
  view.addChild(g)

  const sign = new Text({
    text: 'CLASSROOM',
    style: { fontFamily: 'Fredoka', fontWeight: '700', fontSize: 10.5, fill: 0xffffff, letterSpacing: 0.4 },
    resolution: 2,
  })
  sign.anchor.set(0.5)
  sign.position.set(-26, -25)
  sign.rotation = 0.27
  view.addChild(sign)
  return view
}

function drawWildlifePark() {
  const g = new Graphics()
  g.ellipse(0, 14, 86, 26).fill({ color: 0x3b6e2f, alpha: 0.16 })
  const trees: [number, number, number][] = [
    [-46, -12, 0.9],
    [-12, -26, 1.05],
    [28, -20, 0.95],
    [54, -4, 0.85],
  ]
  for (const [tx, ty, s] of trees) {
    g.rect(tx - 5 * s, ty, 10 * s, 32 * s).fill(TIMBER_DARK).stroke(strokeInk(1.8))
    for (const [cx, cy, r, c] of [
      [-14, -10, 16, LEAF_MID],
      [14, -8, 15, LEAF_MID],
      [0, -20, 18, LEAF_LIGHT],
    ] as const) {
      g.circle(tx + cx * s, ty + cy * s, r * s).fill(c).stroke({ width: 1.8, color: LEAF_INK })
    }
  }
  for (const fx of [-64, -50, -36, 36, 50, 64]) {
    g.rect(fx - 3, 6, 6, 22).fill(TIMBER).stroke(strokeInk(1.6))
  }
  g.rect(-68, 12, 38, 5).fill(TIMBER_DARK).stroke(strokeInk(1.5))
  g.rect(30, 12, 38, 5).fill(TIMBER_DARK).stroke(strokeInk(1.5))
  g.rect(-24, -14, 8, 42).fill(TIMBER).stroke(strokeInk(2))
  g.rect(16, -14, 8, 42).fill(TIMBER).stroke(strokeInk(2))
  g.moveTo(-28, -12).quadraticCurveTo(0, -30, 28, -12).lineTo(24, -3).quadraticCurveTo(0, -18, -24, -3).closePath().fill(TIMBER).stroke(strokeInk(2))
  return g
}

function drawTrackField() {
  const g = new Graphics()
  g.ellipse(0, 8, 80, 38).fill({ color: 0x3b6e2f, alpha: 0.14 })
  g.ellipse(0, 6, 76, 36).fill(CORAL).stroke(strokeInk(2.2))
  g.ellipse(0, 6, 66, 30).fill(CORAL).stroke({ width: 1.6, color: 0xfff5dc })
  g.ellipse(0, 6, 56, 24).fill(CORAL).stroke({ width: 1.6, color: 0xfff5dc })
  g.ellipse(0, 6, 46, 18).fill(0x88cf6b).stroke(strokeInk(2))
  g.poly([56, 24, 88, 12, 92, 20, 60, 32]).fill(TIMBER).stroke(strokeInk(1.8))
  g.poly([56, 17, 88, 5, 92, 12, 60, 24]).fill(TIMBER_DARK).stroke(strokeInk(1.8))
  for (const [fx, fy] of [
    [62, -16],
    [82, -8],
  ] as const) {
    g.moveTo(fx, fy).lineTo(fx, fy - 24).stroke(strokeInk(1.8))
    g.poly([fx, fy - 24, fx + 12, fy - 20, fx, fy - 15]).fill(CORAL).stroke(strokeInk(1.4))
  }
  return g
}

function drawConstructionSite() {
  const g = new Graphics()
  g.ellipse(0, 14, 72, 22).fill({ color: 0x3b6e2f, alpha: 0.16 })
  g.poly([-58, 4, 8, -16, 62, 6, -4, 28]).fill(0xe4cb96).stroke(strokeInk(1.8))
  // Left striped barrier, leaving small gate opening near (6, 26)
  g.poly([-58, 4, -8, 26, -8, 36, -58, 14]).fill(GOLD).stroke(strokeInk(1.8))
  for (let i = 0; i < 4; i++) {
    const sx = -50 + i * 11
    const sy = 8 + i * 4.8
    g.poly([sx, sy, sx + 5, sy + 2, sx + 2, sy + 11, sx - 3, sy + 9]).fill(INK)
  }
  g.poly([14, 22, 62, 6, 62, 16, 14, 32]).fill(CREAM).stroke(strokeInk(1.8))
  g.rect(10, -6, 22, 16).fill(0xcfd3d6).stroke(strokeInk(1.8))
  g.rect(24, -14, 18, 16).fill(0xe1e5e8).stroke(strokeInk(1.8))
  g.poly([-30, 8, 6, -3, 10, 2, -26, 13]).fill(TIMBER).stroke(strokeInk(1.6))
  g.rect(-46, -48, 8, 56).fill(GOLD).stroke(strokeInk(2))
  g.poly([-54, -48, 22, -48, 16, -56, -50, -56]).fill(GOLD).stroke(strokeInk(2))
  g.rect(-56, -54, 12, 8).fill(TIMBER_DARK).stroke(strokeInk(1.6))
  g.moveTo(8, -48).lineTo(8, -28).stroke(strokeInk(1.8))
  g.rect(-2, -28, 20, 6).fill(0x9ca4ab).stroke(strokeInk(1.6))
  return g
}

function drawHealthCenter() {
  const g = new Graphics()
  g.ellipse(0, 14, 54, 18).fill({ color: 0x3b6e2f, alpha: 0.16 })
  g.poly([-42, 6, 6, 20, 6, -18, -42, -32]).fill(CREAM).stroke(strokeInk(2))
  g.poly([6, 20, 44, 6, 44, -28, 6, -18]).fill(CREAM_SHADE).stroke(strokeInk(2))
  // Coral hip roof + ridge seam
  g.poly([-48, -30, 6, -15, 48, -28, 14, -52, -22, -52]).fill(CORAL).stroke(strokeInk(2.2))
  g.moveTo(-22, -52).lineTo(14, -52).moveTo(6, -15).lineTo(14, -52).stroke({ width: 1.6, color: CORAL_SEAM })
  // Door + doorstep
  g.poly([-24, 11, -10, 15, -10, -4, -24, -8]).fill(TEAL).stroke(strokeInk(1.8))
  g.poly([-28, 13, -6, 19, -9, 25, -31, 19]).fill(TIMBER).stroke(strokeInk(1.6))
  // Window frame
  g.poly([16, -12, 34, -18, 34, -4, 16, 2]).fill(0xb9e4f8).stroke(strokeInk(1.8))
  g.moveTo(25, -15).lineTo(25, -1).stroke(strokeInk(1.2))
  // First-aid cross badge
  g.circle(-18, -24, 10).fill(0xffffff).stroke(strokeInk(1.6))
  g.rect(-20.5, -30, 5, 12).fill(CORAL_DARK)
  g.rect(-24, -26.5, 12, 5).fill(CORAL_DARK)
  return g
}

function drawBarangayCenter() {
  const view = new Container()
  const g = new Graphics()
  g.ellipse(0, 18, 64, 20).fill({ color: 0x3b6e2f, alpha: 0.18 })
  g.rect(-48, 8, 96, 10).fill(CREAM_SHADE).stroke(strokeInk(2))
  g.rect(-14, 16, 28, 6).fill(TIMBER).stroke(strokeInk(1.6))
  g.rect(-42, -24, 84, 34).fill(CREAM).stroke(strokeInk(2.2))
  for (const px of [-32, -14, 14, 32]) {
    g.rect(px - 3, -24, 6, 32).fill(0xfff8e8).stroke(strokeInk(1.5))
  }
  g.rect(-9, -12, 18, 22).fill(TIMBER_DARK).stroke(strokeInk(1.8))
  g.poly([-50, -24, 50, -24, 0, -52]).fill(CORAL).stroke(strokeInk(2.2))
  g.circle(0, -34, 6).fill(GOLD).stroke(strokeInk(1.5))
  g.moveTo(0, -52).lineTo(0, -86).stroke(strokeInk(2.2))
  g.circle(0, -88, 3).fill(GOLD).stroke(strokeInk(1.4))

  const flag = new Graphics()
  const W = 34
  const H = 18
  flag.rect(0, 0, W, H / 2).fill(0x2f5fb3)
  flag.rect(0, H / 2, W, H / 2).fill(0xd63a3a)
  flag.poly([0, 0, H * 0.85, H / 2, 0, H]).fill(0xffffff)
  flag.circle(H * 0.3, H / 2, 2.4).fill(GOLD)
  flag.rect(0, 0, W, H).stroke(strokeInk(1.5))
  flag.position.set(1, -85)

  view.addChild(g, flag)
  return {
    view,
    animate(t: number) {
      flag.skew.y = Math.sin(t * 3.1) * 0.08
    },
  }
}

/** 6. Library: book stand, bookshelf window with colorful spines, doorstep, roof seams, and open-book sign. */
function drawLibrary() {
  const g = new Graphics()
  g.ellipse(0, 14, 64, 21).fill({ color: 0x3b6e2f, alpha: 0.18 })
  g.poly([-48, 4, 8, 22, 8, -20, -48, -38]).fill(CREAM).stroke(strokeInk(2.2))
  g.poly([8, 22, 50, 4, 50, -34, 8, -20]).fill(CREAM_SHADE).stroke(strokeInk(2.2))
  // Roof + roof seams
  g.poly([-54, -36, 8, -18, 54, -34, 16, -58, -24, -60]).fill(CORAL).stroke(strokeInk(2.2))
  g.moveTo(-24, -60).lineTo(16, -58).moveTo(8, -18).lineTo(16, -58).stroke({ width: 1.6, color: CORAL_SEAM })
  // Library front entrance door & ochre doorstep at (-16, 18) -> world (366, 526)
  g.poly([-24, 12, -8, 17, -8, -4, -24, -9]).fill(TIMBER_DARK).stroke(strokeInk(1.8))
  g.poly([-28, 15, -4, 22, -7, 28, -31, 21]).fill(TIMBER).stroke(strokeInk(1.8))
  // Front window with frame
  g.rect(-42, -23, 11, 18).fill(0xb9e4f8).stroke(strokeInk(1.6))
  g.moveTo(-36.5, -23).lineTo(-36.5, -5).stroke(strokeInk(1.2))
  // Wide bookshelf window on side wall showing shelves and colorful book spines
  g.poly([15, -16, 44, -27, 44, -1, 15, 10]).fill(0xfdf2d6).stroke(strokeInk(1.8))
  g.moveTo(15, -3).lineTo(44, -14).stroke({ width: 1.8, color: TIMBER_DARK })
  const bookColors = [CORAL, TEAL, GOLD, 0x9b8ce8, LEAF_MID]
  bookColors.forEach((c, i) => {
    const bx = 18 + i * 5
    const by = -4 - i * 1.9
    g.rect(bx, by - 9, 3.6, 8.5).fill(c).stroke(strokeInk(0.9))
    g.rect(bx, by + 2.5, 3.6, 8.5).fill(bookColors[(i + 2) % bookColors.length]).stroke(strokeInk(0.9))
  })
  // Outdoor wooden book stand beside the Library doorstep
  g.rect(-45, 2, 5, 14).fill(TIMBER_DARK).stroke(strokeInk(1.5))
  g.poly([-52, -2, -43, 1, -43, -9, -52, -12]).fill(0xfffdf5).stroke(strokeInk(1.5))
  g.poly([-43, 1, -34, -2, -34, -12, -43, -9]).fill(0xfff1cf).stroke(strokeInk(1.5))
  // Open-book sign on roof
  g.poly([-24, -46, -2, -40, -2, -56, -24, -62]).fill(0xfffdf5).stroke(strokeInk(1.8))
  g.poly([-2, -40, 20, -46, 20, -62, -2, -56]).fill(0xfff5db).stroke(strokeInk(1.8))
  return g
}

function drawActivityCenter() {
  const g = new Graphics()
  g.ellipse(0, 16, 62, 20).fill({ color: 0x3b6e2f, alpha: 0.18 })
  g.poly([-52, 6, 52, 6, 46, 20, -46, 20]).fill(TIMBER).stroke(strokeInk(2.2))
  g.rect(-46, 20, 92, 8).fill(TIMBER_DARK).stroke(strokeInk(2))
  g.rect(-16, 28, 32, 6).fill(TIMBER).stroke(strokeInk(1.6))
  g.rect(-44, -34, 6, 42).fill(TIMBER_DARK).stroke(strokeInk(1.8))
  g.rect(38, -34, 6, 42).fill(TIMBER_DARK).stroke(strokeInk(1.8))
  g.moveTo(-54, -26).quadraticCurveTo(0, -56, 54, -26).lineTo(48, -16).quadraticCurveTo(0, -42, -48, -16).closePath().fill(CORAL).stroke(strokeInk(2.2))
  const colors = [GOLD, TEAL, 0x9b8ce8, CORAL, GOLD]
  colors.forEach((c, i) => {
    const bx = -32 + i * 16
    g.poly([bx - 6, -22, bx + 6, -22, bx, -12]).fill(c).stroke(strokeInk(1.2))
  })
  g.rect(-36, -6, 14, 20).fill(0x6d6870).stroke(strokeInk(1.8))
  g.circle(-29, 4, 4).fill(0x3a353a)
  g.rect(22, -6, 14, 20).fill(0x6d6870).stroke(strokeInk(1.8))
  g.circle(29, 4, 4).fill(0x3a353a)
  return g
}

function drawPalengke() {
  const g = new Graphics()
  g.ellipse(0, 14, 68, 20).fill({ color: 0x3b6e2f, alpha: 0.16 })
  const stalls: [number, number][] = [
    [-34, CORAL],
    [34, TEAL],
  ]
  for (const [sx, color] of stalls) {
    g.rect(sx - 24, -18, 5, 36).fill(TIMBER_DARK).stroke(strokeInk(1.6))
    g.rect(sx + 19, -18, 5, 36).fill(TIMBER_DARK).stroke(strokeInk(1.6))
    g.rect(sx - 26, 2, 52, 16).fill(TIMBER).stroke(strokeInk(1.8))
    g.circle(sx - 12, 0, 5).fill(0xf38d3b).stroke(strokeInk(1.2))
    g.circle(sx, 0, 5).fill(LEAF_LIGHT).stroke(strokeInk(1.2))
    g.circle(sx + 12, 0, 5).fill(GOLD).stroke(strokeInk(1.2))
    g.poly([sx - 30, -14, sx + 30, -14, sx + 22, -28, sx - 22, -28]).fill(color).stroke(strokeInk(2))
    for (let i = -1; i <= 1; i += 2) {
      g.poly([sx + i * 10 - 4, -14, sx + i * 10 + 4, -14, sx + i * 8 + 3, -28, sx + i * 8 - 3, -28]).fill(0xfff9ee)
    }
    g.poly([sx - 30, -14, sx + 30, -14, sx + 22, -28, sx - 22, -28]).stroke(strokeInk(2))
  }
  return g
}

/** 9. Heritage Village: two bahay kubo huts with wooden steps and woven sawali walls. */
function drawHeritageVillage() {
  const g = new Graphics()
  g.ellipse(0, 14, 72, 22).fill({ color: 0x3b6e2f, alpha: 0.16 })
  const huts: [number, number, number][] = [
    [-34, 4, 1],
    [34, -4, 0.92],
  ]
  for (const [hx, hy, s] of huts) {
    // Stilts
    for (const px of [-18, 18]) g.rect(hx + px * s - 2.5, hy, 5, 16 * s).fill(TIMBER_DARK).stroke(strokeInk(1.5))
    // Woven bamboo/sawali walls
    const wx = hx - 22 * s
    const wy = hy - 22 * s
    const ww = 44 * s
    const wh = 24 * s
    g.rect(wx, wy, ww, wh).fill(0xebd2a0).stroke(strokeInk(2))
    for (let i = 1; i <= 3; i++) {
      g.moveTo(wx + 2, wy + (wh * i) / 4)
        .lineTo(wx + ww - 2, wy + (wh * i) / 4)
        .stroke({ width: 1.1, color: 0xc29758 })
    }
    for (let i = 1; i <= 4; i++) {
      g.moveTo(wx + (ww * i) / 5, wy + 2)
        .lineTo(wx + (ww * i) / 5, wy + wh - 2)
        .stroke({ width: 1.1, color: 0xc29758 })
    }
    // Doorway & shuttered window
    g.rect(hx - 14 * s, hy - 15 * s, 10 * s, 15 * s).fill(TIMBER_DARK).stroke(strokeInk(1.5))
    g.rect(hx + 3 * s, hy - 16 * s, 12 * s, 11 * s).fill(TIMBER).stroke(strokeInk(1.5))
    // Clear timber/bamboo front steps reaching down to the courtyard
    g.poly([hx - 17 * s, hy + 2 * s, hx - 1 * s, hy + 2 * s, hx + 2 * s, hy + 17 * s, hx - 14 * s, hy + 17 * s])
      .fill(TIMBER)
      .stroke(strokeInk(1.6))
    for (const t of [0.3, 0.6, 0.88]) {
      g.moveTo(hx - 16 * s + 3 * s * t, hy + 2 * s + 15 * s * t)
        .lineTo(hx - 1 * s + 3 * s * t, hy + 2 * s + 15 * s * t)
        .stroke(strokeInk(1.3))
    }
    // Thatched nipa roof
    g.poly([hx - 30 * s, hy - 20 * s, hx + 30 * s, hy - 20 * s, hx + 16 * s, hy - 48 * s, hx - 16 * s, hy - 48 * s])
      .fill(0xd9a85a)
      .stroke(strokeInk(2.2))
    g.moveTo(hx - 10 * s, hy - 44 * s).lineTo(hx - 16 * s, hy - 22 * s).moveTo(hx + 8 * s, hy - 44 * s).lineTo(hx + 14 * s, hy - 22 * s).stroke({ width: 1.4, color: TIMBER_DARK })
  }
  return g
}

/** 10. Science Lab: low teal-roof building with flask rooftop sign and pastel beakers in window. */
function drawScienceLab() {
  const g = new Graphics()
  g.ellipse(0, 14, 58, 18).fill({ color: 0x3b6e2f, alpha: 0.16 })
  g.poly([-44, 6, 8, 20, 8, -14, -44, -28]).fill(CREAM).stroke(strokeInk(2))
  g.poly([8, 20, 48, 6, 48, -24, 8, -14]).fill(CREAM_SHADE).stroke(strokeInk(2))
  // Teal roof + seam
  g.poly([-50, -26, 8, -12, 52, -24, 18, -44, -20, -44]).fill(TEAL).stroke(strokeInk(2.2))
  g.moveTo(-20, -44).lineTo(18, -44).moveTo(8, -12).lineTo(18, -44).stroke({ width: 1.6, color: TEAL_SEAM })
  // Flask sign plaque on front roof edge
  g.roundRect(-24, -42, 22, 20, 5).fill(0xfff9ee).stroke(strokeInk(1.8))
  g.poly([-15, -39, -11, -39, -11, -34, -7, -26, -19, -26, -15, -34]).fill(TEAL).stroke(strokeInk(1.4))
  // Glass door + doorstep
  g.poly([-24, 12, -8, 16, -8, -4, -24, -8]).fill(0xb9e4f8).stroke(strokeInk(1.8))
  g.poly([-28, 14, -4, 20, -7, 25, -31, 19]).fill(TIMBER).stroke(strokeInk(1.6))
  // Lab window with colorful beakers visible inside
  g.poly([14, -12, 42, -21, 42, -2, 14, 7]).fill(0xdaf3fc).stroke(strokeInk(1.8))
  // Pastel pink, mint, and amber beakers on window bench
  g.poly([18, 2, 23, 0, 22, -7, 19, -6]).fill(0xf28ea6).stroke(strokeInk(1.1))
  g.poly([26, 0, 31, -2, 30, -10, 27, -9]).fill(0x7dcf68).stroke(strokeInk(1.1))
  g.poly([34, -3, 39, -5, 38, -11, 35, -10]).fill(GOLD).stroke(strokeInk(1.1))
  return g
}

/** 11. Weather Station: prominent coral/white striped windsock mast and anemometer. */
function drawWeatherStation() {
  const view = new Container()
  const g = new Graphics()
  g.ellipse(0, 14, 34, 12).fill({ color: 0x3b6e2f, alpha: 0.18 })
  g.ellipse(0, 6, 22, 9).fill(0xd5cbb8).stroke(strokeInk(2))
  g.rect(-5, -64, 10, 70).fill(0xf3ede0).stroke(strokeInk(2))
  g.rect(-5, -36, 10, 10).fill(CORAL)
  g.rect(-5, -64, 10, 70).stroke(strokeInk(2))
  g.moveTo(-18, -50).lineTo(18, -50).stroke(strokeInk(2.2))

  const cups = new Graphics()
  cups.circle(0, 0, 3).fill(0x8899a4).stroke(strokeInk(1.4))
  for (const [cx, cy] of [
    [-12, -3],
    [12, 3],
    [0, -10],
  ] as const) {
    cups.moveTo(0, 0).lineTo(cx, cy).stroke(strokeInk(1.6))
    cups.circle(cx, cy, 4).fill(0xcfd8de).stroke(strokeInk(1.4))
  }
  cups.position.set(0, -70)

  const sock = new Graphics()
  sock.poly([0, -6, 30, 0, 30, 9, 0, 11]).fill(CORAL).stroke(strokeInk(1.8))
  sock.poly([8, -4.4, 15, -3, 15, 10, 8, 10.4]).fill(0xffffff)
  sock.poly([21, -1.8, 26, -0.8, 26, 9.2, 21, 9.6]).fill(0xffffff)
  sock.poly([0, -6, 30, 0, 30, 9, 0, 11]).stroke(strokeInk(1.8))
  sock.position.set(16, -50)

  view.addChild(g, cups, sock)
  return {
    view,
    animate(t: number) {
      sock.rotation = Math.sin(t * 2.6) * 0.14
      sock.scale.x = 0.94 + Math.sin(t * 4.2) * 0.08
      cups.scale.x = 0.6 + Math.abs(Math.cos(t * 2.8)) * 0.4
    },
  }
}

function drawSpaceCenter() {
  const g = new Graphics()
  g.ellipse(0, 14, 48, 16).fill({ color: 0x3b6e2f, alpha: 0.18 })
  g.rect(-32, -24, 64, 34).fill(CREAM).stroke(strokeInk(2.2))
  g.ellipse(0, 10, 32, 11).fill(CREAM_SHADE).stroke(strokeInk(2.2))
  g.rect(-7, -10, 14, 22).fill(TIMBER_DARK).stroke(strokeInk(1.8))
  g.rect(-10, 11, 20, 5).fill(TIMBER).stroke(strokeInk(1.5))
  g.arc(0, -24, 32, Math.PI, 0).closePath().fill(0xd7d2ea).stroke(strokeInk(2.2))
  g.poly([2, -52, 18, -48, 16, -24, 0, -24]).fill(0x524b6b).stroke(strokeInk(1.8))
  g.poly([6, -42, 34, -56, 38, -48, 10, -34]).fill(0x9b8ec8).stroke(strokeInk(2))
  g.circle(36, -52, 4.5).fill(0xb9e4f8).stroke(strokeInk(1.5))
  return g
}

/** 13. Farm & Fishpond: distinct raised soil crop rows, small red barn, and inland fishpond. */
function drawFarmFishpond() {
  const g = new Graphics()
  g.ellipse(0, 10, 116, 48).fill({ color: 0x3b6e2f, alpha: 0.14 })
  g.ellipse(0, 4, 108, 46).fill(0xaed97e).stroke({ width: 2, color: TIMBER_DARK })
  // Tilted garden plot with 4 distinct raised brown soil furrows & alternating crops
  g.poly([-88, 6, -24, -18, 8, 8, -56, 32]).fill(0xa7744c).stroke(strokeInk(2))
  for (let row = 0; row < 4; row++) {
    const x0 = -76 + row * 12
    const y0 = 5 + row * 6
    const x1 = -28 + row * 12
    const y1 = -13 + row * 6
    g.moveTo(x0, y0).lineTo(x1, y1).stroke({ width: 6, color: 0x7a4b2a, cap: 'round' })
    for (let c = 0; c < 4; c++) {
      const t = (c + 0.5) / 4
      const rx = x0 + (x1 - x0) * t
      const ry = y0 + (y1 - y0) * t
      const leafColor = row % 2 === 0 ? LEAF_LIGHT : 0x8fd660
      g.circle(rx, ry - 2, 4.2).fill(leafColor).stroke({ width: 1.3, color: LEAF_INK })
      if (row === 1 || row === 3) {
        g.circle(rx, ry - 4, 2).fill(row === 1 ? 0xf38d3b : GOLD)
      }
    }
  }
  g.poly([4, -18, 42, -8, 42, -32, 4, -42]).fill(CORAL_DARK).stroke(strokeInk(2))
  g.poly([42, -8, 66, -18, 66, -40, 42, -32]).fill(shade(CORAL_DARK, -0.15)).stroke(strokeInk(2))
  g.poly([0, -40, 42, -30, 68, -40, 48, -58, 18, -58]).fill(CORAL).stroke(strokeInk(2.2))
  g.moveTo(18, -58).lineTo(48, -58).moveTo(42, -30).lineTo(48, -58).stroke({ width: 1.5, color: CORAL_SEAM })
  g.rect(14, -26, 16, 14).fill(0xf3e0c2).stroke(strokeInk(1.6))
  g.moveTo(14, -26).lineTo(30, -12).moveTo(30, -26).lineTo(14, -12).stroke(strokeInk(1.2))
  g.ellipse(38, 22, 40, 17).fill(0x88d4ec).stroke(strokeInk(2))
  for (const [fx, fy] of [
    [26, 20],
    [46, 24],
  ] as const) {
    g.ellipse(fx, fy, 4.5, 2.5).fill(0x4a8db8)
    g.poly([fx + 4, fy, fx + 8, fy - 2.5, fx + 8, fy + 2.5]).fill(0x4a8db8)
  }
  // Fence posts with opening at north gate (around angle -PI/2)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    if (Math.abs(a - Math.PI * 1.5) < 0.25) continue
    const px = Math.cos(a) * 108
    const py = 4 + Math.sin(a) * 46
    g.rect(px - 2.5, py - 10, 5, 12).fill(TIMBER).stroke(strokeInk(1.4))
  }
  return g
}

function drawMarineCenter() {
  const g = new Graphics()
  for (const px of [-46, -24, 0, 24, 46]) {
    g.rect(px - 3, 4, 6, 22).fill(TIMBER_DARK).stroke(strokeInk(1.6))
  }
  // Viewing deck with plank lines
  g.poly([-58, 4, 58, 4, 48, 16, -48, 16]).fill(TIMBER).stroke(strokeInk(2))
  for (const px of [-36, -18, 0, 18, 36]) {
    g.moveTo(px, 4).lineTo(px * 0.85, 16).stroke(strokeInk(1.3))
  }
  g.poly([-42, 4, 10, 16, 10, -20, -42, -30]).fill(CREAM).stroke(strokeInk(2))
  g.poly([10, 16, 46, 2, 46, -28, 10, -20]).fill(CREAM_SHADE).stroke(strokeInk(2))
  g.poly([-50, -28, 10, -16, 54, -28, 16, -48, -22, -48]).fill(TEAL).stroke(strokeInk(2.2))
  g.moveTo(-22, -48).lineTo(16, -48).moveTo(10, -16).lineTo(16, -48).stroke({ width: 1.5, color: TEAL_SEAM })
  g.poly([-34, -20, -4, -12, -4, 4, -34, -4]).fill(0xb9e4f8).stroke(strokeInk(1.6))
  g.moveTo(-19, -16).lineTo(-19, 0).stroke(strokeInk(1.2))
  g.circle(26, -10, 8).fill(0xb9e4f8).stroke(strokeInk(1.6))
  g.ellipse(25, -10, 4.5, 2.5).fill(TEAL_DARK)
  return g
}

function drawLighthouse() {
  const g = new Graphics()
  g.ellipse(0, 16, 44, 14).fill({ color: 0x3b6e2f, alpha: 0.18 })
  g.poly([-24, 12, 24, 12, 13, -84, -13, -84]).fill(0xffffff).stroke(strokeInk(2.2))
  for (const [y0, y1, w0, w1] of [
    [-6, -24, 21, 19],
    [-40, -58, 17, 15],
    [-70, -84, 14, 12],
  ] as const) {
    g.poly([-w0, y0, w0, y0, w1, y1, -w1, y1]).fill(CORAL_DARK)
  }
  g.poly([-24, 12, 24, 12, 13, -84, -13, -84]).stroke(strokeInk(2.2))
  g.rect(-18, -88, 36, 5).fill(TIMBER_DARK).stroke(strokeInk(1.8))
  g.rect(-12, -104, 24, 16).fill(0xfff0a6).stroke(strokeInk(2))
  g.poly([-15, -104, 15, -104, 0, -122]).fill(CORAL_DARK).stroke(strokeInk(2))
  for (let i = -3; i <= 3; i++) {
    const fx = i * 11
    const fy = 16 - Math.abs(i) * 1.5
    g.rect(fx - 2, fy - 12, 4, 12).fill(CREAM).stroke(strokeInk(1.3))
  }
  return g
}

function drawCampfire() {
  const view = new Container()
  const g = new Graphics()
  g.ellipse(0, 16, 68, 22).fill({ color: 0x3b6e2f, alpha: 0.16 })
  g.poly([-50, 2, -10, -48, 30, 2]).fill(0xf29f4b).stroke(strokeInk(2.2))
  g.poly([-10, -48, 30, 2, 52, -10, 12, -56]).fill(0xd97d2f).stroke(strokeInk(2.2))
  g.poly([-22, 2, -10, -24, 2, 2]).fill(INK)
  g.poly([-52, 16, -24, 28, -20, 21, -48, 9]).fill(TIMBER).stroke(strokeInk(1.6))
  g.poly([26, 26, 54, 14, 50, 7, 22, 19]).fill(TIMBER).stroke(strokeInk(1.6))
  g.ellipse(2, 30, 18, 8).fill(0xd2c9b8).stroke(strokeInk(1.8))

  const flame = new Graphics()
  flame.moveTo(-9, 0).quadraticCurveTo(-7, -18, 0, -26).quadraticCurveTo(7, -18, 9, 0).fill(0xff9b36).stroke(strokeInk(1.6))
  flame.moveTo(-4, 0).quadraticCurveTo(-3, -10, 0, -15).quadraticCurveTo(3, -10, 4, 0).fill(0xffe178)
  flame.position.set(2, 28)

  view.addChild(g, flame)
  return {
    view,
    animate(t: number) {
      flame.scale.y = 0.92 + Math.sin(t * 9) * 0.12
      flame.scale.x = 0.96 + Math.cos(t * 7) * 0.06
    },
  }
}

function drawTrophyHall() {
  const g = new Graphics()
  g.ellipse(0, 18, 76, 24).fill({ color: 0x3b6e2f, alpha: 0.18 })
  g.poly([-60, 8, 2, 30, 62, 6, 2, -16]).fill(CREAM_SHADE).stroke(strokeInk(2))
  g.poly([-52, 4, 0, 24, 0, -18, -52, -38]).fill(CREAM).stroke(strokeInk(2.2))
  g.poly([0, 24, 54, 4, 54, -34, 0, -18]).fill(CREAM_SHADE).stroke(strokeInk(2.2))
  for (const px of [-42, -30, -10]) {
    const dy = (px + 52) * 0.36
    g.rect(px, -30 + dy, 5, 34).fill(0xfff9ed).stroke(strokeInk(1.4))
  }
  g.rect(-24, -4, 12, 18).fill(TIMBER_DARK).stroke(strokeInk(1.6))
  g.poly([-28, 14, -8, 20, -12, 26, -32, 20]).fill(TIMBER).stroke(strokeInk(1.5))
  for (const [wx, wy] of [
    [18, -2],
    [38, -10],
  ] as const) {
    g.circle(wx, wy, 7).fill(0xb9e4f8).stroke(strokeInk(1.8))
  }
  g.poly([-58, -36, 0, -16, 58, -34, 0, -56]).fill(GOLD).stroke(strokeInk(2.2))
  g.rect(-14, -42, 28, 6).fill(TIMBER_DARK).stroke(strokeInk(1.8))
  g.rect(-5, -56, 10, 14).fill(GOLD).stroke(strokeInk(1.8))
  g.poly([-20, -86, 20, -86, 12, -56, -12, -56]).fill(GOLD).stroke(strokeInk(2.2))
  g.arc(-18, -74, 8, Math.PI * 0.5, Math.PI * 1.5).stroke({ width: 3.5, color: GOLD })
  g.arc(18, -74, 8, -Math.PI * 0.5, Math.PI * 0.5).stroke({ width: 3.5, color: GOLD })
  return g
}

function drawPier() {
  const view = new Container()
  const g = new Graphics()
  for (const [px, py] of [
    [-58, -22],
    [-26, -8],
    [6, 6],
  ] as const) {
    g.rect(px - 3, py, 6, 16).fill(TIMBER_DARK).stroke(strokeInk(1.5))
  }
  g.poly([-70, -28, -54, -36, 16, -2, 0, 8]).fill(TIMBER).stroke(strokeInk(2.2))
  // Dock plank seams along the boardwalk
  for (let i = 1; i <= 5; i++) {
    const t = i / 6
    const ax = -70 + 70 * t
    const ay = -28 + 36 * t
    const bx = -54 + 70 * t
    const by = -36 + 34 * t
    g.moveTo(ax, ay).lineTo(bx, by).stroke(strokeInk(1.4))
  }

  const boat = new Graphics()
  boat.poly([-28, 0, 28, 0, 20, 14, -20, 14]).fill(0xf0a050).stroke(strokeInk(2))
  boat.poly([-2, -4, -2, -54, -26, -4]).fill(0xfff4da).stroke(strokeInk(2))
  boat.poly([3, -4, 3, -62, 26, -4]).fill(0xffffff).stroke(strokeInk(2))
  boat.position.set(28, 12)

  view.addChild(g, boat)
  return {
    view,
    animate(t: number) {
      boat.y = 12 + Math.sin(t * 1.8) * 3
      boat.rotation = Math.sin(t * 1.3) * 0.03
    },
  }
}

export const ISLAND_INK = OUTLINE
