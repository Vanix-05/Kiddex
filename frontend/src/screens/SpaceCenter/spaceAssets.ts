import firstVideoUrl from '../../assets/space-center/video/FIRST.mp4'
import astronautPng from '../../assets/space-center/characters/KIDDEX Space Center - Asset 2 Astronaut.png'
import kittyPng from '../../assets/space-center/characters/KIDDEX Space Center - Asset 4 Kitty.png'
import firstLayerPng from '../../assets/space-center/layers/first-layer.png'
import secondLayerJpeg from '../../assets/space-center/layers/SECOND LAYER.jpeg'
import solarSystemJpeg from '../../assets/space-center/layers/SOLAR SYSTEM.jpeg'
import sunPng from '../../assets/space-center/planets/sun.png'
import mercuryPng from '../../assets/space-center/planets/mercury.png'
import venusPng from '../../assets/space-center/planets/venus.png'
import earthPng from '../../assets/space-center/planets/earth.png'
import marsPng from '../../assets/space-center/planets/mars.png'
import jupiterPng from '../../assets/space-center/planets/jupiter.png'
import saturnPng from '../../assets/space-center/planets/saturn.png'
import uranusPng from '../../assets/space-center/planets/uranus.png'
import neptunePng from '../../assets/space-center/planets/neptune.png'
import moonPng from '../../assets/space-center/planets/moon.png'

export type CelestialId =
  | 'sun'
  | 'mercury'
  | 'venus'
  | 'earth'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune'

export const SPACE_VIDEO = {
  opening: firstVideoUrl,
} as const

export const SPACE_CHARACTERS = {
  astronaut: astronautPng,
  kitty: kittyPng,
} as const

export const SPACE_LAYERS = {
  foregroundFrame: firstLayerPng,
  milkyWay: secondLayerJpeg,
  solarSystem: solarSystemJpeg,
} as const

export const CELESTIAL_ASSETS: Record<CelestialId, string> & { moon: string } = {
  sun: sunPng,
  mercury: mercuryPng,
  venus: venusPng,
  earth: earthPng,
  mars: marsPng,
  jupiter: jupiterPng,
  saturn: saturnPng,
  uranus: uranusPng,
  neptune: neptunePng,
  moon: moonPng,
}

export const ALL_SPACE_IMAGE_URLS: readonly string[] = [
  SPACE_CHARACTERS.astronaut,
  SPACE_CHARACTERS.kitty,
  SPACE_LAYERS.foregroundFrame,
  SPACE_LAYERS.milkyWay,
  SPACE_LAYERS.solarSystem,
  ...Object.values(CELESTIAL_ASSETS),
]

function preloadImage(url: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => undefined).finally(resolve)
      } else {
        resolve()
      }
    }
    img.onerror = () => resolve()
    img.src = url
  })
}

function preloadVideoMetadata(url: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve()
      return
    }
    const vid = document.createElement('video')
    let settled = false
    const done = () => {
      if (settled) return
      settled = true
      vid.removeAttribute('src')
      resolve()
    }
    const timer = window.setTimeout(done, 3500)
    vid.preload = 'auto'
    vid.muted = true
    vid.onloadeddata = () => {
      window.clearTimeout(timer)
      done()
    }
    vid.onerror = () => {
      window.clearTimeout(timer)
      done()
    }
    vid.src = url
  })
}

/** Preloads every space center layer, character, planet PNG, and video header once. */
export async function preloadSpaceCenterAssets(): Promise<void> {
  await Promise.all([
    ...ALL_SPACE_IMAGE_URLS.map(preloadImage),
    preloadVideoMetadata(SPACE_VIDEO.opening),
  ])
}
