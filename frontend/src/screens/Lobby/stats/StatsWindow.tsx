import { useState } from 'react'
import { LobbyIcon } from '../ui/icons'
import { RoomIcon } from '../ui/roomIcons'
import { StickerArt } from './StickerArt'
import { STICKER_GROUPS, stickerOf } from './stickers'
import { useStudentStats, type StudentStats } from './studentStats'
import styles from './StatsWindow.module.css'

type Tab = 'me' | 'stickers'

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/**
 * My Room's Stats: Me (level, stars, streak, stickers, this week, totals) and
 * Stickers (15 in 5 groups). Real numbers from GET /api/student/stats, loaded
 * fresh each time it opens. `sample`: the dev Lobby's numbers (no backend there).
 */
export function StatsWindow({ buddyName, sample, onClose }: { buddyName: string; sample?: StudentStats; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('me')
  const query = useStudentStats()
  const stats = sample ?? query.data
  const got = stats?.stickers.filter((s) => s.got).length ?? 0
  const total = stats?.stickers.length ?? 15

  return (
    <div className={styles.backdrop} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className={styles.book} role="dialog" aria-modal="true" aria-label="Stats">
        <nav className={styles.tabs} aria-label="Stats pages">
          {(
            [
              ['me', 'Me', 'paw'],
              ['stickers', 'Stickers', 'medal'],
            ] as const
          ).map(([id, label, icon]) => (
            <button key={id} type="button" className={styles.tab} data-tab={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
              <LobbyIcon name={icon} size={20} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
          ✕
        </button>

        <div className={styles.page}>
          <header className={styles.head}>
            <h2 className={styles.title}>Stats</h2>
            {stats && (
              <span className={styles.headNote}>
                {tab === 'me' ? `Everything you and ${buddyName} have done` : `${got} of ${total} stickers`}
              </span>
            )}
          </header>

          {!stats &&
            (query.isError ? (
              <div className={styles.status} role="alert">
                <span>We couldn't load your stats.</span>
                <button type="button" className={styles.retry} onClick={() => void query.refetch()} disabled={query.isFetching}>
                  {query.isFetching ? 'Trying…' : 'Try again'}
                </button>
              </div>
            ) : (
              <div className={styles.status} role="status">
                Loading your stats…
              </div>
            ))}

          {stats && tab === 'me' && <MePage stats={stats} got={got} total={total} onStickers={() => setTab('stickers')} />}
          {stats && tab === 'stickers' && <StickersPage stats={stats} />}
        </div>
      </section>
    </div>
  )
}

function MePage({ stats, got, total, onStickers }: { stats: StudentStats; got: number; total: number; onStickers: () => void }) {
  const { progress: p, week, totals } = stats
  const daysPlayed = week.days.filter((d) => d.played).length
  const toNext = p.xpGoal - p.xpIntoLevel

  return (
    <div className={styles.me}>
      <div className={styles.tiles}>
        <div className={styles.tile} style={{ ['--tint' as string]: 'var(--color-tint-lavender)' }}>
          <span className={styles.tileTop}>Level {p.level}</span>
          <span className={styles.xpBar} aria-label={`${p.xpIntoLevel} of ${p.xpGoal} XP`}>
            <i style={{ width: `${Math.min(100, (p.xpIntoLevel / p.xpGoal) * 100)}%` }} />
          </span>
          <span className={styles.tileSub}>
            {toNext} XP to Level {p.level + 1}
          </span>
        </div>
        <div className={styles.tile} style={{ ['--tint' as string]: '#FFF0C2' }}>
          <span className={styles.tileTop}>
            <LobbyIcon name="star" size={26} /> {p.stars}
          </span>
          <span className={styles.tileSub}>stars won</span>
        </div>
        <div className={styles.tile} style={{ ['--tint' as string]: '#FFE2CC' }}>
          <span className={styles.tileTop}>
            <LobbyIcon name="flame" size={26} /> {p.streakDays} {p.streakDays === 1 ? 'day' : 'days'}
          </span>
          <span className={styles.tileSub}>streak (best {stats.bestStreak})</span>
        </div>
        <button type="button" className={styles.tile} style={{ ['--tint' as string]: '#D6EEDC' }} onClick={onStickers}>
          <span className={styles.tileTop}>
            <LobbyIcon name="medal" size={26} /> {got}
          </span>
          <span className={styles.tileSub}>of {total} stickers ›</span>
        </button>
      </div>

      <div aria-label={`Played ${daysPlayed} of 7 days this week`}>
        <span className={styles.label}>
          This week{' '}
          <span className={styles.labelNote}>
            · {daysPlayed === 0 ? 'Play a game to light a flame!' : `You played ${daysPlayed} ${daysPlayed === 1 ? 'day' : 'days'}!`}
          </span>
        </span>
        <div className={styles.days}>
          {week.days.map((d, i) => (
            <span key={d.day} className={styles.day} data-on={d.played || undefined} data-today={i === week.today || undefined}>
              <span className={styles.dayDot}>{d.played ? <LobbyIcon name="flame" size={22} /> : null}</span>
              {DAY_NAMES[i]}
            </span>
          ))}
        </div>
      </div>

      <div className={styles.totals}>
        <span className={styles.total}>
          <LobbyIcon name="medal" size={24} /> <b>{totals.rightAnswers}</b> right answers
        </span>
        <span className={styles.total}>
          <LobbyIcon name="pad" size={24} /> <b>{totals.rounds}</b> games played
        </span>
        <span className={styles.total}>
          <LobbyIcon name="book" size={24} /> <b>{totals.topics}</b> topics played
        </span>
      </div>
    </div>
  )
}

function StickersPage({ stats }: { stats: StudentStats }) {
  const has = new Set(stats.stickers.filter((s) => s.got).map((s) => s.id))
  return (
    <div className={styles.stickerPage}>
      {STICKER_GROUPS.map((g) => (
        <section key={g.title} className={styles.group}>
          <h3 className={styles.groupTitle}>
            {g.title}{' '}
            <span>
              {g.ids.filter((id) => has.has(id)).length} / {g.ids.length}
            </span>
          </h3>
          <div className={styles.stickers}>
            {g.ids.map((id) => {
              const st = stickerOf(id)
              const on = has.has(id)
              return (
                <div key={id} className={styles.sticker} data-got={on || undefined}>
                  <span className={styles.stickerBadge}>
                    <StickerArt id={id} />
                    {!on && (
                      <span className={styles.stickerLock} aria-label="Locked">
                        <RoomIcon name="lock" size={20} />
                      </span>
                    )}
                  </span>
                  <span className={styles.stickerName}>{st.name}</span>
                  {!on && <span className={styles.stickerHint}>{st.hint}</span>}
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
