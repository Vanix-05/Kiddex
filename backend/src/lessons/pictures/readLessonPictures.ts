// The "reading pictures" part of making questions (gq-4). Runs right before the AI writes
// questions. It NEVER makes the lesson fail: if anything goes wrong, the questions are made
// from the text only, like before.
//   1. Open the kept original file (no kept file = no pictures).
//   2. Take out at most MAX_PICTURES pictures (collectPictures).
//   3. Ask Groq's vision model what they show (describePictures, one request).
//   4. Add the answers to the lesson text as "[Picture] ..." and save it, so the questions,
//      the "is it in the lesson?" check and "The text we read" all use them.
import { describePictures } from "../../ai/describePictures";
import { AiError } from "../../ai/aiError";
import { env } from "../../config/env";
import { updateLesson, type Lesson } from "../../store/lessonStore";
import { countWords } from "../cleanText";
import { readLessonFileBytes } from "../lessonFiles";
import { LOW_TEXT_WORDS, MIN_WORDS_TO_MAKE_QUESTIONS } from "../limits";
import { addPictureNotes } from "./addPictureNotes";
import { collectPictures } from "./collectPictures";

/** The picture step may use at most this long, so the questions still have time. */
const PICTURE_STEP_MS = 100_000;

/** True when this lesson has pictures we could read now. */
export function canReadPictures(lesson: Pick<Lesson, "picturesSkipped" | "picturesRead" | "fileKey">): boolean {
  return Boolean(
    lesson.picturesSkipped &&
      !lesson.picturesRead && // already read on an earlier try: the notes are in the text
      lesson.fileKey &&
      env.groqPictureModel &&
      env.groqApiKey,
  );
}

export async function readLessonPictures(lesson: Lesson): Promise<Lesson> {
  if (!canReadPictures(lesson)) return lesson;
  const started = Date.now();
  try {
    const bytes = await readLessonFileBytes(lesson.fileKey!);
    if (!bytes) throw new Error("kept file not found");
    const pictures = await collectPictures(lesson.fileType, bytes);
    const { notes, seconds } = await describePictures(
      pictures,
      { topic: lesson.topic, subject: lesson.subject, grade: lesson.grade, unitLabel: lesson.unitLabel },
      started + PICTURE_STEP_MS,
    );
    const units = addPictureNotes(lesson.units, notes);
    const wordCount = units.reduce((sum, unit) => sum + countWords(unit.text), 0);
    const textLevel = wordCount < MIN_WORDS_TO_MAKE_QUESTIONS ? "none" : wordCount < LOW_TEXT_WORDS ? "low" : "ok";
    console.log(`[pictures] read ${notes.length} of ${pictures.length} picture(s) in ${seconds} s (+${wordCount - lesson.wordCount} words)`);
    const saved = await updateLesson(lesson.ownerId, lesson.id, { units, wordCount, textLevel, picturesRead: notes.length });
    return saved ?? { ...lesson, units, wordCount, textLevel, picturesRead: notes.length };
  } catch (err) {
    // Only a short reason: never the file, its text or the AI's own words.
    const reason = err instanceof AiError ? `${err.kind} (${err.detail})` : err instanceof Error ? err.message : "unknown";
    console.warn(`[pictures] skipped, questions use the text only: ${reason}`);
    await updateLesson(lesson.ownerId, lesson.id, { picturesRead: 0 }).catch(() => {});
    return { ...lesson, picturesRead: 0 };
  }
}
