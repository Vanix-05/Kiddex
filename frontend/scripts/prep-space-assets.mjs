/**
 * Prepares clean transparent PNG layers from the Space Center cut-scene artwork
 * without altering or regenerating any interior illustration pixels:
 *   1. layers/FIRST LAYER.jpeg -> layers/first-layer.png (flood-fills the #00FF00 green center
 *      and removes subtle green edge spill from JPEG compression).
 *   2. planets/mars-raw.jpg -> planets/mars.png (flood-fills only the black exterior around the
 *      brown planet border to true alpha 0).
 */
import sharp from 'sharp'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dir = path.join(root, 'src', 'assets', 'space-center')

async function makeFirstLayerFrame() {
  const src = path.join(dir, 'layers', 'FIRST LAYER.jpeg')
  const dst = path.join(dir, 'layers', 'first-layer.png')
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = info
  const out = Buffer.from(data)

  const isGreenScreen = (i) => {
    const r = out[i]
    const g = out[i + 1]
    const b = out[i + 2]
    return g > 130 && g - Math.max(r, b) > 38
  }

  // Flood-fill from any interior pure chroma-green pixel (catches both the main
  // center opening and enclosed pockets inside paper-cut cloud swirls)
  const visited = new Uint8Array(w * h)
  const queue = new Int32Array(w * h)
  let head = 0
  let tail = 0
  for (let idx = 0; idx < w * h; idx++) {
    if (visited[idx]) continue
    const pi = idx * 4
    const r = out[pi]
    const g = out[pi + 1]
    const b = out[pi + 2]
    if (g > 175 && g - Math.max(r, b) > 85) {
      visited[idx] = 1
      queue[tail++] = idx
    }
  }

  while (head < tail) {
    const idx = queue[head++]
    const pi = idx * 4
    out[pi + 3] = 0
    const x = idx % w
    const y = (idx / w) | 0
    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x + 1 < w ? idx + 1 : -1,
      y > 0 ? idx - w : -1,
      y + 1 < h ? idx + w : -1,
    ]
    for (const n of neighbors) {
      if (n >= 0 && !visited[n]) {
        visited[n] = 1
        if (isGreenScreen(n * 4)) {
          queue[tail++] = n
        }
      }
    }
  }

  // Smooth & defringe the 3px perimeter bordering the cutout
  for (let pass = 0; pass < 3; pass++) {
    const prevAlpha = new Uint8Array(w * h)
    for (let k = 0; k < w * h; k++) prevAlpha[k] = out[k * 4 + 3]

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x
        if (prevAlpha[idx] === 0) continue
        const touchesHole =
          prevAlpha[idx - 1] === 0 ||
          prevAlpha[idx + 1] === 0 ||
          prevAlpha[idx - w] === 0 ||
          prevAlpha[idx + w] === 0
        if (!touchesHole) continue

        const pi = idx * 4
        const r = out[pi]
        const g = out[pi + 1]
        const b = out[pi + 2]
        const maxRB = Math.max(r, b)
        const spill = g - maxRB
        if (spill > 6) {
          // Neutralize green spill toward deep paper-cut indigo border
          out[pi + 1] = Math.min(g, maxRB)
          if (spill > 24 && pass === 0) {
            out[pi + 3] = Math.round(out[pi + 3] * 0.35)
          } else {
            out[pi + 3] = Math.round(out[pi + 3] * (pass === 0 ? 0.65 : 0.85))
          }
        }
      }
    }
  }

  await sharp(out, { raw: { width: w, height: h, channels: 4 } }).png().toFile(dst)
  console.log(`Wrote transparent frame: ${dst} (${w}x${h})`)
}

async function makeMarsPng() {
  const src = path.join(dir, 'planets', 'mars-raw.jpg')
  const dst = path.join(dir, 'planets', 'mars.png')
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = info
  const out = Buffer.from(data)

  const isExteriorBlack = (i) => out[i] < 24 && out[i + 1] < 24 && out[i + 2] < 24

  const visited = new Uint8Array(w * h)
  const queue = new Int32Array(w * h)
  let head = 0
  let tail = 0
  for (const seed of [0, w - 1, (h - 1) * w, h * w - 1]) {
    if (!visited[seed] && isExteriorBlack(seed * 4)) {
      visited[seed] = 1
      queue[tail++] = seed
    }
  }

  while (head < tail) {
    const idx = queue[head++]
    out[idx * 4 + 3] = 0
    const x = idx % w
    const y = (idx / w) | 0
    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x + 1 < w ? idx + 1 : -1,
      y > 0 ? idx - w : -1,
      y + 1 < h ? idx + w : -1,
    ]
    for (const n of neighbors) {
      if (n >= 0 && !visited[n]) {
        visited[n] = 1
        if (isExteriorBlack(n * 4)) {
          queue[tail++] = n
        }
      }
    }
  }

  // Soft 1px feather against dark border anti-aliasing
  const snap = new Uint8Array(w * h)
  for (let k = 0; k < w * h; k++) snap[k] = out[k * 4 + 3]
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x
      if (snap[idx] === 0) continue
      const touchesHole =
        snap[idx - 1] === 0 || snap[idx + 1] === 0 || snap[idx - w] === 0 || snap[idx + w] === 0
      if (!touchesHole) continue
      const pi = idx * 4
      const lum = (out[pi] + out[pi + 1] + out[pi + 2]) / 3
      if (lum < 42) {
        out[pi + 3] = Math.round(out[pi + 3] * Math.max(0.2, (lum - 12) / 30))
      }
    }
  }

  await sharp(out, { raw: { width: w, height: h, channels: 4 } }).png().toFile(dst)
  console.log(`Wrote transparent Mars: ${dst} (${w}x${h})`)
}

async function main() {
  await makeFirstLayerFrame()
  await makeMarsPng()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
