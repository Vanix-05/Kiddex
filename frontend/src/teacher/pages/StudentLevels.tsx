import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  ChevronDown,
  Gamepad2,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  Target,
  Lightbulb,
  ListChecks,
  Mic,
  Package,
  Pencil,
  Sparkles,
  Star,
  TrendingUp,
  X,
} from 'lucide-react'
import { FishIcon } from '../../games/FishIcon'
import { TiradorIcon } from '../../games/TiradorIcon'
import { JeepIcon } from '../../games/JeepIcon'
import { TalonIcon } from '../../games/TalonIcon'
import { EggIcon } from '../../games/EggIcon'
import { DropIcon } from '../../games/DropIcon'
import { SipaIcon } from '../../games/SipaIcon'
import { FlappyIcon } from '../../games/FlappyIcon'
import { errorMessage } from '../api/client'
import type { LevelAnswer, LevelCheck, LevelName, LevelRound, LevelTopic, StudentLevelsAnswer, StudentPack } from '../api/sectionsApi'
import { usePhoneSideways } from '../../hooks/usePhoneSideways'
import { dueChip, packCountsLine, packStatusText, phToday } from '../data/reports'
import { buddyHeads, GAME_INFO, gameThumbs, type GameIconComponent } from '../assets'
import { checkLine, endLine, LEVEL_NAME, phTime, playedLabel, reasonScore, roundMinutes, streakShown } from '../data/levels'
import type { Student, GameId } from '../data/types'
import { toBuddyHead, useStudentLevels } from '../data/useTeacherData'
import { Btn, Chip, Pills, Title, type Tone } from '../planner/ui'
import { StatStrip } from './Home'
import win from './StudentsWindow.module.css'
import styles from './StudentLevels.module.css'
import { buddyKindName } from '../../setup/petData'
import { averageScore, lessonOrder, recentLine, roughly, standingOf, type Standing } from '../data/standing'
import { PrintReportButton } from './StudentReport'
import { StudentTrend } from './StudentTrend'

/** The game icons on the path dots and in the key. */
const GAME_ICON: Record<GameId, GameIconComponent> = { 'quiz-show': Mic, 'match-up': FishIcon, 'fill-blank': Pencil, 'tumbang-lata': TiradorIcon, jeepney: JeepIcon, talon: TalonIcon, habulan: EggIcon, basaan: DropIcon, sipa: SipaIcon, flappy: FlappyIcon }
const gameIcon = (g: string) => GAME_ICON[g as GameId] ?? Mic
const gameName = (g: string) => GAME_INFO[g as GameId]?.name ?? 'Game'

const TONE: Record<LevelName, string> = { easy: styles.easy, medium: styles.medium, hard: styles.hard }

/** The right card's tabs (the round detail replaces both; ✕ comes back to the one open). */
type RulesTab = 'levels' | 'mastery'

/** The rounds the page knows, by id (for the picked one). */
const findRound = (topics: LevelTopic[], id: string | null) => {
  for (const t of topics) for (const r of t.rounds) if (r.id === id) return { topic: t, round: r }
  return null
}

interface StudentLevelsProps {
  /** Set on the real sheet only (not on the folding copy). */
  titleId?: string
  /** The row tapped in My Students: its header shows while the levels load. */
  student: Student
  sectionName: string
  /** The round whose detail shows (by id), or null for the rules card. */
  picked: string | null
  onPick: (roundId: string | null) => void
  onBack: () => void
}

/**
 * A Student's page inside My Students (no new route, no page flip), in plain words
 * first: how they're doing (a word, the % small), plain counts, then one line per
 * lesson (Needs help first). A lesson opens to each round's score; "See how the
 * difficulty changed" shows the level path over Remember, Understand and Apply, and tapping
 * a round dot shows the level moves during that round (3 right / 2 wrong in a row). Print gives a one-page report.
 * Levels and mastery are rule-based: the same answers always give the same result.
 */
export function StudentLevels({ titleId, student, sectionName, picked, onPick, onBack }: StudentLevelsProps) {
  const { data, loading, error, retry } = useStudentLevels(student.id)
  const real = titleId !== undefined
  const rootRef = useRef<HTMLDivElement>(null)
  const headRef = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState<RulesTab>('levels')
  // The lessons whose "How the difficulty changed" path is open.
  const [openPaths, setOpenPaths] = useState<string[]>([])

  // Opening the page: focus its title (only on the real sheet).
  useEffect(() => {
    if (real) headRef.current?.focus({ preventScroll: true })
  }, [real])

  // A round opens: focus the detail's title. It closes: focus its dot again.
  const lastPicked = useRef<string | null>(picked)
  useLayoutEffect(() => {
    if (!real) return
    const before = lastPicked.current
    lastPicked.current = picked
    if (picked === before) return
    const root = rootRef.current
    if (picked) root?.querySelector<HTMLElement>('[data-detail-title]')?.focus({ preventScroll: true })
    else if (before) root?.querySelector<HTMLElement>(`[data-round-id="${CSS.escape(before)}"]`)?.focus({ preventScroll: true })
  }, [picked, real])

  const info = data?.student
  const buddy = toBuddyHead(info?.buddy) ?? student.buddy
  const name = info ? info.name : student.name
  const lastPlayed = info ? playedLabel(info.lastPlayedAt) : student.lastPlayed
  const parts: ReactNode[] = []
  if (name) parts.push(<strong key="name" className={styles.subName}>{name}</strong>)
  parts.push(info?.sectionName ?? sectionName)
  // Buddies keep their kind's name (Fox, Kitty, ...).
  if (buddy) parts.push(`Buddy ${buddyKindName(buddy)}`)
  if (lastPlayed) parts.push(`Last played ${lastPlayed}`)

  const topics = useMemo(() => lessonOrder(data?.topics ?? []), [data])
  const found = findRound(topics, picked)
  // Subject chips (only the subjects this Student has), and the open lessons.
  const subjects = useMemo(() => {
    const counts = new Map<string, number>()
    for (const t of topics) counts.set(t.subject || 'Other', (counts.get(t.subject || 'Other') ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [topics])
  const [subject, setSubject] = useState('all')
  const shown = subject === 'all' ? topics : topics.filter((t) => (t.subject || 'Other') === subject)
  const [expanded, setExpanded] = useState<string[]>([])

  return (
    <div ref={rootRef} className={styles.content}>
      <div className={styles.head}>
        <div ref={headRef} tabIndex={-1} className={styles.who}>
          {buddy ? (
            <img src={buddyHeads[buddy]} alt="" className={styles.avatar} />
          ) : (
            <span className={`${styles.avatar} ${styles.avatarEmpty}`} aria-hidden="true" />
          )}
          <div>
            <Title id={titleId}>{info?.schoolId ?? student.schoolId}</Title>
            <p className={styles.sub}>
              {parts.map((p, i) => (
                <span key={i}>
                  {i > 0 && ' · '}
                  {p}
                </span>
              ))}
            </p>
          </div>
        </div>
        <div className={styles.headActs}>
          {data && <PrintReportButton data={data} topics={topics} className={win.toolButton} />}
          <Btn className={win.toolButton} icon={<ArrowLeft size={20} aria-hidden="true" />} onClick={onBack}>
            My Students
          </Btn>
        </div>
      </div>

      {loading || error ? (
        error ? (
          <div className={win.loadError} role="alert">
            <p>{errorMessage(error)}</p>
            <Btn onClick={retry}>Try again</Btn>
          </div>
        ) : (
          <p className={win.loading} role="status">
            Loading…
          </p>
        )
      ) : (
        <div className={styles.body}>
        {info && <Summary info={info} topics={topics} />}
        {info && data?.trend && <StudentTrend trend={data.trend} />}
        {info && <ReviewPacks packs={info.packs} />}
        <div className={styles.cols}>
          <section className={styles.main} aria-labelledby={real ? `${titleId}-topics` : undefined}>
            <div className={styles.mainHead}>
              <h3 id={real ? `${titleId}-topics` : undefined} className={styles.h3}>
                Lessons <span className={styles.h3Count}>{topics.length}</span>
              </h3>
            </div>
            {subjects.length > 1 && (
              <div className={styles.subjects} role="group" aria-label="Subject">
                {[['all', topics.length] as [string, number], ...subjects].map(([name, n]) => (
                  <button
                    key={name}
                    type="button"
                    className={subject === name ? `${styles.subj} ${styles.subjOn}` : styles.subj}
                    aria-pressed={subject === name}
                    onClick={() => setSubject(name)}
                  >
                    {name === 'all' ? 'All' : name} <span>{n}</span>
                  </button>
                ))}
              </div>
            )}
            <div className={styles.list}>
              {topics.length === 0 ? (
                <div className={styles.emptyCard}>
                  <span className={styles.emptyIcon} aria-hidden="true">
                    <TrendingUp size={30} />
                  </span>
                  <p>
                    No rounds yet. Scores show here after {info?.schoolId ?? student.schoolId} plays a game.
                  </p>
                </div>
              ) : (
                shown.map((t) => (
                  <LessonCard
                    key={t.topic}
                    t={t}
                    expanded={expanded.includes(t.topic) || found?.topic === t}
                    onExpand={() => setExpanded((list) => (list.includes(t.topic) ? list.filter((x) => x !== t.topic) : [...list, t.topic]))}
                    open={openPaths.includes(t.topic)}
                    onToggle={() =>
                      setOpenPaths((list) => (list.includes(t.topic) ? list.filter((x) => x !== t.topic) : [...list, t.topic]))
                    }
                    picked={found?.topic === t ? picked : null}
                    onPick={onPick}
                  />
                ))
              )}
            </div>
          </section>
          {found ? (
            <RoundDetail topic={found.topic.topic} round={found.round} onClose={() => onPick(null)} />
          ) : (
            // The rules card only while a difficulty path is open; otherwise the lessons get the full width.
            openPaths.length > 0 && <Rules tab={tab} onTab={setTab} />
          )}
        </div>
        </div>
      )}
    </div>
  )
}

// ---------- Plain words (the Teacher reads these first) ----------

/** How the Student is doing overall (words first, % small), then plain counts. Game rewards come last, small. */
function Summary({ info, topics }: { info: StudentLevelsAnswer['student']; topics: LevelTopic[] }) {
  const streak = streakShown(info.streakDays) ?? 0
  const standing = standingOf(info.mastery)
  const rounds = topics.reduce((s, t) => s + t.roundCount, 0)
  const avg = averageScore(topics)
  return (
    <div className={styles.summary}>
      <div className={`${styles.standing} ${styles['st_' + standing.tone]}`}>
        <span className={styles.standingTop}>
          <span className={styles.standingLabel}>How they&rsquo;re doing</span>
          <GuideButton />
        </span>
        <span className={styles.standingRow}>
          <strong className={styles.standingWord}>{standing.word}</strong>
          {info.mastery !== null && <span className={styles.standingPct}>{info.mastery}%</span>}
        </span>
        <span className={styles.standingLine}>
          {info.mastery === null ? 'Needs 8 answers in a lesson before we can tell.' : `${roughly(info.mastery)} of recent answers right.`}
        </span>
        {info.weakest && (
          <span className={styles.weakLine}>
            Weakest: {info.weakest.label && <span className={styles.compCode}>{info.weakest.label}</span>}
            <b>{info.weakest.text}</b>{' '}
            <span className={`${styles.weakPct} ${styles['wp_' + standingOf(info.weakest.percent).tone]}`}>
              {info.weakest.percent}% · {standingOf(info.weakest.percent).word}
            </span>
          </span>
        )}
      </div>
      <div className={styles.summaryRight}>
        <div className={styles.strip}>
          <StatStrip
            cells={[
              { big: String(rounds), label: 'rounds played', icon: Gamepad2 },
              { big: avg ? String(avg.right) : '–', small: avg ? ` of ${avg.total}` : '', label: 'average score', icon: Target },
              {
                big: String(info.packsDone),
                small: (
                  <>
                    {` of ${info.packsTotal}`}
                    {info.packsLate > 0 && <span className={styles.statLate}> · {info.packsLate} late</span>}
                  </>
                ),
                label: 'packs done',
                icon: Package,
              },
              { big: String(info.studyDaysThisWeek), small: info.studyDaysThisWeek === 1 ? ' day' : ' days', label: 'played this week', icon: CalendarDays },
            ]}
          />
        </div>
        <p className={styles.gameLine}>
          <Sparkles size={14} aria-hidden="true" /> In the game: Level {info.level} · {info.xp} XP ·{' '}
          <Star size={13} aria-hidden="true" /> {info.stars} stars · <Flame size={13} aria-hidden="true" /> {streak}-day streak
        </p>
      </div>
    </div>
  )
}

/** How many pack rows show before "Show all N". */
const PACKS_SHOWN = { laptop: 5, phone: 3 }

const PACK_TONE: Record<StudentPack['status'], Tone> = { onTime: 'ok', late: 'warn', notDone: 'neutral' }

/**
 * Every review pack of the Student's section (the same ones as "packs done"): when
 * it's due and whether this Student finished it on time, late or not yet. Not done
 * ones come first (the server's order). Packs stay open after the due date; "late"
 * is only ever shown to the Teacher.
 */
function ReviewPacks({ packs }: { packs: StudentPack[] }) {
  const titleId = useId()
  const phone = usePhoneSideways()
  const [all, setAll] = useState(false)
  const first = phone ? PACKS_SHOWN.phone : PACKS_SHOWN.laptop
  const shown = all ? packs : packs.slice(0, first)
  const counts = packCountsLine(packs)
  const today = phToday()
  return (
    <section className={styles.packs} aria-labelledby={titleId}>
      <div className={styles.packsHead}>
        <h3 id={titleId} className={styles.h3}>
          Review packs <span className={styles.h3Count}>{packs.length}</span>
        </h3>
        {counts && <p className={styles.packsCounts}>{counts}</p>}
      </div>
      {packs.length === 0 ? (
        <p className={styles.packsEmpty}>No review packs assigned to this section yet.</p>
      ) : (
        <ul className={styles.packList}>
          {shown.map((p) => {
            const due = p.dueDate ? dueChip(p.dueDate, today) : null
            return (
              <li key={p.assignmentId} className={styles.packRow}>
                <span className={styles.packWho}>
                  <span className={styles.packName}>{p.name}</span>
                  <span className={styles.packLesson}>{p.lessonTitle}</span>
                </span>
                <span className={styles.packChips}>
                  <Chip tone={due && !due.past ? 'info' : 'neutral'} className={styles.packChip}>
                    {due ? due.text : 'No due date'}
                  </Chip>
                  <Chip
                    tone={PACK_TONE[p.status]}
                    className={styles.packChip}
                    icon={
                      p.status === 'onTime' ? (
                        <CheckCircle2 size={14} aria-hidden="true" />
                      ) : p.status === 'late' ? (
                        <Clock size={14} aria-hidden="true" />
                      ) : undefined
                    }
                  >
                    {packStatusText(p)}
                  </Chip>
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {packs.length > first && (
        <button type="button" className={styles.packsMore} aria-expanded={all} onClick={() => setAll((a) => !a)}>
          {all ? 'Show less' : `Show all ${packs.length}`}
        </button>
      )}
    </section>
  )
}

/** One lesson: one line (subject, name, status, last score); tap it for each round's score and the difficulty path. */
function LessonCard({
  t,
  expanded,
  onExpand,
  open,
  onToggle,
  picked,
  onPick,
}: {
  t: LevelTopic
  expanded: boolean
  onExpand: () => void
  open: boolean
  onToggle: () => void
  picked: string | null
  onPick: (id: string | null) => void
}) {
  const standing = standingOf(t.mastery.percent)
  const newestFirst = [...t.rounds].reverse()
  const shownRounds = newestFirst.slice(0, 5)
  const earlier = t.roundCount - shownRounds.length
  const lastRound = newestFirst[0]
  return (
    <article className={[styles.topic, expanded ? styles.topicOpen : '', picked ? styles.topicOn : ''].filter(Boolean).join(' ')}>
      <button type="button" className={styles.lessonRow} aria-expanded={expanded} onClick={onExpand}>
        <span className={styles.lessonWho}>
          <span className={styles.topicTitleRow}>
            {t.subject && <span className={styles.subject}>{t.subject}</span>}
            <span className={styles.topicName}>{t.topic}</span>
          </span>
          <span className={styles.topicMeta}>
            {t.roundCount} {t.roundCount === 1 ? 'round' : 'rounds'}
            {lastRound && ` · last played ${playedLabel(lastRound.endedAt)}`}
          </span>
        </span>
        {lastRound && (
          <span className={styles.lastScore}>
            <span className={styles.lastLabel}>Last score</span>
            <b className={lastRound.total && lastRound.right / lastRound.total < 0.5 ? styles.lowText : undefined}>
              {lastRound.right} of {lastRound.total}
            </b>
          </span>
        )}
        <span className={styles.lessonStanding}>
          <Chip tone={standing.tone}>{standing.word}</Chip>
        </span>
        <ChevronDown size={20} aria-hidden="true" className={expanded ? styles.chevOpen : styles.chev} />
      </button>

      {expanded && (
        <div className={styles.lessonBody}>
          <p className={styles.lessonLine}>
            {t.lesson} · {recentLine(t.mastery.percent, t.mastery.answers)}.
          </p>
          {t.competencies && t.competencies.length > 0 && (
            <ul className={styles.comps} aria-label="DepEd competencies">
              {t.competencies.map((c) => {
                const cs = standingOf(c.mastery.percent)
                return (
                  <li key={c.id} className={styles.comp}>
                    <span className={styles.compCode}>{c.label}</span>
                    <span className={styles.compText}>{c.text}</span>
                    <span className={styles.compPct}>{c.mastery.percent === null ? `${c.mastery.answers} of 8` : `${c.mastery.percent}%`}</span>
                    <Chip tone={cs.tone} className={styles.compChip}>
                      {cs.word}
                    </Chip>
                  </li>
                )
              })}
            </ul>
          )}
          <table className={styles.scores}>
            <thead>
              <tr>
                <th>Played</th>
                <th>Game</th>
                <th>Score</th>
                <th>Buddy Help</th>
              </tr>
            </thead>
            <tbody>
              {shownRounds.map((r) => {
                const Icon = gameIcon(r.game)
                const pct = r.total ? r.right / r.total : 0
                return (
                  <tr key={r.id}>
                    <td>{playedLabel(r.endedAt)}</td>
                    <td>
                      <span className={styles.gameCell}>
                        <i className={styles.keyDot} aria-hidden="true">
                          <Icon size={12} strokeWidth={2.6} />
                        </i>
                        {gameName(r.game)}
                      </span>
                    </td>
                    <td>
                      <span className={styles.scoreCell}>
                        <b className={pct < 0.5 ? styles.low : undefined}>
                          {r.right} of {r.total}
                        </b>
                        <span className={styles.scorePips} aria-hidden="true">
                          {Array.from({ length: r.total }, (_, i) => (
                            <i key={i} className={i < r.right ? styles.pipOn : undefined} />
                          ))}
                        </span>
                      </span>
                    </td>
                    <td className={styles.helpCell}>{r.helpsUsed === 0 ? '–' : r.helpsUsed === 1 ? '1 time' : `${r.helpsUsed} times`}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {earlier > 0 && <p className={styles.earlier}>+{earlier} earlier {earlier === 1 ? 'round' : 'rounds'}</p>}

          <button type="button" className={styles.pathToggle} aria-expanded={open} onClick={onToggle}>
            <TrendingUp size={17} aria-hidden="true" />
            {open ? 'Hide how the difficulty changed' : 'See how the difficulty changed'}
            <span className={`${styles.nextMini} ${TONE[t.level]}`}>next round: {LEVEL_NAME[t.level]}</span>
            <ChevronDown size={18} aria-hidden="true" className={open ? styles.chevOpen : styles.chev} />
          </button>
          {open && (
            <div className={styles.pathWrap}>
              <p className={styles.pathHint}>
                Each dot is one round. Higher means harder questions. <b>Tap a dot</b> to see why it changed.
              </p>
              <LevelPath rounds={t.rounds} earlier={t.roundCount - t.rounds.length} picked={picked} onPick={onPick} />
            </div>
          )}
        </div>
      )}
    </article>
  )
}

/** The small "?" by "How they're doing": what the words mean, in a pop-out (Escape or a tap outside closes it). */
function GuideButton() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    // Capture phase: Escape closes only the pop-out, not My Students behind it (like RowMenu).
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      e.stopImmediatePropagation()
      setOpen(false)
      btnRef.current?.focus({ preventScroll: true })
    }
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('keydown', onKey, true)
    // On a sideways phone the page scrolls: bring the whole pop-out into view.
    ref.current?.querySelector('[role="dialog"]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])
  return (
    <span ref={ref} className={styles.guideWrap}>
      <button
        ref={btnRef}
        type="button"
        className={styles.guideBtn}
        aria-label="How to read this"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        ?
      </button>
      {open && <Guide />}
    </span>
  )
}

/** What the words mean (inside the "?" pop-out). */
function Guide() {
  const rows: { s: Standing; text: ReactNode }[] = [
    { s: standingOf(95), text: <><b>90% or more</b> of recent answers right.</> },
    { s: standingOf(85), text: <><b>80 to 89%</b>. Mastered.</> },
    { s: standingOf(77), text: <><b>75 to 79%</b>. Meets the minimum.</> },
    { s: standingOf(70), text: <><b>65 to 74%</b>. Practice helps.</> },
    { s: standingOf(30), text: <><b>Under 65%</b>. Needs help: a good time to check in.</> },
    { s: standingOf(null), text: <>Fewer than <b>8 answers</b>.</> },
  ]
  return (
    <div className={styles.guidePop} role="dialog" aria-label="How to read this">
      <h3 className={styles.sideTitle}>
        <BookOpen size={21} aria-hidden="true" /> How to read this
      </h3>
      <ul className={styles.guide}>
        {rows.map(({ s, text }) => (
          <li key={s.word}>
            <Chip tone={s.tone} className={styles.guideChip}>
              {s.word}
            </Chip>
            <span>{text}</span>
          </li>
        ))}
      </ul>
      <p className={styles.guideNote}>
        Words from the <b>DepEd grading descriptors</b> (DO 15, s. 2026). <b>Recent</b> = the last 20 answers, so old mistakes fade out. A <b>Buddy Help</b> answer counts as half.
      </p>
      <p className={styles.honest}>
        <Lightbulb size={17} aria-hidden="true" />
        <span>
          <b>Rule-based</b>: the same answers always give the same result. AI only drafts questions.
        </span>
      </p>
    </div>
  )
}

// ---------- The difficulty path ----------

const ORDER: LevelName[] = ['easy', 'medium', 'hard']
// Design px. The path scrolls sideways inside its card when there's no room (phone).
const X0 = 72
const LANE_STEP = 28
const LANE_TOP = 14
const W = 640
const STEP = 104
const laneY = (l: LevelName) => LANE_TOP + (2 - ORDER.indexOf(l)) * LANE_STEP
const DATE_Y = laneY('easy') + 30
const H = DATE_Y + 8

/** 3 dashed lanes, the start dot, one dot per round on its end level, joined by a step line. */
function LevelPath({
  rounds,
  earlier,
  picked,
  onPick,
}: {
  rounds: LevelRound[]
  earlier: number
  picked: string | null
  onPick: (id: string | null) => void
}) {
  if (rounds.length === 0) return null
  const step = Math.min(STEP, (W - X0 - 24) / rounds.length)
  const pts = [{ x: X0, y: laneY(rounds[0].startLevel) }, ...rounds.map((r, i) => ({ x: X0 + step * (i + 1), y: laneY(r.endLevel) }))]
  const d = pts.map((p, i) => (i === 0 ? `M${p.x},${p.y}` : `H${(pts[i - 1].x + p.x) / 2}V${p.y}H${p.x}`)).join('')
  const width = pts[pts.length - 1].x + 40

  return (
    <div className={styles.pathBox}>
      <div className={styles.path} style={{ width: Math.max(width, 420), height: H }}>
        <svg width="100%" height={H} className={styles.svg} aria-hidden="true">
          {(['hard', 'medium', 'easy'] as LevelName[]).map((l) => (
            <g key={l}>
              <line x1={X0 - 8} x2="100%" y1={laneY(l)} y2={laneY(l)} className={styles.lane} />
              <text x={0} y={laneY(l) + 4.5} className={`${styles.laneTxt} ${TONE[l]}`}>
                {LEVEL_NAME[l]}
              </text>
            </g>
          ))}
          <path d={d} className={styles.trail} />
          <circle cx={pts[0].x} cy={pts[0].y} r={5} className={styles.startDot} />
          <text x={pts[0].x} y={DATE_Y} className={styles.dateTxt} textAnchor="middle">
            {earlier > 0 ? `+${earlier} earlier` : 'start'}
          </text>
          {rounds.map((r, i) => {
            const p = pts[i + 1]
            const prev = pts[i]
            if (r.change === 'keep') return null
            return (
              <text
                key={r.id}
                x={(prev.x + p.x) / 2 + 8}
                y={(prev.y + p.y) / 2 + 5}
                className={r.change === 'up' ? styles.upTxt : styles.downTxt}
              >
                {r.change === 'up' ? '▲' : '▼'}
              </text>
            )
          })}
          {rounds.map((r, i) => (
            <text key={r.id} x={pts[i + 1].x} y={DATE_Y} className={styles.dateTxt} textAnchor="middle">
              {playedLabel(r.endedAt)}
            </text>
          ))}
        </svg>
        {rounds.map((r, i) => {
          const p = pts[i + 1]
          const Icon = gameIcon(r.game)
          const on = picked === r.id
          const label = `${gameName(r.game)}, ${playedLabel(r.endedAt)}, ${reasonScore(r.reason).split(' (')[0]}, next round ${LEVEL_NAME[r.endLevel]}`
          return (
            <button
              key={r.id}
              type="button"
              data-round-id={r.id}
              className={on ? `${styles.node} ${styles.nodeOn}` : styles.node}
              style={{ left: p.x, top: p.y }}
              aria-label={label}
              aria-pressed={on}
              onClick={() => onPick(on ? null : r.id)}
            >
              <span className={`${styles.dot} ${TONE[r.endLevel]}`}>
                <Icon size={14} strokeWidth={2.6} aria-hidden="true" />
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ---------- The right card ----------

function Rules({ tab, onTab }: { tab: RulesTab; onTab: (t: RulesTab) => void }) {
  return (
    <aside className={styles.side} aria-label={tab === 'levels' ? 'How levels change' : 'How mastery works'}>
      <div className={styles.tabs}>
        <Pills
          label="Rules"
          value={tab}
          onChange={onTab}
          items={[
            { value: 'levels', label: 'Levels' },
            { value: 'mastery', label: 'Mastery' },
          ]}
        />
      </div>
      {tab === 'levels' ? <LevelRules /> : <MasteryRules />}
      <p className={styles.honest}>
        <Lightbulb size={17} aria-hidden="true" />
        <span>
          Levels and mastery are <b>rule-based</b>: the same answers always give the same result. AI is only used to draft questions
          from your lessons.
        </span>
      </p>
    </aside>
  )
}

function LevelRules() {
  return (
    <>
      <h3 className={styles.sideTitle}>
        <ListChecks size={21} aria-hidden="true" /> How levels change
      </h3>
      <ol className={styles.rules}>
        <li>
          <b>3 right in a row</b> → one level up.
        </li>
        <li>
          <b>2 wrong in a row</b> → one level down.
        </li>
        <li>
          <b>Next round starts</b> from mastery: under 75% on Remember, 75–89% on Understand, 90% and up on Apply.
        </li>
        <li>
          <b>Buddy Help answers</b> don&rsquo;t count as right for the level.
        </li>
      </ol>
    </>
  )
}

function MasteryRules() {
  return (
    <>
      <h3 className={styles.sideTitle}>
        <Target size={21} aria-hidden="true" /> How mastery works
      </h3>
      <ol className={styles.rules}>
        <li>
          <b>Mastery</b> = right answers out of the <b>last 20</b> in a DepEd competency, so old mistakes fade out.
        </li>
        <li>
          A <b>Buddy Help</b> answer counts as <b>half</b> right.
        </li>
        <li>
          It shows after <b>8 answers</b>. One good round isn&rsquo;t mastery yet.
        </li>
        <li>
          <b>80% or more</b> = mastered. <b>Under 65%</b> (Emerging) → <b>Needs help</b>.
        </li>
      </ol>
    </>
  )
}

function Mini({ level }: { level: LevelName }) {
  return <span className={`${styles.mini} ${TONE[level]}`}>{LEVEL_NAME[level]}</span>
}

function Dot({ a }: { a: LevelAnswer }) {
  if (a.helped)
    return (
      <span className={`${styles.ans} ${styles.ansHelp}`} role="img" aria-label="Buddy Help">
        ?
      </span>
    )
  return (
    <span className={`${styles.ans} ${a.right ? styles.ansOk : styles.ansNo}`} role="img" aria-label={a.right ? 'right' : 'wrong'}>
      {a.right ? <Check size={15} strokeWidth={3.2} aria-hidden="true" /> : <X size={15} strokeWidth={3.2} aria-hidden="true" />}
    </span>
  )
}

function Dots({ answers }: { answers: LevelAnswer[] }) {
  return (
    <span className={styles.dots}>
      {answers.map((a, i) => (
        <Dot key={i} a={a} />
      ))}
    </span>
  )
}

function CheckBox({ c }: { c: LevelCheck }) {
  const line = checkLine(c)
  return (
    <div className={c.kind === 'streak' ? `${styles.check} ${styles.move}` : styles.check}>
      <span className={styles.checkLabel}>
        Answers {c.from}
        {c.to > c.from ? `–${c.to}` : ''}
      </span>
      <Dots answers={c.answers} />
      <span className={styles.checkOut}>
        {line.stays === null ? (
          <>{line.score} · too few for a check</>
        ) : (
          <>
            {line.score} → {line.stays && 'stays '}
            <Mini level={line.level} />
            {line.note && ` (${line.note})`}
          </>
        )}
      </span>
    </div>
  )
}

function RoundDetail({ topic, round, onClose }: { topic: string; round: LevelRound; onClose: () => void }) {
  const end = endLine(round)
  const game = round.game as GameId
  return (
    <aside className={`${styles.side} ${styles.detail}`} aria-label="Round detail">
      <div className={styles.detailTop}>
        {gameThumbs[game] && <img src={gameThumbs[game]} alt="" className={styles.detailThumb} />}
        <div>
          <h3 className={`${styles.sideTitle} ${styles.detailTitle}`} tabIndex={-1} data-detail-title>
            {gameName(round.game)} · {playedLabel(round.endedAt)}
          </h3>
          <p className={styles.sideSub}>
            {topic} · {phTime(round.endedAt)} · {roundMinutes(round.startedAt, round.endedAt)}
          </p>
        </div>
        <button type="button" className={styles.closeX} aria-label="Close the round detail" onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <p className={styles.startLine}>
        Started on <Mini level={round.startLevel} />
      </p>

      {round.checks.length > 0 ? (
        round.checks.map((c) => <CheckBox key={c.from} c={c} />)
      ) : (
        <div className={styles.check}>
          <span className={styles.checkLabel}>All answers</span>
          <Dots answers={round.answers} />
        </div>
      )}

      <div className={styles.endBox}>
        <span className={styles.checkLabel}>End of round</span>
        <strong>{reasonScore(round.reason)}</strong>
        <span>
          {end.lead}, so the next round {end.verb} <Mini level={end.level} />
          {end.note && ` (${end.note})`}
        </span>
      </div>

      <p className={styles.legend}>
        <span>
          <span aria-hidden="true"><Dot a={{ right: true, helped: false }} /></span> right
        </span>
        <span>
          <span aria-hidden="true"><Dot a={{ right: false, helped: false }} /></span> wrong
        </span>
        <span>
          <span aria-hidden="true"><Dot a={{ right: true, helped: true }} /></span> Buddy Help (counts as not right)
        </span>
      </p>
    </aside>
  )
}

