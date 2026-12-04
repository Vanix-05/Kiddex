/**
 * PixiJS stage controller for the 16:9 expanded Rene Island map.
 * Owns the companion walker, route trail dots, destination amber pulse ring,
 * idle "You're here" coordinate callback, mid-walk rerouting along the shared
 * path graph, and reduced-motion handling.
 */
import { Application, Container } from 'pixi.js'
import { buildIslandScene, type CompanionArt, type IslandSceneHandle } from './drawIslandMap'
import {
  entranceNodeId,
  findIslandRoute,
  ISLAND_H,
  ISLAND_W,
  ISLAND_WALK_SPEED,
  LANDMARK_BY_ID,
  sampleRouteDots,
  type IslandLandmarkId,
  type IslandPt,
  type RoutedLeg,
} from './islandMapData'

const MAX_DT = 0.05
const ARRIVAL_PULSE_S = 0.32
const REDUCED_MOTION_HIGHLIGHT_MS = 220

export interface IslandMapOptions {
  lessMotion?: boolean
  companion?: CompanionArt
  onActiveChange?: (id: IslandLandmarkId | null) => void
  onIdleChange?: (pos: IslandPt | null) => void
  onArrive: (id: IslandLandmarkId) => void
  onFailed?: () => void
}

export class IslandMapGame {
  private host: HTMLElement
  private options: IslandMapOptions
  private lessMotion: boolean

  private app: Application | null = null
  private world = new Container()
  private scene: IslandSceneHandle | null = null
  private dead = false
  private time = 0
  private osReducedMotion: MediaQueryList

  // Companion & route state in 1600x900 map coordinates
  private pos: { x: number; y: number }
  private face: 1 | -1 = 1
  private currentLandmark: IslandLandmarkId | null = 'classroom'
  private currentNode: string | null = entranceNodeId('classroom')
  private currentEdge: readonly [string, string] | null = null
  private activeTarget: IslandLandmarkId | null = null
  private activeLeg: RoutedLeg | null = null
  private segIndex = 0
  private walkedDist = 0
  private revealDist = 0
  private arrivingTarget: IslandLandmarkId | null = null
  private arrivalPulseLeft = 0
  private reducedTimer: number | null = null
  private companionArt: CompanionArt

  constructor(host: HTMLElement, options: IslandMapOptions) {
    this.host = host
    this.options = options
    this.lessMotion = options.lessMotion === true
    this.companionArt = options.companion ?? {}
    this.osReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const startEntrance = LANDMARK_BY_ID.classroom.entrance
    this.pos = { x: startEntrance.x, y: startEntrance.y }
  }

  private get isReducedMotion(): boolean {
    return this.lessMotion || this.osReducedMotion.matches
  }

  async start() {
    const open = async (antialias: boolean) => {
      const app = new Application()
      await app.init({
        resizeTo: this.host,
        antialias,
        background: 0x7ad1ee,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
        preference: 'webgl',
      })
      return app
    }

    let app: Application
    try {
      app = await open(true)
    } catch {
      try {
        if (this.dead) return
        app = await open(false)
      } catch {
        if (!this.dead) this.options.onFailed?.()
        return
      }
    }

    if (this.dead) {
      app.destroy({ removeView: true }, { children: true })
      return
    }

    this.app = app
    this.host.appendChild(app.canvas)
    app.stage.addChild(this.world)

    this.scene = buildIslandScene(this.world, (id) => this.walkTo(id))
    this.scene.setCompanionArt(this.companionArt)
    this.scene.updateCompanion(this.pos.x, this.pos.y, this.face, false, 0, this.isReducedMotion)
    this.fit()
    this.options.onIdleChange?.({ x: this.pos.x, y: this.pos.y })

    app.ticker.add((ticker) => {
      const dt = Math.min(MAX_DT, ticker.deltaMS / 1000)
      this.frame(dt)
    })
  }

  private clearReducedTimer() {
    if (this.reducedTimer !== null) {
      window.clearTimeout(this.reducedTimer)
      this.reducedTimer = null
    }
  }

  private clearVisualRoute() {
    this.activeLeg = null
    this.activeTarget = null
    this.arrivingTarget = null
    this.arrivalPulseLeft = 0
    this.segIndex = 0
    this.walkedDist = 0
    this.revealDist = 0
    this.scene?.setTrailDots([])
    this.scene?.setArrivalRing(null, this.time, this.isReducedMotion)
    this.scene?.setSelected(null)
    this.options.onActiveChange?.(null)
  }

  /**
   * Routes the companion along the sandy path network to `targetId` (or snaps
   * with a brief static highlight when reduced motion is enabled).
   */
  walkTo(targetId: IslandLandmarkId) {
    if (this.dead) return
    // Repeated tap on the currently active destination does not restart the walk or pulse.
    if (this.activeTarget === targetId && (this.activeLeg !== null || this.arrivalPulseLeft > 0 || this.reducedTimer !== null)) {
      return
    }

    // Standing still at the tapped destination already: pulse once and open.
    if (!this.activeLeg && this.currentLandmark === targetId) {
      this.clearReducedTimer()
      this.options.onIdleChange?.(null)
      this.activeTarget = targetId
      this.scene?.setSelected(targetId)
      this.options.onActiveChange?.(targetId)
      const pt = LANDMARK_BY_ID[targetId].entrance
      if (this.isReducedMotion) {
        this.scene?.setArrivalRing(pt, this.time, true)
        this.reducedTimer = window.setTimeout(() => {
          this.reducedTimer = null
          if (this.dead) return
          this.clearVisualRoute()
          this.options.onIdleChange?.({ x: this.pos.x, y: this.pos.y })
          this.options.onArrive(targetId)
        }, 160)
      } else {
        this.arrivingTarget = targetId
        this.arrivalPulseLeft = ARRIVAL_PULSE_S
      }
      return
    }

    const leg = findIslandRoute({
      fromPos: { x: this.pos.x, y: this.pos.y },
      fromNode: this.activeLeg ? null : this.currentNode,
      currentEdge: this.activeLeg ? this.currentEdge : null,
      toLandmark: targetId,
    })

    // Missing route: never send the companion through scenery.
    if (!leg || leg.points.length === 0) return

    this.clearReducedTimer()
    this.arrivingTarget = null
    this.arrivalPulseLeft = 0
    this.options.onIdleChange?.(null)

    const targetEntrance = LANDMARK_BY_ID[targetId].entrance

    if (this.isReducedMotion || leg.totalLength < 1) {
      this.activeLeg = null
      this.pos = { x: targetEntrance.x, y: targetEntrance.y }
      this.currentLandmark = targetId
      this.currentNode = entranceNodeId(targetId)
      this.currentEdge = null
      this.activeTarget = targetId
      this.scene?.setTrailDots([])
      this.scene?.setSelected(targetId)
      this.options.onActiveChange?.(targetId)
      this.scene?.setArrivalRing(targetEntrance, this.time, true)
      this.scene?.updateCompanion(this.pos.x, this.pos.y, this.face, false, 0, true)

      this.reducedTimer = window.setTimeout(() => {
        this.reducedTimer = null
        if (this.dead) return
        this.clearVisualRoute()
        this.options.onIdleChange?.({ x: this.pos.x, y: this.pos.y })
        this.options.onArrive(targetId)
      }, REDUCED_MOTION_HIGHLIGHT_MS)
      return
    }

    // Cancel any previous route/arrival and walk along the newly routed sandy path.
    this.activeTarget = targetId
    this.activeLeg = leg
    this.segIndex = 0
    this.walkedDist = 0
    this.revealDist = 0
    this.currentLandmark = null
    this.currentNode = null
    this.currentEdge = leg.segments[0] ?? null

    this.scene?.setSelected(targetId)
    this.options.onActiveChange?.(targetId)
    this.scene?.setTrailDots(sampleRouteDots(leg.points, 22))
    this.scene?.setArrivalRing(targetEntrance, this.time, false)
  }

  private frame(dt: number) {
    const still = this.isReducedMotion
    if (!still) {
      this.time += dt
      this.scene?.animate(this.time, dt)
    }

    // Handle post-arrival single amber ring pulse before opening the destination once.
    if (this.arrivingTarget && this.arrivalPulseLeft > 0) {
      this.arrivalPulseLeft = Math.max(0, this.arrivalPulseLeft - dt)
      const pt = LANDMARK_BY_ID[this.arrivingTarget].entrance
      const progress = 1 - this.arrivalPulseLeft / ARRIVAL_PULSE_S
      this.scene?.setArrivalRing(pt, this.time, still, progress)
      this.scene?.updateCompanion(this.pos.x, this.pos.y, this.face, false, dt, still)

      if (this.arrivalPulseLeft === 0) {
        const arrivedId = this.arrivingTarget
        this.clearVisualRoute()
        this.options.onIdleChange?.({ x: this.pos.x, y: this.pos.y })
        this.options.onArrive(arrivedId)
      }
      return
    }

    let moving = false
    if (this.activeLeg && this.activeTarget) {
      const leg = this.activeLeg
      const targetId = this.activeTarget
      const targetEntrance = LANDMARK_BY_ID[targetId].entrance

      const revealRate = Math.max(leg.totalLength / 0.28, ISLAND_WALK_SPEED * 2.5)
      this.revealDist = Math.min(leg.totalLength, this.revealDist + revealRate * dt)

      let remaining = ISLAND_WALK_SPEED * dt
      while (remaining > 0 && this.segIndex < leg.points.length - 1) {
        const nextPt = leg.points[this.segIndex + 1]
        const dx = nextPt.x - this.pos.x
        const dy = nextPt.y - this.pos.y
        const dist = Math.hypot(dx, dy)
        this.currentEdge = leg.segments[this.segIndex] ?? this.currentEdge

        if (Math.abs(dx) > 1.5) this.face = dx > 0 ? 1 : -1

        if (dist <= remaining) {
          this.pos.x = nextPt.x
          this.pos.y = nextPt.y
          this.walkedDist += dist
          remaining -= dist
          this.segIndex++
        } else {
          this.pos.x += (dx / dist) * remaining
          this.pos.y += (dy / dist) * remaining
          this.walkedDist += remaining
          remaining = 0
        }
      }

      if (this.segIndex >= leg.points.length - 1) {
        // Arrived at doorstep: stop companion, clear trail, pulse amber ring, then open once.
        this.pos = { x: targetEntrance.x, y: targetEntrance.y }
        this.currentLandmark = targetId
        this.currentNode = entranceNodeId(targetId)
        this.currentEdge = null
        this.activeLeg = null
        this.scene?.setTrailDots([])
        this.scene?.updateCompanion(this.pos.x, this.pos.y, this.face, false, dt, still)
        this.arrivingTarget = targetId
        this.arrivalPulseLeft = ARRIVAL_PULSE_S
        return
      }

      moving = true
      this.scene?.setArrivalRing(targetEntrance, this.time, still)
      this.scene?.updateTrailDots(walkedDistSafe(this.walkedDist), this.revealDist, this.time, still)
    }

    this.scene?.updateCompanion(this.pos.x, this.pos.y, this.face, moving, dt, still)
  }

  fit() {
    if (!this.app) return
    this.app.resize()
    const w = Math.max(1, this.host.clientWidth)
    const h = Math.max(1, this.host.clientHeight)
    const scale = Math.min(w / ISLAND_W, h / ISLAND_H)
    this.world.scale.set(scale)
    this.world.position.set((w - ISLAND_W * scale) / 2, (h - ISLAND_H * scale) / 2)
  }

  setCompanionArt(art: CompanionArt) {
    this.companionArt = art
    this.scene?.setCompanionArt(art)
  }

  setLessMotion(lessMotion: boolean) {
    this.lessMotion = lessMotion
  }

  setModalHighlight(id: IslandLandmarkId | null) {
    if (!this.activeLeg && this.arrivalPulseLeft === 0 && !this.reducedTimer) {
      this.scene?.setSelected(id)
    }
  }

  destroy() {
    this.dead = true
    this.clearReducedTimer()
    this.scene?.destroy()
    this.scene = null
    const app = this.app
    if (!app) return
    this.app = null
    app.ticker.stop()
    app.destroy({ removeView: true }, { children: true })
  }
}

const walkedDistSafe = (d: number) => Math.max(0, d)

export type { IslandPt }
