// Keep in sync with frontend/src/games/difficulty.ts. Rule-based, not AI.
//
// The KIDDEX difficulty engine (revision step 3, research-based):
//   Levels are Bloom's revised taxonomy (Anderson & Krathwohl, 2001), shown to the Teacher as
//   Remember (easy), Understand (medium) and Apply (hard). The database keeps easy/medium/hard.
//   During a round (Quiz Show, Fill the Blank, Tumbang Lata):
//     - 3 right in a row → one level up ("N consecutive correct", Kelly, Wang, Thompson & Heffernan, 2015)
//     - 2 wrong in a row → one level down (contingent scaffolding, Wood, Bruner & Ross, 1976)
//     - after a move the count starts again.
//   The next round starts from the Student's mastery in the topic (src/games/mastery.ts):
//     under 75% (or not enough answers yet) → easy, 75–89% → medium, 90% and up → hard.
//     (DepEd DO 15, s. 2026 bands: 75 = Connecting, 80 = Benchmarking, 90 = Advancing.)
//   Easy never goes lower and hard never higher: the change is then "keep".
//   An answer the buddy helped with (Buddy Help) counts as NOT right.
// decideAfterFour (the old rule: every 4 answers) is kept only to show rounds saved before
// this rule to the Teacher (src/games/levelPath.ts).
// Pure functions: no database.

export type Level = "easy" | "medium" | "hard";
export type Change = "up" | "down" | "keep";

export const LEVELS: readonly Level[] = ["easy", "medium", "hard"];
export const START_LEVEL: Level = "easy";

/** Right answers in a row that move a Student one level up during a round. */
export const RIGHT_IN_A_ROW = 3;
/** Not-right answers in a row that move a Student one level down during a round. */
export const WRONG_IN_A_ROW = 2;
/** Mastery (%) at which the next round starts on medium, and on hard. */
export const MEDIUM_FROM = 75;
export const HARD_FROM = 90;

export interface Decision {
  level: Level;
  change: Change;
  reason: string;
}

/** One level up or down, staying inside easy..hard. */
export function stepLevel(level: Level, change: Change): Level {
  const i = LEVELS.indexOf(level);
  if (change === "up") return LEVELS[Math.min(i + 1, LEVELS.length - 1)]!;
  if (change === "down") return LEVELS[Math.max(i - 1, 0)]!;
  return level;
}

/** A decision; a move past easy or hard becomes "keep". */
function decide(level: Level, wanted: Change, reason: string): Decision {
  const next = stepLevel(level, wanted);
  if (next === level && wanted !== "keep") {
    return {
      level,
      change: "keep",
      reason: `${reason}, already ${level === "hard" ? "the hardest" : "the easiest"} level`,
    };
  }
  return { level: next, change: wanted, reason };
}

/** One answer: right or not, or the record of it (a helped answer counts as not right). */
export type Answer = boolean | { right: boolean; helped?: boolean };

/** Does this answer count as right for the level? */
export const countsAsRight = (a: Answer) => (typeof a === "boolean" ? a : a.right && !a.helped);

/** "3 of 4 right" */
const rightOf = (answers: readonly Answer[]) => `${answers.filter(countsAsRight).length} of ${answers.length} right`;

/** One stretch of a round between level moves, e.g. answers 1–3: 3 right in a row → up. */
export interface Move<A extends Answer = Answer> {
  /** 1-based, e.g. 1 and 3 for "Answers 1–3". */
  from: number;
  to: number;
  answers: A[];
  levelBefore: Level;
  levelAfter: Level;
  change: Change;
  /** false for the answers after the last move (no streak finished): no decision was made. */
  decided: boolean;
  /** "3 right in a row", "2 wrong in a row" (+ ", already the hardest level"), or "" when not decided. */
  reason: string;
}

/**
 * The level moves of a round, from its answers in the order played, starting at
 * `startLevel`: 3 right in a row → up, 2 not right in a row → down, then the count starts again.
 */
export function streakMoves<A extends Answer>(answers: readonly A[], startLevel: Level): Move<A>[] {
  const moves: Move<A>[] = [];
  let level = startLevel;
  let stretch: A[] = [];
  let from = 1;
  let rights = 0;
  let wrongs = 0;
  answers.forEach((a, i) => {
    stretch.push(a);
    if (countsAsRight(a)) {
      rights++;
      wrongs = 0;
    } else {
      wrongs++;
      rights = 0;
    }
    const wanted: Change | null = rights >= RIGHT_IN_A_ROW ? "up" : wrongs >= WRONG_IN_A_ROW ? "down" : null;
    if (wanted) {
      const d = decide(level, wanted, wanted === "up" ? `${RIGHT_IN_A_ROW} right in a row` : `${WRONG_IN_A_ROW} wrong in a row`);
      moves.push({ from, to: i + 1, answers: stretch, levelBefore: level, levelAfter: d.level, change: d.change, decided: true, reason: d.reason });
      level = d.level;
      stretch = [];
      from = i + 2;
      rights = 0;
      wrongs = 0;
    }
  });
  if (stretch.length) {
    moves.push({ from, to: answers.length, answers: stretch, levelBefore: level, levelAfter: level, change: "keep", decided: false, reason: "" });
  }
  return moves;
}

/** The level a round's next cards are at, after these answers (the round's answers so far). */
export function levelDuringRound(answers: readonly Answer[], startLevel: Level): Level {
  const moves = streakMoves(answers, startLevel);
  return moves.length ? moves[moves.length - 1]!.levelAfter : startLevel;
}

/** The start level for a mastery percent: null (not enough answers) or under 75 → easy, 75–89 → medium, 90+ → hard. */
export function levelFromMastery(percent: number | null): Level {
  if (percent === null || percent < MEDIUM_FROM) return "easy";
  return percent < HARD_FROM ? "medium" : "hard";
}

/**
 * The next round's level, from the Student's mastery in the topic AFTER this round.
 * The reason stays the round's score ("7 of 8 right (88%)"); the mastery is saved beside it.
 */
export function decideNextRound(answers: readonly Answer[], startLevel: Level, masteryPercent: number | null): Decision {
  const level = levelFromMastery(masteryPercent);
  const i = LEVELS.indexOf(level);
  const j = LEVELS.indexOf(startLevel);
  const change: Change = i > j ? "up" : i < j ? "down" : "keep";
  if (answers.length === 0) return { level, change, reason: "no answers" };
  const share = answers.filter(countsAsRight).length / answers.length;
  return { level, change, reason: `${rightOf(answers)} (${Math.round(share * 100)}%)` };
}

/** OLD rule (before step 3), only to show old rounds: every 4 answers, 3–4 right up, 0–1 down. */
export function decideAfterFour(lastFour: readonly Answer[], level: Level): Decision {
  const right = lastFour.filter(countsAsRight).length;
  const wanted: Change = right >= 3 ? "up" : right <= 1 ? "down" : "keep";
  return decide(level, wanted, rightOf(lastFour));
}
