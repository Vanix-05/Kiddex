// Keep in sync with frontend/src/content/questionCard.ts
// The shared "question card" format. The mini games read it; the AI pipeline writes it.
// Includes sourceQuote and flag, which the frontend copy has too (since part 5a).
import { z } from 'zod'

const required = z.string().trim().min(1, 'is required')

/** Compare choices ignoring case and spaces: " 1/2 " and "1 / 2" are the same choice. */
const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase()

export const QuestionCardSchema = z
  .object({
    id: required,
    lessonId: required,
    type: z.enum(['multiple_choice', 'matching_pair', 'fill_blank']),
    /** The question, the left term of a pair, or a sentence with ___. */
    prompt: required,
    /** multiple_choice: 2–4 options. fill_blank: 2–4 word-bank words. matching_pair: empty. */
    choices: z.array(required),
    /** multiple_choice / fill_blank: one of the choices. matching_pair: the right-hand term. */
    answer: required,
    subject: required,
    topic: required,
    grade: z.number().int().min(3).max(6),
    level: z.enum(['easy', 'medium', 'hard']),
    explanation: z.string().optional(),
    sourcePage: z.number().int().positive().optional(),
    /** The short sentence from the lesson that proves the answer. */
    sourceQuote: z.string().optional(),
    /** Tells the Teacher to look closely at this card. */
    flag: z.enum(['not_in_lesson', 'ai_unsure']).optional(),
    /** DepEd MATATAG competency id (e.g. "MATH4-Q2-11"), or "none". Missing = not picked yet. */
    competencyId: z.string().min(1).optional(),
    status: z.enum(['draft', 'approved']),
  })
  .superRefine((card, ctx) => {
    const fail = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message })

    if (card.type === 'matching_pair') {
      if (card.choices.length) fail('choices', 'a matching pair has no choices')
      return
    }

    if (card.choices.length < 2 || card.choices.length > 4) fail('choices', 'needs 2 to 4 choices')
    if (new Set(card.choices.map(norm)).size !== card.choices.length) fail('choices', 'choices repeat')
    if (!card.choices.some((c) => norm(c) === norm(card.answer))) fail('answer', 'is not one of the choices')
    if (card.type === 'fill_blank' && !card.prompt.includes('___')) fail('prompt', 'a fill-in-the-blank prompt needs ___')
  })

export type QuestionCard = z.infer<typeof QuestionCardSchema>
export type CardType = QuestionCard['type']

/** The games that make cards: the Teacher's upload pick, the AI prompts, the review page sections. */
export type CardGameId = 'quiz-show' | 'match-up' | 'fill-blank'

/**
 * Every game that can be played and assigned. Tumbang Lata and Jeepney make no cards
 * of their own: they play the Quiz Show (multiple-choice) cards.
 */
export type GameId = CardGameId | 'tumbang-lata' | 'jeepney' | 'talon' | 'habulan' | 'basaan' | 'sipa' | 'flappy'

/** Is this one of the games that make cards (not Tumbang Lata)? */
export const isCardGame = (game: string): game is CardGameId => game === 'quiz-show' || game === 'match-up' || game === 'fill-blank'

/** The card-making game for each card type. */
export const TEMPLATE_FOR_TYPE: Record<CardType, CardGameId> = {
  multiple_choice: 'quiz-show',
  matching_pair: 'match-up',
  fill_blank: 'fill-blank',
}

/** The card type each playable game plays. */
export const CARD_TYPE_FOR_GAME: Record<GameId, CardType> = {
  'quiz-show': 'multiple_choice',
  'match-up': 'matching_pair',
  'fill-blank': 'fill_blank',
  'tumbang-lata': 'multiple_choice',
  jeepney: 'multiple_choice',
  talon: 'multiple_choice',
  habulan: 'multiple_choice',
  basaan: 'multiple_choice',
  sipa: 'multiple_choice',
  flappy: 'multiple_choice',
}

/** Every playable game, in the usual order. */
export const GAME_IDS = ['quiz-show', 'match-up', 'fill-blank', 'tumbang-lata', 'jeepney', 'talon', 'habulan', 'basaan', 'sipa', 'flappy'] as const satisfies readonly GameId[]

/**
 * Fewest approved cards a game needs to be playable (and to be put in an assigned
 * review pack). Must match MIN_CARDS in frontend/src/content/questionCard.ts.
 */
export const MIN_CARDS: Record<GameId, number> = {
  'quiz-show': 3,
  'match-up': 4,
  'fill-blank': 3,
  'tumbang-lata': 3,
  jeepney: 3,
  talon: 3,
  habulan: 3,
  basaan: 3,
  sipa: 3,
  flappy: 3,
}

/**
 * Cards each playable game can use, counted by card type (Quiz Show and Tumbang
 * Lata share the multiple-choice cards). Pass only approved cards.
 */
export function cardsPerGame(cards: readonly { type: CardType }[]): Record<GameId, number> {
  const counts = Object.fromEntries(GAME_IDS.map((g) => [g, 0])) as Record<GameId, number>
  for (const card of cards) for (const g of GAME_IDS) if (CARD_TYPE_FOR_GAME[g] === card.type) counts[g]++
  return counts
}

/** The games that have enough approved cards to play. Draft cards don't count. */
export function availableGames(cards: readonly QuestionCard[]): GameId[] {
  const counts = cardsPerGame(cards.filter((c) => c.status === 'approved'))
  return GAME_IDS.filter((g) => counts[g] >= MIN_CARDS[g])
}

/**
 * The card types a set of games needs, each once, in the order of the games. Games that share a
 * card type (Quiz Show and Tumbang Lata) share one set of questions, so they make one AI request.
 */
export function cardTypesFor(games: readonly GameId[]): CardType[] {
  const types: CardType[] = []
  for (const game of games) {
    const type = CARD_TYPE_FOR_GAME[game]
    if (!types.includes(type)) types.push(type)
  }
  return types
}
