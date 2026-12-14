import { shortDate } from './reports'

/** "Dec 14–20" (or "Dec 28 – Jan 3"). */
export function boardWeek(week: { from: string; to: string }): string {
  const a = shortDate(week.from)
  const b = shortDate(week.to)
  return a.split(' ')[0] === b.split(' ')[0] ? `${a}–${b.split(' ')[1]}` : `${a} – ${b}`
}
