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
import { RunnerBoard, type RoadHandle } from './RunnerBoard'
import styles from './RunnerBoard.module.css'

const LETTERS = ['A', 'B', 'C', 'D'] as const
const GAME = 'jeepney' as const

/** Dev states this game opens at. */
const JEEP_DEMOS: readonly QuizDemo[] = ['question', 'right', 'wrong', 'results', 'help-used', 'help-earned', 'help-none']

/** The best coin score, kept in this browser (not in a Teacher preview). */
const BEST_KEY = 'kiddex.jeepney.best'
function readBest(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0
  } catch {
    return 0
  }
}
function saveBest(coins: number) {
  try {
    localStorage.setItem(BEST_KEY, String(coins))
  } catch {
    // Private mode: no best score kept.
  }
}

/**
 * Jeepney: Quiz Show's round (the same multiple-choice cards, up to 8, untimed)
 * as a runner on a road seen from above (RunnerBoard). The road never stops:
 * between questions the Student changes lanes to pick up coins and dodge
 * potholes, chickens and tricycles. Then the question shows and four bamboo
 * arches, one per lane, carry the answers down the road. Steer into a lane and
 * press GO!: the jeepney drives through that arch, and its answer is the answer.
 * Without GO!, the road stops with the arches in front and waits (no timer).
 * One GO! per question (tries = 1). Buddy Help puts traffic cones in one wrong
 * lane. Coins and bumps never change the answers (only the coin score and combo).
 * Keys: ← → steer, 1–4 or A–D steer to that lane, ↑ or Space = GO!,
 * Enter = Next / Got it, H = Buddy Help (GameFrame).
 */
export function Jeepney({ player, lesson, cards, lessonCanPlay, demo, preview, leaveTo, onLeave, onPlayGame }: GameProps) {
  const stage = useStageFit()
  const calm = useCalmMotion()
  // A Teacher preview starts on easy and saves nothing (roundEnd.ts).
  const levelFor = useStartLevel(preview)
  const mastered = useMastered(preview)
  const endRound = useRoundEnd(GAME, lessonCanPlay, preview)
  const topic = cards[0]?.topic ?? lesson.name

  const [round, setRound] = useState(() => {
    const now = Date.now()
    if (!demo) return startQuiz(cards, levelFor(topic), now, Math.random, GAME, mastered)
    const at = JEEP_DEMOS.find((d) => d === demo) ?? 'question'
    return demoQuiz(cards, levelFor(topic), at, now, GAME)
  })
  // Dev Results screen: the played-out demo round, not saved.
  const [summary, setSummary] = useState<RoundSummary | null>(() =>
    demo === 'results'
      ? endRound(makeResult(round.id, GAME, lesson.id, topic, round.startedAt, round.startedAt, records(round), round.help.used), round.startLevel, false)
      : null,
  )
  const [jump, setJump] = useState(0)
  const [confetti, setConfetti] = useState<number | null>(demo === 'right' || demo === 'help-earned' || demo === 'results' ? 1 : null)
  // A new number: the Buddy Help button glows (a help was just earned).
  const [glow, setGlow] = useState(demo === 'help-earned' ? 1 : 0)
  const board = useRef<RoadHandle>(null)
  // The question shows on the road (Buddy Help works only then).
  const [asking, setAsking] = useState(false)
  const [bumps, setBumps] = useState(0)
  const [paused, setPaused] = useState(false)
  const coins = useRef(0)
  const [best, setBest] = useState<{ coins: number; isNew: boolean } | null>(() => (demo === 'results' ? { coins: 312, isNew: true } : null))

  const q = current(round)
  const answered = q?.picked != null
  const asked = round.asked.length
  const rightSoFar = round.asked.filter((a) => a.right).length

  /** The jeepney drove through lane i's arch: its answer is the answer. */
  const onPick = useCallback(
    (index: number) => {
      if (!q || q.picked !== null) return
      const choice = q.choices[index]
      if (choice === undefined || choice === q.removed) return
      const nextRound = answer(round, choice, Date.now())
      if (nextRound === round) return
      setRound(nextRound)
      if (nextRound.helpEvent === 'earned') setGlow((g) => g + 1)
      if (current(nextRound).right) {
        setJump((j) => j + 1)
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
    if (finished(round)) {
      const before = preview ? Infinity : readBest()
      if (!preview && coins.current > before) saveBest(coins.current)
      setBest({ coins: coins.current, isNew: !preview && coins.current > before && coins.current > 0 })
      const result = makeResult(round.id, GAME, lesson.id, topic, round.startedAt, Date.now(), records(round), round.help.used)
      setSummary(endRound(result, round.startLevel, !demo, setSummary))
      setJump((j) => j + 1)
      setConfetti(1)
      return
    }
    setRound(next(round, Date.now()))
  }, [answered, round, lesson.id, topic, endRound, demo, preview])

  const restart = () => {
    setSummary(null)
    setConfetti(null)
    setAsking(false)
    setBest(null)
    coins.current = 0
    setRound(startQuiz(cards, levelFor(topic), Date.now(), Math.random, GAME, mastered))
  }

  /** Buddy Help: cones in one wrong lane. False when the buddy can't help now. */
  const giveHelp = () => {
    const helped = takeBuddyHelp(round)
    if (helped === round) return false
    setRound(helped)
    return true
  }

  // Keys: ← → steer, 1–4 / A–D steer to that lane, ↑ / Space = GO!, Enter goes on.
  useEffect(() => {
    if (summary) return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !q) return
      const k = e.key.toLowerCase()
      const i = ['1', '2', '3', '4'].indexOf(k) >= 0 ? Number(k) - 1 : ['a', 'b', 'c', 'd'].indexOf(k)
      if (!answered && i >= 0 && i < q.choices.length) {
        e.preventDefault()
        board.current?.steer(i)
      } else if (!answered && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault()
        board.current?.step(e.key === 'ArrowLeft' ? -1 : 1)
      } else if (!answered && (e.key === 'ArrowUp' || (e.key === ' ' && !(document.activeElement instanceof HTMLButtonElement)))) {
        e.preventDefault()
        board.current?.go()
      } else if (e.key === 'Enter' && answered && !(document.activeElement instanceof HTMLButtonElement)) {
        e.preventDefault()
        goOn()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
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
    onPause: setPaused,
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
        kidLine="Full jeep!"
        board={
          <div className={styles.resultsFrame} data-short={stage.short || undefined} style={{ width: slots.tall.w, height: slots.tall.h }}>
            {best && (
              <p className={styles.best} data-short={stage.short || undefined}>
                <span className={styles.bestCoin} aria-hidden="true" />
                {best.coins} {best.coins === 1 ? 'coin' : 'coins'}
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

  // The buddy says every line (Ollie isn't in the games).
  const buddyLine = right
    ? round.helpEvent === 'earned'
      ? '3 in a row! You earned a Buddy Help.'
      : round.helpEvent === 'full'
        ? '3 in a row! Great job!'
        : `Beep beep! That is ${rightSoFar} right so far.`
    : wrong
      ? 'Oops, wrong way! Now we know this one.'
      : !asking
        ? bumps > 0
          ? 'Oof! A bump only breaks your combo.'
          : asked === 1
            ? 'Grab the coins! Watch out for potholes!'
            : 'Here comes the next one. Keep driving!'
        : q.removed
        ? `Sniff, sniff… it is not ${LETTERS[q.choices.indexOf(q.removed)]}! I blocked that lane.`
        : asked === 1
          ? 'Steer into your answer, then press GO! No rush, I can wait.'
          : round.help.helps > 0
            ? 'Take your time. Tap me if you get stuck!'
            : 'Take your time. There is no timer.'

  // Buddy Help: once per question, before it's answered; never down to fewer than 2 lanes.
  const blocked = helpBlocked(round)
  const help = {
    count: round.help.helps,
    // Just finished 3 in a row: the dots show full for that moment.
    streak: round.helpEvent ? STREAK_FOR_HELP : round.help.streak,
    line: blocked === 'two-choices' && round.help.helps > 0 ? 'Can’t help on this one' : streakLine(round.help, round.helpEvent),
    // After an answer it stays orange (nothing to help with until the next question).
    disabled: !asking || blocked === 'none-left' || blocked === 'used' || blocked === 'two-choices',
    glow,
    onUse: giveHelp,
  }

  return (
    <GameFrame
      {...common}
      mode="play"
      fillBoard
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
        <RunnerBoard
          key={round.id}
          handle={board}
          q={q}
          number={asked}
          teacher={lesson.teacher}
          subject={q.card.subject}
          buddyName={player.buddyName}
          w={slots.fill.w}
          h={slots.fill.h}
          short={stage.short}
          calm={calm}
          scale={stage.scale}
          askFirst={!!demo}
          paused={paused}
          onPick={onPick}
          onAsking={(a) => {
            setAsking(a)
            if (a) setBumps(0)
          }}
          onCoins={(n) => {
            coins.current = n
          }}
          onBump={() => setBumps((b) => b + 1)}
        />
      }
    />
  )
}
