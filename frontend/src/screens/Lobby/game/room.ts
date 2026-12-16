/**
 * The classroom as data: its size, where every prop stands, what blocks
 * walking, the Quiz Stage height, the seats and the game corners. All in floor
 * tiles. drawRoom.ts draws from the same numbers, so the picture and the
 * collision can't drift apart.
 */

/**
 * What walking needs to know about a room: its size and where a character may
 * stand. The classroom is one (CLASSROOM below); the island buildings bring their own.
 */
export interface FloorPlan {
  /** Size in tiles. */
  w: number
  d: number
  /** Can a character stand with its centre here? */
  isFree: (x: number, y: number) => boolean
  /** Floor height in px (a stage lifts whoever walks onto it). */
  floorHeight: (x: number, y: number) => number
}

/** Room size in tiles. */
export const RW = 24
export const RD = 15
/** A character's radius in tiles. */
export const RADIUS = 0.3
/** How close a character's centre can get to the walls and the railing. */
const EDGE = 0.35

export interface Rect {
  x0: number
  y0: number
  x1: number
  y1: number
}
const rect = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x0, y0, x1, y1 })

// ---------- Layout ----------

export const TEACHER_DESK = rect(1.6, 1.8, 4.0, 2.8)
/** Ollie stands behind the Teacher's Desk. */
export const OLLIE_AT = { x: 2.55, y: 1.25 }
/** The Star Shop stall (was the bookshelf): same place and size, still solid. */
export const STAR_SHOP = rect(0, 8.5, 0.75, 11.5)
export const CUBBIES = rect(0, 4.0, 0.55, 6.8)
/** The Star Students board, standing at the back of the Quiz Stage (where the Prize Wheel was until 2026-12-14). */
export const STAR_STAND = { x: 17.7, y: 1.15, solid: rect(16.9, 0.85, 18.5, 1.55) }
/**
 * The Play Corner (was the Class Garden, and before that the Match Corner): a
 * painted circle on the floor, where the sipa ball waits, and the woven basket it
 * goes into when the Teacher puts it away.
 */
export const PLAY_CORNER = { x: 19.4, y: 10.9, r: 2.7 }
export const BALL_BASKET = { x: 22.75, y: 9.4, r: 0.42, solid: rect(22.3, 8.95, 23.2, 9.85) }
/** Where the ball waits on the floor: the middle of the play circle. It starts here and comes back only when the room is empty. */
export const BALL_HOME = { x: PLAY_CORNER.x, y: PLAY_CORNER.y }
/** Where the ball sits while the Teacher's switch is off: in its basket. */
export const BALL_PUT_AWAY = { x: BALL_BASKET.x, y: BALL_BASKET.y }
export const DOOR_MAT = rect(21.5, 0.2, 23, 1.2)

/** The Quiz Stage: raised and walkable. `h` is its height in px. */
export const STAGE = { x0: 14.8, y0: 0, x1: 20.6, y1: 3.0, h: 14 }

/** Top-left corner of each group of 4 desks: 3 rows of 2. */
export const DESK_GROUPS: readonly { x: number; y: number }[] = [3.9, 7.9, 11.9].flatMap((y) =>
  [5.8, 10.0].map((x) => ({ x, y })),
)
/** A group's 2 chairs sit at these x offsets, behind and in front of the desks. */
export const CHAIR_DX = [0.3, 1.35] as const
export const CHAIR_BACK_DY = -0.55
export const CHAIR_FRONT_DY = 1.52
export const CHAIR_SIZE = 0.42

export const PLANTS: readonly { x: number; y: number; big: boolean }[] = [
  { x: 0.25, y: 0.3, big: true },
  { x: 23.3, y: 0.3, big: false },
  { x: 0.3, y: 14.2, big: true },
  { x: 23.2, y: 14.2, big: true },
  { x: 12.3, y: 14.25, big: false },
  { x: 23.25, y: 5.5, big: false },
]
export const PLANT_SIZE = 0.5

/**
 * The Christmas tree against the back wall, under the window left of the Quiz Stage
 * (where a small plant stood). Decoration only: not tappable. x, y = its trunk.
 */
export const XMAS_TREE = { x: 13.85, y: 0.55, solid: rect(13.4, 0.15, 14.3, 0.95) }

/**
 * A plain cork board with class notes on the left wall (decoration only): it hangs
 * from y0 to y1. The Star Students board stands on the Quiz Stage (STAR_STAND).
 */
export const CORK_BOARD = { y0: 4.0, y1: 7.0 }

// ---------- Collision ----------

/** Everything on the floor that blocks walking. The walls and railing are the room's edge. */
export const SOLIDS: readonly Rect[] = [
  TEACHER_DESK,
  STAR_SHOP,
  CUBBIES,
  STAR_STAND.solid,
  BALL_BASKET.solid,
  XMAS_TREE.solid,
  ...DESK_GROUPS.map((g) => rect(g.x - 0.05, g.y - 0.6, g.x + 2.1, g.y + 2.0)),
  ...PLANTS.map((p) => rect(p.x, p.y, p.x + PLANT_SIZE, p.y + PLANT_SIZE)),
]

/** Can a character stand with its centre here? */
export function isFree(x: number, y: number): boolean {
  if (x < EDGE || y < EDGE || x > RW - EDGE || y > RD - EDGE) return false
  for (const s of SOLIDS) {
    if (x > s.x0 - RADIUS && x < s.x1 + RADIUS && y > s.y0 - RADIUS && y < s.y1 + RADIUS) return false
  }
  return true
}

export const insideRoom = (x: number, y: number) => x > 0 && y > 0 && x < RW && y < RD

/** Floor height in px: the Quiz Stage lifts whoever walks onto it. */
export const floorHeight = (x: number, y: number) =>
  x > STAGE.x0 && x < STAGE.x1 && y > STAGE.y0 && y < STAGE.y1 ? STAGE.h : 0

/** The classroom, for the walking code. */
export const CLASSROOM: FloorPlan = { w: RW, d: RD, isFree, floorHeight }

export const onDoorMat = (x: number, y: number) =>
  x > DOOR_MAT.x0 && x < DOOR_MAT.x1 && y > DOOR_MAT.y0 && y < DOOR_MAT.y1

// ---------- Seats ----------

export interface Seat {
  kind: 'chair' | 'desk'
  /** Where the sitter is drawn, and how high (px). */
  x: number
  y: number
  z: number
  /** Where they walk to before sitting, and stand up to. */
  ax: number
  ay: number
}

/** The chairs behind each desk group. */
export const SEATS: readonly Seat[] = DESK_GROUPS.flatMap((g) =>
  CHAIR_DX.map((dx): Seat => {
    const x = g.x + dx + CHAIR_SIZE / 2
    return { kind: 'chair', x, y: g.y + CHAIR_BACK_DY + 0.43, z: 15, ax: x, ay: g.y - 1.0 }
  }),
)

/** Height of the Teacher's Desk top, in px (drawRoom.ts draws it). */
export const TEACHER_DESK_H = 36

/**
 * The Teacher's view: Ollie sits on the front edge of the Teacher's Desk,
 * between the paper and the apple. Just past the desk's front, so he is drawn
 * in front of it. Not in SEATS: nobody else sits here.
 */
export const DESK_SEAT: Seat = { kind: 'desk', x: 2.75, y: TEACHER_DESK.y1 + 0.02, z: TEACHER_DESK_H, ax: 2.75, ay: 3.45 }

// ---------- Game corners ----------

// Old ids kept on purpose: stage = the Star Students board (was the Prize Wheel), match = the Play Corner and its sipa ball (was the Class Garden).
// shop = the Star Shop stall on the left wall, with the pink rug in front of it as a
// welcome mat (buying is not built yet: it opens a Coming soon card). The Buddy Corner
// and its bean bags are gone.
export type ZoneId = 'ollie' | 'shop' | 'stage' | 'match' | 'door'
export const ZONE_IDS: readonly ZoneId[] = ['ollie', 'shop', 'stage', 'match', 'door']

export interface Zone {
  /** Where the Student walks to. */
  spot: { x: number; y: number }
  /** Where its floating label hangs: tile x, y and height in px. */
  label: { x: number; y: number; z: number }
}

export const ZONES: Record<ZoneId, Zone> = {
  ollie: { spot: { x: 3.3, y: 3.55 }, label: { x: OLLIE_AT.x, y: OLLIE_AT.y, z: 150 } },
  // Walk to just in front of the counter, on the edge of the pink rug.
  // The label hangs above and behind the STAR SHOP sign, so the two never cover each other.
  shop: { spot: { x: 1.2, y: 9.0 }, label: { x: 0.6, y: 8.4, z: 200 } },
  stage: { spot: { x: 17.7, y: 2.6 }, label: { x: 17.7, y: 1.15, z: 150 } },
  match: { spot: { x: 21.9, y: 9.9 }, label: { x: BALL_BASKET.x, y: BALL_BASKET.y, z: 95 } },
  door: { spot: { x: 22.25, y: 0.75 }, label: { x: 22.25, y: 0, z: 175 } },
}

/** Things the Student can do when standing close: within `r` tiles of (x, y). */
export type SpotId = 'ollie' | 'board' | 'shop' | 'stage' | 'door'
export const ACTION_SPOTS: readonly { id: SpotId; x: number; y: number; r: number }[] = [
  { id: 'ollie', x: 3.3, y: 3.5, r: 1.4 },
  { id: 'board', x: 7.6, y: 1.7, r: 1.6 },
  // In front of the counter, about 1 tile.
  { id: 'shop', x: 1.2, y: 9.2, r: 1.0 },
  { id: 'stage', x: 17.7, y: 2.4, r: 1.6 },
  { id: 'door', x: 22.25, y: 0.9, r: 1.3 },
]

/** Where the Student starts. */
export const START = { x: 13.6, y: 6.6 }

