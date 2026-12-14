import { describe, expect, it } from 'vitest'
import type { SectionProgress } from '../api/sectionsApi'
import { bandTotal, chartTop, classWeakest, completion, isEmerging, periodLabel, trendScale, trendWeekName, weekName, weeksOf } from './analytics'

const day = (d: string, weekday: string, students: number | null = 5, rounds: number | null = 12) => ({ day: d, weekday, students, rounds })
const bands = (emerging = 0, advancing = 0, justStarted = 0) => ({ emerging, developing: 0, connecting: 0, benchmarking: 0, advancing, justStarted })

describe('weeksOf', () => {
  it('starts a new week at each Monday, weekends stay in their week', () => {
    const weeks = weeksOf([day('2026-12-07', 'Mon'), day('2026-12-11', 'Fri'), day('2026-12-12', 'Sat'), day('2026-12-14', 'Mon'), day('2026-12-15', 'Tue')])
    expect(weeks.map((w) => w.map((d) => d.weekday))).toEqual([['Mon', 'Fri', 'Sat'], ['Mon', 'Tue']])
  })
})

describe('chartTop', () => {
  it('is every registered Student for Students', () => {
    expect(chartTop('students', [], 32)).toBe(32)
    expect(chartTop('students', [], 0)).toBe(1)
  })
  it('rounds the most rounds up to a tidy number', () => {
    expect(chartTop('rounds', [day('a', 'Mon', 1, 7)], 3)).toBe(10)
    expect(chartTop('rounds', [day('a', 'Mon', 1, 43)], 3)).toBe(50)
    expect(chartTop('rounds', [day('a', 'Mon', 1, 84), day('b', 'Tue', 1, null)], 3)).toBe(100)
    expect(chartTop('rounds', [day('a', 'Mon', 1, 260)], 3)).toBe(300)
  })
})

describe('labels', () => {
  it('names the weeks and the period', () => {
    expect(weekName([day('2026-11-17', 'Mon')], false)).toBe('Week of Nov 17')
    expect(weekName([day('2026-12-08', 'Mon')], true)).toBe('This week')
    expect(periodLabel([day('2026-11-17', 'Mon'), day('2026-12-12', 'Fri')])).toBe('Nov 17 – Dec 12, 2026')
    expect(periodLabel([])).toBe('')
    expect(trendWeekName('2026-11-03', false)).toBe('Nov 3')
    expect(trendWeekName('2026-12-08', true)).toBe('This week')
  })
})

const progress = (over: Partial<SectionProgress>): SectionProgress =>
  ({ registered: 10, packs: [], topics: [], students: [], ...over }) as unknown as SectionProgress

describe('class numbers', () => {
  it('finds the weakest competency with a percent', () => {
    const p = progress({
      topics: [
        { label: 'Q2 · #12', topic: 'A', lesson: 'L', percent: 58, needHelp: 3, played: 9, bands: bands(3) },
        { label: null, topic: 'B', lesson: 'L', percent: null, needHelp: 0, played: 2, bands: bands(0, 0, 2) },
      ],
    })
    expect(classWeakest(p)?.topic).toBe('A')
    expect(classWeakest(progress({ topics: [p.topics[1]] }))).toBeUndefined()
  })
  it('adds up the bands', () => {
    expect(bandTotal(bands(3, 4, 2))).toBe(9)
  })
  it('puts all packs together: on time + late + not yet = 100', () => {
    const pack = (done: number, late: number) => ({ done, late, onTime: done - late }) as SectionProgress['packs'][number]
    const c = completion(progress({ registered: 10, packs: [pack(8, 2), pack(6, 0)] }))
    expect(c).toEqual({ total: 20, donePct: 70, onTimePct: 60, latePct: 10, notYetPct: 30 })
    expect(completion(progress({ packs: [] })).donePct).toBe(0)
  })
  it('calls a weakest competency under 65 Emerging', () => {
    const s = (percent: number | null) => ({ weakest: percent === null ? null : { label: null, text: 'x', percent } }) as SectionProgress['students'][number]
    expect([s(64), s(65), s(null)].map(isEmerging)).toEqual([true, false, false])
  })
})

describe('trendScale', () => {
  const box = { w: 100, h: 60, left: 0, right: 0, top: 0, bottom: 0 }
  it('runs from 40 to 100, lower when a point is lower', () => {
    const a = trendScale([{ day: 'a', percent: 70 }, { day: 'b', percent: 100 }], box)
    expect(a.low).toBe(40)
    expect([a.y(100), a.y(40), a.x(0), a.x(1)]).toEqual([0, 60, 0, 100])
    expect(trendScale([{ day: 'a', percent: 33 }], box).low).toBe(30)
  })
})
