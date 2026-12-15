import type { Student, StudentFilter } from '../data/types'

/** My Students' filter pills: All, Registered, Not yet, Need help, No parent form (step 1b). */
export const matches = (s: Student, f: StudentFilter) =>
  f === 'all' ||
  (f === 'registered' ? s.registered : f === 'notYet' ? !s.registered : f === 'noForm' ? !s.parentForm : !!s.needsHelp)
