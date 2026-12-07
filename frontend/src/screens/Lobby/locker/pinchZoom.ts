/**
 * Two-finger pinch zoom + pan controller for the Locker PixiJS canvas.
 * Tracks active pointer ids cleanly so that any 2-finger pinch (even when one
 * finger lifts before the other) NEVER leaks into a floor tap, locker tap,
 * or furniture drag.
 */

export const LOCKER_MIN_ZOOM = 1.0
export const LOCKER_MAX_ZOOM = 2.35
const DRAG_THRESHOLD_PX = 8

export interface PointerSample {
  x: number
  y: number
}

export class PinchZoomController {
  zoom = 1
  panX = 0
  panY = 0

  private pointers = new Map<number, PointerSample>()
  private pinchSession = false
  private suppressTapUntilFreshTouch = false
  private prevPinchDist = 0
  private prevMidX = 0
  private prevMidY = 0
  private singleStart: PointerSample | null = null
  private movedPastTap = false

  get activeCount(): number {
    return this.pointers.size
  }

  get isPinching(): boolean {
    return this.pinchSession || this.pointers.size >= 2
  }

  /** True if current or just-ended multi-touch pinch / drag must block tap handlers. */
  get shouldSuppressTap(): boolean {
    return this.suppressTapUntilFreshTouch || this.movedPastTap || this.pointers.size >= 2
  }

  resetCamera() {
    this.zoom = 1
    this.panX = 0
    this.panY = 0
  }

  onPointerDown(pointerId: number, x: number, y: number): { startedPinch: boolean } {
    if (this.pointers.size === 0) {
      this.pinchSession = false
      this.suppressTapUntilFreshTouch = false
      this.movedPastTap = false
      this.singleStart = { x, y }
    } else {
      this.singleStart = null
    }

    this.pointers.set(pointerId, { x, y })

    if (this.pointers.size >= 2) {
      const startedNow = !this.pinchSession
      this.pinchSession = true
      this.suppressTapUntilFreshTouch = true
      const [a, b] = Array.from(this.pointers.values())
      this.prevPinchDist = Math.max(12, Math.hypot(b.x - a.x, b.y - a.y))
      this.prevMidX = (a.x + b.x) / 2
      this.prevMidY = (a.y + b.y) / 2
      return { startedPinch: startedNow }
    }

    return { startedPinch: false }
  }

  onPointerMove(
    pointerId: number,
    x: number,
    y: number,
    viewportCenterX: number,
    viewportCenterY: number,
    allowSingleFingerPan = false,
  ): { cameraChanged: boolean } {
    const prev = this.pointers.get(pointerId)
    if (!prev) return { cameraChanged: false }
    this.pointers.set(pointerId, { x, y })

    if (this.pointers.size >= 2) {
      const [a, b] = Array.from(this.pointers.values())
      const dist = Math.max(12, Math.hypot(b.x - a.x, b.y - a.y))
      const midX = (a.x + b.x) / 2
      const midY = (a.y + b.y) / 2

      const factor = dist / Math.max(12, this.prevPinchDist)
      const nextZoom = clampZoom(this.zoom * factor)
      const zoomRatio = nextZoom / this.zoom

      // Keep the room point under the pinch midpoint anchored while panning smoothly.
      this.panX = (midX - viewportCenterX) - (this.prevMidX - viewportCenterX - this.panX) * zoomRatio
      this.panY = (midY - viewportCenterY) - (this.prevMidY - viewportCenterY - this.panY) * zoomRatio
      this.zoom = nextZoom

      this.clampPan(viewportCenterX, viewportCenterY)
      this.prevPinchDist = dist
      this.prevMidX = midX
      this.prevMidY = midY
      return { cameraChanged: true }
    }

    // One finger left over after a pinch: still suppress taps & furniture drags,
    // allow gentle pan if zoomed in, and NEVER emit a tap when lifted.
    if (this.pinchSession) {
      if (allowSingleFingerPan && this.zoom > 1.02) {
        this.panX += x - prev.x
        this.panY += y - prev.y
        this.clampPan(viewportCenterX, viewportCenterY)
        return { cameraChanged: true }
      }
      return { cameraChanged: false }
    }

    if (this.singleStart && Math.hypot(x - this.singleStart.x, y - this.singleStart.y) > DRAG_THRESHOLD_PX) {
      this.movedPastTap = true
      if (allowSingleFingerPan && this.zoom > 1.02) {
        this.panX += x - prev.x
        this.panY += y - prev.y
        this.clampPan(viewportCenterX, viewportCenterY)
        return { cameraChanged: true }
      }
    }

    return { cameraChanged: false }
  }

  onPointerUp(pointerId: number): { endedAllPointers: boolean } {
    this.pointers.delete(pointerId)

    if (this.pointers.size === 1) {
      // One finger lifted during a pinch: keep suppressTapUntilFreshTouch true so
      // when the remaining finger lifts later, it also never triggers a tap or drag.
      return { endedAllPointers: false }
    }

    if (this.pointers.size === 0) {
      this.singleStart = null
      this.pinchSession = false
      // Note: suppressTapUntilFreshTouch stays true until the next fresh pointerdown
      // (or clearPostUpSuppression() after click/tap propagation finishes).
      return { endedAllPointers: true }
    }

    return { endedAllPointers: false }
  }

  /** Called right after synchronous tap handling completes on a non-pinch single tap. */
  consumeTapSuppression() {
    if (this.pointers.size === 0) {
      this.suppressTapUntilFreshTouch = false
      this.movedPastTap = false
    }
  }

  clampPan(halfW: number, halfH: number) {
    if (this.zoom <= 1.001) {
      this.zoom = 1
      this.panX = 0
      this.panY = 0
      return
    }
    const maxPanX = Math.max(0, halfW * (this.zoom - 1) * 1.05)
    const maxPanY = Math.max(0, halfH * (this.zoom - 1) * 1.05)
    this.panX = Math.max(-maxPanX, Math.min(maxPanX, this.panX))
    this.panY = Math.max(-maxPanY, Math.min(maxPanY, this.panY))
  }
}

function clampZoom(z: number): number {
  return Math.max(LOCKER_MIN_ZOOM, Math.min(LOCKER_MAX_ZOOM, z))
}
