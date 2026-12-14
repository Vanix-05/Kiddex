import { describe, expect, it } from 'vitest'
import type { AdminLogRow } from './adminApi'
import { dayLabel, groupByDay, timeLabel } from './logDays'

const now = new Date(2026, 11, 14, 21, 40)
const row = (id: string, at: Date): AdminLogRow => ({
  id,
  createdAt: at.toISOString(),
  kind: 'mode',
  action: 'mode_open',
  teacherName: 'Ms. Cruz',
  text: 'Opened Ms. Cruz’s classes',
  detail: null,
})

describe('Activity log days', () => {
  it('names today, yesterday and older days', () => {
    expect(dayLabel(new Date(2026, 11, 14, 9).toISOString(), now)).toBe('Today · Monday, Dec 14')
    expect(dayLabel(new Date(2026, 11, 13, 23).toISOString(), now)).toBe('Yesterday · Sunday, Dec 13')
    expect(dayLabel(new Date(2026, 11, 11, 8).toISOString(), now)).toBe('Friday, Dec 11')
  })
  it('shows the time like 9:05 PM', () => {
    expect(timeLabel(new Date(2026, 11, 14, 21, 5).toISOString())).toBe('9:05 PM')
  })
  it('groups newest-first rows by day, in order', () => {
    const groups = groupByDay(
      [row('a', new Date(2026, 11, 14, 21)), row('b', new Date(2026, 11, 14, 8)), row('c', new Date(2026, 11, 13, 16))],
      now,
    )
    expect(groups.map((g) => [g.day, g.rows.map((r) => r.id).join()])).toEqual([
      ['Today · Monday, Dec 14', 'a,b'],
      ['Yesterday · Sunday, Dec 13', 'c'],
    ])
  })
})
