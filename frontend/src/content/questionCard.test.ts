import { describe, expect, it } from 'vitest'
import { availableGames, CARD_TYPE_FOR_GAME, cardsPerGame, cardTypesFor, GAME_IDS, isCardGame, QuestionCardSchema, TEMPLATE_FOR_TYPE, type QuestionCard } from './questionCard'

const base = { lessonId: 'l1', subject: 'Math', topic: 'Fractions', grade: 4, level: 'easy', status: 'approved' } as const

const quiz: QuestionCard = { ...base, id: 'q1', type: 'multiple_choice', prompt: 'Which is the same as 1/2?', choices: ['2/4', '1/3', '2/3', '3/4'], answer: '2/4' }
const pair: QuestionCard = { ...base, id: 'p1', type: 'matching_pair', prompt: '1/2', choices: [], answer: 'one half' }
const blank: QuestionCard = { ...base, id: 'b1', type: 'fill_blank', prompt: 'The top number is the ___.', choices: ['numerator', 'denominator', 'whole'], answer: 'numerator' }

const ok = (card: unknown) => QuestionCardSchema.safeParse(card).success

describe('QuestionCardSchema', () => {
  it('accepts one valid card of each type', () => {
    expect(ok(quiz)).toBe(true)
    expect(ok(pair)).toBe(true)
    expect(ok(blank)).toBe(true)
  })

  it('fails multiple choice when the answer isn’t one of the choices', () => {
    expect(ok({ ...quiz, answer: '5/6' })).toBe(false)
  })

  it('fails duplicate choices (ignoring case and spaces)', () => {
    expect(ok({ ...quiz, choices: ['2/4', ' 2 / 4', '2/3', '3/4'] })).toBe(false)
  })

  it('fails grade 7', () => {
    expect(ok({ ...quiz, grade: 7 })).toBe(false)
  })

  it('fails a matching pair with choices', () => {
    expect(ok({ ...pair, choices: ['one half', 'one third'] })).toBe(false)
  })
})

describe('availableGames', () => {
  it('drops Match Up when there are only 3 pairs', () => {
    const pairs = (n: number) => Array.from({ length: n }, (_, i): QuestionCard => ({ ...pair, id: `p${i}`, prompt: `${i}/2` }))
    const quizzes = Array.from({ length: 3 }, (_, i): QuestionCard => ({ ...quiz, id: `q${i}` }))
    expect(availableGames([...quizzes, ...pairs(3)])).toEqual(['quiz-show', 'tumbang-lata', 'jeepney', 'talon', 'habulan', 'basaan', 'sipa', 'flappy'])
    expect(availableGames([...quizzes, ...pairs(4)])).toEqual(['quiz-show', 'match-up', 'tumbang-lata', 'jeepney', 'talon', 'habulan', 'basaan', 'sipa', 'flappy'])
  })

  it('3 approved multiple-choice cards play both Quiz Show and Tumbang Lata; drafts don’t count', () => {
    const quizzes = Array.from({ length: 3 }, (_, i): QuestionCard => ({ ...quiz, id: `q${i}` }))
    expect(availableGames(quizzes)).toEqual(['quiz-show', 'tumbang-lata', 'jeepney', 'talon', 'habulan', 'basaan', 'sipa', 'flappy'])
    expect(availableGames(quizzes.map((q, i) => (i === 0 ? { ...q, status: 'draft' as const } : q)))).toEqual([])
  })
})

describe('card-making games and playable games', () => {
  it('Tumbang Lata plays the multiple-choice cards but makes none', () => {
    expect(CARD_TYPE_FOR_GAME['tumbang-lata']).toBe('multiple_choice')
    expect(isCardGame('tumbang-lata')).toBe(false)
    expect(Object.values(TEMPLATE_FOR_TYPE)).not.toContain('tumbang-lata')
    expect(GAME_IDS.filter(isCardGame)).toEqual(['quiz-show', 'match-up', 'fill-blank'])
  })

  it('counts each card for every game of its type', () => {
    expect(cardsPerGame([{ type: 'multiple_choice' }, { type: 'multiple_choice' }, { type: 'fill_blank' }])).toEqual({
      'quiz-show': 2,
      'match-up': 0,
      'fill-blank': 1,
      'tumbang-lata': 2,
      jeepney: 2,
      talon: 2,
      habulan: 2,
      basaan: 2,
      sipa: 2,
      flappy: 2,
    })
  })
})

describe('cardTypesFor', () => {
  it('needs each card type once: Quiz Show and Tumbang Lata share one', () => {
    expect(cardTypesFor(['quiz-show', 'tumbang-lata'])).toEqual(['multiple_choice'])
    expect(cardTypesFor(['tumbang-lata', 'quiz-show'])).toEqual(['multiple_choice'])
  })

  it('Tumbang Lata alone needs multiple-choice cards', () => {
    expect(cardTypesFor(['tumbang-lata'])).toEqual(['multiple_choice'])
    expect(cardTypesFor(['quiz-show', 'tumbang-lata', 'jeepney'])).toEqual(['multiple_choice'])
    expect(isCardGame('jeepney')).toBe(false)
  })

  it('keeps different types, in the order of the games', () => {
    expect(cardTypesFor(['tumbang-lata', 'match-up'])).toEqual(['multiple_choice', 'matching_pair'])
    expect(cardTypesFor(['fill-blank', 'quiz-show'])).toEqual(['fill_blank', 'multiple_choice'])
    expect(cardTypesFor([])).toEqual([])
  })
})
