import { useCallback, useEffect, useRef, useState } from 'react'
import { STREAK_FOR_HELP, streakLine } from '../buddyHelp'
import { FeedbackStrip } from '../FeedbackStrip'
import { GameFrame, ProgressPill, type DotState } from '../GameFrame'
import { MissionPill, ResultsBoard } from '../ResultsScreen'
import { useRoundEnd, useMastered, useStartLevel, type RoundSummary } from '../roundEnd'
import { GroveScene } from '../scenes/GroveScene'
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
import { TalonBoard, type TalonHandle } from './TalonBoard'
import styles from './TalonBoard.module.css'

const LETTERS = ['A', 'B', 'C', 'D'] as const
const GAME = 'talon' as const

/** Dev states this game opens at ('charge' and 'miss' are the question, with the board in that moment). */
const TALON_DEMOS: readonly QuizDemo[] = ['question', 'right', 'wrong', 'results', 'help-used', 'help-earned', 'help-none']
const BOARD_DEMOS = ['charge', 'miss'] as const

/**
 * Talon ("jump"): Quiz Show's round (the same multiple-choice cards, up to 8,
 * untimed) in a bamboo grove at dusk. The Student's own buddy stands on a
 * stump; each answer hangs under a bamboo platform. Hold to charge (a dot
 * swings back and forth to show where the buddy will land: no timer), let go
 * to jump. Landing on a platform is the answer (one per question, tries = 1);
 * a jump that lands anywhere else is a free miss: the buddy hops back and
 * tries again. Buddy Help fades one wrong platform (it can't be landed on).
 * The buddy jumps in the board, so it leaves its spot on the left (its speech
 * bubble and Buddy Help stay there).
 * Keys: hold Space or ↑ to charge, let go to jump; 1–4 or A–D jump straight
 * to that platform; Enter = Next / Got it; H = Buddy Help (GameFrame).
 */
export function Talon({ player, lesson, cards, lessonCanPlay, demo, preview, leaveTo, onLeave, onPlayGame }: GameProps) {
  const stage = useStageFit()
  const calm = useCalmMotion()
  const levelFor = useStartLevel(preview)
  const mastered = useMastered(preview)
  const endRound = useRoundEnd(GAME, lessonCanPlay, preview)
  const topic = cards[0]?.topic ?? lesson.name
  const boardDemo = BOARD_DEMOS.find((d) => d === demo)

  const [round, setRound] = useState(() => {
    const now = Date.now()
    if (!demo) return startQuiz(cards, levelFor(topic), now, Math.random, GAME, mastered)
    const at = TALON_DEMOS.find((d) => d === demo) ?? 'question'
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
  const [misses, setMisses] = useState(boardDemo === 'miss' ? 1 : 0)
  const [paused, setPaused] = useState(false)
  const board = useRef<TalonHandle>(null)

  const q = current(round)
  const answered = q?.picked != null
  const asked = round.asked.length
  const rightSoFar = round.asked.filter((a) => a.right).length

  /** The buddy landed on platform i: its answer is the answer. */
  const onLand = useCallback(
    (index: number) => {
      if (!q || q.picked !== null) return
      const choice = q.choices[index]
      if (choice === undefined || choice === q.removed) return
      const nextRound = answer(round, choice, Date.now())
      if (nextRound === round) return
      setRound(nextRound)
      if (nextRound.helpEvent === 'earned') setGlow((g) => g + 1)
      if (current(nextRound).right) {
        setConfetti((c) => (c ?? 0) + 1)
      } else {
        setConfetti(null)
      }
    },
    [q, round],
  )

  const goOn = useCallback(() => {
    if (!answered) return
    setConfetti(null)
    setMisses(0)
    if (finished(round)) {
      const result = makeResult(round.id, GAME, lesson.id, topic, round.startedAt, Date.now(), records(round), round.help.used)
      setSummary(endRound(result, round.startLevel, !demo, setSummary))
      setJump((j) => j + 1)
      setConfetti(1)
      return
    }
    setRound(next(round, Date.now()))
  }, [answered, round, lesson.id, topic, endRound, demo])

  const restart = () => {
    setSummary(null)
    setConfetti(null)
    setMisses(0)
    setRound(startQuiz(cards, levelFor(topic), Date.now(), Math.random, GAME, mastered))
  }

  /** Buddy Help: one wrong platform fades. False when the buddy can't help now. */
  const giveHelp = () => {
    const helped = takeBuddyHelp(round)
    if (helped === round) return false
    setRound(helped)
    return true
  }

  // Keys: hold Space / ↑ to charge, let go to jump; 1–4 / A–D jump to that platform; Enter goes on.
  useEffect(() => {
    if (summary) return
    const onButton = () => document.activeElement instanceof HTMLButtonElement
    const isHold = (e: KeyboardEvent) => e.key === 'ArrowUp' || (e.key === ' ' && !onButton())
    const onDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !q) return
      const k = e.key.toLowerCase()
      const i = ['1', '2', '3', '4'].indexOf(k) >= 0 ? Number(k) - 1 : ['a', 'b', 'c', 'd'].indexOf(k)
      if (!answered && i >= 0 && i < q.choices.length) {
        e.preventDefault()
        if (!e.repeat) board.current?.jumpTo(i)
      } else if (!answered && isHold(e)) {
        e.preventDefault()
        if (!e.repeat) board.current?.press()
      } else if (e.key === 'Enter' && answered && !onButton()) {
        e.preventDefault()
        goOn()
      }
    }
    const onUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === ' ') board.current?.release()
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
    }
  }, [q, answered, goOn, summary])

  const slots = slotsFor(stage)
  const common = {
    game: GAME,
    lessonName: lesson.name,
    stage,
    calm,
    scene: <GroveScene />,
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
        kidLine="Top of the bamboo!"
        board={
          <div className={styles.resultsFrame} data-short={stage.short || undefined} style={{ width: slots.tall.w, height: slots.tall.h }}>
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

  // The buddy says every line, from inside the board.
  const buddyLine = right
    ? round.helpEvent === 'earned'
      ? '3 in a row! You earned a Buddy Help.'
      : round.helpEvent === 'full'
        ? '3 in a row! Great job!'
        : `Talon! That is ${rightSoFar} right so far.`
    : wrong
      ? 'Whoa, that one was wobbly! Now we know.'
      : q.removed
        ? `Sniff, sniff… it is not ${LETTERS[q.choices.indexOf(q.removed)]}! I won’t jump there.`
        : misses > 0
          ? 'Boing! A miss is free. Try again!'
          : asked === 1
            ? 'Hold to charge, let go to jump! The dot shows where I land.'
            : round.help.helps > 0
              ? 'Take your time. Tap Buddy Help if you get stuck!'
              : 'Take your time. There is no timer.'

  const blocked = helpBlocked(round)
  const help = {
    count: round.help.helps,
    streak: round.helpEvent ? STREAK_FOR_HELP : round.help.streak,
    line: blocked === 'two-choices' && round.help.helps > 0 ? 'Can’t help on this one' : streakLine(round.help, round.helpEvent),
    disabled: blocked === 'none-left' || blocked === 'used' || blocked === 'two-choices' || answered,
    glow,
    onUse: giveHelp,
  }

  return (
    <GameFrame
      {...common}
      mode="play"
      fillBoard
      onPause={setPaused}
      buddyInBoard
      progress={<ProgressPill label={`Question ${asked} of ${round.total}`} dots={dots} />}
      spotlight={!!right}
      confetti={right ? confetti : null}
      buddyLine={buddyLine}
      help={help}
      happy={!!right}
      jump={jump}
      kidLine={right ? 'Yay!' : undefined}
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
        <TalonBoard
          key={`${round.id}-${asked}`}
          handle={board}
          q={q}
          number={asked}
          teacher={lesson.teacher}
          subject={q.card.subject}
          player={player}
          w={slots.fill.w}
          h={slots.fill.h}
          short={stage.short}
          calm={calm}
          scale={stage.scale}
          paused={paused}
          climbed={rightSoFar}
          total={round.total}
          first={asked === 1}
          demo={boardDemo}
          onMiss={() => setMisses((m) => m + 1)}
          onLand={onLand}
        />
      }
    />
  )
}
