// DepEd subjects and MATATAG learning competencies (Revision step 2, panel: "learning competency per subject").
// Every lesson has one DepEd subject. Math, Science, English and Filipino (Grades 3-6) have the official
// competency list from the MATATAG curriculum guides: the AI suggests one per question and the Teacher confirms.
// The other subjects can be picked, but have no competencies yet.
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

/** The DepEd subjects a Teacher can pick (MATATAG curriculum, DepEd Order No. 10, s. 2024). */
export const DEPED_SUBJECTS: Record<number, readonly string[]> = {
  3: ["Math", "Science", "English", "Filipino", "Makabansa", "GMRC"],
  4: ["Math", "Science", "English", "Filipino", "Araling Panlipunan", "EPP", "MAPEH", "GMRC"],
  5: ["Math", "Science", "English", "Filipino", "Araling Panlipunan", "EPP", "MAPEH", "GMRC"],
  6: ["Math", "Science", "English", "Filipino", "Araling Panlipunan", "EPP", "MAPEH", "GMRC"],
};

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
