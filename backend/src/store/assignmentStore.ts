// Assignments (review packs): a Teacher gives an approved lesson to one of their
// sections. Every function takes the Teacher's id: another Teacher's section or
// lesson is "not found". If the database can't be reached: 503 DB_UNAVAILABLE.
import { CARD_TYPE_FOR_GAME, cardsPerGame, MIN_CARDS, type GameId } from "../content/questionCard";
import { dbProblem, isDbUnreachable } from "../db/dbProblem";
import { offGames } from "../games/gameSwitches";
import { prisma } from "../db/prisma";
import type { Assignment as AssignmentRow } from "../generated/prisma/client";
import { lessonErrors } from "../lessons/lessonErrors";
import { AppError } from "../middleware/AppError";
import { dueDateText } from "../sections/dueDate";
import { sectionErrors } from "../sections/sectionErrors";

export interface AssignmentView {
  id: string;
  lessonId: string;
  name: string;
  games: GameId[];
  /** "2026-11-27", or null. */
  dueDate: string | null;
  createdAt: string;
}

export const GAME_NAMES: Record<GameId, string> = {
  "quiz-show": "Quiz Show",
  "match-up": "Pamingwit",
  "fill-blank": "Fill the Blank",
  "tumbang-lata": "Tirador",
  jeepney: "Jeepney",
  talon: "Talon",
  habulan: "Eggscape!",
  basaan: "Basaan",
  sipa: "Sipa",
  flappy: "Flappy Buddy",
};

export const assignmentErrors = {
  gameOff: (game: GameId) => new AppError(409, "GAME_OFF", `${GAME_NAMES[game]} is turned off by the Admin. Pick another game.`),
  lessonNotReady: () => new AppError(409, "LESSON_NOT_READY", "Check and approve the questions first."),
  gameNotReady: (game: GameId) =>
    new AppError(
      409,
      "GAME_NOT_READY",
      `${GAME_NAMES[game]} needs at least ${MIN_CARDS[game]} approved questions. Switch it off or add questions first.`,
    ),
  // The questions (and their DepEd competencies) were made for the lesson's grade.
  wrongGrade: (lessonGrade: number) =>
    new AppError(409, "WRONG_GRADE", `This is a Grade ${lessonGrade} lesson. Give it to a Grade ${lessonGrade} section.`),
};

const view = (a: AssignmentRow): AssignmentView => ({
  id: a.id,
  lessonId: a.lessonId,
  name: a.name,
  games: a.games as GameId[],
  dueDate: a.dueDate ? dueDateText(a.dueDate) : null,
  createdAt: a.createdAt.toISOString(),
});

async function db<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (isDbUnreachable(err)) {
      console.warn(`[assignments] database problem: ${dbProblem(err)}`);
      throw sectionErrors.dbUnavailable();
    }
    throw err;
  }
}

async function ownSection(teacherId: string, sectionId: string) {
  const section = await prisma.section.findFirst({ where: { id: sectionId, teacherId }, select: { id: true, grade: true } });
  if (!section) throw sectionErrors.sectionNotFound();
  return section;
}

/** The section's assignments, newest first. Packs of archived lessons are left out. */
export function listAssignments(teacherId: string, sectionId: string): Promise<AssignmentView[]> {
  return db(async () => {
    await ownSection(teacherId, sectionId);
    const rows = await prisma.assignment.findMany({
      where: { sectionId, lesson: { archivedAt: null } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    return rows.map(view);
  });
}

/**
 * Gives the lesson to the section, or updates the pack if it was given before.
 * The lesson must be approved (409 LESSON_NOT_READY) and every game must have
 * enough approved questions (409 GAME_NOT_READY). It only goes to a section of the
 * grade it was made for (409 WRONG_GRADE; very old lessons with no grade can go anywhere,
 * and a pack given before this rule can still be changed).
 * A section with no Students yet can still get it.
 */
export function saveAssignment(
  teacherId: string,
  sectionId: string,
  lessonId: string,
  pack: { name: string; games: GameId[]; dueDate: Date | null },
): Promise<AssignmentView> {
  return db(async () => {
    const section = await ownSection(teacherId, sectionId);
    // An archived lesson can't be given or changed: restore it first.
    const lesson = await prisma.lesson.findFirst({
      where: { id: lessonId, ownerId: teacherId, archivedAt: null },
      select: { status: true, grade: true },
    });
    if (!lesson) throw lessonErrors.lessonNotFound();
    if (lesson.status !== "approved") throw assignmentErrors.lessonNotReady();
    if (lesson.grade !== null && lesson.grade !== section.grade) {
      // A pack given before this rule can still be changed (due date, games); only new ones are stopped.
      const given = await prisma.assignment.findUnique({ where: { lessonId_sectionId: { lessonId, sectionId } }, select: { id: true } });
      if (!given) throw assignmentErrors.wrongGrade(lesson.grade);
    }

    // A game the Admin turned off can't be added (one already in the pack may stay; Students don't see it).
    const off = await offGames();
    if (pack.games.some((g) => off.has(g))) {
      const before = await prisma.assignment.findUnique({ where: { lessonId_sectionId: { lessonId, sectionId } }, select: { games: true } });
      const added = pack.games.find((g) => off.has(g) && !before?.games.includes(g));
      if (added) throw assignmentErrors.gameOff(added);
    }

    const counts = await prisma.question.groupBy({
      by: ["type"],
      where: { lessonId, status: "approved" },
      _count: { _all: true },
    });
    // Counted by each game's card type: Quiz Show and Tumbang Lata share the multiple-choice cards.
    const approved = cardsPerGame([]);
    for (const c of counts) for (const g of pack.games) if (CARD_TYPE_FOR_GAME[g] === c.type) approved[g] += c._count._all;
    const short = pack.games.find((g) => approved[g] < MIN_CARDS[g]);
    if (short) throw assignmentErrors.gameNotReady(short);

    const row = await prisma.assignment.upsert({
      where: { lessonId_sectionId: { lessonId, sectionId } },
      create: { lessonId, sectionId, ...pack },
      update: pack,
    });
    return view(row);
  });
}
