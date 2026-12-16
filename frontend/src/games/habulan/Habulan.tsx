import { useCallback, useEffect, useRef, useState } from 'react'
import { STREAK_FOR_HELP, streakLine } from '../buddyHelp'
import { FeedbackStrip } from '../FeedbackStrip'
import { GameFrame, ProgressPill, type DotState } from '../GameFrame'
import { MissionPill, ResultsBoard } from '../ResultsScreen'
import { useRoundEnd, useMastered, useStartLevel, type RoundSummary } from '../roundEnd'
import { FarmScene } from '../scenes/FarmScene'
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
  type QuizRound,
} from '../quiz-show/quizRound'
import { HabulanBoard, type HabulanHandle, type YardMoment } from './HabulanBoard'
import { CHICK_CORN_EVERY_S, chickFor, HATCH_CORN, SHOP, type ChickKind, type PerkId, type Perks } from './yard'
import styles from './HabulanBoard.module.css'

const LETTERS = ['A', 'B', 'C', 'D'] as const
const GAME = 'habulan' as const

/** Dev states this game opens at. */
const HABULAN_DEMOS: readonly QuizDemo[] = ['question', 'right', 'wrong', 'results', 'help-used', 'help-earned', 'help-none']

/** The most chicks in one round, kept in this browser (not in a Teacher preview). */
const BEST_KEY = 'kiddex.habulan.best'
function readBest(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0
  } catch {
    return 0
  }
}
function saveBest(chicks: number) {
  try {
    localStorage.setItem(BEST_KEY, String(chicks))
  } catch {
    // Private mode: no best kept.
  }
}

/** Right answers in a row at the end of the round so far. */
function rightStreak(round: QuizRound) {
  let n = 0
  for (let i = round.asked.length - 1; i >= 0 && round.asked[i].right; i--) n++
  return n
}

/** What the dev states open with (chicks already in the pen, corn). */
function demoStart(demo: string | undefined): { chicks: ChickKind[]; hatched: ChickKind | null; corn: number } {
  if (!demo) return { chicks: [], hatched: null, corn: 0 }
  if (demo === 'right' || demo === 'help-earned') return { chicks: ['yellow', 'yellow', 'blue'], hatched: 'blue', corn: 18 }
  return { chicks: ['yellow', 'blue', 'yellow'], hatched: null, corn: 12 }
}

/**
 * Habulan ("chase"): Quiz Show's round (the same multiple-choice cards, up to
 * 8, untimed) in a farmyard seen at a slant. The Student's own kid sneaks out
 * of the pen past sleeping hens, picks up the egg with the right answer and
 * runs it home while its hen chases. Caught = the egg goes back to its nest
 * (never an answer, try again). The egg brought home is the answer (one per
 * question): right = it hatches a chick (rarer with a streak), wrong = an
 * empty shell. Chicks lay corn, and corn buys Fast tsinelas / Quiet steps.
 * Chicks, corn and upgrades last for this round only: nothing is saved but
 * the answers (and the most chicks, as a "best" in this browser).
 * Buddy Help: one wrong nest is guarded (its hen stands awake, no egg).
 * The kid plays in the board, so it leaves its spot on the left.
 * Keys: arrows / WASD walk; 1–4 walk to that nest and home by itself;
 * Enter = Next / Got it; H = Buddy Help (GameFrame).
 */
export function Habulan({ player, lesson, cards, lessonCanPlay, demo, preview, leaveTo, onLeave, onPlayGame }: GameProps) {
  const stage = useStageFit()
  const calm = useCalmMotion()
  const levelFor = useStartLevel(preview)
  const mastered = useMastered(preview)
  const endRound = useRoundEnd(GAME, lessonCanPlay, preview)
  const topic = cards[0]?.topic ?? lesson.name

  const [round, setRound] = useState(() => {
    const now = Date.now()
    if (!demo) return startQuiz(cards, levelFor(topic), now, Math.random, GAME, mastered)
    const at = HABULAN_DEMOS.find((d) => d === demo) ?? 'question'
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
  const [moment, setMoment] = useState<YardMoment>('sneak')
  const [chicks, setChicks] = useState<ChickKind[]>(() => demoStart(demo).chicks)
  const [hatched, setHatched] = useState<ChickKind | null>(() => demoStart(demo).hatched)
  const [corn, setCorn] = useState(() => demoStart(demo).corn)
  const [perks, setPerks] = useState<Perks>({ fast: false, quiet: false })
  const [best, setBest] = useState<{ chicks: number; rare: number; isNew: boolean } | null>(() =>
    demo === 'results' ? { chicks: 7, rare: 2, isNew: true } : null,
  )
  const board = useRef<HabulanHandle>(null)

  const q = current(round)
  const answered = q?.picked != null
  const asked = round.asked.length
  const rightSoFar = round.asked.filter((a) => a.right).length

  // Every chick in the pen lays corn now and then (not while paused or on Results).
  const laying = useRef({ chicks: 0, paused: false, part: 0 })
  useEffect(() => {
    laying.current.chicks = chicks.length
    laying.current.paused = paused || !!summary
  })
  useEffect(() => {
    const id = window.setInterval(() => {
      const l = laying.current
      if (l.paused || l.chicks === 0) return
      l.part += l.chicks / CHICK_CORN_EVERY_S
      if (l.part >= 1) {
        const whole = Math.floor(l.part)
        l.part -= whole
        setCorn((c) => c + whole)
      }
    }, 1000)
    return () => window.clearInterval(id)
  }, [])

  /** An egg reached the pen: its answer is the answer. */
  const onDeliver = useCallback(
    (index: number) => {
      if (!q || q.picked !== null) return
      const choice = q.choices[index]
      if (choice === undefined || choice === q.removed) return
      const nextRound = answer(round, choice, Date.now())
      if (nextRound === round) return
      setRound(nextRound)
      if (nextRound.helpEvent === 'earned') setGlow((g) => g + 1)
      if (current(nextRound).right) {
        const kind = chickFor(rightStreak(nextRound))
        setChicks((c) => [...c, kind])
        setHatched(kind)
        setCorn((c) => c + HATCH_CORN[kind])
        setConfetti((c) => (c ?? 0) + 1)
      } else {
        setHatched(null)
        setConfetti(null)
      }
    },
    [q, round],
  )

  const goOn = useCallback(() => {
    if (!answered) return
    setConfetti(null)
    setHatched(null)
    setMoment('sneak')
    if (finished(round)) {
      const result = makeResult(round.id, GAME, lesson.id, topic, round.startedAt, Date.now(), records(round), round.help.used)
      setSummary(endRound(result, round.startLevel, !demo, setSummary))
      const before = preview || demo ? Infinity : readBest()
      if (!preview && !demo && chicks.length > before) saveBest(chicks.length)
      setBest({ chicks: chicks.length, rare: chicks.filter((k) => k !== 'yellow').length, isNew: chicks.length > before && chicks.length > 0 })
      setJump((j) => j + 1)
      setConfetti(1)
      return
    }
    setRound(next(round, Date.now()))
  }, [answered, round, lesson.id, topic, endRound, demo, preview, chicks])

  const restart = () => {
    setSummary(null)
    setConfetti(null)
    setMoment('sneak')
    setChicks([])
    setHatched(null)
    setCorn(0)
    setPerks({ fast: false, quiet: false })
    setBest(null)
    laying.current.part = 0
    setRound(startQuiz(cards, levelFor(topic), Date.now(), Math.random, GAME, mastered))
  }

  const buy = (id: PerkId) => {
    const item = SHOP.find((s) => s.id === id)
    if (!item || perks[id] || corn < item.cost) return
    setCorn((c) => c - item.cost)
    setPerks((p) => ({ ...p, [id]: true }))
  }

  /** Buddy Help: one wrong nest is guarded. False when the buddy can't help now. */
  const giveHelp = () => {
    const helped = takeBuddyHelp(round)
    if (helped === round) return false
    setRound(helped)
    return true
  }

  // Keys: 1–4 walk to that nest (and home); Enter goes on. Walking keys are the board's.
  useEffect(() => {
    if (summary) return
    const onButton = () => document.activeElement instanceof HTMLButtonElement
    const onDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !q) return
      const i = ['1', '2', '3', '4'].indexOf(e.key)
      if (!answered && i >= 0 && i < q.choices.length) {
        e.preventDefault()
        if (!e.repeat) board.current?.runTo(i)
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
    scene: <FarmScene />,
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
        kidLine="Full pen!"
        board={
          <div className={styles.resultsFrame} data-short={stage.short || undefined} style={{ width: slots.tall.w, height: slots.tall.h }}>
            {best && (
              <p className={styles.best} data-short={stage.short || undefined}>
                {best.chicks} {best.chicks === 1 ? 'chick' : 'chicks'}
                {best.rare > 0 && ` · ${best.rare} rare`}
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
        : hatched && hatched !== 'yellow'
          ? `A rare chick! That is ${rightSoFar} right so far.`
          : `It hatched! That is ${rightSoFar} right so far.`
    : wrong
      ? 'Oh, an empty shell. Now we know!'
      : moment === 'caught'
        ? 'Bok bok! The hen took the egg back. Your answer is safe. Grab it again!'
        : moment === 'chase'
          ? 'You got the egg! Now run to the pen at the bottom left before the hen catches you!'
          : moment === 'woke'
            ? 'Shh! You woke a hen. Walk around her, not too close.'
            : q.removed
              ? `Psst… it is not ${LETTERS[q.choices.indexOf(q.removed)]}! I woke that hen up.`
              : asked <= 2
                ? 'Walk onto the egg with the right answer to pick it up. Tiptoe past the sleeping hens!'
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
      onPause={setPaused}
      kidInBoard
      fillBoard
      progress={<ProgressPill label={`Question ${asked} of ${round.total}`} dots={dots} />}
      spotlight={!!right}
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
        <HabulanBoard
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
          chicks={chicks}
          hatched={answered ? hatched : null}
          corn={corn}
          perks={perks}
          onBuy={buy}
          onDeliver={onDeliver}
          onMoment={setMoment}
        />
      }
    />
  )
}
