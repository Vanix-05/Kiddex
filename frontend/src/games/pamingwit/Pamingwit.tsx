import { useCallback, useEffect, useRef, useState } from 'react'
import { STREAK_FOR_HELP, streakLine } from '../buddyHelp'
import { FeedbackStrip } from '../FeedbackStrip'
import { GameFrame, ProgressPill, type DotState } from '../GameFrame'
import { MissionPill, ResultsBoard } from '../ResultsScreen'
import { useRoundEnd, useMastered, useStartLevel, type RoundSummary } from '../roundEnd'
import { PondScene } from '../scenes/PondScene'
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
import { AUTO_AIM_AFTER } from '../tumbang-lata/throw'
import { pairsAsChoices } from './fishCards'
import { FishBoard, type FishHandle } from './FishBoard'
import styles from './FishBoard.module.css'

const LETTERS = ['A', 'B', 'C', 'D'] as const
// Pamingwit's id is 'match-up': it replaced Match Up and plays the same pair cards (session.ts).
const GAME = 'match-up' as const

/** Dev states this game opens at (whiff: question 4 after one cast that caught nothing). */
const FISH_DEMOS: readonly QuizDemo[] = ['question', 'right', 'wrong', 'results', 'help-used', 'help-earned', 'help-none']

/**
 * The round's records: the same as Quiz Show's, with `tries` = the casts it
 * took (misses included). A miss is never an answer and never counts as wrong.
 */
const fishRecords = (round: QuizRound, casts: readonly number[]): AnswerRecord[] =>
  records(round).map((r, i) => ({ ...r, tries: Math.max(1, casts[i] ?? 1) }))

/**
 * Pamingwit (fishing): the lesson's pair cards, one per question (up to 8,
 * untimed). The word is on the card; each fish carries one answer (this pair's
 * and up to 3 other pairs'). The Student pulls back and lets go to cast (the
 * same pull as Tumbang Lata's throw); the first fish that bites is the answer.
 * A cast that lands in open water is a miss: nothing is recorded. After 2
 * misses on one question, the aim snaps to the nearest fish. Buddy Help sends
 * one wrong fish away. Keys: 1–4 or A–D cast at that fish, Enter = Next /
 * Got it, H = Buddy Help (GameFrame).
 */
export function Pamingwit({ player, lesson, cards, lessonCanPlay, demo, preview, leaveTo, onLeave, onPlayGame }: GameProps) {
  const stage = useStageFit()
  const calm = useCalmMotion()
  // A Teacher preview starts on easy and saves nothing (roundEnd.ts).
  const levelFor = useStartLevel(preview)
  const mastered = useMastered(preview)
  const endRound = useRoundEnd(GAME, lessonCanPlay, preview)
  const topic = cards[0]?.topic ?? lesson.name
  // Each pair with its fish: its own answer and up to 3 others (picked once per game screen).
  const [fishCards] = useState(() => pairsAsChoices(cards))

  const [round, setRound] = useState(() => {
    const now = Date.now()
    if (!demo) return startQuiz(fishCards, levelFor(topic), now, Math.random, GAME, mastered)
    const at = FISH_DEMOS.find((d) => d === demo) ?? 'question'
    return demoQuiz(fishCards, levelFor(topic), at, now, GAME)
  })
  // Casts and misses per question (by question number − 1).
  const [casts, setCasts] = useState<number[]>(() => (demo === 'whiff' ? [1, 1, 1, 1] : []))
  const [misses, setMisses] = useState<number[]>(() => (demo === 'whiff' ? [0, 0, 0, 1] : []))
  // Dev Results screen: the played-out demo round, not saved.
  const [summary, setSummary] = useState<RoundSummary | null>(() =>
    demo === 'results'
      ? endRound(makeResult(round.id, GAME, lesson.id, topic, round.startedAt, round.startedAt, fishRecords(round, []), round.help.used), round.startLevel, false)
      : null,
  )
  const [jump, setJump] = useState(0)
  const [confetti, setConfetti] = useState<number | null>(demo === 'right' || demo === 'help-earned' || demo === 'results' ? 1 : null)
  // A new number: the Buddy Help button glows (a help was just earned).
  const [glow, setGlow] = useState(demo === 'help-earned' ? 1 : 0)
  const board = useRef<FishHandle>(null)
  // The question the game opened on (its first fish isn't focused; later ones are).
  const [firstAsked] = useState(() => round.asked.length)

  const q = current(round)
  const answered = q?.picked != null
  const asked = round.asked.length
  const at = asked - 1
  const missesNow = misses[at] ?? 0
  const rightSoFar = round.asked.filter((a) => a.right).length

  const countCast = (list: number[]) => {
    const copy = [...list]
    copy[at] = (copy[at] ?? 0) + 1
    return copy
  }

  /** A fish bit: its answer is the answer for this question. */
  const onCatch = useCallback(
    (index: number) => {
      if (!q || q.picked !== null) return
      const choice = q.choices[index]
      setCasts(countCast)
      // The buddy sent this fish away mid-cast: it can't bite, so it's a miss.
      if (choice === undefined || choice === q.removed) {
        setMisses(countCast)
        return
      }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [q, round, at],
  )

  /** A miss: not an answer. Counted as a cast (tries), and toward auto-aim. */
  const onMiss = useCallback(() => {
    setCasts(countCast)
    setMisses(countCast)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at])

  const goOn = useCallback(() => {
    if (!answered) return
    setConfetti(null)
    if (finished(round)) {
      const result = makeResult(round.id, GAME, lesson.id, topic, round.startedAt, Date.now(), fishRecords(round, casts), round.help.used)
      setSummary(endRound(result, round.startLevel, !demo, setSummary))
      setJump((j) => j + 1)
      setConfetti(1)
      return
    }
    setRound(next(round, Date.now()))
  }, [answered, round, lesson.id, topic, endRound, demo, casts])

  const restart = () => {
    setSummary(null)
    setConfetti(null)
    setCasts([])
    setMisses([])
    setRound(startQuiz(pairsAsChoices(cards), levelFor(topic), Date.now(), Math.random, GAME, mastered))
  }

  /** Buddy Help: one wrong fish sent away. False when the buddy can't help now. */
  const giveHelp = () => {
    const helped = takeBuddyHelp(round)
    if (helped === round) return false
    setRound(helped)
    return true
  }

  // Keys: 1–4 / A–D cast at that fish, Enter goes on (the strip's button also has focus).
  useEffect(() => {
    if (summary) return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !q) return
      const k = e.key.toLowerCase()
      const i = ['1', '2', '3', '4'].indexOf(k) >= 0 ? Number(k) - 1 : ['a', 'b', 'c', 'd'].indexOf(k)
      if (i >= 0 && i < q.choices.length && !answered) {
        e.preventDefault()
        board.current?.castAt(i)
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
    scene: <PondScene />,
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
        kidLine="Huli!"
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

  // The buddy says every line (Ollie isn't in the games).
  const buddyLine = right
    ? round.helpEvent === 'earned'
      ? '3 in a row! You earned a Buddy Help.'
      : round.helpEvent === 'full'
        ? '3 in a row! Great job!'
        : `Huli! That is ${rightSoFar} right so far.`
    : wrong
      ? 'It got away! Now we know this one.'
      : missesNow >= AUTO_AIM_AFTER
        ? 'I’ll help you aim. Pull and let go!'
        : missesNow > 0
          ? 'No fish there. No problem, cast again!'
          : q.removed
            ? `Sniff, sniff… it is not ${LETTERS[q.choices.indexOf(q.removed)]}! Now you cast.`
            : asked === 1
              ? 'Pull back the float, aim at the right fish, and let go!'
              : round.help.helps > 0
                ? 'Take your time. Tap me if you get stuck!'
                : 'Take your time. There is no timer.'

  // Buddy Help: once per question, before it's answered; never down to fewer than 2 fish.
  const blocked = helpBlocked(round)
  const help = {
    count: round.help.helps,
    // Just finished 3 in a row: the dots show full for that moment.
    streak: round.helpEvent ? STREAK_FOR_HELP : round.help.streak,
    line: blocked === 'two-choices' && round.help.helps > 0 ? 'Can’t help on this one' : streakLine(round.help, round.helpEvent),
    // After an answer it stays orange (nothing to help with until the next question).
    disabled: blocked === 'none-left' || blocked === 'used' || blocked === 'two-choices',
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
          <FeedbackStrip key={`no${asked}`} tone="hint" title={`Not quite. The right fish is ${q.card.answer}.`} action="Got it" onAction={goOn}>
            {q.card.explanation && (
              <>
                <b>Why:</b> {q.card.explanation}
              </>
            )}
          </FeedbackStrip>
        ) : null
      }
      board={
        <FishBoard
          key={asked}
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
          misses={missesNow}
          focusFirst={asked !== firstAsked}
          demoMiss={demo === 'whiff' && asked === 4}
          onMiss={onMiss}
          onCatch={onCatch}
        />
      }
    />
  )
}
