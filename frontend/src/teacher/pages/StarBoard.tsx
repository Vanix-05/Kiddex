import { useState } from 'react'
import { Award, Eye, EyeOff, Info } from 'lucide-react'
import { errorMessage } from '../api/client'
import type { BoardStudent, SectionBoard } from '../api/sectionsApi'
import { buddyHeads } from '../assets'
import { boardWeek } from '../data/board'
import { toBuddyHead, useSectionBoard } from '../data/useTeacherData'
import { Btn, EmptyLine, Heading, Pills, Title } from '../planner/ui'
import styles from './StarBoard.module.css'

/**
 * Progress → Star Students (revision step 6): the weekly whole-class XP board the Students
 * see on the cork board in their Lobby, with everything the Teacher needs:
 *   left page:  the Show to Students switch, then the ranks: This week (resets every
 *               Monday) or All time (never resets, Teachers only), with names and School IDs;
 *   right page: the ribbons (leading this week, Most improved, last week) and who hasn't
 *               played yet this week.
 * Every number comes from GET /api/sections/:id/board, asked again every 30 seconds.
 * Rule-based, not AI. Research: see backend/src/games/starBoard.ts.
 */

const MEDAL = ['gold', 'silver', 'bronze'] as const
const medalOf = (place: number) => (place >= 1 && place <= 3 ? styles[MEDAL[place - 1]] : '')

function Head({ s }: { s: BoardStudent }) {
  const buddy = toBuddyHead(s.buddy)
  return buddy ? <img className={styles.head} src={buddyHeads[buddy]} alt="" /> : <span className={styles.head} />
}

/** The Teacher always sees the character name; without one, the School ID. */
const nameOf = (s: BoardStudent) => s.name || s.schoolId

function Who({ s }: { s: BoardStudent }) {
  return (
    <span className={styles.who}>
      <Head s={s} />
      <span className={styles.whoText}>
        <b>{nameOf(s)}</b>
        {s.name && <small>{s.schoolId}</small>}
      </span>
    </span>
  )
}

function BoardSwitch({ board }: { board: SectionBoard }) {
  const { setHidden } = useSectionBoard()
  const [problem, setProblem] = useState<string | null>(null)
  const on = !board.hidden
  return (
    <div className={`${styles.switchCard} ${on ? '' : styles.off}`}>
      <span className={styles.eye}>{on ? <Eye size={20} /> : <EyeOff size={20} />}</span>
      <div className={styles.swText}>
        <b>{on ? 'Students can see the board' : 'Hidden from Students'}</b>
        <span>
          {problem ??
            (on
              ? 'On the Star Students board in your Lobby. Top 10 show their rank; the rest are listed A to Z.'
              : 'They see “Back soon!” on the board. XP still counts, and you still see everything here.')}
        </span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Show to Students"
        className={styles.switch}
        onClick={() => {
          setProblem(null)
          setHidden(on).catch((err: unknown) => setProblem(errorMessage(err)))
        }}
      >
        <i />
      </button>
      <span className={styles.swLabel}>Show to Students</span>
    </div>
  )
}

type Span = 'week' | 'all'

function Ranks({ board }: { board: SectionBoard }) {
  const [span, setSpan] = useState<Span>('week')
  const all = span === 'all'
  return (
    <>
      <div className={styles.rankHead}>
        <div>
          <Heading>{all ? 'Ranks, all time' : 'Ranks this week'}</Heading>
          <p className={styles.rankSub}>
            {all ? 'All XP since they joined · Teachers only, never resets' : 'XP from lesson games, Mon–Sun · updates as they play'}
          </p>
        </div>
        <div className={styles.spanSwitch}>
          <Pills<Span>
            label="Ranks for"
            items={[
              { value: 'week', label: 'This week' },
              { value: 'all', label: 'All time' },
            ]}
            value={span}
            onChange={setSpan}
          />
        </div>
      </div>
      <div className={styles.table} role="table" aria-label={all ? 'Ranks, all time' : 'Ranks this week'}>
        <div className={`${styles.row} ${styles.th}`} role="row">
          <span role="columnheader">#</span>
          <span role="columnheader">Student</span>
          <span role="columnheader">{all ? 'Total XP' : 'XP'}</span>
          <span role="columnheader">{all ? 'Level' : 'Rounds'}</span>
          <span role="columnheader">{all ? 'Ribbons won' : 'vs last week'}</span>
        </div>
        <div className={styles.scroll}>
          {all ? (
            board.allTime.map((s) => (
              <div key={s.studentId} className={styles.row} role="row">
                <span className={styles.rk}>{s.rank ?? '–'}</span>
                <Who s={s} />
                <span className={styles.xp}>{s.xp.toLocaleString('en-US')}</span>
                <span>Lv {s.level}</span>
                <span className={styles.rib}>
                  {s.ribbons > 0 ? (
                    <>
                      <Award size={16} aria-hidden /> {s.ribbons}
                    </>
                  ) : (
                    '–'
                  )}
                </span>
              </div>
            ))
          ) : board.ranks.length === 0 ? (
            <p className={styles.none}>Nobody has played this week yet. The board fills in as your Students play.</p>
          ) : (
            board.ranks.map((s, i) => {
              const d = s.xp - s.lastWeekXp
              const lastPublic = s.rank <= 10 && (board.ranks[i + 1]?.rank ?? 99) > 10
              return (
                <div key={s.studentId} className={`${styles.row} ${lastPublic ? styles.cut : ''}`} role="row">
                  <span className={`${styles.rk} ${medalOf(s.rank)}`}>{s.rank}</span>
                  <Who s={s} />
                  <span className={styles.xp}>{s.xp}</span>
                  <span>{s.rounds}</span>
                  <span className={d > 0 ? styles.upTxt : d < 0 ? styles.downTxt : ''}>{d > 0 ? `+${d}` : d}</span>
                </div>
              )
            })
          )}
        </div>
      </div>
    </>
  )
}

export function StarBoardLeft() {
  const { board, loading, error, retry } = useSectionBoard()
  if (error)
    return (
      <EmptyLine action={<Btn onClick={retry}>Try again</Btn>}>
        <span role="alert">{errorMessage(error)}</span>
      </EmptyLine>
    )
  if (loading || !board)
    return (
      <p className={styles.loading} role="status">
        Loading the Star Students board…
      </p>
    )
  return (
    <>
      <BoardSwitch board={board} />
      <Ranks board={board} />
    </>
  )
}

export function StarBoardRight() {
  const { board } = useSectionBoard()
  return (
    <div className={styles.right}>
      <Title color="blue">Ribbons</Title>
      <p className={styles.sub}>Given out Monday 12:00 AM, when the board starts over</p>
      {board && (
        <>
          <section className={styles.card}>
            <Heading>Leading this week</Heading>
            {board.leading.top.length === 0 ? (
              <p className={styles.none}>Nobody yet.</p>
            ) : (
              board.leading.top.map((s) => (
                <div key={s.studentId} className={styles.lead}>
                  <span className={`${styles.rk} ${medalOf(s.place)}`}>{s.place}</span>
                  <Head s={s} />
                  <b>{nameOf(s)}</b>
                  <span className={styles.xp}>{s.xp} XP</span>
                </div>
              ))
            )}
            {board.leading.improved.map((s) => (
              <div key={s.studentId} className={`${styles.lead} ${styles.imp}`}>
                <span className={`${styles.rk} ${styles.up}`} aria-label="Most improved">
                  ▲
                </span>
                <Head s={s} />
                <span className={styles.impName}>
                  <b>{nameOf(s)}</b>
                  <small>Most improved: +{s.rise} XP vs last week</small>
                </span>
              </div>
            ))}
          </section>
          <section className={styles.card}>
            <Heading after={<span className={styles.hint}>not ranked on the board</span>}>
              Not played yet this week ({board.notPlayed.length})
            </Heading>
            <div className={styles.chips}>
              {board.notPlayed.length === 0 ? (
                <span className={styles.none}>Everyone has played!</span>
              ) : (
                board.notPlayed.map((s) => (
                  <span key={s.studentId} className={styles.idChip}>
                    {s.schoolId}
                  </span>
                ))
              )}
            </div>
          </section>
          <section className={styles.card}>
            <Heading>Last week ({boardWeek(board.lastWeek)})</Heading>
            {board.lastWeek.top.length === 0 ? (
              <p className={styles.none}>No ribbons: nobody played last week.</p>
            ) : (
              <p className={styles.lw}>
                {board.lastWeek.top.map((s) => (
                  <span key={s.studentId}>
                    <span className={`${styles.rk} ${medalOf(s.place)}`}>{s.place}</span> {nameOf(s)}
                  </span>
                ))}
                {board.lastWeek.improved.map((s) => (
                  <span key={s.studentId}>
                    <span className={`${styles.rk} ${styles.up}`} aria-label="Most improved">
                      ▲
                    </span>{' '}
                    {nameOf(s)}
                  </span>
                ))}
              </p>
            )}
          </section>
          <p className={styles.note}>
            <Info size={15} aria-hidden /> Ranked by XP, which comes from playing, so effort counts more than scores. Ribbons only: no stars
            or XP prizes.
          </p>
        </>
      )}
    </div>
  )
}
