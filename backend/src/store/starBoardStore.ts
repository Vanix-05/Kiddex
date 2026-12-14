// The Star Students board (revision step 6), worked out from the saved rounds each time:
// nothing extra is saved except the Teacher's Show to Students switch (Section.boardHidden).
//   studentBoard(studentId)               → GET  /api/student/board
//   teacherBoard(teacherId, sectionId)    → GET  /api/sections/:sectionId/board
//   setBoardHidden(teacherId, sectionId)  → PATCH /api/sections/:sectionId/board
// Every round is for a Teacher's review pack (island buildings save no rounds), so all
// XP here comes from Teacher lessons. The weeks are Monday to Sunday, Philippine time,
// by when the server SAVED the round (the browser's clock is not trusted).
// What a Student gets: classmates' shown name ("" = hidden, the Lobby rule), kid and look,
// XP only for the top 10, their own rank and XP. Never ids, School IDs or real names.
// Never logs ids, School IDs or names.
import { prisma } from "../db/prisma";
import { levelFromXp } from "../games/rewards";
import {
  addWeeks,
  PUBLIC_RANKS,
  rankByXp,
  ribbonCounts,
  weekDays,
  weekRibbons,
  weekStart,
  xpByWeek,
  xpToTop,
} from "../games/starBoard";
import { showSchoolId } from "../sections/schoolId";
import { sectionErrors } from "../sections/sectionErrors";
import { db } from "./sectionStore";

/** A classmate as the Students' board draws them: no id, no School ID. */
export interface BoardKid {
  /** The shown character name, "" when the Student hides it (the board says "Classmate"). */
  name: string;
  avatar: string;
  look: unknown;
  /** The Student looking at the board. */
  me: boolean;
}

export type StudentBoard =
  | { hidden: true }
  | {
      hidden: false;
      week: { from: string; to: string };
      /** Ranks 1 to 10 (ties share a rank), most XP first. */
      top: (BoardKid & { rank: number; xp: number })[];
      /** Everyone else who played this week, A to Z by shown name (hidden names last), no rank or XP. */
      others: BoardKid[];
      /** 0 XP this week: not ranked. */
      notPlayed: BoardKid[];
      /** Only the Student sees their own rank. */
      me: { rank: number | null; xp: number; lastWeekXp: number; xpToTop: number | null };
      lastWeek: { top: (BoardKid & { place: number })[]; improved: BoardKid[] };
      /**
       * Last week's final board, only while nobody has played yet this week (so Monday's
       * board isn't empty). Same rules: top 10 ranked with XP, everyone else who played
       * A to Z with no rank, the Student's own last-week rank only to them. null = this
       * week has ranks already, or nobody played last week.
       */
      lastWeekBoard: { top: (BoardKid & { rank: number; xp: number })[]; others: BoardKid[]; myRank: number | null } | null;
    };

/** Removed Students never count; neither do Students who never made a PIN code and never played. */
const counted = { removedAt: null, OR: [{ registeredAt: { not: null } }, { gameRounds: { some: {} } }] };

async function roundsSince(studentIds: string[], since: Date | null) {
  if (studentIds.length === 0) return [];
  return prisma.gameRound.findMany({
    where: { studentId: { in: studentIds }, ...(since ? { createdAt: { gte: since } } : {}) },
    select: { studentId: true, xp: true, createdAt: true },
  });
}

const byShownName = (a: BoardKid, b: BoardKid) =>
  (a.name ? 0 : 1) - (b.name ? 0 : 1) || a.name.localeCompare(b.name, "en", { sensitivity: "base" });

export function studentBoard(studentId: string, now = new Date()): Promise<StudentBoard> {
  return db(async () => {
    const me = await prisma.student.findUnique({
      where: { id: studentId },
      select: { section: { select: { id: true, boardHidden: true } } },
    });
    if (!me) throw sectionErrors.studentNotFound();
    if (me.section.boardHidden) return { hidden: true };

    // Only Students with a kid (setup done) can be drawn; the others have no rounds anyway.
    const kids = await prisma.student.findMany({
      where: { sectionId: me.section.id, ...counted, avatar: { not: null } },
      orderBy: { schoolId: "asc" },
      select: { id: true, avatar: true, look: true, name: true, nameShown: true },
    });
    const start = weekStart(now);
    const weeks = xpByWeek(await roundsSince(kids.map((k) => k.id), addWeeks(start, -2)));
    const xpOf = (week: number, id: string) => weeks.get(addWeeks(start, week).getTime())?.get(id) ?? 0;

    const kidOf = (k: (typeof kids)[number]): BoardKid => ({
      name: k.nameShown && k.name ? k.name : "",
      avatar: k.avatar ?? "girl",
      look: k.look ?? {},
      me: k.id === studentId,
    });
    const byId = new Map(kids.map((k) => [k.id, k]));

    const ranked = rankByXp(kids.map((k) => ({ id: k.id, xp: xpOf(0, k.id) })));
    const top = ranked.filter((r) => r.rank <= PUBLIC_RANKS);
    const topIds = new Set(top.map((r) => r.row.id));
    const mine = ranked.find((r) => r.row.id === studentId);
    const myXp = xpOf(0, studentId);

    const rankedLast = rankByXp(kids.map((k) => ({ id: k.id, xp: xpOf(-1, k.id) })));
    const topLast = rankedLast.filter((r) => r.rank <= PUBLIC_RANKS);
    const topLastIds = new Set(topLast.map((r) => r.row.id));

    const lastWeek = weekRibbons(weeks.get(addWeeks(start, -1).getTime()) ?? new Map(), weeks.get(addWeeks(start, -2).getTime()) ?? new Map());
    const kidById = (id: string) => kidOf(byId.get(id)!);

    return {
      hidden: false,
      week: weekDays(start),
      top: top.map((r) => ({ ...kidById(r.row.id), rank: r.rank, xp: r.row.xp })),
      others: ranked.filter((r) => !topIds.has(r.row.id)).map((r) => kidById(r.row.id)).sort(byShownName),
      notPlayed: kids.filter((k) => xpOf(0, k.id) === 0).map(kidOf).sort(byShownName),
      me: { rank: mine?.rank ?? null, xp: myXp, lastWeekXp: xpOf(-1, studentId), xpToTop: xpToTop(ranked, myXp) },
      lastWeek: {
        top: lastWeek.top.filter((t) => byId.has(t.id)).map((t) => ({ ...kidById(t.id), place: t.place })),
        improved: lastWeek.improved.filter((id) => byId.has(id)).map(kidById),
      },
      lastWeekBoard:
        top.length > 0 || topLast.length === 0
          ? null
          : {
              top: topLast.map((r) => ({ ...kidById(r.row.id), rank: r.rank, xp: r.row.xp })),
              others: rankedLast.filter((r) => !topLastIds.has(r.row.id)).map((r) => kidById(r.row.id)).sort(byShownName),
              myRank: rankedLast.find((r) => r.row.id === studentId)?.rank ?? null,
            },
    };
  });
}

// ---------- The Teacher's view ----------

export interface BoardStudent {
  studentId: string;
  /** Shown form, e.g. "2026-0144". */
  schoolId: string;
  /** The character's name (the Teacher always sees it), or null. */
  name: string | null;
  buddy: string | null;
}

export interface TeacherBoard {
  /** true = the Students see "Back soon!" instead of the board. */
  hidden: boolean;
  week: { from: string; to: string };
  /** This week: everyone who played, ranked (ties share), most XP first. */
  ranks: (BoardStudent & { rank: number; xp: number; rounds: number; lastWeekXp: number })[];
  /** 0 XP this week. */
  notPlayed: BoardStudent[];
  /** All time (never resets, Teachers only): every counted Student, most XP first. */
  allTime: (BoardStudent & { rank: number | null; xp: number; level: number; ribbons: number })[];
  /** This week so far (the ribbons are given when the week ends). */
  leading: { top: (BoardStudent & { place: number; xp: number })[]; improved: (BoardStudent & { rise: number })[] };
  lastWeek: { from: string; to: string; top: (BoardStudent & { place: number })[]; improved: BoardStudent[] };
}

export function teacherBoard(teacherId: string, sectionId: string, now = new Date()): Promise<TeacherBoard> {
  return db(async () => {
    const section = await prisma.section.findFirst({
      where: { id: sectionId, teacherId },
      select: {
        boardHidden: true,
        students: {
          where: counted,
          orderBy: { schoolId: "asc" },
          select: { id: true, schoolId: true, name: true, buddy: true, xp: true },
        },
      },
    });
    if (!section) throw sectionErrors.sectionNotFound();
    const students = section.students;
    const start = weekStart(now);
    const rounds = await roundsSince(students.map((s) => s.id), null);
    const weeks = xpByWeek(rounds);
    const thisWeek = weeks.get(start.getTime()) ?? new Map<string, number>();
    const prevWeek = weeks.get(addWeeks(start, -1).getTime()) ?? new Map<string, number>();
    const roundsThisWeek = new Map<string, number>();
    for (const r of rounds) if (r.createdAt >= start) roundsThisWeek.set(r.studentId, (roundsThisWeek.get(r.studentId) ?? 0) + 1);

    const info = new Map(
      students.map((s) => [s.id, { studentId: s.id, schoolId: showSchoolId(s.schoolId), name: s.name, buddy: s.buddy } satisfies BoardStudent]),
    );
    const of = (id: string) => info.get(id)!;
    const xpThis = (id: string) => thisWeek.get(id) ?? 0;

    const ranked = rankByXp(students.map((s) => ({ id: s.id, xp: xpThis(s.id) })));
    const leading = weekRibbons(thisWeek, prevWeek);
    const last = weekRibbons(prevWeek, weeks.get(addWeeks(start, -2).getTime()) ?? new Map());
    const ribbons = ribbonCounts(weeks, start);
    const allTime = rankByXp(students.map((s) => ({ id: s.id, xp: s.xp })));
    const allTimeIds = new Set(allTime.map((r) => r.row.id));

    return {
      hidden: section.boardHidden,
      week: weekDays(start),
      ranks: ranked.map((r) => ({
        ...of(r.row.id),
        rank: r.rank,
        xp: r.row.xp,
        rounds: roundsThisWeek.get(r.row.id) ?? 0,
        lastWeekXp: prevWeek.get(r.row.id) ?? 0,
      })),
      notPlayed: students.filter((s) => xpThis(s.id) === 0).map((s) => of(s.id)),
      allTime: [
        ...allTime.map((r) => ({ ...of(r.row.id), rank: r.rank, xp: r.row.xp, level: levelFromXp(r.row.xp).level, ribbons: ribbons.get(r.row.id) ?? 0 })),
        // Never played: at the bottom, no rank.
        ...students
          .filter((s) => !allTimeIds.has(s.id))
          .map((s) => ({ ...of(s.id), rank: null, xp: 0, level: 1, ribbons: ribbons.get(s.id) ?? 0 })),
      ],
      leading: {
        top: leading.top.map((t) => ({ ...of(t.id), place: t.place, xp: xpThis(t.id) })),
        improved: leading.improved.map((id) => ({ ...of(id), rise: xpThis(id) - (prevWeek.get(id) ?? 0) })),
      },
      lastWeek: {
        ...weekDays(addWeeks(start, -1)),
        top: last.top.map((t) => ({ ...of(t.id), place: t.place })),
        improved: last.improved.map(of),
      },
    };
  });
}

/** The Teacher's Show to Students switch. Answers the section's id when it changed. */
export function setBoardHidden(teacherId: string, sectionId: string, hidden: boolean): Promise<{ hidden: boolean }> {
  return db(async () => {
    const changed = await prisma.section.updateMany({ where: { id: sectionId, teacherId }, data: { boardHidden: hidden } });
    if (changed.count === 0) throw sectionErrors.sectionNotFound();
    return { hidden };
  });
}

/** The section of a Student (for the live "board" message after a round). */
export async function sectionOfStudent(studentId: string): Promise<string | null> {
  const row = await prisma.student.findUnique({ where: { id: studentId }, select: { sectionId: true } });
  return row?.sectionId ?? null;
}
