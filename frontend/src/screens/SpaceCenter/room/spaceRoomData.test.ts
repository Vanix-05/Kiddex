import { describe, expect, it } from 'vitest'
import { pathfinderFor } from '../../Lobby/game/pathfind'
import { SPACE_STATIONS } from '../spaceData'
import { GUIDES_SPOT, SPACE_ROOM, SPACE_START, SPACE_STATION_SPOTS, THEATER_SPOT } from './spaceRoomData'

describe('Space Center physical museum layout & walkability', () => {
  it('places starting spot, guides, theater, and all 6 exhibit spots on free floor tiles', () => {
    expect(SPACE_ROOM.isFree(SPACE_START.x, SPACE_START.y)).toBe(true)
    expect(SPACE_ROOM.isFree(GUIDES_SPOT.x, GUIDES_SPOT.y)).toBe(true)
    expect(SPACE_ROOM.isFree(THEATER_SPOT.x, THEATER_SPOT.y)).toBe(true)

    for (const s of SPACE_STATIONS) {
      const spot = SPACE_STATION_SPOTS[s.id].spot
      expect(SPACE_ROOM.isFree(spot.x, spot.y)).toBe(true)
    }
  })

  it('allows walking from entrance to every exhibit, Astronaut/Kitty guides, and Story Theater', () => {
    const pf = pathfinderFor(SPACE_ROOM)
    const guidesPath = pf.findPath(SPACE_START.x, SPACE_START.y, GUIDES_SPOT.x, GUIDES_SPOT.y)
    const theaterPath = pf.findPath(SPACE_START.x, SPACE_START.y, THEATER_SPOT.x, THEATER_SPOT.y)
    expect(guidesPath?.length ?? 0).toBeGreaterThan(0)
    expect(theaterPath?.length ?? 0).toBeGreaterThan(0)

    for (const s of SPACE_STATIONS) {
      const spot = SPACE_STATION_SPOTS[s.id].spot
      const path = pf.findPath(SPACE_START.x, SPACE_START.y, spot.x, spot.y)
      expect(path?.length ?? 0).toBeGreaterThan(0)
    }
  })
})
