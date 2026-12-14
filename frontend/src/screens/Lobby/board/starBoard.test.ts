import { describe, expect, it } from 'vitest'
import { sampleBoard } from '../../DevLobby/sampleBoard'
import { goalShare, versusLastWeek, weekText } from './starBoard'

describe('Star Students board (Students)', () => {
  it('week label', () => {
    expect(weekText({ from: '2026-12-14', to: '2026-12-20' })).toBe('Dec 14–20')
    expect(weekText({ from: '2026-12-28', to: '2027-01-03' })).toBe('Dec 28 – Jan 3')
  })

  it('bar to the top 10 stays between 0 and 1', () => {
    expect(goalShare(150, 31)).toBeCloseTo(150 / 181)
    expect(goalShare(0, 1)).toBe(0)
    expect(goalShare(0, 0)).toBe(0)
  })

  it('compares with last week only when it helps', () => {
    expect(versusLastWeek(150, 95)).toEqual({ text: '+55 more than last week', up: true })
    expect(versusLastWeek(40, 95)).toEqual({ text: 'Last week: 95 XP', up: false })
    expect(versusLastWeek(0, 0)).toBeNull()
  })

  it('sample board: 10 ranked, the Student private at #14, hidden names stay hidden', () => {
    const b = sampleBoard('week')
    if (b.hidden) throw new Error('hidden')
    expect(b.top).toHaveLength(10)
    expect(b.top.some((k) => k.me)).toBe(false)
    expect(b.others.filter((k) => k.me)).toHaveLength(1)
    expect(b.me.rank).toBe(14)
    expect(b.others.every((k) => !('xp' in k))).toBe(true)
    expect(sampleBoard('hidden')).toEqual({ hidden: true })
    const fresh = sampleBoard('new')
    expect(!fresh.hidden && fresh.top.length).toBe(0)
    if (fresh.hidden || !fresh.lastWeekBoard) throw new Error('no last-week board')
    expect(fresh.lastWeekBoard.top).toHaveLength(10)
    expect(fresh.lastWeekBoard.myRank).toBe(14)
    expect(fresh.lastWeekBoard.others.every((k) => !('xp' in k))).toBe(true)
    const first = sampleBoard('first')
    expect(!first.hidden && first.lastWeekBoard).toBeNull()
  })
})
