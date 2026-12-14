/**
 * PixiJS angled 2D controller for the KIDDEX Locker room.
 * Coordinates:
 * - Multi-touch two-finger pinch zoom (canvas-only; HUD keeps its size; pinch never triggers taps/drags)
 * - Color-matched Dress Up & Star Shop lockers with open/closed doors & Names toggle
 * - Decorate mode: free floor placement, drag, turn, return to inventory, overlap checks
 * - Dynamic A* walking around open doors & solid furniture while keeping rugs walkable
 */
import { Application, Assets, Container, Graphics, ImageSource, Sprite, Texture, TilingSprite } from 'pixi.js'
import darkPatternUrl from '../../../assets/locker/dark-pattern.webp'
import notebookPatternUrl from '../../../assets/locker/notebook-pattern.webp'
import type { CharacterPicture } from '../characterTexture'
import { sortDepth, type DepthItem } from '../game/depth'
import { WALK_KEYS } from '../game/walkKeys'
import { makeProjection, type Projection } from '../game/projection'
import { OUTLINE, makeLayers, makeScene, type Scene } from '../game/scene'
import { addWings, flapWings, walkPose, type LimbArt, type LimbPiece, type LimbSprites } from '../game/walker'
import {
  drawFurnitureGraphic,
  drawLockerFloor,
  drawLockerUnit,
  drawLockerWalls,
  drawPlacementFootprint,
  furnitureHitPolygon,
  preloadFurnitureArt,
  type LockerViews,
  type WallLightViews,
} from './drawLockerRoom'
import {
  LockerLightingController,
  furnitureShadowCasters,
  isLampId,
  resolveLampSources,
  type ShadowCaster,
} from './lockerLighting'
import {
  FURNITURE_CATALOG,
  canPlaceFurniture,
  clampFurnitureCenter,
  findFitSpot,
  furnitureBounds,
  nextTurn,
  rotatedSize,
  snapCoord,
  solidFurnitureRects,
  type FurnitureId,
  type FurnitureTurn,
  type PlacedFurniture,
} from './lockerFurniture'
import {
  LOCKER_RD,
  LOCKER_RW,
  LOCKER_WALL,
  insideLockerFloor,
  type LockerDoorState,
  type LockerId,
  type LockerPoint,
} from './lockerRoom'
import { LockerWalkController, NORMAL_MARKER_LIFE_S } from './lockerWalker'
import { PinchZoomController } from './pinchZoom'

export type LockerActiveChar = 'buddy' | 'hero' | 'both' | 'sparky'

export interface LockerCast {
  activeChar: LockerActiveChar
  kid: CharacterPicture
  buddy: CharacterPicture
  happyKid?: CharacterPicture
  /** Sparky the dragon's picture (once earned). */
  sparky?: CharacterPicture
  /** "Together" shows Sparky instead of the first buddy (he is the one who follows the kid). */
  sparkyFollows?: boolean
}

export interface DecorateSnapshot {
  selectedId: FurnitureId | null
  placingId: FurnitureId | null
  placingTurn: FurnitureTurn
  placingValid: boolean
  invalidReason: string | null
}

export interface LockerGameOptions {
  lessMotion: boolean
  namesVisible: boolean
  lightsOn?: boolean
  initialPlaced: readonly PlacedFurniture[]
  onArriveLocker: (id: LockerId) => void
  onTapCharacter: () => void
  onLayoutChange?: (placed: PlacedFurniture[]) => void
  onDecorateChange?: (state: DecorateSnapshot) => void
  onFailed?: () => void
}

interface RoomBounds {
  x0: number
  y0: number
  x1: number
  y1: number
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
  jump: number
  jumpLen: number
  jumpPx: number
  blinkIn: number
  blinkT: number
  blinkTwice: boolean
  blinkOff: boolean
  /** A flyer (Sparky): hovers at one height above its shadow, never steps. Only his wings flap. */
  flyer?: boolean
  wings: { left: Sprite; right: Sprite } | null
  wingT: number
}

interface DragState {
  id: FurnitureId
  origin: PlacedFurniture
  grabOffsetX: number
  grabOffsetY: number
  startScreenX: number
  startScreenY: number
  active: boolean
  preview: PlacedFurniture
  valid: boolean
}

const MAX_DT = 0.05
const KID_HEIGHT = 124
const BUDDY_HEIGHT = 108
const PAIR_KID_HEIGHT = 120
const PAIR_BUDDY_HEIGHT = 88
const ACTOR_HALF = 0.22
const DRAG_START_PX = 6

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

  const wings = addWings(
    rig,
    picture.wings ? { wings: { left: pieceArt(picture.wings.left, mkTex), right: pieceArt(picture.wings.right, mkTex) } } : {},
    ox,
    oy,
  )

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
    jump: 0,
    jumpLen: 0.45,
    jumpPx: 24,
    blinkIn: 1.5 + Math.random() * 2.5,
    blinkT: -1,
    blinkTwice: false,
    blinkOff: false,
    wings,
    wingT: 0,
  }
}

export class LockerGame {
  private host: HTMLElement
  private cast: LockerCast
  private options: LockerGameOptions
  private walk: LockerWalkController
  private pinch = new PinchZoomController()

  private app: Application | null = null
  private bgTile: TilingSprite | null = null
  private dayPatternTex: Texture | null = null
  private nightPatternTex: Texture | null = null
  private lighting: LockerLightingController | null = null
  private world = new Container()
  private scene: Scene | null = null
  private proj: Projection = makeProjection('diag')
  private bounds: RoomBounds
  private wallViews: WallLightViews | null = null
  private lockerViews: LockerViews | null = null
  private resizeObserver: ResizeObserver | null = null
  private osReducedMotion: MediaQueryList

  private textures: Texture[] = []
  private primaryActor: ActorFigure | null = null
  private buddyActor: ActorFigure | null = null
  private actorItem: DepthItem | null = null
  private buddyItem: DepthItem | null = null

  private rugLayer = new Container()
  private furnitureViews = new Map<FurnitureId, { view: Container; depth: DepthItem | null }>()
  private previewContainer = new Container()
  private wallPreviewContainer = new Container()
  private ghostDepth: DepthItem | null = null

  private doors: LockerDoorState = { dressUp: true, starShop: true }
  private namesVisible: boolean
  private lightsOn: boolean
  private placed: PlacedFurniture[]
  private decorateMode = false
  private selectedId: FurnitureId | null = null
  private placingId: FurnitureId | null = null
  private placingTurn: FurnitureTurn = 0
  private placingValid = true
  private placingDrag = false
  private hoverPos: LockerPoint | null = null
  private invalidReason: string | null = null
  private drag: DragState | null = null

  private marker: Graphics | null = null
  private inputEnabled = true
  /** Walking keys held (W A S D, arrows), like the Classroom Lobby. */
  private keys = new Set<string>()
  private dead = false
  private baseScale = 1
  private effectiveScale = 1
  private insets = { top: 44, right: 0, bottom: 0, left: 0 }

  constructor(host: HTMLElement, cast: LockerCast, options: LockerGameOptions) {
    this.host = host
    this.cast = cast
    this.options = options
    this.namesVisible = options.namesVisible
    this.lightsOn = options.lightsOn !== false
    this.placed = options.initialPlaced.map((p) => ({ ...p }))
    this.osReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    this.bounds = this.computeRoomBounds()
    this.walk = new LockerWalkController({
      reducedMotion: this.still,
      solids: solidFurnitureRects(this.placed),
      doors: this.doors,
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
      P(0, 0, LOCKER_WALL + 28),
      P(LOCKER_RW, LOCKER_RD, -16),
      P(-0.25, LOCKER_RD, LOCKER_WALL),
      P(LOCKER_RW, -0.25, LOCKER_WALL),
    ]
    const xs = corners.map((c) => c[0])
    const ys = corners.map((c) => c[1])
    return {
      x0: Math.min(...xs) - 6,
      x1: Math.max(...xs) + 6,
      y0: Math.min(...ys) - 6,
      y1: Math.max(...ys) + 6,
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
        background: this.lightsOn ? 0xf6eddf : 0x202734,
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
    canvas.setAttribute(
      'aria-label',
      'Locker room. Walk with W, A, S, D or the arrow keys, or tap the floor. Tap a locker, or press E or Space next to it, to open Dress Up or Star Shop.',
    )
    this.host.appendChild(canvas)
    const bgTile = new TilingSprite({
      texture: Texture.EMPTY,
      width: Math.max(1, this.host.clientWidth),
      height: Math.max(1, this.host.clientHeight),
    })
    bgTile.eventMode = 'none'
    bgTile.tileScale.set(0.95)
    this.bgTile = bgTile
    app.stage.addChild(bgTile, this.world)
    void Promise.all([Assets.load<Texture>(notebookPatternUrl), Assets.load<Texture>(darkPatternUrl)]).then(
      ([dayTex, nightTex]) => {
        if (this.dead || this.bgTile !== bgTile) return
        this.dayPatternTex = dayTex
        this.nightPatternTex = nightTex
        bgTile.texture = this.lightsOn ? dayTex : nightTex
      },
    )

    const layers = makeLayers(this.world)
    const scene = makeScene(this.proj, layers)
    this.scene = scene

    const lighting = new LockerLightingController(this.proj, this.bounds)
    this.lighting = lighting

    drawLockerFloor(scene)
    layers.floor.addChild(this.rugLayer)
    layers.floor.addChild(lighting.shadowLayer)
    layers.floor.addChild(this.previewContainer)
    this.wallViews = drawLockerWalls(scene)
    this.lockerViews = drawLockerUnit(scene, {
      onToggleDoor: (id) => this.handleDoorToggle(id),
      onEnterLocker: (id) => this.handleLockerEnter(id),
    })
    this.lockerViews.setDoors(this.doors)
    this.lockerViews.setNamesVisible(this.namesVisible)
    this.lockerViews.setLabelsInteractive(!this.decorateMode)

    layers.fx.addChild(lighting.roomMask)
    layers.fx.addChild(lighting.lightmapSprite)
    layers.fx.addChild(lighting.glowLayer)
    const marker = new Graphics()
    marker.visible = false
    layers.fx.addChild(marker)
    this.marker = marker
    layers.fx.addChild(this.wallPreviewContainer)

    this.rebuildFurniture()
    this.rebuildActors()
    this.applyLightsState()
    void preloadFurnitureArt(this.placed.map((p) => p.id))

    // DOM Pointer Events for two-finger pinch zoom & reliable gesture gating
    canvas.addEventListener('pointerdown', this.onCanvasPointerDown, true)
    window.addEventListener('pointermove', this.onCanvasPointerMove, true)
    window.addEventListener('pointerup', this.onCanvasPointerUp, true)
    window.addEventListener('pointercancel', this.onCanvasPointerUp, true)

    app.stage.eventMode = 'static'
    app.stage.hitArea = app.screen
    app.stage.on('pointertap', (e) => {
      if (!this.inputEnabled || this.pinch.shouldSuppressTap) return
      if (this.decorateMode) {
        this.handleDecorateStageTap(e.global.x, e.global.y)
        return
      }
      const floor = this.screenToFloor(e.global.x, e.global.y)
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
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.clearKeys)
    this.onVisibility()
  }

  private canvasCoords(clientX: number, clientY: number): LockerPoint {
    const rect = this.app?.canvas.getBoundingClientRect()
    if (!rect) return { x: clientX, y: clientY }
    return { x: clientX - rect.left, y: clientY - rect.top }
  }

  private screenToFloor(sx: number, sy: number): LockerPoint {
    const wx = (sx - this.world.x) / this.effectiveScale
    const wy = (sy - this.world.y) / this.effectiveScale
    return this.proj.toFloor(wx, wy)
  }

  private onCanvasPointerDown = (e: PointerEvent) => {
    if (!this.inputEnabled) return
    const pt = this.canvasCoords(e.clientX, e.clientY)
    const { startedPinch } = this.pinch.onPointerDown(e.pointerId, pt.x, pt.y)
    if (startedPinch) {
      // Cancel any furniture drag or preview immediately when a 2nd finger lands
      this.cancelActiveDrag()
      return
    }

    // In Decorate mode, begin a potential drag directly if pressing on an already-placed item or active preview
    if (this.decorateMode && this.pinch.activeCount === 1) {
      if (this.placingId) {
        const raw = this.screenToFloor(pt.x, pt.y)
        if (raw.x >= -0.5 && raw.x <= LOCKER_RW + 0.5 && raw.y >= -0.5 && raw.y <= LOCKER_RD + 0.5) {
          this.placingDrag = true
        }
        return
      }
      const hitItem = this.findPlacedAtScreen(pt.x, pt.y)
      if (hitItem) {
        const zPx = (FURNITURE_CATALOG[hitItem.id].wallZ ?? 0) * this.effectiveScale
        const grabFloor = this.screenToFloor(pt.x, pt.y + zPx)
        this.placingId = null
        this.hoverPos = null
        this.selectedId = hitItem.id
        this.invalidReason = null
        this.drag = {
          id: hitItem.id,
          origin: { ...hitItem },
          grabOffsetX: hitItem.x - grabFloor.x,
          grabOffsetY: hitItem.y - grabFloor.y,
          startScreenX: pt.x,
          startScreenY: pt.y,
          active: false,
          preview: { ...hitItem },
          valid: true,
        }
        this.renderDecoratePreview()
        this.emitDecorateState()
      }
    }
  }

  private onCanvasPointerMove = (e: PointerEvent) => {
    if (!this.app) return
    const pt = this.canvasCoords(e.clientX, e.clientY)
    const W = Math.max(1, this.host.clientWidth)
    const H = Math.max(1, this.host.clientHeight)
    const { cameraChanged } = this.pinch.onPointerMove(
      e.pointerId,
      pt.x,
      pt.y,
      W / 2,
      H / 2,
      !this.drag && !this.placingDrag,
    )
    if (cameraChanged) {
      this.applyCamera()
      return
    }

    if (!this.decorateMode || !this.inputEnabled || this.pinch.isPinching) return

    if (this.drag) {
      const moved = Math.hypot(pt.x - this.drag.startScreenX, pt.y - this.drag.startScreenY)
      if (!this.drag.active && moved >= DRAG_START_PX) {
        this.drag.active = true
      }
      if (this.drag.active) {
        const snapped = this.snapTargetForScreen(
          this.drag.id,
          this.drag.origin.turn,
          pt.x,
          pt.y,
          this.drag.grabOffsetX,
          this.drag.grabOffsetY,
        )
        const next: PlacedFurniture = {
          id: this.drag.id,
          x: snapped.x,
          y: snapped.y,
          turn: this.drag.origin.turn,
        }
        const valid = canPlaceFurniture(next, this.placed, { companionPos: this.walk.pos, doors: this.doors })
        this.drag.preview = next
        this.drag.valid = valid
        this.invalidReason = valid
          ? null
          : FURNITURE_CATALOG[this.drag.id].placement === 'wall'
            ? 'Hang this piece along an open back wall'
            : 'Blocked by wall, locker, door, or path'
        this.rebuildFurniture()
        this.renderDecoratePreview()
        this.emitDecorateState()
      }
    } else if (this.placingId && (this.placingDrag || e.pointerType !== 'touch')) {
      const zPx = (FURNITURE_CATALOG[this.placingId].wallZ ?? 0) * this.effectiveScale
      const raw = this.screenToFloor(pt.x, pt.y + zPx)
      if (raw.x >= -0.4 && raw.x <= LOCKER_RW + 0.4 && raw.y >= -0.4 && raw.y <= LOCKER_RD + 0.4) {
        const snapped = this.snapTargetForScreen(this.placingId, this.placingTurn, pt.x, pt.y)
        this.hoverPos = snapped
        this.renderDecoratePreview()
        this.emitDecorateState()
      }
    }
  }

  private onCanvasPointerUp = (e: PointerEvent) => {
    const wasSuppressed = this.pinch.shouldSuppressTap
    const { endedAllPointers } = this.pinch.onPointerUp(e.pointerId)
    this.placingDrag = false

    if (this.drag) {
      const drag = this.drag
      this.drag = null
      if (drag.active && !wasSuppressed) {
        if (drag.valid) {
          this.commitItemPosition(drag.preview)
          this.invalidReason = null
        } else {
          this.invalidReason = 'Cannot place over walls, lockers, or solid furniture'
        }
      }
      this.rebuildFurniture()
      this.renderDecoratePreview()
      this.emitDecorateState()
    }

    if (endedAllPointers) {
      window.setTimeout(() => this.pinch.consumeTapSuppression(), 0)
    }
  }

  private cancelActiveDrag() {
    this.placingDrag = false
    if (this.drag) {
      this.drag = null
      this.invalidReason = null
      this.rebuildFurniture()
      this.renderDecoratePreview()
      this.emitDecorateState()
    }
  }

  private handleDoorToggle(id: LockerId) {
    if (!this.inputEnabled || this.decorateMode || this.pinch.shouldSuppressTap) return
    this.doors = { ...this.doors, [id]: !this.doors[id] }
    this.lockerViews?.setDoors(this.doors)
    this.walk.setObstacles(solidFurnitureRects(this.placed), this.doors)
    if (this.scene) sortDepth(this.scene.items, true)
  }

  private handleLockerEnter(id: LockerId) {
    if (!this.inputEnabled || this.decorateMode || this.pinch.shouldSuppressTap) return
    if (!this.doors[id]) {
      this.doors = { ...this.doors, [id]: true }
      this.lockerViews?.setDoors(this.doors)
      this.walk.setObstacles(solidFurnitureRects(this.placed), this.doors)
      if (this.scene) sortDepth(this.scene.items, true)
    }
    this.walkToLocker(id)
  }

  private snapTargetForScreen(
    id: FurnitureId,
    turn: FurnitureTurn,
    sx: number,
    sy: number,
    offsetX = 0,
    offsetY = 0,
  ): LockerPoint {
    const def = FURNITURE_CATALOG[id]
    const zPx = (def.wallZ ?? 0) * this.effectiveScale
    const raw = this.screenToFloor(sx, sy + zPx)
    const tx = raw.x + offsetX
    const ty = raw.y + offsetY
    if (def.placement === 'wall') {
      const { w, d } = rotatedSize(id, turn)
      if (tx <= 2.0 && tx <= ty) {
        return {
          x: snapCoord(Math.max(w / 2 + 0.1, Math.min(0.6, tx))),
          y: snapCoord(Math.max(d / 2 + 0.1, Math.min(LOCKER_RD - d / 2 - 0.1, ty))),
        }
      }
      if (ty <= 2.0) {
        return {
          x: snapCoord(Math.max(w / 2 + 0.1, Math.min(LOCKER_RW - w / 2 - 0.1, tx))),
          y: snapCoord(Math.max(d / 2 + 0.1, Math.min(0.6, ty))),
        }
      }
    }
    return clampFurnitureCenter(id, turn, tx, ty)
  }

  private handleDecorateStageTap(sx: number, sy: number) {
    if (!this.decorateMode) return
    if (this.placingId) {
      const snapped = this.snapTargetForScreen(this.placingId, this.placingTurn, sx, sy)
      if (!insideLockerFloor(snapped.x, snapped.y)) return
      const candidate: PlacedFurniture = {
        id: this.placingId,
        x: snapped.x,
        y: snapped.y,
        turn: this.placingTurn,
      }
      if (canPlaceFurniture(candidate, this.placed, { companionPos: this.walk.pos, doors: this.doors })) {
        this.placed = [...this.placed.filter((p) => p.id !== candidate.id), candidate]
        this.selectedId = candidate.id
        this.placingId = null
        this.hoverPos = null
        this.invalidReason = null
        this.syncFurnitureAndSave()
      } else {
        this.hoverPos = { x: candidate.x, y: candidate.y }
        this.invalidReason =
          FURNITURE_CATALOG[this.placingId].placement === 'wall'
            ? 'Hang this piece along an open back wall'
            : 'Cannot place over walls, lockers, doors, or path'
        this.renderDecoratePreview()
        this.emitDecorateState()
      }
      return
    }

    // Moving a selected already-placed item by tapping any open spot on the floor (or wall)!
    if (this.selectedId) {
      const current = this.placed.find((p) => p.id === this.selectedId)
      if (!current) {
        this.selectedId = null
        this.renderDecoratePreview()
        this.emitDecorateState()
        return
      }
      const snapped = this.snapTargetForScreen(current.id, current.turn, sx, sy)
      if (!insideLockerFloor(snapped.x, snapped.y)) return
      const candidate: PlacedFurniture = {
        id: current.id,
        x: snapped.x,
        y: snapped.y,
        turn: current.turn,
      }
      if (canPlaceFurniture(candidate, this.placed, { companionPos: this.walk.pos, doors: this.doors })) {
        this.invalidReason = null
        this.commitItemPosition(candidate)
      } else {
        this.invalidReason =
          FURNITURE_CATALOG[current.id].placement === 'wall'
            ? 'Hang this piece along an open back wall'
            : 'Cannot place over walls, lockers, doors, or path'
        this.renderDecoratePreview()
        this.emitDecorateState()
      }
    }
  }

  private findPlacedAtScreen(sx: number, sy: number): PlacedFurniture | null {
    const ordered = [
      ...this.placed.filter((p) => FURNITURE_CATALOG[p.id].kind === 'solid'),
      ...this.placed.filter((p) => FURNITURE_CATALOG[p.id].kind === 'rug'),
    ]
    for (const item of ordered) {
      const zBase = FURNITURE_CATALOG[item.id].wallZ ?? 0
      const probes = [
        this.screenToFloor(sx, sy + zBase * this.effectiveScale),
        this.screenToFloor(sx, sy + (zBase + 16) * this.effectiveScale),
      ]
      const b = furnitureBounds(item)
      const pad = 0.2
      for (const fl of probes) {
        if (fl.x >= b.x0 - pad && fl.x <= b.x1 + pad && fl.y >= b.y0 - pad && fl.y <= b.y1 + pad) {
          return item
        }
      }
    }
    return null
  }

  private commitItemPosition(next: PlacedFurniture) {
    this.placed = [...this.placed.filter((p) => p.id !== next.id), next]
    this.selectedId = next.id
    this.syncFurnitureAndSave()
  }

  private syncFurnitureAndSave() {
    this.walk.setObstacles(solidFurnitureRects(this.placed), this.doors)
    this.rebuildFurniture()
    this.syncActorTransforms(0, this.still, false)
    if (this.scene) sortDepth(this.scene.items, true)
    this.renderDecoratePreview()
    this.emitDecorateState()
    this.options.onLayoutChange?.(this.placed.map((p) => ({ ...p })))
  }

  private onVisibility = () => {
    const ticker = this.app?.ticker
    if (!ticker) return
    if (document.hidden) {
      this.keys.clear()
      ticker.stop()
    } else ticker.start()
  }

  // ---------- Keyboard (same keys as the Classroom Lobby) ----------

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const target = e.target instanceof HTMLElement ? e.target : null
    if (target?.closest('input, textarea, select, [contenteditable]')) return
    const key = e.key.toLowerCase()
    if (key in WALK_KEYS) {
      // Tracked even while Dress Up or a window is open, so walking goes on once it closes.
      this.keys.add(key)
      if (this.canWalkByKeys()) e.preventDefault()
      return
    }
    if (!this.canWalkByKeys() || e.repeat) return
    // Space on a focused button presses that button, as usual.
    const onButton = !!target?.closest('button, a, [role="button"]')
    if (key === 'e' || (key === ' ' && !onButton)) {
      const id = this.walk.nearLocker()
      if (!id) return
      e.preventDefault()
      this.handleLockerEnter(id)
    }
  }

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase())
  }

  private clearKeys = () => this.keys.clear()

  private canWalkByKeys() {
    return this.inputEnabled && !this.decorateMode && !this.dead
  }

  /** The walking keys as a direction on the floor: W walks straight up the screen. */
  private keyDirection(): LockerPoint | null {
    if (!this.canWalkByKeys()) return null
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
    if (!sx && !sy) return null
    return this.proj.floorDir(sx, sy)
  }

  setViewportInsets(next: { top?: number; right?: number; bottom?: number; left?: number }) {
    this.insets = {
      top: next.top ?? 0,
      right: next.right ?? 0,
      bottom: next.bottom ?? 0,
      left: next.left ?? 0,
    }
    this.fit()
  }

  fit() {
    const app = this.app
    if (!app) return
    app.resize()
    app.stage.hitArea = app.screen

    const W = Math.max(1, this.host.clientWidth)
    const H = Math.max(1, this.host.clientHeight)
    if (this.bgTile) {
      this.bgTile.width = W
      this.bgTile.height = H
    }
    const bw = this.bounds.x1 - this.bounds.x0
    const bh = this.bounds.y1 - this.bounds.y0

    const isPortrait = H > W * 1.1
    const availW = Math.max(140, W - this.insets.left - this.insets.right)
    const availH = Math.max(120, H - this.insets.top - this.insets.bottom)
    const scaleX = (availW * 0.97) / bw
    const scaleY = (availH * (isPortrait ? 0.9 : 0.96)) / bh
    this.baseScale = Math.max(0.16, Math.min(scaleX, scaleY))
    this.pinch.clampPan(W / 2, H / 2)
    this.applyCamera()
  }

  private applyCamera() {
    const W = Math.max(1, this.host.clientWidth)
    const H = Math.max(1, this.host.clientHeight)
    const cx = (this.bounds.x0 + this.bounds.x1) / 2
    const cy = (this.bounds.y0 + this.bounds.y1) / 2
    const availW = Math.max(140, W - this.insets.left - this.insets.right)
    const availH = Math.max(120, H - this.insets.top - this.insets.bottom)
    const centerX = this.insets.left + availW / 2
    const centerY = this.insets.top + availH / 2

    this.effectiveScale = this.baseScale * this.pinch.zoom
    this.world.scale.set(this.effectiveScale)
    this.world.position.set(
      centerX + this.pinch.panX - cx * this.effectiveScale,
      centerY + this.pinch.panY - cy * this.effectiveScale,
    )
  }

  setLessMotion(lessMotion: boolean) {
    this.options.lessMotion = lessMotion
    this.walk.reducedMotion = this.still
  }

  setNamesVisible(visible: boolean) {
    this.namesVisible = visible
    this.lockerViews?.setNamesVisible(visible)
  }

  setLightsOn(on: boolean) {
    this.lightsOn = on
    this.applyLightsState()
  }

  private applyLightsState() {
    if (this.app) {
      this.app.renderer.background.color = this.lightsOn ? 0xf6eddf : 0x202734
    }
    if (this.bgTile) {
      const nextTex = this.lightsOn ? this.dayPatternTex : this.nightPatternTex
      if (nextTex) this.bgTile.texture = nextTex
    }
    this.wallViews?.setLights(this.lightsOn)
    this.syncLighting()
  }

  private collectShadowCasters(
    draggedId?: FurnitureId | null,
    preview?: { item: PlacedFurniture; alpha?: number } | null,
  ): ShadowCaster[] {
    const casters: ShadowCaster[] = []
    if (this.primaryActor) {
      casters.push({
        id: '__primary__',
        x: this.walk.pos.x,
        y: this.walk.pos.y,
        radius: this.cast.activeChar === 'buddy' || this.cast.activeChar === 'sparky' ? 0.42 : 0.38,
        heightPx: this.cast.activeChar === 'buddy' || this.cast.activeChar === 'sparky' ? BUDDY_HEIGHT : this.cast.activeChar === 'hero' ? KID_HEIGHT : PAIR_KID_HEIGHT,
      })
    }
    if (this.buddyActor) {
      casters.push({
        id: '__buddy__',
        x: this.walk.buddyPos.x,
        y: this.walk.buddyPos.y,
        radius: 0.34,
        heightPx: PAIR_BUDDY_HEIGHT,
      })
    }
    casters.push(...furnitureShadowCasters(this.placed, draggedId, preview))
    return casters
  }

  private syncLighting(
    previewLamp?: { item: PlacedFurniture; valid: boolean; alpha?: number } | null,
    draggedId?: FurnitureId | null,
    previewShadow?: { item: PlacedFurniture; alpha?: number } | null,
  ) {
    if (!this.lighting) return
    const lamps = resolveLampSources(this.placed, previewLamp)
    this.lighting.setSceneLights(this.lightsOn, lamps)
    this.lighting.updateShadows(this.collectShadowCasters(draggedId, previewShadow))
  }

  private updateDynamicShadowsOnly() {
    if (!this.lighting) return
    this.lighting.updateShadows(this.collectShadowCasters())
  }

  setInputEnabled(enabled: boolean) {
    this.inputEnabled = enabled
    if (!enabled) {
      this.lockerViews?.setHover(null)
      this.cancelActiveDrag()
    }
  }

  setDecorateMode(enabled: boolean) {
    this.decorateMode = enabled
    this.lockerViews?.setLabelsInteractive(!enabled)
    if (!enabled) {
      this.selectedId = null
      this.placingId = null
      this.hoverPos = null
      this.invalidReason = null
      this.drag = null
    } else {
      this.walk.cancelDestination()
    }
    this.rebuildFurniture()
    this.renderDecoratePreview()
    this.emitDecorateState()
  }

  startPlacingItem(id: FurnitureId | null) {
    this.placingId = id
    this.placingTurn = 0
    this.selectedId = null
    if (id) void preloadFurnitureArt([id])
    this.hoverPos = id
      ? findFitSpot(id, 0, this.placed) ??
        (FURNITURE_CATALOG[id].placement === 'wall' ? { x: 0.45, y: 4.2 } : { x: 5.0, y: 5.0 })
      : null
    this.invalidReason = null
    this.renderDecoratePreview()
    this.emitDecorateState()
  }

  confirmPlacement() {
    if (!this.decorateMode || !this.placingId || !this.hoverPos) return
    const candidate: PlacedFurniture = {
      id: this.placingId,
      x: snapCoord(this.hoverPos.x),
      y: snapCoord(this.hoverPos.y),
      turn: this.placingTurn,
    }
    if (canPlaceFurniture(candidate, this.placed, { companionPos: this.walk.pos, doors: this.doors })) {
      this.placed = [...this.placed.filter((p) => p.id !== candidate.id), candidate]
      this.selectedId = candidate.id
      this.placingId = null
      this.hoverPos = null
      this.invalidReason = null
      this.syncFurnitureAndSave()
    } else {
      this.invalidReason = 'Cannot place over walls, lockers, doors, or path'
      this.renderDecoratePreview()
      this.emitDecorateState()
    }
  }

  selectPlacedItem(id: FurnitureId | null) {
    this.placingId = null
    this.hoverPos = null
    this.selectedId = id
    this.invalidReason = null
    this.renderDecoratePreview()
    this.emitDecorateState()
  }

  cancelSelectionOrPlacement() {
    this.placingId = null
    this.hoverPos = null
    this.selectedId = null
    this.invalidReason = null
    this.cancelActiveDrag()
    this.renderDecoratePreview()
    this.emitDecorateState()
  }

  rotateActiveItem() {
    if (this.placingId) {
      this.placingTurn = nextTurn(this.placingTurn)
      if (this.hoverPos) {
        this.hoverPos = clampFurnitureCenter(this.placingId, this.placingTurn, this.hoverPos.x, this.hoverPos.y)
      }
      this.invalidReason = null
      this.renderDecoratePreview()
      this.emitDecorateState()
      return
    }
    if (!this.selectedId) return
    const existing = this.placed.find((p) => p.id === this.selectedId)
    if (!existing) return
    const nextT = nextTurn(existing.turn)
    const direct: PlacedFurniture = { ...existing, turn: nextT }
    const guard = { companionPos: this.walk.pos, doors: this.doors }
    if (canPlaceFurniture(direct, this.placed, guard)) {
      this.invalidReason = null
      this.commitItemPosition(direct)
      return
    }
    // Try tiny wall nudge so rectangular shelves near walls can rotate cleanly
    for (const [dx, dy] of [
      [0.25, 0],
      [-0.25, 0],
      [0, 0.25],
      [0, -0.25],
      [0.5, 0],
      [-0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ]) {
      const nudged: PlacedFurniture = { ...direct, x: snapCoord(direct.x + dx), y: snapCoord(direct.y + dy) }
      if (canPlaceFurniture(nudged, this.placed, guard)) {
        this.invalidReason = null
        this.commitItemPosition(nudged)
        return
      }
    }
    this.invalidReason = 'No room to turn here — move away from wall or furniture'
    this.emitDecorateState()
  }

  removeSelectedItem() {
    if (!this.selectedId) return
    const removed = this.selectedId
    this.placed = this.placed.filter((p) => p.id !== removed)
    this.selectedId = null
    this.invalidReason = null
    this.syncFurnitureAndSave()
  }

  setLayout(placed: readonly PlacedFurniture[]) {
    this.placed = placed.map((p) => ({ ...p }))
    this.walk.setObstacles(solidFurnitureRects(this.placed), this.doors)
    this.rebuildFurniture()
    this.syncActorTransforms(0, this.still, false)
    if (this.scene) sortDepth(this.scene.items, true)
    this.renderDecoratePreview()
  }

  private emitDecorateState() {
    this.options.onDecorateChange?.({
      selectedId: this.selectedId,
      placingId: this.placingId,
      placingTurn: this.placingTurn,
      placingValid: this.placingValid,
      invalidReason: this.invalidReason,
    })
  }

  updateCast(cast: LockerCast) {
    this.cast = cast
    if (!this.scene) return
    this.rebuildActors()
    this.syncActorTransforms(0, this.still, false)
    sortDepth(this.scene.items, true)
    this.updateDynamicShadowsOnly()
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
        this.updateDynamicShadowsOnly()
      }
    }
  }

  walkToLocker(id: LockerId) {
    if (this.dead) return
    this.walk.reducedMotion = this.still
    if (!this.doors[id]) {
      this.doors = { ...this.doors, [id]: true }
      this.lockerViews?.setDoors(this.doors)
      this.walk.setObstacles(solidFurnitureRects(this.placed), this.doors)
    }
    if (this.walk.tapLocker(id)) {
      this.paintMarker()
      if (this.still) {
        this.syncActorTransforms(0, true, false)
        if (this.scene) sortDepth(this.scene.items, true)
        this.updateDynamicShadowsOnly()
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
      zoom: this.pinch.zoom,
      doors: { ...this.doors },
      namesVisible: this.namesVisible,
      lightsOn: this.lightsOn,
      placed: this.placed.map((p) => ({ ...p })),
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

  private rebuildFurniture() {
    const scene = this.scene
    if (!scene) return

    for (const entry of this.furnitureViews.values()) {
      if (entry.depth) {
        const idx = scene.items.indexOf(entry.depth)
        if (idx >= 0) scene.items.splice(idx, 1)
      }
      entry.view.destroy({ children: true })
    }
    this.furnitureViews.clear()
    this.rugLayer.removeChildren()

    for (const item of this.placed) {
      const def = FURNITURE_CATALOG[item.id]
      const isDragged = this.drag?.active && this.drag.id === item.id
      const view = drawFurnitureGraphic(this.proj, item, { alpha: isDragged ? 0.32 : 1 })

      if (this.decorateMode) {
        view.hitArea = furnitureHitPolygon(this.proj, item)
        view.eventMode = 'static'
        view.cursor = 'grab'
        view.on('pointertap', (e) => {
          if (!this.decorateMode || this.pinch.shouldSuppressTap) return
          e.stopPropagation()
          this.placingId = null
          this.hoverPos = null
          this.selectedId = item.id
          this.invalidReason = null
          this.renderDecoratePreview()
          this.emitDecorateState()
        })
      }

      if (def.kind === 'rug') {
        this.rugLayer.addChild(view)
        this.furnitureViews.set(item.id, { view, depth: null })
      } else {
        const b = furnitureBounds(item)
        const depth = scene.add(view, b.x0, b.y0, b.x1, b.y1)
        this.furnitureViews.set(item.id, { view, depth })
      }
    }
    this.syncLighting()
  }

  private renderDecoratePreview() {
    this.previewContainer.removeChildren()
    this.wallPreviewContainer.removeChildren()
    if (this.ghostDepth && this.scene) {
      const idx = this.scene.items.indexOf(this.ghostDepth)
      if (idx >= 0) this.scene.items.splice(idx, 1)
      this.ghostDepth.view.destroy({ children: true })
      this.ghostDepth = null
    }
    if (!this.decorateMode) {
      this.placingValid = true
      this.syncLighting()
      return
    }

    const floorG = new Graphics()
    const wallG = new Graphics()
    this.previewContainer.addChild(floorG)
    this.wallPreviewContainer.addChild(wallG)

    const renderGhost = (item: PlacedFurniture, kind: 'valid' | 'invalid', alpha: number, draggedId?: FurnitureId) => {
      const def = FURNITURE_CATALOG[item.id]
      const wallZ = def.wallZ ?? 0
      const b = furnitureBounds(item)
      drawPlacementFootprint(wallZ > 0 ? wallG : floorG, this.proj, b, kind, wallZ)
      const ghost = drawFurnitureGraphic(this.proj, item, { alpha })
      if (def.kind === 'rug') {
        this.previewContainer.addChild(ghost)
      } else if (this.scene) {
        this.ghostDepth = this.scene.add(ghost, b.x0, b.y0, b.x1, b.y1)
        sortDepth(this.scene.items, true)
      }
      const valid = kind === 'valid'
      const previewLamp = isLampId(item.id) ? { item, valid, alpha } : null
      this.syncLighting(previewLamp, draggedId ?? null, { item, alpha })
    }

    if (this.drag?.active) {
      const { preview, valid, id } = this.drag
      this.placingValid = valid
      renderGhost(preview, valid ? 'valid' : 'invalid', 0.72, id)
      return
    }

    if (this.placingId && this.hoverPos) {
      const candidate: PlacedFurniture = {
        id: this.placingId,
        x: this.hoverPos.x,
        y: this.hoverPos.y,
        turn: this.placingTurn,
      }
      const valid = canPlaceFurniture(candidate, this.placed, { companionPos: this.walk.pos, doors: this.doors })
      this.placingValid = valid
      renderGhost(candidate, valid ? 'valid' : 'invalid', 0.7)
      return
    }

    this.placingValid = true
    if (this.selectedId) {
      const item = this.placed.find((p) => p.id === this.selectedId)
      if (item) {
        const wallZ = FURNITURE_CATALOG[item.id].wallZ ?? 0
        drawPlacementFootprint(wallZ > 0 ? wallG : floorG, this.proj, furnitureBounds(item), 'selected', wallZ)
      }
    }
    this.syncLighting()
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
      if (!this.inputEnabled || this.decorateMode || this.pinch.shouldSuppressTap) return
      this.hop()
      this.options.onTapCharacter()
    }

    const sparky = this.cast.sparky
    if (activeChar === 'buddy' || activeChar === 'sparky') {
      const actor = buildActor(activeChar === 'sparky' && sparky ? sparky : buddy, BUDDY_HEIGHT, 32, 12, this.mkTex, onTap)
      actor.flyer = activeChar === 'sparky' && !!sparky
      actor.face = this.walk.face
      this.primaryActor = actor
      this.actorItem = scene.add(
        actor.view,
        this.walk.pos.x - ACTOR_HALF,
        this.walk.pos.y - ACTOR_HALF,
        this.walk.pos.x + ACTOR_HALF,
        this.walk.pos.y + ACTOR_HALF,
      )
    } else if (activeChar === 'hero') {
      const actor = buildActor(kid, KID_HEIGHT, 30, 11, this.mkTex, onTap)
      actor.face = this.walk.face
      this.primaryActor = actor
      this.actorItem = scene.add(
        actor.view,
        this.walk.pos.x - ACTOR_HALF,
        this.walk.pos.y - ACTOR_HALF,
        this.walk.pos.x + ACTOR_HALF,
        this.walk.pos.y + ACTOR_HALF,
      )
    } else {
      const kidActor = buildActor(kid, PAIR_KID_HEIGHT, 29, 10.5, this.mkTex, onTap)
      kidActor.face = this.walk.face
      this.primaryActor = kidActor
      this.actorItem = scene.add(
        kidActor.view,
        this.walk.pos.x - ACTOR_HALF,
        this.walk.pos.y - ACTOR_HALF,
        this.walk.pos.x + ACTOR_HALF,
        this.walk.pos.y + ACTOR_HALF,
      )

      const flies = !!(this.cast.sparkyFollows && sparky)
      const petActor = buildActor(flies && sparky ? sparky : buddy, PAIR_BUDDY_HEIGHT, 25, 9.5, this.mkTex, onTap)
      petActor.flyer = flies
      petActor.face = this.walk.buddyFace
      this.buddyActor = petActor
      this.buddyItem = scene.add(
        petActor.view,
        this.walk.buddyPos.x - ACTOR_HALF,
        this.walk.buddyPos.y - ACTOR_HALF,
        this.walk.buddyPos.x + ACTOR_HALF,
        this.walk.buddyPos.y + ACTOR_HALF,
      )
    }
  }

  private frame(dt: number) {
    if (this.dead || !this.scene) return
    const still = this.still
    this.walk.reducedMotion = still
    const { moving } = this.walk.step(dt, this.keyDirection())

    this.syncActorTransforms(dt, still, moving)

    if (moving || this.buddyActor || (this.primaryActor?.jump ?? 0) > 0) {
      sortDepth(this.scene.items, true)
    }
    if (moving) {
      this.updateDynamicShadowsOnly()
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
      this.updateFigure(this.primaryActor, this.walk.pos.x, this.walk.pos.y, moving, dt, still)
      this.actorItem.x0 = this.walk.pos.x - ACTOR_HALF
      this.actorItem.x1 = this.walk.pos.x + ACTOR_HALF
      this.actorItem.y0 = this.walk.pos.y - ACTOR_HALF
      this.actorItem.y1 = this.walk.pos.y + ACTOR_HALF
    }
    if (this.buddyActor && this.buddyItem) {
      const buddyMoving =
        moving && Math.hypot(this.walk.pos.x - this.walk.buddyPos.x, this.walk.pos.y - this.walk.buddyPos.y) > 0.35
      this.buddyActor.face = this.walk.buddyFace
      this.updateFigure(this.buddyActor, this.walk.buddyPos.x, this.walk.buddyPos.y, buddyMoving, dt, still)
      this.buddyItem.x0 = this.walk.buddyPos.x - ACTOR_HALF
      this.buddyItem.x1 = this.walk.buddyPos.x + ACTOR_HALF
      this.buddyItem.y0 = this.walk.buddyPos.y - ACTOR_HALF
      this.buddyItem.y1 = this.walk.buddyPos.y + ACTOR_HALF
    }
  }

  private updateFigure(f: ActorFigure, x: number, y: number, moving: boolean, dt: number, still: boolean) {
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

    // The same walk as the Classroom Lobby (game/walker.ts): the kid steps and swings their arms,
    // the head looks where they go, the buddy bobs and leans. Nobody flips.
    const { lift, squash, tilt } = walkPose(f, f.bodyPx, moving, dt, still)
    f.wingT += still ? 0 : dt
    flapWings(f.wings, f.wingT, still)
    if (f.flyer) {
      // Sparky hovers at one height: no bob (only his wings move).
      const h = f.bodyPx * f.base
      f.rig.position.set(0, -h * 0.26)
      f.rig.rotation = tilt * 0.6
      f.rig.scale.set(f.base, f.base)
      f.shadow.scale.set(0.8)
      f.shadow.alpha = 0.75
      return
    }
    f.rig.position.set(0, -lift)
    f.rig.rotation = tilt
    f.rig.scale.set(f.base * Math.sqrt(2 - squash), f.base * squash)
  }

  destroy() {
    this.dead = true
    this.walk.cancelDestination()
    document.removeEventListener('visibilitychange', this.onVisibility)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('blur', this.clearKeys)
    this.keys.clear()
    window.removeEventListener('pointermove', this.onCanvasPointerMove, true)
    window.removeEventListener('pointerup', this.onCanvasPointerUp, true)
    window.removeEventListener('pointercancel', this.onCanvasPointerUp, true)
    if (this.app) {
      this.app.canvas.removeEventListener('pointerdown', this.onCanvasPointerDown, true)
    }
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    this.clearActors()
    this.lighting?.destroy()
    this.lighting = null
    this.scene = null
    this.bgTile = null
    this.dayPatternTex = null
    this.nightPatternTex = null
    this.wallViews = null
    this.lockerViews = null
    const app = this.app
    if (!app) return
    this.app = null
    app.ticker.stop()
    app.destroy({ removeView: true }, { children: true })
  }
}
