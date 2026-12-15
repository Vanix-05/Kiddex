// Jeepney's road, seen from above: where the lanes are, and the steering rules.
// Pure functions (no React), so they're tested.

/**
 * The world's width, in its own units. The board shows this much across, so the
 * road (600 units) fills about 70% of the board and a long stretch of it
 * shows (the world is as tall as the board's shape allows: see runner.ts).
 */
export const WORLD_W = 840

/** Four lanes, one per answer (A to D, left to right). */
export const LANES = 4
export const LANE_W = 150
/** The road's left edge. */
export const ROAD_X = (WORLD_W - LANE_W * LANES) / 2
/** The middle of the road. */
export const MIDDLE = WORLD_W / 2

/** The jeepney's size from above. */
export const JEEP = { w: 66, h: 132 } as const

/** The answer sign on each arch: as wide as a lane minus a little room. */
export const SIGN_W = LANE_W - 10

/** The middle of lane i (0 = A). */
export const laneX = (i: number) => ROAD_X + LANE_W * i + LANE_W / 2

/** The lane under x, or null off the road. */
export function laneUnder(x: number): number | null {
  if (x < ROAD_X || x >= ROAD_X + LANE_W * LANES) return null
  return Math.floor((x - ROAD_X) / LANE_W)
}

/**
 * The open lane nearest to x (Buddy Help put cones in a closed lane, and a card
 * with 3 answers leaves the fourth lane empty). Null when every lane is closed.
 */
export function nearestLane(x: number, open: readonly boolean[]): number | null {
  let best: number | null = null
  for (let i = 0; i < open.length; i++) {
    if (!open[i]) continue
    if (best === null || Math.abs(laneX(i) - x) < Math.abs(laneX(best) - x)) best = i
  }
  return best
}

/** One lane to the left (-1) or right (+1), skipping closed lanes. Stays put at the edge. */
export function stepLane(lane: number, dir: -1 | 1, open: readonly boolean[]): number {
  let i = lane + dir
  while (i >= 0 && i < open.length && !open[i]) i += dir
  if (i < 0 || i >= open.length) return lane
  return i
}

/**
 * The 4 lanes' answers: answer i goes in lane i. Fewer than 4 answers (a card with
 * 3 choices) leave the outer right lane empty; it is closed like a coned lane.
 */
export const openLanes = (choices: readonly string[], removed: string | null | undefined): boolean[] =>
  Array.from({ length: LANES }, (_, i) => i < choices.length && choices[i] !== removed)

/** Every lane open (between questions, all 4 lanes can be driven). */
export const ALL_OPEN: readonly boolean[] = [true, true, true, true]
