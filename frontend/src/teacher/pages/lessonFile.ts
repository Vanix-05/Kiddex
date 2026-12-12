/**
 * The rules of the lesson file window and the saved review pack, as plain functions
 * (no React), so they can be tested on their own.
 */
import type { LessonFileState, ServerFileType, ServerUnitLabel } from '../api/lessonsApi'
import type { AssignInput } from '../api/sectionsApi'
import { fitsGrade, unitsText, uploadedText } from '../data/lessonMapping'
import type { GameId } from '../data/types'

// ---------- The lesson file window ----------

export type FileTab = 'file' | 'text'

/**
 * What the "Original file" tab shows:
 * - pdf: the PDF viewer · word: the Word file as a page · ppt: download only
 * - old: uploaded before KIDDEX kept files · notKept: it couldn't be kept at upload
 */
export type OriginalView = 'pdf' | 'word' | 'ppt' | 'old' | 'notKept'

export function originalView(fileType: ServerFileType, state: LessonFileState): OriginalView {
  if (state === 'old') return 'old'
  if (state === 'notKept') return 'notKept'
  return fileType === 'pdf' ? 'pdf' : fileType === 'docx' ? 'word' : 'ppt'
}

/** A kept file opens on "Original file"; otherwise on "Text we read", so it never opens on an empty box. */
export const startTab = (state: LessonFileState): FileTab => (state === 'kept' ? 'file' : 'text')

/** "water-cycle.pdf · 3 pages · uploaded Nov 26" ("12 slides" for PowerPoint, "about 3 pages" for Word, as at upload). */
export function fileFacts(
  lesson: { fileName: string; unitCount: number; unitLabel: ServerUnitLabel; unitCountIsEstimate: boolean; createdAt: string },
  now = Date.now(),
): string {
  return [lesson.fileName, unitsText(lesson.unitCount, lesson.unitLabel, lesson.unitCountIsEstimate), uploadedText(lesson.createdAt, now)]
    .filter(Boolean)
    .join(' · ')
}

/** PDF zoom: 50% to 200%, in steps of 25%. */
export const ZOOM_MIN = 0.5
export const ZOOM_MAX = 2
export const ZOOM_STEP = 0.25
export const zoomIn = (zoom: number) => Math.min(ZOOM_MAX, Math.round((zoom + ZOOM_STEP) * 100) / 100)
export const zoomOut = (zoom: number) => Math.max(ZOOM_MIN, Math.round((zoom - ZOOM_STEP) * 100) / 100)

// ---------- The saved review pack (Games, right page) ----------

/** What the pack form holds now, or what is saved. */
export type PackForm = AssignInput & { sectionId: string }

const sameGames = (a: GameId[], b: GameId[]) => a.length === b.length && a.every((g) => b.includes(g))

/**
 * "Save changes" is on only when the name, games, due date (or section) differ from
 * the saved pack. Spaces around the name don't count, and neither does the games' order.
 */
export function packChanged(saved: PackForm, now: PackForm): boolean {
  return (
    saved.name.trim() !== now.name.trim() ||
    !sameGames(saved.games, now.games) ||
    (saved.dueDate ?? null) !== (now.dueDate || null) ||
    saved.sectionId !== now.sectionId
  )
}

/** "Assigned to 4 – Sampaguita · 9 of 18 done" (the numbers as Progress shows them; none while they load). */
export function assignedLine(section: string, done?: { done: number; total: number }): string {
  return done ? `Assigned to ${section} · ${done.done} of ${done.total} done` : `Assigned to ${section}`
}

// ---------- Which section a review pack can go to ----------

/**
 * A lesson only goes to a section of the grade it was made for (its questions and DepEd
 * competencies are for that grade; the server answers 409 WRONG_GRADE otherwise).
 * Very old lessons with no grade can go anywhere. (The rule lives with the lesson mapping.)
 */
export { fitsGrade }

/**
 * The section the pack goes to: the one picked if it fits, else the open section if it
 * fits, else the first section that fits (undefined when none does).
 */
export function packSection<S extends { id: string; grade: number }>(
  sections: readonly S[],
  pickedId: string,
  active: S | undefined,
  lessonGrade: number | undefined,
): S | undefined {
  const fits = (s: S) => fitsGrade(s, lessonGrade)
  return sections.find((s) => s.id === pickedId && fits(s)) ?? (active && fits(active) ? active : sections.find(fits))
}
