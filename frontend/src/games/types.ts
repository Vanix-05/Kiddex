// Shared shapes for every mini game. Each game sends the same GameResult,
// so the difficulty engine never needs to know which game was played.
import type { GameId, QuestionCard } from '../content/questionCard'
import type { Avatar } from '../setup/avatar'
import type { Look } from '../setup/customizeData'
import type { BuddyId } from '../setup/quizData'

/** The mini games, named like the Teacher side: 'quiz-show' | 'match-up' | 'fill-blank' | 'tumbang-lata' | 'jeepney' | 'talon' | 'habulan' | 'basaan' | 'sipa' | 'flappy'. */
export type { GameId }

export type Level = QuestionCard['level']

/** One card in a round, as it was played. */
export interface AnswerRecord {
  cardId: string
  level: Level
  /** Quiz Show: the first pick was right. Match Up: tied on the first try. */
  right: boolean
  /** Picks until it was right (Quiz Show is always 1: one pick per question). Tirador (tumbang-lata): birds flung. */
  tries: number
  /** From when the card could be answered to the (first) answer. */
  ms: number
  /**
   * The buddy helped (Buddy Help). The difficulty engine counts it as not
   * right, and it gives less XP; stars still count it as right.
   */
  helped: boolean
}

/** One finished round: sent to the backend (POST /api/student/rounds) for a Student. */
export interface GameResult {
  /** Made when the round starts: the backend never saves the same round twice. */
  clientRoundId: string
  gameId: GameId
  lessonId: string
  /** The topic the Student's level belongs to (the cards' topic). */
  topic: string
  /** ISO times. */
  startedAt: string
  endedAt: string
  answers: AnswerRecord[]
  /** Buddy Helps used this round (saved for the Teacher dashboard later). */
  helpsUsed: number
}

/**
 * The Student playing: their rig and buddy in their Customize look. No name:
 * Students have none in KIDDEX (brief 4.1), so lines spoken to them use no name.
 */
export interface Player {
  avatar: Avatar
  buddy: BuddyId
  /** The follower's name (Sparky, when he follows). */
  buddyName: string
  look: Look
  /** Island buildings finished: Sparky follows only with the Space Center's. */
  badges?: readonly string[]
}

/** The lesson a round is about, as the frame shows it ("From Ms. Cruz · Math"). */
export interface GameLesson {
  id: string
  name: string
  teacher: string
  subject: string
}

/**
 * Where the Student came from, so Leave and Back to games return there:
 * games = All games; mission = the Lobby's mission card; stage / match = old
 * links from the Lobby corners (back to that corner); dev = /dev/games.
 */
export type GameFrom = 'games' | 'stage' | 'match' | 'mission' | 'dev'

/** Dev screens (/dev/games): open a game at one moment. */
export type DemoState =
  | 'question'
  | 'right'
  | 'wrong'
  | 'results'
  | 'picked'
  | 'miss'
  // Talon: holding, the landing dot on its way.
  | 'charge'
  // Pamingwit: the hook missed every fish.
  | 'whiff'
  // Basaan: ducked behind the cart; a mud splat on the screen.
  | 'duck'
  | 'splat'
  // Sipa: the sipa resting on the bilao; an answer brick cracked once.
  | 'serve'
  | 'crack'
  // Tirador (Tumbang Lata): pulling the bird back; a bird in the air.
  | 'aim'
  | 'fly'
  // Flappy Buddy: the answer wall in view.
  | 'wall'
  // Buddy Help: Quiz Show with a help ready, just used, just earned, or none left; Match Up with a help used.
  | 'help-ready'
  | 'help-used'
  | 'help-earned'
  | 'help-none'
  | 'match-help'

export const DEMO_STATES: readonly DemoState[] = [
  'question',
  'right',
  'wrong',
  'results',
  'picked',
  'miss',
  'charge',
  'whiff',
  'duck',
  'splat',
  'serve',
  'crack',
  'aim',
  'fly',
  'wall',
  'help-ready',
  'help-used',
  'help-earned',
  'help-none',
  'match-help',
]

/** What every game screen gets from the play route. */
export interface GameProps {
  player: Player
  lesson: GameLesson
  /** The lesson's approved cards for this game. */
  cards: QuestionCard[]
  /** Can this lesson also play another game (for "Next game")? */
  lessonCanPlay: (game: GameId) => boolean
  /** Dev only: start at this moment; nothing is saved. */
  demo?: DemoState
  /**
   * A Teacher preview: the round starts on easy, nothing is saved (no XP,
   * stars, level or mission), a "nothing is saved" ribbon shows, and Results
   * say what XP a Student would get instead of the XP bar and streak.
   */
  preview?: boolean
  /** Where onLeave goes, for the Results button without a next game ("Back to games"). */
  leaveTo: 'lobby' | 'games'
  onLeave: () => void
  onPlayGame: (game: GameId) => void
}
