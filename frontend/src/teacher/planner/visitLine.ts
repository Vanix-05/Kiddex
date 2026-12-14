import type { AdminVisit } from '../api/authApi'

/** "Mon, Dec 14 · 9:05 PM · 26 min" (and "· 3 visits" when there were more). */
export function visitLine(visit: AdminVisit): string {
  const at = new Date(visit.at)
  const day = at.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  const time = at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  return [day, time, visit.minutes ? `${visit.minutes} min` : null, visit.count > 1 ? `${visit.count} visits` : null]
    .filter(Boolean)
    .join(' · ')
}
