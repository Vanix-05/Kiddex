import { describe, expect, it } from 'vitest'
import type { LessonFileState, ServerFileType } from '../api/lessonsApi'
import { lessonLink } from './lessonLink'
import { assignedLine, fileFacts, fitsGrade, originalView, packChanged, packSection, startTab, zoomIn, zoomOut, type PackForm } from './lessonFile'

describe('a lesson row in My lessons', () => {
  it('assigned opens the Games page, like ready', () => {
    expect(lessonLink({ id: 'l1', status: 'assigned' })).toBe('/teacher/lessons/l1/games')
    expect(lessonLink({ id: 'l1', status: 'ready' })).toBe('/teacher/lessons/l1/games')
  })
  it('the other steps are as before', () => {
    expect(lessonLink({ id: 'l1', status: 'toCheck' })).toBe('/teacher/lessons/l1/check')
    expect(lessonLink({ id: 'l1', status: 'making' })).toBe('/teacher/lessons/l1/making')
    expect(lessonLink({ id: 'l1', status: 'failed' })).toBe('/teacher/lessons/l1/making')
    expect(lessonLink({ id: 'l1', status: 'draft' })).toBeNull()
  })
})

describe('which Original file screen shows', () => {
  const cases: [ServerFileType, LessonFileState, string][] = [
    ['pdf', 'kept', 'pdf'],
    ['docx', 'kept', 'word'],
    ['pptx', 'kept', 'ppt'],
    ['pdf', 'notKept', 'notKept'],
    ['docx', 'notKept', 'notKept'],
    ['pptx', 'notKept', 'notKept'],
    ['pdf', 'old', 'old'],
    ['docx', 'old', 'old'],
    ['pptx', 'old', 'old'],
  ]
  it.each(cases)('%s, %s → %s', (fileType, state, view) => {
    expect(originalView(fileType, state)).toBe(view)
  })
})

describe('the tab the window opens on', () => {
  it('a kept file opens on Original file', () => {
    expect(startTab('kept')).toBe('file')
  })
  it('a file that was not kept, or an old lesson, opens on Text we read', () => {
    expect(startTab('notKept')).toBe('text')
    expect(startTab('old')).toBe('text')
  })
})

describe('the facts line', () => {
  const now = Date.parse('2026-11-29T10:00:00')
  const base = { createdAt: '2026-11-26T09:00:00', unitCountIsEstimate: false }
  it('pages, one page and slides', () => {
    expect(fileFacts({ ...base, fileName: 'water-cycle.pdf', unitCount: 3, unitLabel: 'page' }, now)).toBe(
      'water-cycle.pdf · 3 pages · uploaded Nov 26',
    )
    expect(fileFacts({ ...base, fileName: 'one.pdf', unitCount: 1, unitLabel: 'page' }, now)).toBe('one.pdf · 1 page · uploaded Nov 26')
    expect(fileFacts({ ...base, fileName: 'water-cycle.pptx', unitCount: 12, unitLabel: 'slide' }, now)).toBe(
      'water-cycle.pptx · 12 slides · uploaded Nov 26',
    )
  })
  it('a Word file uses the page estimate, as at upload', () => {
    expect(fileFacts({ ...base, fileName: 'w.docx', unitCount: 3, unitLabel: 'page', unitCountIsEstimate: true }, now)).toBe(
      'w.docx · about 3 pages · uploaded Nov 26',
    )
  })
})

describe('Save changes on a saved review pack', () => {
  const saved: PackForm = { sectionId: 's1', name: 'Water Cycle Quiz', games: ['quiz-show', 'match-up'], dueDate: '2026-12-04' }
  it('is off while nothing differs', () => {
    expect(packChanged(saved, { ...saved })).toBe(false)
  })
  it('spaces around the name and the games’ order do not count', () => {
    expect(packChanged(saved, { ...saved, name: '  Water Cycle Quiz ', games: ['match-up', 'quiz-show'] })).toBe(false)
  })
  it('is on when the name, games, due date or section differ', () => {
    expect(packChanged(saved, { ...saved, name: 'Water Cycle Review' })).toBe(true)
    expect(packChanged(saved, { ...saved, games: ['quiz-show'] })).toBe(true)
    expect(packChanged(saved, { ...saved, dueDate: '2026-12-11' })).toBe(true)
    expect(packChanged(saved, { ...saved, dueDate: null })).toBe(true)
    expect(packChanged(saved, { ...saved, sectionId: 's2' })).toBe(true)
  })
  it('no due date saved and none picked is the same', () => {
    expect(packChanged({ ...saved, dueDate: null }, { ...saved, dueDate: '' })).toBe(false)
  })
})

describe('small things', () => {
  it('the Assigned line uses done, like Progress', () => {
    expect(assignedLine('4 – Sampaguita', { done: 9, total: 18 })).toBe('Assigned to 4 – Sampaguita · 9 of 18 done')
    expect(assignedLine('4 – Sampaguita')).toBe('Assigned to 4 – Sampaguita')
  })
  it('zoom goes 50% to 200% in steps of 25%', () => {
    expect(zoomIn(1)).toBe(1.25)
    expect(zoomIn(2)).toBe(2)
    expect(zoomOut(0.75)).toBe(0.5)
    expect(zoomOut(0.5)).toBe(0.5)
  })
})

describe('which section a review pack can go to', () => {
  const g4a = { id: 'a', grade: 4 }
  const g4b = { id: 'b', grade: 4 }
  const g3 = { id: 'c', grade: 3 }
  const all = [g4a, g3, g4b]

  it('only a section of the lesson grade fits (an old lesson with no grade fits all)', () => {
    expect(fitsGrade(g4a, 4)).toBe(true)
    expect(fitsGrade(g3, 4)).toBe(false)
    expect(fitsGrade(g3, undefined)).toBe(true)
  })

  it('keeps the picked section when it fits, else the open one, else the first that fits', () => {
    expect(packSection(all, 'b', g4a, 4)).toBe(g4b)
    expect(packSection(all, 'c', g4a, 4)).toBe(g4a)
    expect(packSection(all, 'c', g3, 4)).toBe(g4a)
    expect(packSection([g3], 'c', g3, 4)).toBeUndefined()
    expect(packSection(all, 'c', g4a, undefined)).toBe(g3)
  })
})
