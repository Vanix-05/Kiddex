// `npm run test-stats`: checks My Room's Stats (GET /api/student/stats) and prints
// PASS or FAIL for each.
//   - the 15 sticker rules at their edges, kept stickers, the longest streak (no database)
//   - the sticker ids are the same as the frontend's (frontend/src/screens/Lobby/stats/stickers.ts)
//   - when DATABASE_URL is set (backend/.env): a walkthrough on the real app. It makes a
//     throwaway Teacher, section, 2 Students and a lesson with all 3 games (names start
//     with "zz-test-"), saves rounds on different days, checks every number Stats shows,
//     and ALWAYS deletes them at the end, even when a check fails.
// Never prints a token, a School ID or the database address.
import fs from "node:fs";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import dotenv from "dotenv";
import {
  earnedStickers,
  keptStickers,
  longestStreak,
  STICKER_IDS,
  STICKER_RULES,
  type StickerFacts,
  type StickerId,
} from "../games/stats";
import { phDay, phWeekDays } from "../games/streak";

dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `  (${detail})`}`);
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const NONE: StickerFacts = {
  rounds: 0,
  rightAnswers: 0,
  gamesPlayed: [],
  gamesWithThreeStars: [],
  roundsWithoutHelp: 0,
  perfectRounds: 0,
  stars: 0,
  bestStreak: 0,
  hardTopics: 0,
};

// ---------- The sticker rules (no database) ----------

function ruleChecks() {
  check("15 stickers, no repeats", STICKER_IDS.length === 15 && new Set(STICKER_IDS).size === 15);
  check("nothing played → no stickers", same(earnedStickers(NONE), []));

  // Each rule: just under its edge → not earned; at the edge → earned.
  const edges: [StickerId, Partial<StickerFacts>, Partial<StickerFacts>][] = [
    ["first-game", { rounds: 0 }, { rounds: 1 }],
    ["games-25", { rounds: 24 }, { rounds: 25 }],
    ["streak-3", { bestStreak: 2 }, { bestStreak: 3 }],
    ["streak-7", { bestStreak: 6 }, { bestStreak: 7 }],
    ["streak-14", { bestStreak: 13 }, { bestStreak: 14 }],
    ["right-50", { rightAnswers: 49 }, { rightAnswers: 50 }],
    ["right-250", { rightAnswers: 249 }, { rightAnswers: 250 }],
    ["right-1000", { rightAnswers: 999 }, { rightAnswers: 1000 }],
    ["first-3-stars", { gamesWithThreeStars: [] }, { gamesWithThreeStars: ["match-up"] }],
    ["stars-250", { stars: 249 }, { stars: 250 }],
    ["on-my-own", { roundsWithoutHelp: 0 }, { roundsWithoutHelp: 1 }],
    ["perfect-round", { perfectRounds: 0 }, { perfectRounds: 1 }],
    ["topic-master", { hardTopics: 0 }, { hardTopics: 1 }],
    ["tried-them-all", { gamesPlayed: ["quiz-show", "match-up"] }, { gamesPlayed: ["fill-blank", "quiz-show", "match-up"] }],
    [
      "stars-everywhere",
      { gamesWithThreeStars: ["quiz-show", "fill-blank"] },
      { gamesWithThreeStars: ["quiz-show", "match-up", "fill-blank"] },
    ],
  ];
  check("every sticker has an edge check", same(edges.map((e) => e[0]).sort(), [...STICKER_IDS].sort()));
  for (const [id, under, at] of edges) {
    const rule = STICKER_RULES[id];
    check(`${id}: not yet → no, at the edge → yes`, !rule({ ...NONE, ...under }) && rule({ ...NONE, ...at }));
  }
  check(
    "tried-them-all: an unknown game doesn't count",
    !STICKER_RULES["tried-them-all"]({ ...NONE, gamesPlayed: ["quiz-show", "match-up", "spelling-bee"] }),
  );
  check(
    "earned stickers come in page order",
    same(earnedStickers({ ...NONE, hardTopics: 1, rounds: 1, stars: 300 }), ["first-game", "stars-250", "topic-master"]),
  );

  // Kept stickers.
  check("kept: saved + new, page order", same(keptStickers(["topic-master"], ["first-game"]), ["first-game", "topic-master"]));
  check("kept: a saved sticker stays when its facts are gone", same(keptStickers(["streak-7"], []), ["streak-7"]));
  check("kept: an unknown saved id is dropped", same(keptStickers(["old-sticker", "games-25"], []), ["games-25"]));
  check("kept: no repeats", same(keptStickers(["first-game"], ["first-game"]), ["first-game"]));
}

function streakChecks() {
  check("longest streak: none → 0", longestStreak([]) === 0);
  check("longest streak: one day → 1", longestStreak(["2026-11-23"]) === 1);
  check("longest streak: same day twice → 1", longestStreak(["2026-11-23", "2026-11-23"]) === 1);
  check(
    "longest streak: 3 in a row, gap, 2 → 3",
    longestStreak(["2026-11-20", "2026-11-21", "2026-11-22", "2026-11-24", "2026-11-25"]) === 3,
  );
  check("longest streak: any order", longestStreak(["2026-11-25", "2026-11-23", "2026-11-24"]) === 3);
  check("longest streak: across a month end", longestStreak(["2026-11-30", "2026-12-01", "2026-12-02"]) === 3);
  check("longest streak: across a year end", longestStreak(["2026-12-31", "2027-01-01"]) === 2);
  check(
    "week: Wed 2026-12-02 → Mon 11-30 … Sun 12-06",
    same(phWeekDays(new Date("2026-12-02T04:00:00Z")), [
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]),
  );
  check(
    "week: Sunday 23:30 PH time is still that week's Sunday",
    phWeekDays(new Date("2026-12-06T15:30:00Z"))[6] === "2026-12-06" && phDay(new Date("2026-12-06T15:30:00Z")) === "2026-12-06",
  );
}

// ---------- The ids match the frontend ----------

function frontendChecks() {
  const file = path.resolve(__dirname, "../../../frontend/src/screens/Lobby/stats/stickers.ts");
  if (!fs.existsSync(file)) {
    console.log("SKIP  sticker ids vs frontend (no frontend folder next to the backend)");
    return;
  }
  const ids = [...fs.readFileSync(file, "utf8").matchAll(/\bid: '([a-z0-9-]+)'/g)].map((m) => m[1]);
  check("same as frontend: the 15 sticker ids, in order", same(ids, [...STICKER_IDS]), ids.join());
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
  const { makeStudentToken } = require("../auth/tokens") as typeof import("../auth/tokens");
  const { saveRound } = require("../store/gameStore") as typeof import("../store/gameStore");

  const tag = `zz-test-${randomBytes(4).toString("hex")}`;
  const made: { teacherId?: string; sectionId?: string; lessonId?: string } = {};
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const get = async (url: string, token?: string): Promise<Reply> => {
    const res = await fetch(base + url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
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
    const schoolId = () => `99${String(randomInt(0, 1_000_000)).padStart(6, "0")}`;
    const student = await prisma.student.create({ data: { schoolId: schoolId(), sectionId: section.id } });
    const other = await prisma.student.create({ data: { schoolId: schoolId(), sectionId: section.id } });
    const token = makeStudentToken({ id: student.id, tokenVersion: 0 });
    const otherToken = makeStudentToken({ id: other.id, tokenVersion: 0 });

    const lesson = await prisma.lesson.create({
      data: {
        ownerId: teacher.id,
        topic: `${tag}-Fractions`,
        subject: "Math",
        grade: 4,
        games: ["quiz-show", "match-up", "fill-blank"],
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
    const makeCards = (type: "multiple_choice" | "matching_pair" | "fill_blank", topic: string, from: number) =>
      Promise.all(
        Array.from({ length: 8 }, (_, i) =>
          prisma.question.create({
            data: {
              lessonId: lesson.id,
              subject: "Math",
              topic,
              grade: 4,
              position: from + i,
              type,
              prompt: `${type} ${i}`,
              choices: type === "matching_pair" ? [] : ["a", "b"],
              answer: type === "matching_pair" ? `Meaning ${i}` : "a",
              level: "easy",
              status: "approved",
            },
          }),
        ),
      );
    const quiz = await makeCards("multiple_choice", "Fractions", 1);
    const pairs = await makeCards("matching_pair", "Fractions", 20);
    const blanks = await makeCards("fill_blank", "Decimals", 40);
    const assignment = await prisma.assignment.create({
      data: {
        lessonId: lesson.id,
        sectionId: section.id,
        name: `${tag}-pack`,
        games: ["quiz-show", "match-up", "fill-blank"],
        dueDate: null,
      },
    });

    // Before playing: everything 0, no stickers.
    const s0 = await get("/api/student/stats", token);
    check("stats: needs a Student login (401 without)", (await get("/api/student/stats")).status === 401);
    check("stats: 200 for the Student", s0.status === 200, `status ${s0.status}`);
    check(
      "stats: before playing everything is 0",
      same(s0.body.progress, { xp: 0, level: 1, xpIntoLevel: 0, xpGoal: 300, stars: 0, streakDays: 0 }) &&
        s0.body.bestStreak === 0 &&
        same(s0.body.totals, { rightAnswers: 0, rounds: 0, topics: 0 }),
      JSON.stringify(s0.body),
    );
    check(
      "stats: 15 stickers, none earned",
      s0.body.stickers?.length === 15 && s0.body.stickers.every((x: any) => x.got === false) &&
        same(s0.body.stickers.map((x: any) => x.id), [...STICKER_IDS]),
    );
    const now = new Date();
    const week = phWeekDays(now);
    check(
      "stats: this week is Monday to Sunday with today marked",
      same(s0.body.week?.days?.map((d: any) => d.day), week) &&
        s0.body.week.today === week.indexOf(phDay(now)) &&
        s0.body.week.days.every((d: any) => d.played === false),
    );

    // Rounds. Each is saved through the real saveRound, then its saved time is moved to the
    // day it stands for (the Stats page reads the day from the saved time, like the streak).
    const DAY = 24 * 60 * 60 * 1000;
    const play = async (
      game: "quiz-show" | "match-up" | "fill-blank",
      cards: { id: string }[],
      right: number,
      daysAgo: number,
      helps = 0,
    ) => {
      const answers = cards.slice(0, game === "match-up" ? 5 : 8).map((c, i) => ({
        questionId: c.id,
        right: i < right,
        tries: 1,
        ms: 3000,
        helped: i < helps,
      }));
      const ended = new Date(Date.now() - daysAgo * DAY);
      const id = randomUUID();
      await saveRound(student.id, {
        clientRoundId: id,
        assignmentId: assignment.id,
        game,
        startedAt: new Date(ended.getTime() - 60_000),
        endedAt: ended,
        helpsUsed: helps,
        answers,
      });
      await prisma.gameRound.update({ where: { clientRoundId: id }, data: { createdAt: ended } });
    };

    // 4 days ago, 3 days ago, 2 days ago (a 3-day run), then a gap, then today.
    await play("quiz-show", quiz, 6, 4, 2); // 6/8 with 2 helps: 2★, not on my own
    await play("quiz-show", quiz, 8, 3, 1); // 8/8 with a help: 3★ but not a perfect round (helped)
    await play("match-up", pairs, 3, 2, 1); // 3/5 with a help: 1★
    await play("fill-blank", blanks, 7, 0); // 7/8, no help: 2★, on my own

    const s1 = await get("/api/student/stats", token);
    const db = await prisma.student.findUnique({
      where: { id: student.id },
      select: { xp: true, stars: true, streakDays: true, stickers: true },
    });
    const got = (body: any) => (body.stickers ?? []).filter((x: any) => x.got).map((x: any) => x.id);
    check("stats: progress XP and stars are the saved ones", s1.body.progress?.xp === db?.xp && s1.body.progress?.stars === db?.stars);
    check(
      "stats: level from XP (300 per level)",
      s1.body.progress?.level === 1 + Math.floor((db?.xp ?? 0) / 300) && s1.body.progress?.xpIntoLevel === (db?.xp ?? 0) % 300,
    );
    check("stats: 4 rounds, 6+8+3+7 = 24 right", same(s1.body.totals, { rightAnswers: 24, rounds: 4, topics: 2 }), JSON.stringify(s1.body.totals));
    check("stats: best streak 3 (4, 3 and 2 days ago)", s1.body.bestStreak === 3, String(s1.body.bestStreak));
    const playedNow = new Set([0, 2, 3, 4].map((d) => phDay(new Date(Date.now() - d * DAY))));
    check(
      "stats: this week's played days are the days with a round",
      s1.body.week.days.every((d: any) => d.played === playedNow.has(d.day)),
      JSON.stringify(s1.body.week.days),
    );
    check(
      "stats: stickers = first game, tried them all, 3-day streak, first 3 stars, on my own",
      same(got(s1.body), ["first-game", "tried-them-all", "streak-3", "first-3-stars", "on-my-own"]),
      got(s1.body).join(),
    );
    check("stats: earned stickers are saved on the Student", same(db?.stickers, got(s1.body)), db?.stickers.join());
    check(
      "stats: the other Student sees only their own (all 0)",
      (await get("/api/student/stats", otherToken)).body.totals?.rounds === 0,
    );

    // A perfect round with no help today.
    await play("match-up", pairs, 5, 0);
    const s2 = await get("/api/student/stats", token);
    check("stats: a perfect unhelped round → perfect round", got(s2.body).includes("perfect-round"), got(s2.body).join());
    check("stats: best streak still 3 (today is after a gap)", s2.body.bestStreak === 3);

    // Topic master: Hard in a topic.
    await prisma.topicLevel.updateMany({ where: { studentId: student.id, topic: "Fractions" }, data: { level: "hard" } });
    const s3 = await get("/api/student/stats", token);
    check("stats: Hard in a topic → topic master", got(s3.body).includes("topic-master"));

    // Stickers are never taken away: delete every round (like a Teacher deleting the lesson).
    const before = got(s3.body);
    await prisma.gameRound.deleteMany({ where: { studentId: student.id } });
    await prisma.topicLevel.deleteMany({ where: { studentId: student.id } });
    const s4 = await get("/api/student/stats", token);
    check("stats: rounds gone → totals 0", same(s4.body.totals, { rightAnswers: 0, rounds: 0, topics: 0 }));
    check("stats: rounds gone → stickers kept", same(got(s4.body), before), got(s4.body).join());
    check("stats: rounds gone → best streak falls back to the saved streak", s4.body.bestStreak === db?.streakDays);

    // The 250-stars sticker uses the star total.
    await prisma.student.update({ where: { id: student.id }, data: { stars: 250 } });
    const s5 = await get("/api/student/stats", token);
    check("stats: 250 stars → stars-250", got(s5.body).includes("stars-250") && s5.body.progress?.stars === 250);
  } catch (err) {
    check("database walkthrough ran without a crash", false, err instanceof Error ? `${err.name}: ${err.message}` : "error");
  } finally {
    try {
      if (made.sectionId) await prisma.student.deleteMany({ where: { sectionId: made.sectionId } });
      if (made.lessonId) await prisma.lesson.deleteMany({ where: { id: made.lessonId } });
      if (made.sectionId) await prisma.section.deleteMany({ where: { id: made.sectionId } });
      if (made.teacherId) await prisma.teacher.deleteMany({ where: { id: made.teacherId } });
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
  ruleChecks();
  streakChecks();
  frontendChecks();
  await databaseWalkthrough();
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
  process.exitCode = failures === 0 ? 0 : 1;
}

void main();
