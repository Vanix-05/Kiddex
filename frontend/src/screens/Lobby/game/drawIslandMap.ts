/**
 * PixiJS renderer for the 16:9 KIDDEX Rene Island map.
 * The island itself (sea, beach, sandy paths, buildings, trees) is ONE painted picture
 * (assets/island/rene-island.webp) stretched over the 1600x900 logical stage.
 * On top of it this draws only: invisible tap areas per landmark with a selection halo,
 * the glowing route dots, the arrival ring and the Student's walking companion.
 * Landmark spots and the walk graph in islandMapData.ts are traced from that picture.
 */
import { Assets, Container, Graphics, ImageSource, Sprite, Texture } from 'pixi.js'
import islandArtUrl from '../../../assets/island/rene-island.webp'
import type { CharacterPicture } from '../characterTexture'
import {
  ISLAND_H,
  ISLAND_LANDMARKS,
  ISLAND_W,
  type IslandLandmarkId,
  type IslandPt,
} from './islandMapData'
import { OUTLINE } from './scene'

const GOLD = 0xf4c24e

const COMPANION_HEIGHT = 54
const BUDDY_LEAN = 0.07

export interface TrailDotData {
  x: number
  y: number
  dist: number
}

export interface CompanionArt {
  picture?: CharacterPicture | null
  ollie?: HTMLImageElement | null
}

export interface IslandSceneHandle {
  animate: (t: number, dt: number) => void
  setSelected: (id: IslandLandmarkId | null) => void
  setArrivalRing: (pt: IslandPt | null, t: number, still: boolean, pulseProgress?: number) => void
  setTrailDots: (dots: readonly TrailDotData[]) => void
  updateTrailDots: (walkedDist: number, revealDist: number, t: number, still: boolean) => void
  setCompanionArt: (art: CompanionArt) => void
  updateCompanion: (x: number, y: number, face: 1 | -1, moving: boolean, dt: number, still: boolean) => void
  destroy: () => void
}

export function buildIslandScene(
  root: Container,
  onSelect: (id: IslandLandmarkId) => void,
): IslandSceneHandle {
  const artLayer = new Container()
  const pathFxLayer = new Container()
  const landmarksLayer = new Container()
  landmarksLayer.sortableChildren = true

  root.addChild(artLayer, pathFxLayer, landmarksLayer)

  // ---------- 1. Painted island picture (sea, beach, paths, buildings, trees) ----------
  const islandArt = new Sprite(Texture.EMPTY)
  islandArt.width = ISLAND_W
  islandArt.height = ISLAND_H
  artLayer.addChild(islandArt)
  let artDestroyed = false
  void Assets.load<Texture>(islandArtUrl).then((tex) => {
    if (artDestroyed) return
    islandArt.texture = tex
    islandArt.width = ISLAND_W
    islandArt.height = ISLAND_H
  })

  // ---------- 2. Route trail dots & entrance arrival ring ----------
  const arrivalRing = new Graphics()
  arrivalRing.ellipse(0, 0, 22, 11).fill({ color: GOLD, alpha: 0.22 }).stroke({ width: 2.6, color: 0xd98a2b })
  arrivalRing.ellipse(0, 0, 14, 7).stroke({ width: 1.6, color: 0xfff8df })
  arrivalRing.visible = false
  pathFxLayer.addChild(arrivalRing)

  const dotsContainer = new Container()
  pathFxLayer.addChild(dotsContainer)

  interface RenderedDot {
    view: Container
    dist: number
  }
  let renderedDots: RenderedDot[] = []

  // ---------- 3. All 19 tap areas (art lives in the picture) ----------
  const halos = new Map<IslandLandmarkId, Graphics>()

  const registerLandmark = (id: IslandLandmarkId, view: Container, x: number, y: number, hitRadius: number) => {
    const halo = new Graphics()
    halo.ellipse(0, 8, hitRadius * 0.95, hitRadius * 0.42).fill({ color: 0xffe484, alpha: 0.42 }).stroke({ width: 2.8, color: 0xd98a2b })
    halo.visible = false
    view.addChildAt(halo, 0)
    halos.set(id, halo)

    view.position.set(x, y)
    view.zIndex = y
    view.eventMode = 'static'
    view.cursor = 'pointer'
    view.hitArea = {
      contains: (hx: number, hy: number) => Math.hypot(hx, hy + 18) <= hitRadius,
    }
    view.on('pointertap', (e) => {
      e.stopPropagation()
      onSelect(id)
    })
    landmarksLayer.addChild(view)
  }

  for (const lm of ISLAND_LANDMARKS) {
    registerLandmark(lm.id, new Container(), lm.x, lm.y, lm.hitRadius)
  }

  // ---------- 4. Companion walker sprite ----------
  const companionView = new Container()
  const companionShadow = new Graphics()
  companionShadow.ellipse(0, 1, 21, 8).fill({ color: 0x4a3426, alpha: 0.22 })
  companionShadow.ellipse(0, 0, 13.5, 5.2).fill({ color: 0x4a3426, alpha: 0.24 })
  const companionRig = new Container()
  companionView.addChild(companionShadow, companionRig)
  companionView.visible = false
  landmarksLayer.addChild(companionView)

  let companionSprite: Sprite | null = null
  let companionTexture: Texture | null = null
  let companionPhase = 0

  const destroyCompanionTexture = () => {
    if (companionSprite) {
      companionSprite.destroy()
      companionSprite = null
    }
    if (companionTexture) {
      companionTexture.destroy(true)
      companionTexture = null
    }
  }

  return {
    animate() {
      // The island picture is still; only the walker, dots and ring move (driven below).
    },

    setSelected(id: IslandLandmarkId | null) {
      for (const [key, halo] of halos) halo.visible = key === id
    },

    setArrivalRing(pt: IslandPt | null, t: number, still: boolean, pulseProgress?: number) {
      if (!pt) {
        arrivalRing.visible = false
        return
      }
      arrivalRing.visible = true
      arrivalRing.position.set(pt.x, pt.y)
      if (pulseProgress !== undefined) {
        const wave = Math.sin(pulseProgress * Math.PI)
        arrivalRing.scale.set(0.95 + wave * 0.35)
        arrivalRing.alpha = 1 - pulseProgress * 0.25
        return
      }
      arrivalRing.alpha = 1
      const pulse = still ? 1 : 0.94 + Math.sin(t * 4.5) * 0.08
      arrivalRing.scale.set(pulse)
    },

    setTrailDots(dots: readonly TrailDotData[]) {
      for (const child of dotsContainer.removeChildren()) child.destroy({ children: true })
      renderedDots = dots.map((d) => {
        const view = new Container()
        const g = new Graphics()
        // Soft gold halo (never neon) + warm-white center dot with warm-brown rim
        g.circle(0, 0, 8.5).fill({ color: GOLD, alpha: 0.32 })
        g.circle(0, 0, 4.4).fill(0xfffaf0).stroke({ width: 1.5, color: 0xc98a4b })
        view.addChild(g)
        view.position.set(d.x, d.y)
        view.alpha = 0
        dotsContainer.addChild(view)
        return { view, dist: d.dist }
      })
    },

    updateTrailDots(walkedDist: number, revealDist: number, t: number, still: boolean) {
      for (let i = 0; i < renderedDots.length; i++) {
        const dot = renderedDots[i]
        if (dot.dist > revealDist) {
          dot.view.alpha = 0
          continue
        }
        // Fade dots cleanly behind the companion so the remaining path stays obvious
        const deltaAhead = dot.dist - walkedDist
        const behindFade = deltaAhead >= 0 ? 1 : Math.max(0, 1 + deltaAhead / 18)
        const revealFade = Math.min(1, (revealDist - dot.dist + 18) / 18)
        dot.view.alpha = behindFade * revealFade
        const pulse = still ? 1 : 0.92 + Math.sin(t * 5 - i * 0.45) * 0.12
        dot.view.scale.set(pulse)
      }
    },

    setCompanionArt(art: CompanionArt) {
      destroyCompanionTexture()
      if (art.picture) {
        const tex = new Texture({ source: new ImageSource({ resource: art.picture.canvas }) })
        const sprite = new Sprite(tex)
        sprite.anchor.set(art.picture.anchorX, art.picture.anchorY)
        const baseScale = COMPANION_HEIGHT / art.picture.bodyPx
        sprite.scale.set(baseScale)
        companionRig.addChild(sprite)
        companionTexture = tex
        companionSprite = sprite
        companionView.visible = true
      } else if (art.ollie) {
        const tex = new Texture({ source: new ImageSource({ resource: art.ollie }) })
        const sprite = new Sprite(tex)
        sprite.anchor.set(0.5, 1)
        const baseScale = COMPANION_HEIGHT / art.ollie.height
        sprite.scale.set(baseScale)
        companionRig.addChild(sprite)
        companionTexture = tex
        companionSprite = sprite
        companionView.visible = true
      } else {
        companionView.visible = false
      }
    },

    updateCompanion(x: number, y: number, face: 1 | -1, moving: boolean, dt: number, still: boolean) {
      companionView.position.set(x, y)
      companionView.zIndex = y + 4

      if (!companionSprite) return
      companionPhase += dt * (moving ? 11 : 2.2)

      let lift = 0
      let squash = 1
      let tilt = 0

      if (!still) {
        if (moving) {
          const up = Math.abs(Math.sin(companionPhase))
          lift = up * 7
          squash = 1 - (1 - up) * 0.05
          tilt = Math.sin(companionPhase) * 0.04 + face * BUDDY_LEAN
        } else {
          squash = 1 + Math.sin(companionPhase) * 0.012
        }
      }

      // Match walker.ts sprite rule: keep sprite upright & never horizontally flipped;
      // show direction smoothly with a gentle lean instead.
      companionRig.position.set(0, -lift)
      companionRig.rotation = tilt
      companionRig.scale.set(Math.sqrt(2 - squash), squash)
      companionShadow.scale.set(moving ? 1 - (lift / 7) * 0.14 : 1)
    },

    destroy() {
      artDestroyed = true
      destroyCompanionTexture()
    },
  }
}


export const ISLAND_INK = OUTLINE
