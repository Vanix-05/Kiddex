import { describe, expect, it } from 'vitest'
import type { OverviewSection } from './adminApi'
import { activePercent, bandOf, mostHelp, roundsChange, sectionLabel, sortSections, weekText } from './overview'

const sec = (name: string, grade: number, needHelp: number | null, mastery: number | null, activeThisWeek = 10, students = 40): OverviewSection => ({
  id: name,
  grade,
  name,
  teacherId: 't',
  teacherName: 'Ms. Cruz',
  teacherActive: true,
  students,
  activeThisWeek,
  measured: mastery === null ? 2 : 30,
  mastery,
  needHelp,
  away: 0,
})

describe('School overview rules', () => {
  it('uses the DepEd cut-offs', () => {
    expect([64, 65, 74, 75, 79, 80, 89, 90].map(bandOf)).toEqual([
      'emerging', 'developing', 'developing', 'connecting', 'connecting', 'benchmarking', 'benchmarking', 'advancing',
    ])
  })

  it('names a section like the planner', () => {
    expect(sectionLabel({ grade: 5, name: 'Rizal' })).toBe('Grade 5 – Rizal')
  })

  it('picks the 3 sections with the most Students who need help, never hidden or 0', () => {
    const list = [sec('A', 4, 3, 80), sec('B', 5, 14, 63), sec('C', 3, null, null), sec('D', 6, 0, 90), sec('E', 3, 11, 66), sec('F', 6, 10, 69)]
    expect(mostHelp(list).map((s) => s.name)).toEqual(['B', 'E', 'F'])
    expect(mostHelp([sec('C', 3, null, null), sec('D', 6, 0, 90)])).toEqual([])
  })

  it('sorts by need help (most first), mastery (lowest first), active share, or section, hidden last', () => {
    const list = [sec('A', 4, 3, 80, 30), sec('B', 5, 14, 63, 20), sec('C', 3, null, null, 1, 33), sec('D', 6, 0, 90, 39)]
    expect(sortSections(list, 'needHelp').map((s) => s.name)).toEqual(['B', 'A', 'D', 'C'])
    expect(sortSections(list, 'mastery').map((s) => s.name)).toEqual(['B', 'A', 'D', 'C'])
    expect(sortSections(list, 'active').map((s) => s.name)).toEqual(['C', 'B', 'A', 'D'])
    expect(sortSections(list, 'section').map((s) => s.name)).toEqual(['C', 'A', 'B', 'D'])
  })

  it('says how rounds changed from last week', () => {
    expect(roundsChange(1284, 972)).toBe('+312 from last week')
    expect(roundsChange(10, 50)).toBe('−40 from last week')
    expect(roundsChange(5, 5)).toBe('Same as last week')
  })

  it('writes the week in plain words', () => {
    expect(weekText('2026-12-14', '2026-12-20')).toBe('This week: Mon Dec 14 – Sun Dec 20')
  })

  it('works out the active share safely', () => {
    expect(activePercent({ activeThisWeek: 24, students: 45 })).toBe(53)
    expect(activePercent({ activeThisWeek: 0, students: 0 })).toBe(0)
  })
})
