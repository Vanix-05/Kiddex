import { useEffect, useMemo, useState } from 'react'
import { CardButton, LobbyCard } from '../ui/LobbyCard'
import { LobbyIcon } from '../ui/icons'
import ui from '../ui/ui.module.css'
import { kidPicture } from '../useLobbyCast'
import s from './StarBoardCard.module.css'
import { goalShare, useStarBoard, versusLastWeek, weekText, type BoardKid, type StarBoard } from './starBoard'

/**
 * The Star Students cork board on the classroom's left wall (revision step 6): this
 * week's XP from the Teacher's lessons, the whole class. The top 10 are ranked with
 * their XP; everyone else who played is listed A to Z with no rank; each Student sees
 * their own rank only on their own screen. It starts again every Monday (Philippine
 * time) and last week's ribbons (top 3 + Most improved) stay up for the week.
 * The Teacher can put it away (Progress → Star Students): then it says "Back soon!".
 * Names follow the Lobby rule: a hidden name shows as "Classmate".
 * Research behind it: backend/src/games/starBoard.ts. Rule-based, not AI.
 */

type Open = Extract<StarBoard, { hidden: false }>

const MEDAL = ['gold', 'silver', 'bronze'] as const
const medal = (place: number) => s[MEDAL[Math.min(3, Math.max(1, place)) - 1]]
const lookKey = (k: BoardKid) => JSON.stringify([k.avatar, k.look])

/** Every kid's face on the board, drawn once per look. */
function useFaces(board: Open | null) {
  const kids = useMemo(
    () =>
      board
        ? [
            ...board.top,
            ...board.others,
            ...board.notPlayed,
            ...board.lastWeek.top,
            ...board.lastWeek.improved,
            ...(board.lastWeekBoard ? [...board.lastWeekBoard.top, ...board.lastWeekBoard.others] : []),
          ]
        : [],
    [board],
  )
  const [faces, setFaces] = useState<Record<string, string>>({})
  useEffect(() => {
    let off = false
    const todo = new Map(kids.map((k) => [lookKey(k), k]))
    for (const [key, k] of todo) {
      if (faces[key]) continue
      kidPicture(k.avatar, k.look)
        .then((p) => !off && setFaces((f) => ({ ...f, [key]: p.url })))
        .catch(() => undefined)
    }
    return () => {
      off = true
    }
    // faces only grows: drawing again for it would draw everyone twice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kids])
  return (k: BoardKid) => faces[lookKey(k)]
}

function Face({ url, size = 'm', dim = false }: { url?: string; size?: 's' | 'm' | 'l'; dim?: boolean }) {
  return <span className={`${s.face} ${s[size]} ${dim ? s.dim : ''}`}>{url && <img src={url} alt="" />}</span>
}

function Name({ k, myName }: { k: BoardKid; myName: string }) {
  if (k.me)
    return (
      <b className={s.nm}>
        {myName || 'You'} {myName && <span className={s.youTag}>You</span>}
      </b>
    )
  return <b className={`${s.nm} ${k.name ? '' : s.hiddenName}`}>{k.name || 'Classmate'}</b>
}

function LastWeek({
  board,
  face,
  myName,
  big = false,
  onlyImproved = false,
}: {
  board: Open
  face: (k: BoardKid) => string | undefined
  myName: string
  big?: boolean
  /** Last week's final board already shows the top 3 on its cork notes. */
  onlyImproved?: boolean
}) {
  const top = onlyImproved ? [] : board.lastWeek.top
  const { improved } = board.lastWeek
  if (top.length === 0 && improved.length === 0) return null
  return (
    <div className={`${s.lastWeek} ${big ? s.lastBig : ''}`}>
      <span className={s.lwTitle}>
        <LobbyIcon name="medal" size={18} /> Last week’s ribbons
      </span>
      <div className={s.ribbons}>
        {top.map((k, i) => (
          <span key={`t${i}`} className={s.ribbon}>
            <span className={`${s.rDot} ${medal(k.place)}`}>{k.place}</span>
            <Face url={face(k)} size="s" />
            <Name k={k} myName={myName} />
          </span>
        ))}
        {improved.map((k, i) => (
          <span key={`i${i}`} className={`${s.ribbon} ${s.improved}`}>
            <span className={`${s.rDot} ${s.up}`} aria-hidden>
              ▲
            </span>
            <Face url={face(k)} size="s" />
            <span>
              <Name k={k} myName={myName} />
              <small>Most improved</small>
            </span>
          </span>
        ))}
      </div>
    </div>
  )
}

function Head({ board, live, fresh, final = false }: { board: Open; live: boolean; fresh: boolean; final?: boolean }) {
  return (
    <header className={s.head}>
      <span className={s.badge}>
        <LobbyIcon name="medal" size={30} />
      </span>
      <div className={s.titles}>
        <h2 className={s.title}>Star Students</h2>
        <p className={s.when}>
          {fresh ? 'New week!' : 'This week'} · {weekText(board.week)} · <span>{final ? 'Last week’s final board' : 'XP from your lessons'}</span>
        </p>
      </div>
      {live && (
        <span className={s.live}>
          <i /> Live
        </span>
      )}
    </header>
  )
}

/** Your own row: your rank (only you see it), your XP and how far the top 10 is. */
function You({ board, face, myName }: { board: Open; face: (k: BoardKid) => string | undefined; myName: string }) {
  const { me } = board
  const myKid = [...board.top, ...board.others, ...board.notPlayed].find((k) => k.me)
  const vs = versusLastWeek(me.xp, me.lastWeekXp)
  return (
    <div className={s.you}>
      <Face url={myKid && face(myKid)} size="m" />
      <div className={s.youText}>
        {me.rank === null ? (
          <span className={s.youRank}>Not on the board yet</span>
        ) : (
          <span className={s.youRank}>
            You’re <b>#{me.rank}</b> <small>only you see this</small>
          </span>
        )}
        <span className={s.youXp}>
          {me.xp} XP this week{vs && ' · '}
          {vs && (vs.up ? <em>{vs.text}</em> : vs.text)}
        </span>
        {me.xpToTop !== null ? (
          <span className={s.goal}>
            <span className={s.goalBar}>
              <i style={{ width: `${goalShare(me.xp, me.xpToTop) * 100}%` }} />
            </span>
            <span>
              {me.rank === null ? (
                'Play one round to join the board!'
              ) : (
                <>
                  <b>{me.xpToTop} XP</b> more to reach the top 10!
                </>
              )}
            </span>
          </span>
        ) : (
          <span className={s.goal}>{myName ? `Great work, ${myName}!` : 'Great work!'} You’re in the top 10.</span>
        )}
      </div>
    </div>
  )
}

/** Monday, before anyone plays: a fresh start, and where you finished last week (only you see it). */
function FreshYou({ board, face, onClose }: { board: Open; face: (k: BoardKid) => string | undefined; onClose: () => void }) {
  const myKid = board.notPlayed.find((k) => k.me)
  const rank = board.lastWeekBoard?.myRank ?? null
  const last = board.me.lastWeekXp
  return (
    <div className={`${s.you} ${s.youFresh}`}>
      <Face url={myKid && face(myKid)} size="m" />
      <div className={s.youText}>
        <span className={s.youRank}>A fresh board!</span>
        <span className={s.youXp}>{rank !== null ? 'Everyone starts at 0 XP. Can you beat last week?' : 'Everyone starts at 0 XP. This could be your week!'}</span>
        {rank !== null && (
          <span className={s.youRank}>
            Last week: <b>#{rank}</b> · {last} XP <small>only you see this</small>
          </span>
        )}
      </div>
      <CardButton color="orange" primary onClick={onClose}>
        Let’s play!
      </CardButton>
    </div>
  )
}

function Week({
  board,
  live,
  myName,
  face,
  onClose,
}: {
  board: Open
  live: boolean
  myName: string
  face: (k: BoardKid) => string | undefined
  onClose: () => void
}) {
  // Monday before anyone plays: last week's final board, so it isn't empty.
  const final = board.top.length === 0 ? board.lastWeekBoard : null
  const shown = final ?? board
  const podium = shown.top.slice(0, 3)
  const rest = shown.top.slice(3)
  const others = shown.others.filter((k) => !k.me)
  const notPlayed = final ? [] : board.notPlayed.filter((k) => !k.me)
  return (
    <>
      <Head board={board} live={live} fresh={!!final} final={!!final} />
      <div className={s.body}>
        <div className={s.left}>
          <div className={s.cork}>
            {[1, 0, 2].map((i) => {
              const k = podium[i]
              if (!k) return <span key={i} />
              return (
                <div key={i} className={`${s.podNote} ${s[`p${i + 1}`]}`}>
                  <span className={s.pin} />
                  <span className={`${s.rDot} ${medal(k.rank)}`}>{k.rank}</span>
                  <Face url={face(k)} size="l" />
                  <Name k={k} myName={myName} />
                  <span className={s.xp}>{k.xp} XP</span>
                </div>
              )
            })}
          </div>
          {final ? <FreshYou board={board} face={face} onClose={onClose} /> : <You board={board} face={face} myName={myName} />}
          <LastWeek board={board} face={face} myName={myName} onlyImproved={!!final} />
        </div>
        <div className={s.right}>
          {rest.length > 0 && (
            <ol className={s.list}>
              {rest.map((k, i) => (
                <li key={i}>
                  <span className={s.rank}>{k.rank}</span>
                  <Face url={face(k)} size="s" />
                  <Name k={k} myName={myName} />
                  <span className={s.xpR}>{k.xp} XP</span>
                </li>
              ))}
            </ol>
          )}
          {others.length > 0 && (
            <>
              <h3 className={s.groupTitle}>{final ? 'Also played last week' : 'Also climbing this week'}</h3>
              <div className={s.chips}>
                {others.map((k, i) => (
                  <span key={i} className={s.chip}>
                    <Face url={face(k)} size="s" />
                    <Name k={k} myName={myName} />
                  </span>
                ))}
              </div>
            </>
          )}
          {notPlayed.length > 0 && (
            <>
              <h3 className={s.groupTitle}>Not played yet this week</h3>
              <div className={s.chips}>
                {notPlayed.map((k, i) => (
                  <span key={i} className={`${s.chip} ${s.chipDim}`}>
                    <Face url={face(k)} size="s" dim />
                    <Name k={k} myName={myName} />
                  </span>
                ))}
              </div>
              <p className={s.join}>Play one round to join the board!</p>
            </>
          )}
        </div>
      </div>
    </>
  )
}

function Fresh({ board, live, myName, face, onClose }: { board: Open; live: boolean; myName: string; face: (k: BoardKid) => string | undefined; onClose: () => void }) {
  const myKid = board.notPlayed.find((k) => k.me)
  const last = board.me.lastWeekXp
  return (
    <>
      <Head board={board} live={live} fresh />
      <div className={s.freshBody}>
        <div className={s.freshCork}>
          <span className={s.bigNote}>
            <b>A fresh board!</b>
            <span>Everyone starts at 0 XP this week. Play one round to get on the board.</span>
          </span>
          <div className={s.freshYou}>
            <Face url={myKid && face(myKid)} size="l" />
            <div>
              <b>{myName || 'You'}</b>
              <span>{last > 0 ? `Last week you earned ${last} XP. Can you beat it?` : 'This could be your week!'}</span>
            </div>
          </div>
        </div>
        <LastWeek board={board} face={face} myName={myName} big />
        <div className={ui.acts}>
          <CardButton color="orange" primary onClick={onClose}>
            Let’s play!
          </CardButton>
        </div>
      </div>
    </>
  )
}

function Resting({ teacher, onClose }: { teacher: string; onClose: () => void }) {
  return (
    <LobbyCard label="Star Students" onClose={onClose}>
      <div className={s.hiddenWrap}>
        <div className={s.corkMini}>
          <span className={s.pinNote}>
            <LobbyIcon name="owl" size={40} />
            <span>Back soon!</span>
          </span>
        </div>
        <h2 className={ui.cardTitle}>Star Students</h2>
        <p className={ui.soon}>Resting for now</p>
        <p className={ui.sub}>{teacher || 'Your Teacher'} put the board away for a while. Keep playing: your XP and level still grow!</p>
        <div className={ui.acts}>
          <CardButton color="orange" primary onClick={onClose}>
            Okay
          </CardButton>
        </div>
      </div>
    </LobbyCard>
  )
}

export function StarBoardCard({
  sample,
  myName,
  teacher,
  live,
  onClose,
}: {
  /** The dev Lobby's board (a Student's comes from the server). */
  sample?: StarBoard
  /** The Student's own character name (the board sends "" when it is hidden from classmates). */
  myName: string
  /** The Teacher's name, for "Back soon!". */
  teacher: string
  /** The live Lobby is connected: the board updates by itself. */
  live: boolean
  onClose: () => void
}) {
  const query = useStarBoard(!sample)
  const board = sample ?? query.data
  const open = board && !board.hidden ? board : null
  const face = useFaces(open)

  if (board?.hidden) return <Resting teacher={teacher} onClose={onClose} />
  if (!open)
    return (
      <LobbyCard label="Star Students" onClose={onClose}>
        <div className={s.hiddenWrap}>
          <h2 className={ui.cardTitle}>Star Students</h2>
          <p className={ui.sub}>{query.isError ? 'The board couldn’t open. Check the internet and try again.' : 'Opening the board…'}</p>
          {query.isError && (
            <div className={ui.acts}>
              <CardButton color="orange" primary onClick={() => void query.refetch()}>
                Try again
              </CardButton>
            </div>
          )}
        </div>
      </LobbyCard>
    )
  return (
    <div className={s.wide}>
      <LobbyCard label="Star Students" onClose={onClose}>
        {open.top.length === 0 && !open.lastWeekBoard ? (
          <Fresh board={open} live={live} myName={myName} face={face} onClose={onClose} />
        ) : (
          <Week board={open} live={live} myName={myName} face={face} onClose={onClose} />
        )}
      </LobbyCard>
    </div>
  )
}

/** The Teacher's Lobby: the board is on their Progress page, with names and School IDs. */
export function TeacherBoardCard({ onOpen, onClose }: { onOpen?: () => void; onClose: () => void }) {
  return (
    <LobbyCard label="Star Students" onClose={onClose}>
      <div className={s.hiddenWrap}>
        <div className={s.corkMini}>
          <span className={s.pinNote}>
            <LobbyIcon name="medal" size={40} />
            <span>Star Students</span>
          </span>
        </div>
        <h2 className={ui.cardTitle}>Star Students</h2>
        <p className={ui.sub}>Your Students see this week’s top 10 here. The full ranks, all time and the Show to Students switch are on your Progress page.</p>
        <div className={ui.acts}>
          {onOpen && (
            <CardButton color="orange" primary onClick={onOpen}>
              Open Progress
            </CardButton>
          )}
          <CardButton primary={!onOpen} onClick={onClose}>
            Close
          </CardButton>
        </div>
      </div>
    </LobbyCard>
  )
}
