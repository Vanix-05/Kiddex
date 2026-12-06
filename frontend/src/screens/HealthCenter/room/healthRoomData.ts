/**
 * The Health Center room as data, in floor tiles (like the classroom's room.ts):
 * its size, what blocks walking, the 4 stations and where Balmond stands.
 * drawHealthRoom.ts draws from the same numbers.
 */
import type { FloorPlan, Rect } from '../../Lobby/game/room'
import type { StationId } from '../healthCenterData'

export const HW = 13
export const HD = 10
const RADIUS = 0.3
const EDGE = 0.35

const rect = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x0, y0, x1, y1 })

/** Against the left wall, under the Body Map poster. */
export const BENCH = rect(0, 5, 0.8, 8)
/** Against the back wall, under the mirror. */
export const SINK = rect(1.7, 0, 3.0, 0.75)
export const SINK_H = 50
/** The table with the food tray. */
export const TRAY_TABLE = rect(2.8, 7.0, 4.3, 8.0)
export const TRAY_TABLE_H = 38
/** Against the back wall. */
export const EXAM_BED = rect(5.6, 0, 8.0, 1.1)
export const EXAM_BED_H = 34
/** The first-aid cabinet on the back wall (What Should You Do?), standing on the floor. */
export const CABINET = rect(9.4, 0, 10.8, 0.6)
export const CABINET_H = 120

export const PLANTS: readonly { x: number; y: number }[] = [
  { x: 12.4, y: 9.4 },
  { x: 0.6, y: 9.4 },
  { x: 12.5, y: 1.6 },
  { x: 4.6, y: 0.5 },
  { x: 8.7, y: 0.5 },
]
const PLANT_R = 0.35

/** Balmond, the greeter, on the round rug. */
export const BALMOND = { x: 7.6, y: 5.0 }
const BALMOND_SOLID = rect(7.25, 4.7, 7.95, 5.3)

const SOLIDS: readonly Rect[] = [
  BENCH,
  SINK,
  TRAY_TABLE,
  EXAM_BED,
  CABINET,
  BALMOND_SOLID,
  ...PLANTS.map((p) => rect(p.x - PLANT_R, p.y - PLANT_R, p.x + PLANT_R, p.y + PLANT_R)),
]

function isFree(x: number, y: number): boolean {
  if (x < EDGE || y < EDGE || x > HW - EDGE || y > HD - EDGE) return false
  for (const s of SOLIDS) {
    if (x > s.x0 - RADIUS && x < s.x1 + RADIUS && y > s.y0 - RADIUS && y < s.y1 + RADIUS) return false
  }
  return true
}

export const HEALTH_ROOM: FloorPlan = { w: HW, d: HD, isFree, floorHeight: () => 0 }

export const insideHealthRoom = (x: number, y: number) => x > 0 && y > 0 && x < HW && y < HD

export interface StationSpot {
  /** Where the Student walks to (tapping the station's label). */
  spot: { x: number; y: number }
  /** Close enough to start it (tiles). */
  r: number
  /** Where its label hangs over the station: tile x, y and height in px. */
  label: { x: number; y: number; z: number }
}

export const STATION_SPOTS: Record<StationId, StationSpot> = {
  // The poster hangs on the left wall above the bench.
  bodyMap: { spot: { x: 1.5, y: 6.0 }, r: 1.3, label: { x: 0.6, y: 6.5, z: 70 } },
  washHands: { spot: { x: 2.35, y: 1.5 }, r: 1.2, label: { x: 2.35, y: 0.6, z: 80 } },
  healthyTray: { spot: { x: 4.9, y: 7.5 }, r: 1.1, label: { x: 3.55, y: 7.5, z: 72 } },
  whatToDo: { spot: { x: 10.1, y: 1.5 }, r: 1.3, label: { x: 10.1, y: 0.6, z: 135 } },
}

/** Talk to Balmond from this close (tiles). */
export const BALMOND_NEAR = 1.6
/** Where the Student stands to talk (tapping Balmond walks here). */
export const BALMOND_SPOT = { x: 6.5, y: 5.5 }

/** Where the Student starts: by the door, just in front of Balmond. */
export const HEALTH_START = { x: 6.7, y: 7.1 }
