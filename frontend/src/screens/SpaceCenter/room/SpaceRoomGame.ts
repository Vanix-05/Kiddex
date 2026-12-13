/**
 * Walkable Space Center Museum game (Pixi.js), reusing KIDDEX's camera,
 * depth sorting, projection, and kid+buddy Walker from screens/Lobby/game.
 */
import { Application, Container, Graphics, ImageSource, Sprite, Texture } from 'pixi.js'
import { Camera } from '../../Lobby/game/camera'
import { sortDepth } from '../../Lobby/game/depth'
import { figureArt, isWalkKey, type CastMember } from '../../Lobby/game/LobbyGame'
import type { Point } from '../../Lobby/game/pathfind'
import { makeProjection, type Projection } from '../../Lobby/game/projection'
import { makeLayers, makeScene, type Layers, type Scene } from '../../Lobby/game/scene'
import { Walker, type Figure } from '../../Lobby/game/walker'
import type { SpaceStationId } from '../spaceData'
import { drawSpaceRoom, spaceRoomBounds, type SpaceRoomDynamics, type SpaceRoomTextures } from './drawSpaceRoom'
import {
  GUIDES,
  GUIDES_NEAR,
  GUIDES_SPOT,
  insideSpaceRoom,
  SPACE_ROOM,
  SPACE_START,
  SPACE_STATION_SPOTS,
  THEATER_KIOSK,
  THEATER_NEAR,
  THEATER_SPOT,
} from './spaceRoomData'

export type SpaceRoomAction =
  | { kind: 'station'; id: SpaceStationId }
  | { kind: 'guides' }
  | { kind: 'theater' }

export interface SpaceRoomEvents {
  ready: () => void
  failed: () => void
  near: (action: SpaceRoomAction | null) => void
  station: (id: SpaceStationId) => void
  guides: () => void
  theater: () => void
}

export interface SpaceRoomArt {
  astronaut: HTMLImageElement
  kitty: HTMLImageElement
  planets: Record<keyof SpaceRoomTextures['planets'], HTMLImageElement>
}

const STATION_IDS = Object.keys(SPACE_STATION_SPOTS) as SpaceStationId[]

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

const SPEED = 3.8
const MAX_DT = 0.05
const ASTRONAUT_HEIGHT = 114
const KITTY_HEIGHT = 70

export class SpaceRoomGame {
  private host: HTMLElement
  private me: CastMember
  private art: SpaceRoomArt
  private startAt: SpaceStationId | null
  private events: SpaceRoomEvents

  private app: Application | null = null
  private dead = false
  private textures: Texture[] = []
  private world = new Container()
  private layers: Layers | null = null
  private scene: Scene | null = null
  private proj: Projection = makeProjection('diag')
  private camera: Camera
  private walker: Walker | null = null
  private astronautSprite: Sprite | null = null
  private kittySprite: Sprite | null = null
  private astroBaseScale = 1
  private kittyBaseScale = 1
  private dynamics: SpaceRoomDynamics | null = null
  private marker: Graphics | null = null
  private markerAge = 0

  private keys = new Set<string>()
  private stick: Point | null = null
  private inputEnabled = true
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private time = 0
  private snapCamera = true
  private action: SpaceRoomAction | null = null
  private anchors = new Map<string, HTMLElement>()
  private lastTransform = new WeakMap<HTMLElement, string>()

  constructor(
    host: HTMLElement,
    me: CastMember,
    art: SpaceRoomArt,
    startAt: SpaceStationId | null,
    events: SpaceRoomEvents,
  ) {
    this.host = host
    this.me = me
    this.art = art
    this.startAt = startAt
    this.events = events
    this.camera = new Camera(this.world, this.proj, { plan: SPACE_ROOM, bounds: spaceRoomBounds, phoneZoom: 1.25 })
  }

  async start() {
    const open = async (antialias: boolean) => {
      const made = new Application()
      await made.init({
        resizeTo: this.host,
        antialias,
        background: 0x191f3d,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
        preference: 'webgl',
      })
      return made
    }

    let app: Application
    try {
      app = await open(true)
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500))
      try {
        if (this.dead) return
        app = await open(false)
      } catch {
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
    canvas.setAttribute(
      'aria-label',
      'KIDDEX Space Center Museum. Walk with W, A, S, D or arrow keys, or tap the floor. Press E when near an exhibit to explore it.',
    )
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

    const planetTextures = Object.fromEntries(
      Object.entries(this.art.planets).map(([k, img]) => [k, this.textureOf(img)]),
    ) as SpaceRoomTextures['planets']

    this.dynamics = drawSpaceRoom(scene, { planets: planetTextures })

    // Astronaut Guide & Kitty beside Reception Desk
    const guideHolder = new Container()
    const astroShadow = new Graphics().ellipse(-14, 0, 26, 9).fill({ color: 0x000000, alpha: 0.16 })
    const kittyShadow = new Graphics().ellipse(28, 3, 18, 7).fill({ color: 0x000000, alpha: 0.15 })

    const astro = new Sprite(this.textureOf(this.art.astronaut))
    astro.anchor.set(0.5, 1)
    this.astroBaseScale = ASTRONAUT_HEIGHT / astro.texture.height
    astro.scale.set(this.astroBaseScale)
    astro.position.set(-14, 0)

    const kitty = new Sprite(this.textureOf(this.art.kitty))
    kitty.anchor.set(0.5, 1)
    this.kittyBaseScale = KITTY_HEIGHT / kitty.texture.height
    kitty.scale.set(this.kittyBaseScale)
    kitty.position.set(28, 3)

    guideHolder.addChild(astroShadow, kittyShadow, astro, kitty)
    guideHolder.eventMode = 'static'
    guideHolder.cursor = 'pointer'
    guideHolder.on('pointertap', (e) => {
      e.stopPropagation()
      this.walkToGuides()
    })
    guideHolder.position.set(...this.proj.P(GUIDES.x, GUIDES.y))
    scene.add(guideHolder, GUIDES.x - 0.5, GUIDES.y - 0.4, GUIDES.x + 0.5, GUIDES.y + 0.4)
    this.astronautSprite = astro
    this.kittySprite = kitty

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
      plan: SPACE_ROOM,
    })
    const start = this.startAt ? SPACE_STATION_SPOTS[this.startAt].spot : SPACE_START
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

  setInputEnabled(enabled: boolean) {
    this.inputEnabled = enabled
    if (!enabled) this.walker?.stop()
  }

  setAnchor(key: string, el: HTMLElement | null) {
    if (el) this.anchors.set(key, el)
    else this.anchors.delete(key)
  }

  walkToStation(id: SpaceStationId) {
    const spot = SPACE_STATION_SPOTS[id].spot
    this.walkTo(spot, () => this.events.station(id))
  }

  walkToGuides() {
    if (!this.inputEnabled) return
    this.walkTo(GUIDES_SPOT, () => this.events.guides())
  }

  walkToTheater() {
    if (!this.inputEnabled) return
    this.walkTo(THEATER_SPOT, () => this.events.theater())
  }

  runAction() {
    const action = this.action
    if (!action || !this.inputEnabled) return
    if (action.kind === 'station') this.events.station(action.id)
    else if (action.kind === 'guides') this.events.guides()
    else this.events.theater()
  }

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
    if (Math.hypot(walker.x - spot.x, walker.y - spot.y) < 0.35) {
      arrive()
      return
    }
    if (walker.goTo(spot.x, spot.y, arrive)) this.showMarker(spot.x, spot.y)
  }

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
    if (!insideSpaceRoom(p.x, p.y)) return
    if (walker.goTo(p.x, p.y)) {
      const end = walker.destination ?? p
      this.showMarker(end.x, end.y)
    }
  }

  private showMarker(x: number, y: number) {
    const marker = this.marker
    if (!marker) return
    marker.clear()
    marker.ellipse(0, 0, 22, 10).stroke({ width: 4, color: 0xf4cf76 })
    marker.ellipse(0, 0, 9, 4).fill(0xf4cf76)
    marker.position.set(...this.proj.P(x, y))
    marker.alpha = 1
    marker.scale.set(1)
    marker.visible = true
    this.markerAge = 0
  }

  private findAction(): SpaceRoomAction | null {
    const w = this.walker
    if (!w || w.walking) return null
    if (Math.hypot(w.x - GUIDES.x, w.y - GUIDES.y) < GUIDES_NEAR) return { kind: 'guides' }
    if (
      Math.hypot(
        w.x - (THEATER_KIOSK.x0 + THEATER_KIOSK.x1) / 2,
        w.y - (THEATER_KIOSK.y0 + THEATER_KIOSK.y1) / 2,
      ) < THEATER_NEAR
    ) {
      return { kind: 'theater' }
    }
    let best: SpaceRoomAction | null = null
    let bestD = Infinity
    for (const id of STATION_IDS) {
      const s = SPACE_STATION_SPOTS[id]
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

    // Subtle alive museum animations (central Orrery, Earth-Moon orbit, Gravity Lab bob, guides breathe).
    if (this.dynamics) {
      const t = still ? 0 : this.time
      for (const op of this.dynamics.orreryPlanets) {
        const ang = op.angle0 + t * op.speed
        op.holder.position.set(Math.cos(ang) * op.radius * 1.15, -118 + Math.sin(ang) * op.radius * 0.45)
      }
      const em = this.dynamics.earthMoonOrbit
      em.moon.position.set(em.centerX + Math.cos(t * 1.1) * 32, em.centerY + Math.sin(t * 1.1) * 14)
      if (!still) {
        this.dynamics.gravityBob.position.y = Math.sin(t * 2.1) * 14 - 46
      }
    }
    if (this.astronautSprite && !still) {
      this.astronautSprite.scale.y = this.astroBaseScale * (1 + Math.sin(this.time * 2.0) * 0.012)
    }
    if (this.kittySprite && !still) {
      this.kittySprite.scale.y = this.kittyBaseScale * (1 + Math.sin(this.time * 2.5 + 0.8) * 0.016)
    }

    const marker = this.marker
    if (marker?.visible) {
      this.markerAge += dt
      marker.alpha = Math.max(0, 1 - this.markerAge / 1.4)
      if (!still) marker.scale.set(1 + this.markerAge * 0.25)
      if (this.markerAge > 1.4 || (!walker.walking && this.markerAge > 0.3)) marker.visible = false
    }

    const action = this.findAction()
    const same =
      action?.kind === this.action?.kind &&
      (action?.kind !== 'station' || (this.action?.kind === 'station' && action.id === this.action.id))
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
    const u = Math.min(H / 100, W * 0.0056)
    const top = u * 2.4 + Math.max(40, u * 6.4) + 12

    const [headX, kidTop] = camera.toScreen(kid.topX, kid.topY)
    const [, kidBottom] = camera.toScreen(...proj.P(kid.x, kid.y))
    const half = (kidBottom - kidTop) * 0.35
    const kidLeft = headX - half
    const kidRight = headX + half

    for (const [key, el] of this.anchors) {
      const [kind, id] = key.split(':')
      if (kind === 'label') {
        const l = SPACE_STATION_SPOTS[id as SpaceStationId]?.label
        if (!l) continue
        const here = this.action?.kind === 'station' && this.action.id === id
        this.show(el, !here)
        const [sx, sy] = camera.toScreen(...proj.P(l.x, l.y, l.z))
        const w = el.offsetWidth
        const h = el.offsetHeight
        const x = Math.min(Math.max(sx, w / 2 + 8), W - w / 2 - 8)
        const y = Math.max(sy, top + h)
        this.place(el, x, y, 0.5, 1)
        const covers = kidLeft < x + w / 2 && kidRight > x - w / 2 && kidTop < y && kidBottom > y - h
        const opacity = covers ? '0.35' : ''
        if (el.style.opacity !== opacity) el.style.opacity = opacity
      } else if (kind === 'tag' && id === 'me') {
        const [sx, sy] = camera.toScreen(...proj.P(kid.x, kid.y, kid.z))
        this.place(el, sx, sy + 6, 0.5, 0)
      } else if (kind === 'tag' && id === 'guides') {
        const [sx, sy] = camera.toScreen(...proj.P(GUIDES.x, GUIDES.y))
        this.place(el, sx, sy + 8, 0.5, 0)
      } else if (kind === 'talk') {
        const [sx, sy] = camera.toScreen(...proj.P(GUIDES.x, GUIDES.y, ASTRONAUT_HEIGHT * 0.85))
        this.place(el, sx + 26 * this.camera.scale, sy, 0, 0.5)
      } else if (kind === 'theater') {
        const cx = (THEATER_KIOSK.x0 + THEATER_KIOSK.x1) / 2
        const cy = (THEATER_KIOSK.y0 + THEATER_KIOSK.y1) / 2
        const [sx, sy] = camera.toScreen(...proj.P(cx, cy, 88))
        this.place(el, sx, sy, 0.5, 1)
      } else if (kind === 'action') {
        const [sx, sy] = camera.toScreen(kid.topX, kid.topY)
        this.place(el, sx, sy - 14, 0.5, 1)
      }
    }
  }
}
