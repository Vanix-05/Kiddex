// Google Gemini provider (@google/genai). JSON output held to our answer shape with a
// responseSchema (one required list per game, with minItems), temperature 0.3,
// answer capped at the request's own maxOutputTokens (MAX_OUTPUT_TOKENS when missing). Lesson text up to MAX_WORDS_TO_AI.
//
// Models: GEMINI_MODELS, in order. Each model gets up to 3 tries, but only after a busy (503)
// or "too many requests" (429) answer: try 2 after about 1.5–2 s, try 3 after about 3.5–4.5 s.
// A 429 that says a daily quota is used up goes straight to the next model. Any other failure
// also goes to the next model. When every model failed, the last error is thrown, so
// generateWithFallback moves on to the next provider in AI_ORDER (or fails the request).
// Nothing starts or waits past the job's deadline. The library's own retries are off.
import { GoogleGenAI } from "@google/genai";
import { env } from "../../config/env";
import { lessonTextForAi } from "../../lessons/lessonForAi";
import { MAX_OUTPUT_TOKENS, MAX_WORDS_TO_AI, MIN_AI_CALL_MS } from "../../lessons/limits";
import { AiError, parseAnswerJson, withTimeout } from "../aiError";
import { geminiSchema } from "../answerShape";
import { estimateRequestTokens } from "../requestSize";
import type { AiProvider, AiRequest } from "../types";

let client: GoogleGenAI | undefined;

const TRIES_PER_MODEL = 3;
/** Wait before try 2 and try 3: base seconds + random 0..extra seconds. */
const RETRY_WAITS = [
  { base: 1.5, extra: 0.5 },
  { base: 3.5, extra: 1 },
];

/** "503", "429" or "other": the short status for the console line. */
function statusOf(error: AiError): "503" | "429" | "other" {
  if (error.kind === "rate_limited") return "429";
  if (error.kind === "busy" && error.detail === "HTTP 503") return "503";
  return "other";
}

/** Only a busy (503) answer or a 429 that is not a daily quota is worth another try. */
function worthRetry(error: AiError): boolean {
  const status = statusOf(error);
  return status === "503" || (status === "429" && !error.dailyQuota);
}

function gameNames(request: AiRequest): string {
  return Object.entries(request.lists).filter(([, count]) => (count ?? 0) > 0).map(([game]) => game).join("+") || "none";
}

function secondsSince(start: number): string {
  return ((Date.now() - start) / 1000).toFixed(1);
}

export const gemini: AiProvider = {
  name: "gemini",
  model: env.geminiModels.join(","),
  hasKey: Boolean(env.geminiApiKey),
  retriesItself: true,

  async ask(request, timeoutMs, deadline) {
    // attempts: 1 = no automatic retries by the library (it retries up to 5 times by default).
    client ??= new GoogleGenAI({ apiKey: env.geminiApiKey, httpOptions: { retryOptions: { attempts: 1 } } });
    const ai = client;

    const lesson = lessonTextForAi(request.lesson, Math.min(request.maxLessonWords, MAX_WORDS_TO_AI));
    const maxOutputTokens = request.maxOutputTokens ?? MAX_OUTPUT_TOKENS;
    const estimatedTokens = estimateRequestTokens(request.instructions, lesson.text, maxOutputTokens);
    console.log(`[ai] gemini request estimate: ${estimatedTokens} tokens`);
    const game = gameNames(request);

    /** One call to one model. Returns the answer or throws an AiError. */
    async function callOnce(model: string, callTimeoutMs: number) {
      const response = await withTimeout(callTimeoutMs, (signal) =>
        ai.models.generateContent({
          model,
          contents: lesson.text,
          config: {
            systemInstruction: request.instructions,
            responseMimeType: "application/json",
            responseSchema: geminiSchema(request.lists),
            temperature: 0.3,
            maxOutputTokens,
            abortSignal: signal,
          },
        }),
      );
      if (response.candidates?.[0]?.finishReason === "MAX_TOKENS") {
        throw new AiError("bad_answer", "answer hit the length cap");
      }
      return parseAnswerJson(response.text);
    }

    let lastError = new AiError("timeout", "job time limit reached");
    for (const model of env.geminiModels) {
      for (let tryNumber = 1; tryNumber <= TRIES_PER_MODEL; tryNumber++) {
        if (tryNumber > 1) {
          const { base, extra } = RETRY_WAITS[tryNumber - 2]!;
          const waitMs = Math.round((base + Math.random() * extra) * 1000);
          if (Date.now() + waitMs + MIN_AI_CALL_MS > deadline) {
            console.warn(`[ai] gemini ${model} ${game}: no try ${tryNumber}, it would pass the job time limit`);
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, waitMs));
        }

        const timeLeft = deadline - Date.now();
        if (timeLeft < MIN_AI_CALL_MS) {
          console.warn(`[ai] gemini ${model} ${game}: job time limit reached, not calling`);
          throw lastError;
        }

        const start = Date.now();
        try {
          const json = await callOnce(model, Math.min(timeoutMs, timeLeft));
          console.log(`[ai] gemini ${model} ${game} try ${tryNumber}: ok, ${secondsSince(start)} s`);
          return { json, lesson: { ...lesson, estimatedTokens }, model };
        } catch (err) {
          lastError = err instanceof AiError ? err : new AiError("busy", "unexpected error");
          const status = statusOf(lastError);
          console.warn(
            `[ai] gemini ${model} ${game} try ${tryNumber}: ${status === "other" ? `other (${lastError.kind})` : status}` +
              `${lastError.dailyQuota ? " daily quota" : ""}, ${secondsSince(start)} s`,
          );
          if (!worthRetry(lastError)) break; // next model
        }
      }
    }
    throw lastError;
  },
};
