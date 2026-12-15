import { describe, expect, it } from 'vitest'
import { ALL_OPEN, LANE_W, laneUnder, laneX, MIDDLE, nearestLane, openLanes, ROAD_X, stepLane, WORLD_W } from './road'

describe('Jeepney road', () => {
  it('has 4 lanes centered in the world', () => {
    expect(ROAD_X * 2 + LANE_W * 4).toBe(WORLD_W)
    expect(laneX(0)).toBe(ROAD_X + LANE_W / 2)
    expect(MIDDLE).toBe((laneX(1) + laneX(2)) / 2)
  })

  it('finds the lane under a point', () => {
    expect(laneUnder(laneX(2))).toBe(2)
    expect(laneUnder(ROAD_X - 1)).toBeNull()
    expect(laneUnder(ROAD_X + LANE_W * 4)).toBeNull()
  })

  it('settles in the nearest open lane', () => {
    expect(nearestLane(laneX(1) + 20, ALL_OPEN)).toBe(1)
    expect(nearestLane(laneX(0), [false, true, true, true])).toBe(1)
    expect(nearestLane(MIDDLE + 1, ALL_OPEN)).toBe(2)
    expect(nearestLane(MIDDLE, [false, false, false, false])).toBeNull()
  })

  it('steps one lane at a time, skipping closed lanes', () => {
    expect(stepLane(1, -1, ALL_OPEN)).toBe(0)
    expect(stepLane(1, 1, [true, true, false, true])).toBe(3)
    expect(stepLane(0, -1, ALL_OPEN)).toBe(0)
    expect(stepLane(3, 1, ALL_OPEN)).toBe(3)
  })

  it('closes the coned lane and the empty fourth lane', () => {
    expect(openLanes(['a', 'b', 'c', 'd'], 'b')).toEqual([true, false, true, true])
    expect(openLanes(['a', 'b', 'c'], null)).toEqual([true, true, true, false])
  })
})
