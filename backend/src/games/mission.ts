// Today's mission: which assignment the Lobby puts first. Pure function: no database.
import type { TemplateId } from "../content/questionCard";
import { dueDateText } from "../sections/dueDate";
import { phDay } from "./streak";

export interface MissionCandidate {
  assignmentId: string;
  dueDate: Date | null;
  /** When the assignment was made (newest wins a tie). */
  createdAt: Date;
  /** Its playable games, in the usual order. */
  games: readonly TemplateId[];
  /** Which of those are done (a round with countsForMission exists). */
  done: readonly TemplateId[];
  /** When the last of its done games was finished, or null. */
  lastDoneAt: Date | null;
}

export interface MissionPick {
  assignmentId: string;
  state: "open" | "complete";
  /** The other open packs, in the order they will come up next ([] when complete). */
  waiting: string[];
}

const isOpen = (a: MissionCandidate) => a.games.some((g) => !a.done.includes(g));

/**
 * - Open = at least one playable game not done.
 * - Open packs not past due (due today or later, or no due date) come first: the
 *   soonest due date wins (no due date goes last); a tie goes to the newest.
 * - Past-due open packs still count, just after those: the oldest due first (a tie
 *   goes to the newest). So one old skipped pack doesn't stay on top forever.
 * - The other open packs come back as `waiting`, in that same order, so the Lobby
 *   can say "1 of 3 missions" and name the next one.
 * - None open: the one whose last game was finished today (Philippine time) shows as
 *   complete. Otherwise no mission (null).
 */
/** The open packs in mission order (the first one is Today's Mission). */
export function missionOrder(assignments: readonly MissionCandidate[], today: string): MissionCandidate[] {
  const due = (a: MissionCandidate) => a.dueDate?.getTime() ?? Number.POSITIVE_INFINITY;
  // Due day before today (Philippine calendar) = past due.
  const pastDue = (a: MissionCandidate) => (a.dueDate ? dueDateText(a.dueDate) < today : false);
  return assignments
    .filter(isOpen)
    .sort(
      (a, b) =>
        Number(pastDue(a)) - Number(pastDue(b)) || due(a) - due(b) || b.createdAt.getTime() - a.createdAt.getTime(),
    );
}

export function pickMission(assignments: readonly MissionCandidate[], today: string): MissionPick | null {
  const [first, ...rest] = missionOrder(assignments, today);
  if (first) return { assignmentId: first.assignmentId, state: "open", waiting: rest.map((a) => a.assignmentId) };
  const finishedToday = assignments
    .filter((a) => a.games.length > 0 && a.lastDoneAt && phDay(a.lastDoneAt) === today)
    .sort((a, b) => b.lastDoneAt!.getTime() - a.lastDoneAt!.getTime());
  return finishedToday[0] ? { assignmentId: finishedToday[0].assignmentId, state: "complete", waiting: [] } : null;
}
