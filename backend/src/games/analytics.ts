// Learning analytics for the Teacher (revision step 5, panel points 6 and 9): who played
// each day, how many Students are in each DepEd band per competency, each Student's
// weakest competency, who has been away, and a Student's week-by-week trend.
// Rule-based and worked out from the saved rounds every time; nothing extra is saved.
// Engagement here = behavioral engagement (Fredricks, Blumenfeld & Paris, 2004): playing,
// rounds, finishing packs. Pure functions: no database.
import { topicKeyOf } from "./levelPath";
import { bandOf, overallMastery, topicMastery, type Band, type MasteryAnswer, type TopicMastery } from "./mastery";
import { phDay, phWeekDays } from "./streak";
import { weakestFirst, type StudentSkill } from "./skills";

// Our own choices (not from a study): change them here.
export const ACTIVITY_WEEKS = 4; // the "Each day" chart: this week and the 3 before
export const AWAY_DAYS = 7; // "Away 7+ days": no round in the last 7 Philippine days
export const TREND_WEEKS = 6; // the Student page: rounds played in the last 6 weeks
export const TREND_POINTS = 20; // the Student page: mastery after each of the last 20 rounds

const DAY_MS = 86_400_000;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** "2026-12-14" plus `days` days (can be negative). */
export const addDays = (day: string, days: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/** The Philippine day a round counts for: when the server saved it (createdAt), like the streak. */
const dayOf = (r: { createdAt: Date }) => phDay(r.createdAt);

export interface ActivityDay {
  day: string;
  weekday: string;
  /** Different Students who finished a round that day; null for a day still to come. */
  students: number | null;
  rounds: number | null;
}

/**
 * The "Each day" chart: Monday to Friday of this week and the ACTIVITY_WEEKS - 1 weeks
 * before, oldest first. Saturday and Sunday only show on a day someone played (like
 * the week's study days). Days after today: null.
 */
export function dailyActivity(rounds: readonly { studentId: string; createdAt: Date }[], now: Date): ActivityDay[] {
  const today = phDay(now);
  const perDay = new Map<string, { students: Set<string>; rounds: number }>();
  for (const r of rounds) {
    const day = dayOf(r);
    const entry = perDay.get(day) ?? { students: new Set<string>(), rounds: 0 };
    entry.students.add(r.studentId);
    entry.rounds++;
    perDay.set(day, entry);
  }
  const thisMonday = phWeekDays(now)[0]!;
  const days: ActivityDay[] = [];
  for (let w = ACTIVITY_WEEKS - 1; w >= 0; w--) {
    const monday = addDays(thisMonday, -7 * w);
    for (let i = 0; i < 7; i++) {
      const day = addDays(monday, i);
      const entry = perDay.get(day);
      if (i >= 5 && !entry) continue;
      const future = day > today;
      days.push({
        day,
        weekday: WEEKDAYS[i]!,
        students: future ? null : (entry?.students.size ?? 0),
        rounds: future ? null : (entry?.rounds ?? 0),
      });
    }
  }
  return days;
}

export type BandCounts = Record<Band | "justStarted", number>;

/** How many Students are in each DepEd band; null percent (fewer than 8 answers) = justStarted. */
export function bandCounts(percents: readonly (number | null)[]): BandCounts {
  const counts: BandCounts = { emerging: 0, developing: 0, connecting: 0, benchmarking: 0, advancing: 0, justStarted: 0 };
  for (const p of percents) counts[p === null ? "justStarted" : bandOf(p)]++;
  return counts;
}

export interface WeakestCompetency {
  /** "Q2 · #12" or the English code; null for a topic (questions without a competency). */
  label: string | null;
  text: string;
  percent: number;
}

/**
 * A Student's weakest spot, for "Each Student": the DepEd competency (8+ answers) with the
 * lowest percent, else the topic with the lowest percent, else null (just started).
 * Unlike weakestSpot (Needs help), it is shown for every Student, not only under 65%.
 */
export function weakestCompetency(
  topics: readonly { topic: string; mastery: TopicMastery }[],
  skills: readonly StudentSkill[],
): WeakestCompetency | null {
  const skill = [...skills].filter((k) => k.mastery.percent !== null).sort(weakestFirst)[0];
  if (skill) return { label: skill.label, text: skill.text, percent: skill.mastery.percent! };
  const topic = topics.filter((t) => t.mastery.percent !== null).sort((a, b) => a.mastery.percent! - b.mastery.percent!)[0];
  return topic ? { label: null, text: topic.topic, percent: topic.mastery.percent! } : null;
}

/** True when the Student finished no round in the last AWAY_DAYS Philippine days (today included). */
export function isAway(rounds: readonly { createdAt: Date }[], now: Date): boolean {
  const since = addDays(phDay(now), -(AWAY_DAYS - 1));
  return !rounds.some((r) => dayOf(r) >= since);
}

/** Rounds played in each of the last TREND_WEEKS weeks (Monday to Sunday), oldest first. */
export function weeklyRounds(rounds: readonly { createdAt: Date }[], now: Date): { from: string; rounds: number }[] {
  const thisMonday = phWeekDays(now)[0]!;
  return Array.from({ length: TREND_WEEKS }, (_, i) => {
    const from = addDays(thisMonday, -7 * (TREND_WEEKS - 1 - i));
    const to = addDays(from, 6);
    return { from, rounds: rounds.filter((r) => dayOf(r) >= from && dayOf(r) <= to).length };
  });
}

/** A round as the trend needs it. */
export interface TrendRound {
  topic: string;
  endedAt: Date;
  /** Highest position first. */
  answers: readonly MasteryAnswer[];
}

/**
 * The Student's overall mastery (the average of their topics, the same rule as the
 * Student page) right after each round, for the last TREND_POINTS rounds, oldest
 * first. A round before any topic has 8 answers gives no point. `rounds` must be
 * newest first (as loadRounds gives them).
 */
export function masteryTrend(rounds: readonly TrendRound[]): { day: string; percent: number }[] {
  const oldestFirst = [...rounds].reverse();
  const points: { day: string; percent: number }[] = [];
  const start = Math.max(0, oldestFirst.length - TREND_POINTS);
  for (let i = start; i < oldestFirst.length; i++) {
    // Every answer up to this round, newest first per topic.
    const byTopic = new Map<string, MasteryAnswer[]>();
    for (let j = i; j >= 0; j--) {
      const r = oldestFirst[j]!;
      const key = topicKeyOf(r.topic);
      const list = byTopic.get(key) ?? [];
      list.push(...r.answers);
      byTopic.set(key, list);
    }
    const percent = overallMastery([...byTopic.values()].map((a) => topicMastery(a)));
    if (percent !== null) points.push({ day: phDay(oldestFirst[i]!.endedAt), percent });
  }
  return points;
}
