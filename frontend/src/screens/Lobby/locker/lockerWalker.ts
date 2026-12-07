/**
 * Pure walkable-room state machine for Locker:
 * starts centered on the floor, walks around solid furniture & open doors
 * while keeping rugs walkable, turns companion facing screen direction of
 * travel, routes to front of tapped lockers then opens once, reroutes
 * mid-walk, and handles reduced motion with a static destination cue.
 */
import { findLockerPath, nearestWalkableLockerPoint } from './lockerPathfind'
import {
  LOCKER_RD,
  LOCKER_START,
  LOCKER_TARGETS,
  insideLockerFloor,
  isLockerFree,
  type LockerDoorState,
  type LockerId,
  type LockerPoint,
  type LockerRect,
} from './lockerRoom'

export const LOCKER_WALK_SPEED = 3.55
export const REDUCED_LOCKER_CUE_S = 0.18
export const NORMAL_MARKER_LIFE_S = 1.25
export const REDUCED_MARKER_LIFE_S = 0.6

export interface WalkMarker {
  x: number
  y: number
  isStatic: boolean
  age: number
  visible: boolean
}

export interface LockerWalkCallbacks {
  onArriveLocker: (id: LockerId) => void
}

const diagScreenDx = (dx: number, dy: number) => dx - dy

export class LockerWalkController {
  pos: LockerPoint = { x: LOCKER_START.x, y: LOCKER_START.y }
  buddyPos: LockerPoint = { x: LOCKER_START.x - 0.52, y: LOCKER_START.y + 0.32 }
  face: 1 | -1 = 1
  buddyFace: 1 | -1 = 1
  path: LockerPoint[] = []
  trail: LockerPoint[] = []
  pendingLocker: LockerId | null = null
  pendingCueLeft = 0
  reducedMotion: boolean
  solids: LockerRect[] = []
  doors: LockerDoorState = { dressUp: true, starShop: true }
  marker: WalkMarker = { x: LOCKER_START.x, y: LOCKER_START.y, isStatic: false, age: 0, visible: false }

  private onArriveLocker: (id: LockerId) => void

  constructor(
    options: LockerWalkCallbacks & {
      reducedMotion?: boolean
      solids?: readonly LockerRect[]
      doors?: LockerDoorState
    },
  ) {
    this.onArriveLocker = options.onArriveLocker
    this.reducedMotion = options.reducedMotion === true
    if (options.solids) this.solids = [...options.solids]
    if (options.doors) this.doors = { ...options.doors }
    this.trail = [
      { x: this.buddyPos.x, y: this.buddyPos.y },
      { x: this.pos.x, y: this.pos.y },
    ]
  }

  get walking(): boolean {
    return this.path.length > 0
  }

  /** Updates dynamic solid furniture & open door obstacles without resetting position unless trapped. */
  setObstacles(solids: readonly LockerRect[], doors: LockerDoorState) {
    this.solids = [...solids]
    this.doors = { ...doors }
    if (!isLockerFree(this.pos.x, this.pos.y, this.solids, this.doors)) {
      const safe = nearestWalkableLockerPoint(this.pos.x, this.pos.y, this.solids, this.doors)
      if (safe) {
        this.placeImmediate(safe.x, safe.y)
      }
    }
    if (this.path.length > 0) {
      const dest = this.path[this.path.length - 1]
      const updated = findLockerPath(this.pos.x, this.pos.y, dest.x, dest.y, this.solids, this.doors)
      this.path = updated ?? []
    }
  }

  cancelDestination() {
    this.path = []
    this.pendingLocker = null
    this.pendingCueLeft = 0
  }

  /** Tapping anywhere on the wooden floor starts a new walk (and cancels any pending locker). */
  tapFloor(tx: number, ty: number): boolean {
    if (!insideLockerFloor(tx, ty)) return false
    this.cancelDestination()

    const route = findLockerPath(this.pos.x, this.pos.y, tx, ty, this.solids, this.doors)
    if (!route || route.length === 0) return false

    const dest = route[route.length - 1]
    const sdx = diagScreenDx(dest.x - this.pos.x, dest.y - this.pos.y)
    if (Math.abs(sdx) > 0.02) {
      this.face = sdx >= 0 ? 1 : -1
      this.buddyFace = this.face
    }

    if (this.reducedMotion) {
      this.placeImmediate(dest.x, dest.y)
      this.setMarker(dest.x, dest.y, true)
      return true
    }

    this.path = route
    this.setMarker(dest.x, dest.y, false)
    return true
  }

  /** Tapping a locker routes to the clear floor spot in front of it, then opens once on arrival. */
  tapLocker(id: LockerId): boolean {
    this.cancelDestination()
    const target = LOCKER_TARGETS[id].spot
    const alreadyHere = Math.hypot(this.pos.x - target.x, this.pos.y - target.y) < 0.14

    if (alreadyHere) {
      this.pendingLocker = id
      this.setMarker(target.x, target.y, this.reducedMotion)
      if (this.reducedMotion) {
        this.pendingCueLeft = REDUCED_LOCKER_CUE_S
      } else {
        this.finishLockerArrival()
      }
      return true
    }

    const route = findLockerPath(this.pos.x, this.pos.y, target.x, target.y, this.solids, this.doors)
    if (!route || route.length === 0) {
      this.onArriveLocker(id)
      return true
    }

    const sdx = diagScreenDx(target.x - this.pos.x, target.y - this.pos.y)
    if (Math.abs(sdx) > 0.02) {
      this.face = sdx >= 0 ? 1 : -1
      this.buddyFace = this.face
    }

    this.pendingLocker = id
    this.setMarker(target.x, target.y, this.reducedMotion)

    if (this.reducedMotion) {
      this.placeImmediate(target.x, target.y)
      this.pendingCueLeft = REDUCED_LOCKER_CUE_S
      return true
    }

    this.path = route
    return true
  }

  /**
   * Walking keys (W A S D, arrows), like the Classroom Lobby: `keyDir` is a direction on the
   * floor (length 1). Cancels any tapped walk; each axis moves on its own so the kid slides
   * along walls and furniture. Returns true if the kid moved.
   */
  steer(keyDir: LockerPoint, dt: number): boolean {
    this.cancelDestination()
    this.marker.visible = false
    const step = LOCKER_WALK_SPEED * dt
    const startX = this.pos.x
    const startY = this.pos.y
    const nx = this.pos.x + keyDir.x * step
    if (isLockerFree(nx, this.pos.y, this.solids, this.doors)) this.pos.x = nx
    const ny = this.pos.y + keyDir.y * step
    if (isLockerFree(this.pos.x, ny, this.solids, this.doors)) this.pos.y = ny
    const dx = this.pos.x - startX
    const dy = this.pos.y - startY
    if (Math.hypot(dx, dy) < 1e-6) return false
    const sdx = diagScreenDx(dx, dy)
    if (Math.abs(sdx) > 1e-4) this.face = sdx >= 0 ? 1 : -1
    this.pushTrail(this.pos.x, this.pos.y)
    return true
  }

  /** The locker whose front spot the kid stands near (for E / Space), or null. */
  nearLocker(): LockerId | null {
    let best: LockerId | null = null
    let bestD = 0.75
    for (const id of Object.keys(LOCKER_TARGETS) as LockerId[]) {
      const spot = LOCKER_TARGETS[id].spot
      const d = Math.hypot(this.pos.x - spot.x, this.pos.y - spot.y)
      if (d < bestD) {
        best = id
        bestD = d
      }
    }
    return best
  }

  /** Advances walking, trailing buddy, destination marker, and locker arrival triggers. `keyDir`: walking keys held. */
  step(dt: number, keyDir: LockerPoint | null = null): { moving: boolean } {
    let moving = keyDir ? this.steer(keyDir, dt) : false

    if (this.pendingCueLeft > 0) {
      this.pendingCueLeft = Math.max(0, this.pendingCueLeft - dt)
      if (this.pendingCueLeft === 0 && this.pendingLocker) {
        this.finishLockerArrival()
      }
    }

    if (this.path.length > 0) {
      let remaining = LOCKER_WALK_SPEED * dt
      while (remaining > 0 && this.path.length > 0) {
        const next = this.path[0]
        const dx = next.x - this.pos.x
        const dy = next.y - this.pos.y
        const d = Math.hypot(dx, dy)
        const sdx = diagScreenDx(dx, dy)
        if (Math.abs(sdx) > 0.015) this.face = sdx >= 0 ? 1 : -1

        if (d <= remaining) {
          this.pos.x = next.x
          this.pos.y = next.y
          this.pushTrail(next.x, next.y)
          remaining -= d
          this.path.shift()
        } else {
          this.pos.x += (dx / d) * remaining
          this.pos.y += (dy / d) * remaining
          this.pushTrail(this.pos.x, this.pos.y)
          remaining = 0
        }
      }
      moving = true

      if (this.path.length === 0 && this.pendingLocker) {
        this.finishLockerArrival()
      }
    }

    // Trailing buddy when showing both
    const followTarget = this.trailAt(0.75)
    const bdx = followTarget.x - this.buddyPos.x
    const bdy = followTarget.y - this.buddyPos.y
    const bdist = Math.hypot(bdx, bdy)
    if (bdist > 0.03) {
      if (this.reducedMotion) {
        this.buddyPos.x = followTarget.x
        this.buddyPos.y = followTarget.y
        this.buddyFace = this.face
      } else {
        const move = Math.min(bdist, LOCKER_WALK_SPEED * 1.08 * dt)
        this.buddyPos.x += (bdx / bdist) * move
        this.buddyPos.y += (bdy / bdist) * move
        const bsdx = diagScreenDx(bdx, bdy)
        if (Math.abs(bsdx) > 0.015) this.buddyFace = bsdx >= 0 ? 1 : -1
      }
    } else {
      this.buddyFace = this.face
    }

    if (this.marker.visible) {
      this.marker.age += dt
      const maxLife = this.marker.isStatic ? REDUCED_MARKER_LIFE_S : NORMAL_MARKER_LIFE_S
      if (this.marker.isStatic) {
        if (this.marker.age >= maxLife && !this.pendingLocker) {
          this.marker.visible = false
        }
      } else if (this.marker.age >= maxLife || (!moving && this.marker.age > 0.28)) {
        this.marker.visible = false
      }
    }

    return { moving }
  }

  private placeImmediate(x: number, y: number) {
    this.pos = { x, y }
    this.buddyPos = {
      x: Math.max(0.5, x - 0.52),
      y: Math.min(LOCKER_RD - 0.5, y + 0.32),
    }
    this.trail = [
      { x: this.buddyPos.x, y: this.buddyPos.y },
      { x, y },
    ]
  }

  private setMarker(x: number, y: number, isStatic: boolean) {
    this.marker = { x, y, isStatic, age: 0, visible: true }
  }

  private finishLockerArrival() {
    const arrived = this.pendingLocker
    this.pendingLocker = null
    this.pendingCueLeft = 0
    this.marker.visible = false
    if (arrived) this.onArriveLocker(arrived)
  }

  private pushTrail(x: number, y: number) {
    const last = this.trail[this.trail.length - 1]
    if (!last || Math.hypot(x - last.x, y - last.y) > 0.08) {
      this.trail.push({ x, y })
      if (this.trail.length > 48) this.trail.shift()
    }
  }

  private trailAt(backDist: number): LockerPoint {
    let acc = 0
    for (let i = this.trail.length - 1; i > 0; i--) {
      const a = this.trail[i]
      const b = this.trail[i - 1]
      const seg = Math.hypot(a.x - b.x, a.y - b.y)
      if (acc + seg >= backDist && seg > 1e-4) {
        const t = (backDist - acc) / seg
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
      }
      acc += seg
    }
    return this.trail[0] ?? { x: this.pos.x - 0.5, y: this.pos.y + 0.3 }
  }
}
