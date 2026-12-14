import type { AdminLogRow } from './adminApi'

/** "Today · Monday, Dec 14", "Yesterday · Sunday, Dec 13", or "Friday, Dec 11" (this computer's time). */
export function dayLabel(iso: string, now = new Date()): string {
  const at = new Date(iso)
  const name = at.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((start(now) - start(at)) / 86_400_000)
  return days === 0 ? `Today · ${name}` : days === 1 ? `Yesterday · ${name}` : name
}

/** "9:05 PM". */
export const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

/** The rows (newest first) in day groups, keeping their order. */
export function groupByDay(rows: AdminLogRow[], now = new Date()): { day: string; rows: AdminLogRow[] }[] {
  const groups: { day: string; rows: AdminLogRow[] }[] = []
  for (const row of rows) {
    const day = dayLabel(row.createdAt, now)
    const last = groups[groups.length - 1]
    if (last?.day === day) last.rows.push(row)
    else groups.push({ day, rows: [row] })
  }
  return groups
}
