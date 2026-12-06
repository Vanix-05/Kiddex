import { describe, expect, it } from 'vitest'
import { pathfinderFor } from '../../Lobby/game/pathfind'
import { STATIONS } from '../healthCenterData'
import { BALMOND, BALMOND_NEAR, BALMOND_SPOT, HEALTH_ROOM, HEALTH_START, STATION_SPOTS } from './healthRoomData'

const { findPath } = pathfinderFor(HEALTH_ROOM)

describe('Health Center room', () => {
  it('has a spot for every station', () => {
    expect(Object.keys(STATION_SPOTS).sort()).toEqual(STATIONS.map((s) => s.id).sort())
  })

  it('lets the Student stand at the start, every station and by Balmond', () => {
    for (const p of [HEALTH_START, BALMOND_SPOT, ...Object.values(STATION_SPOTS).map((s) => s.spot)]) {
      expect(HEALTH_ROOM.isFree(p.x, p.y)).toBe(true)
    }
    expect(HEALTH_ROOM.isFree(BALMOND.x, BALMOND.y)).toBe(false)
  })

  it('can walk from the start to every station and to Balmond', () => {
    for (const p of [BALMOND_SPOT, ...Object.values(STATION_SPOTS).map((s) => s.spot)]) {
      const path = findPath(HEALTH_START.x, HEALTH_START.y, p.x, p.y)
      expect(path).not.toBeNull()
      expect(path!.at(-1)).toEqual(p)
    }
  })

  it('starts the Student near nothing, and Balmond is close enough to talk from her spot', () => {
    for (const s of Object.values(STATION_SPOTS)) {
      expect(Math.hypot(HEALTH_START.x - s.spot.x, HEALTH_START.y - s.spot.y)).toBeGreaterThan(s.r)
    }
    expect(Math.hypot(HEALTH_START.x - BALMOND.x, HEALTH_START.y - BALMOND.y)).toBeGreaterThan(BALMOND_NEAR)
    expect(Math.hypot(BALMOND_SPOT.x - BALMOND.x, BALMOND_SPOT.y - BALMOND.y)).toBeLessThan(BALMOND_NEAR)
  })
})
