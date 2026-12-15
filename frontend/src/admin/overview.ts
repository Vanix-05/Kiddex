// Small rules for the Admin's School overview tab (SchoolOverview.tsx). No React.
import type { OverviewBands, OverviewSection } from './adminApi'

export type BandKey = keyof OverviewBands

/** DepEd levels in order (DO 15, s. 2026), then Just started. */
export const BANDS: { key: BandKey; word: string }[] = [
  { key: 'emerging', word: 'Emerging' },
  { key: 'developing', word: 'Developing' },
  { key: 'connecting', word: 'Connecting' },
  { key: 'benchmarking', word: 'Benchmarking' },
  { key: 'advancing', word: 'Advancing' },
  { key: 'justStarted', word: 'Just started' },
]

/** The DepEd band of a mastery %, same cut-offs as the backend (src/games/mastery.ts). */
export function bandOf(percent: number): Exclude<BandKey, 'justStarted'> {
  if (percent < 65) return 'emerging'
  if (percent < 75) return 'developing'
  if (percent < 80) return 'connecting'
  if (percent < 90) return 'benchmarking'
  return 'advancing'
}

export const bandWord = (key: BandKey) => BANDS.find((b) => b.key === key)!.word

/** "Grade 5 – Rizal" */
export const sectionLabel = (s: { grade: number; name: string }) => `Grade ${s.grade} – ${s.name}`

/** The 3 sections with the most Students who need help (at least 1; hidden ones never). */
export function mostHelp(sections: readonly OverviewSection[], count = 3): OverviewSection[] {
  return sections
    .filter((s) => (s.needHelp ?? 0) > 0)
    .sort((a, b) => b.needHelp! - a.needHelp! || a.grade - b.grade || a.name.localeCompare(b.name))
    .slice(0, count)
}

export type SortKey = 'needHelp' | 'mastery' | 'active' | 'section'

/**
 * The table order. needHelp: most first. mastery and active (as a share of the
 * section): lowest first, so the sections to look at come first. section: grade,
 * then name. "Not enough data yet" always goes last for needHelp and mastery.
 */
export function sortSections(sections: readonly OverviewSection[], key: SortKey): OverviewSection[] {
  const byName = (a: OverviewSection, b: OverviewSection) => a.grade - b.grade || a.name.localeCompare(b.name)
  const nullsLast = (a: number | null, b: number | null, diff: (x: number, y: number) => number) =>
    a === null || b === null ? (a === b ? 0 : a === null ? 1 : -1) : diff(a, b)
  const share = (s: OverviewSection) => (s.students ? s.activeThisWeek / s.students : 0)
  return [...sections].sort((a, b) => {
    if (key === 'needHelp') return nullsLast(a.needHelp, b.needHelp, (x, y) => y - x) || byName(a, b)
    if (key === 'mastery') return nullsLast(a.mastery, b.mastery, (x, y) => x - y) || byName(a, b)
    if (key === 'active') return share(a) - share(b) || byName(a, b)
    return byName(a, b)
  })
}

/** "+312 from last week", "−40 from last week", "Same as last week" */
export function roundsChange(thisWeek: number, lastWeek: number): string {
  const diff = thisWeek - lastWeek
  if (diff === 0) return 'Same as last week'
  return `${diff > 0 ? '+' : '−'}${Math.abs(diff).toLocaleString()} from last week`
}

/** "This week: Mon Dec 14 – Sun Dec 20" */
export function weekText(from: string, to: string): string {
  const day = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).replace(',', '')
  return `This week: ${day(from)} – ${day(to)}`
}

/** Active this week as a whole percent of the section (0 when it has no Students). */
export const activePercent = (s: { activeThisWeek: number; students: number }) =>
  s.students ? Math.round((s.activeThisWeek / s.students) * 100) : 0
