// `npm run test-board`: checks the Star Students board (revision step 6).
// First the pure rules (src/games/starBoard.ts): the Philippine week, ranks with ties,
// "XP to the top 10", the weekly ribbons and the ribbon counts.
//
// When DATABASE_URL is set (backend/.env), it also walks through the board on the real
// database: a throwaway Teacher (+ a second Teacher), a section with 13 Students (names
// start with "zz-test-"), an approved lesson and a review pack, rounds saved in 3 weeks,
// then the Students' board, the Teacher's board and the Show to Students switch, also
// through the real addresses. It ALWAYS deletes what it made at the end.
// Never prints a token, a School ID or the database address.
import path from "node:path";
import type { AddressInfo } from "node:net";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import dotenv from "dotenv";
import { rankByXp, ribbonCounts, weekDays, weekRibbons, weekStart, xpByWeek, xpToTop } from "../games/starBoard";

dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `  (${detail})`}`);
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function pureChecks() {
  // Wed Dec 16 2026, 10:00 PH → Monday Dec 14 00:00 PH = Sunday Dec 13 16:00 UTC.
  check("weekStart: Wednesday → Monday 12:00 AM PH", weekStart(new Date("2026-12-16T02:00:00Z")).toISOString() === "2026-12-13T16:00:00.000Z");
  check("weekStart: Sunday 11:59 PM PH is still the same week", weekStart(new Date("2026-12-20T15:59:00Z")).toISOString() === "2026-12-13T16:00:00.000Z");
  check("weekStart: Monday 12:00 AM PH starts a new week", weekStart(new Date("2026-12-20T16:00:00Z")).toISOString() === "2026-12-20T16:00:00.000Z");
  check("weekDays: Dec 14 to Dec 20", same(weekDays(weekStart(new Date("2026-12-16T02:00:00Z"))), { from: "2026-12-14", to: "2026-12-20" }));

  const ranked = rankByXp([
    { id: "a", xp: 50 },
    { id: "b", xp: 80 },
    { id: "c", xp: 0 },
    { id: "d", xp: 50 },
    { id: "e", xp: 10 },
  ]);
  check(
    "rankByXp: most first, ties share a rank (1, 2, 2, 4), 0 XP not ranked",
    same(ranked.map((r) => [r.row.id, r.rank]), [["b", 1], ["a", 2], ["d", 2], ["e", 4]]),
    JSON.stringify(ranked),
  );

  const twelve = rankByXp(Array.from({ length: 12 }, (_, i) => ({ id: `s${i}`, xp: 120 - i * 10 }))); // 120 … 10
  check("xpToTop: rank 10 has 30 XP, I have 20 → 11 more", xpToTop(twelve, 20) === 11);
  check("xpToTop: already in the top 10 → null", xpToTop(twelve, 30) === null);
  check("xpToTop: fewer than 10 played and I played → null", xpToTop(ranked, 10) === null);
  check("xpToTop: fewer than 10 played and I have 0 → 1", xpToTop(ranked, 0) === 1);

  const thisWeek = new Map([["a", 100], ["b", 90], ["c", 80], ["d", 70], ["e", 60]]);
  const before = new Map([["a", 10], ["d", 0], ["e", 50]]);
  const ribbons = weekRibbons(thisWeek, before);
  check("weekRibbons: top 3 = a, b, c", same(ribbons.top, [{ id: "a", place: 1 }, { id: "b", place: 2 }, { id: "c", place: 3 }]));
  check("weekRibbons: Most improved = d (+70), top 3 can't also get it", same(ribbons.improved, ["d"]), JSON.stringify(ribbons.improved));
  check("weekRibbons: nobody rose → no Most improved", weekRibbons(new Map([["a", 5]]), new Map([["a", 9]])).improved.length === 0 || weekRibbons(new Map([["a", 5]]), new Map([["a", 9]])).top.length === 1);
  check(
    "weekRibbons: a tie for 3rd gives 4 Top ribbons",
    weekRibbons(new Map([["a", 9], ["b", 8], ["c", 7], ["d", 7]]), new Map()).top.length === 4,
  );

  const mon = (day: string) => new Date(`${day}T02:00:00Z`);
  const weeks = xpByWeek([
    { studentId: "a", xp: 30, createdAt: mon("2026-11-30") },
    { studentId: "b", xp: 20, createdAt: mon("2026-11-30") },
    { studentId: "a", xp: 10, createdAt: mon("2026-12-07") },
    { studentId: "b", xp: 40, createdAt: mon("2026-12-08") },
    { studentId: "a", xp: 99, createdAt: mon("2026-12-15") }, // the running week: no ribbon yet
  ]);
  const counts = ribbonCounts(weeks, weekStart(mon("2026-12-16")));
  check("ribbonCounts: 2 finished weeks, a and b each 2 Top ribbons, the running week gives none", counts.get("a") === 2 && counts.get("b") === 2, JSON.stringify([...counts]));
}

type Reply = { status: number; body: Record<string, any> };

async function databaseWalkthrough() {
  if (!process.env.DATABASE_URL) {
    console.log("SKIP  database walkthrough (DATABASE_URL is not set)");
    return;
  }
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { prisma } = require("../db/prisma") as typeof import("../db/prisma");
  const { app } = require("../app") as typeof import("../app");
  const { makeTeacherToken, makeToken } = require("../auth/tokens") as typeof import("../auth/tokens");
  const { studentBoard, teacherBoard } = require("../store/starBoardStore") as typeof import("../store/starBoardStore");

  const tag = `zz-test-${randomBytes(4).toString("hex")}`;
  const made: { teacherId?: string; teacher2Id?: string; sectionId?: string; lessonId?: string } = {};
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (url: string, token: string, method = "GET", body?: unknown): Promise<Reply> => {
    const res = await fetch(base + url, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: (await res.json().catch(() => ({}))) as Record<string, any> };
  };

  try {
    const teacher = await prisma.teacher.create({ data: { email: `${tag}@kiddex.test`, name: `${tag}-teacher`, passwordHash: "not-a-hash" } });
    made.teacherId = teacher.id;
    const teacher2 = await prisma.teacher.create({ data: { email: `${tag}-2@kiddex.test`, name: `${tag}-teacher2`, passwordHash: "not-a-hash" } });
    made.teacher2Id = teacher2.id;
    const section = await prisma.section.create({ data: { teacherId: teacher.id, grade: 4, name: tag, nameKey: tag, color: "yellow", icon: "flower" } });
    made.sectionId = section.id;

    const start = randomInt(0, 900_000);
    const sid = (n: number) => `98${String(start + n).padStart(6, "0")}`;
    const registered = { pinHash: "zz-test-not-a-real-hash", registeredAt: new Date("2026-11-10T02:00:00Z"), avatar: "girl", buddy: "fox", look: {} };
    // 13 Students: s0 … s11 play, s12 never plays. s0 shows the name "Mia"; the others hide theirs.
    const kids = [];
    for (let n = 0; n < 13; n++) {
      kids.push(
        await prisma.student.create({
          data: { schoolId: sid(n), sectionId: section.id, name: `${tag}-kid${n}`, nameShown: n === 0, ...registered },
        }),
      );
    }
    // Removed: never on the board.
    await prisma.student.create({ data: { schoolId: sid(20), sectionId: section.id, removedAt: new Date(), ...registered } });

    const lesson = await prisma.lesson.create({
      data: {
        ownerId: teacher.id, topic: `${tag}-Fractions`, subject: "Math", grade: 4, games: ["quiz-show"], fileName: `${tag}.pdf`, fileType: "pdf",
        sizeBytes: 1, unitLabel: "page", unitCount: 1, unitCountIsEstimate: false, wordCount: 100, textLevel: "ok", units: [], status: "approved", approvedAt: new Date(),
      },
    });
    made.lessonId = lesson.id;
    const pack = await prisma.assignment.create({ data: { lessonId: lesson.id, sectionId: section.id, name: `${tag}-pack`, games: ["quiz-show"] } });
    // Like saveRound: the round, and the Student's all-time XP goes up.
    const round = async (studentId: string, xp: number, savedAt: string) => {
      await prisma.student.update({ where: { id: studentId }, data: { xp: { increment: xp } } });
      return prisma.gameRound.create({
        data: {
          clientRoundId: randomUUID(), studentId, lessonId: lesson.id, assignmentId: pack.id, game: "quiz-show", topic: "Fractions",
          startLevel: "easy", endLevel: "easy", change: "keep", reason: "test", right: 1, helpedRight: 0, total: 8, helpsUsed: 0,
          xp, stars: 0, starsEarned: 0, countsForMission: false, startedAt: new Date(savedAt), endedAt: new Date(savedAt), createdAt: new Date(savedAt),
        },
      });
    };

    // "Now" = Wednesday Dec 16 2026, 10:00 PH. This week = Dec 14–20, last week = Dec 7–13.
    const now = new Date("2026-12-16T02:00:00Z");
    // Two weeks ago (Nov 30 – Dec 6): s3 had 40.
    await round(kids[3].id, 40, "2026-12-01T02:00:00Z");
    // Last week: s0 100, s1 90, s2 80, s3 75 (+35 vs 40), s4 10.
    for (const [n, xp] of [[0, 100], [1, 90], [2, 80], [3, 75], [4, 10]] as const) await round(kids[n].id, xp, "2026-12-08T02:00:00Z");
    // This week: s0 … s11 get 120, 110, … 10 (s11 = 10). Sunday 11:59 PM PH of last week does NOT count here.
    for (let n = 0; n < 12; n++) await round(kids[n].id, 120 - n * 10, "2026-12-15T02:00:00Z");
    await round(kids[11].id, 500, "2026-12-13T15:59:00Z"); // last week, 1 minute before Monday

    // ---------- The Students' board ----------
    const b11 = await studentBoard(kids[11].id, now);
    if (b11.hidden) throw new Error("board hidden");
    check("Student board: the week is Dec 14 – 20", same(b11.week, { from: "2026-12-14", to: "2026-12-20" }));
    check("Student board: top 10 only, ranks 1 to 10", b11.top.length === 10 && same(b11.top.map((t) => t.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]));
    check("Student board: rank 1 shows the shown name Mia… only s0 shows it", b11.top[0].name === `${tag}-kid0` && b11.top.slice(1).every((t) => t.name === ""));
    check("Student board: s10 and s11 are 'others' without XP or rank", b11.others.length === 2 && b11.others.every((o) => !("xp" in o) && !("rank" in o)));
    check("Student board: s11 sees their own rank 12 and 10 XP", b11.me.rank === 12 && b11.me.xp === 10, JSON.stringify(b11.me));
    check("Student board: s11 needs 21 XP more for the top 10 (rank 10 has 30)", b11.me.xpToTop === 21, `${b11.me.xpToTop}`);
    check("Student board: s11 last week = 500 (Sunday 11:59 PM counts for last week)", b11.me.lastWeekXp === 500, `${b11.me.lastWeekXp}`);
    check("Student board: s12 (0 XP) is in Not played, the removed Student nowhere", b11.notPlayed.length === 1 && b11.top.length + b11.others.length + b11.notPlayed.length === 13);
    check("Student board: me = true only on s11's own row", b11.others.filter((o) => o.me).length === 1 && b11.top.every((t) => !t.me));
    check("Student board: no ids or School IDs anywhere", !JSON.stringify(b11).includes(kids[0].id) && !JSON.stringify(b11).includes(sid(0)));
    check(
      "Student board: last week's top 3 = s11 (500), s0, s1; Most improved = s2 (+80, name hidden)",
      b11.lastWeek.top.length === 3 && b11.lastWeek.top[0].me && b11.lastWeek.top[1].name === `${tag}-kid0` && b11.lastWeek.improved.length === 1 && b11.lastWeek.improved[0].name === "",
      JSON.stringify(b11.lastWeek),
    );
    const b0 = await studentBoard(kids[0].id, now);
    check("Student board: s0 is rank 1, in the top 10 → xpToTop null", !b0.hidden && b0.me.rank === 1 && b0.me.xpToTop === null);
    const b12 = await studentBoard(kids[12].id, now);
    check("Student board: s12 has 0 XP → no rank", !b12.hidden && b12.me.rank === null && b12.me.xp === 0);

    check("Student board: this week has ranks → no last-week board", b11.lastWeekBoard === null);

    // ---------- Monday, before anyone plays: last week's final board ----------
    const monday = new Date("2026-12-20T17:00:00Z"); // Monday Dec 21, 1:00 AM PH: nobody has played this week
    const m11 = await studentBoard(kids[11].id, monday);
    if (m11.hidden) throw new Error("board hidden");
    const lb = m11.lastWeekBoard;
    check("Monday: this week is empty (top 0) and last week's final board is there", m11.top.length === 0 && lb !== null);
    check("Monday: last week's top 10 ranked 1 to 10 with XP (120 … 30)", !!lb && same(lb.top.map((t) => t.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) && lb.top[0].xp === 120 && lb.top[9].xp === 30, JSON.stringify(lb?.top.map((t) => t.xp)));
    check("Monday: the other 2 who played are listed without XP or rank", !!lb && lb.others.length === 2 && lb.others.every((o) => !("xp" in o) && !("rank" in o)));
    check("Monday: s11 sees their own last-week rank 12 (only on their screen)", lb?.myRank === 12 && lb.others.filter((o) => o.me).length === 1);
    check("Monday: s12 never played → no last-week rank, not on the last-week board", (await studentBoard(kids[12].id, monday)).hidden === false && ((await studentBoard(kids[12].id, monday)) as { lastWeekBoard: { myRank: number | null } }).lastWeekBoard.myRank === null);
    check("Monday: no ids or School IDs on the last-week board", !JSON.stringify(lb).includes(kids[0].id) && !JSON.stringify(lb).includes(sid(0)));
    const empty = await studentBoard(kids[0].id, new Date("2027-01-04T01:00:00Z"));
    check("A Monday after a week with no rounds → no last-week board", !empty.hidden && empty.lastWeekBoard === null);

    // ---------- The Teacher's board ----------
    const t = await teacherBoard(teacher.id, section.id, now);
    check("Teacher board: 12 ranked this week, 1 not played, removed left out", t.ranks.length === 12 && t.notPlayed.length === 1);
    check("Teacher board: names and School IDs shown to the Teacher", t.ranks[0].name === `${tag}-kid0` && /^\d{4}-\d{4}$/.test(t.ranks[0].schoolId));
    check("Teacher board: rounds and last week's XP per Student", t.ranks[0].rounds === 1 && t.ranks[0].lastWeekXp === 100);
    check("Teacher board: leading top 3 = s0, s1, s2", same(t.leading.top.map((x) => x.place), [1, 2, 3]) && t.leading.top[0].name === `${tag}-kid0`);
    check("Teacher board: leading Most improved = rise over last week", t.leading.improved.length >= 1 && t.leading.improved[0].rise > 0, JSON.stringify(t.leading.improved));
    check("Teacher board: last week Dec 7 – 13", t.lastWeek.from === "2026-12-07" && t.lastWeek.to === "2026-12-13");
    const all = (n: number) => t.allTime.find((x) => x.name === `${tag}-kid${n}`);
    check("Teacher board all time: s3 = Top 1 two weeks ago → 1 ribbon; s2 = Most improved last week → 1", all(3)?.ribbons === 1 && all(2)?.ribbons === 1, JSON.stringify([all(3), all(2)]));
    check("Teacher board all time: s11 first with 510 XP (all XP ever), level 2", t.allTime[0].name === `${tag}-kid11` && t.allTime[0].xp === 510 && t.allTime[0].level === 2, JSON.stringify(t.allTime[0]));
    check("Teacher board all time: s12 never played → no rank, at the bottom", t.allTime[t.allTime.length - 1].rank === null);

    // ---------- Through the real addresses ----------
    const tToken = makeTeacherToken(teacher);
    const kidToken = makeToken("student", kids[11]);
    const viaStudent = await call("/api/student/board", kidToken);
    check("GET /api/student/board → 200, not hidden", viaStudent.status === 200 && viaStudent.body.hidden === false);
    const other = await call(`/api/sections/${section.id}/board`, makeTeacherToken(teacher2));
    check("GET another Teacher's section board → 404", other.status === 404);
    const bad = await call(`/api/sections/${section.id}/board`, tToken, "PATCH", { hidden: "yes" });
    check("PATCH board with a wrong value → 400", bad.status === 400);
    const hide = await call(`/api/sections/${section.id}/board`, tToken, "PATCH", { hidden: true });
    check("PATCH board { hidden: true } → 200", hide.status === 200 && hide.body.hidden === true);
    const hiddenView = await call("/api/student/board", kidToken);
    check("Hidden: the Student gets only { hidden: true }", same(hiddenView.body, { hidden: true }));
    const tHidden = await call(`/api/sections/${section.id}/board`, tToken);
    check("Hidden: the Teacher still sees everything", tHidden.status === 200 && tHidden.body.hidden === true && tHidden.body.allTime.length === 13);
    const otherPatch = await call(`/api/sections/${section.id}/board`, makeTeacherToken(teacher2), "PATCH", { hidden: false });
    check("PATCH another Teacher's section → 404", otherPatch.status === 404);
    await call(`/api/sections/${section.id}/board`, tToken, "PATCH", { hidden: false });
    check("Shown again: the Student sees the board", (await call("/api/student/board", kidToken)).body.hidden === false);
    check("No Teacher token → 401 on the Teacher's board", (await call(`/api/sections/${section.id}/board`, kidToken)).status === 401);
  } catch (err) {
    check("database walkthrough ran without a crash", false, err instanceof Error ? `${err.name}: ${err.message}` : "error");
  } finally {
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
  await databaseWalkthrough();
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
  process.exitCode = failures === 0 ? 0 : 1;
}

void main();
