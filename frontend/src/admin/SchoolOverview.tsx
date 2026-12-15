import { useCallback, useEffect, useMemo, useState, type CSSProperties, type MouseEvent } from 'react'
import { ArrowDown, CalendarClock, Gamepad2, LifeBuoy, Lock, Sparkles, Trophy, Users, type LucideIcon } from 'lucide-react'
import { errorMessage } from '../teacher/api/client'
import { adminApi, type OverviewSection, type SchoolOverviewData } from './adminApi'
import {
  activePercent,
  BANDS,
  bandOf,
  bandWord,
  mostHelp,
  roundsChange,
  sectionLabel,
  sortSections,
  weekText,
  type SortKey,
} from './overview'
import admin from './admin.module.css'
import styles from './overview.module.css'

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: SchoolOverviewData }

const GRADES = [3, 4, 5, 6] as const
const n = (value: number) => value.toLocaleString()

/**
 * The Admin's School overview tab: this week's numbers for the whole school, the
 * sections that need the most help, every section (table on laptops, cards on
 * phones) and mastery by grade. NUMBERS ONLY: no Student names or School IDs (to see
 * names, the Admin opens the section as its Teacher, which is logged). A section with
 * fewer than minMeasured Students with a mastery % shows "Not enough data yet". It
 * loads each time the tab opens.
 */
export function SchoolOverview({ onOpen }: { onOpen: (section: OverviewSection, event: MouseEvent<HTMLElement>) => void }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [grade, setGrade] = useState<number | 'all'>('all')
  const [sort, setSort] = useState<SortKey>('needHelp')

  const load = useCallback(async () => {
    setState({ status: 'loading' })
    try {
      setState({ status: 'ready', data: await adminApi.overview() })
    } catch (err) {
      setState({ status: 'error', message: errorMessage(err) })
    }
  }, [])

  useEffect(() => {
    // The first load; it only sets state after the answer comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load])

  const data = state.status === 'ready' ? state.data : null
  const inGrade = useMemo(() => (data ? data.sections.filter((s) => grade === 'all' || s.grade === grade) : []), [data, grade])
  const shown = useMemo(() => sortSections(inGrade, sort), [inGrade, sort])
  const top = useMemo(() => mostHelp(inGrade), [inGrade])
  const grades = data ? data.grades.filter((g) => grade === 'all' || g.grade === grade) : []

  return (
    <div className={styles.wrap}>
      <WeekCards state={state} />

      {state.status === 'error' && (
        <p className={admin.countError} role="alert">
          Couldn’t load the School overview. {state.message}
          <button type="button" className={`${admin.secondaryButton} ${admin.smallButton}`} onClick={() => void load()}>
            Try again
          </button>
        </p>
      )}
      {state.status === 'loading' && (
        <p className={styles.message} role="status">
          Adding up this week’s numbers…
        </p>
      )}
      {data && data.sections.length === 0 && (
        <p className={styles.message}>No sections yet. Teachers make sections in their planner.</p>
      )}

      {data && data.sections.length > 0 && (
        <>
          <div className={styles.toolbar}>
            <div className={styles.grades} role="radiogroup" aria-label="Grade">
              {(['all', ...GRADES] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  role="radio"
                  aria-checked={grade === g}
                  className={grade === g ? `${styles.grade} ${styles.gradeOn}` : styles.grade}
                  onClick={() => setGrade(g)}
                >
                  {g === 'all' ? 'All grades' : `Grade ${g}`}
                </button>
              ))}
            </div>
            <span className={styles.updated}>{weekText(data.week.from, data.week.to)}</span>
          </div>

          <div className={styles.grid}>
            <section className={`${styles.panel} ${styles.helpPanel}`} aria-labelledby="ov-help">
              <h2 id="ov-help" className={styles.panelTitle}>
                <LifeBuoy size={22} aria-hidden="true" /> Sections that need the most help
              </h2>
              <p className={styles.panelSub}>Most Students with a competency under 65% (Emerging)</p>
              {top.length === 0 ? (
                <p className={styles.empty}>No section has Students who need help right now.</p>
              ) : (
                <ol className={styles.helpList}>
                  {top.map((s, i) => (
                    <li key={s.id} className={styles.helpItem}>
                      <span className={styles.rank} aria-hidden="true">
                        {i + 1}
                      </span>
                      <span className={styles.helpText}>
                        <span className={styles.helpName}>{sectionLabel(s)}</span>
                        <TeacherName s={s} className={styles.helpTeacher} />
                      </span>
                      <span className={styles.helpStats}>
                        <b>{s.needHelp}</b> of {s.students} Students need help · <b>{s.away}</b> away 7+ days
                      </span>
                      <OpenButton s={s} onOpen={onOpen} className={styles.openBtn} />
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className={`${styles.panel} ${styles.gradePanel}`} aria-labelledby="ov-grade">
              <h2 id="ov-grade" className={styles.panelTitle}>
                <Sparkles size={22} aria-hidden="true" /> Mastery by grade
              </h2>
              <p className={styles.panelSub}>How many Students are at each DepEd level</p>
              <div className={styles.gradeRows}>
                {grades.map(({ grade: g, bands }) => {
                  const total = BANDS.reduce((sum, b) => sum + bands[b.key], 0)
                  const spoken = BANDS.filter((b) => bands[b.key] > 0)
                    .map((b) => `${bands[b.key]} ${b.word}`)
                    .join(', ')
                  return (
                    <div key={g} className={styles.gradeRow}>
                      <span className={styles.gradeName}>Grade {g}</span>
                      <span className={styles.bandBar} role="img" aria-label={`Grade ${g}: ${spoken || 'no Students yet'}`}>
                        {BANDS.map(({ key }) =>
                          bands[key] ? (
                            <span key={key} className={`${styles.band} ${styles[`b_${key}`]}`} style={{ flexGrow: bands[key] }}>
                              {bands[key] / total >= 0.07 ? bands[key] : ''}
                            </span>
                          ) : null,
                        )}
                      </span>
                    </div>
                  )
                })}
              </div>
              <div className={styles.legend} aria-hidden="true">
                {BANDS.map(({ key, word }) => (
                  <span key={key} className={styles.legendItem}>
                    <span className={`${styles.swatch} ${styles[`b_${key}`]}`} /> {word}
                  </span>
                ))}
              </div>
            </section>

            <section className={`${styles.panel} ${styles.tablePanel}`} aria-labelledby="ov-all">
              <h2 id="ov-all" className={styles.panelTitle}>
                All sections · {shown.length}
              </h2>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <SortHeader label="Section" value="section" sort={sort} onSort={setSort} />
                    <SortHeader label="Active this week" value="active" sort={sort} onSort={setSort} />
                    <SortHeader label="Mastery" value="mastery" sort={sort} onSort={setSort} />
                    <SortHeader label="Needs help" value="needHelp" sort={sort} onSort={setSort} />
                    <th scope="col">Away 7+ days</th>
                    <th scope="col">
                      <span className="visually-hidden">Open</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((s) => (
                    <tr key={s.id} className={s.mastery === null ? styles.rowQuiet : undefined}>
                      <th scope="row">
                        <span className={styles.secName}>{sectionLabel(s)}</span>
                        <TeacherName s={s} className={styles.secTeacher} />
                      </th>
                      <td>
                        <ActiveBar s={s} />
                      </td>
                      <td>
                        <Mastery s={s} />
                      </td>
                      <td>
                        <HelpCount s={s} />
                      </td>
                      <td>
                        <span className={styles.num}>{s.away}</span>
                      </td>
                      <td className={styles.openCell}>
                        <OpenButton s={s} onOpen={onOpen} className={admin.rowButton} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <ul className={styles.secCards}>
                {shown.map((s) => (
                  <li key={s.id} className={s.mastery === null ? `${styles.secCard} ${styles.rowQuiet}` : styles.secCard}>
                    <div className={styles.secCardTop}>
                      <span>
                        <span className={styles.secName}>{sectionLabel(s)}</span>
                        <TeacherName s={s} className={styles.secTeacher} />
                      </span>
                      <Mastery s={s} />
                    </div>
                    <div className={styles.secCardRow}>
                      <span className={styles.secLabel}>Active this week</span>
                      <ActiveBar s={s} />
                    </div>
                    <div className={styles.secCardStats}>
                      <span>
                        Needs help <HelpCount s={s} />
                      </span>
                      <span>
                        Away 7+ days <b>{s.away}</b>
                      </span>
                    </div>
                    <OpenButton s={s} onOpen={onOpen} className={styles.cardOpen} />
                  </li>
                ))}
              </ul>
              <p className={styles.footNote}>
                <Lock size={15} aria-hidden="true" />
                <span>
                  Numbers only. To see Students’ names, open the section as its Teacher (saved in the Activity log). Sections
                  with fewer than {data.minMeasured} Students with a mastery % show “Not enough data yet”.
                </span>
              </p>
            </section>
          </div>
        </>
      )}
    </div>
  )
}

// ---------- Parts ----------

type CardInfo = {
  icon: LucideIcon
  tint: string
  label: string
  value: (d: SchoolOverviewData) => string
  detail: (d: SchoolOverviewData) => string
}

const CARDS: CardInfo[] = [
  {
    icon: Users,
    tint: 'var(--color-tint-mint)',
    label: 'Active this week',
    value: (d) => n(d.activeThisWeek),
    detail: (d) => `of ${n(d.students)} Students`,
  },
  {
    icon: Gamepad2,
    tint: 'var(--color-tint-lavender)',
    label: 'Rounds this week',
    value: (d) => n(d.roundsThisWeek),
    detail: (d) => roundsChange(d.roundsThisWeek, d.roundsLastWeek),
  },
  {
    icon: Trophy,
    tint: 'var(--color-tint-peach)',
    label: 'School mastery',
    value: (d) => (d.mastery === null ? '–' : `${d.mastery}%`),
    detail: (d) => (d.mastery === null ? 'Not enough data yet' : bandWord(bandOf(d.mastery))),
  },
  {
    icon: CalendarClock,
    tint: 'var(--color-tint-pink)',
    label: 'Away 7+ days',
    value: (d) => n(d.away),
    detail: () => 'No round in a week',
  },
]

/** The 4 cards for this week (in the place of the 4 totals on the other tabs). */
function WeekCards({ state }: { state: State }) {
  const data = state.status === 'ready' ? state.data : null
  return (
    <ul className={admin.countCards} aria-label="This week" aria-busy={state.status === 'loading' || undefined}>
      {CARDS.map(({ icon: Icon, tint, label, value, detail }) => {
        const shownValue = data ? value(data) : '–'
        const line = data ? detail(data) : null
        const spoken = data ? `${label}: ${shownValue}, ${line}` : `${label}: ${state.status === 'loading' ? 'loading' : 'not loaded'}`
        return (
          <li key={label} className={admin.countCard} style={{ '--tint': tint } as CSSProperties}>
            <span className="visually-hidden">{spoken}</span>
            <span className={admin.countIcon} aria-hidden="true">
              <Icon strokeWidth={2.2} />
            </span>
            <span className={admin.countText} aria-hidden="true">
              <span className={admin.countNumber}>{shownValue}</span>
              <span className={admin.countLabel}>{label}</span>
              {line && <span className={admin.countDetail}>{line}</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function SortHeader({ label, value, sort, onSort }: { label: string; value: SortKey; sort: SortKey; onSort: (key: SortKey) => void }) {
  const on = sort === value
  return (
    <th scope="col" aria-sort={on ? (value === 'needHelp' ? 'descending' : 'ascending') : undefined}>
      <button type="button" className={on ? `${styles.sortButton} ${styles.sorted}` : styles.sortButton} onClick={() => onSort(value)}>
        {label}
        {on && <ArrowDown size={15} aria-hidden="true" />}
      </button>
    </th>
  )
}

function TeacherName({ s, className }: { s: OverviewSection; className: string }) {
  return (
    <span className={className}>
      {s.teacherName}
      {!s.teacherActive && <span className={styles.offTag}> · Off</span>}
    </span>
  )
}

function ActiveBar({ s }: { s: OverviewSection }) {
  return (
    <span className={styles.active}>
      <span className={styles.activeTrack} aria-hidden="true">
        <span className={styles.activeFill} style={{ width: `${activePercent(s)}%` }} />
      </span>
      <span className={styles.activeText}>
        {s.activeThisWeek}/{s.students}
      </span>
    </span>
  )
}

function Mastery({ s }: { s: OverviewSection }) {
  if (s.mastery === null) {
    return (
      <span className={styles.notEnough}>
        <Lock size={14} aria-hidden="true" /> Not enough data yet
      </span>
    )
  }
  const band = bandOf(s.mastery)
  return (
    <span className={styles.mastery}>
      <span className={styles.masteryPct}>{s.mastery}%</span>
      <span className={`${styles.chip} ${styles[`chip_${band}`]}`}>{bandWord(band)}</span>
    </span>
  )
}

/** 10 or more: a red pill, so the big numbers stand out. */
function HelpCount({ s }: { s: OverviewSection }) {
  if (s.needHelp === null) return <b className={styles.num}>–</b>
  return <b className={s.needHelp >= 10 ? styles.helpHigh : styles.num}>{s.needHelp}</b>
}

function OpenButton({
  s,
  onOpen,
  className,
}: {
  s: OverviewSection
  onOpen: (section: OverviewSection, event: MouseEvent<HTMLElement>) => void
  className: string
}) {
  return (
    <button
      type="button"
      className={`${admin.secondaryButton} ${admin.actAsButton} ${className}`}
      onClick={(e) => onOpen(s, e)}
      aria-label={`Open as Teacher: ${sectionLabel(s)}, ${s.teacherName}`}
    >
      Open as Teacher
    </button>
  )
}
