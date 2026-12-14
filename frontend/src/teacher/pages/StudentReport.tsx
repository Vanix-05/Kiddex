import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Printer } from 'lucide-react'
import type { LevelTopic, StudentLevelsAnswer } from '../api/sectionsApi'
import { playedLabel } from '../data/levels'
import { packStatusText, shortDate } from '../data/reports'
import { averageScore, HELP_BELOW, recentLine, roughly, standingOf } from '../data/standing'
import { useTeacher } from '../data/useTeacherData'
import { Btn } from '../planner/ui'
import { trendScale, trendWeekName } from '../data/analytics'
import styles from './StudentReport.module.css'
import c from './ClassReport.module.css'

/** A pack's status chip on paper: same colors as the lesson standing chips. */
const PACK_TONE = { onTime: 'ok', late: 'warn', notDone: 'neutral' } as const

/** The class the print styles look for: only this shows on paper (like the login cards). */
const PRINT_ROOT = 'kiddex-print-root'

const today = () =>
  new Date().toLocaleDateString('en-US', { timeZone: 'Asia/Manila', month: 'long', day: 'numeric', year: 'numeric' })

/** "Print": the browser's own print of a one-page progress report (no PDF library). */
export function PrintReportButton({ data, topics, className }: { data: StudentLevelsAnswer; topics: LevelTopic[]; className?: string }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (n > 0) window.print()
  }, [n])
  return (
    <>
      <Btn className={className} icon={<Printer size={20} aria-hidden="true" />} onClick={() => setN((x) => x + 1)}>
        Print
      </Btn>
      {/* Kept after printing (hidden on screen), so a phone's slower print sheet still finds it. */}
      {n > 0 &&
        createPortal(
          <div className={`${PRINT_ROOT} ${styles.printRoot}`}>
            <StudentReport data={data} topics={topics} />
          </div>,
          document.body,
        )}
    </>
  )
}

/** One A4 page: who, how they're doing in words, plain counts, every lesson in a table, room for notes. */
export function StudentReport({ data, topics }: { data: StudentLevelsAnswer; topics: LevelTopic[] }) {
  const teacher = useTeacher()
  const s = data.student
  const standing = standingOf(s.mastery)
  const avg = averageScore(topics)
  const rounds = topics.reduce((n, t) => n + t.roundCount, 0)
  const weak = topics.filter((t) => t.mastery.percent !== null && t.mastery.percent < HELP_BELOW)
  return (
    <article className={styles.page}>
      <header className={styles.head}>
        <div>
          <p className={styles.kicker}>KIDDEX · Progress report</p>
          <h1 className={styles.name}>{s.name ?? s.schoolId}</h1>
          <p className={styles.who}>
            School ID {s.schoolId} · {s.sectionName} · Teacher {teacher.name}
          </p>
        </div>
        <p className={styles.date}>Printed {today()}</p>
      </header>

      <section className={`${styles.standing} ${styles['st_' + standing.tone]}`}>
        <span className={styles.label}>How they&rsquo;re doing</span>
        <strong className={styles.word}>
          {standing.word}
          {s.mastery !== null && <span className={styles.pct}> · {s.mastery}%</span>}
        </strong>
        <span>
          {s.mastery === null ? 'Not enough answers yet to tell.' : `${roughly(s.mastery)} of recent answers right.`}
          {s.weakest && (
            <>
              {' '}
              Weakest competency: {s.weakest.label && <span className={c.code}>{s.weakest.label}</span>} <b>{s.weakest.text}</b>{' '}
              <b className={styles['ink_' + standingOf(s.weakest.percent).tone]}>
                {s.weakest.percent}% · {standingOf(s.weakest.percent).word}
              </b>
              .
            </>
          )}
          {weak.length > 0 && <> Needs help in <b>{weak.map((t) => t.topic).join(', ')}</b>.</>}
        </span>
      </section>

      <dl className={styles.stats}>
        <div>
          <dd>{rounds}</dd>
          <dt>rounds played</dt>
        </div>
        <div>
          <dd>{avg ? `${avg.right} of ${avg.total}` : '–'}</dd>
          <dt>average score</dt>
        </div>
        <div>
          <dd>
            {s.packsDone} of {s.packsTotal}
          </dd>
          <dt>review packs done</dt>
        </div>
        <div>
          <dd>{s.studyDaysThisWeek}</dd>
          <dt>days played this week</dt>
        </div>
      </dl>

      {data.trend && <PrintTrend trend={data.trend} />}

      {s.packs.length > 0 && (
        <>
          <h2 className={styles.h2}>Review packs</h2>
          <table className={`${styles.table} ${styles.packTable}`}>
            <thead>
              <tr>
                <th>Review pack</th>
                <th>Due</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {s.packs.map((p) => (
                <tr key={p.assignmentId}>
                  <td>
                    <b>{p.name}</b>
                  </td>
                  <td>{p.dueDate ? shortDate(p.dueDate) : '—'}</td>
                  <td>
                    <span className={`${styles.chip} ${styles['c_' + PACK_TONE[p.status]]}`}>{packStatusText(p)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <h2 className={styles.h2}>Lessons</h2>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Subject</th>
            <th>Lesson</th>
            <th>How they&rsquo;re doing</th>
            <th>Recent answers</th>
            <th>Rounds</th>
            <th>Last score</th>
            <th>Last played</th>
          </tr>
        </thead>
        <tbody>
          {topics.map((t) => {
            const st = standingOf(t.mastery.percent)
            const last = t.rounds[t.rounds.length - 1]
            return (
              <tr key={t.topic}>
                <td>{t.subject ?? '–'}</td>
                <td>
                  <b>{t.topic}</b>
                </td>
                <td>
                  <span className={`${styles.chip} ${styles['c_' + st.tone]}`}>{st.word}</span>
                </td>
                <td>{t.mastery.percent === null ? `${t.mastery.answers} of 8 so far` : recentLine(t.mastery.percent, t.mastery.answers).replace(' the last ', ' last ').replace(' answers right', '')}</td>
                <td>{t.roundCount}</td>
                <td>{last ? `${last.right} of ${last.total}` : '–'}</td>
                <td>{last ? playedLabel(last.endedAt) : '–'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <section className={styles.notes}>
        <h2 className={styles.h2}>Teacher&rsquo;s note</h2>
        <div className={styles.lines} />
        <div className={styles.signs}>
          <span>Teacher&rsquo;s signature</span>
          <span>Parent&rsquo;s signature</span>
        </div>
      </section>

      <footer className={styles.foot}>
        <span>
          <b>How to read this</b> (DepEd grading descriptors, DO 15, s. 2026): Advancing = 90% or more of recent answers right ·
          Benchmarking = 80–89% · Connecting = 75–79% · Developing = 65–74% · Emerging = under 65% (needs help) · Just started = fewer than 8 answers. Recent = the last 20 answers in a lesson; a Buddy Help answer counts as half. These are
          rule-based: the same answers always give the same result.
        </span>
        <span className={styles.private}>For the Teacher and the Student&rsquo;s parents only.</span>
      </footer>
    </article>
  )
}

const BOX = { w: 340, h: 80, left: 18, right: 46, top: 10, bottom: 14 }

/** The Student page's two charts on paper: rounds each week, and mastery after each round. */
function PrintTrend({ trend }: { trend: StudentLevelsAnswer['trend'] }) {
  const max = Math.max(4, ...trend.weeks.map((w) => w.rounds))
  const points = trend.mastery
  const { low, x, y, path } = trendScale(points, BOX)
  const last = points[points.length - 1]
  return (
    <div className={c.trendRow}>
      <div className={c.trendBox}>
        <h2 className={`${styles.h2} ${c.trendH}`}>Rounds played each week</h2>
        <div className={c.wk}>
          {trend.weeks.map((w, i) => (
            <div key={w.from} className={c.wkCol}>
              <span className={c.num}>{w.rounds}</span>
              <span className={c.wkBar} style={{ height: `${Math.max(2, (w.rounds / max) * 70)}%` }} />
              <span className={c.wkL}>{trendWeekName(w.from, i === trend.weeks.length - 1)}</span>
            </div>
          ))}
        </div>
      </div>
      <div className={`${c.trendBox} ${c.trendWide}`}>
        <h2 className={`${styles.h2} ${c.trendH}`}>Mastery after each round</h2>
        {points.length < 2 ? (
          <p className={c.empty}>The line starts once a lesson has 8 answers and two rounds are played.</p>
        ) : (
          <svg viewBox={`0 0 ${BOX.w} ${BOX.h}`} className={c.svg}>
            <rect x={BOX.left} y={y(HELP_BELOW)} width={BOX.w - BOX.left - BOX.right} height={y(low) - y(HELP_BELOW)} fill="#fbeceb" />
            {[low, HELP_BELOW, 80, 100].map((v) => (
              <g key={v}>
                <line x1={BOX.left} x2={BOX.w - BOX.right} y1={y(v)} y2={y(v)} stroke={v === 80 ? '#4e9f62' : '#cbbfb3'} strokeWidth={v === 80 ? 1 : 0.5} strokeDasharray={v === 80 ? '4 2' : '2 2'} />
                <text x={BOX.left - 3} y={y(v) + 2.5} textAnchor="end" fontSize="7" fill="#6b5a4e">
                  {v}
                </text>
              </g>
            ))}
            <text x={BOX.w - BOX.right + 4} y={y(80) + 2.5} fontSize="7" fontWeight="600" fill="#2d7a46">
              Mastered
            </text>
            <text x={BOX.w - BOX.right + 4} y={y((HELP_BELOW + low) / 2) + 2.5} fontSize="7" fontWeight="600" fill="#b13a32">
              Emerging
            </text>
            <path d={path} fill="none" stroke="#b05a1c" strokeWidth="1.4" />
            {points.map((p, i) => (
              <circle key={i} cx={x(i)} cy={y(p.percent)} r={i === points.length - 1 ? 2.6 : 1.8} fill={i === points.length - 1 ? '#b05a1c' : 'white'} stroke="#b05a1c" strokeWidth="1" />
            ))}
            <text x={x(points.length - 1) - 3} y={y(last.percent) - 6} textAnchor="end" fontSize="8" fontWeight="600" fill="#2b211b">
              {last.percent}%
            </text>
          </svg>
        )}
      </div>
    </div>
  )
}
