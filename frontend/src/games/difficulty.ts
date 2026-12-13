/**
 * KIDDEX difficulty engine: rule-based, not AI. Pure functions, no React.
 * Keep in sync with backend/src/games/difficulty.ts (the backend decides the next round).
 *
 * The rules (revision step 3, research-based)
 * 1. Levels follow Bloom's revised taxonomy (Anderson & Krathwohl, 2001): the Teacher sees
 *    easy = Remember, medium = Understand, hard = Apply. Each Student has a level per topic.
 * 2. Picking cards: cards at the current level first. When there aren't
 *    enough, the nearest level fills in:
 *      easy   -> easy, then medium, then hard
 *      medium -> medium, then easy, then hard (the easier neighbor first)
 *      hard   -> hard, then medium, then easy
 *    Among those cards, DepEd competencies the Student hasn't mastered come first; every 4th
 *    card is a review of a mastered one, when there is one (spaced retrieval, Roediger & Karpicke, 2006).
 * 3. During a round: 3 right in a row -> one level up (Kelly, Wang, Thompson & Heffernan, 2015);
 *    2 wrong in a row -> one level down (contingent scaffolding, Wood, Bruner & Ross, 1976).
 *    After a move the count starts again.
 * 4. The next round starts from the Student's mastery in the topic, worked out by the
 *    backend when the round is saved: under 75% (or fewer than 8 answers) -> easy,
 *    75–89% -> medium, 90% and up -> hard (DepEd DO 15, s. 2026 cut-offs).
 * 5. Easy never goes lower and hard never goes higher: the change is then "keep".
 * 6. An answer the buddy helped with (Buddy Help) counts as NOT right for the level.
 */
import type { Level } from './types'

export const LEVELS: readonly Level[] = ['easy', 'medium', 'hard']
export const START_LEVEL: Level = 'easy'

/** Right answers in a row that move a Student one level up during a round. */
export const RIGHT_IN_A_ROW = 3
/** Not-right answers in a row that move a Student one level down during a round. */
export const WRONG_IN_A_ROW = 2
/** Mastery (%) at which the next round starts on medium, and on hard. */
export const MEDIUM_FROM = 75
export const HARD_FROM = 90

export type Change = 'up' | 'down' | 'keep'

export interface Decision {
  level: Level
  change: Change
  reason: string
}

/** One level up or down, staying inside easy..hard. */
export function stepLevel(level: Level, change: Change): Level {
  const i = LEVELS.indexOf(level)
  if (change === 'up') return LEVELS[Math.min(i + 1, LEVELS.length - 1)]
  if (change === 'down') return LEVELS[Math.max(i - 1, 0)]
  return level
}

/** Rule 2: the order levels are tried in, starting from `level`. */
export function levelOrder(level: Level): Level[] {
  if (level === 'easy') return ['easy', 'medium', 'hard']
  if (level === 'medium') return ['medium', 'easy', 'hard']
  return ['hard', 'medium', 'easy']
}

/** A decision; a move past easy or hard becomes "keep" (rule 5). */
function decide(level: Level, wanted: Change, reason: string): Decision {
  const next = stepLevel(level, wanted)
  if (next === level && wanted !== 'keep') {
    return { level, change: 'keep', reason: `${reason}, already ${level === 'hard' ? 'the hardest' : 'the easiest'} level` }
  }
  return { level: next, change: wanted, reason }
}

/** One answer: right or not, or the record of it (a helped answer counts as not right, rule 6). */
export type Answer = boolean | { right: boolean; helped?: boolean }

/** Rule 6: does this answer count as right for the level? */
export const countsAsRight = (a: Answer) => (typeof a === 'boolean' ? a : a.right && !a.helped)

/** "3 of 4 right" */
const rightOf = (answers: readonly Answer[]) => `${answers.filter(countsAsRight).length} of ${answers.length} right`

/** One stretch of a round between level moves, e.g. answers 1–3: 3 right in a row → up. */
export interface Move<A extends Answer = Answer> {
  /** 1-based, e.g. 1 and 3 for "Answers 1–3". */
  from: number
  to: number
  answers: A[]
  levelBefore: Level
  levelAfter: Level
  change: Change
  /** false for the answers after the last move (no streak finished): no decision was made. */
  decided: boolean
  /** "3 right in a row", "2 wrong in a row" (+ ", already the hardest level"), or "" when not decided. */
  reason: string
}

/** Rule 3: the level moves of a round, from its answers in the order played. */
export function streakMoves<A extends Answer>(answers: readonly A[], startLevel: Level): Move<A>[] {
  const moves: Move<A>[] = []
  let level = startLevel
  let stretch: A[] = []
  let from = 1
  let rights = 0
  let wrongs = 0
  answers.forEach((a, i) => {
    stretch.push(a)
    if (countsAsRight(a)) {
      rights++
      wrongs = 0
    } else {
      wrongs++
      rights = 0
    }
    const wanted: Change | null = rights >= RIGHT_IN_A_ROW ? 'up' : wrongs >= WRONG_IN_A_ROW ? 'down' : null
    if (wanted) {
      const d = decide(level, wanted, wanted === 'up' ? `${RIGHT_IN_A_ROW} right in a row` : `${WRONG_IN_A_ROW} wrong in a row`)
      moves.push({ from, to: i + 1, answers: stretch, levelBefore: level, levelAfter: d.level, change: d.change, decided: true, reason: d.reason })
      level = d.level
      stretch = []
      from = i + 2
      rights = 0
      wrongs = 0
    }
  })
  if (stretch.length) {
    moves.push({ from, to: answers.length, answers: stretch, levelBefore: level, levelAfter: level, change: 'keep', decided: false, reason: '' })
  }
  return moves
}

/** Rule 3: the level for the next cards, after the round's answers so far. */
export function levelDuringRound(answers: readonly Answer[], startLevel: Level): Level {
  const moves = streakMoves(answers, startLevel)
  return moves.length ? moves[moves.length - 1].levelAfter : startLevel
}

/**
 * Rule 3 after each answer: the decision the newest answer finished (3 right or 2 wrong
 * in a row), else null (no change yet).
 */
export function decideDuringRound(answers: readonly Answer[], startLevel: Level): Decision | null {
  const moves = streakMoves(answers, startLevel)
  const last = moves[moves.length - 1]
  if (!last || !last.decided || last.to !== answers.length) return null
  return { level: last.levelAfter, change: last.change, reason: last.reason }
}

/** Rule 4: the start level for a mastery percent. */
export function levelFromMastery(percent: number | null): Level {
  if (percent === null || percent < MEDIUM_FROM) return 'easy'
  return percent < HARD_FROM ? 'medium' : 'hard'
}

/** Rule 4: the next round's level from the topic mastery after this round (the backend's decision). */
export function decideNextRound(answers: readonly Answer[], startLevel: Level, masteryPercent: number | null): Decision {
  const level = levelFromMastery(masteryPercent)
  const i = LEVELS.indexOf(level)
  const j = LEVELS.indexOf(startLevel)
  const change: Change = i > j ? 'up' : i < j ? 'down' : 'keep'
  if (answers.length === 0) return { level, change, reason: 'no answers' }
  const share = answers.filter(countsAsRight).length / answers.length
  return { level, change, reason: `${rightOf(answers)} (${Math.round(share * 100)}%)` }
}

/**
 * Before the server answers (and in a Teacher preview): the next round's level isn't
 * known yet, so Results says "keep" until the server's decision comes.
 */
export function roundScore(answers: readonly Answer[], startLevel: Level): Decision {
  if (answers.length === 0) return { level: startLevel, change: 'keep', reason: 'no answers' }
  const share = answers.filter(countsAsRight).length / answers.length
  return { level: startLevel, change: 'keep', reason: `${rightOf(answers)} (${Math.round(share * 100)}%)` }
}

/** A card that can be about a DepEd competency. */
type Pickable = { level: Level; competencyId?: string }

/**
 * Rule 2: the next card from `pool`, at `level` or the nearest level. Among those,
 * cards of competencies NOT in `mastered` come first; when `review` (every 4th card),
 * a mastered one comes first. `random` picks among the cards left (Math.random by default).
 */
export function nextCard<T extends Pickable>(
  pool: readonly T[],
  level: Level,
  random = Math.random,
  mastered: ReadonlySet<string> = NONE,
  review = false,
): T | undefined {
  for (const l of levelOrder(level)) {
    const here = pool.filter((c) => c.level === l)
    if (!here.length) continue
    const isMastered = (c: T) => !!c.competencyId && mastered.has(c.competencyId)
    const preferred = here.filter((c) => (review ? isMastered(c) : !isMastered(c)))
    const from = preferred.length ? preferred : here
    return from[Math.floor(random() * from.length)]
  }
  return undefined
}

const NONE: ReadonlySet<string> = new Set()

/** Every 4th card (the 4th, 8th, …) is a review card (rule 2). */
export const isReviewTurn = (cardsAskedBefore: number) => (cardsAskedBefore + 1) % 4 === 0

/** Rule 2 for a whole round at once (Match Up): `count` cards, current level first. */
export function pickCards<T extends Pickable>(
  cards: readonly T[],
  level: Level,
  count: number,
  random = Math.random,
  mastered: ReadonlySet<string> = NONE,
): T[] {
  const pool = [...cards]
  const picked: T[] = []
  while (picked.length < count) {
    const card = nextCard(pool, level, random, mastered, isReviewTurn(picked.length))
    if (!card) break
    picked.push(card)
    pool.splice(pool.indexOf(card), 1)
  }
  return picked
}
