// `npm run test-reports`: checks the Teacher's reports (step 9). First the mastery rule
// (src/games/mastery.ts) and the Philippine week (phWeekDays), which need no database.
//
// When DATABASE_URL is set (backend/.env), it also walks through the reports on the real
// database: it makes a throwaway Teacher, section, 3 registered Students (one never
// plays) + 1 not registered, an approved lesson and a review pack with 2 games (names
// start with "zz-test-"), saves rounds with the same saveRound the real address uses,
// then checks the section's progress, My Students and a Student's page. It ALWAYS
// deletes what it made at the end, even when a check fails.
// Never prints a token, a School ID or the database address.
import path from "node:path";
import type { AddressInfo } from "node:net";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import dotenv from "dotenv";
import { bandOf, needsHelp, overallMastery, stage, topicMastery, type MasteryAnswer } from "../games/mastery";
import { masteredCompetencies, skillKeyOf, skillsByStudent, studentStanding, weakestFirst, weakestSpot } from "../games/skills";
import { phWeekDays } from "../games/streak";
import { packStatus, studentPackOrder } from "../games/packs";
import { bandCounts, dailyActivity, isAway, masteryTrend, weakestCompetency, weeklyRounds } from "../games/analytics";

dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `  (${detail})`}`);
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const R: MasteryAnswer = { right: true, helped: false };
const H: MasteryAnswer = { right: true, helped: true };
const W: MasteryAnswer = { right: false, helped: false };
const times = (n: number, a: MasteryAnswer) => Array.from({ length: n }, () => a);

// ---------- The mastery rule ----------

function pureChecks() {
  check("topicMastery: 7 answers → not enough yet (null)", same(topicMastery(times(7, R)), { percent: null, answers: 7 }));
  check(
    "topicMastery: 8 answers, 6 right → 75",
    same(topicMastery([...times(6, R), ...times(2, W)]), { percent: 75, answers: 8 }),
  );
  check(
    "topicMastery: 20 right + 5 older wrong → 100 (only the last 20 count), 25 answers in all",
    same(topicMastery([...times(20, R), ...times(5, W)]), { percent: 100, answers: 25 }),
  );
  check(
    "topicMastery: 4 right with Buddy Help out of 8 → 25 (help counts half)",
    same(topicMastery([...times(4, H), ...times(4, W)]), { percent: 25, answers: 8 }),
  );
  check("topicMastery: 0 answers → null", same(topicMastery([]), { percent: null, answers: 0 }));
  check(
    "topicMastery: the newest answers are the ones kept (5 newer wrong + 20 older right → 75)",
    topicMastery([...times(5, W), ...times(20, R)]).percent === 75,
  );

  check("needsHelp: one topic 45 and one 90 → true", needsHelp([{ percent: 45 }, { percent: 90 }]) === true);
  check("needsHelp: one topic null and one 70 → false", needsHelp([{ percent: null }, { percent: 70 }]) === false);
  check("needsHelp: 64 is under 65 (Emerging)", needsHelp([{ percent: 64 }]) === true);
  check("needsHelp: exactly 65 is not under 65", needsHelp([{ percent: 65 }]) === false);
  check(
    "bandOf: DepEd descriptors at 64/65/74/75/79/80/89/90",
    same([64, 65, 74, 75, 79, 80, 89, 90].map(bandOf), ["emerging", "developing", "developing", "connecting", "connecting", "benchmarking", "benchmarking", "advancing"]),
  );
  check("overallMastery: average of the not-null ones, rounded", overallMastery([{ percent: 45 }, { percent: 90 }, { percent: null }]) === 68);
  check("overallMastery: none → null", overallMastery([{ percent: null }]) === null && overallMastery([]) === null);
  check(
    "stage: null 0, 64 1, 65 2, 79 2, 80 3",
    same([stage(null), stage(64), stage(65), stage(79), stage(80)], [0, 1, 2, 2, 3]),
  );

  // Mastery per DepEd competency (step 3).
  const day = (d: number) => new Date(Date.UTC(2026, 11, d));
  const ans = (n: number, right: boolean, competencyId: string | null) => times(n, { right, helped: false }).map((a) => ({ ...a, competencyId }));
  const skills = skillsByStudent([
    { studentId: "s1", topic: "Fractions", lesson: "Pack B", endedAt: day(3), answers: [...ans(4, true, "MATH4-Q2-11"), ...ans(4, false, "MATH4-Q2-12")] },
    { studentId: "s1", topic: "Fractions", lesson: "Pack A", endedAt: day(2), answers: [...ans(4, true, "MATH4-Q2-11"), ...ans(2, true, null), ...ans(1, true, "none")] },
    { studentId: "s1", topic: "Fractions", lesson: "Pack A", endedAt: day(1), answers: ans(4, false, "MATH4-Q2-12") },
  ]).get("s1")!;
  const byKey = new Map(skills.map((k) => [k.key, k]));
  const c11 = byKey.get("MATH4-Q2-11");
  const c12 = byKey.get("MATH4-Q2-12");
  const top = byKey.get("topic:fractions");
  check(
    "skills: one per competency, with its label and text as a sentence",
    c11?.label === "Q2 · #11" && c11.text === "Identify proper fractions, improper fractions, and mixed numbers" && c11.lesson === "Pack B",
    JSON.stringify(c11),
  );
  check("skills: competency mastery from all its answers (8 right → 100)", same(c11?.mastery, { percent: 100, answers: 8 }));
  check("skills: 8 wrong → 0, so needs help", same(c12?.mastery, { percent: 0, answers: 8 }) && needsHelp(skills.map((k) => k.mastery)));
  check("skills: questions with no competency (or none) count under the topic", top?.competencyId === null && top.label === null && top.mastery.answers === 3);
  check("skills: mastered = 80%+ competencies only", same(masteredCompetencies(skills), ["MATH4-Q2-11"]));
  check("skills: weakest first, not enough yet last", same([...skills].sort(weakestFirst).map((k) => k.key), ["MATH4-Q2-12", "MATH4-Q2-11", "topic:fractions"]));
  const topic = (topic: string, percent: number | null, answers = 8) => ({ topic, mastery: { percent, answers } });
  check(
    "standing: overall = topic average (all answers), not the competency average",
    same(studentStanding([topic("Fractions", 94, 16)], skills), { mastery: 94, needsHelp: true }),
  );
  check("standing: one round of 8 shows a number even before any competency has 8 answers", studentStanding([topic("Fractions", 75)], []).mastery === 75);
  check("standing: a topic under 65 needs help", studentStanding([topic("Fractions", 64)], []).needsHelp === true);
  check("standing: nothing under 65 → no help needed", studentStanding([topic("Fractions", 65)], []).needsHelp === false);
  check(
    "weakest spot: the competency under 65 with its label",
    weakestSpot([topic("Fractions", 70)], skills)?.text === "Q2 · #12 Rewrite improper fractions into mixed numbers, and vice versa",
  );
  check("weakest spot: no competency under 65 → the weakest topic", same(weakestSpot([topic("Fractions", 60), topic("Decimals", 40)], []), { text: "Decimals", percent: 40 }));
  check("skills: an unknown competency id counts under the topic", skillKeyOf("MATH9-Q9-99", " Fractions ") === "topic:fractions");

  // Sunday 23:30 PH = Sunday 15:30 UTC; Monday 00:30 PH = still Sunday 16:30 UTC.
  const sundayNight = phWeekDays(new Date("2026-11-29T15:30:00Z"));
  check(
    "phWeekDays: Sunday night PH time is still the week of Nov 23–29",
    sundayNight.length === 7 && sundayNight[0] === "2026-11-23" && sundayNight[6] === "2026-11-29",
    sundayNight.join(","),
  );
  const mondayMorning = phWeekDays(new Date("2026-11-29T16:30:00Z"));
  check(
    "phWeekDays: Monday 00:30 PH time (still Sunday in UTC) starts the new week Nov 30–Dec 6",
    mondayMorning[0] === "2026-11-30" && mondayMorning[6] === "2026-12-06",
    mondayMorning.join(","),
  );
  check(
    "phWeekDays: a Wednesday gives Monday to Sunday",
    same(phWeekDays(new Date("2026-11-25T02:00:00Z")), [
      "2026-11-23",
      "2026-11-24",
      "2026-11-25",
      "2026-11-26",
      "2026-11-27",
      "2026-11-28",
      "2026-11-29",
    ]),
  );
}

// The Teacher's Student page: each pack's status and order (no database).
function studentPackChecks() {
  const due = (day: string) => new Date(`${day}T04:00:00Z`); // noon PH, like dueDateFromText
  const at = (iso: string) => new Date(iso);
  check("pack status: not done → notDone", packStatus(null, due("2026-12-01")) === "notDone");
  check("pack status: done before the due day → onTime", packStatus(at("2026-11-30T02:00:00Z"), due("2026-12-01")) === "onTime");
  check("pack status: done on the due day (23:59 PH) → onTime", packStatus(at("2026-12-01T15:59:00Z"), due("2026-12-01")) === "onTime");
  check("pack status: done the day after the due day (00:01 PH) → late", packStatus(at("2026-12-01T16:01:00Z"), due("2026-12-01")) === "late");
  check("pack status: no due date → never late", packStatus(at("2030-01-01T02:00:00Z"), null) === "onTime");

  const p = (name: string, dueDay: string | null, doneIso: string | null) => ({
    name,
    dueDate: dueDay ? due(dueDay) : null,
    doneTime: doneIso ? at(doneIso) : null,
  });
  const order = studentPackOrder([
    p("done-old", "2026-11-20", "2026-11-18T02:00:00Z"),
    p("open-no-due", null, null),
    p("open-due-later", "2026-12-10", null),
    p("done-new", null, "2026-12-03T02:00:00Z"),
    p("open-past-due", "2026-11-25", null),
    p("open-due-soon", "2026-12-04", null),
  ]).map((x) => x.name);
  check(
    "pack order: not done first (past due, then soonest, no due date last), then done (newest first)",
    same(order, ["open-past-due", "open-due-soon", "open-due-later", "open-no-due", "done-new", "done-old"]),
    JSON.stringify(order),
  );
}


// ---------- Learning analytics (step 5) ----------

function analyticsChecks() {
  // "now" = Wednesday Dec 16, 2026, 10:00 PH time (02:00 UTC). This week = Dec 14–20.
  const now = new Date("2026-12-16T02:00:00Z");
  const at = (day: string, hourPh = 10) => new Date(Date.parse(`${day}T00:00:00Z`) + (hourPh - 8) * 3_600_000);
  const rounds = [
    { studentId: "a", createdAt: at("2026-12-14") },
    { studentId: "a", createdAt: at("2026-12-14", 15) },
    { studentId: "b", createdAt: at("2026-12-14") },
    { studentId: "b", createdAt: at("2026-12-12") }, // a Saturday
    { studentId: "a", createdAt: at("2026-11-23") }, // Monday 3 weeks ago (first chart day)
    { studentId: "a", createdAt: at("2026-11-22") }, // Sunday before: not in the chart
  ];
  const daily = dailyActivity(rounds, now);
  check(
    "dailyActivity: 4 weeks Mon–Fri (20 days) + the Saturday someone played, oldest first",
    daily.length === 21 && daily[0]?.day === "2026-11-23" && daily.some((d) => d.day === "2026-12-12" && d.weekday === "Sat"),
    JSON.stringify(daily.map((d) => d.day)),
  );
  const d = (day: string) => daily.find((x) => x.day === day);
  check("dailyActivity: Mon Dec 14 = 2 Students, 3 rounds", same(d("2026-12-14"), { day: "2026-12-14", weekday: "Mon", students: 2, rounds: 3 }), JSON.stringify(d("2026-12-14")));
  check("dailyActivity: a past day nobody played = 0, a future day = null", d("2026-12-15")?.students === 0 && d("2026-12-17")?.students === null && d("2026-12-17")?.rounds === null);
  check("dailyActivity: Sun Nov 22 (before the 4 weeks) is left out", !d("2026-11-22"));

  check(
    "bandCounts: 40, 70, 77, 85, 95, 64, null",
    same(bandCounts([40, 70, 77, 85, 95, 64, null]), { emerging: 2, developing: 1, connecting: 1, benchmarking: 1, advancing: 1, justStarted: 1 }),
  );

  const skill = (key: string, label: string | null, percent: number | null) => ({
    key, competencyId: label ? key : null, label, text: key, lesson: "L", newestAt: now, mastery: { percent, answers: percent === null ? 3 : 20 },
  });
  check(
    "weakestCompetency: lowest competency with 8+ answers, even above 65",
    same(weakestCompetency([], [skill("C1", "Q1 · #1", 88), skill("C2", "Q1 · #2", 72), skill("C3", "Q1 · #3", null)]), { label: "Q1 · #2", text: "C2", percent: 72 }),
  );
  check(
    "weakestCompetency: no competency with 8+ answers → the weakest topic; nothing → null",
    same(weakestCompetency([{ topic: "Fractions", mastery: { percent: 60, answers: 9 } }], [skill("C3", "Q1 · #3", null)]), { label: null, text: "Fractions", percent: 60 }) &&
      weakestCompetency([], []) === null,
  );

  check("isAway: played 6 days ago (Thu Dec 10) → not away", isAway([{ createdAt: at("2026-12-10") }], now) === false);
  check("isAway: last played 7 days ago (Wed Dec 9) → away; never played → away", isAway([{ createdAt: at("2026-12-09") }], now) === true && isAway([], now) === true);

  const weeks = weeklyRounds(rounds, now);
  check(
    "weeklyRounds: 6 weeks Mon Nov 9 … Mon Dec 14, rounds 0,1,1,0,1,3",
    same(weeks.map((w) => w.from), ["2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07", "2026-12-14"]) &&
      same(weeks.map((w) => w.rounds), [0, 1, 1, 0, 1, 3]),
    JSON.stringify(weeks),
  );

  const r = (topic: string, day: string, right: number, total: number) => ({
    topic, endedAt: at(day), answers: times(total, W).map((a, i) => (i < right ? R : a)),
  });
  // Newest first: round 1 (4 answers, no point yet), round 2 makes 8 → 50%, round 3 another topic 100 → (50+100)/2 = 75.
  const trend = masteryTrend([r("Nouns", "2026-12-14", 8, 8), r("Fractions", "2026-12-11", 0, 4), r("Fractions", "2026-12-10", 4, 4)]);
  check(
    "masteryTrend: no point before 8 answers, then the topic average after each round",
    same(trend, [{ day: "2026-12-11", percent: 50 }, { day: "2026-12-14", percent: 75 }]),
    JSON.stringify(trend),
  );
}

// ---------- Database walkthrough ----------

type Reply = { status: number; body: Record<string, any> };

async function databaseWalkthrough() {
  if (!process.env.DATABASE_URL) {
    console.log("SKIP  database walkthrough (DATABASE_URL is not set)");
    return;
  }
  // Loaded only now: these need the database settings (env.ts stops without them).
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { prisma } = require("../db/prisma") as typeof import("../db/prisma");
  const { app } = require("../app") as typeof import("../app");
  const { makeTeacherToken } = require("../auth/tokens") as typeof import("../auth/tokens");
  const { saveRound } = require("../store/gameStore") as typeof import("../store/gameStore");
  const { sectionProgress } = require("../store/reportStore") as typeof import("../store/reportStore");

  const tag = `zz-test-${randomBytes(4).toString("hex")}`;
  const made: { teacherId?: string; teacher2Id?: string; sectionId?: string; section2Id?: string; lessonId?: string } =
    {};
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (url: string, token: string): Promise<Reply> => {
    const res = await fetch(base + url, { headers: { Authorization: `Bearer ${token}` } });
    return { status: res.status, body: (await res.json().catch(() => ({}))) as Record<string, any> };
  };

  try {
    const teacher = await prisma.teacher.create({
      data: { email: `${tag}@kiddex.test`, name: `${tag}-teacher`, passwordHash: "not-a-hash" },
    });
    made.teacherId = teacher.id;
    const section = await prisma.section.create({
      data: { teacherId: teacher.id, grade: 4, name: tag, nameKey: tag, color: "yellow", icon: "flower" },
    });
    made.sectionId = section.id;

    // School IDs in a known order: a < b < c < d.
    const start = randomInt(0, 900_000);
    const id = (n: number) => `99${String(start + n).padStart(6, "0")}`;
    const registered = { pinHash: "zz-test-not-a-real-hash", registeredAt: new Date("2026-11-10T02:00:00Z") };
    const a = await prisma.student.create({ data: { schoolId: id(1), sectionId: section.id, buddyName: "Mochi", ...registered } });
    const b = await prisma.student.create({ data: { schoolId: id(2), sectionId: section.id, buddyName: "Bantay", ...registered } });
    const c = await prisma.student.create({ data: { schoolId: id(3), sectionId: section.id, ...registered } });
    await prisma.student.create({ data: { schoolId: id(4), sectionId: section.id } }); // not registered: never counts

    const lesson = await prisma.lesson.create({
      data: {
        ownerId: teacher.id,
        topic: `${tag}-Fractions`,
        subject: "Math",
        grade: 4,
        games: ["quiz-show", "fill-blank"],
        fileName: `${tag}-lesson.pdf`,
        fileType: "pdf",
        sizeBytes: 1,
        unitLabel: "page",
        unitCount: 1,
        unitCountIsEstimate: false,
        wordCount: 100,
        textLevel: "ok",
        units: [],
        status: "approved",
        approvedAt: new Date(),
      },
    });
    made.lessonId = lesson.id;
    const q = { lessonId: lesson.id, subject: "Math", topic: "Equivalent Fractions", grade: 4, level: "easy" as const, status: "approved" as const };
    const mcs = await Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        prisma.question.create({
          data: { ...q, position: i + 1, type: "multiple_choice", prompt: `Q${i}?`, choices: ["1/2", "2/4"], answer: "1/2" },
        }),
      ),
    );
    const fills = await Promise.all(
      Array.from({ length: 3 }, (_, i) =>
        prisma.question.create({
          data: { ...q, position: 20 + i, type: "fill_blank", prompt: `___ ${i}`, choices: ["a", "b"], answer: "a" },
        }),
      ),
    );
    const pack = await prisma.assignment.create({
      data: {
        lessonId: lesson.id,
        sectionId: section.id,
        name: `${tag}-pack`,
        games: ["quiz-show", "fill-blank"],
        dueDate: new Date("2026-11-20T04:00:00Z"),
      },
    });

    // The week of Mon Nov 16 – Sun Nov 22; "now" is Wednesday Nov 18, 10:00 PH time.
    const now = new Date("2026-11-18T02:00:00Z");
    // The server saves each round 1 minute after it ends (or at `savedAt`). createdAt is
    // set by the database to the real time, so it is moved to that moment afterwards.
    const play = async (
      studentId: string,
      game: "quiz-show" | "fill-blank",
      ids: string[],
      right: number,
      endedAt: string,
      savedAt?: string,
    ) => {
      const end = new Date(endedAt);
      const saved = savedAt ? new Date(savedAt) : new Date(end.getTime() + 60_000);
      const clientRoundId = randomUUID();
      await saveRound(
        studentId,
        {
          clientRoundId,
          assignmentId: pack.id,
          game,
          startedAt: new Date(end.getTime() - 60_000),
          endedAt: end,
          helpsUsed: 0,
          answers: ids.map((questionId, i) => ({ questionId, right: i < right, tries: 1, ms: 1000, helped: false })),
        },
        saved,
      );
      await prisma.gameRound.update({ where: { clientRoundId }, data: { createdAt: saved } });
    };
    const mcIds = mcs.map((m) => m.id);
    const fillIds = fills.map((f) => f.id);
    // A: both games, all right, Monday and Tuesday → 11 answers, 100%, pack done, 2 days.
    await play(a.id, "quiz-show", mcIds, 8, "2026-11-16T02:00:00Z");
    await play(a.id, "fill-blank", fillIds, 3, "2026-11-17T02:00:00Z");
    // B: Quiz Show only, 3 of 8 right, Wednesday → 38%, needs help, pack not done, 1 day.
    await play(b.id, "quiz-show", mcIds, 3, "2026-11-18T01:00:00Z");
    // C never plays.

    const p = await sectionProgress(teacher.id, section.id, now);
    check("progress: only the 3 registered Students count", p.registered === 3, `${p.registered}`);
    check("progress: played today (Wed) = 1, this week = 2", p.today.played === 1 && p.week.played === 2, JSON.stringify([p.today, p.week.played]));
    check("progress: the week is Mon Nov 16 – Sun Nov 22", p.week.from === "2026-11-16" && p.week.to === "2026-11-22");
    check(
      "progress: study days 0→1, 1→1, 2→1, 3 to 5 → 0",
      same(p.week.studyDays, [0, 1, 2, 3, 4, 5].map((days) => ({ days, count: days <= 2 ? 1 : 0 }))),
      JSON.stringify(p.week.studyDays),
    );
    check("progress: average study days (2+1+0)/3 = 1", p.week.studyDaysAverage === 1, `${p.week.studyDaysAverage}`);
    check(
      "progress: days Mon 1, Tue 1, Wed 1, Thu and Fri null (future), no weekend",
      same(
        p.week.days.map((d) => [d.weekday, d.count]),
        [["Mon", 1], ["Tue", 1], ["Wed", 1], ["Thu", null], ["Fri", null]],
      ),
      JSON.stringify(p.week.days),
    );
    const topic = p.topics[0];
    check(
      "progress: topic Equivalent Fractions = average of 100 and 38 → 69, 1 needs help, 2 played",
      p.topics.length === 1 && topic?.topic === "Equivalent Fractions" && topic.percent === 69 && topic.needHelp === 1 && topic.played === 2,
      JSON.stringify(p.topics),
    );
    check("progress: topic lesson = the pack's name", topic?.lesson === `${tag}-pack`);
    check("progress: section mastery 69, 1 needs help", p.mastery === 69 && p.needHelpCount === 1, `${p.mastery} ${p.needHelpCount}`);
    check(
      "progress: needHelp = B with their weakest topic at 38",
      p.needHelp.length === 1 && p.needHelp[0]?.studentId === b.id && p.needHelp[0].percent === 38 && p.needHelp[0].buddyName === "Bantay",
      JSON.stringify(p.needHelp.map((n) => n.percent)),
    );
    const pk = p.packs[0];
    check(
      "progress: the pack: 2 playable games, due 2026-11-20, 1 done, B and C not done (School ID order)",
      p.packs.length === 1 &&
        same(pk?.games, ["quiz-show", "fill-blank"]) &&
        pk?.dueDate === "2026-11-20" &&
        pk.done === 1 &&
        same(pk.notDone.map((n) => n.studentId), [b.id, c.id]),
      JSON.stringify(pk && { ...pk, notDone: pk.notDone.length }),
    );
    check("progress: neverPlayed = C only", same(p.neverPlayed.map((n) => n.studentId), [c.id]));
    check("analytics: 3 rounds this week", p.week.rounds === 3, `${p.week.rounds}`);
    check(
      "analytics: Each day = 4 weeks Mon–Fri from Oct 26; this week Mon/Tue/Wed 1 Student 1 round, Thu/Fri null",
      p.daily.length === 20 &&
        p.daily[0]?.day === "2026-10-26" &&
        same(p.daily.slice(15).map((x) => [x.weekday, x.students, x.rounds]), [["Mon", 1, 1], ["Tue", 1, 1], ["Wed", 1, 1], ["Thu", null, null], ["Fri", null, null]]),
      JSON.stringify(p.daily.slice(15)),
    );
    check(
      "analytics: topic bands = 1 Emerging (B 38) + 1 Advancing (A 100)",
      same(topic?.bands, { emerging: 1, developing: 0, connecting: 0, benchmarking: 0, advancing: 1, justStarted: 0 }),
      JSON.stringify(topic?.bands),
    );
    const everyone = p.students;
    check(
      "analytics: Each Student = B (38) first, then A (100), then C (just started)",
      same(everyone.map((x) => x.studentId), [b.id, a.id, c.id]),
      JSON.stringify(everyone.map((x) => x.weakest?.percent ?? null)),
    );
    check(
      "analytics: B's weakest = the topic at 38; A: 2 rounds, 11 answers, 1 pack, 2 days; C: nothing yet",
      same(everyone[0]?.weakest, { label: null, text: "Equivalent Fractions", percent: 38 }) &&
        everyone[0]?.needsHelp === true &&
        everyone[1]?.rounds === 2 && everyone[1]?.answers === 11 && everyone[1]?.packsDone === 1 && everyone[1]?.studyDays === 2 && everyone[1]?.mastery === 100 &&
        everyone[2]?.weakest === null && everyone[2]?.answers === 0 && everyone[2]?.rounds === 0,
      JSON.stringify(everyone.map((x) => ({ ...x, studentId: undefined, schoolId: undefined }))),
    );
    check("analytics: away 7+ days = C only", same(p.away.map((x) => x.studentId), [c.id]), JSON.stringify(p.away.length));
    check(
      "progress: no question text in the answer",
      !JSON.stringify(p).includes("Q0?") && !JSON.stringify(p).includes("1/2"),
    );

    const token = makeTeacherToken({ id: teacher.id, tokenVersion: 0 });
    const http = await call(`/api/sections/${section.id}/progress`, token);
    check("progress address: 200 for the section's Teacher", http.status === 200 && http.body.registered === 3, `status ${http.status}`);

    // Another Teacher: 404, same as a section that doesn't exist.
    const teacher2 = await prisma.teacher.create({
      data: { email: `${tag}-2@kiddex.test`, name: `${tag}-teacher-2`, passwordHash: "not-a-hash" },
    });
    made.teacher2Id = teacher2.id;
    const token2 = makeTeacherToken({ id: teacher2.id, tokenVersion: 0 });
    const notMine = await call(`/api/sections/${section.id}/progress`, token2);
    check(
      "progress address: another Teacher → 404 SECTION_NOT_FOUND",
      notMine.status === 404 && notMine.body.error?.code === "SECTION_NOT_FOUND",
      `status ${notMine.status}`,
    );

    // My Students: mastery + needsHelp.
    const list = await call(`/api/sections/${section.id}/students`, token);
    const row = (sid: string) => (list.body as any[]).find?.((s: any) => s.id === sid);
    check(
      "My Students: A 100 not needing help, B 38 needs help, C null",
      list.status === 200 &&
        row(a.id)?.mastery === 100 &&
        row(a.id)?.needsHelp === false &&
        row(b.id)?.mastery === 38 &&
        row(b.id)?.needsHelp === true &&
        row(c.id)?.mastery === null,
      `status ${list.status}`,
    );

    // A Student's page.
    const lv = await call(`/api/students/${a.id}/levels`, token);
    const s = lv.body.student ?? {};
    check(
      "Student page: level, XP, stars, mastery 100, pack 1 of 1",
      lv.status === 200 &&
        typeof s.level === "number" &&
        s.xp > 0 &&
        s.xpGoal === 300 &&
        typeof s.stars === "number" &&
        s.mastery === 100 &&
        s.needsHelp === false &&
        s.packsDone === 1 &&
        s.packsTotal === 1 &&
        typeof s.studyDaysThisWeek === "number",
      JSON.stringify({ ...s, id: undefined, schoolId: undefined }),
    );
    check(
      "Student page: the topic's mastery is 100 from 11 answers, level path kept",
      same(lv.body.topics?.[0]?.mastery, { percent: 100, answers: 11 }) && lv.body.topics?.[0]?.rounds?.length === 2,
      JSON.stringify(lv.body.topics?.[0]?.mastery),
    );
    const lvB = await call(`/api/students/${b.id}/levels`, token);
    check(
      "Student page: B needs help, pack 0 of 1",
      lvB.body.student?.needsHelp === true && lvB.body.student?.packsDone === 0 && lvB.body.student?.packsTotal === 1,
    );
    const packRow = (reply: Reply) => (reply.body.student?.packs ?? [])[0] ?? {};
    check(
      "Student page packs: A on time (done Tue Nov 17, due Nov 20), count matches packs done",
      same(s.packs?.map((x: any) => x.assignmentId), [pack.id]) &&
        same(packRow(lv), { assignmentId: pack.id, name: `${tag}-pack`, lessonTitle: packRow(lv).lessonTitle, dueDate: "2026-11-20", status: "onTime", doneAt: "2026-11-17" }) &&
        typeof packRow(lv).lessonTitle === "string" &&
        s.packsLate === 0 &&
        s.packs.filter((x: any) => x.status !== "notDone").length === s.packsDone,
      JSON.stringify({ ...packRow(lv), assignmentId: undefined }),
    );
    check(
      "Student page packs: B not done yet (no doneAt, not late)",
      packRow(lvB).status === "notDone" && packRow(lvB).doneAt === null && lvB.body.student?.packsLate === 0,
      JSON.stringify({ ...packRow(lvB), assignmentId: undefined }),
    );
    check(
      "Student page trend: 6 weeks, overall mastery 100 after each of A's 2 rounds, weakest = the topic at 100",
      lv.body.trend?.weeks?.length === 6 && same(lv.body.trend?.mastery?.map((m: any) => m.percent), [100, 100]) && same(s.weakest, { label: null, text: "Equivalent Fractions", percent: 100 }),
      JSON.stringify({ trend: lv.body.trend?.mastery, weakest: s.weakest }),
    );
    const lvNotMine = await call(`/api/students/${a.id}/levels`, token2);
    check("Student page: another Teacher → 404", lvNotMine.status === 404, `status ${lvNotMine.status}`);

    // Near midnight: B ends a round Wed 23:59 PH (browser clock), the server saves it
    // Thu 00:01 PH. It counts for Thursday, like the streak.
    await play(b.id, "fill-blank", fillIds, 0, "2026-11-18T15:59:00Z", "2026-11-18T16:01:00Z");
    const thursday = new Date("2026-11-19T02:00:00Z");
    const p2 = await sectionProgress(teacher.id, section.id, thursday);
    check(
      "progress: a round ended 23:59 but saved 00:01 counts for the next day (server time, like the streak)",
      same(p2.week.days.map((d) => [d.weekday, d.count]), [["Mon", 1], ["Tue", 1], ["Wed", 1], ["Thu", 1], ["Fri", null]]) &&
        p2.today.played === 1,
      JSON.stringify(p2.week.days),
    );

    // New code: A's PIN code is removed (waiting to make a new one). A still counts.
    await prisma.student.update({ where: { id: a.id }, data: { pinHash: null } });
    const p3 = await sectionProgress(teacher.id, section.id, thursday);
    check(
      "progress: a Student who got a New code still counts (registered 3, pack done by A and B)",
      p3.registered === 3 && p3.packs[0]?.done === 2 && p3.week.played === 2,
      JSON.stringify([p3.registered, p3.packs[0]?.done, p3.week.played]),
    );

    // ---------- On time and late (due 2026-11-20) ----------
    // A finished Tue Nov 17, B Wed Nov 18 23:59 PH (the round saved 00:01 Thu still has
    // endedAt on Wed). C finishes both games Sat Nov 21: after the due day → late.
    await play(c.id, "quiz-show", mcIds, 8, "2026-11-21T01:00:00Z");
    await play(c.id, "fill-blank", fillIds, 3, "2026-11-21T02:00:00Z");
    const packOf = async () => (await sectionProgress(teacher.id, section.id, thursday)).packs[0]!;
    const counts = (k: Awaited<ReturnType<typeof packOf>>) =>
      JSON.stringify({ done: k.done, onTime: k.onTime, late: k.late, notDone: k.notDone.length, doneLate: k.doneLate.length });
    const late1 = await packOf();
    check(
      "late: C done after the due day → late 1 and doneLate = C; A and B on time",
      late1.done === 3 && late1.onTime === 2 && late1.late === 1 && same(late1.doneLate.map((d) => d.studentId), [c.id]) && late1.notDone.length === 0,
      counts(late1),
    );
    const lvC1 = await call(`/api/students/${c.id}/levels`, token);
    check(
      "Student page packs: C done the day after the due day → late (Sat Nov 21), packsLate 1, same as Progress",
      packRow(lvC1).status === "late" &&
        packRow(lvC1).doneAt === "2026-11-21" &&
        lvC1.body.student?.packsLate === 1 &&
        lvC1.body.student?.packsDone === 1,
      JSON.stringify({ ...packRow(lvC1), assignmentId: undefined, late: lvC1.body.student?.packsLate }),
    );
    check("late: doneLate is shown like notDone (2026-0144 style)", /^\d{4}-\d{4}$/.test(late1.doneLate[0]?.schoolId ?? ""));

    // Changing the due date uses the existing PUT with the pack's same name and games.
    const put = async (dueDate: string | null) => {
      const res = await fetch(`${base}/api/sections/${section.id}/assignments/${lesson.id}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ name: `${tag}-pack`, games: ["quiz-show", "fill-blank"], dueDate }),
      });
      return { status: res.status, body: (await res.json().catch(() => ({}))) as Record<string, any> };
    };

    // Due Wed Nov 18: B finished at 23:59 PH that same day → on time; A (Nov 17) on time; C late.
    const dueDay = await put("2026-11-18");
    const late2 = await packOf();
    check(
      "late: a pack done on the due day (23:59 PH) counts as on time",
      dueDay.status === 200 && late2.dueDate === "2026-11-18" && late2.onTime === 2 && late2.late === 1 && same(late2.doneLate.map((d) => d.studentId), [c.id]),
      `${dueDay.status} ${counts(late2)}`,
    );

    const lvB2 = await call(`/api/students/${b.id}/levels`, token);
    check(
      "Student page packs: B done ON the due day (Wed Nov 18, 23:59 PH) → on time",
      packRow(lvB2).status === "onTime" && packRow(lvB2).doneAt === "2026-11-18" && packRow(lvB2).dueDate === "2026-11-18",
      JSON.stringify({ ...packRow(lvB2), assignmentId: undefined }),
    );

    // Due Wed Nov 25: the same C is now on time (worked out when read, never saved).
    const later = await put("2026-11-25");
    const late3 = await packOf();
    check(
      "late: after moving the due date later, C is on time (late 0, doneLate empty)",
      later.status === 200 && later.body.assignment?.dueDate === "2026-11-25" && late3.onTime === 3 && late3.late === 0 && late3.doneLate.length === 0,
      `${later.status} ${counts(late3)}`,
    );

    const lvC3 = await call(`/api/students/${c.id}/levels`, token);
    check(
      "Student page packs: after moving the due date later, C's late pack is on time (packsLate 0)",
      packRow(lvC3).status === "onTime" && packRow(lvC3).dueDate === "2026-11-25" && lvC3.body.student?.packsLate === 0,
      JSON.stringify({ ...packRow(lvC3), assignmentId: undefined }),
    );

    // "No due date": null is saved as no due date and comes back as null; everyone is on time.
    const noDue = await put(null);
    const savedDue = (await prisma.assignment.findUnique({ where: { id: pack.id }, select: { dueDate: true } }))?.dueDate;
    const late4 = await packOf();
    check(
      "due date: null is saved as no due date and comes back as null",
      noDue.status === 200 && noDue.body.assignment?.dueDate === null && savedDue === null && late4.dueDate === null,
      `${noDue.status}`,
    );
    check("late: a pack with no due date is always on time", late4.onTime === 3 && late4.late === 0, counts(late4));
    const lvC4 = await call(`/api/students/${c.id}/levels`, token);
    check(
      "Student page packs: no due date → C on time, dueDate null",
      packRow(lvC4).status === "onTime" && packRow(lvC4).dueDate === null && lvC4.body.student?.packsLate === 0,
      JSON.stringify({ ...packRow(lvC4), assignmentId: undefined }),
    );
  } catch (err) {
    check("database walkthrough ran without a crash", false, err instanceof Error ? err.name : "error");
  } finally {
    // Always clean up, even when a check failed. Students first (their rounds go with them).
    try {
      if (made.sectionId) await prisma.student.deleteMany({ where: { sectionId: made.sectionId } });
      if (made.lessonId) await prisma.lesson.deleteMany({ where: { id: made.lessonId } });
      if (made.sectionId) await prisma.section.deleteMany({ where: { id: made.sectionId } });
      if (made.teacherId) await prisma.teacher.deleteMany({ where: { id: made.teacherId } });
      if (made.teacher2Id) await prisma.teacher.deleteMany({ where: { id: made.teacher2Id } });
      const left = await prisma.teacher.count({ where: { email: { startsWith: tag } } });
      check("clean-up: everything made by the test is deleted", left === 0);
    } catch {
      check("clean-up: everything made by the test is deleted", false, "look for rows starting with zz-test- in Prisma Studio");
    }
    server.close();
    await prisma.$disconnect();
  }
}

async function main() {
  pureChecks();
  analyticsChecks();
  studentPackChecks();
  await databaseWalkthrough();
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
  process.exitCode = failures === 0 ? 0 : 1;
}

void main();
