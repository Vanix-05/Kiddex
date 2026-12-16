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
import { SipaBoard, type Carry, type CourtMoment, type SipaHandle } from './SipaBoard'
import styles from './Sipa.module.css'

const LETTERS = ['A', 'B', 'C', 'D'] as const
const GAME = 'sipa' as const

/** Dev states this game opens at (quiz moments; serve / crack / miss are the board's). */
const QUIZ_DEMOS: readonly QuizDemo[] = ['question', 'right', 'wrong', 'results', 'help-used', 'help-earned', 'help-none']

/** The most points in one round, kept in this browser (not in a Teacher preview). */
const BEST_KEY = 'kiddex.sipa.best'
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
 * Sipa: Quiz Show's round (the same multiple-choice cards, up to 8, untimed)
 * as an arcade bounce game on a barangay covered court, filling the whole
 * screen. Each answer is a brick at the top, behind two rows of fiesta tiles.
 * The Student slides a bilao to keep the sipa bouncing; where it lands on the
 * bilao sets the angle. The sipa must hit the SAME answer brick twice in a row
 * (the first hit cracks it), and that brick's answer is the answer, so a lucky
 * bounce never answers. A missed sipa costs a heart, never an answer. Points,
 * hearts and the rally (bounces in a row, which also speed the sipa up) last
 * for this round only; the most points is kept as a "best" in this browser.
 * Buddy Help: one wrong brick turns to stone.
 * Keys: arrows / A D slide, Space serves, 1–4 serve toward that brick,
 * Enter = Next / Got it, H = Buddy Help.
 */
export function Sipa({ player, lesson, cards, lessonCanPlay, demo, preview, leaveTo, onLeave, onPlayGame }: GameProps) {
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
  const [moment, setMoment] = useState<CourtMoment>(demo === 'miss' ? 'miss' : demo === 'crack' ? 'crack' : demo === 'serve' ? 'serve' : 'play')
  const [carry, setCarry] = useState<Carry | null>(null)
  const [best, setBest] = useState<{ points: number; isNew: boolean } | null>(() =>
    demo === 'results' ? { points: 640, isNew: true } : null,
  )
  const board = useRef<SipaHandle>(null)

  const q = current(round)
  const answered = q?.picked != null
  const asked = round.asked.length
  const rightSoFar = round.asked.filter((a) => a.right).length

  /** An answer brick broke (its second hit in a row): its answer is the answer. */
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
  const points = carry?.points ?? (demo ? 120 : 0)

  const goOn = useCallback(() => {
    if (!answered) return
    setConfetti(null)
    setMoment('serve')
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
    setMoment('serve')
    setCarry(null)
    setBest(null)
    setRound(startQuiz(cards, levelFor(topic), Date.now(), Math.random, GAME, mastered))
  }

  /** Buddy Help: one wrong brick turns to stone. False when the buddy can't help now. */
  const giveHelp = () => {
    const helped = takeBuddyHelp(round)
    if (helped === round) return false
    setRound(helped)
    return true
  }

  // Keys: 1–4 serve toward that brick; Enter goes on. Slide / serve keys are the board's.
  useEffect(() => {
    if (summary) return
    const onButton = () => document.activeElement instanceof HTMLButtonElement
    const onDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !q) return
      const i = ['1', '2', '3', '4'].indexOf(e.key)
      if (!answered && i >= 0 && i < q.choices.length) {
        e.preventDefault()
        if (!e.repeat) board.current?.serveTo(i)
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
        kidLine="Court clear!"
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
        : `Tama! That is ${rightSoFar} right so far.`
    : wrong
      ? 'Oops, that brick broke. The right one has the green ring.'
      : moment === 'crack'
        ? 'Cracked! Hit the same brick once more to choose it. Hit another one to change your mind.'
        : moment === 'miss'
          ? 'Missed! You lost a heart, but your answer is safe. Serve again.'
          : moment === 'wiped'
            ? 'Out of hearts! Your hearts are back, but some points washed away.'
            : moment === 'stone'
              ? 'Bonk! That brick is stone now. Try another one.'
              : moment === 'wide'
                ? 'Wide bilao! Easier catches for a few seconds.'
                : moment === 'star'
                  ? 'A star tile! Bonus points.'
                  : q.removed
                    ? `Psst… it is not ${LETTERS[q.choices.indexOf(q.removed)]}! That brick turned to stone.`
                    : asked <= 2
                      ? touch
                        ? 'Drag to move the bilao. Tap to serve. Hit the right brick twice!'
                        : 'Move the mouse to slide the bilao. Click to serve. Hit the right brick twice!'
                      : asked === 3
                        ? 'Catch the sipa near the edge of the bilao to send it sideways.'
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
    : demo === 'serve' || demo === 'crack' || demo === 'miss' || demo === 'right' || demo === 'wrong'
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
        <SipaBoard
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
