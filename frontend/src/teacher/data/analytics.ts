// Learning analytics on the Progress page and the Student page (revision step 5):
// pure helpers for the charts. The numbers come from the backend (rule-based).
import type { BandCounts, ProgressStudent, SectionProgress } from '../api/sectionsApi'
import { HELP_BELOW } from './standing'
import { shortDate } from './reports'

/** The DepEd bands, weakest first, then "Just started". The words match the Student page. */
export const BANDS: readonly { key: keyof BandCounts; word: string; short: string }[] = [
  { key: 'emerging', word: 'Emerging', short: 'Em' },
  { key: 'developing', word: 'Developing', short: 'De' },
  { key: 'connecting', word: 'Connecting', short: 'Co' },
  { key: 'benchmarking', word: 'Benchmarking', short: 'Be' },
  { key: 'advancing', word: 'Advancing', short: 'Ad' },
  { key: 'justStarted', word: 'Just started', short: 'JS' },
]

export const bandTotal = (b: BandCounts) => BANDS.reduce((n, x) => n + b[x.key], 0)

export type DailyDay = SectionProgress['daily'][number]

/** The daily chart's days split into weeks (a new week at each Monday). */
export function weeksOf(daily: readonly DailyDay[]): DailyDay[][] {
  const weeks: DailyDay[][] = []
  for (const d of daily) {
    if (d.weekday === 'Mon' || weeks.length === 0) weeks.push([d])
    else weeks[weeks.length - 1].push(d)
  }
  return weeks
}

/** The top of the y axis: every registered Student, or the most rounds rounded up to a tidy even number. */
export function chartTop(metric: 'students' | 'rounds', daily: readonly DailyDay[], registered: number): number {
  if (metric === 'students') return Math.max(registered, 1)
  const most = Math.max(0, ...daily.map((d) => d.rounds ?? 0))
  if (most <= 10) return 10
  const step = most <= 50 ? 10 : most <= 200 ? 20 : 50
  return Math.ceil(most / step) * step
}

/** "This week" or "Week of Nov 17" under each week of the chart. */
export const weekName = (week: readonly DailyDay[], isLast: boolean) => (isLast ? 'This week' : `Week of ${shortDate(week[0].day)}`)

/** The class's weakest competency: the first one with a percent (the list is weakest first). */
export const classWeakest = (p: SectionProgress) => p.topics.find((t) => t.percent !== null)

/** Emerging = a weakest competency under 65%. */
export const isEmerging = (s: ProgressStudent) => s.weakest !== null && s.weakest.percent < HELP_BELOW

/** All review packs together: on time, late and not yet, out of every Student × pack. */
export function completion(p: SectionProgress) {
  const total = p.packs.length * p.registered
  const done = p.packs.reduce((n, k) => n + k.done, 0)
  const late = p.packs.reduce((n, k) => n + (k.late ?? 0), 0)
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0)
  const donePct = pct(done)
  const latePct = pct(late)
  return { total, donePct, onTimePct: donePct - latePct, latePct, notYetPct: 100 - donePct }
}

/** "Nov 17 – Dec 12, 2026": the chart's first day to its last day. */
export function periodLabel(daily: readonly DailyDay[]): string {
  if (daily.length === 0) return ''
  const last = daily[daily.length - 1].day
  return `${shortDate(daily[0].day)} – ${shortDate(last)}, ${last.slice(0, 4)}`
}

export type TrendPoint = { day: string; percent: number }

/**
 * The mastery line's geometry in a W × H box: x spreads the points evenly, y runs from
 * the bottom of the scale (40, or lower when a point is lower) to 100.
 */
export function trendScale(points: readonly TrendPoint[], box: { w: number; h: number; left: number; right: number; top: number; bottom: number }) {
  const low = Math.min(40, ...points.map((p) => Math.floor(p.percent / 10) * 10))
  const x = (i: number) => box.left + (points.length <= 1 ? 0 : (i * (box.w - box.left - box.right)) / (points.length - 1))
  const y = (v: number) => box.top + ((100 - v) / (100 - low)) * (box.h - box.top - box.bottom)
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.percent).toFixed(1)}`).join(' ')
  return { low, x, y, path }
}

/** "Nov 3" under each week of the Student's rounds chart; the last one is "This week". */
export const trendWeekName = (from: string, isLast: boolean) => (isLast ? 'This week' : shortDate(from))
