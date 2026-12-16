import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarDays, Gamepad2, Mic, Moon, Pencil, PartyPopper, Target } from 'lucide-react'
import { FishIcon } from '../../games/FishIcon'
import { TiradorIcon } from '../../games/TiradorIcon'
import { JeepIcon } from '../../games/JeepIcon'
import { TalonIcon } from '../../games/TalonIcon'
import { EggIcon } from '../../games/EggIcon'
import { DropIcon } from '../../games/DropIcon'
import { SipaIcon } from '../../games/SipaIcon'
import { FlappyIcon } from '../../games/FlappyIcon'
import { paths } from '../../routes/paths'
import { errorMessage } from '../api/client'
import type { BandCounts, ProgressPack, SectionProgress } from '../api/sectionsApi'
import { buddyHeads, GAME_INFO, type GameIconComponent } from '../assets'
import { BANDS, bandTotal, chartTop, classWeakest, completion, isEmerging, weekName, weeksOf } from '../data/analytics'
import { boardWeek } from '../data/board'
import { dueChip, nobodyPlayed, orderPacks, weekLabel } from '../data/reports'
import { standingOf } from '../data/standing'
import type { GameId } from '../data/types'
import { toBuddyHead, useSection, useSectionBoard, useSectionProgress } from '../data/useTeacherData'
import { progressPath, progressViewOf, studentPagePath, studentsPath, type PageProps, type ProgressView } from '../planner/pages'
import { Btn, Chip, EmptyLine, Heading, PageBody, Pills, Sub, Title } from '../planner/ui'
import { PrintClassButton } from './ClassReport'
import { StatStrip } from './Home'
import styles from './Progress.module.css'
import { StarBoardLeft, StarBoardRight } from './StarBoard'

/**
 * The Progress page (step 9, learning analytics in revision step 5, Star Students in step 6).
 * Three views, in the URL:
 *   Activity: this week's numbers, who played each day (last 4 weeks), study days, then
 *             the review packs (all together + each one) and who has been away 7+ days.
 *   Learning: the whole class's weakest DepEd competency, mastery by competency with how
 *             many Students are in each DepEd band, then each Student's weakest competency.
 *   Star Students: the weekly class XP board (StarBoard.tsx): ranks, all time, ribbons.
 * Every number comes from GET /api/sections/:id/progress. Mastery is rule-based (last 20
 * answers per competency). Engagement = behavioral engagement (Fredricks et al., 2004).
 */

/** School ID chips shown on a pack before "+N more". */
const CHIPS_SHOWN = 8

const GAME_ICON: Record<GameId, GameIconComponent> = { 'quiz-show': Mic, 'match-up': FishIcon, 'fill-blank': Pencil, 'tumbang-lata': TiradorIcon, jeepney: JeepIcon, talon: TalonIcon, habulan: EggIcon, basaan: DropIcon, sipa: SipaIcon, flappy: FlappyIcon }

const NOTHING_YET = 'Nothing here yet. It fills in as your students play.'

/** Loading, the error with Try again, or null when the progress is here. */
function LoadState({ loading, error, retry }: { loading: boolean; error: unknown; retry: () => void }) {
  if (error)
    return (
      <EmptyLine action={<Btn onClick={retry}>Try again</Btn>}>
        <span role="alert">{errorMessage(error)}</span>
      </EmptyLine>
    )
  if (loading)
    return (
      <p className={styles.loading} role="status">
        Loading your class’s progress…
      </p>
    )
  return null
}

// ---------- Left page ----------

export function ProgressLeft({ live, query }: PageProps) {
  const { active } = useSection()
  const { progress, loading, error, retry } = useSectionProgress()
  const { board } = useSectionBoard()
  const navigate = useNavigate()
  const view = progressViewOf(query)
  const sectionName = active ? `Grade ${active.grade} – ${active.name}` : ''
  const ready = !!progress && progress.registered > 0

  return (
    <PageBody side="L">
      <div className={styles.titleRow}>
        <Title>Progress</Title>
        <div className={styles.titleTools}>
          {ready && live && view !== 'board' && <PrintClassButton className={styles.printBtn} />}
          <div className={styles.viewSwitch}>
            <Pills<ProgressView>
              label="Show"
              items={[
                { value: 'activity', label: 'Activity' },
                { value: 'learning', label: 'Learning' },
                { value: 'board', label: 'Star Students' },
              ]}
              value={view}
              onChange={(v) => navigate(progressPath(v), { replace: true })}
            />
          </div>
        </div>
      </div>
      <Sub>
        {sectionName}
        {view === 'board'
          ? board && ` · this week (${boardWeek(board.week)})`
          : progress && (view === 'activity' ? ` · ${weekLabel(progress.week.from)}` : ' · from each Student’s last 20 answers')}
      </Sub>

      {view === 'board' && progress && progress.registered > 0 ? (
        <StarBoardLeft />
      ) : !progress ? (
        <LoadState loading={loading} error={error} retry={retry} />
      ) : progress.registered === 0 ? (
        <EmptyLine action={<Btn variant="primary" onClick={() => navigate(studentsPath())}>My Students</Btn>}>
          Add students in My Students. Their progress shows up here.
        </EmptyLine>
      ) : view === 'activity' ? (
        <Activity progress={progress} live={live} />
      ) : (
        <Learning progress={progress} live={live} />
      )}
    </PageBody>
  )
}

// ---------- Activity (behavioral engagement) ----------

function Activity({ progress, live }: { progress: SectionProgress; live: boolean }) {
  const none = nobodyPlayed(progress)
  const dash = (n: number | null, suffix = '') => (none || n === null ? '–' : `${n}${suffix}`)
  return (
    <>
      <StatStrip
        cells={[
          { big: dash(progress.week.played), small: none ? undefined : `/${progress.registered}`, label: 'played', icon: Gamepad2 },
          { big: dash(progress.week.rounds), label: 'rounds', icon: Target },
          { big: dash(progress.week.studyDaysAverage), label: 'study days', icon: CalendarDays },
          { big: String(progress.away.length), label: 'away 7+ days', icon: Moon },
        ]}
      />
      {none ? (
        <EmptyLine>{NOTHING_YET}</EmptyLine>
      ) : (
        <>
          <DailyChart progress={progress} live={live} />
          <section className={styles.days}>
            <Heading after={<span className={styles.hint}>how many days each Student played</span>}>Study days this week</Heading>
            <StudyDaysChart studyDays={progress.week.studyDays} />
          </section>
        </>
      )}
    </>
  )
}

/** Height of the "Each day" bars at the top of the y axis (stage px). */
const DAILY_H = 190

/**
 * Students (or rounds) on each day of the last 4 weeks: one axis, one color, today in
 * orange with its number, days still to come as dashed stubs.
 */
function DailyChart({ progress, live }: { progress: SectionProgress; live: boolean }) {
  const [metric, setMetric] = useState<'students' | 'rounds'>('students')
  const { today } = useSectionProgress()
  const top = chartTop(metric, progress.daily, progress.registered)
  const weeks = weeksOf(progress.daily)
  const ticks = [0, Math.round(top / 2), top]
  const valueOf = (d: SectionProgress['daily'][number]) => (metric === 'students' ? d.students : d.rounds)
  const unit = metric === 'students' ? 'Students' : 'rounds'
  const spoken = weeks
    .map((w, i) => `${weekName(w, i === weeks.length - 1)}: ${w.map((d) => `${d.weekday} ${valueOf(d) ?? 'not yet'}`).join(', ')}`)
    .join('. ')
  return (
    <section className={styles.daily} aria-labelledby={live ? 'progress-daily' : undefined}>
      <div className={styles.headRow}>
        <Heading after={<span className={styles.hint}>{metric === 'students' ? 'Students who played' : 'rounds played'}</span>}>
          <span id={live ? 'progress-daily' : undefined}>Each day</span>
        </Heading>
        <div className={styles.smallPills}>
          <Pills
            label="Count"
            items={[
              { value: 'students', label: 'Students' },
              { value: 'rounds', label: 'Rounds' },
            ]}
            value={metric}
            onChange={setMetric}
          />
        </div>
      </div>
      <div className={styles.plot} role="img" aria-label={`${unit} each day. ${spoken}`}>
        <div className={styles.yAxis} style={{ height: DAILY_H }} aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} style={{ bottom: (t / top) * DAILY_H - 8 }}>
              {t}
            </span>
          ))}
        </div>
        <div className={styles.plotArea} style={{ height: DAILY_H }} aria-hidden="true">
          {ticks.slice(1).map((t) => (
            <i key={t} className={t === top ? `${styles.grid} ${styles.gridTop}` : styles.grid} style={{ bottom: (t / top) * DAILY_H }} />
          ))}
          <div className={styles.weeks} style={{ gridTemplateColumns: `repeat(${weeks.length}, 1fr)` }}>
            {weeks.map((w) => (
              <div key={w[0].day} className={styles.week} style={{ gridTemplateColumns: `repeat(${w.length}, 1fr)` }}>
                {w.map((d) => {
                  const v = valueOf(d)
                  const isToday = d.day === today
                  return (
                    <div key={d.day} className={styles.dayCol} title={`${d.weekday} ${d.day.slice(5)}: ${v ?? '–'} ${unit}`}>
                      {isToday && v !== null && <span className={styles.todayVal}>{v}</span>}
                      {v === null ? (
                        <span className={styles.future} />
                      ) : (
                        <span
                          className={isToday ? `${styles.dayBar} ${styles.dayBarToday}` : styles.dayBar}
                          style={{ height: v === 0 ? 0 : Math.max(4, (v / top) * DAILY_H) }}
                        />
                      )}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className={styles.weekLabels} style={{ gridTemplateColumns: `repeat(${weeks.length}, 1fr)` }} aria-hidden="true">
        {weeks.map((w, i) => (
          <span key={w[0].day} className={i === weeks.length - 1 ? styles.weekNow : undefined}>
            {weekName(w, i === weeks.length - 1)}
          </span>
        ))}
      </div>
    </section>
  )
}

// ---------- Learning (mastery by DepEd competency) ----------

/** How many Students are in each DepEd band, as one bar (2px gaps between the parts). */
export function BandBar({ bands, className }: { bands: BandCounts; className?: string }) {
  const total = bandTotal(bands)
  return (
    <span className={[styles.bandBar, className].filter(Boolean).join(' ')} aria-hidden="true">
      {BANDS.map((b) =>
        bands[b.key] > 0 ? (
          <span key={b.key} className={`${styles.band} ${styles['b_' + b.key]}`} style={{ flexGrow: bands[b.key] / Math.max(total, 1) }} title={`${b.word}: ${bands[b.key]}`} />
        ) : null,
      )}
    </span>
  )
}

const bandsSpoken = (b: BandCounts) =>
  BANDS.filter((x) => b[x.key] > 0)
    .map((x) => `${b[x.key]} ${x.word}`)
    .join(', ')

function Learning({ progress, live }: { progress: SectionProgress; live: boolean }) {
  const weakest = classWeakest(progress)
  if (progress.topics.length === 0) return <EmptyLine>{NOTHING_YET}</EmptyLine>
  const rest = progress.topics.filter((t) => t !== weakest)
  return (
    <>
      {weakest && weakest.percent !== null && (
        <div className={styles.weakCard}>
          <span className={styles.weakLabel}>
            <Target size={16} strokeWidth={2.4} aria-hidden="true" /> Whole class’s weakest competency
          </span>
          <div className={styles.weakRow}>
            <div className={styles.weakText}>
              <strong className={styles.weakName}>
                {weakest.label && <span className={styles.compCode}>{weakest.label}</span>}
                {weakest.topic}
              </strong>
              <span className={styles.weakMeta}>
                {weakest.lesson} ·{' '}
                {weakest.bands.emerging > 0 ? (
                  <>
                    <b>
                      {weakest.bands.emerging} of {progress.registered}
                    </b>{' '}
                    Students are Emerging
                  </>
                ) : (
                  <>
                    <b>
                      {weakest.played} of {progress.registered}
                    </b>{' '}
                    Students answered it
                  </>
                )}
              </span>
            </div>
            <div className={styles.weakScore}>
              <strong className={styles.weakPct}>{weakest.percent}%</strong>
              <Chip tone={standingOf(weakest.percent).tone} className={styles.wordChip}>
                {standingOf(weakest.percent).word}
              </Chip>
            </div>
          </div>
          <BandBar bands={weakest.bands} className={styles.weakBar} />
          <span className="visually-hidden">{bandsSpoken(weakest.bands)}</span>
        </div>
      )}

      <section className={styles.topics} aria-labelledby={live ? 'progress-topics' : undefined}>
        <Heading after={<span className={styles.hint}>weakest first</span>}>
          <span id={live ? 'progress-topics' : undefined}>Mastery by competency</span>
        </Heading>
        <p className={styles.bandLegend}>
          {BANDS.map((b) => (
            <span key={b.key} className={styles.bandLegendItem}>
              <i className={`${styles.swatch} ${styles['b_' + b.key]}`} aria-hidden="true" />
              {b.word}
            </span>
          ))}
        </p>
        <ul className={styles.topicList}>
          {rest.map((t) => {
            const w = standingOf(t.percent)
            return (
              <li key={`${t.label ?? ''}|${t.topic}`} className={styles.comp}>
                <strong className={styles.compName} title={t.topic}>
                  {t.label && <span className={styles.compCode}>{t.label}</span>}
                  {t.topic}
                </strong>
                <div className={styles.compLine}>
                  <span className={styles.compMeta}>
                    {t.lesson} · {t.played}/{progress.registered} played
                  </span>
                  {t.percent === null ? (
                    <span className={styles.notEnough}>Not enough answers yet</span>
                  ) : (
                    <>
                      <BandBar bands={t.bands} className={styles.compBar} />
                      <strong className={styles.compPct}>{t.percent}%</strong>
                      <Chip tone={w.tone} className={styles.wordChipSm}>
                        {w.word}
                      </Chip>
                      <span className="visually-hidden">{bandsSpoken(t.bands)}</span>
                    </>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    </>
  )
}

/** How many Students played 0, 1, 2… days this week. "0 days" is soft red; a count of 0 has no bar. */
function StudyDaysChart({ studyDays }: { studyDays: SectionProgress['week']['studyDays'] }) {
  const max = Math.max(...studyDays.map((d) => d.count), 1)
  const label = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`
  const spoken = studyDays.map((d) => `${label(d.days)}: ${d.count}`).join(', ')
  return (
    <div
      className={styles.chart}
      style={{ gridTemplateColumns: `repeat(${studyDays.length}, 1fr)` }}
      role="img"
      aria-label={`Students by study days this week. ${spoken}`}
    >
      {studyDays.map((d) => (
        <div key={d.days} className={d.days === 0 ? `${styles.col} ${styles.colZero}` : styles.col}>
          <span className={styles.colNumber}>{d.count}</span>
          <span className={styles.colBar} style={{ height: d.count === 0 ? 0 : Math.max(8, (d.count / max) * 74) }} />
          <span className={styles.colDay}>{label(d.days)}</span>
        </div>
      ))}
    </div>
  )
}

// ---------- Right page ----------

export function ProgressRight({ query }: PageProps) {
  const view = progressViewOf(query)
  if (view === 'board')
    return (
      <PageBody side="R">
        <StarBoardRight />
      </PageBody>
    )
  return view === 'learning' ? <EachStudent /> : <ReviewPacks />
}

function ReviewPacks() {
  const { progress, today } = useSectionProgress()
  const navigate = useNavigate()

  return (
    <PageBody side="R">
      <Title color="blue">Review packs</Title>
      <Sub>Who finished each pack (every game played once)</Sub>

      {/* No progress yet, or no Students: the left page says what to do. */}
      {progress && progress.registered > 0 && (
        <div className={styles.scroll}>
          {progress.packs.length === 0 ? (
            <EmptyLine action={<Btn variant="primary" onClick={() => navigate(paths.teacher.lessons)}>Lessons</Btn>}>
              No review packs yet. Assign a lesson in Lessons.
            </EmptyLine>
          ) : (
            <>
              {progress.packs.length > 1 && <Completion progress={progress} />}
              {orderPacks(progress.packs, today).map((p) => (
                <PackCard key={p.assignmentId} pack={p} registered={progress.registered} today={today} />
              ))}
            </>
          )}
          <Away progress={progress} />
        </div>
      )}
    </PageBody>
  )
}

/** All the packs together: every Student × pack, on time / late / not yet. */
function Completion({ progress }: { progress: SectionProgress }) {
  const c = completion(progress)
  return (
    <div className={styles.compl}>
      <div className={styles.complTop}>
        <span className={styles.complLabel}>All {progress.packs.length} packs together</span>
        <strong className={styles.complBig}>{c.donePct}%</strong>
        <span className={styles.complSmall}>done</span>
      </div>
      <span className={`${styles.doneBar} ${styles.complBar}`} aria-hidden="true">
        <span className={styles.doneFill} style={{ width: `${c.onTimePct}%` }} />
        <span className={styles.lateFill} style={{ left: `${c.onTimePct}%`, width: `${c.latePct}%` }} />
      </span>
      <p className={styles.legend}>
        <span className={styles.legendItem}>
          <i className={`${styles.dot} ${styles.dotGreen}`} aria-hidden="true" />
          {c.onTimePct}% on time
        </span>
        <span className={styles.legendItem}>
          <i className={`${styles.dot} ${styles.dotYellow}`} aria-hidden="true" />
          {c.latePct}% late
        </span>
        <span className={styles.legendItem}>
          <i className={`${styles.dot} ${styles.dotGrey}`} aria-hidden="true" />
          {c.notYetPct}% not yet
        </span>
      </p>
    </div>
  )
}

/** Students with no round in the last 7 days (never played included). */
function Away({ progress }: { progress: SectionProgress }) {
  const navigate = useNavigate()
  return (
    <section className={styles.help}>
      <Heading after={<span className={styles.hint}>no game in the last 7 days</span>}>Away 7+ days</Heading>
      {progress.away.length === 0 ? (
        <p className={styles.helpEmpty}>Everyone played this week.</p>
      ) : (
        <ChipRow label="" list={progress.away} onOpen={(id) => navigate(studentPagePath(id))} onMore={() => navigate(studentsPath())} />
      )}
    </section>
  )
}

/** Every Student's weakest DepEd competency, lowest first (panel point 9). */
function EachStudent() {
  const { progress } = useSectionProgress()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<'all' | 'emerging'>('all')
  const list = progress?.students ?? []
  const emerging = list.filter(isEmerging)
  const shown = filter === 'emerging' ? emerging : list
  return (
    <PageBody side="R">
      <Title color="blue">Each Student</Title>
      <Sub>Each Student’s weakest competency, lowest first</Sub>
      {progress && progress.registered > 0 && (
        <>
          <div className={styles.filterRow}>
            <Pills
              label="Show"
              items={[
                { value: 'all', label: `All ${list.length}` },
                { value: 'emerging', label: `Emerging ${emerging.length}` },
              ]}
              value={filter}
              onChange={setFilter}
            />
          </div>
          {shown.length === 0 ? (
            <p className={styles.helpEmpty}>Nobody is under 65% right now.</p>
          ) : (
            <ul className={styles.stuList}>
              {shown.map((s) => {
                const head = toBuddyHead(s.buddy)
                const w = standingOf(s.weakest?.percent ?? null)
                return (
                  <li key={s.studentId} className={styles.stuRow}>
                    {head ? <img src={buddyHeads[head]} alt="" className={styles.head} /> : <span className={`${styles.head} ${styles.headEmpty}`} aria-hidden="true" />}
                    <span className={styles.who}>
                      <span className={styles.whoTop}>
                        <strong className={styles.sid}>{s.schoolId}</strong>
                        {s.name && <span className={styles.sname}>{s.name}</span>}
                      </span>
                      <span className={styles.stuComp}>
                        {s.weakest ? (
                          <>
                            {s.weakest.label && <span className={styles.compCode}>{s.weakest.label}</span>}
                            {s.weakest.text}
                          </>
                        ) : (
                          <em className={styles.early}>{Math.min(s.answers, 7)} of 8 answers so far</em>
                        )}
                      </span>
                    </span>
                    <strong className={styles.stuPct}>{s.weakest ? `${s.weakest.percent}%` : ''}</strong>
                    <Chip tone={w.tone} className={styles.wordChipSm}>
                      {w.word}
                    </Chip>
                    <Btn variant="link" className={styles.open} aria-label={`Open ${s.schoolId}`} onClick={() => navigate(studentPagePath(s.studentId))}>
                      <ArrowRight size={18} strokeWidth={2.6} aria-hidden="true" />
                    </Btn>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </PageBody>
  )
}

function PackCard({ pack, registered, today }: { pack: ProgressPack; registered: number; today: string }) {
  const navigate = useNavigate()
  const due = pack.dueDate ? dueChip(pack.dueDate, today) : null
  // The bar: on time in green, then late in yellow (a pack with nobody late looks as before).
  const share = (n: number) => (registered > 0 ? (n / registered) * 100 : 0)
  const late = pack.late ?? 0
  const onTime = pack.onTime ?? pack.done - late

  return (
    <article className={styles.pack}>
      <header className={styles.packHead}>
        <div className={styles.packTitle}>
          <h3 className={styles.packName}>{pack.name}</h3>
          <span className={styles.packMeta}>
            {pack.lessonTitle} ·
            {pack.games.map((g) => {
              const Icon = GAME_ICON[g]
              return (
                <i key={g} className={styles.gameDot} title={GAME_INFO[g].name}>
                  <Icon size={12} strokeWidth={2.6} aria-hidden="true" />
                  <span className="visually-hidden">{GAME_INFO[g].name}</span>
                </i>
              )
            })}
          </span>
        </div>
        {due && (
          <Chip tone={due.past ? 'neutral' : 'warn'} className={styles.dueChip}>
            {due.text}
          </Chip>
        )}
      </header>

      <div className={styles.packBar}>
        <span className={styles.doneBar} aria-hidden="true">
          <span className={styles.doneFill} style={{ width: `${share(onTime)}%` }} />
          {late > 0 && <span className={styles.lateFill} style={{ left: `${share(onTime)}%`, width: `${share(late)}%` }} />}
        </span>
        <span className={styles.doneText}>
          <strong>{pack.done}</strong>/{registered} done
        </span>
      </div>
      {late > 0 && (
        <p className={styles.legend}>
          <span className={styles.legendItem}>
            <i className={`${styles.dot} ${styles.dotGreen}`} aria-hidden="true" />
            {onTime} on time
          </span>
          <span className={styles.legendItem}>
            <i className={`${styles.dot} ${styles.dotYellow}`} aria-hidden="true" />
            {late} late
          </span>
        </p>
      )}

      {pack.doneLate && pack.doneLate.length > 0 && (
        <ChipRow label="Done late" list={pack.doneLate} chipClassName={styles.lateChip} onOpen={(id) => navigate(studentPagePath(id))} onMore={() => navigate(studentsPath())} />
      )}
      {pack.notDone.length === 0 ? (
        <p className={styles.allDone}>
          <PartyPopper size={18} aria-hidden="true" /> Everyone finished!
        </p>
      ) : (
        <ChipRow label="Not done yet" list={pack.notDone} onOpen={(id) => navigate(studentPagePath(id))} onMore={() => navigate(studentsPath())} />
      )}
    </article>
  )
}

/** "Not done yet" / "Done late" and School ID chips that open the Student's page; "+N more" after CHIPS_SHOWN. */
function ChipRow({
  label,
  list,
  chipClassName,
  onOpen,
  onMore,
}: {
  label: string
  list: { studentId: string; schoolId: string }[]
  chipClassName?: string
  onOpen: (studentId: string) => void
  onMore: () => void
}) {
  const shown = list.slice(0, CHIPS_SHOWN)
  const more = list.length - shown.length
  const chip = chipClassName ? `${styles.idChip} ${chipClassName}` : styles.idChip
  return (
    <div className={styles.notDone}>
      {label && <span className={styles.notDoneLabel}>{label}</span>}
      {shown.map((s) => (
        <button key={s.studentId} type="button" className={chip} aria-label={`Open ${s.schoolId}`} onClick={() => onOpen(s.studentId)}>
          {s.schoolId}
        </button>
      ))}
      {more > 0 && (
        <button type="button" className={`${styles.idChip} ${styles.moreChip}`} onClick={onMore}>
          +{more} more
        </button>
      )}
    </div>
  )
}
