// Asks Groq's vision model (GROQ_PICTURE_MODEL) what a lesson's pictures show, in ONE request
// (at most 3 pictures, Groq's limit for qwen/qwen3.8-27b). The answer is plain text per picture,
// which is added to the lesson text, so the question AI and the "is it in the lesson?" check
// both see it, and the Teacher sees it in "The text we read".
//   - Only lesson pictures are sent: never Student data.
//   - Before the call, the per-minute token budget is checked (each picture = 2,048 tokens).
//   - One try, plus one more after a "too many requests" wait. Any failure throws an AiError;
//     the making step then goes on WITHOUT the pictures (the lesson never fails because of them).
import { z } from "zod";
import { env } from "../config/env";
import type { LessonPicture } from "../lessons/pictures/collectPictures";
import { MAX_RATE_LIMIT_WAIT_S } from "../lessons/limits";
import { AiError, parseAnswerJson, withTimeout } from "./aiError";
import { tokenWaitSeconds } from "./providerHealth";
import { groqClient, saveBudget, thinkingFor } from "./providers/groq";

/** About 2,048 tokens per picture on Groq's side, plus a little; measured 2,400 to 2,600 per whole 1-picture request (instructions and answer included, which are added separately below). */
export const TOKENS_PER_PICTURE = 2200;
const MAX_ANSWER_TOKENS = 1500;
const TIMEOUT_MS = 60_000;
/** A picture note is cut at this many words (a scanned page may need many). */
const MAX_NOTE_WORDS = 350;

export interface PictureNote {
  unit: number;
  text: string;
}

export interface PictureContext {
  topic?: string | null;
  subject?: string | null;
  grade?: number | null;
  unitLabel: "page" | "slide";
}

const answerShape = z.object({
  pictures: z.array(
    z.object({
      n: z.coerce.number().int(),
      useful: z.boolean().optional().default(true),
      text: z.string().optional().default(""),
    }),
  ),
});

export function pictureInstructions(context: PictureContext, count: number): string {
  const grade = context.grade ? `Grade ${context.grade}` : "Grades 3 to 6";
  return [
    `You help a ${grade} Teacher in the Philippines turn a lesson file into quiz questions.`,
    `You get ${count === 1 ? "1 picture" : `${count} pictures`} from the lesson, numbered in order.`,
    "For each picture, write as plain text what a Student should learn from it:",
    "- a chart or graph: its title, what each axis means, and every label with its number;",
    "- a diagram: every label and what it points to, and any steps in their order;",
    "- a scanned page: write out ALL its text exactly, in its own language;",
    "- a photo or drawing with lesson information: what it shows, in 1 or 2 sentences.",
    'A logo, decoration, border or a photo with no lesson information: "useful": false and empty text.',
    "Only write what you can see. Never guess a number or word you cannot read. Never name or describe real people.",
    "Write in the language of the picture's own text (English or Filipino).",
    'Answer with JSON only: {"pictures":[{"n":1,"useful":true,"text":"..."}]}',
  ].join("\n");
}

export async function describePictures(
  pictures: LessonPicture[],
  context: PictureContext,
  deadline: number = Date.now() + 2 * TIMEOUT_MS,
): Promise<{ notes: PictureNote[]; model: string; seconds: number }> {
  const model = env.groqPictureModel;
  if (!model || !env.groqApiKey) throw new AiError("bad_key", "picture reading is off or there is no key");
  if (!pictures.length) return { notes: [], model, seconds: 0 };

  const instructions = pictureInstructions(context, pictures.length);
  const neededTokens = pictures.length * TOKENS_PER_PICTURE + Math.ceil(instructions.length / 3) + MAX_ANSWER_TOKENS;
  // The picture model shares its budget note with the main model when they are the same model.
  const budgetName = model === env.groqModel ? "groq" : null;

  const intro = pictures
    .map((p, i) => `Picture ${i + 1}: ${context.unitLabel} ${p.unit}${p.kind === "scan" ? " (a scanned page)" : ""}`)
    .join("\n");
  const topicLine = [context.subject, context.topic].filter(Boolean).join(", ");

  const ask = async () => {
    const started = Date.now();
    const { data: completion, response } = await withTimeout(Math.min(TIMEOUT_MS, deadline - Date.now()), (signal) =>
      groqClient()
        .chat.completions.create(
          {
            model,
            temperature: 0.2,
            response_format: { type: "json_object" },
            ...thinkingFor(model),
            max_completion_tokens: MAX_ANSWER_TOKENS,
            messages: [
              { role: "system", content: instructions },
              {
                role: "user",
                content: [
                  { type: "text", text: `${topicLine ? `Lesson: ${topicLine}\n` : ""}${intro}` },
                  ...pictures.map((p) => ({
                    type: "image_url" as const,
                    image_url: { url: `data:image/jpeg;base64,${p.jpeg.toString("base64")}` },
                  })),
                ],
              },
            ],
          },
          { signal, timeout: TIMEOUT_MS },
        )
        .withResponse(),
    );
    if (budgetName) saveBudget(budgetName, response.headers);
    const choice = completion.choices[0];
    if (choice?.finish_reason === "length") throw new AiError("bad_answer", "picture answer hit the length cap");
    const parsed = answerShape.safeParse(parseAnswerJson(choice?.message?.content));
    if (!parsed.success) throw new AiError("bad_answer", "picture answer had the wrong shape");
    return { answer: parsed.data, seconds: Math.round((Date.now() - started) / 1000) };
  };

  if (budgetName) await waitUpTo(tokenWaitSeconds(budgetName, neededTokens), deadline);

  let result: Awaited<ReturnType<typeof ask>>;
  try {
    result = await ask();
  } catch (err) {
    if (!(err instanceof AiError) || err.kind !== "rate_limited" || err.dailyQuota) throw err;
    await waitUpTo(err.retryAfterSeconds ?? 20, deadline);
    result = await ask();
  }

  const notes: PictureNote[] = [];
  for (const item of result.answer.pictures) {
    const picture = pictures[item.n - 1];
    const text = firstWords(item.text.replace(/\s+\n/g, "\n").trim(), MAX_NOTE_WORDS);
    if (!picture || !item.useful || !text) continue;
    notes.push({ unit: picture.unit, text });
  }
  return { notes, model, seconds: result.seconds };
}

/** Waits `seconds` (at most MAX_RATE_LIMIT_WAIT_S); throws if that would pass the deadline. */
async function waitUpTo(seconds: number, deadline: number): Promise<void> {
  if (seconds <= 0) return;
  const ms = Math.min(seconds, MAX_RATE_LIMIT_WAIT_S) * 1000;
  if (Date.now() + ms > deadline) throw new AiError("rate_limited", `no time left to wait ${seconds} s`, seconds);
  console.log(`[pictures] waiting ${Math.round(ms / 1000)} s for the Groq token budget`);
  await new Promise((resolve) => setTimeout(resolve, ms));
}

function firstWords(text: string, count: number): string {
  const words = text.split(/(\s+)/);
  return words.length <= count * 2 ? text : `${words.slice(0, count * 2).join("").trim()} …`;
}
