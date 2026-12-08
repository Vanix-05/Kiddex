// `npm run check-keys`: sends one tiny request to each AI provider to see if
// the key and model in .env work. It never prints a key, not even part of it.
// For a failed Gemini model it also prints Gemini's own HTTP status and error message,
// with the key scrubbed out of it.
import { GoogleGenAI } from "@google/genai";
import Groq from "groq-sdk";
import { env } from "../config/env";

const LIMIT_MS = 30_000;
const PROMPT = "Reply with the single word: ok";

class TimeoutError extends Error {}

// Runs `task` with an abort signal and gives up after LIMIT_MS.
async function withLimit<T>(task: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LIMIT_MS);
  try {
    return await task(controller.signal);
  } catch (err) {
    if (controller.signal.aborted) throw new TimeoutError();
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// Turns any error into a short, safe reason. For Groq the raw error text is never
// printed, because some providers repeat parts of the request in their messages.
function shortReason(err: unknown): string {
  if (err instanceof TimeoutError) return "the AI is busy, try again";
  const status = (err as { status?: unknown })?.status;
  const text = err instanceof Error ? err.message.toLowerCase() : "";

  if (status === 401 || status === 403) return "the key was rejected";
  if (status === 400 && /api key|api_key|invalid_api_key/.test(text)) return "the key was rejected";
  if (status === 404 || /model_not_found|model .*not found|does not exist/.test(text)) return "model not found";
  if (status === 503 || status === 504 || /timed? ?out/.test(text)) return "the AI is busy, try again";
  if (status === 429) return "too many requests or quota used up, try again later";
  if (typeof status === "number") return `unexpected answer from the AI (HTTP ${status})`;
  return "could not reach the AI, check the internet connection";
}

/** Removes the key from text: the exact key from .env, plus anything shaped like a Google key or a key= parameter. */
function withoutKey(text: string, key: string | undefined): string {
  let safe = key ? text.split(key).join("[key hidden]") : text;
  safe = safe.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[key hidden]");
  safe = safe.replace(/([?&](?:key|api_key)=)(?!\[key hidden\])[^&\s"']+/gi, "$1[key hidden]");
  return safe;
}

/**
 * Gemini's own answer for a failed call: HTTP status, Google's status name and its message.
 * The library puts the error body (JSON) in err.message; the key is scrubbed before printing.
 */
function geminiDetail(err: unknown): string {
  if (err instanceof TimeoutError) return `no answer within ${LIMIT_MS / 1000} s`;
  const httpStatus = (err as { status?: unknown })?.status;
  const raw = err instanceof Error ? err.message : String(err);

  let code: unknown;
  let statusName: unknown;
  let message: unknown;
  const jsonStart = raw.indexOf("{");
  if (jsonStart >= 0) {
    try {
      const body = JSON.parse(raw.slice(jsonStart)) as { error?: { code?: unknown; status?: unknown; message?: unknown } };
      ({ code, status: statusName, message } = body.error ?? {});
    } catch {
      // not JSON: fall back to the raw text below
    }
  }

  const http = typeof httpStatus === "number" ? httpStatus : typeof code === "number" ? code : undefined;
  const parts = [
    http !== undefined ? `HTTP ${http}` : "no HTTP status",
    typeof statusName === "string" && statusName ? statusName : undefined,
  ].filter(Boolean);
  const text = typeof message === "string" && message ? message : raw;
  return withoutKey(`${parts.join(" ")}: ${text.replace(/\s+/g, " ").trim()}`, env.geminiApiKey);
}

function seconds(start: number): string {
  return `${((Date.now() - start) / 1000).toFixed(1)} s`;
}

async function checkGemini(): Promise<void> {
  if (!env.geminiApiKey) {
    console.log("Gemini: no key in .env");
    return;
  }
  // attempts: 1 = one request only (the library retries up to 5 times by default).
  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey, httpOptions: { retryOptions: { attempts: 1 } } });
  // One tiny request per model in GEMINI_MODELS, one after the other.
  for (const model of env.geminiModels) {
    const label = `Gemini (${model})`;
    const start = Date.now();
    try {
      await withLimit((signal) =>
        ai.models.generateContent({
          model,
          contents: PROMPT,
          config: { maxOutputTokens: 64, abortSignal: signal },
        }),
      );
      console.log(`${label}: OK, ${seconds(start)}`);
    } catch (err) {
      console.log(`${label}: FAILED, ${shortReason(err)}`);
      console.log(`  Gemini said: ${geminiDetail(err)}`);
    }
  }
}

async function checkGroq(): Promise<void> {
  if (!env.groqApiKey) {
    console.log("Groq: no key in .env");
    return;
  }
  const label = `Groq (${env.groqModel})`;
  const start = Date.now();
  try {
    const groq = new Groq({ apiKey: env.groqApiKey, maxRetries: 0, timeout: LIMIT_MS });
    await withLimit((signal) =>
      groq.chat.completions.create(
        {
          model: env.groqModel,
          messages: [{ role: "user", content: PROMPT }],
          max_completion_tokens: 64,
        },
        { signal },
      ),
    );
    console.log(`${label}: OK, ${seconds(start)}`);
  } catch (err) {
    const timedOut = err instanceof Error && err.constructor.name === "APIConnectionTimeoutError";
    console.log(`${label}: FAILED, ${timedOut ? "the AI is busy, try again" : shortReason(err)}`);
  }
}

async function main(): Promise<void> {
  await checkGemini();
  await checkGroq();
}

main();
