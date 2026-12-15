// A Student's levels per topic for their Teacher (step 8: show the adaptive engine).
//   studentLevels(teacherId, studentId) → GET /api/students/:studentId/levels
// Only reads: rounds, answers and levels are saved by gameStore.ts, never here.
// The engine is rule-based, not AI: the checks during a round are worked out again
// from the saved answers (src/games/levelPath.ts).
// Never sends the questions or the choices: only right / helped per answer.
// Never logs ids, School IDs or answers.
import { prisma } from "../db/prisma";
import type { Level } from "../games/difficulty";
import { countChanges, groupByTopic, roundChecks, shownRounds, type LevelCheck, type PathAnswer } from "../games/levelPath";
import { type TopicMastery } from "../games/mastery";
import { skillsByStudent, studentStanding, weakestFirst, type StudentSkill } from "../games/skills";
import { levelFromXp } from "../games/rewards";
import { phDay, shownStreak } from "../games/streak";
import { showSchoolId } from "../sections/schoolId";
import { sectionErrors } from "../sections/sectionErrors";
import { lessonTitle } from "./gameStore";
import { packStatus, studentPackOrder, type PackStatus } from "../games/packs";
import { dueDateText } from "../sections/dueDate";
import { masteryTrend, weakestCompetency, weeklyRounds, type WeakestCompetency } from "../games/analytics";
import { packDoneTime, doneGames, loadRounds, sectionPacks, studyDaysThisWeek, topicsByStudent } from "./reportStore";
import { db } from "./sectionStore";

export interface LevelRound {
  id: string;
  game: string;
  startedAt: string;
  endedAt: string;
  startLevel: Level;
  endLevel: Level;
  change: string;
  reason: string;
  right: number;
  total: number;
  helpsUsed: number;
  /** Every answer in the order played: right / helped only (an old Match Up round shows these, it has no checks). */
  answers: PathAnswer[];
  checks: LevelCheck[];
  /** The topic mastery after this round (step 3 rule), or null (fewer than 8 answers, or an older round). */
  masteryPercent: number | null;
  /** The answers that mastery counted (max 20); null = a round saved before the step 3 rule. */
  masteryAnswers: number | null;
}

/** One DepEd competency of a lesson, with the Student's mastery in it (all their lessons count). */
export interface LevelCompetency {
  id: string;
  /** "Q2 · #11" or the English code. */
  label: string;
  /** The competency as a sentence. */
  text: string;
  mastery: TopicMastery;
}

export interface LevelTopic {
  topic: string;
  /** Where the NEXT round starts (TopicLevel.level). */
  level: Level;
  /** The newest round's assignment name, or the lesson title. */
  lesson: string;
  /** The newest round's lesson subject ("Science"), or null when the Teacher left it blank. */
  subject: string | null;
  roundCount: number;
  /** Right answers and questions over ALL this topic's rounds (for "average score"; rounds only shows the newest 6). */
  scores: { right: number; total: number };
  /** Rule-based (src/games/mastery.ts): percent is null while there are fewer than 8 answers. */
  mastery: TopicMastery;
  ups: number;
  downs: number;
  /** The DepEd competencies this topic's answers were about, weakest first (empty when none). */
  competencies: LevelCompetency[];
  /** The newest 6, oldest first. */
  rounds: LevelRound[];
}

/**
 * One review pack on the Teacher's Student page. Late is worked out on every read
 * (packStatus, same rule as the Progress page), so moving a due date changes it at once.
 */
export interface StudentPack {
  assignmentId: string;
  /** The pack's name. */
  name: string;
  lessonTitle: string;
  /** "2026-12-01", or null (no due date: never late). */
  dueDate: string | null;
  status: PackStatus;
  /** The Philippine day they finished it ("2026-12-03"), or null. */
  doneAt: string | null;
}

export interface StudentLevels {
  student: {
    id: string;
    schoolId: string;
    buddy: string | null;
    buddyName: string | null;
    /** The character's name the Student typed, or null. */
    name: string | null;
    /** "Grade 4 – Sampaguita" */
    sectionName: string;
    lastPlayedAt: string | null;
    streakDays: number;
    level: number;
    xp: number;
    xpIntoLevel: number;
    xpGoal: number;
    stars: number;
    /** Different Philippine days this week (Mon–Sun) with a finished round: 0 to 7. */
    studyDaysThisWeek: number;
    /** Review packs of their section they finished / all with at least one playable game. */
    packsDone: number;
    packsTotal: number;
    /** How many of those packs they finished after the due day. */
    packsLate: number;
    /** The same packs, each with this Student's status (StudentPack). */
    packs: StudentPack[];
    /** Overall mastery, or null while no topic has enough answers. */
    mastery: number | null;
    needsHelp: boolean;
    /** Their weakest DepEd competency (else topic) with 8+ answers, or null (step 5). */
    weakest: WeakestCompetency | null;
  };
  /** Week by week (step 5): rounds in each of the last 6 weeks, and overall mastery after each of the last 20 rounds. */
  trend: {
    weeks: { from: string; rounds: number }[];
    mastery: { day: string; percent: number }[];
  };
  topics: LevelTopic[];
}

/**
 * One query for the Student, then together: their topic levels, all their rounds,
 * their rounds + answers for mastery (reportStore.loadRounds) and the section's
 * review packs.
 * A Student who isn't in one of this Teacher's sections, or was removed → 404 STUDENT_NOT_FOUND.
 */
export function studentLevels(teacherId: string, studentId: string, now = new Date()): Promise<StudentLevels> {
  return db(async () => {
    const student = await prisma.student.findFirst({
      where: { id: studentId, section: { teacherId }, removedAt: null },
      select: {
        id: true,
        schoolId: true,
        buddy: true,
        buddyName: true,
        name: true,
        streakDays: true,
        lastPlayDay: true,
        xp: true,
        stars: true,
        sectionId: true,
        section: { select: { grade: true, name: true } },
      },
    });
    if (!student) throw sectionErrors.studentNotFound();

    const [topicLevels, rounds, reportRounds, packs] = await Promise.all([
      prisma.topicLevel.findMany({ where: { studentId }, select: { topicKey: true, topic: true, level: true } }),
      prisma.gameRound.findMany({
        where: { studentId },
        orderBy: [{ endedAt: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          game: true,
          topic: true,
          startLevel: true,
          endLevel: true,
          change: true,
          reason: true,
          masteryPercent: true,
          masteryAnswers: true,
          levelChecks: true,
          right: true,
          total: true,
          helpsUsed: true,
          startedAt: true,
          endedAt: true,
          assignment: { select: { name: true } },
          lesson: { select: { topic: true, fileName: true, subject: true } },
        },
      }),
      loadRounds([studentId]),
      sectionPacks(student.sectionId),
    ]);

    const groups = groupByTopic(rounds);
    const answersOf = new Map(reportRounds.map((r) => [r.id, r.answers]));
    const studentTopics = topicsByStudent(reportRounds).get(studentId) ?? [];
    const masteryOf = new Map(studentTopics.map((t) => [t.key, t.mastery]));
    // Overall = topic average; Needs help also looks at each DepEd competency.
    const skills = skillsByStudent(reportRounds).get(studentId) ?? [];
    const skillOf = new Map(skills.map((k) => [k.key, k]));
    /** The competencies the answers of these rounds were about, weakest first. */
    const competenciesOf = (roundIds: readonly string[]): LevelCompetency[] => {
      const ids = new Set<string>();
      for (const id of roundIds) for (const a of answersOf.get(id) ?? []) if (a.competencyId) ids.add(a.competencyId);
      return [...ids]
        .map((id) => skillOf.get(id))
        .filter((k): k is StudentSkill => !!k && k.competencyId !== null)
        .sort(weakestFirst)
        .map((k) => ({ id: k.competencyId!, label: k.label!, text: k.text, mastery: k.mastery }));
    };
    const done = doneGames(reportRounds);
    const levelOf = new Map(topicLevels.map((t) => [t.topicKey, t]));

    const topics: LevelTopic[] = groups.map((g) => {
      const newest = g.rounds[g.rounds.length - 1]!;
      const saved = levelOf.get(g.key);
      return {
        topic: saved?.topic ?? newest.topic.trim(),
        level: saved?.level ?? newest.endLevel,
        lesson: newest.assignment?.name ?? lessonTitle(newest.lesson.topic, newest.lesson.fileName),
        subject: newest.lesson.subject?.trim() || null,
        roundCount: g.rounds.length,
        scores: g.rounds.reduce((sum, r) => ({ right: sum.right + r.right, total: sum.total + r.total }), { right: 0, total: 0 }),
        mastery: masteryOf.get(g.key) ?? { percent: null, answers: 0 },
        ...countChanges(g.rounds),
        competencies: competenciesOf(g.rounds.map((r) => r.id)),
        rounds: shownRounds(g.rounds).map((r) => ({
          id: r.id,
          game: r.game,
          startedAt: r.startedAt.toISOString(),
          endedAt: r.endedAt.toISOString(),
          startLevel: r.startLevel,
          endLevel: r.endLevel,
          change: r.change,
          reason: r.reason,
          right: r.right,
          total: r.total,
          helpsUsed: r.helpsUsed,
          answers: [...(answersOf.get(r.id) ?? [])]
            .sort((a, b) => a.position - b.position)
            .map((a) => ({ right: a.right, helped: a.helped })),
          checks: roundChecks(r.game, r.startLevel, answersOf.get(r.id) ?? [], r.masteryAnswers === null ? "four" : "streak", r.levelChecks),
          masteryPercent: r.masteryPercent,
          masteryAnswers: r.masteryAnswers,
        })),
      };
    });

    // The same packs as packsDone / packsTotal, with this Student's status.
    const packRows: StudentPack[] = studentPackOrder(
      packs.map((p) => ({ ...p, doneTime: packDoneTime(p, studentId, done) })),
    ).map((p) => ({
      assignmentId: p.assignmentId,
      name: p.name,
      lessonTitle: p.lessonTitle,
      dueDate: p.dueDate ? dueDateText(p.dueDate) : null,
      status: packStatus(p.doneTime, p.dueDate),
      doneAt: p.doneTime ? phDay(p.doneTime) : null,
    }));

    const last = rounds[rounds.length - 1];
    return {
      student: {
        id: student.id,
        schoolId: showSchoolId(student.schoolId),
        buddy: student.buddy,
        buddyName: student.buddyName,
        name: student.name,
        sectionName: `Grade ${student.section.grade} – ${student.section.name}`,
        lastPlayedAt: last ? last.endedAt.toISOString() : null,
        streakDays: shownStreak(student.lastPlayDay, student.streakDays, phDay(now)),
        ...levelFromXp(student.xp),
        xp: student.xp,
        stars: student.stars,
        studyDaysThisWeek: studyDaysThisWeek(reportRounds, studentId, now),
        packsDone: packRows.filter((p) => p.status !== "notDone").length,
        packsTotal: packRows.length,
        packsLate: packRows.filter((p) => p.status === "late").length,
        packs: packRows,
        ...studentStanding(studentTopics, skills),
        weakest: weakestCompetency(studentTopics, skills),
      },
      trend: { weeks: weeklyRounds(reportRounds, now), mastery: masteryTrend(reportRounds) },
      topics,
    };
  });
}
