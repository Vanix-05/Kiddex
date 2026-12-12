/**
 * The DepEd subjects a lesson can be about (Revision step 2), the same list as
 * backend/src/content/competencies.ts. Grade 3 follows the MATATAG Key Stage 1 subjects
 * (Makabansa instead of Araling Panlipunan, no EPP or MAPEH yet); Grades 4-6 the Key Stage 2 subjects.
 * Only Math, Science, English and Filipino have DepEd learning competencies in KIDDEX so far.
 */
const GRADE_3 = ['Math', 'Science', 'English', 'Filipino', 'Makabansa', 'GMRC'] as const
const GRADES_4_TO_6 = ['Math', 'Science', 'English', 'Filipino', 'Araling Panlipunan', 'EPP', 'MAPEH', 'GMRC'] as const

export const WITH_COMPETENCIES: readonly string[] = ['Math', 'Science', 'English', 'Filipino']

/** The subjects for a section's grade (Grades 4-6 list for any other grade). */
export const depedSubjectsFor = (grade: number | null | undefined): readonly string[] => (grade === 3 ? GRADE_3 : GRADES_4_TO_6)

/** True when lessons of this subject and grade get a DepEd competency on every question. */
export const hasCompetencies = (subject: string | null | undefined, grade: number | null | undefined): boolean =>
  !!subject && WITH_COMPETENCIES.includes(subject) && !!grade && grade >= 3 && grade <= 6
