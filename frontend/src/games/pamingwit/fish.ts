// Pamingwit's water, as pure functions. The play area uses Tumbang Lata's
// throw (tumbang-lata/throw.ts: the same 796x420 view, the same pull-back and
// lob, the same float position as the tsinelas), so a cast feels the same as a
// throw. Only what it lands on differs: fish swimming in two rows.
import { AUTO_AIM_AFTER, landingPoint, throwAt, type Point, type Throw } from '../tumbang-lata/throw'

/** One fish: its center, half its body width, half its body height, which way it faces. `out`: Buddy Help sent it away. */
export interface FishSpot {
  index: number
  x: number
  y: number
  /** Half the body's width (the tail sticks out TAIL more on the back side). */
  hw: number
  ry: number
  /** 1: head on the left. -1: head on the right. */
  face: 1 | -1
  out?: boolean
}

export type Catch = { kind: 'hit'; index: number } | { kind: 'whiff' }

/** The tail, past the body's back end. */
export const TAIL = 36
/** Fish sizes by answer length: the body's half width, and the label plate's width inside it. */
export const FISH_SIZES = [100, 130, 160] as const
export const PLATE_PAD = 64
/** The usual body height (taller only when an answer needs 3 lines). */
export const FISH_RY = 35
/** Forgiving bites: a hook landing this far outside the body still counts. */
export const BITE_MARGIN = { x: 30, y: 26 } as const
/** The two rows of fish, under the water line on every screen (the float rests between the bottom two, at the throw's ORIGIN). */
export const ROW_Y = [172, 286] as const

/** Where the fish swim: 4 in two rows of 2; 3 = 2 on top, 1 in the middle below; 2 = side by side. */
export function fishLayout(count: number, hw: number = FISH_SIZES[0], ry: number = FISH_RY): FishSpot[] {
  // Taller fish (3-line answers): the top row moves up so the rows never touch.
  const top = ROW_Y[1] - Math.max(ROW_Y[1] - ROW_Y[0], 2 * ry + 44)
  const spots: Omit<FishSpot, 'index' | 'hw' | 'ry'>[] =
    count >= 4
      ? [
          { x: 200, y: top, face: 1 },
          { x: 600, y: top - 6, face: -1 },
          { x: 196, y: ROW_Y[1], face: -1 },
          { x: 604, y: ROW_Y[1] - 4, face: 1 },
        ]
      : count === 3
        ? [
            { x: 200, y: top, face: 1 },
            { x: 600, y: top - 6, face: -1 },
            { x: 400, y: ROW_Y[1] - 16, face: 1 },
          ]
        : [
            { x: 210, y: 222, face: 1 },
            { x: 590, y: 214, face: -1 },
          ]
  return spots.slice(0, Math.max(0, count)).map((s, index) => ({ ...s, index, hw, ry }))
}

/** How far a point is from a fish's middle: 1 = just at the edge of where a bite counts. */
export function biteDistance(p: Point, fish: FishSpot): number {
  const rx = fish.hw + BITE_MARGIN.x + TAIL / 2
  const ry = fish.ry + BITE_MARGIN.y
  return Math.hypot((p.x - fish.x) / rx, (p.y - fish.y) / ry)
}

/**
 * What the cast catches: the fish nearest to where the hook lands, if it lands
 * close enough to bite. A fish the buddy sent away doesn't bite (a whiff).
 */
export function castCatch(t: Throw, fish: readonly FishSpot[]): Catch {
  const p = landingPoint(t)
  const near = fish
    .map((f) => ({ f, d: biteDistance(p, f) }))
    .filter((x) => x.d <= 1)
    .sort((a, b) => a.d - b.d)[0]
  return near && !near.f.out ? { kind: 'hit', index: near.f.index } : { kind: 'whiff' }
}

/** Where an aimed cast lands: the fish's middle. */
export const fishTarget = (fish: FishSpot): Point => ({ x: fish.x, y: fish.y })

/** The fish (not sent away) nearest to where the cast lands. */
export function nearestFish(t: Throw, fish: readonly FishSpot[]): FishSpot | undefined {
  const p = landingPoint(t)
  return fish.filter((f) => !f.out).sort((a, b) => biteDistance(p, a) - biteDistance(p, b))[0]
}

/** After AUTO_AIM_AFTER misses on one question, the cast snaps to the nearest fish. */
export function autoAimFish(t: Throw, fish: readonly FishSpot[], misses: number): Throw {
  if (misses < AUTO_AIM_AFTER) return t
  const f = nearestFish(t, fish)
  return f ? throwAt(fishTarget(f)) : t
}
