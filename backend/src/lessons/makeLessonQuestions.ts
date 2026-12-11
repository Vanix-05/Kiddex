// Puts a stored lesson in line for the AI, makes its questions when its turn comes, and saves them.
// Used by POST /api/lessons/:lessonId/generate (runs in the background) and by `npm run make-questions`.
// The checks (not found, already making, has questions, not enough text, daily limit, line full)
// happen right away, before anything starts. Only counts and timings are logged.
//
// The line: ONE lesson at a time, oldest first (Groq's free plan has one shared per-minute
// budget, so two at once would only make both wait). The line is kept in the database
// (status "making", makingStep "queued", queuedAt), so it survives a server restart:
// pumpLine() runs after each tap, after each lesson, and every minute (src/index.ts).
import type { AiProviderName } from "../config/env";
import type { GameId } from "../content/questionCard";
import { env } from "../config/env";
import { phDay } from "../games/streak";
import { AppError } from "../middleware/AppError";
import type { Lesson, MakingStep } from "../store/lessonStore";
import {
  countAiUses,
  countMaking,
  getLesson,
  listQuestions,
  noteAiUse,
  saveQuestions,
  startMakingLesson,
  takeNextInLine,
  updateLesson,
  wasCountedToday,
} from "../store/lessonStore";
import { generateQuestions, type GenerateResult } from "./generateQuestions";
import { lessonErrors } from "./lessonErrors";
import { canReadPictures, readLessonPictures } from "./pictures/readLessonPictures";

/** More lessons than this waiting at once: "try again in a few minutes" (LINE_FULL). */
export const MAX_IN_LINE = 30;

/** The start of today in the Philippines (UTC+8, no daylight saving). */
export function startOfPhDay(now = new Date()): Date {
  return new Date(`${phDay(now)}T00:00:00+08:00`);
}

/** How many lessons this Teacher may still send to the AI today. */
export async function lessonsLeftToday(teacherId: string, now = new Date()) {
  const used = await countAiUses(teacherId, startOfPhDay(now));
  const limit = env.teacherDailyLessons;
  return { used, limit, left: Math.max(0, limit - used) };
}

export interface MakeInput {
  topic: string;
  subject: string;
  grade: number;
  games: GameId[];
  /** Overrides AI_ORDER (test command only). */
  order?: AiProviderName[];
}

export type MakeOutcome = { ok: true; result: GenerateResult } | { ok: false; code: string };

/** What each lesson in line was asked for (lost on restart: then it is read back from the lesson). */
const inputs = new Map<string, MakeInput>();
/** Resolves `finished` for lessons started in this server run. */
const waiters = new Map<string, (outcome: MakeOutcome) => void>();
let running = false;

/**
 * Checks the lesson and the Teacher's daily limit, puts the lesson in line ("making", step
 * "queued") and starts the line. Throws an AppError right away if it cannot.
 * `finished` resolves when this lesson's questions are done (or failed).
 */
export async function startMaking(
  ownerId: string,
  lessonId: string,
  input: MakeInput,
): Promise<{ finished: Promise<MakeOutcome> }> {
  const lesson = await getLesson(ownerId, lessonId);
  if (!lesson) throw lessonErrors.lessonNotFound();
  if (lesson.status === "making") throw lessonErrors.alreadyMaking();
  if ((await listQuestions(ownerId, lessonId)).length) throw lessonErrors.alreadyHasQuestions();
  // Almost no text (a scanned page): only OK when the AI can read its pictures first.
  if (lesson.textLevel === "none" && !canReadPictures(lesson)) throw lessonErrors.notEnoughText();

  const now = new Date();
  const today = startOfPhDay(now);
  // "Try again" on a lesson already counted today is free.
  const usedUp = (await countAiUses(ownerId, today)) >= env.teacherDailyLessons;
  if (usedUp && !(await wasCountedToday(ownerId, lessonId, today))) throw lessonErrors.dailyLimit();
  if ((await countMaking()) >= MAX_IN_LINE) throw lessonErrors.lineFull();

  // Only if it is not "making" yet, so two clicks at the same time can't both start.
  const queued = await startMakingLesson(ownerId, lessonId, {
    topic: input.topic,
    subject: input.subject,
    grade: input.grade,
    games: input.games,
    makingStep: "queued",
    queuedAt: now.toISOString(),
    makingStartedAt: null,
    errorCode: null,
  });
  if (!queued) throw lessonErrors.alreadyMaking();
  await noteAiUse(ownerId, lessonId, today);
  inputs.set(lessonId, input);

  const finished = new Promise<MakeOutcome>((resolve) => waiters.set(lessonId, resolve));
  console.log(`[questions] in line: ${input.games.join(", ")}, grade ${input.grade}, ${queued.wordCount} words`);
  void pumpLine();
  return { finished };
}

/**
 * Makes the next lesson in line, then the next, until the line is empty. Does nothing when
 * a lesson is already being made in this server. Never throws.
 */
export async function pumpLine(): Promise<void> {
  if (running) return;
  running = true;
  try {
    for (;;) {
      let lesson: Lesson | undefined;
      try {
        lesson = await takeNextInLine();
      } catch {
        return; // the database is not reachable: the next pump (every minute) tries again
      }
      if (!lesson) return;
      const input = inputs.get(lesson.id) ?? {
        topic: lesson.topic ?? "",
        subject: lesson.subject ?? "",
        grade: lesson.grade ?? 4,
        games: lesson.games,
      };
      inputs.delete(lesson.id);
      const outcome = await makeNow(lesson, input);
      waiters.get(lesson.id)?.(outcome);
      waiters.delete(lesson.id);
    }
  } finally {
    running = false;
  }
}

/** Makes the questions for a lesson whose turn has come, and saves them (or the failure). */
async function makeNow(making: Lesson, input: MakeInput): Promise<MakeOutcome> {
  const ownerId = making.ownerId;
  const lessonId = making.id;
  const startedAt = new Date(making.makingStartedAt ?? Date.now());

  // Step changes are saved one after another; the last one is awaited before the
  // final save, so a late step can't land on a finished lesson.
  let stepSaves: Promise<unknown> = Promise.resolve();
  const saveStep = (step: MakingStep) => {
    stepSaves = stepSaves
      .then(() => updateLesson(ownerId, lessonId, { makingStep: step }))
      .catch(() => {}); // only the progress label: the final save below matters
  };

  console.log(`[questions] making started: ${input.games.join(", ")}, grade ${input.grade}, ${making.wordCount} words`);
  try {
    // Pictures first (gq-4). Never fails the lesson: on any problem it gives the text only.
    let lesson = making;
    if (canReadPictures(making)) {
      saveStep("pictures");
      await stepSaves;
      lesson = await readLessonPictures(making);
      saveStep("writing");
    }
    const result = await generateQuestions({
      lesson,
      topic: input.topic,
      subject: input.subject,
      grade: input.grade,
      games: input.games,
      order: input.order,
      onStep: saveStep,
    });
    await stepSaves;
    await saveQuestions(ownerId, lessonId, result.cards, "ai");
    await updateLesson(ownerId, lessonId, { status: "ready", makingStep: null, textWasCut: result.summary.textWasCut });
    const counts = Object.entries(result.summary.games).map(([game, info]) => `${game} ${info?.count}`).join(", ");
    console.log(
      `[questions] making done in ${secondsSince(startedAt)} s: ${counts}; ${result.summary.flagged} flagged, ` +
        `${result.summary.rejected} rejected, ${result.summary.extra} extra` +
        `${result.run.topUps.length ? `, with top-up (${result.run.topUps.map((t) => t.game).join(", ")})` : ""}`,
    );
    return { ok: true, result };
  } catch (err) {
    const code = err instanceof AppError ? err.code : "SERVER_ERROR";
    if (!(err instanceof AppError)) console.error("[questions] making crashed", err);
    console.warn(`[questions] making failed after ${secondsSince(startedAt)} s: ${code}`);
    await stepSaves;
    try {
      await updateLesson(ownerId, lessonId, { status: "failed", makingStep: null, errorCode: code });
    } catch {
      // The database is down too. The lesson stays "making"; on the next start
      // (or within a few minutes) it becomes "failed" with SERVER_RESTARTED.
      console.warn("[questions] could not save the failed state");
    }
    return { ok: false, code };
  }
}

function secondsSince(start: Date): number {
  return Math.round((Date.now() - start.getTime()) / 1000);
}
