// `npm run test-ai-line`: checks the AI line (one lesson at a time, "#N in line") and the
// per-Teacher daily limit (TEACHER_DAILY_LESSONS). Needs DATABASE_URL (backend/.env).
// A fake AI answers (no real AI is called). Uses throwaway Teachers whose names start with
// "zz-test-" and ALWAYS deletes what it made at the end, even when a check fails.
import path from "node:path";
import type { AddressInfo } from "node:net";
import { randomBytes } from "node:crypto";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });
// A small limit, so the test does not need 15 lessons.
process.env.TEACHER_DAILY_LESSONS = "3";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `  (${detail})`}`);
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Reply = { status: number; body: Record<string, any> };

async function main() {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { startOfPhDay } = require("../lessons/makeLessonQuestions") as typeof import("../lessons/makeLessonQuestions");
  check("PH day starts 16:00 UTC the day before", startOfPhDay(new Date("2026-12-11T15:59:00Z")).toISOString() === "2026-12-10T16:00:00.000Z");
  check("PH day: 16:00 UTC is the next day", startOfPhDay(new Date("2026-12-11T16:00:00Z")).toISOString() === "2026-12-11T16:00:00.000Z");

  if (!process.env.DATABASE_URL) {
    console.log("SKIP  line walkthrough (DATABASE_URL is not set)");
    return;
  }
  const { prisma } = require("../db/prisma") as typeof import("../db/prisma");
  const { app } = require("../app") as typeof import("../app");
  const { makeTeacherToken } = require("../auth/tokens") as typeof import("../auth/tokens");
  const { groq, groqBackup } = require("../ai/providers/groq") as typeof import("../ai/providers/groq");
  const { pumpLine } = require("../lessons/makeLessonQuestions") as typeof import("../lessons/makeLessonQuestions");
  /* eslint-enable @typescript-eslint/no-require-imports */

  // Fake AI: answers after `aiMs`, one quiz list. Each call waits for its own gate.
  let aiCalls = 0;
  let gate: () => void = () => {};
  let gateOpen = false;
  const opened = () => new Promise<void>((resolve) => (gateOpen ? resolve() : (gate = resolve)));
  groq.hasKey = true;
  groqBackup.hasKey = false;
  groq.estimateTokens = undefined;
  groq.ask = async (request) => {
    aiCalls++;
    await opened();
    const quizShow = Array.from({ length: 12 }, (_, i) => ({
      prompt: `What is number ${i + 1} in the plant lesson?`,
      choices: ["roots", "leaves", "stem", "flower"],
      answer: "roots",
      level: "easy",
      explanation: "Plants take in water through their roots.",
      sourcePage: 1,
      sourceQuote: "Plants take in water through their roots.",
      unsure: false,
    }));
    void request;
    return { json: { quizShow }, lesson: { text: "x", textWasCut: false, lastUnitUsed: 1, estimatedTokens: 100 } as never };
  };

  const tag = `zz-test-${randomBytes(4).toString("hex")}`;
  const teacherIds: string[] = [];
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (method: string, url: string, token: string, body?: unknown): Promise<Reply> => {
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch(base + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, body: (await res.json().catch(() => ({}))) as Record<string, any> };
  };
  const units = [{ number: 1, text: "Plants take in water through their roots. ".repeat(40) }];

  try {
    const teacher = await prisma.teacher.create({ data: { email: `${tag}@kiddex.test`, name: `${tag}-a`, passwordHash: "x" } });
    const other = await prisma.teacher.create({ data: { email: `${tag}-2@kiddex.test`, name: `${tag}-b`, passwordHash: "x" } });
    teacherIds.push(teacher.id, other.id);
    const tokenA = makeTeacherToken(teacher);
    const tokenB = makeTeacherToken(other);
    const newLesson = (ownerId: string, name: string) =>
      prisma.lesson.create({
        data: {
          ownerId, fileName: `${tag}-${name}.pdf`, fileType: "pdf", sizeBytes: 1, unitLabel: "page", unitCount: 1,
          unitCountIsEstimate: false, wordCount: 320, textLevel: "ok", units,
        },
      });
    const make = (token: string, id: string) =>
      call("POST", `/api/lessons/${id}/generate`, token, { topic: "Plants", subject: "Science", grade: 4, games: ["quiz-show"] });
    const detail = (token: string, id: string) => call("GET", `/api/lessons/${id}`, token);

    const limit0 = await call("GET", "/api/lessons/daily-limit", tokenA);
    check("daily limit: a new Teacher has 3 of 3 left", limit0.body.left === 3 && limit0.body.limit === 3, JSON.stringify(limit0.body));

    const a1 = await newLesson(teacher.id, "a1");
    const a2 = await newLesson(teacher.id, "a2");
    const b1 = await newLesson(other.id, "b1");
    check("make a1: accepted", (await make(tokenA, a1.id)).status === 202);
    await wait(300);
    check("make a2: accepted", (await make(tokenA, a2.id)).status === 202);
    check("make b1 (other Teacher): accepted", (await make(tokenB, b1.id)).status === 202);
    await wait(300);

    const dA1 = await detail(tokenA, a1.id);
    const dA2 = await detail(tokenA, a2.id);
    const dB1 = await detail(tokenB, b1.id);
    check("a1 is being made (not in line)", dA1.body.makingStep === "writing" && dA1.body.queue === null, JSON.stringify([dA1.body.makingStep, dA1.body.queue]));
    check("only ONE lesson at a time reaches the AI", aiCalls === 1, String(aiCalls));
    check("a2 is #2 in line, about 1 minute", dA2.body.makingStep === "queued" && dA2.body.queue?.position === 2 && dA2.body.queue?.minutes === 1, JSON.stringify(dA2.body.queue));
    check("b1 is #3 in line, about 2 minutes", dB1.body.queue?.position === 3 && dB1.body.queue?.minutes === 2, JSON.stringify(dB1.body.queue));
    check("a waiting lesson shows no elapsed seconds", dA2.body.seconds === null, String(dA2.body.seconds));

    const left = await call("GET", "/api/lessons/daily-limit", tokenA);
    check("daily limit: 2 used, 1 left", left.body.used === 2 && left.body.left === 1, JSON.stringify(left.body));

    // Let the AI answer everything: the line runs in order until it is empty.
    gateOpen = true;
    gate();
    for (let i = 0; i < 40; i++) {
      const done = await prisma.lesson.count({ where: { id: { in: [a1.id, a2.id, b1.id] }, status: "ready" } });
      if (done === 3) break;
      await wait(150);
    }
    const rows = await prisma.lesson.findMany({ where: { id: { in: [a1.id, a2.id, b1.id] } }, orderBy: { makingStartedAt: "asc" } });
    check("all 3 lessons got their questions", rows.every((r) => r.status === "ready"), rows.map((r) => r.status).join(","));
    check("they were made in line order (a1, a2, b1)", rows.map((r) => r.id).join() === [a1.id, a2.id, b1.id].join());

    // The limit: a3 uses the last one, a4 is refused, a "Try again" of a failed lesson today is free.
    const a3 = await newLesson(teacher.id, "a3");
    const a4 = await newLesson(teacher.id, "a4");
    check("make a3: accepted (3rd today)", (await make(tokenA, a3.id)).status === 202);
    const refused = await make(tokenA, a4.id);
    check("make a4: refused with DAILY_LIMIT (429)", refused.status === 429 && refused.body?.error?.code === "DAILY_LIMIT", JSON.stringify(refused.body));
    const a4row = await prisma.lesson.findUnique({ where: { id: a4.id } });
    check("a4 stays uploaded (file kept for tomorrow)", a4row?.status === "uploaded", a4row?.status);
    for (let i = 0; i < 40 && (await prisma.lesson.findUnique({ where: { id: a3.id } }))?.status !== "ready"; i++) await wait(150);
    await prisma.question.deleteMany({ where: { lessonId: a3.id } });
    await prisma.lesson.update({ where: { id: a3.id }, data: { status: "failed", errorCode: "AI_BUSY" } });
    check("Try again on a lesson already counted today: accepted", (await make(tokenA, a3.id)).status === 202);
    const otherLeft = await call("GET", "/api/lessons/daily-limit", tokenB);
    check("the other Teacher's limit is separate (1 used)", otherLeft.body.used === 1, JSON.stringify(otherLeft.body));

    // Deleting a lesson does not give a lesson back.
    for (let i = 0; i < 40 && (await prisma.lesson.findUnique({ where: { id: a3.id } }))?.status !== "ready"; i++) await wait(150);
    await prisma.question.deleteMany({ where: { lessonId: a1.id } });
    await prisma.lesson.delete({ where: { id: a1.id } });
    const afterDelete = await call("GET", "/api/lessons/daily-limit", tokenA);
    check("deleting a lesson does not give it back", afterDelete.body.left === 0, JSON.stringify(afterDelete.body));

    // After a restart: a lesson left waiting in the database still gets its turn.
    const b2 = await newLesson(other.id, "b2");
    await prisma.lesson.update({
      where: { id: b2.id },
      data: { status: "making", makingStep: "queued", queuedAt: new Date(), topic: "Plants", subject: "Science", grade: 4, games: ["quiz-show"] },
    });
    await pumpLine();
    const b2row = await prisma.lesson.findUnique({ where: { id: b2.id } });
    check("after a restart, a waiting lesson is made by the next pump", b2row?.status === "ready", b2row?.status);
  } catch (err) {
    check("line walkthrough ran without a crash", false, err instanceof Error ? err.message : "error");
  } finally {
    try {
      await prisma.question.deleteMany({ where: { lesson: { ownerId: { in: teacherIds } } } });
      await prisma.lesson.deleteMany({ where: { ownerId: { in: teacherIds } } });
      await prisma.aiUse.deleteMany({ where: { teacherId: { in: teacherIds } } });
      await prisma.teacher.deleteMany({ where: { id: { in: teacherIds } } });
    } catch {
      console.log("Could not delete the test data. Delete Teachers whose names start with zz-test- by hand.");
    }
    server.close();
    await prisma.$disconnect();
  }
}

void main().then(() => {
  console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll checks PASS");
  process.exit(failures ? 1 : 0);
});
