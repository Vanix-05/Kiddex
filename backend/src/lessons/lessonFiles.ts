// Keeps the original lesson files (PDF, Word, PowerPoint) in a PRIVATE Vercel Blob store.
// All Blob code lives here and nowhere else.
//
// - A file sits at "<prefix>/lessons/<random 24-char id>.<pdf|docx|pptx>". The id is random,
//   never the lesson id or the file name, so the path tells nothing.
// - Saving never throws and never makes an upload fail: it answers { key } or a short
//   note ("full" | "error" | "off") and the lesson is made either way.
// - Files are only ever read through the backend (streamed to the owner Teacher). A Blob
//   address is never sent to a browser.
// - Logs only short reason codes and counts: never a token, path, key, id or file name.
//
// LESSON_FILES_STORE=memory swaps the real store for a Map (only for npm run test-lesson-files).
import { randomBytes } from "node:crypto";
import { Readable } from "node:stream";
import type { ReadableStream as WebReadableStream } from "node:stream/web";
import { BlobError, BlobNotFoundError, BlobStoreSuspendedError, del, get, list, put } from "@vercel/blob";
import { env } from "../config/env";
import type { LessonFileType } from "./readLessonFile";

export type FileNote = "full" | "error" | "off";
export type SaveResult = { key: string } | { note: FileNote };
export interface OpenedFile {
  stream: Readable;
  size: number;
}

/** How long one save may take before we give up (the lesson is still made). */
const SAVE_TIMEOUT_MS = 20_000;

export const CONTENT_TYPES: Record<LessonFileType, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

/** The folder of this server's lesson files ("dev/lessons/" or "live/lessons/"). */
export const lessonFilesFolder = () => `${env.lessonFilesPrefix}/lessons/`;

// ---------- The two stores ----------

interface Store {
  /** Is keeping files possible at all? false = no token. */
  on(): boolean;
  put(path: string, buffer: Buffer, contentType: string, signal: AbortSignal): Promise<void>;
  open(path: string): Promise<OpenedFile | null>;
  remove(paths: string[]): Promise<void>;
  /** Every file under the folder: path and size. */
  list(folder: string): Promise<{ path: string; size: number }[]>;
}

const vercelStore: Store = {
  on: () => Boolean(env.blobToken),

  async put(path, buffer, contentType, signal) {
    await put(path, buffer, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: false,
      contentType,
      token: env.blobToken,
      abortSignal: signal,
    });
  },

  async open(path) {
    try {
      const result = await get(path, { access: "private", useCache: false, token: env.blobToken });
      if (!result || result.statusCode !== 200) return null;
      return {
        stream: Readable.fromWeb(result.stream as unknown as WebReadableStream<Uint8Array>),
        size: result.blob.size,
      };
    } catch (err) {
      if (err instanceof BlobNotFoundError) return null;
      throw err;
    }
  },

  async remove(paths) {
    if (paths.length) await del(paths, { token: env.blobToken });
  },

  async list(folder) {
    const found: { path: string; size: number }[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix: folder, cursor, limit: 1000, token: env.blobToken });
      for (const blob of page.blobs) found.push({ path: blob.pathname, size: blob.size });
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return found;
  },
};

// The test store: a Map. It can be told to fail the next save, or to act as if there were no token.
const memoryFiles = new Map<string, Buffer>();
let memoryFailNext = false;
let memoryOff = false;

const memoryStore: Store = {
  on: () => !memoryOff,
  async put(path, buffer) {
    if (memoryFailNext) {
      memoryFailNext = false;
      throw new Error("memory store: told to fail");
    }
    memoryFiles.set(path, Buffer.from(buffer)); // a copy: the upload clears its own buffer afterwards
  },
  async open(path) {
    const buffer = memoryFiles.get(path);
    return buffer ? { stream: Readable.from([buffer]), size: buffer.length } : null;
  },
  async remove(paths) {
    for (const path of paths) memoryFiles.delete(path);
  },
  async list(folder) {
    return [...memoryFiles].filter(([path]) => path.startsWith(folder)).map(([path, buffer]) => ({ path, size: buffer.length }));
  },
};

const store = (): Store => (env.lessonFilesStore === "memory" ? memoryStore : vercelStore);

/** Only for npm run test-lesson-files (LESSON_FILES_STORE=memory). Does nothing on the real store. */
export const memoryLessonFiles = {
  failNextSave: () => void (memoryFailNext = true),
  setOff: (off: boolean) => void (memoryOff = off),
  has: (key: string) => memoryFiles.has(key),
  count: () => memoryFiles.size,
};

// ---------- What the rest of the app uses ----------

/** True when files can be kept (a token is set, or the test store is on). */
export const lessonFilesOn = (): boolean => store().on();

/** The one startup line. Never prints the token. */
export function lessonFilesStatus(): string {
  if (env.lessonFilesStore === "memory") return "[lesson files] on (memory, test only)";
  return lessonFilesOn() ? "[lesson files] on" : "[lesson files] off (no token)";
}

/** A short safe reason for the log, and whether it means the free store is full. */
function failureOf(err: unknown, timedOut: boolean): { note: FileNote; reason: string } {
  if (timedOut) return { note: "error", reason: "timeout" };
  if (err instanceof BlobStoreSuspendedError) return { note: "full", reason: "store suspended" };
  // Over the free plan's limit: Vercel may answer with a message about the quota or limit.
  if (err instanceof BlobError && /quota|limit|exceed|storage full|insufficient/i.test(err.message)) {
    return { note: "full", reason: "store full" };
  }
  return { note: "error", reason: err instanceof BlobError ? "blob error" : "network" };
}

/**
 * Keeps the original file. Never throws. ownerId and lessonId are NOT part of the path
 * (it is random); they are taken so the call reads clearly at the upload.
 */
export async function saveLessonFile(
  _ownerId: string,
  _lessonId: string,
  fileType: LessonFileType,
  buffer: Buffer,
): Promise<SaveResult> {
  const s = store();
  if (!s.on()) return { note: "off" };

  const key = `${lessonFilesFolder()}${randomBytes(18).toString("base64url")}.${fileType}`;
  const controller = new AbortController();
  let timedOut = false;
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
      reject(new Error("timeout"));
    }, SAVE_TIMEOUT_MS);
  });
  try {
    await Promise.race([s.put(key, buffer, CONTENT_TYPES[fileType], controller.signal), timeout]);
    return { key };
  } catch (err) {
    const { note, reason } = failureOf(err, timedOut);
    console.warn(`[lesson files] save failed (${reason})`);
    return { note };
  } finally {
    clearTimeout(timer);
  }
}

/** The kept file as a stream with its size, or null if it is gone (or keeping is off). Throws if the store can't be reached. */
export async function openLessonFile(key: string): Promise<OpenedFile | null> {
  const s = store();
  if (!s.on()) return null;
  return s.open(key);
}

/** The kept file's bytes, or null if it is gone. */
export async function readLessonFileBytes(key: string): Promise<Buffer | null> {
  const opened = await openLessonFile(key);
  if (!opened) return null;
  const parts: Buffer[] = [];
  for await (const part of opened.stream) parts.push(Buffer.isBuffer(part) ? part : Buffer.from(part as Uint8Array));
  return Buffer.concat(parts);
}

/** Deletes one kept file. Never throws. */
export async function deleteLessonFile(key: string): Promise<boolean> {
  return (await deleteLessonFiles([key])) === 1;
}

/** Deletes kept files (100 per call). Never throws. Answers how many were deleted. */
export async function deleteLessonFiles(keys: string[]): Promise<number> {
  const s = store();
  if (!keys.length || !s.on()) return 0;
  let deleted = 0;
  for (let i = 0; i < keys.length; i += 100) {
    const batch = keys.slice(i, i + 100);
    try {
      await s.remove(batch);
      deleted += batch.length;
    } catch {
      console.warn("[lesson files] delete failed");
    }
  }
  return deleted;
}

/** Every kept file of this server (this prefix): key and size. For npm run lesson-files. Throws if the store can't be reached. */
export function listLessonFiles(): Promise<{ key: string; size: number }[]> {
  return store()
    .list(lessonFilesFolder())
    .then((files) => files.map(({ path, size }) => ({ key: path, size })));
}

/**
 * The real check for npm run lesson-files -- --selftest: puts a 1 KB file under
 * "<prefix>/selftest/", reads it back, deletes it. Answers "OK" or a short error code.
 */
export async function selfTestLessonFiles(): Promise<string> {
  const s = store();
  if (!s.on()) return "OFF (no token)";
  const path = `${env.lessonFilesPrefix}/selftest/${randomBytes(18).toString("base64url")}.txt`;
  const bytes = randomBytes(1024);
  let step = "put";
  try {
    await s.put(path, bytes, "text/plain", AbortSignal.timeout(SAVE_TIMEOUT_MS));
    step = "read";
    const opened = await s.open(path);
    if (!opened) return "READ_NOT_FOUND";
    const parts: Buffer[] = [];
    for await (const part of opened.stream) parts.push(Buffer.from(part as Uint8Array));
    if (!Buffer.concat(parts).equals(bytes)) return "READ_MISMATCH";
    step = "delete";
    await s.remove([path]);
    step = "check";
    return (await s.open(path)) ? "DELETE_LEFT_FILE" : "OK";
  } catch (err) {
    await s.remove([path]).catch(() => undefined);
    const name = err instanceof Error ? err.constructor.name || err.name : "error";
    return `${step.toUpperCase()}_FAILED (${name})`;
  }
}
