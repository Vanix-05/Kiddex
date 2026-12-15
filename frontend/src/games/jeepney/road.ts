// Jeepney's road, seen from above: where the lanes are, where the jeepney and the
// arches stand, and the steering rules. Pure functions (no React), so they're tested.

/** The play area's drawing, in its own units (bottom-centered in the board, like Tumbang Lata's). */
export const VIEW = { w: 796, h: 400 } as const

/** Four lanes, one per answer (A to D, left to right). */
export const LANES = 4
export const LANE_W = 150
/** The road's left edge. */
export const ROAD_X = (VIEW.w - LANE_W * LANES) / 2
/** The middle of the road: the line between lanes B and C, where the jeepney waits at the start of each question. */
export const MIDDLE = VIEW.w / 2

/** The jeepney's size from above (it is drawn smaller than in the mockups, so the road looks longer). */
export const JEEP = { w: 66, h: 132 } as const
/** Where the jeepney's middle waits. */
export const HOME_Y = VIEW.h - JEEP.h / 2 - 34

/** The answer sign on each arch: as wide as a lane minus a little room. */
export const SIGN_W = LANE_W - 14
/** The arches wait with their top this far from the top of the road. */
export const ARCH_TOP = 16
/** On GO! the arches come down this far while the jeepney drives up under them. */
export const PASS_DOWN = 178

/** The middle of lane i (0 = A). */
export const laneX = (i: number) => ROAD_X + LANE_W * i + LANE_W / 2

/** The lane under x, or null off the road. */
export function laneUnder(x: number): number | null {
  if (x < ROAD_X || x >= ROAD_X + LANE_W * LANES) return null
  return Math.floor((x - ROAD_X) / LANE_W)
}

/** Keeps the jeepney on the road (its middle between the outer lanes' middles). */
export const clampX = (x: number) => Math.max(laneX(0), Math.min(laneX(LANES - 1), x))

/**
 * The lane the jeepney settles in after a drag: the nearest one that isn't closed
 * (Buddy Help put cones in it) and has an answer. Null when every lane is closed.
 */
export function nearestLane(x: number, open: readonly boolean[]): number | null {
  let best: number | null = null
  for (let i = 0; i < open.length; i++) {
    if (!open[i]) continue
    if (best === null || Math.abs(laneX(i) - x) < Math.abs(laneX(best) - x)) best = i
  }
  return best
}

/**
 * One lane to the left (-1) or right (+1), skipping closed lanes. From the middle
 * (no lane yet), left goes to B's side and right to C's side. Stays put at the edge.
 */
export function stepLane(lane: number | null, dir: -1 | 1, open: readonly boolean[]): number | null {
  let i = lane === null ? (dir < 0 ? Math.ceil(open.length / 2) - 1 : Math.floor(open.length / 2)) : lane + dir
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
