import { describe, expect, it } from 'vitest'
import { boardWeek } from './board'

describe('Star Students week label (Teacher)', () => {
  it('same month', () => expect(boardWeek({ from: '2026-12-14', to: '2026-12-20' })).toBe('Dec 14–20'))
  it('across months', () => expect(boardWeek({ from: '2026-12-28', to: '2027-01-03' })).toBe('Dec 28 – Jan 3'))
})
