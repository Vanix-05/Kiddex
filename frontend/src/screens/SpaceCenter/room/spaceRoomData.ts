import type { FloorPlan, Rect } from '../../Lobby/game/room'
import type { SpaceStationId } from '../spaceData'

export const SW = 18
export const SD = 13
const RADIUS = 0.3
const EDGE = 0.35

const rect = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x0, y0, x1, y1 })

/** Suspended Solar System Orrery plinth at the heart of the museum. */
export const ORRERY = { x: 9.0, y: 6.4, solid: rect(8.2, 5.7, 9.8, 7.1) }

/** Reception / Information desk near the front-left entrance. */
export const RECEPTION_DESK = rect(4.0, 10.6, 6.2, 11.6)
export const RECEPTION_DESK_H = 44

/** Story Theater & Certificate Showcase kiosk (right-front entrance). */
export const THEATER_KIOSK = rect(11.4, 11.1, 13.5, 12.1)
export const THEATER_SPOT = { x: 11.0, y: 10.3 }
export const THEATER_NEAR = 1.6

/** Astronaut Guide & Kitty standing beside Reception. */
export const GUIDES = { x: 5.1, y: 9.7 }
export const GUIDES_SOLID = rect(4.5, 9.3, 5.7, 10.1)
export const GUIDES_SPOT = { x: 6.2, y: 9.7 }
export const GUIDES_NEAR = 1.8

/** Physical footprints of the 6 interactive exhibits. */
export const EXHIBIT_RECTS: Record<SpaceStationId, Rect> = {
  origins: rect(0, 4.4, 1.35, 7.3),
  sun: rect(1.7, 0, 4.0, 1.5),
  planets: rect(6.1, 0, 11.9, 1.25),
  'earth-moon': rect(14.0, 0, 16.4, 1.5),
  gravity: rect(16.1, 4.3, 17.85, 7.0),
  challenge: rect(15.2, 9.1, 17.45, 11.3),
}

export const CORNERS_PLANTS: readonly { x: number; y: number }[] = [
  { x: 0.6, y: 0.6 },
  { x: 17.35, y: 0.6 },
  { x: 0.6, y: 12.3 },
  { x: 17.35, y: 12.3 },
]
const PLANT_R = 0.34

const SOLIDS: readonly Rect[] = [
  ORRERY.solid,
  RECEPTION_DESK,
  THEATER_KIOSK,
  GUIDES_SOLID,
  ...Object.values(EXHIBIT_RECTS),
  ...CORNERS_PLANTS.map((p) => rect(p.x - PLANT_R, p.y - PLANT_R, p.x + PLANT_R, p.y + PLANT_R)),
]

function isFree(x: number, y: number): boolean {
  if (x < EDGE || y < EDGE || x > SW - EDGE || y > SD - EDGE) return false
  for (const s of SOLIDS) {
    if (x > s.x0 - RADIUS && x < s.x1 + RADIUS && y > s.y0 - RADIUS && y < s.y1 + RADIUS) return false
  }
  return true
}

export const SPACE_ROOM: FloorPlan = { w: SW, d: SD, isFree, floorHeight: () => 0 }

export const insideSpaceRoom = (x: number, y: number) => x > 0 && y > 0 && x < SW && y < SD

export interface SpaceStationSpot {
  /** Clear standing spot in front of the exhibit. */
  spot: { x: number; y: number }
  /** Proximity radius (tiles) for showing the "Explore" prompt. */
  r: number
  /** World anchor position (tiles + height px) for the floating station label pill. */
  label: { x: number; y: number; z: number }
}

export const SPACE_STATION_SPOTS: Record<SpaceStationId, SpaceStationSpot> = {
  origins: { spot: { x: 2.25, y: 5.85 }, r: 1.55, label: { x: 0.72, y: 5.85, z: 122 } },
  sun: { spot: { x: 2.85, y: 2.35 }, r: 1.5, label: { x: 2.85, y: 0.78, z: 126 } },
  planets: { spot: { x: 9.0, y: 2.1 }, r: 1.65, label: { x: 9.0, y: 0.72, z: 130 } },
  'earth-moon': { spot: { x: 15.1, y: 2.35 }, r: 1.5, label: { x: 15.2, y: 0.78, z: 126 } },
  gravity: { spot: { x: 15.15, y: 5.65 }, r: 1.55, label: { x: 16.95, y: 5.65, z: 136 } },
  challenge: { spot: { x: 14.3, y: 9.9 }, r: 1.6, label: { x: 16.3, y: 10.1, z: 126 } },
}

/** Student starts near the cosmic entrance mat in front of the Reception Desk & Astronaut/Kitty. */
export const SPACE_START = { x: 8.6, y: 10.9 }
