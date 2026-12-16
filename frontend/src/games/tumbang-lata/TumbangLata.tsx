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
import { AUTO_AIM_AFTER } from './throw'
import { LataBoard, type LataHandle } from './LataBoard'
import styles from './LataBoard.module.css'

const LETTERS = ['A', 'B', 'C', 'D'] as const
const GAME = 'tumbang-lata' as const

/** Dev states this game opens at (whiff: question 4 after one throw that missed every can). */
const LATA_DEMOS: readonly QuizDemo[] = ['question', 'right', 'wrong', 'results', 'help-used', 'help-earned', 'help-none']

/**
 * The round's records: the same as Quiz Show's, with `tries` = the throws it
 * took (whiffs included). A whiff is never an answer and never counts as wrong.
 */
const lataRecords = (round: QuizRound, throws: readonly number[]): AnswerRecord[] =>
  records(round).map((r, i) => ({ ...r, tries: Math.max(1, throws[i] ?? 1) }))

/**
 * Tumbang Lata: Quiz Show's round (the same multiple-choice cards, up to 8,
 * untimed) with cans instead of tiles. The Student pulls the tsinelas back and
 * lets go; the first can hit is the answer. A throw that hits no can is a whiff:
 * nothing is recorded and the tsinelas comes back. After 2 whiffs on one
 * question, the aim snaps to the nearest can. Buddy Help knocks one wrong can away.
 * Keys: 1–4 or A–D throw at that can, Enter = Next / Got it, H = Buddy Help (GameFrame).
 */
export function TumbangLata({ player, lesson, cards, lessonCanPlay, demo, preview, leaveTo, onLeave, onPlayGame }: GameProps) {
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
    const at = LATA_DEMOS.find((d) => d === demo) ?? 'question'
    return demoQuiz(cards, levelFor(topic), at, now, GAME)
  })
  // Throws and whiffs per question (by question number − 1).
  const [throws, setThrows] = useState<number[]>(() => (demo === 'whiff' ? [1, 1, 1, 1] : []))
  const [whiffs, setWhiffs] = useState<number[]>(() => (demo === 'whiff' ? [0, 0, 0, 1] : []))
  // Dev Results screen: the played-out demo round, not saved.
  const [summary, setSummary] = useState<RoundSummary | null>(() =>
    demo === 'results'
      ? endRound(makeResult(round.id, GAME, lesson.id, topic, round.startedAt, round.startedAt, lataRecords(round, []), round.help.used), round.startLevel, false)
      : null,
  )
  const [jump, setJump] = useState(0)
  const [confetti, setConfetti] = useState<number | null>(demo === 'right' || demo === 'help-earned' || demo === 'results' ? 1 : null)
  // A new number: the Buddy Help button glows (a help was just earned).
  const [glow, setGlow] = useState(demo === 'help-earned' ? 1 : 0)
  const board = useRef<LataHandle>(null)
  // The question the game opened on (its first can isn't focused; later ones are).
  const [firstAsked] = useState(() => round.asked.length)

  const q = current(round)
  const answered = q?.picked != null
  const asked = round.asked.length
  const at = asked - 1
  const whiffsNow = whiffs[at] ?? 0
  const rightSoFar = round.asked.filter((a) => a.right).length

  const countThrow = (list: number[]) => {
    const copy = [...list]
    copy[at] = (copy[at] ?? 0) + 1
    return copy
  }

  /** The tsinelas hit a can: that can's answer is the answer for this question. */
  const onHit = useCallback(
    (index: number) => {
      if (!q || q.picked !== null) return
      const choice = q.choices[index]
      setThrows(countThrow)
      // The buddy knocked this can away mid-throw: it can't be hit, so it's a whiff.
      if (choice === undefined || choice === q.removed) {
        setWhiffs(countThrow)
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

  /** A whiff: not an answer. Counted as a throw (tries), and toward auto-aim. */
  const onWhiff = useCallback(() => {
    setThrows(countThrow)
    setWhiffs(countThrow)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at])

  const goOn = useCallback(() => {
    if (!answered) return
    setConfetti(null)
    if (finished(round)) {
      const result = makeResult(round.id, GAME, lesson.id, topic, round.startedAt, Date.now(), lataRecords(round, throws), round.help.used)
      setSummary(endRound(result, round.startLevel, !demo, setSummary))
      setJump((j) => j + 1)
      setConfetti(1)
      return
    }
    setRound(next(round, Date.now()))
  }, [answered, round, lesson.id, topic, endRound, demo, throws])

  const restart = () => {
    setSummary(null)
    setConfetti(null)
    setThrows([])
    setWhiffs([])
    setRound(startQuiz(cards, levelFor(topic), Date.now(), Math.random, GAME, mastered))
  }

  /** Buddy Help: one wrong can knocked away. False when the buddy can't help now. */
  const giveHelp = () => {
    const helped = takeBuddyHelp(round)
    if (helped === round) return false
    setRound(helped)
    return true
  }

  // Keys: 1–4 / A–D throw at that can, Enter goes on (the strip's button also has focus).
  useEffect(() => {
    if (summary) return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !q) return
      const k = e.key.toLowerCase()
      const i = ['1', '2', '3', '4'].indexOf(k) >= 0 ? Number(k) - 1 : ['a', 'b', 'c', 'd'].indexOf(k)
      if (i >= 0 && i < q.choices.length && !answered) {
        e.preventDefault()
        board.current?.throwAt(i)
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
        : `Tumba! That is ${rightSoFar} right so far.`
    : wrong
      ? 'Good try! Now we know this one.'
      : whiffsNow >= AUTO_AIM_AFTER
        ? 'I’ll help you aim. Pull and let go!'
        : whiffsNow > 0
          ? 'Missed the cans. No problem, throw again!'
          : q.removed
            ? `Sniff, sniff… it is not ${LETTERS[q.choices.indexOf(q.removed)]}! Now you throw.`
            : asked === 1
              ? 'Pull back the tsinelas, aim at the right can, and let go!'
              : round.help.helps > 0
                ? 'Take your time. Tap me if you get stuck!'
                : 'Take your time. There is no timer.'

  // Buddy Help: once per question, before it's answered; never down to fewer than 2 cans.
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
        <LataBoard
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
          whiffs={whiffsNow}
          focusFirst={asked !== firstAsked}
          demoWhiff={demo === 'whiff' && asked === 4}
          onWhiff={onWhiff}
          onHit={onHit}
        />
      }
    />
  )
}
