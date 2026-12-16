import { useCallback, useEffect, useRef, useState } from 'react'
import { STREAK_FOR_HELP, streakLine } from '../buddyHelp'
import { FeedbackStrip } from '../FeedbackStrip'
import { GameFrame, ProgressPill, type DotState } from '../GameFrame'
import { MissionPill, ResultsBoard } from '../ResultsScreen'
import { useRoundEnd, useMastered, useStartLevel, type RoundSummary } from '../roundEnd'
import { StreetScene } from '../scenes/StreetScene'
import { decisionLine, makeResult } from '../session'
import type { GameProps } from '../types'
import { slotsFor, useCalmMotion, useStageFit } from '../useStage'
import {
  answer,
  current,
  demoQuiz,
  finished,
  helpBlocked,
  next,
  records,
  startQuiz,
  takeBuddyHelp,
  type QuizDemo,
} from '../quiz-show/quizRound'
import { FlappyBoard, type Carry, type FlightMoment, type FlappyHandle } from './FlappyBoard'
import styles from './FlappyBuddy.module.css'

const LETTERS = ['A', 'B', 'C', 'D'] as const
const GAME = 'flappy' as const

/** Dev states this game opens at (quiz moments; wall / miss are the board's). */
const QUIZ_DEMOS: readonly QuizDemo[] = ['question', 'right', 'wrong', 'results', 'help-used', 'help-earned', 'help-none']

/** The most points in one round, kept in this browser (not in a Teacher preview). */
const BEST_KEY = 'kiddex.flappy.best'
function readBest(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0
  } catch {
    return 0
  }
}
function saveBest(points: number) {
  try {
    localStorage.setItem(BEST_KEY, String(points))
  } catch {
    // Private mode: no best kept.
  }
}

/**
 * Flappy Buddy: Quiz Show's round (the same multiple-choice cards, up to 8,
 * untimed) as a tap-to-flap flyer over the beach, filling the whole screen.
 * The Student's own buddy wears strapped-on bamboo-and-paper wings; each tap
 * flaps them. Everything scrolls nonstop: bamboo columns (poles from above and
 * below, one gap, a star in it) keep coming while the Student reads, until
 * they tap Ready (untimed). Then the answer wall: one gap per answer, a sign
 * by each. Flying through a gap is the answer: the right one flies on
 * ("Swak!"), a wrong one ends at a bamboo gate (a dead end). Bumping bamboo or
 * the sea costs a heart, never an answer. Points (stars, golden shells, right
 * answers) and hearts last for this round only; the most points is kept as a
 * "best" in this browser. Buddy Help: a banig closes one wrong gap.
 * Keys: Space / Up / W flap, Enter = Ready / Next / Got it, 1–4 fly to that
 * gap once the wall is next, H = Buddy Help.
 */
export function FlappyBuddy({ player, lesson, cards, lessonCanPlay, demo, preview, leaveTo, onLeave, onPlayGame }: GameProps) {
  const stage = useStageFit()
  const calm = useCalmMotion()
  const levelFor = useStartLevel(preview)
  const mastered = useMastered(preview)
  const endRound = useRoundEnd(GAME, lessonCanPlay, preview)
  const topic = cards[0]?.topic ?? lesson.name
  const [touch] = useState(() => stage.short || (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches))

  const [round, setRound] = useState(() => {
    const now = Date.now()
    if (!demo) return startQuiz(cards, levelFor(topic), now, Math.random, GAME, mastered)
    const at = QUIZ_DEMOS.find((d) => d === demo) ?? 'question'
    return demoQuiz(cards, levelFor(topic), at, now, GAME)
  })
  const [summary, setSummary] = useState<RoundSummary | null>(() =>
    demo === 'results'
      ? endRound(makeResult(round.id, GAME, lesson.id, topic, round.startedAt, round.startedAt, records(round), round.help.used), round.startLevel, false)
      : null,
  )
  const [jump, setJump] = useState(0)
  const [confetti, setConfetti] = useState<number | null>(demo === 'right' || demo === 'help-earned' || demo === 'results' ? 1 : null)
  const [glow, setGlow] = useState(demo === 'help-earned' ? 1 : 0)
  const [paused, setPaused] = useState(false)
  const [moment, setMoment] = useState<FlightMoment>(demo === 'miss' ? 'bonk' : demo === 'wall' || demo === 'help-used' ? 'wall' : 'cruise')
  const [carry, setCarry] = useState<Carry | null>(null)
  const [best, setBest] = useState<{ points: number; isNew: boolean } | null>(() =>
    demo === 'results' ? { points: 860, isNew: true } : null,
  )
  const board = useRef<FlappyHandle>(null)

  const q = current(round)
  const answered = q?.picked != null
  const asked = round.asked.length
  const rightSoFar = round.asked.filter((a) => a.right).length

  /** The buddy flew through an answer gap: its answer is the answer. */
  const onChoose = useCallback(
    (index: number) => {
      if (!q || q.picked !== null) return
      const choice = q.choices[index]
      if (choice === undefined || choice === q.removed) return
      const nextRound = answer(round, choice, Date.now())
      if (nextRound === round) return
      setRound(nextRound)
      if (nextRound.helpEvent === 'earned') setGlow((g) => g + 1)
      if (current(nextRound).right) setConfetti((c) => (c ?? 0) + 1)
      else setConfetti(null)
    },
    [q, round],
  )
  const points = carry?.points ?? (demo ? 380 : 0)

  const goOn = useCallback(() => {
    if (!answered) return
    setConfetti(null)
    setMoment('cruise')
    if (finished(round)) {
      const result = makeResult(round.id, GAME, lesson.id, topic, round.startedAt, Date.now(), records(round), round.help.used)
      setSummary(endRound(result, round.startLevel, !demo, setSummary))
      const before = preview || demo ? Infinity : readBest()
      if (!preview && !demo && points > before) saveBest(points)
      setBest({ points, isNew: points > before && points > 0 })
      setJump((j) => j + 1)
      setConfetti(1)
      return
    }
    setRound(next(round, Date.now()))
  }, [answered, round, lesson.id, topic, endRound, demo, preview, points])

  const restart = () => {
    setSummary(null)
    setConfetti(null)
    setMoment('cruise')
    setCarry(null)
    setBest(null)
    setRound(startQuiz(cards, levelFor(topic), Date.now(), Math.random, GAME, mastered))
  }

  /** Buddy Help: a banig closes one wrong gap. False when the buddy can't help now. */
  const giveHelp = () => {
    const helped = takeBuddyHelp(round)
    if (helped === round) return false
    setRound(helped)
    return true
  }

  // Keys: 1–4 fly to that gap; Enter = Ready, then Next / Got it. Flap keys are the board's.
  useEffect(() => {
    if (summary) return
    const onButton = () => document.activeElement instanceof HTMLButtonElement
    const onDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !q) return
      const i = ['1', '2', '3', '4'].indexOf(e.key)
      if (!answered && i >= 0 && i < q.choices.length) {
        e.preventDefault()
        if (!e.repeat) board.current?.steerTo(i)
      } else if (e.key === 'Enter' && !onButton()) {
        e.preventDefault()
        if (answered) goOn()
        else board.current?.ready()
      }
    }
    window.addEventListener('keydown', onDown)
    return () => window.removeEventListener('keydown', onDown)
  }, [q, answered, goOn, summary])

  const slots = slotsFor(stage)
  const common = {
    game: GAME,
    lessonName: lesson.name,
    stage,
    calm,
    scene: <StreetScene />,
    player,
    preview,
    onRestart: restart,
    onLeave,
  }

  if (summary) {
    const wrong = round.asked.filter((a) => !a.right).slice(0, 2)
    return (
      <GameFrame
        {...common}
        mode="results"
        progress={
          summary.mission.games.length > 0 ? <MissionPill games={summary.mission.games} done={summary.mission.done} next={summary.nextGame} /> : null
        }
        tallBoard
        spotlight
        confetti={confetti}
        buddyLine={decisionLine(summary.decision, summary.right, summary.total)}
        happy
        jump={jump}
        kidLine="Clear skies!"
        board={
          <div className={styles.resultsFrame} data-short={stage.short || undefined} style={{ width: slots.tall.w, height: slots.tall.h }}>
            {best && (
              <p className={styles.best} data-short={stage.short || undefined}>
                {best.points} points
                {best.isNew && <span className={styles.bestNew}>New best!</span>}
              </p>
            )}
            <ResultsBoard
              game={GAME}
              leaveTo={leaveTo}
              preview={preview}
              buddyName={player.buddyName}
              summary={summary}
              compact={stage.short}
              lookAgain={wrong.map((a) => ({ prompt: a.card.prompt, answer: a.card.answer }))}
              onPlayAgain={restart}
              onNext={() => (summary.nextGame ? onPlayGame(summary.nextGame) : onLeave())}
            />
          </div>
        }
      />
    )
  }

  const dots: DotState[] = Array.from({ length: round.total }, (_, i) => {
    const a = round.asked[i]
    if (!a) return 'todo'
    if (a.picked === null) return 'current'
    return a.right ? 'right' : 'wrong'
  })
  const right = answered && q.right
  const wrong = answered && !q.right

  const buddyLine = right
    ? round.helpEvent === 'earned'
      ? '3 in a row! You earned a Buddy Help.'
      : round.helpEvent === 'full'
        ? '3 in a row! Great job!'
        : `Swak! That is ${rightSoFar} right so far.`
    : wrong
      ? 'Dead end! The right gap has the green ring.'
      : moment === 'bonk'
        ? 'Bonk! I lost a heart, but your answer is safe. Keep flapping!'
        : moment === 'splash'
          ? 'Splash! Too low. Your answer is safe. Flap a little more!'
          : moment === 'wiped'
            ? 'Out of hearts! Your hearts are back, but some points fell in the sea.'
            : q.removed
              ? `Sniff, sniff… not ${LETTERS[q.choices.indexOf(q.removed)]}! I closed that gap.`
              : moment === 'wall' || moment === 'stuck'
                ? 'Here is the answer wall. Fly through the gap with your answer!'
                : moment === 'ready'
                  ? 'Get ready, the answer wall is coming!'
                  : asked <= 1
                    ? touch
                      ? 'Tap to flap my wings! Fly through the gaps and grab the stars.'
                      : 'Click or press Space to flap my wings! Fly through the gaps and grab the stars.'
                    : asked === 2
                      ? 'Read the question while we fly. Tap Ready when you want the answer wall!'
                      : round.help.helps > 0
                        ? 'Take your time. Tap Buddy Help if you get stuck!'
                        : 'Take your time. Bamboo keeps coming until you tap Ready.'

  const blocked = helpBlocked(round)
  const help = {
    count: round.help.helps,
    streak: round.helpEvent ? STREAK_FOR_HELP : round.help.streak,
    line: blocked === 'two-choices' && round.help.helps > 0 ? 'Can’t help on this one' : streakLine(round.help, round.helpEvent),
    disabled: blocked === 'none-left' || blocked === 'used' || blocked === 'two-choices' || answered,
    glow,
    onUse: giveHelp,
  }
  const boardDemo = !demo
    ? undefined
    : demo === 'wall' || demo === 'miss' || demo === 'right' || demo === 'wrong'
      ? demo
      : demo === 'help-used'
        ? ('help' as const)
        : ('question' as const)

  return (
    <GameFrame
      {...common}
      mode="play"
      onPause={setPaused}
      fullBoard
      buddyInBoard
      progress={<ProgressPill label={`Question ${asked} of ${round.total}`} dots={dots} />}
      spotlight={false}
      confetti={right ? confetti : null}
      buddyLine={buddyLine}
      help={help}
      happy={!!right}
      jump={jump}
      strip={
        right ? (
          <FeedbackStrip key={`ok${asked}`} tone="right" title="Correct!" action={finished(round) ? 'See results' : 'Next'} onAction={goOn}>
            {q.card.explanation}
          </FeedbackStrip>
        ) : wrong ? (
          <FeedbackStrip key={`no${asked}`} tone="hint" title={`Not quite. The answer is ${q.card.answer}.`} action="Got it" onAction={goOn}>
            {q.card.explanation && (
              <>
                <b>Why:</b> {q.card.explanation}
              </>
            )}
          </FeedbackStrip>
        ) : null
      }
      board={
        <FlappyBoard
          key={round.id}
          handle={board}
          q={q}
          number={asked}
          teacher={lesson.teacher}
          subject={q.card.subject}
          player={player}
          w={stage.w}
          h={stage.h}
          short={stage.short}
          touch={touch}
          calm={calm}
          paused={paused}
          carry={carry}
          onCarry={setCarry}
          onChoose={onChoose}
          onMoment={setMoment}
          demo={boardDemo}
        />
      }
    />
  )
}
