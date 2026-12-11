// Loads backend/.env and checks every setting with Zod.
// The rest of the app reads settings only from the `env` object exported here.
import path from "node:path";
import dotenv from "dotenv";
import { z } from "zod";

// Works from both src/config (tsx) and dist/config (built), since both sit two folders below backend/.
dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

// Treat "KEY=" (empty) the same as a missing value, so defaults still apply.
const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalText = z.preprocess(blankToUndefined, z.string().trim().optional());
const textWithDefault = (fallback: string) =>
  z.preprocess(blankToUndefined, z.string().trim().default(fallback));
const wholeNumber = (fallback: number) =>
  z.preprocess(
    blankToUndefined,
    z.coerce.number({ error: "must be a whole number" }).int("must be a whole number").positive("must be above 0").default(fallback),
  );

// Neon addresses: required. The message names the setting only, never the value.
const neonAddress = z.preprocess(
  blankToUndefined,
  z.string({ error: "is missing. Copy it from Neon: Connect button" }),
);

// KIDDEX uses Groq only (Gemini's terms forbid apps likely used by under-18s).
// "groq" = the main model (GROQ_MODEL), "groq-backup" = the backup model (GROQ_BACKUP_MODEL).
export const AI_PROVIDERS = ["groq", "groq-backup"] as const;
export type AiProviderName = (typeof AI_PROVIDERS)[number];

const schema = z.object({
  // Pooled address (has -pooler). The running server uses this one.
  DATABASE_URL: neonAddress,
  // Direct address (no -pooler). Only Prisma migrations use it (prisma.config.ts).
  DIRECT_URL: neonAddress,
  // Signs Teacher login tokens. Required, at least 32 characters.
  JWT_SECRET: z.preprocess(
    blankToUndefined,
    z
      .string({ error: "is missing. Make one with: node -e \"console.log(require('crypto').randomBytes(48).toString('base64url'))\"" })
      .min(32, "must be at least 32 characters. Make a new one with: node -e \"console.log(require('crypto').randomBytes(48).toString('base64url'))\""),
  ),
  PORT: wholeNumber(3000),
  // One or more website addresses that may call this API, separated by commas,
  // e.g. https://kiddex.vercel.app,http://localhost:5173. Each becomes its origin
  // (scheme + host + port), which is what a browser sends.
  FRONTEND_URL: z.preprocess(
    blankToUndefined,
    z
      .string()
      .default("http://localhost:5173")
      .transform((text) => text.split(",").map((address) => address.trim()).filter(Boolean))
      .pipe(
        z
          .array(
            z.url({
              protocol: /^https?$/,
              error: "must be full web addresses separated by commas, like https://kiddex.vercel.app,http://localhost:5173",
            }),
          )
          .min(1, "must list at least one web address, like http://localhost:5173")
          .transform((addresses) => [...new Set(addresses.map((address) => new URL(address).origin))]),
      ),
  ),
  GROQ_API_KEY: optionalText,
  // Main model: reads pictures too. It is a Groq "preview" model (may be removed at short notice).
  GROQ_MODEL: textWithDefault("qwen/qwen3.8-27b"),
  // Backup model (text only, a Groq "production" model), used when the main one is busy,
  // rate limited or gone. "off" = no backup. Each Groq model has its own per-minute budget.
  GROQ_BACKUP_MODEL: textWithDefault("openai/gpt-oss-120b"),
  // Reads the pictures, charts and scanned pages of a lesson (Groq vision model). "off" = skip pictures.
  GROQ_PICTURE_MODEL: textWithDefault("qwen/qwen3.8-27b"),
  AI_TIMEOUT_MS: wholeNumber(60000),
  // How many lessons each Teacher may send to the AI per PH day (Groq's free plan has a daily token budget).
  TEACHER_DAILY_LESSONS: wholeNumber(15),
  // Test only: mark every Nth unmarked card "not_in_lesson". Empty = off.
  DEV_MARK_EVERY: z.preprocess(
    blankToUndefined,
    z.coerce.number({ error: "must be a whole number" }).int("must be a whole number").positive("must be above 0").optional(),
  ),
  // The private Vercel Blob store that keeps the original lesson files. Missing = files are not kept.
  BLOB_READ_WRITE_TOKEN: optionalText,
  // Keeps test files and real files apart in the one store: "dev" here, "live" on Render.
  LESSON_FILES_PREFIX: z.preprocess(
    blankToUndefined,
    z
      .string()
      .trim()
      .regex(/^[a-z0-9-]+$/i, "may only use letters, numbers and -, like dev or live")
      .default("dev"),
  ),
  // "vercel" (the real store) or "memory" (only for npm run test-lesson-files).
  LESSON_FILES_STORE: z.preprocess(
    blankToUndefined,
    z.enum(["vercel", "memory"], { error: "must be vercel or memory" }).default("vercel"),
  ),
  NODE_ENV: optionalText,
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  // Name the variable and the rule only. Never print the value: it could be a key.
  const issue = parsed.error.issues[0];
  const name = String(issue?.path[0] ?? "unknown");
  console.error(`Setting error in backend/.env: ${name} ${issue?.message ?? "is not valid"}.`);
  process.exit(1);
}

function backupModel(backup: string, main: string): string | undefined {
  return backup.toLowerCase() === "off" || backup === main ? undefined : backup;
}

export const env = {
  /** Never print or log this: it holds the database password. */
  databaseUrl: parsed.data.DATABASE_URL,
  /** Never print or log this: anyone with it can make Teacher logins. */
  jwtSecret: parsed.data.JWT_SECRET,
  port: parsed.data.PORT,
  /** The website origins allowed to call this API (CORS), e.g. ["https://kiddex.vercel.app"]. */
  frontendOrigins: parsed.data.FRONTEND_URL,
  /** True on the real server (Render sets NODE_ENV=production). */
  isProduction: parsed.data.NODE_ENV === "production",
  groqApiKey: parsed.data.GROQ_API_KEY,
  groqModel: parsed.data.GROQ_MODEL,
  aiTimeoutMs: parsed.data.AI_TIMEOUT_MS,
  /** Lessons each Teacher may send to the AI per PH day. */
  teacherDailyLessons: parsed.data.TEACHER_DAILY_LESSONS,
  /** The backup Groq model, or undefined when it is "off" or the same as the main one. */
  groqBackupModel: backupModel(parsed.data.GROQ_BACKUP_MODEL, parsed.data.GROQ_MODEL),
  /** The model that reads lesson pictures, or undefined when picture reading is off. */
  groqPictureModel: parsed.data.GROQ_PICTURE_MODEL.toLowerCase() === "off" ? undefined : parsed.data.GROQ_PICTURE_MODEL,
  /** Main model first, then the backup (when there is one). */
  aiOrder: (backupModel(parsed.data.GROQ_BACKUP_MODEL, parsed.data.GROQ_MODEL) ? ["groq", "groq-backup"] : ["groq"]) as AiProviderName[],
  /** Never print or log this: anyone with it can read and delete the kept lesson files. */
  blobToken: parsed.data.BLOB_READ_WRITE_TOKEN,
  /** The folder in the Blob store for this server's lesson files ("dev" or "live"). */
  lessonFilesPrefix: parsed.data.LESSON_FILES_PREFIX,
  /** Where lesson files are kept: the real Vercel Blob store, or in memory (test script only). */
  lessonFilesStore: parsed.data.LESSON_FILES_STORE,
  /** Test only: mark every Nth unmarked card. Always off in production (NODE_ENV=production). */
  devMarkEvery: parsed.data.NODE_ENV === "production" ? undefined : parsed.data.DEV_MARK_EVERY,
};
