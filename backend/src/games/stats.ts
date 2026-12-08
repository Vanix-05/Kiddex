// My Room's Stats: the 15 stickers and the streak numbers. Pure functions: no database.
// The facts come from the Student's saved rounds (src/store/statsStore.ts).
// The sticker ids must match frontend/src/screens/Lobby/stats/stickers.ts
// (`npm run test-stats` checks it).
import type { CardGameId } from "../content/questionCard";

/** The 15 stickers, in the order the Stats page shows them (5 groups of 3). */
export const STICKER_IDS = [
  // Playing
  "first-game",
  "tried-them-all",
  "games-25",
  // Streaks
  "streak-3",
  "streak-7",
  "streak-14",
  // Right answers
  "right-50",
  "right-250",
  "right-1000",
  // Stars
  "first-3-stars",
  "stars-250",
  "stars-everywhere",
  // Smart moves
  "on-my-own",
  "perfect-round",
  "topic-master",
] as const;

export type StickerId = (typeof STICKER_IDS)[number];

/** What the sticker rules look at. Every number is the Student's own. */
export interface StickerFacts {
  /** Finished rounds saved. */
  rounds: number;
  /** Right answers in all those rounds (Buddy Help ones count, like on Results). */
  rightAnswers: number;
  /** Games with at least one finished round. */
  gamesPlayed: readonly string[];
  /** Games with at least one 3-star round. */
  gamesWithThreeStars: readonly string[];
  /** Rounds finished without Buddy Help. */
  roundsWithoutHelp: number;
  /** Rounds with every answer right and no Buddy Help. */
  perfectRounds: number;
  /** The Student's star total (the number on the HUD). */
  stars: number;
  /** The longest run of days in a row with a round. */
  bestStreak: number;
  /** Topics the Student has reached Hard in. */
  hardTopics: number;
}

/**
 * "Tried them all" (hint: "Play all 3 games") means the 3 card-making games. Tumbang
 * Lata is not needed for it, so the sticker is no harder to earn than before.
 */
const STICKER_GAMES: readonly CardGameId[] = ["quiz-show", "match-up", "fill-blank"];
const playedAll = (games: readonly string[]) => STICKER_GAMES.every((g) => games.includes(g));

/** When each sticker is earned. */
export const STICKER_RULES: Record<StickerId, (f: StickerFacts) => boolean> = {
  "first-game": (f) => f.rounds >= 1,
  "tried-them-all": (f) => playedAll(f.gamesPlayed),
  "games-25": (f) => f.rounds >= 25,
  "streak-3": (f) => f.bestStreak >= 3,
  "streak-7": (f) => f.bestStreak >= 7,
  "streak-14": (f) => f.bestStreak >= 14,
  "right-50": (f) => f.rightAnswers >= 50,
  "right-250": (f) => f.rightAnswers >= 250,
  "right-1000": (f) => f.rightAnswers >= 1000,
  "first-3-stars": (f) => f.gamesWithThreeStars.length >= 1,
  "stars-250": (f) => f.stars >= 250,
  "stars-everywhere": (f) => playedAll(f.gamesWithThreeStars),
  "on-my-own": (f) => f.roundsWithoutHelp >= 1,
  "perfect-round": (f) => f.perfectRounds >= 1,
  "topic-master": (f) => f.hardTopics >= 1,
};

/** The stickers the facts earn, in page order. */
export const earnedStickers = (f: StickerFacts): StickerId[] => STICKER_IDS.filter((id) => STICKER_RULES[id](f));

/**
 * Once earned, a sticker is kept: the saved ones plus the newly earned ones, in page
 * order. (A Teacher deleting a lesson removes its rounds, but never a sticker.)
 * Unknown saved ids are dropped.
 */
export function keptStickers(saved: readonly string[], earned: readonly StickerId[]): StickerId[] {
  return STICKER_IDS.filter((id) => saved.includes(id) || earned.includes(id));
}

const DAY_MS = 24 * 60 * 60 * 1000;
const dayNumber = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / DAY_MS);

/** The longest run of calendar days in a row ("2026-11-23", …), in any order, repeats allowed. */
export function longestStreak(days: readonly string[]): number {
  const sorted = [...new Set(days)].map(dayNumber).sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  for (let i = 0; i < sorted.length; i++) {
    run = i > 0 && sorted[i] === sorted[i - 1]! + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}
