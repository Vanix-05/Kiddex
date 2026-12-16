import { useCallback, useEffect, useRef, useState } from 'react'
import { STREAK_FOR_HELP, streakLine } from '../buddyHelp'
import { FeedbackStrip } from '../FeedbackStrip'
import { GameFrame, ProgressPill, type DotState } from '../GameFrame'
import { MissionPill, ResultsBoard } from '../ResultsScreen'
import { useRoundEnd, useMastered, useStartLevel, type RoundSummary } from '../roundEnd'
import { LataScene } from '../scenes/LataScene'
import { decisionLine, makeResult } from '../session'
import type { AnswerRecord, GameProps } from '../types'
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
  type QuizRound,
} from '../quiz-show/quizRound'
import { TiradorBoard, type RangeMoment, type TiradorHandle } from './TiradorBoard'
import styles from './TiradorBoard.module.css'

const LETTERS = ['A', 'B', 'C', 'D'] as const
const GAME = 'tumbang-lata' as const

/** Dev states this game opens at (quiz moments; aim / fly / miss are the board's). */
const QUIZ_DEMOS: readonly QuizDemo[] = ['question', 'right', 'wrong', 'results', 'help-used', 'help-earned', 'help-none']

/** The most points in one round, kept in this browser (not in a Teacher preview). */
const BEST_KEY = 'kiddex.tirador.best'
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
 * The round's records: the same as Quiz Show's, with `tries` = the birds it
 * took. A bird that topples no sign is never an answer and never counts as wrong.
 */
const rangeRecords = (round: QuizRound, birds: readonly number[]): AnswerRecord[] =>
  records(round).map((r, i) => ({ ...r, tries: Math.max(1, birds[i] ?? 1) }))

/**
 * Tirador (the game id stays 'tumbang-lata'): Quiz Show's round (the same
 * multiple-choice cards, up to 8, untimed) as a physics slingshot game that
 * fills the whole screen. Each answer is a sign on top of a tower of bamboo,
 * crates and palayok. The Student pulls a maya bird back in the tirador and
 * lets go; the FIRST sign that falls is the answer. A shot that topples no
 * sign is never an answer, and birds never run out. Birds take turns: brown
 * maya, blue maya (tap to split into three), heavy maya. Points (knocked pieces,
 * plus a bonus for a right answer that gets bigger with fewer birds) last for
 * this round only; the most points is kept as a "best" in this browser.
 * Buddy Help: one wrong tower is tied down with a banig (it can't fall).
 * Keys: 1–4 aim at that sign, arrows adjust, Space flings (or splits),
 * Enter = Next / Got it, H = Buddy Help.
 */
export function TumbangLata({ player, lesson, cards, lessonCanPlay, demo, preview, leaveTo, onLeave, onPlayGame }: GameProps) {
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
  const [moment, setMoment] = useState<RangeMoment>(demo === 'miss' ? 'miss' : demo === 'aim' ? 'aim' : demo === 'fly' ? 'fly' : 'ready')
  const [points, setPoints] = useState(demo ? 120 : 0)
  // Birds flung per question (by question number − 1).
  const [birds, setBirds] = useState<number[]>([])
  const [best, setBest] = useState<{ points: number; isNew: boolean } | null>(() =>
    demo === 'results' ? { points: 1240, isNew: true } : null,
  )
  const board = useRef<TiradorHandle>(null)

  const q = current(round)
  const answered = q?.picked != null
  const asked = round.asked.length
  const rightSoFar = round.asked.filter((a) => a.right).length

  /** The first sign fell: that tower's answer is the answer. */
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

  const onBird = useCallback(() => {
    setBirds((list) => {
      const copy = [...list]
      copy[asked - 1] = (copy[asked - 1] ?? 0) + 1
      return copy
    })
  }, [asked])

  const goOn = useCallback(() => {
    if (!answered) return
    setConfetti(null)
    setMoment('ready')
    if (finished(round)) {
      const result = makeResult(round.id, GAME, lesson.id, topic, round.startedAt, Date.now(), rangeRecords(round, birds), round.help.used)
      setSummary(endRound(result, round.startLevel, !demo, setSummary))
      const before = preview || demo ? Infinity : readBest()
      if (!preview && !demo && points > before) saveBest(points)
      setBest({ points, isNew: points > before && points > 0 })
      setJump((j) => j + 1)
      setConfetti(1)
      return
    }
    setRound(next(round, Date.now()))
  }, [answered, round, lesson.id, topic, endRound, demo, preview, points, birds])

  const restart = () => {
    setSummary(null)
    setConfetti(null)
    setMoment('ready')
    setPoints(0)
    setBirds([])
    setBest(null)
    setRound(startQuiz(cards, levelFor(topic), Date.now(), Math.random, GAME, mastered))
  }

  /** Buddy Help: one wrong tower is tied down. False when the buddy can't help now. */
  const giveHelp = () => {
    const helped = takeBuddyHelp(round)
    if (helped === round) return false
    setRound(helped)
    return true
  }

  // Keys: 1–4 aim at that sign; Enter goes on. Arrows / Space are the board's.
  useEffect(() => {
    if (summary) return
    const onButton = () => document.activeElement instanceof HTMLButtonElement
    const onDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !q) return
      const i = ['1', '2', '3', '4'].indexOf(e.key)
      if (!answered && i >= 0 && i < q.choices.length) {
        e.preventDefault()
        if (!e.repeat) board.current?.aimAt(i)
      } else if (e.key === 'Enter' && answered && !onButton()) {
        e.preventDefault()
        goOn()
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
    scene: <LataScene />,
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
        kidLine="Tumba!"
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
        : `Tumba! That is ${rightSoFar} right so far.`
    : wrong
      ? 'Oops, that tower fell first. The right one has the green ring.'
      : moment === 'miss'
        ? 'Missed! Your answer is safe. Birds never run out, so fling again.'
        : moment === 'split'
          ? 'Split! Three little birds hit harder.'
          : moment === 'wobble'
            ? 'It is wobbling… the first sign to fall is your answer!'
            : moment === 'fly' && (birds[asked - 1] ?? 0) % 3 === 2
              ? 'A blue maya! Tap while it flies to split it into three.'
              : q.removed
                ? `Sniff, sniff… it is not ${LETTERS[q.choices.indexOf(q.removed)]}! I tied that tower down.`
                : asked <= 2
                  ? 'Drag back, then let go! The first sign to fall is your answer.'
                  : asked === 3
                    ? 'The heavy maya smashes through crates. Hit the bottom of a tower!'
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
  const boardDemo = !demo
    ? undefined
    : demo === 'aim' || demo === 'fly' || demo === 'miss' || demo === 'right' || demo === 'wrong'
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
      shortGameCorner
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
        <TiradorBoard
          key={`${round.id}-${asked}`}
          handle={board}
          q={q}
          number={asked}
          teacher={lesson.teacher}
          subject={q.card.subject}
          buddyName={player.buddyName}
          w={stage.w}
          h={stage.h}
          short={stage.short}
          touch={touch}
          calm={calm}
          paused={paused}
          points={points}
          onPoints={setPoints}
          onBird={onBird}
          onChoose={onChoose}
          onMoment={setMoment}
          demo={boardDemo}
        />
      }
    />
  )
}
