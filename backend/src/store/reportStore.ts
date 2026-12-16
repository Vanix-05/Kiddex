// The Teacher's reports (step 9): mastery, who needs help, review pack completion and
// study days. Only reads: rounds and answers are saved by gameStore.ts.
//   loadRounds(studentIds)                → rounds + answers for many Students (2 queries in all)
//   sectionProgress(teacherId, sectionId) → GET /api/sections/:sectionId/progress
// Mastery is rule-based (src/games/mastery.ts) and worked out from the saved answers
// each time; nothing extra is saved.
// Never sends question text or choices. Never logs ids, School IDs or answers.
import type { GameId } from "../content/questionCard";
import { prisma } from "../db/prisma";
import { topicKeyOf } from "../games/levelPath";
import { needsHelp, overallMastery, topicMastery, HELP_BELOW, type TopicMastery } from "../games/mastery";
import { skillsByStudent, studentStanding, weakestSpot, type StudentSkill } from "../games/skills";
import { offGames } from "../games/gameSwitches";
import { cardCounts, doneOnTime, packDone, playableGames } from "../games/packs";
import { bandCounts, dailyActivity, isAway, weakestCompetency, type ActivityDay, type BandCounts, type WeakestCompetency } from "../games/analytics";
import { phDay, phWeekDays } from "../games/streak";
import { dueDateText } from "../sections/dueDate";
import { showSchoolId } from "../sections/schoolId";
import { sectionErrors } from "../sections/sectionErrors";
import { lessonTitle } from "./gameStore";
import { db } from "./sectionStore";

// ---------- Loading rounds and answers ----------

export interface ReportRound {
  id: string;
  studentId: string;
  topic: string;
  endedAt: Date;
  createdAt: Date;
  assignmentId: string | null;
  lessonId: string;
  game: string;
  countsForMission: boolean;
  /** The assignment's name, else the lesson title. */
  lesson: string;
  /** Right / helped and the question's DepEd competency (or null) only, highest position first. */
  answers: { position: number; right: boolean; helped: boolean; competencyId: string | null }[];
}

/** Newest first: by endedAt, then by when it was saved. */
const newestFirst = (a: ReportRound, b: ReportRound) =>
  b.endedAt.getTime() - a.endedAt.getTime() || b.createdAt.getTime() - a.createdAt.getTime();

/**
 * All rounds of these Students, newest first, each with its answers. Two queries in
 * all, run together: never one per Student or per round.
 */
export async function loadRounds(studentIds: readonly string[]): Promise<ReportRound[]> {
  if (studentIds.length === 0) return [];
  const ids = [...studentIds];
  const [rounds, answers] = await Promise.all([
    prisma.gameRound.findMany({
      where: { studentId: { in: ids } },
      select: {
        id: true,
        studentId: true,
        topic: true,
        endedAt: true,
        createdAt: true,
        assignmentId: true,
        lessonId: true,
        game: true,
        countsForMission: true,
        assignment: { select: { name: true } },
        lesson: { select: { topic: true, fileName: true } },
      },
    }),
    prisma.roundAnswer.findMany({
      where: { round: { studentId: { in: ids } } },
      select: { roundId: true, position: true, right: true, helped: true, question: { select: { competencyId: true } } },
    }),
  ]);
  const answersOf = new Map<string, ReportRound["answers"]>();
  for (const { roundId, question, ...a } of answers) {
    const list = answersOf.get(roundId) ?? [];
    list.push({ ...a, competencyId: question?.competencyId ?? null });
    answersOf.set(roundId, list);
  }
  return rounds
    .map(({ assignment, lesson, ...r }) => ({
      ...r,
      lesson: assignment?.name ?? lessonTitle(lesson.topic, lesson.fileName),
      answers: (answersOf.get(r.id) ?? []).sort((a, b) => b.position - a.position),
    }))
    .sort(newestFirst);
}

// ---------- Per Student, per topic (no database) ----------

export interface StudentTopic {
  key: string;
  /** As written in the newest round. */
  topic: string;
  /** The newest round's assignment name, else the lesson title. */
  lesson: string;
  /** When the newest round of this topic ended. */
  newestAt: Date;
  mastery: TopicMastery;
}

/**
 * Each Student's topics with their mastery. `rounds` must be newest first (as
 * loadRounds gives them), so each topic's answers are newest first too.
 */
export function topicsByStudent(rounds: readonly ReportRound[]): Map<string, StudentTopic[]> {
  const grouped = new Map<string, Map<string, { first: ReportRound; answers: ReportRound["answers"] }>>();
  for (const r of rounds) {
    const topics = grouped.get(r.studentId) ?? new Map();
    grouped.set(r.studentId, topics);
    const key = topicKeyOf(r.topic);
    const entry = topics.get(key) ?? { first: r, answers: [] };
    entry.answers.push(...r.answers);
    topics.set(key, entry);
  }
  const result = new Map<string, StudentTopic[]>();
  for (const [studentId, topics] of grouped) {
    result.set(
      studentId,
      [...topics].map(([key, { first, answers }]) => ({
        key,
        topic: first.topic.trim(),
        lesson: first.lesson,
        newestAt: first.endedAt,
        mastery: topicMastery(answers),
      })),
    );
  }
  return result;
}

/** "studentId|assignmentId|game" for every game a Student has done (countsForMission). */
const doneKey = (studentId: string, assignmentId: string, game: string) => `${studentId}|${assignmentId}|${game}`;

/** Every done game (countsForMission), keyed by doneKey, with when its counting round ended (the newest, if more than one). */
export function doneGames(rounds: readonly ReportRound[]): Map<string, Date> {
  const done = new Map<string, Date>();
  for (const r of rounds) {
    if (!r.countsForMission || !r.assignmentId) continue;
    const key = doneKey(r.studentId, r.assignmentId, r.game);
    const before = done.get(key);
    if (!before || r.endedAt > before) done.set(key, r.endedAt);
  }
  return done;
}

/**
 * The Philippine day a round counts for in the reports: when the server saved it
 * (createdAt), like the streak, so a round near midnight lands on the same day in
 * both. "Last played" stays on endedAt.
 */
export const roundDay = (r: { createdAt: Date }) => phDay(r.createdAt);

/** How many different Philippine days this week the Student finished a round. */
export function studyDaysThisWeek(rounds: readonly ReportRound[], studentId: string, now: Date): number {
  const week = new Set(phWeekDays(now));
  return new Set(rounds.filter((r) => r.studentId === studentId).map(roundDay).filter((d) => week.has(d)))
    .size;
}

// ---------- Review packs ----------

export interface ReportPack {
  assignmentId: string;
  name: string;
  lessonTitle: string;
  /** The playable games, in the usual order. */
  games: GameId[];
  dueDate: Date | null;
  createdAt: Date;
}

/**
 * The section's review packs (not of archived lessons) with at least one playable game (same rule as the
 * Student's games, src/games/packs.ts): due soonest first, no due date last, then newest.
 */
export async function sectionPacks(sectionId: string): Promise<ReportPack[]> {
  const off = await offGames();
  const rows = await prisma.assignment.findMany({
    where: { sectionId, lesson: { status: "approved", archivedAt: null } },
    select: {
      id: true,
      name: true,
      games: true,
      dueDate: true,
      createdAt: true,
      lesson: {
        select: { topic: true, fileName: true, questions: { where: { status: "approved" }, select: { type: true } } },
      },
    },
  });
  const due = (p: ReportPack) => p.dueDate?.getTime() ?? Number.POSITIVE_INFINITY;
  return rows
    .map((a) => ({
      assignmentId: a.id,
      name: a.name,
      lessonTitle: lessonTitle(a.lesson.topic, a.lesson.fileName),
      games: playableGames(a.games, cardCounts(a.lesson.questions), off),
      dueDate: a.dueDate,
      createdAt: a.createdAt,
    }))
    .filter((p) => p.games.length > 0)
    .sort((a, b) => due(a) - due(b) || b.createdAt.getTime() - a.createdAt.getTime() || a.assignmentId.localeCompare(b.assignmentId));
}

export const isPackDone = (pack: ReportPack, studentId: string, done: ReadonlyMap<string, Date>) =>
  packDone(pack.games, (g) => done.has(doneKey(studentId, pack.assignmentId, g)));

/** When the Student finished the pack (the newest endedAt among its counting rounds), or null if not done. */
export function packDoneTime(pack: ReportPack, studentId: string, done: ReadonlyMap<string, Date>): Date | null {
  if (!isPackDone(pack, studentId, done)) return null;
  return new Date(Math.max(...pack.games.map((g) => done.get(doneKey(studentId, pack.assignmentId, g))!.getTime())));
}

// ---------- GET /api/sections/:sectionId/progress ----------

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export interface SectionProgress {
  registered: number;
  today: { played: number };
  week: {
    from: string;
    to: string;
    played: number;
    studyDaysAverage: number | null;
    studyDays: { days: number; count: number }[];
    days: { day: string; weekday: string; count: number | null }[];
    /** Rounds finished this week (Mon–Sun). */
    rounds: number;
  };
  /** The "Each day" chart: Mon–Fri of the last 4 weeks (Sat/Sun only when played), oldest first. */
  daily: ActivityDay[];
  mastery: number | null;
  needHelpCount: number;
  /** Mastery per DepEd competency (or per topic for questions without one), weakest first. */
  topics: {
    /** "Q2 · #11" or the English code; null for a topic. */
    label: string | null;
    /** The competency as a sentence, or the topic. */
    topic: string;
    lesson: string;
    percent: number | null;
    needHelp: number;
    played: number;
    /** How many of the Students who answered it are in each DepEd band (justStarted = fewer than 8 answers). */
    bands: BandCounts;
  }[];
  /** Every registered Student with their weakest competency: lowest percent first, just started last, then School ID. */
  students: {
    studentId: string;
    schoolId: string;
    buddy: string | null;
    buddyName: string | null;
    name: string | null;
    /** Overall mastery (topic average), or null. */
    mastery: number | null;
    needsHelp: boolean;
    weakest: WeakestCompetency | null;
    /** All their answers (for "3 of 8 answers so far"). */
    answers: number;
    rounds: number;
    packsDone: number;
    /** Different days this week with a finished round. */
    studyDays: number;
  }[];
  /** No round in the last 7 Philippine days (never played included), School ID order. */
  away: { studentId: string; schoolId: string }[];
  needHelp: {
    studentId: string;
    schoolId: string;
    buddy: string | null;
    buddyName: string | null;
    name: string | null;
    /** Their weakest competency ("Q2 · #12 Rewrite improper fractions…") or topic. */
    topic: string;
    percent: number;
  }[];
  packs: {
    assignmentId: string;
    name: string;
    lessonTitle: string;
    games: GameId[];
    dueDate: string | null;
    done: number;
    /** Of the done ones: finished on or before the due day (always, with no due date). */
    onTime: number;
    /** Of the done ones: finished after the due day. Worked out when read, so a new due date re-labels everyone. */
    late: number;
    notDone: { studentId: string; schoolId: string }[];
    /** School ID order, like notDone. */
    doneLate: { studentId: string; schoolId: string }[];
  }[];
  neverPlayed: { studentId: string; schoolId: string; registeredAt: string | null }[];
}

const average = (list: readonly number[]) => (list.length ? list.reduce((s, n) => s + n, 0) / list.length : null);

/**
 * A section's progress for its Teacher. Only registered Students (made a PIN code
 * at least once, or have a saved round) count. Another Teacher's section → 404 SECTION_NOT_FOUND.
 *
 * Queries: the section with its registered Students, then together the review packs
 * (assignments + lessons + approved question types) and all the Students' rounds +
 * answers. Fine for an MVP; if it gets slow later, the next step is a saved
 * mastery table.
 */
export function sectionProgress(teacherId: string, sectionId: string, now = new Date()): Promise<SectionProgress> {
  return db(async () => {
    const section = await prisma.section.findFirst({
      where: { id: sectionId, teacherId },
      select: {
        id: true,
        students: {
          // Registered = made a PIN code at least once, or has a saved round. A Student
          // waiting to make a new PIN code after "New code" still counts. Removed Students never count.
          where: { removedAt: null, OR: [{ registeredAt: { not: null } }, { gameRounds: { some: {} } }] },
          orderBy: { schoolId: "asc" },
          select: { id: true, schoolId: true, buddy: true, buddyName: true, name: true, registeredAt: true },
        },
      },
    });
    if (!section) throw sectionErrors.sectionNotFound();
    const students = section.students;
    const [packs, rounds] = await Promise.all([sectionPacks(sectionId), loadRounds(students.map((s) => s.id))]);

    const today = phDay(now);
    const week = phWeekDays(now);
    const weekSet = new Set(week);

    // Which Philippine days each Student finished a round.
    const playDays = new Map<string, Set<string>>();
    for (const r of rounds) {
      const days = playDays.get(r.studentId) ?? new Set<string>();
      days.add(roundDay(r));
      playDays.set(r.studentId, days);
    }
    const daysOf = (id: string) => playDays.get(id) ?? new Set<string>();
    const studyDays = students.map((s) => [...daysOf(s.id)].filter((d) => weekSet.has(d)).length);

    const maxDays = Math.max(5, ...studyDays);
    const histogram = Array.from({ length: maxDays + 1 }, (_, days) => ({
      days,
      count: studyDays.filter((n) => n === days).length,
    }));
    const avg = average(studyDays);

    const days = week
      .map((day, i) => ({
        day,
        weekday: WEEKDAYS[i]!,
        count: day > today ? null : students.filter((s) => daysOf(s.id).has(day)).length,
      }))
      .filter((d, i) => i < 5 || (d.count ?? 0) > 0);

    // Mastery per Student per DepEd competency (or topic, for questions without one).
    const skillsOf = skillsByStudent(rounds);
    const topicsOf = topicsByStudent(rounds);
    const standingOf = (id: string) => studentStanding(topicsOf.get(id) ?? [], skillsOf.get(id) ?? []);
    const overall = students.map((s) => standingOf(s.id).mastery);

    // Per competency across the section: shown with the lesson of anyone's newest round.
    const bySkill = new Map<string, { newest: StudentSkill; percents: number[]; all: (number | null)[]; played: number }>();
    for (const s of students) {
      for (const t of skillsOf.get(s.id) ?? []) {
        const entry = bySkill.get(t.key) ?? { newest: t, percents: [], all: [], played: 0 };
        if (t.newestAt > entry.newest.newestAt) entry.newest = t;
        if (t.mastery.percent !== null) entry.percents.push(t.mastery.percent);
        entry.all.push(t.mastery.percent);
        entry.played++;
        bySkill.set(t.key, entry);
      }
    }
    const topics = [...bySkill.values()]
      .map(({ newest, percents, all, played }) => {
        const avgPercent = average(percents);
        return {
          label: newest.label,
          topic: newest.text,
          lesson: newest.lesson,
          percent: avgPercent === null ? null : Math.round(avgPercent),
          needHelp: percents.filter((p) => p < HELP_BELOW).length,
          played,
          bands: bandCounts(all),
        };
      })
      .sort((a, b) => {
        if (a.percent === null || b.percent === null) {
          if (a.percent !== b.percent) return a.percent === null ? 1 : -1;
          return a.topic.localeCompare(b.topic);
        }
        return a.percent - b.percent || a.topic.localeCompare(b.topic);
      });

    // Who needs help, with their weakest competency.
    const needHelp = students
      .filter((s) => standingOf(s.id).needsHelp)
      .map((s) => {
        const weakest = weakestSpot(topicsOf.get(s.id) ?? [], skillsOf.get(s.id) ?? [])!;
        return {
          studentId: s.id,
          schoolId: showSchoolId(s.schoolId),
          buddy: s.buddy,
          buddyName: s.buddyName,
          name: s.name,
          topic: weakest.text,
          percent: weakest.percent,
          sortId: s.schoolId,
        };
      })
      .sort((a, b) => a.percent - b.percent || a.sortId.localeCompare(b.sortId))
      .map(({ sortId: _, ...rest }) => rest);

    const done = doneGames(rounds);
    const roundsOf = new Map<string, ReportRound[]>();
    for (const r of rounds) {
      const list = roundsOf.get(r.studentId) ?? [];
      list.push(r);
      roundsOf.set(r.studentId, list);
    }

    // Every Student with their weakest competency (panel point 9), for "Each Student" and the printed report.
    const everyStudent = students
      .map((s, i) => {
        const mine = roundsOf.get(s.id) ?? [];
        const standing = standingOf(s.id);
        return {
          studentId: s.id,
          schoolId: showSchoolId(s.schoolId),
          buddy: s.buddy,
          buddyName: s.buddyName,
          name: s.name,
          mastery: standing.mastery,
          needsHelp: standing.needsHelp,
          weakest: weakestCompetency(topicsOf.get(s.id) ?? [], skillsOf.get(s.id) ?? []),
          answers: mine.reduce((n, r) => n + r.answers.length, 0),
          rounds: mine.length,
          packsDone: packs.filter((p) => isPackDone(p, s.id, done)).length,
          studyDays: studyDays[i]!,
          sortId: s.schoolId,
        };
      })
      .sort((a, b) => {
        const pa = a.weakest?.percent ?? null;
        const pb = b.weakest?.percent ?? null;
        if (pa === null || pb === null) return pa === pb ? a.sortId.localeCompare(b.sortId) : pa === null ? 1 : -1;
        return pa - pb || a.sortId.localeCompare(b.sortId);
      })
      .map(({ sortId: _, ...rest }) => rest);

    const masteries = overall.filter((m): m is number => m !== null);
    const masteryAvg = average(masteries);

    return {
      registered: students.length,
      today: { played: students.filter((s) => daysOf(s.id).has(today)).length },
      week: {
        from: week[0]!,
        to: week[6]!,
        played: studyDays.filter((n) => n > 0).length,
        studyDaysAverage: avg === null ? null : Math.round(avg * 10) / 10,
        studyDays: histogram,
        days,
        rounds: rounds.filter((r) => weekSet.has(roundDay(r))).length,
      },
      daily: dailyActivity(rounds, now),
      mastery: masteryAvg === null ? null : Math.round(masteryAvg),
      needHelpCount: needHelp.length,
      topics,
      students: everyStudent,
      away: students
        .filter((s) => isAway(roundsOf.get(s.id) ?? [], now))
        .map((s) => ({ studentId: s.id, schoolId: showSchoolId(s.schoolId) })),
      needHelp,
      packs: packs.map((p) => {
        const notDone: typeof students = [];
        const doneLate: typeof students = [];
        let onTime = 0;
        for (const s of students) {
          const doneTime = packDoneTime(p, s.id, done);
          if (!doneTime) notDone.push(s);
          else if (doneOnTime(doneTime, p.dueDate)) onTime++;
          else doneLate.push(s);
        }
        const shown = (s: (typeof students)[number]) => ({ studentId: s.id, schoolId: showSchoolId(s.schoolId) });
        return {
          assignmentId: p.assignmentId,
          name: p.name,
          lessonTitle: p.lessonTitle,
          games: p.games,
          dueDate: p.dueDate ? dueDateText(p.dueDate) : null,
          done: students.length - notDone.length,
          onTime,
          late: doneLate.length,
          notDone: notDone.map(shown),
          doneLate: doneLate.map(shown),
        };
      }),
      neverPlayed: students
        .filter((s) => daysOf(s.id).size === 0)
        .map((s) => ({ studentId: s.id, schoolId: showSchoolId(s.schoolId), registeredAt: s.registeredAt?.toISOString() ?? null })),
    };
  });
}
