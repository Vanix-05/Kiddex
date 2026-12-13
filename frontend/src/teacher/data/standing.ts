// Plain words for mastery, used by the Student page and its printed report.
// Rule-based, the same thresholds as the backend (src/games/mastery.ts).
import type { LevelTopic } from '../api/sectionsApi'

export type Standing = { word: string; tone: 'ok' | 'warn' | 'bad' | 'neutral' }

/** Under this, a Student needs help (DepEd: Emerging). Same as backend HELP_BELOW. */
export const HELP_BELOW = 65

/**
 * The DepEd grading descriptors (DO 15, s. 2026), the same cut-offs as the mastery rule
 * (backend src/games/mastery.ts): Advancing 90+, Benchmarking 80–89 (mastered),
 * Connecting 75–79, Developing 65–74, Emerging under 65 (needs help).
 */
export function standingOf(percent: number | null): Standing {
  if (percent === null) return { word: 'Just started', tone: 'neutral' }
  if (percent < HELP_BELOW) return { word: 'Emerging', tone: 'bad' }
  if (percent < 75) return { word: 'Developing', tone: 'warn' }
  if (percent < 80) return { word: 'Connecting', tone: 'warn' }
  if (percent < 90) return { word: 'Benchmarking', tone: 'ok' }
  return { word: 'Advancing', tone: 'ok' }
}

/** "15 of the last 20 answers right" from a mastery percent (Buddy Help = half, so it's rounded). */
export function recentLine(percent: number | null, answers: number): string {
  if (percent === null) return `${answers} of 8 answers so far: too early to tell`
  const n = Math.min(answers, 20)
  return `${Math.round((percent / 100) * n)} of the last ${n} answers right`
}

/** A percent in plain words: "Most", "About half", ... */
export function roughly(percent: number): string {
  if (percent >= 90) return 'Almost all'
  if (percent >= 70) return 'Most'
  if (percent >= 60) return 'More than half'
  if (percent >= 45) return 'About half'
  if (percent >= 25) return 'Fewer than half'
  return 'Very few'
}

/** The average round score as "6 of 8", over ALL rounds (rounds have 8 questions; Match Up may have fewer). */
export function averageScore(topics: readonly LevelTopic[]): { right: number; total: number } | null {
  const right = topics.reduce((n, t) => n + t.scores.right, 0)
  const total = topics.reduce((n, t) => n + t.scores.total, 0)
  if (total === 0) return null
  return { right: Math.round((right / total) * 8), total: 8 }
}

/** The lessons in the order a Teacher needs them: Emerging (needs help) first (lowest first), then the newest played. */
export function lessonOrder(topics: readonly LevelTopic[]): LevelTopic[] {
  const last = (t: LevelTopic) => t.rounds[t.rounds.length - 1]?.endedAt ?? ''
  const help = (t: LevelTopic) => (t.mastery.percent !== null && t.mastery.percent < HELP_BELOW ? 0 : 1)
  return [...topics].sort(
    (a, b) => help(a) - help(b) || (help(a) === 0 ? a.mastery.percent! - b.mastery.percent! : 0) || last(b).localeCompare(last(a)),
  )
}
