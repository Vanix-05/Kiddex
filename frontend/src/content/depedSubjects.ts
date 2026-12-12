/**
 * The subjects a lesson can be about: Math, Science, English and Filipino, Grades 3-6 (the same list as
 * backend/src/content/competencies.ts). All four have DepEd MATATAG learning competencies. Other subjects
 * are outside the study's scope; lessons saved before with another subject keep working, with no competencies.
 */
/** The subjects a Teacher can pick (the same for every grade). */
export const WITH_COMPETENCIES: readonly string[] = ['Math', 'Science', 'English', 'Filipino']

/** True when lessons of this subject and grade get a DepEd competency on every question. */
export const hasCompetencies = (subject: string | null | undefined, grade: number | null | undefined): boolean =>
  !!subject && WITH_COMPETENCIES.includes(subject) && !!grade && grade >= 3 && grade <= 6
