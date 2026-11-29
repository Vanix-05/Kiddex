import { lessonStepPath } from '../planner/pages'
import type { LessonStatus } from '../data/types'

/**
 * Where a lesson row in My lessons goes: being made (or failed) → Making, questions
 * to check → Check, approved (ready or assigned) → Games. A draft opens nothing.
 */
export const lessonLink = (l: { id: string; status: LessonStatus }) =>
  l.status === 'making' || l.status === 'failed'
    ? lessonStepPath(l.id, 'making')
    : l.status === 'toCheck'
      ? lessonStepPath(l.id, 'check')
      : l.status === 'ready' || l.status === 'assigned'
        ? lessonStepPath(l.id, 'games')
        : null
