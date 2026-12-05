/**
 * PixiJS angled 2D controller for the KIDDEX Locker room.
 * Keeps the room, character(s), and React HUD on separate layers,
 * delegating pathfinding, facing, rerouting, arrival, and reduced motion
 * to LockerWalkController.
 */
import { Application, Container, Graphics, ImageSource, Sprite, Texture } from 'pixi.js'
import type { CharacterPicture } from '../characterTexture'
import { sortDepth } from '../game/depth'
import { makeProjection, type Projection } from '../game/projection'
import { OUTLINE, makeLayers, makeScene, type Scene } from '../game/scene'
import type { LimbArt, LimbPiece } from '../game/walker'
import { drawLockerFloor, drawLockerUnit, drawLockerWalls, type LockerViews } from './drawLockerRoom'
import { LOCKER_RD, LOCKER_RW, LOCKER_WALL, insideLockerFloor, type LockerId } from './lockerRoom'
import { LockerWalkController, NORMAL_MARKER_LIFE_S } from './lockerWalker'

export type LockerActiveChar = 'buddy' | 'hero' | 'both'

export interface LockerCast {
  activeChar: LockerActiveChar
  kid: CharacterPicture
  buddy: CharacterPicture
  happyKid?: CharacterPicture
}

export interface LockerGameOptions {
  lessMotion: boolean
  onArriveLocker: (id: LockerId) => void
  onTapCharacter: () => void
  onFailed?: () => void
}

interface RoomBounds {
  x0: number
  y0: number
  x1: number
  y1: number
}

interface LimbSprites {
  legLeft: Sprite
  legRight: Sprite
  head: Sprite
  armLeft: Sprite
  armRight: Sprite
  blink: Sprite | null
  headX: number
  headY: number
  armLeftY: number
  armRightY: number
  legLeftY: number
  legRightY: number
  look: number
  walk: number
}

interface ActorFigure {
  view: Container
  rig: Container
  body: Sprite
  shadow: Graphics
  limbs: LimbSprites | null
  blink: Sprite | null
  base: number
  bodyPx: number
  phase: number
  face: 1 | -1
  turn: number
  jump: number
  jumpLen: number
  blinkIn: number
  blinkT: number
  blinkTwice: boolean
  blinkOff: boolean
}

const MAX_DT = 0.05
const KID_HEIGHT = 82
const BUDDY_HEIGHT = 72
const PAIR_KID_HEIGHT = 80
const PAIR_BUDDY_HEIGHT = 58

const fontsReady: Promise<unknown> =
  typeof document !== 'undefined' && document.fonts?.load
    ? Promise.all(['500', '600', '700'].map((w) => document.fonts.load(`${w} 14px Fredoka`))).catch(() => {})
    : Promise.resolve()

function pieceArt(
  p: { canvas: HTMLCanvasElement; x: number; y: number; pivotX: number; pivotY: number },
  mkTex: (c: HTMLCanvasElement) => Texture,
): LimbPiece {
  return { texture: mkTex(p.canvas), x: p.x, y: p.y, pivotX: p.pivotX, pivotY: p.pivotY }
}

function buildActor(
  picture: CharacterPicture,
  bodyHeight: number,
  shadowRx: number,
  shadowRy: number,
  mkTex: (c: HTMLCanvasElement) => Texture,
  onTap: () => void,
): ActorFigure {
  const view = new Container()
  const shadow = new Graphics().ellipse(0, 0, shadowRx, shadowRy).fill({ color: 0x4a2c17, alpha: 0.18 })
  const rig = new Container()
  const tex = mkTex(picture.canvas)
  const { width, height } = tex
  const ox = -picture.anchorX * width
  const oy = -picture.anchorY * height

  let body: Sprite
  let limbs: LimbSprites | null = null
  let blinkSprite: Sprite | null = null

  if (picture.limbs) {
    const l = picture.limbs
    const art: LimbArt = {
      legLeft: pieceArt(l.legLeft, mkTex),
      legRight: pieceArt(l.legRight, mkTex),
      core: pieceArt(l.core, mkTex),
      head: pieceArt(l.head, mkTex),
      armLeft: pieceArt(l.armLeft, mkTex),
      armRight: pieceArt(l.armRight, mkTex),
      front: l.front ? pieceArt(l.front, mkTex) : null,
      blink: l.blink ? pieceArt(l.blink, mkTex) : null,
    }
    const makePiece = (p: LimbPiece, joint: boolean) => {
      const s = new Sprite(p.texture)
      s.eventMode = 'none'
      if (joint) {
        s.pivot.set(p.pivotX - p.x, p.pivotY - p.y)
        s.position.set(ox + p.pivotX, oy + p.pivotY)
      } else {
        s.position.set(ox + p.x, oy + p.y)
      }
      return s
    }
    const legLeft = makePiece(art.legLeft, true)
    const legRight = makePiece(art.legRight, true)
    body = makePiece(art.core, false)
    const head = makePiece(art.head, true)
    const armLeft = makePiece(art.armLeft, true)
    const armRight = makePiece(art.armRight, true)
    let blinkHead: Sprite | null = null
    if (art.blink) {
      blinkHead = new Sprite(art.blink.texture)
      blinkHead.eventMode = 'none'
      blinkHead.pivot.set(head.pivot.x - art.blink.x, head.pivot.y - art.blink.y)
      blinkHead.position.copyFrom(head.position)
      blinkHead.visible = false
    }
    rig.addChild(legLeft, legRight, body, head)
    if (blinkHead) rig.addChild(blinkHead)
    rig.addChild(armLeft, armRight)
    if (art.front) rig.addChild(makePiece(art.front, false))
    limbs = {
      legLeft,
      legRight,
      head,
      armLeft,
      armRight,
      blink: blinkHead,
      headX: head.x,
      headY: head.y,
      armLeftY: armLeft.y,
      armRightY: armRight.y,
      legLeftY: legLeft.y,
      legRightY: legRight.y,
      look: 0,
      walk: 0,
    }
  } else {
    body = new Sprite(tex)
    body.anchor.set(picture.anchorX, picture.anchorY)
    rig.addChild(body)
    if (picture.blink) {
      blinkSprite = new Sprite(mkTex(picture.blink.canvas))
      blinkSprite.eventMode = 'none'
      blinkSprite.position.set(ox + picture.blink.x, oy + picture.blink.y)
      blinkSprite.visible = false
      rig.addChild(blinkSprite)
    }
  }

  rig.eventMode = 'static'
  rig.cursor = 'pointer'
  rig.on('pointertap', (e) => {
    e.stopPropagation()
    onTap()
  })

  view.addChild(shadow, rig)
  const base = bodyHeight / picture.bodyPx
  rig.scale.set(base)

  return {
    view,
    rig,
    body,
    shadow,
    limbs,
    blink: blinkSprite,
    base,
    bodyPx: picture.bodyPx,
    phase: 0,
    face: 1,
    turn: 1,
    jump: 0,
    jumpLen: 0.45,
    blinkIn: 1.5 + Math.random() * 2.5,
    blinkT: -1,
    blinkTwice: false,
    blinkOff: false,
  }
}

export class LockerGame {
  private host: HTMLElement
  private cast: LockerCast
  private options: LockerGameOptions
  private walk: LockerWalkController

  private app: Application | null = null
  private world = new Container()
  private scene: Scene | null = null
  private proj: Projection = makeProjection('diag')
  private bounds: RoomBounds
  private lockerViews: LockerViews | null = null
  private resizeObserver: ResizeObserver | null = null
  private osReducedMotion: MediaQueryList

  private textures: Texture[] = []
  private primaryActor: ActorFigure | null = null
  private buddyActor: ActorFigure | null = null
  private actorItem: { view: Container; x0: number; y0: number; x1: number; y1: number } | null = null
  private buddyItem: { view: Container; x0: number; y0: number; x1: number; y1: number } | null = null

  private marker: Graphics | null = null
  private inputEnabled = true
  private dead = false
  private scale = 1

  constructor(host: HTMLElement, cast: LockerCast, options: LockerGameOptions) {
    this.host = host
    this.cast = cast
    this.options = options
    this.osReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    this.bounds = this.computeRoomBounds()
    this.walk = new LockerWalkController({
      reducedMotion: this.still,
      onArriveLocker: (id) => {
        this.lockerViews?.setHover(null)
        this.options.onArriveLocker(id)
      },
    })
  }

  private get still(): boolean {
    return this.options.lessMotion || this.osReducedMotion.matches
  }

  private computeRoomBounds(): RoomBounds {
    const { P } = this.proj
    const corners = [
      P(0, LOCKER_RD, -16),
      P(LOCKER_RW, 0, -16),
      P(0, 0, LOCKER_WALL),
      P(LOCKER_RW, LOCKER_RD, -16),
      P(-0.25, LOCKER_RD, LOCKER_WALL),
      P(LOCKER_RW, -0.25, LOCKER_WALL),
    ]
    const xs = corners.map((c) => c[0])
    const ys = corners.map((c) => c[1])
    return {
      x0: Math.min(...xs) - 18,
      x1: Math.max(...xs) + 18,
      y0: Math.min(...ys) - 14,
      y1: Math.max(...ys) + 14,
    }
  }

  async start() {
    await Promise.race([fontsReady, new Promise((resolve) => setTimeout(resolve, 1200))])
    if (this.dead) return

    const open = async (antialias: boolean) => {
      const app = new Application()
      await app.init({
        resizeTo: this.host,
        antialias,
        background: 0x1a191c,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
        preference: 'webgl',
        preserveDrawingBuffer: true,
      })
      return app
    }

    let app: Application
    try {
      app = await open(true)
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 350))
      if (this.dead) return
      try {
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
    const canvas = app.canvas
    canvas.setAttribute('aria-label', 'Locker room. Tap the floor to walk or tap a locker to open Dress Up or Star Shop.')
    this.host.appendChild(canvas)
    app.stage.addChild(this.world)

    const layers = makeLayers(this.world)
    const scene = makeScene(this.proj, layers)
    this.scene = scene

    drawLockerFloor(scene)
    drawLockerWalls(scene)
    this.lockerViews = drawLockerUnit(scene, (id) => {
      if (this.inputEnabled) this.walkToLocker(id)
    })

    const marker = new Graphics()
    marker.visible = false
    layers.fx.addChild(marker)
    this.marker = marker

    this.rebuildActors()

    app.stage.eventMode = 'static'
    app.stage.hitArea = app.screen
    app.stage.on('pointertap', (e) => {
      if (!this.inputEnabled) return
      const wx = (e.global.x - this.world.x) / this.scale
      const wy = (e.global.y - this.world.y) / this.scale
      const floor = this.proj.toFloor(wx, wy)
      if (!insideLockerFloor(floor.x, floor.y)) return
      this.walkToFloor(floor.x, floor.y)
    })

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.fit())
      this.resizeObserver.observe(this.host)
    }

    this.fit()
    this.syncActorTransforms(0, this.still, false)
    sortDepth(scene.items, true)

    app.ticker.add((ticker) => this.frame(Math.min(MAX_DT, ticker.deltaMS / 1000)))
    document.addEventListener('visibilitychange', this.onVisibility)
    this.onVisibility()
  }

  private onVisibility = () => {
    const ticker = this.app?.ticker
    if (!ticker) return
    if (document.hidden) ticker.stop()
    else ticker.start()
  }

  fit() {
    const app = this.app
    if (!app) return
    app.resize()
    app.stage.hitArea = app.screen

    const W = Math.max(1, this.host.clientWidth)
    const H = Math.max(1, this.host.clientHeight)
    const bw = this.bounds.x1 - this.bounds.x0
    const bh = this.bounds.y1 - this.bounds.y0
    const cx = (this.bounds.x0 + this.bounds.x1) / 2
    const cy = (this.bounds.y0 + this.bounds.y1) / 2

    const isPortrait = H > W * 1.1
    const scaleX = (W * (isPortrait ? 0.96 : 0.94)) / bw
    const scaleY = (H * (isPortrait ? 0.66 : 0.86)) / bh
    this.scale = Math.max(0.18, Math.min(scaleX, scaleY))

    const yOffset = isPortrait ? 0 : H * 0.03
    this.world.scale.set(this.scale)
    this.world.position.set(W / 2 - cx * this.scale, H / 2 + yOffset - cy * this.scale)
  }

  setLessMotion(lessMotion: boolean) {
    this.options.lessMotion = lessMotion
    this.walk.reducedMotion = this.still
  }

  setInputEnabled(enabled: boolean) {
    this.inputEnabled = enabled
    if (!enabled) this.lockerViews?.setHover(null)
  }

  updateCast(cast: LockerCast) {
    this.cast = cast
    if (!this.scene) return
    this.rebuildActors()
    this.syncActorTransforms(0, this.still, false)
    sortDepth(this.scene.items, true)
  }

  hop() {
    if (this.still) return
    if (this.primaryActor) this.primaryActor.jump = this.primaryActor.jumpLen = 0.45
    if (this.buddyActor) this.buddyActor.jump = this.buddyActor.jumpLen = 0.45
  }

  walkToFloor(tx: number, ty: number) {
    if (this.dead) return
    this.walk.reducedMotion = this.still
    if (this.walk.tapFloor(tx, ty)) {
      this.paintMarker()
      if (this.still) {
        this.syncActorTransforms(0, true, false)
        if (this.scene) sortDepth(this.scene.items, true)
      }
    }
  }

  walkToLocker(id: LockerId) {
    if (this.dead) return
    this.walk.reducedMotion = this.still
    if (this.walk.tapLocker(id)) {
      this.paintMarker()
      if (this.still) {
        this.syncActorTransforms(0, true, false)
        if (this.scene) sortDepth(this.scene.items, true)
      }
    }
  }

  getState() {
    return {
      x: this.walk.pos.x,
      y: this.walk.pos.y,
      face: this.walk.face,
      walking: this.walk.walking,
      pendingLocker: this.walk.pendingLocker,
      activeChar: this.cast.activeChar,
    }
  }

  private paintMarker() {
    const marker = this.marker
    const m = this.walk.marker
    if (!marker) return
    if (!m.visible) {
      marker.visible = false
      return
    }
    marker.clear()
    const [rx, ry] = this.proj.floorEllipse(0.38)
    marker.ellipse(0, 0, rx, ry).stroke({ width: 2.5, color: OUTLINE, alpha: 0.78 })
    marker.ellipse(0, 0, rx * 0.65, ry * 0.65).stroke({ width: 2, color: 0xffd34d, alpha: 0.92 })
    marker.position.set(...this.proj.P(m.x, m.y))
    marker.alpha = m.isStatic ? 0.9 : 1
    marker.scale.set(1)
    marker.visible = true
  }

  private mkTex = (canvas: HTMLCanvasElement): Texture => {
    const tex = new Texture({ source: new ImageSource({ resource: canvas }) })
    this.textures.push(tex)
    return tex
  }

  private clearActors() {
    if (this.scene) {
      const items = this.scene.items
      if (this.actorItem) {
        const idx = items.indexOf(this.actorItem)
        if (idx >= 0) items.splice(idx, 1)
        this.actorItem.view.destroy({ children: true })
        this.actorItem = null
      }
      if (this.buddyItem) {
        const idx = items.indexOf(this.buddyItem)
        if (idx >= 0) items.splice(idx, 1)
        this.buddyItem.view.destroy({ children: true })
        this.buddyItem = null
      }
    }
    this.primaryActor = null
    this.buddyActor = null
    for (const tex of this.textures) tex.destroy(true)
    this.textures = []
  }

  private rebuildActors() {
    this.clearActors()
    const scene = this.scene
    if (!scene) return
    const { activeChar, kid, buddy } = this.cast
    const onTap = () => {
      if (!this.inputEnabled) return
      this.hop()
      this.options.onTapCharacter()
    }

    if (activeChar === 'buddy') {
      const actor = buildActor(buddy, BUDDY_HEIGHT, 24, 9, this.mkTex, onTap)
      actor.face = this.walk.face
      actor.turn = this.walk.face
      this.primaryActor = actor
      this.actorItem = scene.add(actor.view, this.walk.pos.x, this.walk.pos.y)
    } else if (activeChar === 'hero') {
      const actor = buildActor(kid, KID_HEIGHT, 22, 8, this.mkTex, onTap)
      actor.face = this.walk.face
      actor.turn = kid.limbs ? 1 : this.walk.face
      this.primaryActor = actor
      this.actorItem = scene.add(actor.view, this.walk.pos.x, this.walk.pos.y)
    } else {
      const kidActor = buildActor(kid, PAIR_KID_HEIGHT, 21, 8, this.mkTex, onTap)
      kidActor.face = this.walk.face
      kidActor.turn = kid.limbs ? 1 : this.walk.face
      this.primaryActor = kidActor
      this.actorItem = scene.add(kidActor.view, this.walk.pos.x, this.walk.pos.y)

      const petActor = buildActor(buddy, PAIR_BUDDY_HEIGHT, 18, 7, this.mkTex, onTap)
      petActor.face = this.walk.buddyFace
      petActor.turn = this.walk.buddyFace
      this.buddyActor = petActor
      this.buddyItem = scene.add(petActor.view, this.walk.buddyPos.x, this.walk.buddyPos.y)
    }
  }

  private frame(dt: number) {
    if (this.dead || !this.scene) return
    const still = this.still
    this.walk.reducedMotion = still
    const { moving } = this.walk.step(dt)

    this.syncActorTransforms(dt, still, moving)

    if (moving || this.buddyActor || (this.primaryActor?.jump ?? 0) > 0) {
      sortDepth(this.scene.items, true)
    }

    const marker = this.marker
    const m = this.walk.marker
    if (marker) {
      marker.visible = m.visible
      if (m.visible) {
        if (m.isStatic) {
          marker.alpha = 0.9
          marker.scale.set(1)
        } else {
          marker.alpha = Math.max(0, 1 - m.age / NORMAL_MARKER_LIFE_S)
          marker.scale.set(1 + m.age * 0.25)
        }
      }
    }
  }

  private syncActorTransforms(dt: number, still: boolean, moving: boolean) {
    if (this.primaryActor && this.actorItem) {
      this.primaryActor.face = this.walk.face
      this.updateFigure(this.primaryActor, this.walk.pos.x, this.walk.pos.y, moving, dt, still, !this.primaryActor.limbs)
      this.actorItem.x0 = this.actorItem.x1 = this.walk.pos.x
      this.actorItem.y0 = this.actorItem.y1 = this.walk.pos.y
    }
    if (this.buddyActor && this.buddyItem) {
      const buddyMoving =
        moving && Math.hypot(this.walk.pos.x - this.walk.buddyPos.x, this.walk.pos.y - this.walk.buddyPos.y) > 0.35
      this.buddyActor.face = this.walk.buddyFace
      this.updateFigure(this.buddyActor, this.walk.buddyPos.x, this.walk.buddyPos.y, buddyMoving, dt, still, true)
      this.buddyItem.x0 = this.buddyItem.x1 = this.walk.buddyPos.x
      this.buddyItem.y0 = this.buddyItem.y1 = this.walk.buddyPos.y
    }
  }

  private updateFigure(f: ActorFigure, x: number, y: number, moving: boolean, dt: number, still: boolean, canFlip: boolean) {
    const [X, Y] = this.proj.P(x, y)
    f.view.position.set(X, Y)

    if (!f.blinkOff) {
      if (f.blinkT < 0) {
        f.blinkIn -= dt
        if (f.blinkIn <= 0) f.blinkT = 0
      } else {
        f.blinkT += dt
        const shut = f.blinkT < 0.14
        if (f.blink) f.blink.visible = shut
        if (f.limbs?.blink) f.limbs.blink.visible = shut
        if (f.blinkT >= 0.14) {
          f.blinkT = -1
          if (f.blink) f.blink.visible = false
          if (f.limbs?.blink) f.limbs.blink.visible = false
          if (!f.blinkTwice && Math.random() < 0.25) {
            f.blinkTwice = true
            f.blinkIn = 0.08
          } else {
            f.blinkTwice = false
            f.blinkIn = 2.6 + Math.random() * 2.4
          }
        }
      }
    }

    let lift = 0
    let squash = 1
    let tilt = 0

    if (f.limbs) {
      const limbs = f.limbs
      f.phase += dt * (moving ? 10.5 : 2.2)
      const target = moving && !still ? 1 : 0
      limbs.walk += (target - limbs.walk) * Math.min(1, dt * 12)
      const w = limbs.walk
      const s = moving ? Math.sin(f.phase) : 0
      const liftPx = 0.085 * f.bodyPx
      const left = Math.max(0, s) * w
      const right = Math.max(0, -s) * w
      limbs.legLeft.y = limbs.legLeftY - left * liftPx
      limbs.legRight.y = limbs.legRightY - right * liftPx
      limbs.legLeft.angle = left * 6
      limbs.legRight.angle = -right * 6
      limbs.legLeft.scale.y = 1 - 0.12 * left
      limbs.legRight.scale.y = 1 - 0.12 * right
      limbs.armLeft.angle = -s * 22 * w
      limbs.armRight.angle = -s * 22 * w

      limbs.look += (f.face - limbs.look) * Math.min(1, dt * (still ? 60 : 8))
      const looking = limbs.look * (0.55 + 0.45 * w)
      limbs.head.x = limbs.headX + 0.045 * f.bodyPx * looking
      limbs.head.angle = 7 * looking
      const breath = still ? 0 : (0.5 + 0.5 * Math.sin(f.phase)) * (1 - w) * 0.01 * f.bodyPx
      limbs.head.y = limbs.headY - breath
      limbs.armLeft.y = limbs.armLeftY - breath * 0.8
      limbs.armRight.y = limbs.armRightY - breath * 0.8
      if (limbs.blink) {
        limbs.blink.position.copyFrom(limbs.head.position)
        limbs.blink.angle = limbs.head.angle
      }
      if (!still) {
        if (w > 0.01) {
          lift = Math.abs(Math.cos(f.phase)) * 2.5 * w
          tilt = s * 0.025 * w + f.face * 0.06 * w
        } else {
          squash = 1 + Math.sin(f.phase) * 0.016
        }
      }
    } else {
      f.phase += dt * (moving ? 11 : 2.2)
      if (!still) {
        if (moving) {
          const up = Math.abs(Math.sin(f.phase))
          lift = up * 7
          squash = 1 - (1 - up) * 0.05
          tilt = Math.sin(f.phase) * 0.04 + f.face * 0.07
        } else {
          squash = 1 + Math.sin(f.phase) * 0.012
        }
      }
    }

    if (f.jump > 0) {
      f.jump = Math.max(0, f.jump - dt)
      if (!still) lift += Math.sin((1 - f.jump / f.jumpLen) * Math.PI) * 18
    }

    const targetTurn = canFlip ? f.face : 1
    f.turn = still ? targetTurn : f.turn + (targetTurn - f.turn) * Math.min(1, dt * 16)
    f.rig.position.set(0, -lift)
    f.rig.rotation = tilt
    f.rig.scale.set(f.base * f.turn * Math.sqrt(2 - squash), f.base * squash)
  }

  destroy() {
    this.dead = true
    this.walk.cancelDestination()
    document.removeEventListener('visibilitychange', this.onVisibility)
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    this.clearActors()
    this.scene = null
    this.lockerViews = null
    const app = this.app
    if (!app) return
    this.app = null
    app.ticker.stop()
    app.destroy({ removeView: true }, { children: true })
  }
}
