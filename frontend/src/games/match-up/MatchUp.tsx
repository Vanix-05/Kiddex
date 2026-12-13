import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { STREAK_FOR_HELP, streakLine } from '../buddyHelp'
import { FeedbackStrip } from '../FeedbackStrip'
import { GameFrame, GameIcon, ProgressPill, type DotState } from '../GameFrame'
import { MissionPill, ResultsBoard } from '../ResultsScreen'
import { useRoundEnd, useMastered, useStartLevel, type RoundSummary } from '../roundEnd'
import { MatchCornerScene } from '../scenes/MatchCornerScene'
import { decisionLine, makeResult } from '../session'
import type { GameProps } from '../types'
import { cardSize, longAttr } from '../longText'
import { slotsFor, useCalmMotion, useStageFit } from '../useStage'
import {
  cardOf,
  clearMiss,
  demoMatch,
  done,
  isTied,
  matchHelpBlocked,
  records,
  startMatch,
  takeMatchHelp,
  tap,
  tryPair,
  type MatchRound,
  type Side,
} from './matchRound'
import styles from './MatchUp.module.css'

/**
 * Card rows and columns inside the board, in design px (normal and short windows).
 * cardW is the left column's width, cardWR the right's: on short windows the right
 * one stays wider (the long definitions usually sit there), for a wide gap between.
 */
const GEO = {
  normal: { cardTop: 112, cardH: 70, step: 82, leftX: 66, rightX: 500, cardW: 230, cardWR: 230 },
  short: { cardTop: 70, cardH: 48, step: 52, leftX: 30, rightX: 344, cardW: 178, cardWR: 230 },
}

/**
 * Short windows: the cards try to stay at least 44px tall on screen, so on a
 * small sideways phone (scale under 44/48) they get taller, with the same 4px
 * gap. Only as tall as five rows fit on the board (with the usual 24px under
 * them): the board is taller on those phones (slotsFor); on the usual 350px
 * board that is exactly 48.
 */
const shortGeo = (scale: number, boardH: number) => {
  const { cardTop, cardH: base, step } = GEO.short
  const fits = Math.floor((boardH - 24 - cardTop - 4 * (step - base)) / 5)
  const cardH = Math.max(base, Math.min(fits, Math.ceil(44 / scale)))
  return { ...GEO.short, cardH, step: cardH + (GEO.short.step - GEO.short.cardH) }
}

/** Each tied pair takes the next color. */
const PAIR_COLORS = ['teal', 'pink', 'yellow', 'blue', 'purple'] as const

const DRAG_START = 8

/** The time of a tap (only ever called from event handlers). */
const clock = () => Date.now()

interface Drag {
  side: Side
  id: string
  pointerId: number
  x0: number
  y0: number
  x: number
  y: number
  moved: boolean
}

/**
 * Match Up: tie each prompt (left) to its partner (right) with yarn. Tap a
 * card, then its partner; or drag from one pin to another. A wrong pair turns
 * coral with a hint until Okay. Right only counts on the first try.
 * The Student's buddy guides; Buddy Help makes the picked card's partner glow.
 */
export function MatchUp({ player, lesson, cards, lessonCanPlay, demo, preview, leaveTo, onLeave, onPlayGame }: GameProps) {
  const stage = useStageFit()
  const calm = useCalmMotion()
  // A Teacher preview starts on easy and saves nothing (roundEnd.ts).
  const levelFor = useStartLevel(preview)
  const mastered = useMastered(preview)
  const endRound = useRoundEnd('match-up', lessonCanPlay, preview)
  const topic = cards[0]?.topic ?? lesson.name

  const [round, setRound] = useState<MatchRound>(() =>
    demo === 'picked' || demo === 'miss'
      ? demoMatch(cards, levelFor(topic), demo, Date.now())
      : demo === 'match-help'
        ? demoMatch(cards, levelFor(topic), 'help', Date.now())
        : startMatch(cards, levelFor(topic), Date.now(), Math.random, mastered),
  )
  const [summary, setSummary] = useState<RoundSummary | null>(() => {
    if (demo !== 'results') return null
    // Dev Results: a finished board, one pair tied on the second try.
    let r = round
    r.left.forEach((id, i) => {
      if (i === 0) r = clearMiss(tryPair(r, id, r.left[1], id, r.startedAt))
      r = tryPair(r, id, id, id, r.startedAt)
    })
    return endRound(makeResult(r.id, 'match-up', lesson.id, topic, r.startedAt, r.startedAt, records(r), r.help.used), r.startLevel, false)
  })
  const [jump, setJump] = useState(0)
  const [lastTie, setLastTie] = useState(false)
  const [confetti, setConfetti] = useState<number | null>(demo === 'results' ? 1 : null)
  const [drag, setDrag] = useState<Drag | null>(null)
  // A new number: the Buddy Help button glows (a help was just earned).
  const [glow, setGlow] = useState(0)
  // "Pick a card first, then tap me!" after a tap with nothing picked (until the next pick).
  const [needPick, setNeedPick] = useState(false)
  const boardRef = useRef<HTMLDivElement>(null)
  const ignoreClick = useRef(false)

  const slots = slotsFor(stage)
  const geo = stage.short ? shortGeo(stage.scale, slots.board.h) : GEO.normal
  const n = round.cards.length
  const offset = ((5 - n) * geo.step) / 2
  const rowY = (i: number) => geo.cardTop + offset + i * geo.step
  const pin = (side: Side, id: string) => {
    const i = (side === 'left' ? round.left : round.right).indexOf(id)
    return { x: side === 'left' ? geo.leftX + geo.cardW : geo.rightX, y: rowY(i) + geo.cardH / 2 }
  }

  const apply = (next: MatchRound) => {
    const tiedNow = next.tied.length > round.tied.length
    setRound(next)
    setLastTie(tiedNow)
    setNeedPick(false)
    if (next.helpEvent === 'earned' && next.helpEvent !== round.helpEvent) setGlow((g) => g + 1)
    if (tiedNow) setJump((j) => j + 1)
  }

  // Every pair tied: a moment to see the finished board, then Results.
  const allDone = done(round)
  useEffect(() => {
    if (!allDone || summary) return
    const t = window.setTimeout(() => {
      const result = makeResult(round.id, 'match-up', lesson.id, topic, round.startedAt, Date.now(), records(round), round.help.used)
      setSummary(endRound(result, round.startLevel, !demo, setSummary))
      setJump((j) => j + 1)
      setConfetti(1)
    }, 1000)
    return () => window.clearTimeout(t)
  }, [allDone, summary, round, lesson.id, topic, endRound, demo])

  const restart = () => {
    setSummary(null)
    setConfetti(null)
    setLastTie(false)
    setNeedPick(false)
    setRound(startMatch(cards, levelFor(topic), Date.now(), Math.random, mastered))
  }

  /** Buddy Help: the picked card's partner glows. With nothing picked, nothing is used. */
  const giveHelp = () => {
    const blocked = matchHelpBlocked(round)
    if (blocked === 'no-pick') {
      setNeedPick(true)
      return false
    }
    if (blocked) return false
    setRound(takeMatchHelp(round))
    return true
  }

  // ---------- Drag from a card (or its pin) to its partner ----------

  /** Pointer position in board design px. */
  const toBoard = (e: PointerEvent) => {
    const rect = boardRef.current!.getBoundingClientRect()
    const scale = rect.width / slots.board.w
    return { x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale }
  }

  const onPointerDown = (e: PointerEvent, side: Side, id: string) => {
    if (round.miss || isTied(round, id) || e.button !== 0) return
    const p = toBoard(e)
    setDrag({ side, id, pointerId: e.pointerId, x0: p.x, y0: p.y, x: p.x, y: p.y, moved: false })
  }

  const onPointerMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointerId) return
    const p = toBoard(e)
    const moved = drag.moved || Math.hypot(p.x - drag.x0, p.y - drag.y0) > DRAG_START
    // Capture only once it's a drag: capturing on press would send a tap's click to the board.
    if (moved && !drag.moved) boardRef.current?.setPointerCapture(e.pointerId)
    setDrag({ ...drag, x: p.x, y: p.y, moved })
  }

  const onPointerUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointerId) return
    setDrag(null)
    if (!drag.moved) return // a tap: the click handles it
    ignoreClick.current = true
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-card]')
    const side = target?.dataset.side as Side | undefined
    const id = target?.dataset.card
    if (!side || !id || side === drag.side || isTied(round, id)) return
    const now = Date.now()
    apply(side === 'left' ? tryPair(round, id, drag.id, drag.id, now) : tryPair(round, drag.id, id, drag.id, now))
  }

  const onTap = (side: Side, id: string) => {
    if (ignoreClick.current) {
      ignoreClick.current = false
      return
    }
    apply(tap(round, side, id, clock()))
  }

  // ---------- Frame ----------

  const common = {
    game: 'match-up' as const,
    lessonName: lesson.name,
    stage,
    calm,
    scene: <MatchCornerScene />,
    player,
    preview,
    onRestart: restart,
    onLeave,
  }

  if (summary) {
    const missed = round.cards.filter((c) => (round.tries[c.id] ?? 0) !== 1).slice(0, 2)
    return (
      <GameFrame
        {...common}
        mode="results"
        progress={
          summary.mission.games.length > 0 ? <MissionPill games={summary.mission.games} done={summary.mission.done} next={summary.nextGame} /> : null
        }
        tallBoard
        confetti={confetti}
        buddyLine={decisionLine(summary.decision, summary.right, summary.total)}
        happy
        jump={jump}
        kidLine="We did it!"
        board={
          <CorkBoard w={slots.tall.w} h={slots.tall.h} sheet>
            <ResultsBoard
              game="match-up"
              leaveTo={leaveTo}
              preview={preview}
              buddyName={player.buddyName}
              summary={summary}
              compact={stage.short}
              lookAgain={missed.map((c) => ({ prompt: `${c.prompt} →`, answer: c.answer }))}
              onPlayAgain={restart}
              onNext={() => (summary.nextGame ? onPlayGame(summary.nextGame) : onLeave())}
            />
          </CorkBoard>
        }
      />
    )
  }

  const colorOf = (id: string) => PAIR_COLORS[round.tied.indexOf(id) % PAIR_COLORS.length]
  const firstOpen = round.left.find((id) => !isTied(round, id))
  const dots: DotState[] = round.left.map((id) =>
    isTied(round, id) ? ((round.tries[id] ?? 0) === 1 ? 'right' : 'wrong') : id === firstOpen ? 'current' : 'todo',
  )
  const miss = round.miss
  const missHint = miss ? cardOf(round, miss.left)?.explanation : undefined
  const picked = round.picked
  const otherSide = picked?.side === 'left' ? 'right' : 'left'

  // Buddy Help: the partner of the picked card glows while it stays picked.
  const hinted = picked && round.helped.includes(picked.id) && !miss ? picked.id : null

  // The buddy says every line (Ollie isn't in the games).
  const buddyLine = miss
    ? 'So close! Look at the hint, then pick again.'
    : hinted
      ? 'Look! It’s this one.'
      : picked
        ? `Nice pick! Now tap its partner on the ${otherSide}.`
        : needPick
          ? 'Pick a card first, then tap me!'
          : allDone
            ? 'All tied up! Great work.'
            : lastTie && round.helpEvent === 'earned'
              ? '3 in a row! You earned a Buddy Help.'
              : lastTie && round.helpEvent === 'full'
                ? '3 in a row! Great job!'
                : lastTie
                  ? `You tied them! ${n - round.tied.length} to go.`
                  : 'Tie each one to its partner. Tap a card to start.'

  const blocked = matchHelpBlocked(round)
  const help = {
    count: round.help.helps,
    // Just finished 3 in a row: the dots show full for that moment.
    streak: round.helpEvent ? STREAK_FOR_HELP : round.help.streak,
    line: streakLine(round.help, round.helpEvent),
    // With nothing picked it can still be pressed: the buddy says to pick a card first.
    disabled: blocked === 'none-left' || blocked === 'used' || !!miss,
    glow,
    onUse: giveHelp,
  }

  const cardButton = (side: Side, id: string, i: number) => {
    const card = cardOf(round, id)!
    const tied = isTied(round, id)
    const isPicked = picked?.side === side && picked.id === id
    const isMiss = !!miss && (side === 'left' ? miss.left === id : miss.right === id)
    const isHint = !!hinted && id === hinted && side !== picked?.side
    const state = tied
      ? styles[`pair_${colorOf(id)}`]
      : isMiss
        ? calm
          ? styles.missCalm
          : `${styles.miss} ${side === 'left' ? styles.missL : styles.missR}`
        : isPicked
          ? styles.picked
          : isHint
            ? calm
              ? styles.hint
              : `${styles.hint} ${styles.hintWiggle}`
            : ''
    const text = side === 'left' ? card.prompt : card.answer
    return (
      <button
        key={id}
        type="button"
        data-card={id}
        data-side={side}
        data-long={longAttr(cardSize(text))}
        className={`${styles.card} ${side === 'left' ? styles.cardL : styles.cardR} ${state}`}
        style={{ left: side === 'left' ? geo.leftX : geo.rightX, top: rowY(i), width: side === 'left' ? geo.cardW : geo.cardWR, height: geo.cardH }}
        aria-pressed={isPicked}
        aria-disabled={tied || !!miss}
        aria-label={`${text}${tied ? ', tied' : ''}${isMiss ? ', not partners' : ''}${isHint ? `, ${player.buddyName} says this is the partner` : ''}`}
        onPointerDown={(e) => onPointerDown(e, side, id)}
        onClick={() => onTap(side, id)}
      >
        <span className={styles.cardText}>{text}</span>
        <span className={styles.pin} aria-hidden="true" />
      </button>
    )
  }

  // The picked card's short hanging yarn, or the yarn following a drag.
  const loose = drag?.moved ? { from: pin(drag.side, drag.id), to: { x: drag.x, y: drag.y }, side: drag.side } : null
  const hanging = !loose && picked ? pin(picked.side, picked.id) : null
  // The hanging yarn stays in the gap between the columns.
  const hangX = Math.min(74, (geo.rightX - geo.leftX - geo.cardW) * 0.6) * (picked?.side === 'left' ? 1 : -1)
  const hangY = stage.short ? 28 : 40

  return (
    <GameFrame
      {...common}
      mode="play"
      progress={<ProgressPill label={`${round.tied.length} of ${n} matched`} dots={dots} />}
      buddyLine={buddyLine}
      help={help}
      happy={lastTie && !miss}
      jump={jump}
      kidLine={lastTie && !miss ? 'Yay!' : undefined}
      strip={
        miss ? (
          <FeedbackStrip key={`${miss.left}-${miss.right}`} tone="hint" title="Not partners. Try another one!" action="Okay" onAction={() => setRound(clearMiss(round))}>
            <b>Hint:</b> {missHint ?? 'Look at both words again.'}
          </FeedbackStrip>
        ) : null
      }
      board={
        <CorkBoard w={slots.board.w} h={slots.board.h} teacher={lesson.teacher} subject={cards[0]?.subject ?? lesson.subject}>
          <div ref={boardRef} className={styles.play} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => setDrag(null)}>
            <svg className={styles.yarns} viewBox={`0 0 ${slots.board.w} ${slots.board.h}`} aria-hidden="true">
              {round.tied.map((id) => {
                const a = pin('left', id)
                const b = pin('right', id)
                return <Yarn key={id} from={a} to={b} color={`var(--color-pair-${colorOf(id)}-yarn)`} />
              })}
              {loose && <Yarn from={loose.from} to={loose.to} color="var(--color-yarn-picked)" />}
              {hanging && (
                <>
                  <Yarn
                    from={hanging}
                    to={{ x: hanging.x + hangX, y: hanging.y + hangY }}
                    color="var(--color-yarn-picked)"
                    sag
                  />
                  <circle
                    cx={hanging.x + hangX}
                    cy={hanging.y + hangY}
                    r="9"
                    fill="var(--color-yarn-picked)"
                    stroke="var(--color-card-border)"
                    strokeWidth="2.5"
                  />
                </>
              )}
            </svg>
            <div className={styles.column} role="group" aria-label="Left cards">
              {round.left.map((id, i) => cardButton('left', id, i))}
            </div>
            <div className={styles.column} role="group" aria-label="Right cards">
              {round.right.map((id, i) => cardButton('right', id, i))}
            </div>
          </div>
        </CorkBoard>
      }
    />
  )
}

/** A curvy piece of yarn between two points (a dashed light twist on top). */
function Yarn({ from, to, color, sag }: { from: { x: number; y: number }; to: { x: number; y: number }; color: string; sag?: boolean }) {
  const dx = (to.x - from.x) * 0.5
  const d = sag
    ? `M${from.x} ${from.y} C${from.x + dx * 0.4} ${from.y + 30} ${to.x - dx * 0.6} ${to.y + 12} ${to.x} ${to.y}`
    : `M${from.x} ${from.y} C${from.x + dx} ${from.y} ${to.x - dx} ${to.y} ${to.x} ${to.y}`
  return (
    <g>
      <path d={d} fill="none" stroke="var(--color-card-border)" strokeWidth="9" strokeLinecap="round" opacity="0.35" />
      <path d={d} fill="none" stroke={color} strokeWidth="6.5" strokeLinecap="round" />
      <path d={d} fill="none" stroke="var(--color-input-bg)" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="1 7" opacity="0.85" />
    </g>
  )
}

/** Match Up's board: a wooden frame with cork inside, and the cream note at the top. */
function CorkBoard({
  w,
  h,
  teacher,
  subject,
  sheet,
  children,
}: {
  w: number
  h: number
  teacher?: string
  subject?: string
  /** Results: a cream sheet pinned on the cork. */
  sheet?: boolean
  children: ReactNode
}) {
  return (
    <div className={styles.frame} style={{ width: w, height: h }}>
      <div className={styles.cork}>
        {teacher && (
          <div className={styles.note}>
            <GameIcon game="match-up" size={18} />
            <span className={styles.noteTitle}>Tie each one to its partner</span>
            <span className={styles.noteFrom}>
              From {teacher} · {subject}
            </span>
          </div>
        )}
        {sheet ? <div className={styles.sheet}>{children}</div> : children}
      </div>
    </div>
  )
}
