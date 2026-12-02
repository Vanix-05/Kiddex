/**
 * My Room's Snapshot: turns the room on screen into a framed photo (JPEG), made
 * on the device. Nothing is uploaded. Parts marked `data-no-photo` (the camera
 * buttons) are left out.
 */

/** Longest side of the room part of the photo, in pixels (sharp, but not huge). */
const MAX_WIDTH = 1600

const CREAM = '#FFFBF2'
const INK = '#5B3A24'
const ORANGE = '#E8772E'

const leftOut = (node: Node) => node instanceof HTMLElement && node.dataset.noPhoto !== undefined

/** "Dec 2, 2026" */
export const photoDate = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

/** "kiddex-my-room-2026-12-02-1733.jpg" (local time), so photos sort by when they were taken. */
export function photoFileName(date: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `kiddex-my-room-${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}.jpg`
}

/** A framed photo: `canvas` shows at once; `file` (the JPEG to save) is made in the background. */
export interface RoomPhoto {
  canvas: HTMLCanvasElement
  file: Promise<Blob>
}

/** Takes photos of one room. Open it when the camera opens, close it when the camera closes. */
export interface RoomCamera {
  /** The room as it is now, framed with `caption` and the date. */
  take: (caption: string, date: Date) => Promise<RoomPhoto>
  close: () => void
}

/**
 * Gets the camera ready while the kid aims: it makes one practice photo in the
 * background, which loads and keeps everything the photo needs (fonts, pictures).
 * The real photo then only has to copy the room once, so it is much faster.
 */
export async function openRoomCamera(stage: HTMLElement): Promise<RoomCamera> {
  await document.fonts.ready
  const { createContext, destroyContext, domToCanvas } = await import('modern-screenshot')
  const scale = Math.min(1.5, MAX_WIDTH / Math.max(1, stage.offsetWidth))
  const context = await createContext(stage, { scale, filter: (node) => !leftOut(node), autoDestruct: false })
  let closed = false
  // One capture at a time: the practice one first, then each real one.
  let busy: Promise<unknown> = domToCanvas(context).catch(() => undefined)
  return {
    take: (caption, date) => {
      const photo = busy.then(async () => {
        if (closed) throw new Error('Camera closed')
        const canvas = framePhoto(await domToCanvas(context), caption, date)
        return { canvas, file: toJpeg(canvas) }
      })
      busy = photo.catch(() => undefined)
      return photo
    },
    close: () => {
      closed = true
      void busy.then(() => destroyContext(context))
    },
  }
}

/** The shot with a cream frame, `caption` and the date underneath. */
function framePhoto(shot: HTMLCanvasElement, caption: string, date: Date): HTMLCanvasElement {
  const pad = Math.round(shot.width * 0.025)
  const strip = Math.round(shot.width * 0.07)
  const canvas = document.createElement('canvas')
  canvas.width = shot.width + pad * 2
  canvas.height = shot.height + pad + strip
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No canvas')

  ctx.fillStyle = CREAM
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(shot, pad, pad)
  ctx.strokeStyle = INK
  ctx.lineWidth = Math.max(2, Math.round(pad * 0.12))
  ctx.strokeRect(pad, pad, shot.width, shot.height)

  const mid = pad + shot.height + strip / 2
  const size = Math.round(strip * 0.36)
  ctx.textBaseline = 'middle'
  ctx.fillStyle = INK
  ctx.font = `700 ${size}px Fredoka, sans-serif`
  ctx.textAlign = 'left'
  ctx.fillText(caption, pad, mid)

  ctx.textAlign = 'right'
  const brand = 'KIDDEX'
  ctx.fillStyle = ORANGE
  ctx.font = `700 ${size}px Fredoka, sans-serif`
  const right = canvas.width - pad
  ctx.fillText(brand, right, mid)
  const brandWidth = ctx.measureText(brand).width
  ctx.fillStyle = INK
  ctx.font = `600 ${Math.round(size * 0.8)}px Fredoka, sans-serif`
  ctx.fillText(`${photoDate(date)}  ·  `, right - brandWidth, mid)

  return canvas
}

function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  const file = new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No photo'))), 'image/jpeg', 0.92),
  )
  file.catch(() => undefined) // a failure shows when Save is tapped
  return file
}

export type SaveResult = 'shared' | 'downloaded' | 'cancelled'

/**
 * Saves the photo. On a phone or tablet: the share sheet ("Save Image" puts it in
 * Photos / the Gallery). On a laptop, or where sharing a file isn't possible: a
 * download (the Downloads folder). Must be called from a tap.
 */
export async function savePhoto(blob: Blob, fileName: string): Promise<SaveResult> {
  const file = new File([blob], fileName, { type: 'image/jpeg' })
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  if (touch && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled'
      // Sharing failed for another reason: download instead.
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'downloaded'
}
