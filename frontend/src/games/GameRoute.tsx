import { useNavigate, useSearchParams } from 'react-router-dom'
import type { QuestionCard } from '../content/questionCard'
import { FillBlank } from './fill-blank/FillBlank'
import { Pamingwit } from './pamingwit/Pamingwit'
import { QuizShow } from './quiz-show/QuizShow'
import { TumbangLata } from './tumbang-lata/TumbangLata'
import { Jeepney } from './jeepney/Jeepney'
import { Talon } from './talon/Talon'
import { Habulan } from './habulan/Habulan'
import { Basaan } from './basaan/Basaan'
import { Sipa } from './sipa/Sipa'
import { FlappyBuddy } from './flappy/FlappyBuddy'
import { GAMES } from './session'
import type { PlayLesson } from './studentData'
import type { DemoState, GameFrom, GameId, GameLesson, Player } from './types'
import { useGameCards } from './useGameCards'
import styles from './GameRoute.module.css'

/** The Lobby corner each way in starts from (Leave and Back to games return there). */
const ZONE_OF: Partial<Record<GameFrom, 'stage' | 'match'>> = { stage: 'stage', match: 'match' }

const FROM: readonly GameFrom[] = ['games', 'stage', 'match', 'mission', 'dev']
const isGameFrom = (v: string | null): v is GameFrom => FROM.includes(v as GameFrom)

/**
 * One game for one lesson (?lesson=, else the newest lesson that can play it).
 * `lessons`: the Student's (PlayScreen) or the dev samples. `base` is where games
 * live (/play, or /dev/play), `lobby` where Leave goes, `games` where it goes when
 * the Student came from All games (?from=games).
 */
export function GameRoute({
  gameId,
  player,
  lessons,
  base,
  lobby,
  games,
  demo,
}: {
  gameId: GameId
  player: Player
  lessons: readonly PlayLesson[]
  base: string
  lobby: string
  games: string
  demo?: DemoState
}) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const from: GameFrom = isGameFrom(params.get('from')) ? (params.get('from') as GameFrom) : 'mission'
  const { lesson, cards, lessonCanPlay } = useGameCards(gameId, params.get('lesson'), lessons)

  const zone = ZONE_OF[from]
  const leave = () => navigate(from === 'games' ? games : from === 'dev' ? '/dev/games' : zone ? `${lobby}?at=${zone}` : lobby)

  if (!lesson) {
    return (
      <GameNotReady
        title={`${GAMES[gameId].name} isn’t ready yet`}
        line="Your teacher hasn’t added enough questions for this game."
        button={from === 'games' ? 'Back to games' : 'Back to the classroom'}
        onBack={leave}
      />
    )
  }

  return (
    <GameScreen
      gameId={gameId}
      player={player}
      lesson={lesson}
      cards={cards}
      lessonCanPlay={lessonCanPlay}
      demo={demo}
      leaveTo={from === 'games' ? 'games' : 'lobby'}
      onLeave={leave}
      onPlayGame={(next) => navigate(`${base}/${next}?lesson=${lesson.id}&from=${from}`)}
    />
  )
}

/**
 * The game itself (Quiz Show, Pamingwit, Fill the Blank, Tumbang Lata, Jeepney, Talon or Habulan), the same for a Student, the dev
 * pages and a Teacher preview (`preview`: nothing is saved, see roundEnd.ts).
 */
export function GameScreen({
  gameId,
  player,
  lesson,
  cards,
  lessonCanPlay,
  demo,
  preview,
  leaveTo,
  onLeave,
  onPlayGame,
}: {
  gameId: GameId
  player: Player
  lesson: GameLesson
  /** The lesson's approved cards for this game. */
  cards: QuestionCard[]
  lessonCanPlay: (game: GameId) => boolean
  demo?: DemoState
  preview?: boolean
  leaveTo: 'lobby' | 'games'
  onLeave: () => void
  onPlayGame: (game: GameId) => void
}) {
  const props = { player, lesson, cards, lessonCanPlay, demo, preview, leaveTo, onLeave, onPlayGame }
  // A new key per game and lesson: a fresh round when the URL changes.
  const key = `${gameId}:${lesson.id}:${demo ?? ''}:${preview ? 'preview' : ''}`
  // 'match-up' is Pamingwit (it replaced the Match Up screen; same pair cards, same saved rounds).
  if (gameId === 'match-up') return <Pamingwit key={key} {...props} />
  if (gameId === 'fill-blank') return <FillBlank key={key} {...props} />
  if (gameId === 'tumbang-lata') return <TumbangLata key={key} {...props} />
  if (gameId === 'jeepney') return <Jeepney key={key} {...props} />
  if (gameId === 'talon') return <Talon key={key} {...props} />
  if (gameId === 'habulan') return <Habulan key={key} {...props} />
  if (gameId === 'basaan') return <Basaan key={key} {...props} />
  if (gameId === 'sipa') return <Sipa key={key} {...props} />
  if (gameId === 'flappy') return <FlappyBuddy key={key} {...props} />
  return <QuizShow key={key} {...props} />
}

/** The friendly "isn't ready yet" card, with one button back. */
export function GameNotReady({ title, line, button, onBack }: { title: string; line: string; button: string; onBack: () => void }) {
  return (
    <div className={styles.empty}>
      <div className={styles.card} role="alert">
        <h1>{title}</h1>
        <p>{line}</p>
        <button type="button" onClick={onBack}>
          {button}
        </button>
      </div>
    </div>
  )
}
