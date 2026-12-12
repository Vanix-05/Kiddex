// Lesson addresses for the Teacher screens:
//   POST   /api/lessons/extract              upload a file: reads its text and creates a lesson ("uploaded")
//   GET    /api/lessons/extract/:extractId   the same upload answer again (extractId = lessonId)
//   GET    /api/lessons                      my active lessons, newest first, with playedBy (no lesson text)
//   GET    /api/lessons/archived             my archived lessons, newest archived first, with archivedAt and playedBy
//   GET    /api/lessons/:lessonId            one lesson with its questions (?withText=1 adds the text)
//   GET    /api/lessons/:lessonId/file       the original file (owner only), streamed from the private store
//   GET    /api/lessons/:lessonId/file/page  a kept Word file as HTML { html }, pictures included (owner only)
//   DELETE /api/lessons/:lessonId            delete a lesson nobody played; a played one must be archived first,
//                                            then needs { confirm: true } (deletes its packs and rounds too)
//   POST   /api/lessons/:lessonId/archive    hide it from Students and my lists (everything is kept) → { ok }
//   POST   /api/lessons/:lessonId/restore    bring an archived lesson back as it was → { ok }
//   POST   /api/lessons/:lessonId/generate   start making questions (202, works in the background)
// Only counts are logged, never lesson or question text, file names or file keys.
import path from "node:path";
import { ALL_DEPED_SUBJECTS } from "../content/competencies";
import { pipeline } from "node:stream/promises";
import { Router, type Request } from "express";
import mammoth from "mammoth";
import { z } from "zod";
import { currentTeacherId } from "../auth/currentTeacher";
import { GAME_IDS } from "../content/questionCard";
import { uploadLesson } from "../middleware/uploadLesson";
import { lessonErrors } from "../lessons/lessonErrors";
import {
  CONTENT_TYPES,
  deleteLessonFile,
  openLessonFile,
  readLessonFileBytes,
  saveLessonFile,
  type OpenedFile,
  type SaveResult,
} from "../lessons/lessonFiles";
import { archivedListItem, lessonDetail, lessonListItem } from "../lessons/lessonView";
import { MIN_WORDS_TO_MAKE_QUESTIONS } from "../lessons/limits";
import { lessonsLeftToday, startMaking } from "../lessons/makeLessonQuestions";
import { canReadPictures } from "../lessons/pictures/readLessonPictures";
import { MAX_PICTURES } from "../lessons/pictures/pictureRules";
import { readLessonFile } from "../lessons/readLessonFile";
import {
  archiveLesson,
  createLesson,
  deleteLesson,
  getLesson,
  listArchivedLessons,
  listLessons,
  listQuestions,
  placeInLine,
  restoreLesson,
  setLessonFile,
  type Lesson,
} from "../store/lessonStore";

export const lessonsRouter = Router();

/** The upload answer (same fields as before, plus lessonId; extractId is kept with the same value). */
function uploadAnswer(lesson: Lesson) {
  return {
    lessonId: lesson.id,
    extractId: lesson.id,
    fileName: lesson.fileName,
    fileType: lesson.fileType,
    sizeBytes: lesson.sizeBytes,
    unitLabel: lesson.unitLabel,
    unitCount: lesson.unitCount,
    unitCountIsEstimate: lesson.unitCountIsEstimate,
    wordCount: lesson.wordCount,
    tablesRead: lesson.tablesRead,
    picturesSkipped: lesson.picturesSkipped,
    chartsRead: lesson.chartsRead,
    textLevel: lesson.textLevel,
    minWords: MIN_WORDS_TO_MAKE_QUESTIONS,
    units: lesson.units,
    fileKept: Boolean(lesson.fileKey),
    // gq-4: the AI will read (up to maxPictures of) the pictures when making questions.
    picturesReadable: canReadPictures(lesson),
    maxPictures: MAX_PICTURES,
  };
}

lessonsRouter.post("/api/lessons/extract", uploadLesson, async (req, res) => {
  const file = req.file;
  if (!file || file.size === 0) throw lessonErrors.noFile();

  const fileName = cleanFileName(file.originalname);
  const ownerId = currentTeacherId(req);
  try {
    // A file that can't be read is not kept: nothing is saved for it.
    const read = await readLessonFile(file.buffer, fileName);
    const lesson = await createLesson({
      ownerId,
      fileName,
      fileType: read.fileType,
      sizeBytes: file.size,
      unitLabel: read.unitLabel,
      unitCount: read.unitCount,
      unitCountIsEstimate: read.unitCountIsEstimate,
      wordCount: read.wordCount,
      tablesRead: read.tablesRead,
      picturesSkipped: read.picturesSkipped,
      chartsRead: read.chartsRead,
      textLevel: read.textLevel,
      units: read.units,
    });
    // The original file (the same bytes) is kept in the private Blob store, next to its
    // text and counts. If it can't be kept, the lesson is still made exactly the same.
    const saved = await keepOriginalFile(ownerId, lesson, file.buffer);
    console.log(
      `[lessons] read ${lesson.fileType}: ${lesson.unitCount} ${lesson.unitLabel}(s)` +
        `${lesson.unitCountIsEstimate ? " (estimate)" : ""}, ${lesson.wordCount} words, level ${lesson.textLevel}` +
        ("key" in saved ? " · file kept" : ` · file not kept (${saved.note})`),
    );
    const fileFields = "key" in saved ? { fileKey: saved.key, fileNote: null } : { fileKey: null, fileNote: saved.note };
    res.json(uploadAnswer({ ...lesson, ...fileFields }));
  } finally {
    // Drop our reference to the original file as soon as it is read and kept.
    file.buffer = Buffer.alloc(0);
  }
});

/** Keeps the file and notes on the lesson where it is (or why not). Never throws. */
async function keepOriginalFile(ownerId: string, lesson: Lesson, buffer: Buffer): Promise<SaveResult> {
  const saved = await saveLessonFile(ownerId, lesson.id, lesson.fileType, buffer);
  try {
    await setLessonFile(lesson.id, saved);
    return saved;
  } catch {
    // The lesson can't point at the file, so don't leave the file behind.
    console.warn("[lesson files] could not note the file on the lesson");
    if ("key" in saved) await deleteLessonFile(saved.key);
    return { note: "error" };
  }
}

lessonsRouter.get("/api/lessons/extract/:extractId", async (req, res) => {
  const lesson = await getLesson(currentTeacherId(req), req.params.extractId);
  if (!lesson) throw lessonErrors.lessonNotFound();
  res.json(uploadAnswer(lesson));
});

lessonsRouter.get("/api/lessons", async (req, res) => {
  const rows = await listLessons(currentTeacherId(req));
  res.json(rows.map(({ lesson, questions, playedBy }) => lessonListItem(lesson, questions, playedBy)));
});

// Before /api/lessons/:lessonId, so "archived" is never read as a lesson id.
lessonsRouter.get("/api/lessons/archived", async (req, res) => {
  const rows = await listArchivedLessons(currentTeacherId(req));
  res.json(rows.map(({ lesson, questions, playedBy }) => archivedListItem(lesson, questions, playedBy)));
});

// How many lessons this Teacher may still send to the AI today: { used, limit, left }.
lessonsRouter.get("/api/lessons/daily-limit", async (req, res) => {
  res.json(await lessonsLeftToday(currentTeacherId(req)));
});

lessonsRouter.get("/api/lessons/:lessonId", async (req, res) => {
  const ownerId = currentTeacherId(req);
  const lesson = await getLesson(ownerId, req.params.lessonId);
  if (!lesson) throw lessonErrors.lessonNotFound();
  const line = lesson.status === "making" && lesson.makingStep === "queued" ? await placeInLine(lesson) : undefined;
  res.json(lessonDetail(lesson, await listQuestions(ownerId, lesson.id), req.query.withText === "1", line));
});

// ---------- The original file (owner only; Students never) ----------

/** The owner's lesson with a kept file, opened. Another Teacher's lesson is "not found". */
async function openOwnFile(req: Request<{ lessonId: string }>): Promise<{ lesson: Lesson; opened: OpenedFile }> {
  const lesson = await getLesson(currentTeacherId(req), req.params.lessonId);
  if (!lesson) throw lessonErrors.lessonNotFound();
  if (!lesson.fileKey) throw lessonErrors.fileNotKept();
  let opened: OpenedFile | null;
  try {
    opened = await openLessonFile(lesson.fileKey);
  } catch {
    console.warn("[lesson files] read failed");
    throw lessonErrors.fileUnavailable();
  }
  if (!opened) throw lessonErrors.fileNotKept();
  return { lesson, opened };
}

// Streamed through the backend: a Blob address is never sent to the browser.
lessonsRouter.get("/api/lessons/:lessonId/file", async (req, res) => {
  const { lesson, opened } = await openOwnFile(req);
  res.set({
    "Content-Type": CONTENT_TYPES[lesson.fileType],
    "Content-Length": String(opened.size),
    "Content-Disposition": `attachment; filename*=UTF-8''${encodeFileName(lesson.fileName)}`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  try {
    await pipeline(opened.stream, res);
  } catch {
    // The Teacher closed the window, or the store stopped mid-file. The headers are already sent.
    console.warn("[lesson files] stream stopped");
    res.destroy();
  }
});

/** Over this, a Word page is not sent (its pictures are inside it as data: images). */
const MAX_PAGE_BYTES = 15 * 1024 * 1024;

// A kept Word file as HTML, with its pictures (data: images) and tables. The screen cleans
// it with DOMPurify too; this already strips scripts, on* attributes and javascript: links.
lessonsRouter.get("/api/lessons/:lessonId/file/page", async (req, res) => {
  const lesson = await getLesson(currentTeacherId(req), req.params.lessonId);
  if (!lesson) throw lessonErrors.lessonNotFound();
  if (lesson.fileType !== "docx") throw lessonErrors.notAWordFile();
  if (!lesson.fileKey) throw lessonErrors.fileNotKept();
  let bytes: Buffer | null;
  try {
    bytes = await readLessonFileBytes(lesson.fileKey);
  } catch {
    console.warn("[lesson files] read failed");
    throw lessonErrors.fileUnavailable();
  }
  if (!bytes) throw lessonErrors.fileNotKept();

  let html: string;
  try {
    ({ value: html } = await mammoth.convertToHtml({ buffer: bytes }, { convertImage: mammoth.images.dataUri }));
  } catch (err) {
    throw Object.assign(lessonErrors.cantRead(), { cause: err });
  }
  html = stripActiveHtml(html);
  if (Buffer.byteLength(html, "utf8") > MAX_PAGE_BYTES) throw lessonErrors.pageTooBig();
  res.set("Cache-Control", "private, no-store");
  res.json({ html });
});

/** Removes script-like elements, on* attributes and javascript:/vbscript: links. */
function stripActiveHtml(html: string): string {
  const linkAttr = String.raw`(href|src|action|formaction|xlink:href)`;
  return html
    .replace(/<(script|iframe|object|embed|style)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<\/?(script|iframe|object|embed|style)\b[^>]*>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(new RegExp(String.raw`${linkAttr}\s*=\s*(["'])\s*(javascript|vbscript):[^"']*\2`, "gi"), '$1="#"')
    .replace(new RegExp(String.raw`${linkAttr}\s*=\s*(javascript|vbscript):[^\s>]*`, "gi"), '$1="#"');
}

/** RFC 5987, for filename*=UTF-8''... */
function encodeFileName(name: string): string {
  return encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

// No rounds: deleted. Played: archive first, then delete with { confirm: true }.
// The kept original file is deleted only after the lesson row is gone.
lessonsRouter.delete("/api/lessons/:lessonId", async (req, res) => {
  const confirmed = (req.body as { confirm?: unknown } | undefined)?.confirm === true;
  const { result, fileKey } = await deleteLesson(currentTeacherId(req), req.params.lessonId, confirmed);
  if (result === "not_found") throw lessonErrors.lessonNotFound();
  if (result === "making") throw lessonErrors.alreadyMaking();
  if (result === "archive_first") throw lessonErrors.archiveFirst();
  if (result === "confirm_needed") throw lessonErrors.confirmNeeded();
  if (fileKey) await deleteLessonFile(fileKey);
  console.log(`[lessons] lesson deleted${fileKey ? " · file removed" : ""}`);
  res.status(204).end();
});

// ---------- Archive and Restore ----------

lessonsRouter.post("/api/lessons/:lessonId/archive", async (req, res) => {
  const ownerId = currentTeacherId(req);
  const lesson = await getLesson(ownerId, req.params.lessonId);
  if (!lesson) throw lessonErrors.lessonNotFound();
  if (lesson.status === "making") throw lessonErrors.alreadyMaking();
  if (!(await archiveLesson(ownerId, lesson.id))) throw lessonErrors.alreadyMaking();
  console.log("[lessons] lesson archived");
  res.json({ ok: true });
});

lessonsRouter.post("/api/lessons/:lessonId/restore", async (req, res) => {
  if (!(await restoreLesson(currentTeacherId(req), req.params.lessonId))) throw lessonErrors.lessonNotFound();
  console.log("[lessons] lesson restored");
  res.json({ ok: true });
});

// ---------- Making questions ----------

// Any game can be picked (1 or 2); games that share a card type share one set of questions.
const GAMES = GAME_IDS;
const GAMES_TEXT = `${GAME_IDS.slice(0, -1).join(", ")} or ${GAME_IDS[GAME_IDS.length - 1]}`;

const text = (field: string) =>
  z
    .string({ error: `Please type a ${field}.` })
    .trim()
    .min(1, `Please type a ${field}.`)
    .max(80, `The ${field} can be at most 80 characters.`);

const GenerateSchema = z.object({
  topic: text("topic"),
  subject: text("subject").refine((subject) => ALL_DEPED_SUBJECTS.includes(subject), "Please pick Math, Science, English or Filipino."),
  grade: z
    .number({ error: "The grade must be a whole number from 3 to 6." })
    .int("The grade must be a whole number from 3 to 6.")
    .min(3, "The grade must be a whole number from 3 to 6.")
    .max(6, "The grade must be a whole number from 3 to 6."),
  games: z
    .array(z.enum(GAMES, { error: `The games can only be ${GAMES_TEXT}.` }), {
      error: "Please pick at least one game.",
    })
    .min(1, "Please pick at least one game.")
    .refine((games) => new Set(games).size === games.length, "Please pick two different games."),
});

lessonsRouter.post("/api/lessons/:lessonId/generate", async (req, res) => {
  const body: unknown = req.body;
  const games = (body as { games?: unknown } | undefined)?.games;
  if (Array.isArray(games) && games.length > 2) throw lessonErrors.tooManyGames();

  const parsed = GenerateSchema.safeParse(body ?? {});
  if (!parsed.success) {
    throw lessonErrors.badRequest(parsed.error.issues[0]?.message ?? "Something in the request is missing.");
  }

  const lessonId = req.params.lessonId;
  // Throws right away if it cannot start; otherwise the work goes on in the background.
  await startMaking(currentTeacherId(req), lessonId, parsed.data);
  res.status(202).json({ lessonId });
});

// Keep only the name itself (never a folder path), at a sensible length.
function cleanFileName(originalName: string): string {
  return path.basename(originalName.replace(/\\/g, "/")).slice(0, 200) || "lesson";
}
