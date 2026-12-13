import { describe, expect, it } from 'vitest'
import type { LevelTopic } from '../api/sectionsApi'
import { averageScore, lessonOrder, recentLine, roughly, standingOf } from './standing'

const topic = (name: string, percent: number | null, lastEnded: string, scores = { right: 6, total: 8 }): LevelTopic => ({
  topic: name,
  level: 'easy',
  lesson: `${name} Review`,
  subject: 'Math',
  roundCount: 1,
  scores,
  mastery: { percent, answers: percent === null ? 5 : 20 },
  ups: 0,
  downs: 0,
  rounds: [
    {
      id: name,
      game: 'quiz-show',
      startedAt: lastEnded,
      endedAt: lastEnded,
      startLevel: 'easy',
      endLevel: 'easy',
      change: 'keep',
      reason: '',
      right: scores.right,
      total: scores.total,
      helpsUsed: 0,
      answers: [],
      checks: [],
    },
  ],
})

describe('plain words for mastery', () => {
  it('uses the DepEd grading descriptors (65 / 75 / 80 / 90)', () => {
    expect(standingOf(null).word).toBe('Just started')
    expect([64, 65, 74, 75, 79, 80, 89, 90].map((p) => standingOf(p).word)).toEqual([
      'Emerging',
      'Developing',
      'Developing',
      'Connecting',
      'Connecting',
      'Benchmarking',
      'Benchmarking',
      'Advancing',
    ])
    expect([standingOf(64).tone, standingOf(70).tone, standingOf(80).tone]).toEqual(['bad', 'warn', 'ok'])
  })

  it('says it as answers, out of at most the last 20', () => {
    expect(recentLine(75, 36)).toBe('15 of the last 20 answers right')
    expect(recentLine(50, 12)).toBe('6 of the last 12 answers right')
    expect(recentLine(null, 5)).toBe('5 of 8 answers so far: too early to tell')
  })

  it('a percent in words', () => {
    expect(roughly(95)).toBe('Almost all')
    expect(roughly(52)).toBe('About half')
    expect(roughly(10)).toBe('Very few')
  })
})

describe('average score', () => {
  it('is over all rounds, shown out of 8', () => {
    expect(averageScore([topic('a', 80, '2026-12-01', { right: 30, total: 40 }), topic('b', 80, '2026-12-01', { right: 2, total: 8 })])).toEqual({
      right: 5,
      total: 8,
    })
    expect(averageScore([])).toBeNull()
  })
})

describe('lesson order', () => {
  it('needs help first (lowest first), then the newest played', () => {
    const order = lessonOrder([
      topic('old ok', 80, '2026-11-01'),
      topic('help 45', 45, '2026-11-02'),
      topic('new ok', 90, '2026-12-01'),
      topic('help 30', 30, '2026-10-01'),
      topic('started', null, '2026-11-20'),
    ]).map((t) => t.topic)
    expect(order).toEqual(['help 30', 'help 45', 'new ok', 'started', 'old ok'])
  })
})
