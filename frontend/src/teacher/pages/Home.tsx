import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarDays, ChartNoAxesColumn, Check, Gamepad2, Package, Plus, User, Users, type LucideIcon } from 'lucide-react'
import { paths } from '../../routes/paths'
import type { SectionProgress } from '../api/sectionsApi'
import { calendarOf, comingUp, currentPack, nobodyPlayed, ollieNote } from '../data/reports'
import {
  useClassSummary,
  useLessons,
  useSection,
  useSectionProgress,
  useStudents,
  useStudentsLoad,
  useTeacher,
  useTodos,
  type ShownTodo,
} from '../data/useTeacherData'
import type { TodoTarget } from '../data/types'
import { lessonStepPath, studentPagePath, studentsPath, type PageProps } from '../planner/pages'
import { SHOW_PAGE_2, usePhonePages } from '../planner/phonePages'
import { usePlannerActions } from '../planner/plannerActions'
import { Bar, Btn, Heading, OllieNote, PageBody, Sub, Title } from '../planner/ui'
import { HELP_BELOW } from '../data/standing'
import styles from './Home.module.css'

// ---------- Left page ----------

export function HomeLeft({ live }: PageProps) {
  const teacher = useTeacher()
  const { active, label, loading: sectionsLoading } = useSection()
  const summary = useClassSummary()
  const { students, loading: studentsLoading } = useStudentsLoad()
  // After a refresh: wait for the sections and Students before choosing what to show.
  const loading = sectionsLoading || studentsLoading
  // No section or no students yet: the first steps instead of To do.
  const isNew = !active || students.length === 0
  const navigate = useNavigate()
  const { phone } = usePhonePages()

  return (
    <PageBody side="L">
      <div className={styles.titleRow}>
        <Title>
          Good morning, {teacher.name}!
        </Title>
        {/* Phone: the main job one tap from Home (uploading is on the Lessons spread's page 2). */}
        {phone && active && (
          <Btn variant="primary" className={styles.addLesson} icon={<Plus size={24} strokeWidth={3} aria-hidden="true" />} onClick={() => navigate(paths.teacher.lessons, { state: SHOW_PAGE_2 })}>
            Add a lesson
          </Btn>
        )}
      </div>
      <Sub>
        {summary.todayLabel} ·{' '}
        {active ? (
          <>
            Grade {active.grade} – {active.name}
            <span className="visually-hidden"> ({label})</span>
          </>
        ) : sectionsLoading ? (
          'Loading your planner…'
        ) : (
          'Your planner is brand new'
        )}
      </Sub>

      {active && <Stats />}

      {loading ? null : isNew ? (
        <>
          <GetStarted live={live} />
          {/* A new Teacher's first upload still gets its "Check the questions" row. */}
          <TodoList live={live} openOnly />
        </>
      ) : (
        <TodoList live={live} />
      )}
    </PageBody>
  )
}

/** One box of a stats strip: a big number, a small "/7" after it, and a label with an icon. */
export interface StatCell {
  big: string
  /** " of 5"; the Student page adds a small amber "· 1 late" after it. */
  small?: ReactNode
  label: string
  icon: LucideIcon
}

/** The white stats strip (Home, Progress). */
export function StatStrip({ cells }: { cells: StatCell[] }) {
  return (
    <dl className={styles.stats}>
      {cells.map(({ big, small, label, icon: Icon }) => (
        <div key={label} className={styles.stat}>
          <dd className={styles.statNumber}>
            {big}
            {small && <span className={styles.statSmall}>{small}</span>}
          </dd>
          <dt className={styles.statLabel}>
            <Icon size={15} strokeWidth={2.2} aria-hidden="true" />
            {label}
          </dt>
        </div>
      ))}
    </dl>
  )
}

/** Home's stats: registered (the list), then played today, the soonest pack and study days (the progress). */
function Stats() {
  const { registered, total } = useClassSummary()
  const { progress, today } = useSectionProgress()
  const pack = progress ? currentPack(progress, today) : undefined
  const avg = progress?.week.studyDaysAverage
  return (
    <StatStrip
      cells={[
        { big: String(registered), small: `/${total}`, label: 'registered', icon: User },
        { big: progress ? String(progress.today.played) : '–', label: 'played today', icon: Gamepad2 },
        {
          big: pack ? String(pack.done) : '–',
          small: pack && progress ? `/${progress.registered}` : undefined,
          label: 'review pack',
          icon: Package,
        },
        { big: avg == null ? '–' : String(avg), label: 'study days', icon: CalendarDays },
      ]}
    />
  )
}

function targetPath(t: TodoTarget): string | null {
  switch (t.kind) {
    case 'check':
      return lessonStepPath(t.lessonId, 'check')
    case 'games':
      return lessonStepPath(t.lessonId, 'games')
    case 'students':
      return studentsPath(t.filter)
    case 'student':
      return studentPagePath(t.studentId)
    case 'progress':
      return paths.teacher.progress
    default:
      return null
  }
}

/** openOnly: under Get started, just the open items (up to 2) and no Coming up. */
function TodoList({ live, openOnly = false }: { live: boolean; openOnly?: boolean }) {
  const { todos, toggle } = useTodos()
  const { progress, today } = useSectionProgress()
  const upcoming = progress ? comingUp(progress, today) : []
  const navigate = useNavigate()
  const left = todos.filter((t) => !t.done).length
  // Open items first, then up to 5 rows in all (the page has room for 5).
  const rows = openOnly
    ? todos.filter((t) => !t.done).slice(0, 2)
    : [...todos.filter((t) => !t.done), ...todos.filter((t) => t.done)].slice(0, 5)
  if (openOnly && rows.length === 0) return null

  return (
    <>
      <section className={styles.todo} aria-labelledby="todo-title">
        <Heading
          after={
            left > 0 && (
              <span className={styles.count} aria-label={`${left} left`}>
                {left}
              </span>
            )
          }
        >
          <span id={live ? 'todo-title' : undefined}>To do today</span>
        </Heading>
        <ul className={styles.rows}>
          {rows.map((t) => (
            <TodoRow
              key={t.id}
              item={t}
              onToggle={() => toggle(t.id)}
              onGo={() => {
                const to = targetPath(t.target)
                if (to) navigate(to)
              }}
            />
          ))}
        </ul>
      </section>

      {!openOnly && upcoming.length > 0 && (
        <section className={styles.coming}>
          <Heading>Coming up</Heading>
          <ul className={styles.comingRows}>
            {upcoming.map((u) => {
              const cal = calendarOf(u.dueDate!)
              return (
                <li key={u.assignmentId} className={styles.comingRow}>
                  <span className={styles.cal} aria-hidden="true">
                    <span className={styles.calDay}>{cal.weekday}</span>
                    <span className={styles.calDate}>{cal.date}</span>
                  </span>
                  <span className="visually-hidden">
                    {cal.weekday} {cal.date}:
                  </span>
                  <span>
                    <strong>{u.name}</strong>{' '}
                    <span className={styles.muted}>
                      · {u.done} of {progress?.registered ?? 0} done
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </>
  )
}

function TodoRow({ item, onToggle, onGo }: { item: ShownTodo; onToggle: () => void; onGo: () => void }) {
  return (
    <li className={item.done ? `${styles.row} ${styles.rowDone}` : styles.row}>
      <button
        type="button"
        role="checkbox"
        aria-checked={item.done}
        aria-label={`${item.title}: done`}
        className={styles.check}
        onClick={onToggle}
      >
        {item.done && <Check size={20} strokeWidth={3} aria-hidden="true" />}
      </button>
      <div className={styles.rowText}>
        <p className={styles.rowTitle}>
          {item.title}
          {item.tag && !item.done && <span className={styles.tag}>{item.tag}</span>}
        </p>
        <p className={styles.rowDetail}>{item.done && item.doneAt ? `Done at ${item.doneAt}` : item.detail}</p>
      </div>
      {!item.done && item.target.kind !== 'none' && (
        <Btn variant={item.primary ? 'primary' : 'outline'} onClick={onGo}>
          {item.action}
        </Btn>
      )}
    </li>
  )
}

/**
 * A brand-new Teacher: four first steps instead of To do. Steps 2 to 4 wait
 * (faded, can't be clicked) until there's a section. The next step to do is
 * orange; a finished one gets a green check.
 */
function GetStarted({ live }: { live: boolean }) {
  const navigate = useNavigate()
  const { active } = useSection()
  const students = useStudents()
  const { lessons } = useLessons()
  const { newSection, addStudent } = usePlannerActions()
  const hasSection = !!active
  const steps = [
    {
      title: 'Make your first section',
      detail: 'Like "Grade 4 – Sampaguita".',
      action: 'New section',
      onClick: newSection,
      done: hasSection,
      locked: false,
    },
    {
      title: 'Add your students',
      detail: 'Add them by School ID.',
      action: 'Add students',
      onClick: addStudent,
      done: students.length > 0,
      locked: !hasSection,
    },
    {
      title: 'Print their login cards',
      detail: 'School ID and a one-time code.',
      action: 'Print cards',
      // TODO: print login cards. For now it opens My Students, where the codes are.
      onClick: () => navigate(studentsPath()),
      done: false,
      locked: !hasSection,
    },
    {
      title: 'Upload your first lesson',
      detail: 'KIDDEX drafts questions for you to check.',
      action: 'Upload',
      onClick: () => navigate(paths.teacher.lessons),
      done: lessons.length > 0,
      locked: !hasSection,
    },
  ]
  const now = steps.findIndex((s) => !s.done && !s.locked)
  return (
    <section className={styles.todo} aria-labelledby="start-title">
      <Heading>
        <span id={live ? 'start-title' : undefined}>Get started</span>
      </Heading>
      <ol className={styles.rows}>
        {steps.map((s, i) => {
          const rowClass = [styles.row, s.done && styles.rowDone, s.locked && styles.rowLocked].filter(Boolean).join(' ')
          const noClass = [styles.stepNo, s.done && styles.stepNoDone, i === now && styles.stepNoNow].filter(Boolean).join(' ')
          return (
            <li key={s.title} className={rowClass}>
              <span className={noClass} aria-hidden="true">
                {s.done ? <Check size={18} strokeWidth={3} /> : i + 1}
              </span>
              <div className={styles.rowText}>
                <p className={styles.rowTitle}>
                  {s.title}
                  {s.done && <span className="visually-hidden"> (done)</span>}
                  {s.locked && <span className="visually-hidden"> (after step 1)</span>}
                </p>
                <p className={styles.rowDetail}>{s.detail}</p>
              </div>
              {!s.done && (
                <Btn
                  variant={i === now ? 'primary' : 'outline'}
                  className={s.locked ? styles.stepWait : undefined}
                  disabled={s.locked}
                  tabIndex={live ? undefined : -1}
                  onClick={s.onClick}
                >
                  {s.action}
                </Btn>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

// ---------- Right page ----------

export function HomeRight() {
  const { active } = useSection()
  const { progress, today } = useSectionProgress()
  const navigate = useNavigate()

  // Nothing to show until the students play: empty boxes and a first step.
  const empty = !progress || nobodyPlayed(progress)
  const weakTopics = progress && !empty ? progress.topics.filter((t) => t.percent !== null).slice(0, 3) : []
  const subject = progress ? currentPack(progress, today)?.lessonTitle : undefined

  return (
    <PageBody side="R">
      <Title color="blue">My class this week</Title>
      {!empty && (
        <Btn variant="link" className={styles.openProgress} onClick={() => navigate(paths.teacher.progress)}>
          Open Progress <ArrowRight size={18} aria-hidden="true" />
        </Btn>
      )}
      <Sub>
        {empty || !active
          ? 'Nothing here yet. It fills in as your students play.'
          : subject
            ? `How ${active.name} is doing on ${subject}`
            : `How ${active.name} is doing this week`}
      </Sub>

      <section className={styles.topics}>
        <Heading>Weakest topics</Heading>
        {weakTopics.length === 0 ? (
          <p className={`${styles.placeholder} ${styles.topicsEmpty}`}>
            <ChartNoAxesColumn size={34} strokeWidth={2} aria-hidden="true" />
            {empty ? 'Topics show up after your students play.' : 'Topics show up after 8 answers in a topic.'}
          </p>
        ) : (
          <ul className={styles.topicRows}>
            {weakTopics.map((t) => {
              const percent = t.percent ?? 0
              return (
                <li key={t.topic} className={styles.topic}>
                  <span className={styles.topicName}>{t.topic}</span>
                  <span className={percent < HELP_BELOW ? `${styles.pct} ${styles.pctLow}` : styles.pct}>{percent}%</span>
                  <Bar percent={percent} className={styles.topicBar} />
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className={styles.week}>
        <Heading>Who played each day</Heading>
        {empty || !progress ? (
          <p className={`${styles.placeholder} ${styles.chartEmpty}`}>
            <Users size={34} strokeWidth={2} aria-hidden="true" />
            Each day shows up after your students play.
          </p>
        ) : (
          <WeekChart days={progress.week.days} today={today} />
        )}
      </section>

      <OllieNote>
        {!active
          ? 'Start with step 1. Your sections become the tabs on top of this planner.'
          : progress
            ? ollieNote(progress, today)
            : 'Your class’s progress will show here after the first game.'}
      </OllieNote>
    </PageBody>
  )
}

/** Students who played each day: today highlighted, days still to come dashed. */
function WeekChart({ days, today }: { days: SectionProgress['week']['days']; today: string }) {
  const max = Math.max(...days.map((d) => d.count ?? 0), 1)
  const spoken = days.map((d) => `${d.weekday}: ${d.count ?? 'not yet'}`).join(', ')
  return (
    <div
      className={styles.chart}
      style={{ gridTemplateColumns: `repeat(${days.length}, 1fr)` }}
      role="img"
      aria-label={`Students who played each day. ${spoken}`}
    >
      {days.map((d) => {
        const h = d.count === null ? 34 : d.count === 0 ? 0 : Math.max(8, (d.count / max) * 84)
        const className = [styles.col, d.day === today && styles.today, d.count === null && styles.future].filter(Boolean).join(' ')
        return (
          <div key={d.day} className={className}>
            <span className={styles.colNumber}>{d.count ?? ''}</span>
            <span className={styles.colBar} style={{ height: h }} />
            <span className={styles.colDay}>{d.weekday}</span>
          </div>
        )
      })}
    </div>
  )
}
