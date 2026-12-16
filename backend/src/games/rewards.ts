// XP, stars and levels for a finished round. Pure functions: no database.
// The backend works these out when a round is saved; the browser never sends them.
import type { GameId } from "../content/questionCard";

/** Cards in one round of each game. Must match GAMES (roundSize) in frontend/src/games/session.ts. */
export const ROUND_SIZE: Record<GameId, number> = {
  "quiz-show": 8,
  "match-up": 8, // Pamingwit (was 5 for the old Match Up screen)
  "fill-blank": 8,
  "tumbang-lata": 8,
  jeepney: 8,
  talon: 8,
  habulan: 8,
  basaan: 8,
  sipa: 8,
  flappy: 8,
};

/** 5 XP per right answer (2 if the buddy helped) + 10 for finishing. Same as frontend xpFor. */
export const xpFor = (right: number, helpedRight = 0) => (right - helpedRight) * 5 + helpedRight * 2 + 10;

/**
 * The round's stars as shown on Results, on the DepEd descriptor cut-offs (DO 15, s. 2026):
 * 1 star at 75% (Connecting, the minimum standard), 2 at 80% (Benchmarking), 3 at 90%
 * (Advancing); under 75% no star. Helped right answers count as right here. Same as frontend starsFor.
 */
export function starsFor(right: number, total: number): 0 | 1 | 2 | 3 {
  const share = total > 0 ? right / total : 0;
  return share >= 0.9 ? 3 : share >= 0.8 ? 2 : share >= 0.75 ? 1 : 0;
}

/**
 * Stars actually added to the Student's total (new rule, group to confirm): only
 * what beats their best earlier round of the same game and lesson. 2★ → +2, then
 * 2★ → +0, then 3★ → +1. Replaying can't farm stars.
 */
export const starsEarned = (roundStars: number, bestStarsBefore: number) => Math.max(0, roundStars - bestStarsBefore);

export const XP_PER_LEVEL = 300;

/** Level 1 at 0 XP, level 2 at 300 XP, and so on. */
export function levelFromXp(xp: number) {
  return { level: 1 + Math.floor(xp / XP_PER_LEVEL), xpIntoLevel: xp % XP_PER_LEVEL, xpGoal: XP_PER_LEVEL };
}

/**
 * The most XP a mission can give (the Lobby's "Up to +85 XP"): for each mission
 * game, a perfect unhelped round of min(ROUND_SIZE, approved cards) cards.
 */
export function missionMaxXp(games: readonly { game: GameId; cards: number }[]): number {
  return games.reduce((sum, { game, cards }) => sum + xpFor(Math.min(ROUND_SIZE[game], cards)), 0);
}

/**
 * Stars the Student can spend: game stars + Prize Wheel stars − what they spent.
 * The Prize Wheel was removed (2026-12-14): no new wheel stars, but the ones
 * Students already won stay theirs to spend.
 */
export const starsLeft = (s: { stars: number; wheelStars: number; starsSpent: number }) =>
  Math.max(0, s.stars + s.wheelStars - s.starsSpent);
