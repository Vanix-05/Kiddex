// What the Teacher screens get for a lesson: the list row and the full lesson.
// The lesson text (units) is only sent when asked for (the "See the text" window).
// fileKey (where the original file is kept) is NEVER sent: the screens get only file.state.
import { canReadPictures } from "./pictures/readLessonPictures";
import { CARD_TYPE_FOR_GAME, MIN_CARDS, type GameId } from "../content/questionCard";
import type { Lesson, LessonSummary, Question } from "../store/lessonStore";
import { messageForCode } from "./lessonErrors";
import { MINUTES_PER_GAME } from "./limits";

function counts(questions: Question[]) {
  return {
    total: questions.length,
    toCheck: questions.filter((q) => q.status === "draft").length,
    approved: questions.filter((q) => q.status === "approved").length,
    flaggedLeft: questions.filter((q) => q.flag && !q.flagChecked).length,
  };
}

/**
 * One row of GET /api/lessons. playedBy = how many different Students played it: the
 * screens offer Archive when it is above 0, Delete when it is 0.
 */
export function lessonListItem(lesson: LessonSummary, questions: Question[], playedBy: number) {
  return {
    id: lesson.id,
    topic: lesson.topic,
    subject: lesson.subject,
    // The section grade it was made for (null until Make questions): each section tab lists its own grade.
    grade: lesson.grade,
    fileName: lesson.fileName,
    fileType: lesson.fileType,
    unitLabel: lesson.unitLabel,
    unitCount: lesson.unitCount,
    unitCountIsEstimate: lesson.unitCountIsEstimate,
    wordCount: lesson.wordCount,
    status: lesson.status,
    games: lesson.games,
    createdAt: lesson.createdAt,
    counts: counts(questions),
    playedBy,
    hasFile: Boolean(lesson.fileKey),
  };
}

/** One row of GET /api/lessons/archived: a list row plus when it was archived. */
export function archivedListItem(lesson: LessonSummary, questions: Question[], playedBy: number) {
  return { ...lessonListItem(lesson, questions, playedBy), archivedAt: lesson.archivedAt };
}

/**
 * The original file, for the screens:
 * - kept: it is in the store (GET /api/lessons/:id/file)
 * - notKept: uploaded after files were kept, but it couldn't be (note says why)
 * - old: uploaded before files were kept
 */
export function lessonFileState(lesson: Pick<LessonSummary, "fileKey" | "fileNote">) {
  if (lesson.fileKey) return { state: "kept" as const, note: null };
  if (lesson.fileNote) return { state: "notKept" as const, note: lesson.fileNote };
  return { state: "old" as const, note: null };
}

/** GET /api/lessons/:id (and the answer of approve-all). */
export function lessonDetail(
  lesson: Lesson,
  questions: Question[],
  withText: boolean,
  line?: { position: number; gamesAhead: number },
) {
  const { units, ownerId: _ownerId, fileKey: _fileKey, fileNote: _fileNote, ...fields } = lesson;

  const summary: Partial<Record<GameId, { count: number; needed: number; enough: boolean }>> = {};
  for (const game of lesson.games) {
    const count = questions.filter((q) => q.type === CARD_TYPE_FOR_GAME[game]).length;
    summary[game] = { count, needed: MIN_CARDS[game], enough: count >= MIN_CARDS[game] };
  }

  return {
    ...fields,
    seconds:
      lesson.status === "making" && lesson.makingStartedAt
        ? Math.round((Date.now() - Date.parse(lesson.makingStartedAt)) / 1000)
        : null,
    // Waiting in line: "#2 in line, about 2 minutes" (about 1 minute per game ahead, at least 1).
    queue:
      lesson.status === "making" && lesson.makingStep === "queued" && line
        ? { position: line.position, minutes: Math.max(1, line.gamesAhead * MINUTES_PER_GAME) }
        : null,
    error: lesson.status === "failed" && lesson.errorCode
      ? { code: lesson.errorCode, message: messageForCode(lesson.errorCode) }
      : null,
    file: lessonFileState(lesson),
    // gq-4: true while the AI may still read this lesson's pictures (before or during making).
    picturesReadable: canReadPictures(lesson),
    counts: counts(questions),
    summary,
    questions,
    ...(withText ? { units } : {}),
  };
}
