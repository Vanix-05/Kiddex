// The printed class progress report (revision step 5): two A4 pages, printed by the
// browser like the Student report (no PDF library). Page 1 = the class; page 2 = each
// Student's mastery and weakest DepEd competency. Same numbers as the Progress page.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Printer } from 'lucide-react'
import type { BandCounts, SectionProgress } from '../api/sectionsApi'
import { BANDS, bandTotal, chartTop, classWeakest, completion, periodLabel, weeksOf, weekName } from '../data/analytics'
import { shortDate } from '../data/reports'
import { standingOf } from '../data/standing'
import { useSection, useSectionProgress, useTeacher } from '../data/useTeacherData'
import { Btn } from '../planner/ui'
import r from './StudentReport.module.css'
import c from './ClassReport.module.css'

const printedDay = () =>
  new Date().toLocaleDateString('en-US', { timeZone: 'Asia/Manila', month: 'long', day: 'numeric', year: 'numeric' })

/** "Print" on the Progress page: the browser's own print of the class report. */
export function PrintClassButton({ className }: { className?: string }) {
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
          <div className={`kiddex-print-root ${r.printRoot}`}>
            <ClassReport />
          </div>,
          document.body,
        )}
    </>
  )
}

function Bands({ bands }: { bands: BandCounts }) {
  const total = Math.max(bandTotal(bands), 1)
  return (
    <span className={c.bandBar}>
      {BANDS.map((b) => (bands[b.key] > 0 ? <span key={b.key} className={`${c.band} ${c['b_' + b.key]}`} style={{ flexGrow: bands[b.key] / total }} /> : null))}
    </span>
  )
}

/** Students who played each day, on paper. */
function DailyBars({ progress }: { progress: SectionProgress }) {
  const top = chartTop('students', progress.daily, progress.registered)
  const weeks = weeksOf(progress.daily)
  return (
    <>
      <div className={c.chart}>
        <div className={c.yAxis}>
          {[top, Math.round(top / 2), 0].map((t) => (
            <span key={t} style={{ bottom: `${(t / top) * 100}%` }}>
              {t}
            </span>
          ))}
        </div>
        <div className={c.plot} style={{ gridTemplateColumns: `repeat(${weeks.length}, 1fr)` }}>
          <i className={c.grid} style={{ bottom: '50%' }} />
          <i className={c.grid} style={{ bottom: '100%' }} />
          {weeks.map((w) => (
            <div key={w[0].day} className={c.week} style={{ gridTemplateColumns: `repeat(${w.length}, 1fr)` }}>
              {w.map((d) => (
                <div key={d.day} className={c.col}>
                  {d.students !== null && <span className={c.num}>{d.students}</span>}
                  {d.students !== null && <span className={c.bar} style={{ height: `${(d.students / top) * 100}%` }} />}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className={c.weekLabels} style={{ gridTemplateColumns: `repeat(${weeks.length}, 1fr)` }}>
        {weeks.map((w, i) => (
          <span key={w[0].day}>{weekName(w, i === weeks.length - 1)}</span>
        ))}
      </div>
    </>
  )
}

export function ClassReport() {
  const { progress } = useSectionProgress()
  const { active } = useSection()
  const teacher = useTeacher()
  if (!progress || !active) return null
  const weakest = classWeakest(progress)
  const done = completion(progress)
  const section = `Grade ${active.grade} – ${active.name}`
  return (
    <>
      <article className={`${r.page} ${c.page}`}>
        <header className={r.head}>
          <div>
            <p className={r.kicker}>KIDDEX · Class progress report</p>
            <h1 className={r.name}>{section}</h1>
            <p className={r.who}>
              Teacher {teacher.name} · {progress.registered} Students · {periodLabel(progress.daily)}
            </p>
          </div>
          <p className={r.date}>Printed {printedDay()}</p>
        </header>

        <dl className={`${r.stats} ${c.stats6}`}>
          <div>
            <dd>
              {progress.week.played} of {progress.registered}
            </dd>
            <dt>played this week</dt>
          </div>
          <div>
            <dd>{progress.week.rounds}</dd>
            <dt>rounds this week</dt>
          </div>
          <div>
            <dd>{progress.week.studyDaysAverage ?? '–'}</dd>
            <dt>study days (average)</dt>
          </div>
          <div>
            <dd>{progress.packs.length ? `${done.donePct}%` : '–'}</dd>
            <dt>review packs done</dt>
          </div>
          <div>
            <dd>{progress.mastery === null ? '–' : `${progress.mastery}%`}</dd>
            <dt>class mastery</dt>
          </div>
          <div>
            <dd>{progress.needHelpCount}</dd>
            <dt>Students need help</dt>
          </div>
        </dl>

        {weakest && weakest.percent !== null && (
          <section className={`${r.standing} ${r.st_bad} ${c.weak}`}>
            <span className={r.label}>Whole class&rsquo;s weakest competency</span>
            <strong className={c.weakName}>
              {weakest.label && <span className={c.code}>{weakest.label}</span>} {weakest.topic}{' '}
              <span className={c.weakPct}>
                · {weakest.percent}% · {standingOf(weakest.percent).word}
              </span>
            </strong>
            <span>
              {weakest.lesson} · {weakest.bands.emerging} of {progress.registered} Students are Emerging here.
            </span>
          </section>
        )}

        <h2 className={r.h2}>Students who played each day</h2>
        <DailyBars progress={progress} />

        {progress.packs.length > 0 && (
          <>
            <h2 className={r.h2}>Review packs</h2>
            <table className={r.table}>
              <thead>
                <tr>
                  <th>Review pack</th>
                  <th>Lesson</th>
                  <th>Due</th>
                  <th>On time</th>
                  <th>Late</th>
                  <th>Not yet</th>
                  <th>Done</th>
                </tr>
              </thead>
              <tbody>
                {progress.packs.map((p) => {
                  const late = p.late ?? 0
                  return (
                    <tr key={p.assignmentId}>
                      <td>
                        <b>{p.name}</b>
                      </td>
                      <td className={c.clip}>{p.lessonTitle}</td>
                      <td>{p.dueDate ? shortDate(p.dueDate) : '—'}</td>
                      <td>{p.onTime ?? p.done - late}</td>
                      <td>{late}</td>
                      <td>{progress.registered - p.done}</td>
                      <td>
                        <b>{Math.round((p.done / progress.registered) * 100)}%</b>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </>
        )}

        {progress.topics.length > 0 && (
          <>
            <h2 className={r.h2}>
              Mastery by competency <span className={c.h2Hint}>weakest first · number of Students in each DepEd band</span>
            </h2>
            <table className={`${r.table} ${c.compTable}`}>
              <thead>
                <tr>
                  <th>Competency</th>
                  <th>Class</th>
                  {BANDS.map((b) => (
                    <th key={b.key} className={c.n}>
                      {b.short}
                    </th>
                  ))}
                  <th className={c.barCol} />
                </tr>
              </thead>
              <tbody>
                {progress.topics.map((t) => {
                  const st = standingOf(t.percent)
                  return (
                    <tr key={`${t.label ?? ''}|${t.topic}`}>
                      <td className={c.compCell}>
                        {t.label && <span className={c.code}>{t.label}</span>} {t.topic}
                      </td>
                      <td>
                        <span className={`${r.chip} ${r['c_' + st.tone]}`}>
                          {t.percent === null ? '' : `${t.percent}% `}
                          {st.word}
                        </span>
                      </td>
                      {BANDS.map((b) => (
                        <td key={b.key} className={c.n}>
                          {t.bands[b.key]}
                        </td>
                      ))}
                      <td className={c.barCol}>
                        <Bands bands={t.bands} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <p className={c.legend}>
              {BANDS.map((b) => (
                <span key={b.key}>
                  <i className={`${c.sw} ${c['b_' + b.key]}`} />
                  {b.short} = {b.word}
                </span>
              ))}
            </p>
          </>
        )}

        <footer className={`${r.foot} ${c.foot}`}>
          <span>
            <b>How to read this</b> (DepEd grading descriptors, DO 15, s. 2026): Advancing = 90% or more of recent answers right · Benchmarking = 80–89% · Connecting = 75–79% ·
            Developing = 65–74% · Emerging = under 65% (needs help) · Just started = fewer than 8 answers. Recent = the last 20 answers per competency; a Buddy Help answer counts
            as half. Rounds, packs and days count games played in KIDDEX. These are rule-based: the same answers always give the same result.
          </span>
        </footer>
      </article>

      <article className={`${r.page} ${c.page} ${c.page2}`}>
        <header className={`${r.head} ${c.head2}`}>
          <div>
            <p className={r.kicker}>KIDDEX · Class progress report</p>
            <h1 className={c.name2}>Each Student · {section}</h1>
          </div>
          <p className={r.date}>Printed {printedDay()}</p>
        </header>
        <table className={`${r.table} ${c.stuTable}`}>
          <colgroup>
            <col className={c.cNo} />
            <col className={c.cId} />
            <col className={c.cName} />
            <col className={c.cMastery} />
            <col />
            <col className={c.cRounds} />
            <col className={c.cPacks} />
            <col className={c.cDays} />
          </colgroup>
          <thead>
            <tr>
              <th>#</th>
              <th>School ID</th>
              <th>Name</th>
              <th>Mastery</th>
              <th>Weakest competency</th>
              <th>Rounds</th>
              <th>Packs</th>
              <th>Days</th>
            </tr>
          </thead>
          <tbody>
            {progress.students.map((s, i) => {
              const st = standingOf(s.mastery)
              return (
                <tr key={s.studentId}>
                  <td>{i + 1}</td>
                  <td>{s.schoolId}</td>
                  <td>
                    <b>{s.name ?? ''}</b>
                  </td>
                  <td>
                    <span className={`${r.chip} ${r['c_' + st.tone]}`}>
                      {s.mastery === null ? '' : `${s.mastery}% `}
                      {st.word}
                    </span>
                  </td>
                  <td className={c.clip}>
                    {s.weakest ? (
                      <>
                        {s.weakest.label && <span className={c.code}>{s.weakest.label}</span>} {s.weakest.text} <b>{s.weakest.percent}%</b>
                      </>
                    ) : (
                      <i>{Math.min(s.answers, 7)} of 8 answers so far</i>
                    )}
                  </td>
                  <td>{s.rounds}</td>
                  <td>
                    {s.packsDone} of {progress.packs.length}
                  </td>
                  <td>{s.studyDays}</td>
                </tr>
              )
            })}
          </tbody>
        </table>

        <section className={r.notes}>
          <h2 className={r.h2}>Teacher&rsquo;s note</h2>
          <div className={r.lines} />
          <div className={r.signs}>
            <span>Teacher&rsquo;s signature</span>
            <span>School head&rsquo;s signature</span>
          </div>
        </section>
        <p className={`${r.private} ${c.priv}`}>For school use only. It has Students&rsquo; names and scores (Data Privacy Act of 2012).</p>
      </article>
    </>
  )
}
