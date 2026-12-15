import { describe, expect, it } from 'vitest'
import { clampX, LANE_W, laneUnder, laneX, MIDDLE, nearestLane, openLanes, ROAD_X, stepLane, VIEW } from './road'

const all = [true, true, true, true]

describe('Jeepney road', () => {
  it('has 4 lanes centered in the view', () => {
    expect(ROAD_X * 2 + LANE_W * 4).toBe(VIEW.w)
    expect(laneX(0)).toBe(ROAD_X + LANE_W / 2)
    expect(MIDDLE).toBe((laneX(1) + laneX(2)) / 2)
  })

  it('finds the lane under a point', () => {
    expect(laneUnder(laneX(2))).toBe(2)
    expect(laneUnder(ROAD_X - 1)).toBeNull()
    expect(laneUnder(ROAD_X + LANE_W * 4)).toBeNull()
  })

  it('keeps the jeepney on the road', () => {
    expect(clampX(0)).toBe(laneX(0))
    expect(clampX(VIEW.w)).toBe(laneX(3))
  })

  it('settles in the nearest open lane', () => {
    expect(nearestLane(laneX(1) + 20, all)).toBe(1)
    expect(nearestLane(laneX(0), [false, true, true, true])).toBe(1)
    expect(nearestLane(MIDDLE + 1, all)).toBe(2)
    expect(nearestLane(MIDDLE, [false, false, false, false])).toBeNull()
  })

  it('steps one lane at a time, skipping closed lanes', () => {
    expect(stepLane(null, -1, all)).toBe(1)
    expect(stepLane(null, 1, all)).toBe(2)
    expect(stepLane(1, 1, [true, true, false, true])).toBe(3)
    expect(stepLane(0, -1, all)).toBe(0)
    expect(stepLane(null, -1, [true, false, true, true])).toBe(0)
  })

  it('closes the coned lane and the empty fourth lane', () => {
    expect(openLanes(['a', 'b', 'c', 'd'], 'b')).toEqual([true, false, true, true])
    expect(openLanes(['a', 'b', 'c'], null)).toEqual([true, true, true, false])
  })
})
