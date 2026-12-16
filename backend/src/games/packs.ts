// Which games of a review pack can be played, and when the pack is done. Used by the
// Student's games (gameStore.ts) and the Teacher's reports (reportStore.ts), so
// "playable" and "done" mean exactly the same for both.
// Pure functions: no database.
import { cardsPerGame, GAME_IDS, MIN_CARDS, type CardType, type GameId } from "../content/questionCard";
import { dueDateText } from "../sections/dueDate";
import { phDay } from "./streak";

/** The playable games in their usual order (Tumbang Lata plays the Quiz Show cards). */
export const GAMES = GAME_IDS;

/** Approved cards per game, from the lesson's approved questions (counted by each game's card type). */
export const cardCounts = (questions: readonly { type: CardType }[]): Record<GameId, number> => cardsPerGame(questions);

/**
 * The pack's assigned games in the usual order, each playable when it has MIN_CARDS cards.
 * A game the Admin turned off (`off`, src/games/gameSwitches.ts) is left out, so the pack
 * is done without it.
 */
export function packGames(assigned: readonly string[], counts: Record<GameId, number>, off: ReadonlySet<string> = NONE) {
  return GAMES.filter((g) => assigned.includes(g) && !off.has(g)).map((id) => ({ id, playable: counts[id] >= MIN_CARDS[id] }));
}

const NONE: ReadonlySet<string> = new Set()

/** Only the playable ones (games the Admin turned off left out). */
export const playableGames = (assigned: readonly string[], counts: Record<GameId, number>, off: ReadonlySet<string> = NONE): GameId[] =>
  packGames(assigned, counts, off)
    .filter((g) => g.playable)
    .map((g) => g.id);

/**
 * A pack is done when every playable game has a round with countsForMission.
 * A pack with no playable game is never done (it can't be played).
 */
export const packDone = (playable: readonly GameId[], isDone: (game: GameId) => boolean) =>
  playable.length > 0 && playable.every(isDone);

/**
 * Was a pack done on time? `doneTime` is when it was done (the newest endedAt among
 * its counting rounds). On time = done on or before the due day (Philippine calendar);
 * a pack with no due date is always on time. Worked out whenever it is read, never
 * saved: changing the due date re-labels everyone at once.
 */
export const doneOnTime = (doneTime: Date, dueDate: Date | null): boolean =>
  dueDate === null || phDay(doneTime) <= dueDateText(dueDate);

/** One Student and one pack: finished on time, finished late, or not finished yet. */
export type PackStatus = "onTime" | "late" | "notDone";

/** `doneTime` from packDoneTime (null = not done). Same rule as the Progress page (doneOnTime). */
export const packStatus = (doneTime: Date | null, dueDate: Date | null): PackStatus =>
  doneTime === null ? "notDone" : doneOnTime(doneTime, dueDate) ? "onTime" : "late";

/**
 * The order on the Teacher's Student page, so what's missing comes first: not done
 * ones by due date (past due ones are the earliest, so they come first; no due date
 * last), then done ones, newest finish first. Ties keep the given order.
 */
export function studentPackOrder<T extends { dueDate: Date | null; doneTime: Date | null }>(packs: readonly T[]): T[] {
  const due = (p: T) => p.dueDate?.getTime() ?? Number.POSITIVE_INFINITY;
  const notDone = packs.filter((p) => p.doneTime === null).sort((a, b) => due(a) - due(b));
  const done = packs.filter((p) => p.doneTime !== null).sort((a, b) => b.doneTime!.getTime() - a.doneTime!.getTime());
  return [...notDone, ...done];
}
