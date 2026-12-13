import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Printer } from 'lucide-react'
import type { LevelTopic, StudentLevelsAnswer } from '../api/sectionsApi'
import { playedLabel } from '../data/levels'
import { packStatusText, shortDate } from '../data/reports'
import { averageScore, HELP_BELOW, recentLine, roughly, standingOf } from '../data/standing'
import { useTeacher } from '../data/useTeacherData'
import { Btn } from '../planner/ui'
import styles from './StudentReport.module.css'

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
