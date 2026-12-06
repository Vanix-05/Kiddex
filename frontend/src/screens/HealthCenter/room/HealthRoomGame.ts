/**
 * The walkable Health Center room: a small Pixi game like the classroom's
 * (LobbyGame.ts), and it reuses the same walking, camera and depth code. The
 * Student walks (keys, joystick or tapping the floor) to the 4 stations and to
 * Balmond, the greeter. The UI on top (labels, action button, talk box) is
 * React (HealthRoom.tsx), placed here every frame with setAnchor, like the Lobby.
 */
import { Application, Container, Graphics, ImageSource, Sprite, Texture } from 'pixi.js'
import { Camera } from '../../Lobby/game/camera'
import { sortDepth } from '../../Lobby/game/depth'
import { figureArt, isWalkKey, type CastMember } from '../../Lobby/game/LobbyGame'
import type { Point } from '../../Lobby/game/pathfind'
import { makeProjection, type Projection } from '../../Lobby/game/projection'
import { makeLayers, makeScene, type Layers, type Scene } from '../../Lobby/game/scene'
import { Walker, type Figure } from '../../Lobby/game/walker'
import type { StationId } from '../healthCenterData'
import { drawHealthRoom, healthRoomBounds } from './drawHealthRoom'
import {
  BALMOND,
  BALMOND_NEAR,
  BALMOND_SPOT,
  HEALTH_ROOM,
  HEALTH_START,
  insideHealthRoom,
  STATION_SPOTS,
} from './healthRoomData'

/** What the Student can do where they stand: start a station, or talk to Balmond. */
export type RoomAction = { kind: 'station'; id: StationId } | { kind: 'balmond' }

export interface HealthRoomEvents {
  ready: () => void
  /** No WebGL: the screen shows the stations as cards instead. */
  failed: () => void
  near: (action: RoomAction | null) => void
  /** Walked to a station (its label tapped) or pressed E there. */
  station: (id: StationId) => void
  /** Walked to Balmond or tapped Balmond, or pressed E nearby. */
  balmond: () => void
}

const STATION_IDS = Object.keys(STATION_SPOTS) as StationId[]

const WALK_KEYS: Record<string, readonly [number, number]> = {
  w: [0, -1],
  arrowup: [0, -1],
  s: [0, 1],
  arrowdown: [0, 1],
  a: [-1, 0],
  arrowleft: [-1, 0],
  d: [1, 0],
  arrowright: [1, 0],
}

const SPEED = 3.4
const MAX_DT = 0.05
/** Balmond's height on screen (px): a grown-up, a little taller than the kid. */
const BALMOND_HEIGHT = 120

export class HealthRoomGame {
  private host: HTMLElement
  private me: CastMember
  private balmondImage: HTMLImageElement
  private bodyImage: HTMLImageElement
  private startAt: StationId | null
  private events: HealthRoomEvents

  private app: Application | null = null
  private dead = false
  private textures: Texture[] = []
  private world = new Container()
  private layers: Layers | null = null
  private scene: Scene | null = null
  private proj: Projection = makeProjection('diag')
  private camera: Camera
  private walker: Walker | null = null
  private balmond: Sprite | null = null
  private balmondScale = 1
  private marker: Graphics | null = null
  private markerAge = 0

  private keys = new Set<string>()
  private stick: Point | null = null
  private inputEnabled = true
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private time = 0
  private snapCamera = true
  private action: RoomAction | null = null
  private anchors = new Map<string, HTMLElement>()
  private lastTransform = new WeakMap<HTMLElement, string>()

  constructor(
    host: HTMLElement,
    me: CastMember,
    art: { balmond: HTMLImageElement; body: HTMLImageElement },
    startAt: StationId | null,
    events: HealthRoomEvents,
  ) {
    this.host = host
    this.me = me
    this.balmondImage = art.balmond
    this.bodyImage = art.body
    this.startAt = startAt
    this.events = events
    this.camera = new Camera(this.world, this.proj, { plan: HEALTH_ROOM, bounds: healthRoomBounds, phoneZoom: 1.25 })
  }

  async start() {
    const open = async (antialias: boolean) => {
      const made = new Application()
      await made.init({
        resizeTo: this.host,
        antialias,
        background: 0xb5d99a,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
        preference: 'webgl',
      })
      return made
    }
    let app: Application
    try {
      app = await open(true)
    } catch (first) {
      // Phones sometimes refuse the first try, like the Lobby (LobbyGame.start): just
      // after leaving the Lobby its graphics are still being freed. Wait, try once more, plainer.
      console.warn('[health center] graphics failed, trying again:', first)
      await new Promise((resolve) => setTimeout(resolve, 600))
      try {
        if (this.dead) return
        app = await open(false)
      } catch (second) {
        console.warn('[health center] graphics failed:', second)
        if (!this.dead) this.events.failed()
        return
      }
    }
    if (this.dead) {
      app.destroy({ removeView: true }, { children: true })
      return
    }
    this.app = app
    const canvas = app.canvas
    canvas.tabIndex = 0
    canvas.setAttribute('aria-label', 'The Health Center. Walk with W, A, S, D or the arrow keys, or click the floor. Press E at a station to start it.')
    this.host.appendChild(canvas)
    canvas.addEventListener('pointerdown', this.focusCanvas)
    this.focusCanvas()

    app.stage.addChild(this.world)
    app.stage.eventMode = 'static'
    app.stage.hitArea = app.screen
    app.stage.on('pointertap', (e) => {
      if (e.target === app.stage) this.tapFloor(e.global.x, e.global.y)
    })

    this.layers = makeLayers(this.world)
    const scene = makeScene(this.proj, this.layers)
    this.scene = scene
    drawHealthRoom(scene, this.textureOf(this.bodyImage))

    // Balmond on the rug. Tapping Balmond walks over to talk.
    const balmond = new Sprite(this.textureOf(this.balmondImage))
    balmond.anchor.set(0.5, 1)
    this.balmondScale = BALMOND_HEIGHT / balmond.texture.height
    balmond.scale.set(this.balmondScale)
    balmond.eventMode = 'static'
    balmond.cursor = 'pointer'
    balmond.on('pointertap', (e) => {
      e.stopPropagation()
      this.walkToBalmond()
    })
    const holder = new Container()
    const shadow = new Graphics().ellipse(0, 0, 26, 10).fill({ color: 0x000000, alpha: 0.14 })
    holder.addChild(shadow, balmond)
    holder.position.set(...this.proj.P(BALMOND.x, BALMOND.y))
    scene.add(holder, BALMOND.x - 0.3, BALMOND.y - 0.3, BALMOND.x + 0.3, BALMOND.y + 0.3)
    this.balmond = balmond

    this.marker = new Graphics()
    this.marker.visible = false
    this.layers.fx.addChild(this.marker)

    const walker = new Walker({
      id: 'me',
      you: true,
      speed: SPEED,
      kid: figureArt(this.me.kid, (c) => this.textureOf(c)),
      buddy: figureArt(this.me.buddy, (c) => this.textureOf(c)),
      seats: new Map(),
      onTapKid: () => {},
      onTapBuddy: () => {},
      plan: HEALTH_ROOM,
    })
    const start = this.startAt ? STATION_SPOTS[this.startAt].spot : HEALTH_START
    walker.place(start.x, start.y)
    walker.attach(scene)
    this.walker = walker

    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.clearKeys)
    document.addEventListener('visibilitychange', this.onVisibility)
    app.ticker.add((ticker) => this.frame(Math.min(MAX_DT, ticker.deltaMS / 1000)))
    this.events.ready()
  }

  destroy() {
    this.dead = true
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('blur', this.clearKeys)
    document.removeEventListener('visibilitychange', this.onVisibility)
    this.anchors.clear()
    const app = this.app
    if (!app) return
    this.app = null
    app.canvas.removeEventListener('pointerdown', this.focusCanvas)
    app.ticker.stop()
    app.destroy({ removeView: true }, { children: true })
    for (const texture of this.textures) texture.destroy(true)
    this.textures = []
  }

  private textureOf(source: HTMLCanvasElement | HTMLImageElement): Texture {
    const texture = new Texture({ source: new ImageSource({ resource: source }) })
    this.textures.push(texture)
    return texture
  }

  private focusCanvas = () => {
    this.app?.canvas.focus({ preventScroll: true })
  }

  private onVisibility = () => {
    const ticker = this.app?.ticker
    if (!ticker) return
    if (document.hidden) {
      this.keys.clear()
      this.stick = null
      ticker.stop()
    } else ticker.start()
  }

  // ---------- Called by React ----------

  /** Off while the talk box is open. */
  setInputEnabled(enabled: boolean) {
    this.inputEnabled = enabled
    if (!enabled) this.walker?.stop()
  }

  setAnchor(key: string, el: HTMLElement | null) {
    if (el) this.anchors.set(key, el)
    else this.anchors.delete(key)
  }

  /** A station's label was tapped: walk there, then start it. */
  walkToStation(id: StationId) {
    const spot = STATION_SPOTS[id].spot
    this.walkTo(spot, () => this.events.station(id))
  }

  walkToBalmond() {
    if (!this.inputEnabled) return
    this.walkTo(BALMOND_SPOT, () => this.events.balmond())
  }

  /** E, Space or the action button. */
  runAction() {
    const action = this.action
    if (!action || !this.inputEnabled) return
    if (action.kind === 'station') this.events.station(action.id)
    else this.events.balmond()
  }

  /** The joystick: a screen direction, 0..1 long. (0, 0) = let go. */
  setStick(x: number, y: number) {
    const length = Math.hypot(x, y)
    if (length < 1e-3) {
      this.stick = null
      return
    }
    const k = Math.min(1, length) / length
    this.stick = { x: x * k, y: y * k }
    if (this.marker) this.marker.visible = false
  }

  private walkTo(spot: Point, arrive: () => void) {
    const walker = this.walker
    if (!walker || !this.inputEnabled) return
    if (Math.hypot(walker.x - spot.x, walker.y - spot.y) < 0.3) {
      arrive()
      return
    }
    if (walker.goTo(spot.x, spot.y, arrive)) this.showMarker(spot.x, spot.y)
  }

  // ---------- Input ----------

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const target = e.target instanceof HTMLElement ? e.target : null
    if (target?.closest('input, textarea, select, [contenteditable]')) return
    const key = e.key.toLowerCase()
    if (isWalkKey(key)) {
      this.keys.add(key)
      e.preventDefault()
      if (this.marker) this.marker.visible = false
      return
    }
    if (!this.inputEnabled || e.repeat) return
    const onButton = !!target?.closest('button, a, [role="button"]')
    if (key === 'e' || (key === ' ' && !onButton)) {
      e.preventDefault()
      this.runAction()
    }
  }

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase())
  }

  private clearKeys = () => this.keys.clear()

  private keyDirection(): Point | null {
    if (!this.inputEnabled) return null
    let sx = 0
    let sy = 0
    for (const key of this.keys) {
      const dir = WALK_KEYS[key]
      if (!dir) continue
      sx += dir[0]
      sy += dir[1]
    }
    sx = Math.sign(sx)
    sy = Math.sign(sy)
    if (sx || sy) return this.proj.floorDir(sx, sy)
    const stick = this.stick
    if (!stick) return null
    const dir = this.proj.floorDir(stick.x, stick.y)
    const speed = Math.hypot(stick.x, stick.y)
    return { x: dir.x * speed, y: dir.y * speed }
  }

  private tapFloor(screenX: number, screenY: number) {
    const walker = this.walker
    if (!walker || !this.inputEnabled) return
    const p = this.camera.toFloor(screenX, screenY)
    if (!insideHealthRoom(p.x, p.y)) return
    if (walker.goTo(p.x, p.y)) {
      const end = walker.destination ?? p
      this.showMarker(end.x, end.y)
    }
  }

  private showMarker(x: number, y: number) {
    const marker = this.marker
    if (!marker) return
    marker.clear()
    marker.ellipse(0, 0, 22, 10).stroke({ width: 4, color: 0xf0a050 })
    marker.ellipse(0, 0, 9, 4).fill(0xf0a050)
    marker.position.set(...this.proj.P(x, y))
    marker.alpha = 1
    marker.scale.set(1)
    marker.visible = true
    this.markerAge = 0
  }

  // ---------- Frame ----------

  private findAction(): RoomAction | null {
    const w = this.walker
    if (!w || w.walking) return null
    if (Math.hypot(w.x - BALMOND.x, w.y - BALMOND.y) < BALMOND_NEAR) return { kind: 'balmond' }
    let best: RoomAction | null = null
    let bestD = Infinity
    for (const id of STATION_IDS) {
      const s = STATION_SPOTS[id]
      const d = Math.hypot(w.x - s.spot.x, w.y - s.spot.y)
      if (d < s.r && d < bestD) {
        best = { kind: 'station', id }
        bestD = d
      }
    }
    return best
  }

  private frame(dt: number) {
    const { app, walker, scene } = this
    if (!app || !walker || !scene) return
    const still = this.reducedMotion.matches
    this.time += dt

    walker.update(dt, this.proj, still, this.keyDirection())
    if (walker.kid.moving || walker.buddy?.moving || this.snapCamera) sortDepth(scene.items, true)

    this.camera.resize(app.screen.width, app.screen.height)
    this.camera.update(dt, walker.x, walker.y, this.snapCamera || still)
    this.snapCamera = false

    // Balmond breathes.
    if (this.balmond && !still) this.balmond.scale.y = this.balmondScale * (1 + Math.sin(this.time * 2.2) * 0.012)

    const marker = this.marker
    if (marker?.visible) {
      this.markerAge += dt
      marker.alpha = Math.max(0, 1 - this.markerAge / 1.4)
      if (!still) marker.scale.set(1 + this.markerAge * 0.25)
      if (this.markerAge > 1.4 || (!walker.walking && this.markerAge > 0.3)) marker.visible = false
    }

    const action = this.findAction()
    const same =
      action?.kind === this.action?.kind && (action?.kind !== 'station' || (this.action?.kind === 'station' && action.id === this.action.id))
    if (!same) this.events.near(action)
    this.action = action

    this.placeAnchors(walker.kid)
  }

  private place(el: HTMLElement, sx: number, sy: number, ax: number, ay: number) {
    const value = `translate(${Math.round(sx)}px,${Math.round(sy)}px) translate(${-ax * 100}%,${-ay * 100}%)`
    if (this.lastTransform.get(el) === value) return
    this.lastTransform.set(el, value)
    el.style.transform = value
  }

  private show(el: HTMLElement, shown: boolean) {
    const value = shown ? '' : 'hidden'
    if (el.style.visibility !== value) el.style.visibility = value
  }

  private placeAnchors(kid: Figure) {
    const { camera, proj, app } = this
    if (!app) return
    const W = app.screen.width
    const H = app.screen.height
    // Under the top bar (HealthCenter.module.css: --u, .top), so a label never hides behind it.
    const u = Math.min(H / 100, W * 0.0056)
    const top = u * 2.4 + Math.max(40, u * 6.4) + 10
    // The kid on screen (head to feet), so a label over them can fade.
    const [headX, kidTop] = camera.toScreen(kid.topX, kid.topY)
    const [, kidBottom] = camera.toScreen(...proj.P(kid.x, kid.y))
    const half = (kidBottom - kidTop) * 0.35
    const kidLeft = headX - half
    const kidRight = headX + half
    for (const [key, el] of this.anchors) {
      const [kind, id] = key.split(':')
      if (kind === 'label') {
        const l = STATION_SPOTS[id as StationId]?.label
        if (!l) continue
        // Over the station. Hidden while the Student stands there (the action button
        // shows instead). Kept under the top bar and inside the screen.
        const here = this.action?.kind === 'station' && this.action.id === id
        this.show(el, !here)
        const [sx, sy] = camera.toScreen(...proj.P(l.x, l.y, l.z))
        const w = el.offsetWidth
        const h = el.offsetHeight
        const x = Math.min(Math.max(sx, w / 2 + 8), W - w / 2 - 8)
        const y = Math.max(sy, top + h)
        this.place(el, x, y, 0.5, 1)
        // See-through while it covers the kid, so the Student can see where they are.
        const covers = kidLeft < x + w / 2 && kidRight > x - w / 2 && kidTop < y && kidBottom > y - h
        const opacity = covers ? '0.3' : ''
        if (el.style.opacity !== opacity) el.style.opacity = opacity
      } else if (kind === 'tag' && id === 'me') {
        const [sx, sy] = camera.toScreen(...proj.P(kid.x, kid.y, kid.z))
        this.place(el, sx, sy + 6, 0.5, 0)
      } else if (kind === 'tag' && id === 'balmond') {
        const [sx, sy] = camera.toScreen(...proj.P(BALMOND.x, BALMOND.y))
        this.place(el, sx, sy + 6, 0.5, 0)
      } else if (kind === 'talk') {
        // The talk icon by Balmond's head (beside it, so it doesn't cover the labels behind).
        const [sx, sy] = camera.toScreen(...proj.P(BALMOND.x, BALMOND.y, BALMOND_HEIGHT * 0.8))
        this.place(el, sx + BALMOND_HEIGHT * 0.32 * this.camera.scale, sy, 0, 0.5)
      } else if (kind === 'action') {
        const [sx, sy] = camera.toScreen(kid.topX, kid.topY)
        this.place(el, sx, sy - 14, 0.5, 1)
      }
    }
  }
}
