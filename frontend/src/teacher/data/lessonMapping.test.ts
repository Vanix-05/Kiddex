import { describe, expect, it } from 'vitest'
import { fitsGrade, lessonsForSection } from './lessonMapping'

describe('which lessons a section tab lists', () => {
  const lessons = [
    { id: 'g4', grade: 4 },
    { id: 'g3', grade: 3 },
    { id: 'new', grade: null },
    { id: 'old' },
  ]

  it('lists the section grade and the lessons with no grade yet', () => {
    expect(lessonsForSection(lessons, { grade: 4 }).map((l) => l.id)).toEqual(['g4', 'new', 'old'])
    expect(lessonsForSection(lessons, { grade: 3 }).map((l) => l.id)).toEqual(['g3', 'new', 'old'])
  })

  it('lists everything when there is no section', () => {
    expect(lessonsForSection(lessons, undefined)).toHaveLength(4)
  })

  it('a lesson with no grade fits every section', () => {
    expect(fitsGrade({ grade: 5 }, null)).toBe(true)
    expect(fitsGrade({ grade: 5 }, undefined)).toBe(true)
    expect(fitsGrade({ grade: 5 }, 4)).toBe(false)
  })
})
