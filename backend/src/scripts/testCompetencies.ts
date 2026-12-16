// `npm run test-competencies`: checks the DepEd MATATAG competencies (Revision step 2).
// 1. The list itself (no database): size, ids, exact wording of a few known lines.
// 2. The separate competency request with a fake AI (no database, no real AI call).
// 3. With backend/.env: a fake AI makes questions (no real AI call), then a walkthrough of the
//    addresses on the real database with a throwaway Teacher and lessons (names start with "zz-test-"):
//    GET /api/competencies, picking a competency, "None of these", wrong picks, Approve all
//    blocked until every question has one, a subject with no list, and the same-grade rule for review
//    packs (a Grade 4 lesson only goes to a Grade 4 section). ALWAYS deletes what it made.
import path from "node:path";
import type { AddressInfo } from "node:net";
import { randomBytes } from "node:crypto";
import dotenv from "dotenv";
import {
  ALL_DEPED_SUBJECTS,
  competenciesFor,
  competencyLabel,
  findCompetency,
  hasCompetencies,
  isCompetencyFor,
} from "../content/competencies";
import { MATATAG_COMPETENCIES } from "../content/matatagCompetencies";

dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `  (${detail})`}`);
}

// ---------- 1. The list ----------

function listChecks() {
  check("942 competencies in all", MATATAG_COMPETENCIES.length === 942, String(MATATAG_COMPETENCIES.length));
  check("every id is different", new Set(MATATAG_COMPETENCIES.map((c) => c.id)).size === MATATAG_COMPETENCIES.length);
  for (const subject of ["Math", "Science", "English", "Filipino"]) {
    for (const grade of [3, 4, 5, 6]) {
      const list = competenciesFor(subject, grade);
      const quarters = new Set(list.map((c) => c.quarter));
      check(`${subject} ${grade}: has a list for all 4 quarters`, list.length > 0 && quarters.size === 4, `${list.length} / ${[...quarters]}`);
    }
  }
  const fraction = findCompetency("MATH4-Q2-11");
  check(
    "Math 4, Quarter 2, #11 is word for word from the guide",
    fraction?.text === "identify proper fractions, improper fractions, and mixed numbers.",
    fraction?.text,
  );
  check("Math label is Q2 · #11", !!fraction && competencyLabel(fraction) === "Q2 · #11");
  const english = competenciesFor("English", 4)[0];
  check("English keeps the guide's code (EN4LR-I-1)", english?.code === "EN4LR-I-1" && competencyLabel(english) === "EN4LR-I-1", english?.code ?? "");
  check("Science 4 Q2 #7 is the food chain line", findCompetency("SCI4-Q2-7")?.text.startsWith("draw a simple food chain") === true);
  check("Filipino 4 Q1 #1 starts with Nauunawaan", findCompetency("FIL4-Q1-1")?.text.startsWith("Nauunawaan") === true);
  check("Araling Panlipunan has no list yet", !hasCompetencies("Araling Panlipunan", 4));
  check("no competency text is empty", MATATAG_COMPETENCIES.every((c) => c.text.trim().length >= 10));
  check("only Math, Science, English and Filipino can be picked", ALL_DEPED_SUBJECTS.join(",") === "Math,Science,English,Filipino", ALL_DEPED_SUBJECTS.join(","));
  check("a Math 4 id fits a Math 4 lesson", isCompetencyFor("MATH4-Q2-11", "Math", 4));
  check("a Math 4 id does not fit a Math 5 lesson", !isCompetencyFor("MATH4-Q2-11", "Math", 5));
  check('"none" fits any lesson', isCompetencyFor("none", "Science", 6));
}

// ---------- 2. The competency request (fake AI, no database) ----------

const lesson = {
  id: "test-lesson",
  fileType: "pdf" as const,
  units: [{ number: 1, text: "An improper fraction has a top number bigger than its bottom number. 7/5 is an improper fraction." }],
};
const card = (extra: object) => ({
  type: "multiple_choice",
  prompt: "Which of these is an improper fraction?",
  choices: ["3/4", "7/5", "1/2", "2/9"],
  answer: "7/5",
  level: "easy",
  sourceQuote: "7/5 is an improper fraction.",
  ...extra,
});
const qcard = (prompt: string) =>
  ({ type: "multiple_choice", prompt, choices: ["3/4", "7/5"], answer: "7/5", subject: "Math", topic: "Fractions", grade: 4, level: "easy" }) as never;

async function tagRequestChecks() {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { groq } = require("../ai/providers/groq") as typeof import("../ai/providers/groq");
  const { tagCompetencies, buildCompetencyPrompt } = require("../lessons/tagCompetencies") as typeof import("../lessons/tagCompetencies");
  /* eslint-enable @typescript-eslint/no-require-imports */
  const math = competenciesFor("Math", 4).map((c, i) => ({ key: `C${i + 1}`, text: c.text }));
  const prompt = buildCompetencyPrompt("Math", 4, math, 3);
  check("instructions list the competencies as keys", prompt.includes("C1: illustrate different angles") && prompt.includes("Grade 4 Math"));
  const big = competenciesFor("English", 3);
  const bigPrompt = buildCompetencyPrompt("English", 3, big.map((c, i) => ({ key: `C${i + 1}`, text: c.text })), 16);
  check("the biggest list (English 3) is under 10,000 characters (~2,500 tokens)", bigPrompt.length < 10_000, String(bigPrompt.length));

  const real = { ask: groq.ask, hasKey: groq.hasKey, estimate: groq.estimateTokens };
  groq.hasKey = true;
  groq.estimateTokens = undefined;
  let sent = { instructions: "", text: "" };
  const cards = [qcard("Which is improper?"), qcard("Which is proper?"), qcard("Pick one."), qcard("Find one."), qcard("Choose one.")];
  try {
    groq.ask = async (request) => {
      sent = { instructions: request.instructions, text: request.lesson.units.map((u) => u.text).join("\n") };
      return { json: { Q1: "C1", Q2: "c2", Q3: 1, Q4: "C9999", Q5: "" }, lesson: { text: "x", textWasCut: false, lastUnitUsed: 1, estimatedTokens: 100 } as never };
    };
    const got = await tagCompetencies(cards, { subject: "Math", grade: 4 }, { order: ["groq"] } as never);
    const ids = got.cards.map((c) => c.competencyId ?? "-");
    const first = competenciesFor("Math", 4);
    check('AI keys become ids ("C1", "c2", 1); unknown or empty = "none" (no fit)', ids.join(",") === [first[0].id, first[1].id, first[0].id, "none", "none"].join(","), ids.join(","));
    check("only the questions are sent (no lesson text)", sent.text.includes("Q1: Which is improper? (answer: 7/5)") && sent.text.includes("Q5:"));
    check("info counts 3 of 5 tagged", got.info?.tagged === 3 && got.info?.questions === 5 && got.info.listSize === first.length);

    groq.ask = async () => { throw new Error("down"); };
    const failed = await tagCompetencies(cards, { subject: "Math", grade: 4 }, { order: ["groq"] } as never);
    check("if the AI fails, questions come back unchanged (no crash)", failed.cards.every((c) => !c.competencyId) && !!failed.info?.failed);

    let asked = false;
    groq.ask = async () => { asked = true; throw new Error("should not be called"); };
    const epp = await tagCompetencies(cards, { subject: "EPP", grade: 4 }, { order: ["groq"] } as never);
    check("a subject with no list (EPP) sends no request", !asked && epp.info === null);
  } catch (err) {
    check("competency request checks ran without a crash", false, err instanceof Error ? err.message : "error");
  } finally {
    groq.ask = real.ask;
    groq.hasKey = real.hasKey;
    groq.estimateTokens = real.estimate;
  }
}

// ---------- 3. Fake AI + database walkthrough ----------

type Reply = { status: number; body: any };

async function databaseChecks() {
  if (!process.env.DATABASE_URL) {
    console.log("SKIP  fake-AI and database checks (DATABASE_URL is not set)");
    return;
  }
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { groq } = require("../ai/providers/groq") as typeof import("../ai/providers/groq");
  const { generateQuestions } = require("../lessons/generateQuestions") as typeof import("../lessons/generateQuestions");
  const { prisma } = require("../db/prisma") as typeof import("../db/prisma");
  const { app } = require("../app") as typeof import("../app");
  const { makeTeacherToken } = require("../auth/tokens") as typeof import("../auth/tokens");
  /* eslint-enable @typescript-eslint/no-require-imports */

  // The fake AI first makes the questions, then answers the competency request.
  const requests: string[] = [];
  const real = { ask: groq.ask, hasKey: groq.hasKey, estimate: groq.estimateTokens };
  groq.hasKey = true;
  groq.estimateTokens = undefined;
  groq.ask = async (request) => {
    requests.push(request.instructions);
    const meta = { text: "x", textWasCut: false, lastUnitUsed: 1, estimatedTokens: 100 } as never;
    if (request.instructions.includes("DepEd learning competencies")) return { json: { Q1: "C1", Q2: "C2", Q3: "C3", Q4: "C9999" }, lesson: meta };
    const prompts = ["Which is an improper fraction?", "Which is a proper fraction?", "What is 11/4 as a mixed number?", "Which is a mixed number?"];
    const quizShow = prompts.map((prompt) => ({ ...card({ prompt }), type: undefined }));
    return { json: { quizShow }, lesson: meta };
  };
  try {
    const result = await generateQuestions({
      lesson: { ...lesson, unitLabel: "page", textLevel: "ok" } as never,
      subject: "Math", topic: "Fractions", grade: 4, games: ["quiz-show"], order: ["groq"],
    });
    const ids = result.cards.map((c) => c.competencyId ?? "-");
    check("fake AI: questions first, then ONE competency request", requests.length === 2 && requests[1].includes("C1: illustrate different angles") && !requests[0].includes("C1: illustrate"), String(requests.length));
    check('fake AI: cards get the matching ids, a made-up key gets "none"', ids.filter((id) => id.startsWith("MATH4-Q1-")).length === 3 && ids.includes("none"), ids.join(","));
    check("fake AI: run info counts the competencies", result.run.competencies?.tagged === 3);
    requests.length = 0;
    await generateQuestions({
      lesson: { ...lesson, unitLabel: "page", textLevel: "ok" } as never,
      subject: "EPP", topic: "Tools", grade: 4, games: ["quiz-show"], order: ["groq"],
    });
    check("fake AI: EPP makes questions with no competency request", requests.length === 1, String(requests.length));
  } catch (err) {
    check("fake AI run without a crash", false, err instanceof Error ? err.message : "error");
  } finally {
    groq.ask = real.ask;
    groq.hasKey = real.hasKey;
    groq.estimateTokens = real.estimate;
  }

  const tag = `zz-test-${randomBytes(4).toString("hex")}`;
  const teacherIds: string[] = [];
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (method: string, url: string, token: string, body?: unknown): Promise<Reply> => {
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch(base + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };
  const codeOf = (r: Reply) => `${r.status} ${r.body?.error?.code ?? ""}`.trim();

  try {
    const teacher = await prisma.teacher.create({ data: { email: `${tag}@kiddex.test`, name: `${tag}-teacher`, passwordHash: "not-a-hash" } });
    teacherIds.push(teacher.id);
    const token = makeTeacherToken(teacher);

    const makeLesson = async (subject: string, competencyIds: (string | null)[]) => {
      const lessonRow = await prisma.lesson.create({
        data: {
          ownerId: teacher.id, topic: `${tag}-topic`, subject, grade: 4, games: ["quiz-show"], fileName: `${tag}.pdf`, fileType: "pdf",
          sizeBytes: 1, unitLabel: "page", unitCount: 1, unitCountIsEstimate: false, wordCount: 100, textLevel: "ok", units: [], status: "ready",
        },
      });
      for (const [i, competencyId] of competencyIds.entries()) {
        await prisma.question.create({
          data: {
            lessonId: lessonRow.id, position: i + 1, type: "multiple_choice", prompt: `Q${i}?`, choices: ["1/2", "2/4"], answer: "1/2",
            subject, topic: `${tag}-topic`, grade: 4, level: "easy", status: "draft", competencyId, competencyBy: competencyId ? "ai" : null,
          },
        });
      }
      return lessonRow;
    };

    const list = await call("GET", "/api/competencies?subject=Math&grade=4", token);
    check("GET /api/competencies: Math 4 list", list.status === 200 && list.body.length === competenciesFor("Math", 4).length && list.body[0].quarter === 1, codeOf(list));
    const none = await call("GET", "/api/competencies?subject=EPP&grade=4", token);
    check("GET /api/competencies: EPP = empty list", none.status === 200 && Array.isArray(none.body) && none.body.length === 0);
    const noLogin = await fetch(`${base}/api/competencies?subject=Math&grade=4`);
    check("GET /api/competencies needs a Teacher login", noLogin.status === 401, String(noLogin.status));

    const math = await makeLesson("Math", ["MATH4-Q2-11", null]);
    const detail = await call("GET", `/api/lessons/${math.id}`, token);
    const [q1, q2] = detail.body.questions;
    check("lesson questions carry competencyId and competencyBy", q1?.competencyId === "MATH4-Q2-11" && q1?.competencyBy === "ai" && q2?.competencyId === undefined);

    // Approve all never needs a competency: one still empty is saved as "none".
    const early = await makeLesson("Math", ["MATH4-Q2-11", null]);
    const earlyApprove = await call("POST", `/api/lessons/${early.id}/approve-all`, token);
    const earlyQs = (await call("GET", `/api/lessons/${early.id}`, token)).body.questions;
    check('Approve all with a question missing a competency works and saves it as "none"',
      earlyApprove.status === 200 && earlyApprove.body.status === "approved" &&
      earlyQs[0]?.competencyId === "MATH4-Q2-11" && earlyQs[1]?.competencyId === "none", codeOf(earlyApprove));

    const wrong = await call("PATCH", `/api/questions/${q2.id}`, token, { competencyId: "MATH5-Q1-1" });
    check("picking another grade's competency -> 400", wrong.status === 400, codeOf(wrong));
    const madeUp = await call("PATCH", `/api/questions/${q2.id}`, token, { competencyId: "nope" });
    check("picking a made-up id -> 400", madeUp.status === 400, codeOf(madeUp));

    const picked = await call("PATCH", `/api/questions/${q2.id}`, token, { competencyId: "MATH4-Q2-12" });
    check("Teacher picks a competency -> saved as the Teacher's", picked.status === 200 && picked.body.competencyId === "MATH4-Q2-12" && picked.body.competencyBy === "teacher", codeOf(picked));
    check("picking a competency keeps the question text", picked.body.prompt === "Q1?");
    const noneOfThese = await call("PATCH", `/api/questions/${q1.id}`, token, { competencyId: "none" });
    check('"None of these" is saved as none', noneOfThese.body.competencyId === "none" && noneOfThese.body.competencyBy === "teacher");

    const edited = await call("PATCH", `/api/questions/${q2.id}`, token, { prompt: "Q1 edited?" });
    check("editing the question text keeps its competency", edited.body.prompt === "Q1 edited?" && edited.body.competencyId === "MATH4-Q2-12");

    const approved = await call("POST", `/api/lessons/${math.id}/approve-all`, token);
    check("Approve all works when every question has one", approved.status === 200 && approved.body.status === "approved", codeOf(approved));

    // Same-grade rule: a Grade 4 lesson only goes to a Grade 4 section.
    const section = (grade: number, name: string) =>
      prisma.section.create({ data: { teacherId: teacher.id, grade, name: `${tag}-${name}`, nameKey: `${tag}-${name}`, color: "yellow", icon: "flower" } });
    const grade3 = await section(3, "g3");
    const grade4 = await section(4, "g4");
    const pack = { name: "Fractions Review", games: ["quiz-show"], dueDate: null };
    // An approved Grade 4 lesson with enough Quiz Show questions (3).
    const ready = await makeLesson("Math", ["MATH4-Q2-11", "MATH4-Q2-12", "MATH4-Q2-13"]);
    await prisma.question.updateMany({ where: { lessonId: ready.id }, data: { status: "approved" } });
    await prisma.lesson.update({ where: { id: ready.id }, data: { status: "approved", approvedAt: new Date() } });
    const wrongGrade = await call("PUT", `/api/sections/${grade3.id}/assignments/${ready.id}`, token, pack);
    check("a Grade 4 lesson can't go to a Grade 3 section -> WRONG_GRADE", codeOf(wrongGrade) === "409 WRONG_GRADE" && /Grade 4 lesson/.test(wrongGrade.body?.error?.message ?? ""), codeOf(wrongGrade));
    const rightGrade = await call("PUT", `/api/sections/${grade4.id}/assignments/${ready.id}`, token, pack);
    check("a Grade 4 lesson goes to a Grade 4 section", rightGrade.status === 200, codeOf(rightGrade));
    // A pack given to a Grade 3 section before the rule (made straight in the database) can still be changed.
    await prisma.assignment.create({ data: { lessonId: ready.id, sectionId: grade3.id, name: "Old pack", games: ["quiz-show"] } });
    const oldPack = await call("PUT", `/api/sections/${grade3.id}/assignments/${ready.id}`, token, { ...pack, dueDate: "2026-12-18" });
    check("a pack given before the rule can still get a new due date", oldPack.status === 200, codeOf(oldPack));

    const afterApprove = await call("PATCH", `/api/questions/${q2.id}`, token, { competencyId: "MATH4-Q2-13" });
    const still = await call("GET", `/api/lessons/${math.id}`, token);
    check("changing only the competency keeps an approved lesson approved", afterApprove.status === 200 && still.body.status === "approved");

    const cleared = await call("PATCH", `/api/questions/${q2.id}`, token, { competencyId: null });
    check("null clears the competency", cleared.status === 200 && cleared.body.competencyId === undefined && cleared.body.competencyBy === undefined);

    const added = await call("POST", `/api/lessons/${math.id}/questions`, token, {
      type: "multiple_choice", prompt: "New one?", choices: ["a", "b"], answer: "a", level: "easy", competencyId: "MATH4-Q2-14",
    });
    check("a Teacher's own question can come with a competency", added.status === 201 && added.body.competencyId === "MATH4-Q2-14" && added.body.competencyBy === "teacher", codeOf(added));

    const epp = await makeLesson("EPP", [null, null]);
    const eppApprove = await call("POST", `/api/lessons/${epp.id}/approve-all`, token);
    check("a subject with no list (EPP) approves without competencies", eppApprove.status === 200, codeOf(eppApprove));
    const eppQ = (await call("GET", `/api/lessons/${epp.id}`, token)).body.questions[0];
    const eppPick = await call("PATCH", `/api/questions/${eppQ.id}`, token, { competencyId: "MATH4-Q2-11" });
    check("EPP question cannot get a Math competency", eppPick.status === 400, codeOf(eppPick));

    const badSubject = await call("POST", `/api/lessons/${epp.id}/generate`, token, { topic: "x", subject: "Cooking", grade: 4, games: ["quiz-show"] });
    check("making questions with a non-DepEd subject -> 400", badSubject.status === 400, codeOf(badSubject));
    const eppSubject = await call("POST", `/api/lessons/${epp.id}/generate`, token, { topic: "x", subject: "EPP", grade: 4, games: ["quiz-show"] });
    check("EPP can't be picked any more -> 400", eppSubject.status === 400, codeOf(eppSubject));
  } catch (err) {
    check("walkthrough ran without a crash", false, err instanceof Error ? err.message : "error");
  } finally {
    await prisma.lesson.deleteMany({ where: { ownerId: { in: teacherIds } } });
    await prisma.section.deleteMany({ where: { teacherId: { in: teacherIds } } });
    await prisma.teacher.deleteMany({ where: { id: { in: teacherIds } } });
    const left = await prisma.teacher.count({ where: { email: { startsWith: tag } } });
    check("clean-up: everything made by the walkthrough is deleted", left === 0);
    server.close();
    await prisma.$disconnect();
  }
}

(async () => {
  listChecks();
  await tagRequestChecks();
  await databaseChecks();
  console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll checks passed.");
  process.exit(failures ? 1 : 0);
})();
