// DepEd subjects and MATATAG learning competencies (Revision step 2, panel: "learning competency per subject").
// KIDDEX supports four DepEd subjects: Math, Science, English and Filipino (Grades 3-6), each with the official
// competency list from the MATATAG curriculum guides: the AI suggests one per question and the Teacher confirms.
// Other subjects are outside the study's scope (decided 2026-12-12). Lessons saved before with another
// subject (e.g. Araling Panlipunan) keep working, with no competencies.
// Keep in sync with frontend/src/content/competencies.ts (subjects only; the list itself is served by the API).
import { MATATAG_COMPETENCIES } from "./matatagCompetencies";

export interface Competency {
  /** Our id, e.g. "MATH4-Q2-11" (subject, grade, quarter, number). */
  id: string;
  subject: string;
  grade: number;
  /** The quarter it is listed under in the guide (SY 2026-27 uses three terms, but the guides list quarters). */
  quarter: number;
  /** Its number in that quarter (Filipino: the order it is listed). */
  number: number;
  /** The guide's own code, e.g. "EN4LR-I-1" (English only), else null. */
  code: string | null;
  /** The learning competency, word for word. */
  text: string;
  /** The sub-skills printed under it (may be ""). */
  details: string;
}

/** The subjects a Teacher can pick, the same for Grades 3 to 6 (all have MATATAG competencies). */
const SUBJECTS = ["Math", "Science", "English", "Filipino"] as const;
export const DEPED_SUBJECTS: Record<number, readonly string[]> = { 3: SUBJECTS, 4: SUBJECTS, 5: SUBJECTS, 6: SUBJECTS };

/** Every subject name any grade can pick. */
export const ALL_DEPED_SUBJECTS = [...new Set(Object.values(DEPED_SUBJECTS).flat())];

/** A question's competency when the Teacher picked "None of these". */
export const NO_COMPETENCY = "none";

const byId = new Map(MATATAG_COMPETENCIES.map((c) => [c.id, c]));

/** The competencies of one subject and grade, in guide order (empty if it has none yet). */
export function competenciesFor(subject: string | null | undefined, grade: number | null | undefined): Competency[] {
  if (!subject || !grade) return [];
  return MATATAG_COMPETENCIES.filter((c) => c.subject === subject && c.grade === grade);
}

/** Does this subject and grade have a competency list? */
export const hasCompetencies = (subject: string | null | undefined, grade: number | null | undefined) =>
  competenciesFor(subject, grade).length > 0;

export const findCompetency = (id: string | null | undefined) => (id ? byId.get(id) : undefined);

/** Is this a valid choice for a question of this subject and grade (a listed id, or "none")? */
export function isCompetencyFor(id: string, subject: string, grade: number): boolean {
  if (id === NO_COMPETENCY) return true;
  const found = byId.get(id);
  return !!found && found.subject === subject && found.grade === grade;
}

/** The short tag the screens show: the guide's code (English), else "Q2 · #11". */
export const competencyLabel = (c: Competency) => c.code ?? `Q${c.quarter} · #${c.number}`;
