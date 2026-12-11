// `npm run check-keys`: sends one tiny request to each Groq model (main and backup) to see if
// the key and models in .env work. It never prints a key, not even part of it.
import Groq from "groq-sdk";
import { thinkingFor } from "../ai/providers/groq";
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

function seconds(start: number): string {
  return `${((Date.now() - start) / 1000).toFixed(1)} s`;
}

async function checkGroq(model: string, role: string): Promise<void> {
  if (!env.groqApiKey) {
    console.log("Groq: no key in .env");
    return;
  }
  const label = `Groq ${role} (${model})`;
  const start = Date.now();
  try {
    const groq = new Groq({ apiKey: env.groqApiKey, maxRetries: 0, timeout: LIMIT_MS });
    await withLimit((signal) =>
      groq.chat.completions.create(
        {
          model,
          ...thinkingFor(model),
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
  await checkGroq(env.groqModel, "main");
  if (env.groqBackupModel) await checkGroq(env.groqBackupModel, "backup");
  else console.log("Groq backup: off (GROQ_BACKUP_MODEL)");
}

main();
