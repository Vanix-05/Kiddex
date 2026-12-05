import { describe, expect, it, vi } from 'vitest'
import { findLockerPath } from './lockerPathfind'
import {
  LOCKER_DOORS,
  LOCKER_MAT,
  LOCKER_RD,
  LOCKER_RW,
  LOCKER_START,
  LOCKER_TARGETS,
  LOCKER_UNIT,
  insideLockerFloor,
  isLockerFree,
} from './lockerRoom'
import { LockerWalkController, REDUCED_LOCKER_CUE_S } from './lockerWalker'

describe('Locker room geometry & collision', () => {
  it('keeps the center mat and both front-of-locker arrival spots walkable', () => {
    expect(isLockerFree(LOCKER_START.x, LOCKER_START.y)).toBe(true)
    expect(isLockerFree(LOCKER_MAT.x, LOCKER_MAT.y)).toBe(true)
    expect(isLockerFree(LOCKER_TARGETS.dressUp.spot.x, LOCKER_TARGETS.dressUp.spot.y)).toBe(true)
    expect(isLockerFree(LOCKER_TARGETS.starShop.spot.x, LOCKER_TARGETS.starShop.spot.y)).toBe(true)
  })

  it('blocks perimeter walls, the shared locker body, and both open vented doors', () => {
    // Outside / perimeter walls
    expect(insideLockerFloor(-0.2, 5)).toBe(false)
    expect(insideLockerFloor(10.2, 5)).toBe(false)
    expect(isLockerFree(0.1, 5)).toBe(false)
    expect(isLockerFree(LOCKER_RW - 0.1, 5)).toBe(false)
    expect(isLockerFree(5, 0.1)).toBe(false)
    expect(isLockerFree(5, LOCKER_RD - 0.1)).toBe(false)

    // Locker cabinet body
    expect(isLockerFree((LOCKER_UNIT.x0 + LOCKER_UNIT.x1) / 2, 0.4)).toBe(false)

    // Left open teal door & right open blue-gray door
    expect(isLockerFree(LOCKER_DOORS.dressUp.tx, LOCKER_DOORS.dressUp.ty)).toBe(false)
    expect(isLockerFree(LOCKER_DOORS.starShop.tx, LOCKER_DOORS.starShop.ty)).toBe(false)
  })

  it('finds a collision-free path from behind a door to a locker front', () => {
    const path = findLockerPath(4.8, 0.9, LOCKER_TARGETS.dressUp.spot.x, LOCKER_TARGETS.dressUp.spot.y)
    expect(path).not.toBeNull()
    expect(path!.length).toBeGreaterThanOrEqual(2)
    expect(path!.at(-1)).toEqual(LOCKER_TARGETS.dressUp.spot)
  })
})

describe('LockerWalkController walkable behavior & reduced motion', () => {
  it('starts centered on the mat, walks floor spots, and faces direction of travel', () => {
    const arrived: string[] = []
    const walker = new LockerWalkController({ onArriveLocker: (id) => arrived.push(id) })

    expect(walker.pos).toEqual(LOCKER_START)

    // Tap left-side wooden floor spot: screenDx(1.5 - 5.0, 5.5 - 5.0) = -4.0 < 0 -> faces left (-1)
    expect(walker.tapFloor(1.5, 5.5)).toBe(true)
    expect(walker.face).toBe(-1)
    expect(walker.walking).toBe(true)

    for (let i = 0; i < 60; i++) walker.step(0.05)
    expect(walker.walking).toBe(false)
    expect(walker.pos.x).toBeCloseTo(1.5, 2)
    expect(walker.pos.y).toBeCloseTo(5.5, 2)

    // Tap right-side wooden floor spot: screenDx > 0 -> faces right (+1)
    expect(walker.tapFloor(7.5, 4.0)).toBe(true)
    expect(walker.face).toBe(1)
    expect(arrived).toEqual([])
  })

  it('ignores taps outside the wooden floor diamond', () => {
    const walker = new LockerWalkController({ onArriveLocker: () => {} })
    expect(walker.tapFloor(-1.5, 5.0)).toBe(false)
    expect(walker.tapFloor(5.0, 11.2)).toBe(false)
    expect(walker.pos).toEqual(LOCKER_START)
    expect(walker.walking).toBe(false)
  })

  it('walks to a tapped locker, fires arrival once, and preserves position after return', () => {
    const arrived: string[] = []
    const walker = new LockerWalkController({ onArriveLocker: (id) => arrived.push(id) })

    walker.tapLocker('dressUp')
    for (let i = 0; i < 120 && arrived.length === 0; i++) walker.step(0.05)

    expect(arrived).toEqual(['dressUp'])
    expect(walker.walking).toBe(false)
    expect(walker.pos.x).toBeCloseTo(LOCKER_TARGETS.dressUp.spot.x, 2)
    expect(walker.pos.y).toBeCloseTo(LOCKER_TARGETS.dressUp.spot.y, 2)

    // Stepping longer does not fire arrival a second time
    walker.step(0.5)
    expect(arrived).toEqual(['dressUp'])

    // Companion remains where it stopped instead of resetting to the mat
    expect(walker.pos).not.toEqual(LOCKER_START)
  })

  it('reroutes mid-walk from current position and cancels the previous locker destination', () => {
    const arrived: string[] = []
    const walker = new LockerWalkController({ onArriveLocker: (id) => arrived.push(id) })

    walker.tapLocker('dressUp')
    walker.step(0.3)
    expect(walker.walking).toBe(true)
    const midPos = { ...walker.pos }
    expect(midPos.x).toBeLessThan(LOCKER_START.x)

    // Mid-walk tap on Star Shop cancels Dress Up and routes from current position
    walker.tapLocker('starShop')
    for (let i = 0; i < 120; i++) walker.step(0.05)
    expect(arrived).toEqual(['starShop'])

    // Mid-walk tap on floor cancels pending locker completely
    walker.tapLocker('dressUp')
    walker.step(0.15)
    walker.tapFloor(6.5, 6.8)
    for (let i = 0; i < 120; i++) walker.step(0.05)
    expect(arrived).toEqual(['starShop'])
    expect(walker.pos.x).toBeCloseTo(6.5, 2)
    expect(walker.pos.y).toBeCloseTo(6.8, 2)
  })

  it('honors reduced motion by skipping walk animation and showing a static destination cue', () => {
    const onArrive = vi.fn()
    const walker = new LockerWalkController({ reducedMotion: true, onArriveLocker: onArrive })

    walker.tapFloor(2.5, 6.0)
    expect(walker.walking).toBe(false)
    expect(walker.pos.x).toBeCloseTo(2.5, 2)
    expect(walker.pos.y).toBeCloseTo(6.0, 2)
    expect(walker.face).toBe(-1)
    expect(walker.marker.visible).toBe(true)
    expect(walker.marker.isStatic).toBe(true)

    // Tap Dress Up, then immediately reroute to Star Shop before reduced cue ends
    walker.tapLocker('dressUp')
    expect(walker.pos).toEqual(LOCKER_TARGETS.dressUp.spot)
    expect(walker.marker.isStatic).toBe(true)

    walker.tapLocker('starShop')
    walker.step(REDUCED_LOCKER_CUE_S)
    expect(onArrive).toHaveBeenCalledTimes(1)
    expect(onArrive).toHaveBeenCalledWith('starShop')
    expect(walker.marker.visible).toBe(false)
  })
})
