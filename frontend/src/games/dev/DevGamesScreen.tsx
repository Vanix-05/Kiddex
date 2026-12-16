import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { GameRoute } from '../GameRoute'
import { isBuddyId } from '../../setup/quizData'
import { SAMPLE_PLAYER as ANA } from '../samplePlayer'
import { LONG_ANSWERS_LESSON, SAMPLE_LESSONS, SYNONYMS_LESSON } from './sampleCards'
import { GAMES, isGameId } from '../session'
import { DEMO_STATES, type DemoState } from '../types'
import styles from './DevGamesScreen.module.css'

// Dev only (not in production builds): every mini game screen at a glance,
// with a sample Student (the same look as /dev/lobby) and the sample lessons
// (sampleCards.ts). Nothing is ever saved here (only the Student /play saves).

const STATES: { game: string; state?: DemoState; lesson?: string; label: string }[] = [
  { game: 'quiz-show', label: 'Quiz Show: play a round' },
  { game: 'quiz-show', state: 'question', label: 'Quiz Show: a question (q1)' },
  { game: 'quiz-show', state: 'right', label: 'Quiz Show: right answer (q2)' },
  { game: 'quiz-show', state: 'wrong', label: 'Quiz Show: wrong answer (q3)' },
  { game: 'quiz-show', state: 'results', label: 'Quiz Show: Results (q4)' },
  { game: 'match-up', lesson: 'synonyms', label: 'Pamingwit: play a round (English: Synonyms)' },
  { game: 'match-up', lesson: 'synonyms', state: 'question', label: 'Pamingwit: cast (q4)' },
  { game: 'match-up', lesson: 'synonyms', state: 'right', label: 'Pamingwit: caught the right fish (q4)' },
  { game: 'match-up', lesson: 'synonyms', state: 'wrong', label: 'Pamingwit: a wrong fish bit (q4)' },
  { game: 'match-up', lesson: 'synonyms', state: 'whiff', label: 'Pamingwit: a miss, no fish there (q4)' },
  { game: 'match-up', lesson: 'synonyms', state: 'help-used', label: 'Pamingwit: Buddy Help used, one fish sent away' },
  { game: 'match-up', lesson: 'synonyms', state: 'help-earned', label: 'Pamingwit: 3 right in a row, a new help earned' },
  { game: 'match-up', lesson: 'synonyms', state: 'results', label: 'Pamingwit: Results (Full bucket!)' },
  { game: 'match-up', label: 'Pamingwit: a Math lesson (Fractions pairs)' },
  { game: 'fill-blank', label: 'Fill the Blank: play a round' },
  { game: 'fill-blank', state: 'question', label: 'Fill the Blank: a sentence (f1)' },
  { game: 'fill-blank', state: 'help-used', label: 'Fill the Blank: Buddy Help, the first letter (f2)' },
  { game: 'fill-blank', state: 'right', label: 'Fill the Blank: right word (f3)' },
  { game: 'fill-blank', state: 'wrong', label: 'Fill the Blank: wrong word (f4)' },
  { game: 'fill-blank', state: 'help-earned', label: 'Fill the Blank: 3 right in a row, a new help earned' },
  { game: 'fill-blank', state: 'help-none', label: 'Fill the Blank: 0 helps left' },
  { game: 'fill-blank', state: 'results', label: 'Fill the Blank: Results' },
  { game: 'tumbang-lata', label: 'Tirador: play a round' },
  { game: 'tumbang-lata', state: 'question', label: 'Tirador: a bird in the tirador (q4)' },
  { game: 'tumbang-lata', state: 'aim', label: 'Tirador: pulled back, the dots show the path' },
  { game: 'tumbang-lata', state: 'fly', label: 'Tirador: a bird in the air' },
  { game: 'tumbang-lata', state: 'miss', label: 'Tirador: too short (never an answer)' },
  { game: 'tumbang-lata', state: 'right', label: 'Tirador: the right sign fell first (q4)' },
  { game: 'tumbang-lata', state: 'wrong', label: 'Tirador: a wrong sign fell first (q4)' },
  { game: 'tumbang-lata', state: 'help-used', label: 'Tirador: Buddy Help used, one tower tied down' },
  { game: 'tumbang-lata', state: 'help-earned', label: 'Tirador: 3 right in a row, a new help earned' },
  { game: 'tumbang-lata', state: 'help-none', label: 'Tirador: 0 helps left' },
  { game: 'tumbang-lata', state: 'results', label: 'Tirador: Results (All towers down!)' },
  { game: 'tumbang-lata', lesson: 'long-answers', label: 'Tirador: long answers on the signs' },
  { game: 'jeepney', label: 'Jeepney: play a round' },
  { game: 'jeepney', state: 'question', label: 'Jeepney: steer and GO (q4)' },
  { game: 'jeepney', state: 'right', label: 'Jeepney: drove through the right arch (q4)' },
  { game: 'jeepney', state: 'wrong', label: 'Jeepney: drove through a wrong arch (q4)' },
  { game: 'jeepney', state: 'help-used', label: 'Jeepney: Buddy Help used, cones in one lane' },
  { game: 'jeepney', state: 'help-earned', label: 'Jeepney: 3 right in a row, a new help earned' },
  { game: 'jeepney', state: 'help-none', label: 'Jeepney: 0 helps left' },
  { game: 'jeepney', state: 'results', label: 'Jeepney: Results (Full jeep!)' },
  { game: 'jeepney', lesson: 'long-answers', label: 'Jeepney: long answers on the arches' },
  { game: 'talon', label: 'Talon: play a round' },
  { game: 'talon', state: 'question', label: 'Talon: hold to charge, let go to jump (q4)' },
  { game: 'talon', state: 'charge', label: 'Talon: charging, the landing dot swings' },
  { game: 'talon', state: 'miss', label: 'Talon: a free miss in the leaves' },
  { game: 'talon', state: 'right', label: 'Talon: landed on the right platform (q4)' },
  { game: 'talon', state: 'wrong', label: 'Talon: landed on a wrong platform (q4)' },
  { game: 'talon', state: 'help-used', label: 'Talon: Buddy Help used, one platform faded' },
  { game: 'talon', state: 'help-earned', label: 'Talon: 3 right in a row, a new help earned' },
  { game: 'talon', state: 'help-none', label: 'Talon: 0 helps left' },
  { game: 'talon', state: 'results', label: 'Talon: Results (Top of the bamboo!)' },
  { game: 'talon', lesson: 'long-answers', label: 'Talon: long answers on the signs' },
  { game: 'habulan', label: 'Eggscape! (Habulan): play a round' },
  { game: 'habulan', state: 'question', label: 'Eggscape! (Habulan): sneak to the right egg (q4)' },
  { game: 'habulan', state: 'right', label: 'Eggscape! (Habulan): the right egg hatched (q4)' },
  { game: 'habulan', state: 'wrong', label: 'Eggscape! (Habulan): an empty shell (q4)' },
  { game: 'habulan', state: 'help-used', label: 'Eggscape! (Habulan): Buddy Help used, one hen guards her egg' },
  { game: 'habulan', state: 'help-earned', label: 'Eggscape! (Habulan): 3 right in a row, a new help earned' },
  { game: 'habulan', state: 'results', label: 'Eggscape! (Habulan): Results (Full pen!)' },
  { game: 'habulan', lesson: 'long-answers', label: 'Eggscape! (Habulan): long answers on the signs' },
  { game: 'basaan', label: 'Basaan: play a round' },
  { game: 'basaan', state: 'question', label: 'Basaan: aim and spray the right mud blob (q4)' },
  { game: 'basaan', state: 'duck', label: 'Basaan: ducked behind the cart, refilling' },
  { game: 'basaan', state: 'splat', label: 'Basaan: a mud splat (one heart, never an answer)' },
  { game: 'basaan', state: 'right', label: 'Basaan: the right blob washed clean (q4)' },
  { game: 'basaan', state: 'wrong', label: 'Basaan: a wrong blob washed (q4)' },
  { game: 'basaan', state: 'help-used', label: 'Basaan: Buddy Help used, one blob gave up' },
  { game: 'basaan', state: 'help-earned', label: 'Basaan: 3 right in a row, a new help earned' },
  { game: 'basaan', state: 'results', label: 'Basaan: Results (Plaza clean!)' },
  { game: 'basaan', lesson: 'long-answers', label: 'Basaan: long answers on the signs' },
  { game: 'sipa', label: 'Sipa: play a round' },
  { game: 'sipa', state: 'serve', label: 'Sipa: the sipa on the bilao, ready to serve' },
  { game: 'sipa', state: 'question', label: 'Sipa: the sipa in the air (q4)' },
  { game: 'sipa', state: 'crack', label: 'Sipa: an answer brick cracked once' },
  { game: 'sipa', state: 'miss', label: 'Sipa: a missed sipa (one heart, never an answer)' },
  { game: 'sipa', state: 'right', label: 'Sipa: the right brick broken (q4)' },
  { game: 'sipa', state: 'wrong', label: 'Sipa: a wrong brick broken (q4)' },
  { game: 'sipa', state: 'help-used', label: 'Sipa: Buddy Help used, one brick turned to stone' },
  { game: 'sipa', state: 'help-earned', label: 'Sipa: 3 right in a row, a new help earned' },
  { game: 'sipa', state: 'results', label: 'Sipa: Results (Court clear!)' },
  { game: 'sipa', lesson: 'long-answers', label: 'Sipa: long answers on the bricks' },
  { game: 'flappy', label: 'Flappy Buddy: play a round' },
  { game: 'flappy', state: 'question', label: 'Flappy Buddy: flying through empty bamboo (q4)' },
  { game: 'flappy', state: 'wall', label: 'Flappy Buddy: the answer wall coming' },
  { game: 'flappy', state: 'miss', label: 'Flappy Buddy: a bump (one heart, never an answer)' },
  { game: 'flappy', state: 'right', label: 'Flappy Buddy: through the right gap (q4)' },
  { game: 'flappy', state: 'wrong', label: 'Flappy Buddy: a wrong gap, the dead end (q4)' },
  { game: 'flappy', state: 'help-used', label: 'Flappy Buddy: Buddy Help used, a banig closes a gap' },
  { game: 'flappy', state: 'help-earned', label: 'Flappy Buddy: 3 right in a row, a new help earned' },
  { game: 'flappy', state: 'results', label: 'Flappy Buddy: Results (Clear skies!)' },
  { game: 'flappy', lesson: 'long-answers', label: 'Flappy Buddy: long answers on the signs' },
  { game: 'quiz-show', state: 'help-ready', label: 'Buddy Help: a help ready (Quiz Show, q4)' },
  { game: 'quiz-show', state: 'help-used', label: 'Buddy Help: help used, one wrong choice knocked away (Quiz Show)' },
  { game: 'quiz-show', state: 'help-earned', label: 'Buddy Help: 3 right in a row, a new help earned (Quiz Show)' },
  { game: 'quiz-show', state: 'help-none', label: 'Buddy Help: 0 helps left (Quiz Show)' },
  { game: 'quiz-show', state: 'results', label: 'Buddy Help on Results: 7 of 8, 1 with the buddy’s help (Quiz Show)' },
  { game: 'quiz-show', lesson: 'long-answers', label: 'Quiz Show: long answers' },
  { game: 'match-up', lesson: 'long-answers', label: 'Pamingwit: long answers on the fish' },
  { game: 'fill-blank', lesson: 'long-answers', label: 'Fill the Blank: long words' },
]

/** /dev/all-games samples (see DevAllGamesScreen). */
const ALL_GAMES: { sample?: string; label: string }[] = [
  { sample: 'today', label: 'All games (sample, like the mockup: Quiz Show done)' },
  { sample: 'none', label: 'All games: no mission' },
  { sample: 'done', label: 'All games: mission done' },
  { sample: 'nomatch', label: 'All games: a lesson where Pamingwit is unavailable' },
  { sample: 'empty', label: 'All games: no lessons yet (the friendly empty card)' },
]

const isDemo = (v: string | null): v is DemoState => DEMO_STATES.includes(v as DemoState)

/** /dev/games: a link for each game and each state. */
export function DevGamesScreen() {
  return (
    <main className={styles.page}>
      <h1>Mini games (dev)</h1>
      <p>Sample Student: a girl with a purple fox called Mochi. Add &amp;lesson=mixed to use the Mixed Numbers cards, &amp;buddy=otter (or any buddy, or sparky) for another buddy.</p>
      <ul>
        {STATES.map((s) => (
          <li key={s.label}>
            <Link to={`/dev/play/${s.game}?from=dev${s.state ? `&state=${s.state}` : ''}${s.lesson ? `&lesson=${s.lesson}` : ''}`}>{s.label}</Link>
          </li>
        ))}
        <li>
          <Link to="/dev/lobby">The Lobby (All games opens the games page)</Link>
        </li>
      </ul>
      <h2>All games</h2>
      <ul>
        {ALL_GAMES.map((s) => (
          <li key={s.label}>
            <Link to={`/dev/all-games${s.sample ? `?sample=${s.sample}` : ''}`}>{s.label}</Link>
          </li>
        ))}
      </ul>
    </main>
  )
}

/** The dev games play the sample lessons, and the long-answers one (?lesson=long-answers). */
const DEV_LESSONS = [...SAMPLE_LESSONS, LONG_ANSWERS_LESSON, SYNONYMS_LESSON]

/** /dev/play/:gameId?state=…: a game with the sample Student, no login. */
export function DevPlayScreen() {
  const { gameId } = useParams()
  const [params] = useSearchParams()
  if (!isGameId(gameId) || !GAMES[gameId].built) return <Navigate to="/dev/games" replace />
  const state = params.get('state')
  // ?buddy=otter (any buddy) or ?buddy=sparky: try the games with another buddy.
  const buddy = params.get('buddy')
  const player =
    buddy === 'sparky'
      ? { ...ANA, buddyName: 'Sparky', look: { ...ANA.look, follower: 'sparky' }, badges: ['space'] }
      : isBuddyId(buddy)
        ? { ...ANA, buddy, buddyName: buddy[0].toUpperCase() + buddy.slice(1), look: { ...ANA.look, buddyColor: undefined, buddyExtra: undefined } }
        : ANA
  return <GameRoute gameId={gameId} player={player} lessons={DEV_LESSONS} base="/dev/play" lobby="/dev/lobby" games="/dev/all-games" demo={isDemo(state) ? state : undefined} />
}
