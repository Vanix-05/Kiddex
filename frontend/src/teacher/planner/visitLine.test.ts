import { describe, expect, it } from 'vitest'
import { visitLine } from './visitLine'

describe('visitLine', () => {
  it('shows the day, time and minutes', () => {
    const at = new Date(2026, 11, 14, 21, 5).toISOString()
    expect(visitLine({ at, minutes: 26, count: 1 })).toBe('Mon, Dec 14 · 9:05 PM · 26 min')
  })
  it('leaves out the minutes while the visit is still going, and counts more visits', () => {
    const at = new Date(2026, 11, 14, 9, 30).toISOString()
    expect(visitLine({ at, minutes: null, count: 3 })).toBe('Mon, Dec 14 · 9:30 AM · 3 visits')
  })
})
