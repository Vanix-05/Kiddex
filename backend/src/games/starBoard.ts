// The Star Students board (revision step 6): a weekly whole-class XP leaderboard.
// Pure functions: no database. Rule-based, not AI.
//
// Research behind the rules (see the Master Brief):
//   - ranked by XP (effort), not score: leaderboards raise how much people do, not
//     intrinsic motivation or quality (Mekler et al., 2017);
//   - only the top 10 ranks are public, each Student sees their own rank privately, and
//     Students with 0 XP are not ranked: bottom-ranked students on a full public board
//     felt upset and stressed (Bai & Hew, 2025; Christy & Fox, 2014);
//   - a new board every Monday (fresh start effect, Dai, Milkman & Riis, 2014);
//   - ribbons only, no stars or XP prizes (Hanus & Fox, 2015).
// OUR OWN choices (no study gives these numbers): the top 10 cut-off, Monday 12:00 AM
// Philippine time, and the Most improved rule below.

const PH_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

/** Ranks shown to everyone on the Students' board. */
export const PUBLIC_RANKS = 10;
/** Places that win a Top ribbon each week. */
export const TOP_RIBBONS = 3;

/** Monday 12:00 AM (Philippine time) of the week `now` is in, as a moment. */
export function weekStart(now: Date): Date {
  const ph = new Date(now.getTime() + PH_OFFSET_MS);
  const sinceMonday = (ph.getUTCDay() + 6) % 7; // Monday 0 … Sunday 6
  const mondayPh = Date.UTC(ph.getUTCFullYear(), ph.getUTCMonth(), ph.getUTCDate()) - sinceMonday * DAY_MS;
  return new Date(mondayPh - PH_OFFSET_MS);
}

/** The Monday `weeks` weeks before (negative) or after the week of `start`. */
export const addWeeks = (start: Date, weeks: number) => new Date(start.getTime() + weeks * WEEK_MS);

/** The Philippine days a week covers: { from: "2026-12-14", to: "2026-12-20" }. */
export function weekDays(start: Date) {
  const day = (ms: number) => new Date(ms + PH_OFFSET_MS).toISOString().slice(0, 10);
  return { from: day(start.getTime()), to: day(start.getTime() + 6 * DAY_MS) };
}

/** Which week (its Monday, as ms) a moment falls in. */
export const weekKey = (when: Date) => weekStart(when).getTime();

export interface Ranked<T> {
  rank: number;
  row: T;
}

/**
 * Rows with XP above 0, most XP first, with "1, 2, 2, 4" ranks (a tie shares a rank).
 * Same XP: the tie keeps the given order (callers pass School ID order).
 */
export function rankByXp<T extends { xp: number }>(rows: readonly T[]): Ranked<T>[] {
  const played = rows.filter((r) => r.xp > 0).sort((a, b) => b.xp - a.xp);
  const out: Ranked<T>[] = [];
  played.forEach((row, i) => {
    const rank = i > 0 && played[i - 1].xp === row.xp ? out[i - 1].rank : i + 1;
    out.push({ rank, row });
  });
  return out;
}

/**
 * XP more to get into the public top 10: 1 more than the XP at rank 10.
 * null = already in the top 10, or fewer than 10 Students have played (any XP is enough).
 */
export function xpToTop(ranked: readonly Ranked<{ xp: number }>[], myXp: number): number | null {
  const tenth = ranked.filter((r) => r.rank <= PUBLIC_RANKS);
  if (tenth.length < PUBLIC_RANKS) return myXp > 0 ? null : 1;
  const last = tenth[tenth.length - 1].row.xp;
  return myXp >= last ? null : last - myXp + 1;
}

export interface WeekRibbons {
  /** The Top ribbons: rank 1 to 3 (ties share, so there can be more than 3). */
  top: { id: string; place: number }[];
  /** Most improved: the biggest rise in XP over the Student's own week before (ties share). */
  improved: string[];
}

/**
 * The ribbons of one finished week. `xp` = each Student's XP that week, `before` = the
 * week before. Most improved (our own rule): XP this week minus the week before, above 0,
 * the biggest rise; a Top ribbon winner can't also get it, so it goes to someone else.
 */
export function weekRibbons(xp: ReadonlyMap<string, number>, before: ReadonlyMap<string, number>): WeekRibbons {
  const ranked = rankByXp([...xp].map(([id, n]) => ({ id, xp: n })));
  const top = ranked.filter((r) => r.rank <= TOP_RIBBONS).map((r) => ({ id: r.row.id, place: r.rank }));
  const topIds = new Set(top.map((t) => t.id));
  let best = 0;
  let improved: string[] = [];
  for (const [id, n] of xp) {
    if (topIds.has(id)) continue;
    const rise = n - (before.get(id) ?? 0);
    if (rise <= 0) continue;
    if (rise > best) [best, improved] = [rise, [id]];
    else if (rise === best) improved.push(id);
  }
  return { top, improved };
}

/** XP per Student per week: Monday (ms) → Student id → XP. */
export function xpByWeek(rounds: readonly { studentId: string; xp: number; createdAt: Date }[]) {
  const weeks = new Map<number, Map<string, number>>();
  for (const r of rounds) {
    const key = weekKey(r.createdAt);
    const week = weeks.get(key) ?? new Map<string, number>();
    week.set(r.studentId, (week.get(r.studentId) ?? 0) + r.xp);
    weeks.set(key, week);
  }
  return weeks;
}

/**
 * Every ribbon each Student has won, over all FINISHED weeks before `thisWeek`
 * (the running week gives none yet). Worked out from the saved rounds each time.
 */
export function ribbonCounts(weeks: ReadonlyMap<number, ReadonlyMap<string, number>>, thisWeek: Date): Map<string, number> {
  const counts = new Map<string, number>();
  const add = (id: string) => counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const [key, xp] of weeks) {
    if (key >= thisWeek.getTime()) continue;
    const ribbons = weekRibbons(xp, weeks.get(key - WEEK_MS) ?? new Map());
    ribbons.top.forEach((t) => add(t.id));
    ribbons.improved.forEach(add);
  }
  return counts;
}
