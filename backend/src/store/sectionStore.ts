// Sections and their Students, saved in the database (tables Section and Student).
// Every function takes the Teacher's id: another Teacher's section is "not found".
// Answers never hold a PIN hash. If the database can't be reached, functions throw
// 503 DB_UNAVAILABLE. Never log School IDs, codes or hashes here, only counts.
import { dbProblem, isDbUnreachable } from "../db/dbProblem";
import { prisma } from "../db/prisma";
import type { Prisma } from "../generated/prisma/client";
import { phDay, shownStreak } from "../games/streak";
import { kickStudent, nameInLobby } from "../lobby/lobbyKick";
import { AppError } from "../middleware/AppError";
import { islandOf, MAX_STUDENTS_PER_SECTION } from "../sections/limits";
import { newCodeChanges } from "../sections/newCode";
import { makeUniqueCodes, showOneTimeCode } from "../sections/oneTimeCode";
import { planAdd, type Skipped } from "../sections/planAdd";
import { cleanSchoolId, showSchoolId } from "../sections/schoolId";
import { sectionErrors } from "../sections/sectionErrors";
import { skillsByStudent, studentStanding } from "../games/skills";
import { loadRounds, topicsByStudent } from "./reportStore";

/** New sections take the next tab look, in this order, then again. */
const SECTION_LOOKS = [
  { color: "yellow", icon: "flower" },
  { color: "pink", icon: "tulip" },
  { color: "coral", icon: "rose" },
] as const;

export interface SectionView {
  id: string;
  grade: number;
  name: string;
  /** The island its Students sail to, e.g. "Sampaguita Island" (never empty). */
  islandName: string;
  color: string;
  icon: string;
  /** Active Students (removed ones are not counted). */
  studentCount: number;
  /** Active Students who made their PIN code. */
  registeredCount: number;
  /** Removed Students, for the "Removed (N)" link. */
  removedCount: number;
}

export interface StudentView {
  id: string;
  /** "2026-0144" */
  schoolId: string;
  /** Has made their PIN code. */
  registered: boolean;
  /** "482-915", only while not registered (else null). */
  oneTimeCode: string | null;
  buddy: string | null;
  buddyName: string | null;
  /** The character's name the Student typed (the Teacher always sees it), or null. */
  name: string | null;
  /** Classmates see the name in the Lobby. */
  nameShown: boolean;
  lastLoginAt: string | null;
  registeredAt: string | null;
  /** The endedAt of their newest saved round, or null (never played). */
  lastPlayedAt: string | null;
  /** The play streak as the screens show it: 0 once it stopped (Philippine days). */
  streakDays: number;
  /** Overall mastery (rule-based, src/games/mastery.ts), or null while there aren't enough answers yet. */
  mastery: number | null;
  /** A topic under 50%. */
  needsHelp: boolean;
  /** 10 wrong tries in a row: can't log in until the Teacher gives a New code. */
  pinLocked: boolean;
  /** Step 1b: the Teacher marked the parent's signed consent form as returned. */
  parentForm: boolean;
}

const STUDENT_COLUMNS = {
  id: true,
  schoolId: true,
  oneTimeCode: true,
  pinHash: true, // read only to say "registered"; never sent
  buddy: true,
  buddyName: true,
  name: true,
  nameShown: true,
  lastLoginAt: true,
  registeredAt: true,
  streakDays: true,
  lastPlayDay: true,
  pinLockedAt: true,
  parentFormAt: true,
} satisfies Prisma.StudentSelect;

type StudentRow = Prisma.StudentGetPayload<{ select: typeof STUDENT_COLUMNS }>;

const NO_MASTERY = { mastery: null, needsHelp: false };

function studentView(
  s: StudentRow,
  lastPlayedAt: Date | null = null,
  now = new Date(),
  report: { mastery: number | null; needsHelp: boolean } = NO_MASTERY,
): StudentView {
  const registered = s.pinHash !== null;
  return {
    id: s.id,
    schoolId: showSchoolId(s.schoolId),
    registered,
    oneTimeCode: !registered && s.oneTimeCode ? showOneTimeCode(s.oneTimeCode) : null,
    buddy: s.buddy,
    buddyName: s.buddyName,
    name: s.name,
    nameShown: s.nameShown,
    lastLoginAt: s.lastLoginAt?.toISOString() ?? null,
    registeredAt: s.registeredAt?.toISOString() ?? null,
    lastPlayedAt: lastPlayedAt?.toISOString() ?? null,
    streakDays: shownStreak(s.lastPlayDay, s.streakDays, phDay(now)),
    mastery: report.mastery,
    needsHelp: report.needsHelp,
    pinLocked: s.pinLockedAt !== null,
    parentForm: s.parentFormAt !== null,
  };
}

/** The database's unique rule said no (same School ID, code or section name saved at the same moment). */
const isUniqueClash = (err: unknown) => (err as { code?: unknown })?.code === "P2002";

/** Runs database work; "can't reach the database" becomes 503 DB_UNAVAILABLE. */
export async function db<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (err) {
    if (err instanceof AppError || isUniqueClash(err)) throw err;
    if (isDbUnreachable(err)) {
      console.warn(`[sections] database problem: ${dbProblem(err)}`);
      throw sectionErrors.dbUnavailable();
    }
    throw err;
  }
}

export function listSections(teacherId: string): Promise<SectionView[]> {
  return db(async () => {
    const [sections, registered, removed] = await Promise.all([
      prisma.section.findMany({
        where: { teacherId },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        include: { _count: { select: { students: { where: { removedAt: null } } } } },
      }),
      prisma.student.groupBy({
        by: ["sectionId"],
        where: { section: { teacherId }, removedAt: null, pinHash: { not: null } },
        _count: { _all: true },
      }),
      prisma.student.groupBy({
        by: ["sectionId"],
        where: { section: { teacherId }, removedAt: { not: null } },
        _count: { _all: true },
      }),
    ]);
    const registeredBySection = new Map(registered.map((r) => [r.sectionId, r._count._all]));
    const removedBySection = new Map(removed.map((r) => [r.sectionId, r._count._all]));
    return sections.map((s) => ({
      id: s.id,
      grade: s.grade,
      name: s.name,
      islandName: islandOf(s),
      color: s.color,
      icon: s.icon,
      studentCount: s._count.students,
      registeredCount: registeredBySection.get(s.id) ?? 0,
      removedCount: removedBySection.get(s.id) ?? 0,
    }));
  });
}

/** Makes a section with the next tab look. Same grade + name (any capitals) → 409 SECTION_TAKEN. */
export async function createSection(teacherId: string, grade: number, name: string, islandName: string | null = null): Promise<SectionView> {
  const nameKey = name.toLowerCase();
  try {
    return await db(async () => {
      const taken = await prisma.section.findFirst({ where: { teacherId, grade, nameKey }, select: { name: true } });
      if (taken) throw sectionErrors.sectionTaken(grade, taken.name);
      const count = await prisma.section.count({ where: { teacherId } });
      const look = SECTION_LOOKS[count % SECTION_LOOKS.length];
      const s = await prisma.section.create({ data: { teacherId, grade, name, nameKey, islandName, ...look } });
      return { id: s.id, grade, name, islandName: islandOf(s), color: s.color, icon: s.icon, studentCount: 0, registeredCount: 0, removedCount: 0 };
    });
  } catch (err) {
    // Two quick clicks: the database's unique rule catches the second one.
    if (isUniqueClash(err)) throw sectionErrors.sectionTaken(grade, name);
    throw err;
  }
}

/**
 * The section's active Students (never the removed ones), in School ID order, with when each last played and their
 * mastery. One query for the section + Students, then the rounds + answers of the
 * whole section at once (reportStore.loadRounds).
 */
export function listStudents(teacherId: string, sectionId: string): Promise<StudentView[]> {
  return db(async () => {
    const section = await prisma.section.findFirst({
      where: { id: sectionId, teacherId },
      select: {
        id: true,
        students: { where: { removedAt: null }, orderBy: { schoolId: "asc" }, select: STUDENT_COLUMNS },
      },
    });
    if (!section) throw sectionErrors.sectionNotFound();
    const rows = section.students;
    const rounds = await loadRounds(rows.map((s) => s.id));
    // Rounds come newest first: the first one seen per Student is their last played.
    const lastPlayed = new Map<string, Date>();
    for (const r of rounds) if (!lastPlayed.has(r.studentId)) lastPlayed.set(r.studentId, r.endedAt);
    // Overall = topic average; Needs help also looks at each DepEd competency.
    const topicsOf = topicsByStudent(rounds);
    const skillsOf = skillsByStudent(rounds);
    const now = new Date();
    return rows.map((s) => {
      return studentView(s, lastPlayed.get(s.id) ?? null, now, studentStanding(topicsOf.get(s.id) ?? [], skillsOf.get(s.id) ?? []));
    });
  });
}

export interface AddAnswer {
  added: StudentView[];
  skipped: Skipped[];
}

/** Tries in all when another request saved the same School ID or code at the same moment. */
const CLASH_TRIES = 3;

/**
 * Adds the good School IDs to the section, each with a new one-time code, all in
 * ONE transaction: every good one is added, or none. The section row is locked
 * first, so two quick clicks can't go over the 45 limit together.
 * Too many for the places left → 409 SECTION_FULL and nothing is added.
 */
export async function addStudents(teacherId: string, sectionId: string, schoolIds: string[]): Promise<AddAnswer> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await db(() => addOnce(teacherId, sectionId, schoolIds));
    } catch (err) {
      // A clash: try again; the new try sees the other request's Students.
      if (isUniqueClash(err) && attempt < CLASH_TRIES) continue;
      if (isUniqueClash(err)) throw sectionErrors.dbUnavailable();
      throw err;
    }
  }
}

/**
 * A new one-time code for one of my Students (lost card or forgotten PIN code).
 * The PIN code is removed and any open Student login ends; registeredAt, the
 * buddy, the setup and all progress are kept (see newCodeChanges).
 * Another Teacher's Student, or a removed one (Restore them first) → 404 STUDENT_NOT_FOUND.
 */
export async function makeNewCode(teacherId: string, studentId: string): Promise<StudentView> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await db(async () => {
        const own = await prisma.student.findFirst({
          where: { id: studentId, section: { teacherId }, removedAt: null },
          select: { id: true },
        });
        if (!own) throw sectionErrors.studentNotFound();
        // The Student's own old code counts as taken too, so the new one is always different.
        const [code] = await makeUniqueCodes(1, async (candidates) => {
          const used = await prisma.student.findMany({
            where: { oneTimeCode: { in: candidates } },
            select: { oneTimeCode: true },
          });
          return new Set(used.map((s) => s.oneTimeCode ?? ""));
        });
        const row = await prisma.student.update({
          where: { id: own.id },
          data: newCodeChanges(code, new Date()),
          select: STUDENT_COLUMNS,
        });
        // Their progress is kept, so Last played stays too.
        const last = await prisma.gameRound.findFirst({
          where: { studentId: own.id },
          orderBy: { endedAt: "desc" },
          select: { endedAt: true },
        });
        return studentView(row, last?.endedAt ?? null);
      });
    } catch (err) {
      // Another request took the same code at the same moment: make another.
      if (isUniqueClash(err) && attempt < CLASH_TRIES) continue;
      if (isUniqueClash(err)) throw sectionErrors.dbUnavailable();
      throw err;
    }
  }
}

// ---------- Remove, Restore and Delete forever ----------

/** One of my Students (removed or not), or 404 STUDENT_NOT_FOUND. */
async function ownStudent(teacherId: string, studentId: string) {
  const own = await prisma.student.findFirst({
    where: { id: studentId, section: { teacherId } },
    select: { id: true, schoolId: true, sectionId: true, removedAt: true },
  });
  if (!own) throw sectionErrors.studentNotFound();
  return own;
}

/**
 * Remove: the Student can't log in and leaves every list and count, but NOTHING is
 * deleted (PIN code, one-time code, buddy, setup, XP, stars, streak and rounds stay).
 * removedAt and tokenVersion + 1 in one update, so any open login ends right away.
 * Already removed → the same answer again (safe to tap twice). Also leaves the live Lobby.
 */
export function removeStudent(teacherId: string, studentId: string): Promise<void> {
  return db(async () => {
    const own = await ownStudent(teacherId, studentId);
    if (own.removedAt === null) {
      // Only while still active, so two quick taps change it once.
      await prisma.student.updateMany({
        where: { id: own.id, removedAt: null },
        data: { removedAt: new Date(), tokenVersion: { increment: 1 } },
      });
    }
    kickStudent(own.id);
  });
}

/**
 * Restore: removedAt back to null. They log in with their old PIN code (or their old
 * one-time code if they never made one). The section row is locked first (like
 * addOnce), so two Restores can't go over 45 together. Not removed → nothing changes.
 * Full (45 active) → 409 SECTION_FULL.
 */
export function restoreStudent(teacherId: string, studentId: string): Promise<StudentView> {
  return db(async () => {
    const own = await ownStudent(teacherId, studentId);
    const row = await prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Section" WHERE "id" = ${own.sectionId} FOR UPDATE`;
        const now = await tx.student.findUnique({ where: { id: own.id }, select: { removedAt: true } });
        if (!now) throw sectionErrors.studentNotFound();
        if (now.removedAt !== null) {
          const active = await tx.student.count({ where: { sectionId: own.sectionId, removedAt: null } });
          if (active >= MAX_STUDENTS_PER_SECTION) throw sectionErrors.sectionFullForRestore();
          return tx.student.update({ where: { id: own.id }, data: { removedAt: null }, select: STUDENT_COLUMNS });
        }
        return tx.student.findUniqueOrThrow({ where: { id: own.id }, select: STUDENT_COLUMNS });
      },
      { maxWait: 10_000, timeout: 20_000 },
    );
    // Their progress was kept, so Last played comes back too.
    const last = await prisma.gameRound.findFirst({
      where: { studentId: own.id },
      orderBy: { endedAt: "desc" },
      select: { endedAt: true },
    });
    return studentView(row, last?.endedAt ?? null);
  });
}

/**
 * Reset name: the Student's name goes back to empty and is hidden in the Lobby.
 * On their next visit the Student types a new one (the boat ticket). Classmates in the
 * Lobby stop seeing the old name right away. Removed Students: 404 like the other actions.
 */
export function resetStudentName(teacherId: string, studentId: string): Promise<StudentView> {
  return db(async () => {
    const own = await ownStudent(teacherId, studentId);
    if (own.removedAt !== null) throw sectionErrors.studentNotFound();
    const row = await prisma.student.update({
      where: { id: own.id },
      data: { name: null, nameShown: false },
      select: STUDENT_COLUMNS,
    });
    nameInLobby(own.id, "");
    const last = await prisma.gameRound.findFirst({
      where: { studentId: own.id },
      orderBy: { endedAt: "desc" },
      select: { endedAt: true },
    });
    return studentView(row, last?.endedAt ?? null);
  });
}

/**
 * Step 1b: the Teacher marks (or unmarks) that the parent's signed consent form came back
 * (paper form, RA 10173 Sec. 13(a)). A record only: it never blocks the Student's login.
 * Removed Students: 404 like the other actions.
 */
export function setParentForm(teacherId: string, studentId: string, signed: boolean): Promise<StudentView> {
  return db(async () => {
    const own = await ownStudent(teacherId, studentId);
    if (own.removedAt !== null) throw sectionErrors.studentNotFound();
    const row = await prisma.student.update({
      where: { id: own.id },
      data: { parentFormAt: signed ? new Date() : null },
      select: STUDENT_COLUMNS,
    });
    const last = await prisma.gameRound.findFirst({
      where: { studentId: own.id },
      orderBy: { endedAt: "desc" },
      select: { endedAt: true },
    });
    return studentView(row, last?.endedAt ?? null);
  });
}

/** Prisma's "the row to change was not there". */
const isRecordMissing = (err: unknown) => (err as { code?: unknown })?.code === "P2025";

/**
 * Delete forever: only a removed Student (else 409 NOT_REMOVED), and only when the typed
 * School ID matches theirs (2026-0177 = 20260177; else 400 SCHOOL_ID_MISMATCH). Deleting
 * the row deletes their rounds, answers and topic levels too (onDelete: Cascade).
 */
export function deleteStudent(teacherId: string, studentId: string, typedSchoolId: string): Promise<void> {
  return db(async () => {
    const own = await ownStudent(teacherId, studentId);
    if (own.removedAt === null) throw sectionErrors.notRemoved();
    const typed = cleanSchoolId(typedSchoolId);
    if (typed === null || typed !== cleanSchoolId(own.schoolId)) throw sectionErrors.schoolIdMismatch();
    try {
      // Still removed at this moment: a Restore in between wins.
      await prisma.student.delete({ where: { id: own.id, removedAt: { not: null } }, select: { id: true } });
    } catch (err) {
      if (!isRecordMissing(err)) throw err;
      const still = await prisma.student.findUnique({ where: { id: own.id }, select: { id: true } });
      if (still) throw sectionErrors.notRemoved();
      // Already deleted by another tap: done.
    }
  });
}

export interface RemovedStudentView {
  id: string;
  /** "2026-0177" */
  schoolId: string;
  registered: boolean;
  buddy: string | null;
  buddyName: string | null;
  name: string | null;
  removedAt: string;
}

/** The section's removed Students, newest removed first. Another Teacher's section → 404 SECTION_NOT_FOUND. */
export function listRemoved(teacherId: string, sectionId: string): Promise<RemovedStudentView[]> {
  return db(async () => {
    const section = await prisma.section.findFirst({
      where: { id: sectionId, teacherId },
      select: {
        students: {
          where: { removedAt: { not: null } },
          orderBy: [{ removedAt: "desc" }, { schoolId: "asc" }],
          select: { id: true, schoolId: true, pinHash: true, buddy: true, buddyName: true, name: true, removedAt: true },
        },
      },
    });
    if (!section) throw sectionErrors.sectionNotFound();
    return section.students.map((s) => ({
      id: s.id,
      schoolId: showSchoolId(s.schoolId),
      registered: s.pinHash !== null,
      buddy: s.buddy,
      buddyName: s.buddyName,
      name: s.name,
      removedAt: s.removedAt!.toISOString(),
    }));
  });
}

function addOnce(teacherId: string, sectionId: string, schoolIds: string[]): Promise<AddAnswer> {
  return prisma.$transaction(
    async (tx) => {
      // Lock this section's row until the transaction ends (for the 45 check below).
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "Section" WHERE "id" = ${sectionId} AND "teacherId" = ${teacherId} FOR UPDATE`;
      if (locked.length === 0) throw sectionErrors.sectionNotFound();

      // Removed Students don't take a place.
      const studentCount = await tx.student.count({ where: { sectionId, removedAt: null } });
      const cleanIds = [...new Set(schoolIds.map(cleanSchoolId).filter((id): id is string => id !== null))];
      const existing = cleanIds.length
        ? await tx.student.findMany({
            where: { schoolId: { in: cleanIds } },
            select: { schoolId: true, sectionId: true, removedAt: true },
          })
        : [];
      const owners = new Map(existing.map((s) => [s.schoolId, s.sectionId]));
      // Removed in this same section: the Teacher should Restore them (REMOVED_IN_SECTION).
      const removedHere = new Set(
        existing.filter((s) => s.sectionId === sectionId && s.removedAt !== null).map((s) => s.schoolId),
      );
      const plan = planAdd(schoolIds, studentCount, owners, sectionId, removedHere);
      if (plan.full) throw sectionErrors.sectionFull(plan.placesLeft);
      if (plan.good.length === 0) return { added: [], skipped: plan.skipped };

      const codes = await makeUniqueCodes(plan.good.length, async (candidates) => {
        const used = await tx.student.findMany({
          where: { oneTimeCode: { in: candidates } },
          select: { oneTimeCode: true },
        });
        return new Set(used.map((s) => s.oneTimeCode ?? ""));
      });
      const now = new Date();
      await tx.student.createMany({
        data: plan.good.map((schoolId, i) => ({ schoolId, sectionId, oneTimeCode: codes[i], codeMadeAt: now })),
      });
      const added = await tx.student.findMany({
        where: { sectionId, schoolId: { in: plan.good } },
        orderBy: { schoolId: "asc" },
        select: STUDENT_COLUMNS,
      });
      return { added: added.map((s) => studentView(s)), skipped: plan.skipped };
    },
    { maxWait: 10_000, timeout: 20_000 },
  );
}
