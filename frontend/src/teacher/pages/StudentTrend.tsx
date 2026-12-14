// The Teacher's Student page, week by week (revision step 5): rounds played in each of the
// last 6 weeks, and the overall mastery after each of the last 20 rounds, with the DepEd
// lines drawn in (under 65 = Emerging, 80 = mastered). Teachers act on a progress graph
// when they can see it against a goal line (Stecker, Fuchs & Fuchs, 2005).
import type { StudentLevelsAnswer } from '../api/sectionsApi'
import { trendScale, trendWeekName } from '../data/analytics'
import { shortDate } from '../data/reports'
import { HELP_BELOW } from '../data/standing'
import styles from './StudentTrend.module.css'

const MASTERED = 80
const BOX = { w: 600, h: 165, left: 30, right: 84, top: 22, bottom: 24 }

export function StudentTrend({ trend }: { trend: StudentLevelsAnswer['trend'] }) {
  const maxRounds = Math.max(4, ...trend.weeks.map((w) => w.rounds))
  const points = trend.mastery
  const { low, x, y, path } = trendScale(points, BOX)
  const last = points[points.length - 1]
  const gridLines = [low, HELP_BELOW, MASTERED, 100].filter((v, i, all) => all.indexOf(v) === i)
  return (
    <section className={styles.trend} aria-label="Week by week">
      <div className={styles.box}>
        <h3 className={styles.h}>
          Rounds played <span className={styles.hint}>each week</span>
        </h3>
        <div
          className={styles.weeks}
          role="img"
          aria-label={`Rounds played each week: ${trend.weeks.map((w, i) => `${trendWeekName(w.from, i === trend.weeks.length - 1)} ${w.rounds}`).join(', ')}`}
        >
          {trend.weeks.map((w, i) => {
            const now = i === trend.weeks.length - 1
            return (
              <div key={w.from} className={styles.col} aria-hidden="true">
                <span className={styles.num}>{w.rounds}</span>
                <span className={now ? `${styles.bar} ${styles.barNow}` : styles.bar} style={{ height: w.rounds === 0 ? 3 : (w.rounds / maxRounds) * 96 }} />
                <span className={now ? `${styles.label} ${styles.labelNow}` : styles.label}>{trendWeekName(w.from, now)}</span>
              </div>
            )
          })}
        </div>
      </div>

      <div className={`${styles.box} ${styles.wide}`}>
        <h3 className={styles.h}>
          Mastery after each round <span className={styles.hint}>all lessons, last 20 answers</span>
        </h3>
        {points.length < 2 ? (
          <p className={styles.empty}>The line starts once a lesson has 8 answers and two rounds are played.</p>
        ) : (
          <svg
            viewBox={`0 0 ${BOX.w} ${BOX.h}`}
            className={styles.svg}
            role="img"
            aria-label={`Mastery after each round, from ${points[0].percent}% to ${last.percent}%`}
          >
            <rect x={BOX.left} y={y(HELP_BELOW)} width={BOX.w - BOX.left - BOX.right} height={y(low) - y(HELP_BELOW)} className={styles.zoneLow} />
            {gridLines.map((v) => (
              <g key={v}>
                <line x1={BOX.left} x2={BOX.w - BOX.right} y1={y(v)} y2={y(v)} className={v === MASTERED ? styles.line80 : styles.grid} />
                <text x={BOX.left - 6} y={y(v) + 4} textAnchor="end" className={styles.axis}>
                  {v}
                </text>
              </g>
            ))}
            <text x={BOX.w - BOX.right + 6} y={y(MASTERED) + 4} className={styles.zoneOk}>
              Mastered
            </text>
            <text x={BOX.w - BOX.right + 6} y={y((HELP_BELOW + low) / 2) + 4} className={styles.zoneLowText}>
              Emerging
            </text>
            <path d={path} className={styles.line} />
            {points.map((p, i) => (
              <circle key={i} cx={x(i)} cy={y(p.percent)} r={i === points.length - 1 ? 6 : 4} className={i === points.length - 1 ? styles.dotNow : styles.dot}>
                <title>{`${shortDate(p.day)}: ${p.percent}%`}</title>
              </circle>
            ))}
            <text x={x(points.length - 1) - 4} y={y(last.percent) - 12} textAnchor="end" className={styles.lastText}>
              {last.percent}%
            </text>
            <text x={BOX.left} y={BOX.h - 4} className={styles.axis}>
              {shortDate(points[0].day)}
            </text>
            <text x={BOX.w - BOX.right} y={BOX.h - 4} textAnchor="end" className={styles.axis}>
              {shortDate(last.day)}
            </text>
          </svg>
        )}
      </div>
    </section>
  )
}
