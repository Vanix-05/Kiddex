// My Room's Stats (GET /api/student/stats): the Student's own numbers, worked out
// fresh from their saved rounds each time Stats opens. Reads only, except that newly
// earned stickers are saved (Student.stickers) so they are never taken away.
// The rules are pure functions in src/games/stats.ts. Never log ids or numbers.
import { fromDb } from "../auth/authErrors";
import { loginNeeded } from "../auth/accountLogin";
import { prisma } from "../db/prisma";
import { GAMES } from "../games/packs";
import { earnedStickers, keptStickers, longestStreak, STICKER_IDS, type StickerId } from "../games/stats";
import { phDay, phWeekDays } from "../games/streak";
import { progressOf, type Progress } from "./gameStore";

export interface StudentStats {
  progress: Progress;
  /** The longest run of days in a row the Student ever played. */
  bestStreak: number;
  /** This week, Monday to Sunday (Philippine days). `today` is 0 (Monday) to 6 (Sunday). */
  week: { days: { day: string; played: boolean }[]; today: number };
  totals: { rightAnswers: number; rounds: number; topics: number };
  /** All 15 stickers in page order. */
  stickers: { id: StickerId; got: boolean }[];
}

export async function studentStats(studentId: string, now = new Date()): Promise<StudentStats> {
  const mine = { studentId };
  const [student, totals, byGame, withoutHelp, perfect, roundTimes, topics, hardTopics] = await fromDb(() =>
    Promise.all([
      prisma.student.findUnique({
        where: { id: studentId },
        select: { xp: true, stars: true, wheelStars: true, starsSpent: true, streakDays: true, lastPlayDay: true, stickers: true },
      }),
      prisma.gameRound.aggregate({ where: mine, _count: { _all: true }, _sum: { right: true } }),
      prisma.gameRound.groupBy({ by: ["game"], where: mine, _max: { stars: true } }),
      prisma.gameRound.count({ where: { ...mine, helpsUsed: 0 } }),
      // 3 stars = every answer right (starsFor); helpsUsed 0 = no Buddy Help.
      prisma.gameRound.count({ where: { ...mine, helpsUsed: 0, stars: 3 } }),
      prisma.gameRound.findMany({ where: mine, select: { createdAt: true } }),
      prisma.topicLevel.count({ where: mine }),
      prisma.topicLevel.count({ where: { ...mine, level: "hard" } }),
    ]),
  );
  if (!student) throw loginNeeded();

  // A round counts on the Philippine day it was saved, like the streak (saveRound).
  const playedDays = new Set(roundTimes.map((r) => phDay(r.createdAt)));
  const progress = progressOf(student, now);
  // The saved streak is a real run too (its rounds may be gone with a deleted lesson).
  const bestStreak = Math.max(longestStreak([...playedDays]), student.streakDays);

  const games = byGame.map((g) => g.game);
  const earned = earnedStickers({
    rounds: totals._count._all,
    rightAnswers: totals._sum.right ?? 0,
    gamesPlayed: games.filter((g) => (GAMES as readonly string[]).includes(g)),
    gamesWithThreeStars: byGame.filter((g) => g._max.stars === 3).map((g) => g.game),
    roundsWithoutHelp: withoutHelp,
    perfectRounds: perfect,
    stars: student.stars,
    bestStreak,
    hardTopics,
  });
  const kept = keptStickers(student.stickers, earned);
  if (kept.some((id) => !student.stickers.includes(id))) {
    await fromDb(() => prisma.student.update({ where: { id: studentId }, data: { stickers: kept } }));
  }

  const weekDays = phWeekDays(now);
  const today = phDay(now);
  return {
    progress,
    bestStreak,
    week: { days: weekDays.map((day) => ({ day, played: playedDays.has(day) })), today: weekDays.indexOf(today) },
    totals: { rightAnswers: totals._sum.right ?? 0, rounds: totals._count._all, topics },
    stickers: STICKER_IDS.map((id) => ({ id, got: kept.includes(id) })),
  };
}
