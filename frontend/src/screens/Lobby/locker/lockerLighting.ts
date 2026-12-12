/**
 * Dynamic per-lamp lighting, smooth radial falloff lightmap, warm lamp halos,
 * and pooled directional soft shadows for the isometric KIDDEX Locker room.
 *
 * Performance:
 * - Glow & shadow gradient textures are baked once onto tiny offscreen canvases.
 * - The multiply room lightmap only redraws when lamps or Lights On/Off change.
 * - Directional floor shadows reuse pooled Sprites (zero allocations while walking).
 */
import { Container, Graphics, ImageSource, Sprite, Texture } from 'pixi.js'
import type { Projection } from '../game/projection'
import { flat } from '../game/scene'
import { FURNITURE_CATALOG, furnitureBounds, type FurnitureId, type FurnitureTurn, type PlacedFurniture } from './lockerFurniture'
import { LOCKER_RD, LOCKER_RW, LOCKER_WALL, LOCKER_WINDOW } from './lockerRoom'

export type LampId =
  | 'room-mushroom-desk-lamp'
  | 'room-brass-reading-lamp'
  | 'room-capiz-floor-lamp'
  | 'room-paper-lantern-stand'
  | 'room-mini-globe-lamp'

export interface LampLightProfile {
  /** Floor illumination radius in tiles. */
  radiusTiles: number
  /** Bulb height above floor in world px. */
  bulbZ: number
  /** Outer warm light tint RGB (0-255). */
  rgb: readonly [number, number, number]
  /** Hex tint for outer soft bloom sprite. */
  glowHex: number
  /** Hex tint for inner bulb core sprite. */
  coreHex: number
  /** Base strength when room lights are Off (0..1.2). */
  intensity: number
  /** Forward directional beam offset in tiles (e.g. angled reading lamp shade). */
  beamForward: number
  /** Sideways offset in tiles along `x` at turn=0 (for overhanging arms). */
  armOffset: number
}

/** Distinct lighting personalities for each of the 5 catalog lamps. */
export const LAMP_PROFILES: Record<LampId, LampLightProfile> = {
  'room-mushroom-desk-lamp': {
    radiusTiles: 2.9,
    bulbZ: 18,
    rgb: [255, 194, 122],
    glowHex: 0xffba6b,
    coreHex: 0xfff0c8,
    intensity: 0.86,
    beamForward: 0,
    armOffset: 0,
  },
  'room-brass-reading-lamp': {
    radiusTiles: 3.3,
    bulbZ: 30,
    rgb: [255, 224, 148],
    glowHex: 0xffdc85,
    coreHex: 0xfffbe0,
    intensity: 0.96,
    beamForward: 0.72,
    armOffset: 0.25,
  },
  'room-capiz-floor-lamp': {
    radiusTiles: 4.5,
    bulbZ: 42,
    rgb: [255, 236, 198],
    glowHex: 0xffe8ba,
    coreHex: 0xfffff2,
    intensity: 1.05,
    beamForward: 0,
    armOffset: 0,
  },
  'room-paper-lantern-stand': {
    radiusTiles: 3.8,
    bulbZ: 34,
    rgb: [255, 178, 86],
    glowHex: 0xffaa4c,
    coreHex: 0xffe4a3,
    intensity: 0.94,
    beamForward: 0.22,
    armOffset: 0.16,
  },
  'room-mini-globe-lamp': {
    radiusTiles: 2.6,
    bulbZ: 17,
    rgb: [255, 238, 186],
    glowHex: 0xffebad,
    coreHex: 0xffffff,
    intensity: 0.8,
    beamForward: 0,
    armOffset: 0,
  },
}

export function isLampId(id: FurnitureId): id is LampId {
  return Object.hasOwn(LAMP_PROFILES, id)
}

export interface ResolvedLampSource {
  id: LampId
  /** Bulb tile position on floor. */
  x: number
  y: number
  /** Floor light-pool center (shifted forward for directional reading lamps). */
  poolX: number
  poolY: number
  turn: FurnitureTurn
  profile: LampLightProfile
  /** Alpha scale (e.g. 0.75 for preview ghost). */
  weight: number
}

export interface ShadowCaster {
  id: string
  x: number
  y: number
  /** Approximate visual radius in tiles (controls shadow width). */
  radius: number
  /** Approximate height in world px (controls shadow reach & softness). */
  heightPx: number
  /** Opacity multiplier (e.g. 0.65 for preview ghost). */
  alpha?: number
}

export interface ComputedShadow {
  /** Floor center X in tiles (offset away from the light source). */
  x: number
  y: number
  /** Screen-space rotation in radians aligned with cast vector. */
  rotation: number
  /** Half-length along cast axis in world px. */
  lengthPx: number
  /** Half-thickness across cast axis in world px. */
  widthPx: number
  alpha: number
}

/** Extracts active lamp light sources from placed items plus any actively dragged/previewed lamp. */
export function resolveLampSources(
  placed: readonly PlacedFurniture[],
  previewLamp?: { item: PlacedFurniture; valid: boolean; alpha?: number } | null,
): ResolvedLampSource[] {
  const out: ResolvedLampSource[] = []
  const previewId = previewLamp?.item.id
  const push = (item: PlacedFurniture, weight: number) => {
    if (!isLampId(item.id)) return
    const profile = LAMP_PROFILES[item.id]
    const dir = item.turn === 1 ? -1 : 1
    const ox = dir * profile.armOffset
    const fwd = profile.beamForward
    out.push({
      id: item.id,
      x: item.x + ox * 0.5,
      y: item.y + fwd * 0.15,
      poolX: item.x + ox + dir * fwd * 0.55,
      poolY: item.y + fwd * 0.65,
      turn: item.turn,
      profile,
      weight,
    })
  }
  for (const item of placed) {
    if (previewId && item.id === previewId) continue
    push(item, 1)
  }
  if (previewLamp && isLampId(previewLamp.item.id)) {
    push(previewLamp.item, (previewLamp.alpha ?? 0.85) * (previewLamp.valid ? 1 : 0.45))
  }
  return out
}

/**
 * Computes soft isometric floor shadows cast away from nearby lamps
 * for characters, pets, and solid floor furniture.
 */
export function computeDirectionalShadows(
  casters: readonly ShadowCaster[],
  lamps: readonly ResolvedLampSource[],
  lightsOn: boolean,
  proj: Projection,
): ComputedShadow[] {
  if (!lamps.length || !casters.length) return []
  const shadows: ComputedShadow[] = []
  const modeScale = lightsOn ? 0.36 : 0.92

  for (const caster of casters) {
    // Pick up to the 2 strongest nearby lamps per caster to keep overdraw crisp and bounded.
    const hits: { lamp: ResolvedLampSource; strength: number; dx: number; dy: number; dist: number }[] = []
    for (const lamp of lamps) {
      if (caster.id === lamp.id) continue
      const maxRange = lamp.profile.radiusTiles * 1.45
      const dx = caster.x - lamp.x
      const dy = caster.y - lamp.y
      const dist = Math.hypot(dx, dy)
      if (dist > maxRange) continue
      const falloff = Math.pow(Math.max(0, 1 - dist / maxRange), 1.35)
      const strength = falloff * lamp.profile.intensity * lamp.weight * modeScale
      if (strength < 0.04) continue
      hits.push({ lamp, strength, dx, dy, dist })
    }
    if (!hits.length) continue
    hits.sort((a, b) => b.strength - a.strength)
    const topHits = hits.slice(0, 2)

    const [cxPx, cyPx] = proj.P(caster.x, caster.y)
    for (const h of topHits) {
      const lenTiles = Math.min(1.35, Math.max(0.18, (h.dist * 0.34 + 0.16) * (caster.heightPx / 72)))
      const nx = h.dist > 0.05 ? h.dx / h.dist : 0.707
      const ny = h.dist > 0.05 ? h.dy / h.dist : 0.707
      const midX = caster.x + nx * lenTiles * 0.48
      const midY = caster.y + ny * lenTiles * 0.48
      const [tipX, tipY] = proj.P(caster.x + nx * lenTiles, caster.y + ny * lenTiles)
      const vx = tipX - cxPx
      const vy = tipY - cyPx
      const screenDist = Math.hypot(vx, vy)
      const baseWidthPx = Math.max(14, caster.radius * 44)
      shadows.push({
        x: midX,
        y: midY,
        rotation: Math.atan2(vy, vx),
        lengthPx: Math.max(baseWidthPx * 0.85, screenDist * 0.62 + baseWidthPx * 0.38),
        widthPx: baseWidthPx * (0.72 + Math.min(0.28, h.dist * 0.08)),
        alpha: Math.min(0.46, h.strength * 0.38) * (caster.alpha ?? 1),
      })
    }
  }
  return shadows
}

let cachedGlowTex: Texture | null = null
let cachedShadowTex: Texture | null = null

function getGlowTexture(): Texture {
  if (cachedGlowTex && !cachedGlowTex.destroyed) return cachedGlowTex
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const r = size / 2
    const grad = ctx.createRadialGradient(r, r, 0, r, r, r)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.18, 'rgba(255,255,255,0.82)')
    grad.addColorStop(0.45, 'rgba(255,255,255,0.38)')
    grad.addColorStop(0.74, 'rgba(255,255,255,0.11)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)
  }
  cachedGlowTex = new Texture({ source: new ImageSource({ resource: canvas }) })
  return cachedGlowTex
}

function getSoftShadowTexture(): Texture {
  if (cachedShadowTex && !cachedShadowTex.destroyed) return cachedShadowTex
  const w = 128
  const h = 64
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.save()
    ctx.translate(w / 2, h / 2)
    ctx.scale(1, h / w)
    const r = w / 2
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r)
    grad.addColorStop(0, 'rgba(28, 17, 11, 0.92)')
    grad.addColorStop(0.48, 'rgba(28, 17, 11, 0.56)')
    grad.addColorStop(0.8, 'rgba(28, 17, 11, 0.16)')
    grad.addColorStop(1, 'rgba(28, 17, 11, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  cachedShadowTex = new Texture({ source: new ImageSource({ resource: canvas }) })
  return cachedShadowTex
}

/** Collects solid floor furniture items as shadow casters. */
export function furnitureShadowCasters(
  placed: readonly PlacedFurniture[],
  draggedId?: FurnitureId | null,
  preview?: { item: PlacedFurniture; alpha?: number } | null,
): ShadowCaster[] {
  const out: ShadowCaster[] = []
  const push = (item: PlacedFurniture, alpha?: number) => {
    const def = FURNITURE_CATALOG[item.id]
    if (def.kind !== 'solid' || def.placement === 'wall') return
    const b = furnitureBounds(item)
    const span = Math.max(b.x1 - b.x0, b.y1 - b.y0)
    out.push({
      id: item.id,
      x: item.x,
      y: item.y,
      radius: Math.max(0.28, span * 0.44),
      heightPx: def.hitH ?? 30,
      alpha,
    })
  }
  for (const item of placed) {
    if (draggedId && item.id === draggedId) continue
    push(item)
  }
  if (preview) push(preview.item, preview.alpha)
  return out
}

const LIGHTMAP_W = 280
const LIGHTMAP_H = 200

export class LockerLightingController {
  private proj: Projection
  private bounds: { x0: number; y0: number; x1: number; y1: number }

  private lightmapCanvas: HTMLCanvasElement
  private lightmapSource: ImageSource
  private lightmapTex: Texture
  readonly lightmapSprite: Sprite
  readonly roomMask: Graphics
  readonly glowLayer = new Container()
  readonly shadowLayer = new Container()

  private shadowPool: Sprite[] = []
  private lamps: ResolvedLampSource[] = []
  private lightsOn = true
  private lightmapDirty = true

  constructor(proj: Projection, bounds: { x0: number; y0: number; x1: number; y1: number }) {
    this.proj = proj
    this.bounds = bounds

    this.lightmapCanvas = document.createElement('canvas')
    this.lightmapCanvas.width = LIGHTMAP_W
    this.lightmapCanvas.height = LIGHTMAP_H
    this.lightmapSource = new ImageSource({ resource: this.lightmapCanvas })
    this.lightmapTex = new Texture({ source: this.lightmapSource })

    const { P } = proj
    const t = 0.22
    const edgeD = 15
    this.roomMask = new Graphics()
    this.roomMask
      .poly(
        flat(
          P(-t, -t, LOCKER_WALL),
          P(LOCKER_RW, -t, LOCKER_WALL),
          P(LOCKER_RW, 0, LOCKER_WALL),
          P(LOCKER_RW, 0, -edgeD),
          P(LOCKER_RW, LOCKER_RD, -edgeD),
          P(0, LOCKER_RD, -edgeD),
          P(0, LOCKER_RD, 0),
          P(-t, LOCKER_RD, 0),
          P(-t, LOCKER_RD, LOCKER_WALL),
        ),
      )
      .fill(0xffffff)

    this.lightmapSprite = new Sprite(this.lightmapTex)
    this.lightmapSprite.blendMode = 'multiply'
    this.lightmapSprite.position.set(bounds.x0, bounds.y0)
    this.lightmapSprite.width = bounds.x1 - bounds.x0
    this.lightmapSprite.height = bounds.y1 - bounds.y0
    this.lightmapSprite.mask = this.roomMask
    this.lightmapSprite.eventMode = 'none'

    this.glowLayer.eventMode = 'none'
    this.shadowLayer.eventMode = 'none'
  }

  setSceneLights(lightsOn: boolean, lamps: ResolvedLampSource[]) {
    const changed =
      this.lightsOn !== lightsOn ||
      lamps.length !== this.lamps.length ||
      lamps.some((l, i) => {
        const prev = this.lamps[i]
        return (
          !prev ||
          prev.id !== l.id ||
          prev.x !== l.x ||
          prev.y !== l.y ||
          prev.poolX !== l.poolX ||
          prev.poolY !== l.poolY ||
          prev.weight !== l.weight
        )
      })
    this.lightsOn = lightsOn
    this.lamps = lamps
    if (changed || this.lightmapDirty) {
      this.lightmapDirty = false
      this.redrawLightmap()
      this.rebuildGlowSprites()
    }
  }

  /** Updates pooled directional shadow sprites cheaply at 60fps. */
  updateShadows(casters: readonly ShadowCaster[]) {
    const computed = computeDirectionalShadows(casters, this.lamps, this.lightsOn, this.proj)
    const tex = getSoftShadowTexture()
    const { P } = this.proj

    for (let i = 0; i < computed.length; i++) {
      let sp = this.shadowPool[i]
      if (!sp) {
        sp = new Sprite(tex)
        sp.anchor.set(0.5)
        sp.eventMode = 'none'
        this.shadowPool.push(sp)
        this.shadowLayer.addChild(sp)
      }
      const s = computed[i]
      const [sx, sy] = P(s.x, s.y)
      sp.visible = true
      sp.position.set(sx, sy)
      sp.rotation = s.rotation
      sp.width = s.lengthPx * 2
      sp.height = s.widthPx * 2
      sp.alpha = s.alpha
    }
    for (let i = computed.length; i < this.shadowPool.length; i++) {
      this.shadowPool[i].visible = false
    }
  }

  private worldToLightmap(wx: number, wy: number): [number, number] {
    const u = ((wx - this.bounds.x0) / (this.bounds.x1 - this.bounds.x0)) * LIGHTMAP_W
    const v = ((wy - this.bounds.y0) / (this.bounds.y1 - this.bounds.y0)) * LIGHTMAP_H
    return [u, v]
  }

  private redrawLightmap() {
    const ctx = this.lightmapCanvas.getContext('2d')
    if (!ctx) return

    ctx.globalCompositeOperation = 'source-over'
    // Ambient room tone: crisp bright cream in day mode, cool evening twilight with lights off.
    ctx.fillStyle = this.lightsOn ? 'rgb(245, 241, 234)' : 'rgb(70, 82, 122)'
    ctx.fillRect(0, 0, LIGHTMAP_W, LIGHTMAP_H)

    ctx.globalCompositeOperation = 'lighter'

    // Subtle cool blue moonlight spill entering from the arched window when lights are off.
    if (!this.lightsOn) {
      const [wx, wy] = this.worldToLightmap(...this.proj.P(1.4, (LOCKER_WINDOW.y0 + LOCKER_WINDOW.y1) / 2, 12))
      const rx = (3.4 * 96 / (this.bounds.x1 - this.bounds.x0)) * LIGHTMAP_W * 0.72
      ctx.save()
      ctx.translate(wx, wy)
      ctx.scale(1, 0.56)
      const moon = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
      moon.addColorStop(0, 'rgba(66, 94, 158, 0.42)')
      moon.addColorStop(0.55, 'rgba(54, 78, 134, 0.18)')
      moon.addColorStop(1, 'rgba(54, 78, 134, 0)')
      ctx.fillStyle = moon
      ctx.beginPath()
      ctx.arc(0, 0, rx, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    const sxScale = LIGHTMAP_W / (this.bounds.x1 - this.bounds.x0)
    const modeBoost = this.lightsOn ? 0.24 : 1.0

    for (const lamp of this.lamps) {
      const { profile, weight } = lamp
      const [r, g, b] = profile.rgb
      const intensity = Math.min(1, profile.intensity * weight * modeBoost)
      if (intensity <= 0.02) continue

      // 1) Broad isometric floor & wall light pool around the lamp.
      const [px, py] = this.worldToLightmap(...this.proj.P(lamp.poolX, lamp.poolY, 0))
      const radiusPx = profile.radiusTiles * 96 * sxScale * 0.65
      ctx.save()
      ctx.translate(px, py)
      ctx.scale(1, 0.54)
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, radiusPx)
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${Math.min(1, intensity * 0.96).toFixed(3)})`)
      grad.addColorStop(0.35, `rgba(${r}, ${g}, ${b}, ${(intensity * 0.64).toFixed(3)})`)
      grad.addColorStop(0.7, `rgba(${r}, ${g}, ${b}, ${(intensity * 0.22).toFixed(3)})`)
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`)
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(0, 0, radiusPx, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()

      // 2) Secondary upper ambient splash so nearby tall walls, shelves & lockers catch light.
      const [bx, by] = this.worldToLightmap(...this.proj.P(lamp.x, lamp.y, profile.bulbZ))
      const upperR = radiusPx * 0.78
      const upperGrad = ctx.createRadialGradient(bx, by, 0, bx, by, upperR)
      upperGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(intensity * 0.72).toFixed(3)})`)
      upperGrad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${(intensity * 0.24).toFixed(3)})`)
      upperGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`)
      ctx.fillStyle = upperGrad
      ctx.beginPath()
      ctx.arc(bx, by, upperR, 0, Math.PI * 2)
      ctx.fill()
    }

    this.lightmapSource.update()
  }

  private rebuildGlowSprites() {
    this.glowLayer.removeChildren()
    const tex = getGlowTexture()
    const { P } = this.proj
    const modeGlow = this.lightsOn ? 0.34 : 0.78

    for (const lamp of this.lamps) {
      const { profile, weight } = lamp
      // Soft floor pool halo
      const [fx, fy] = P(lamp.poolX, lamp.poolY, 0)
      const pool = new Sprite(tex)
      pool.anchor.set(0.5)
      pool.blendMode = 'screen'
      pool.tint = profile.glowHex
      const poolW = profile.radiusTiles * 124
      pool.position.set(fx, fy)
      pool.width = poolW
      pool.height = poolW * 0.54
      pool.alpha = Math.min(0.62, profile.intensity * weight * modeGlow * 0.42)
      this.glowLayer.addChild(pool)

      // Bulb bloom halo at lamp shade height
      const [bx, by] = P(lamp.x, lamp.y, profile.bulbZ)
      const bulbOuter = new Sprite(tex)
      bulbOuter.anchor.set(0.5)
      bulbOuter.blendMode = 'screen'
      bulbOuter.tint = profile.glowHex
      const outerSize = profile.radiusTiles * 42
      bulbOuter.position.set(bx, by)
      bulbOuter.width = outerSize
      bulbOuter.height = outerSize
      bulbOuter.alpha = Math.min(0.65, profile.intensity * weight * modeGlow * 0.55)

      const bulbCore = new Sprite(tex)
      bulbCore.anchor.set(0.5)
      bulbCore.blendMode = 'screen'
      bulbCore.tint = profile.coreHex
      const coreSize = outerSize * 0.48
      bulbCore.position.set(bx, by)
      bulbCore.width = coreSize
      bulbCore.height = coreSize
      bulbCore.alpha = Math.min(0.85, profile.intensity * weight * modeGlow * 0.75)

      this.glowLayer.addChild(bulbOuter, bulbCore)
    }
  }

  destroy() {
    this.glowLayer.destroy({ children: true })
    this.shadowLayer.destroy({ children: true })
    this.lightmapSprite.destroy()
    this.roomMask.destroy()
    this.lightmapTex.destroy(true)
  }
}
