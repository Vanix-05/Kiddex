import { Power } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, errorMessage } from '../teacher/api/client'
import { GAME_INFO, gameThumbs } from '../teacher/assets'
import type { GameId } from '../games/types'
import { forgetOffGames } from '../games/offGames'
import { adminApi, type AdminGame } from './adminApi'
import { AdminDialog } from './AdminDialog'
import admin from './admin.module.css'
import styles from './games.module.css'

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; games: AdminGame[] }

const packsText = (n: number) => (n === 0 ? 'Not in any pack yet' : `In ${n} ${n === 1 ? 'pack' : 'packs'}`)

/**
 * The Admin's Games tab: every game, each with an On / Off switch for the whole
 * school. An off game leaves the Teachers' game lists and every pack the Students
 * see (a pack is done without it); turning it back on brings it back, and rounds
 * already played are kept. Turning a game off asks first; turning it on doesn't.
 * Every change is in the Activity log. At least one game stays on.
 */
export function AdminGames() {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [asking, setAsking] = useState<AdminGame | null>(null)
  const [busy, setBusy] = useState<GameId | null>(null)
  const [error, setError] = useState('')
  const switchRefs = useRef(new Map<GameId, HTMLButtonElement>())

  const load = useCallback(async () => {
    setState({ status: 'loading' })
    try {
      setState({ status: 'ready', games: await adminApi.games() })
    } catch (err) {
      setState({ status: 'error', message: errorMessage(err) })
    }
  }, [])

  useEffect(() => {
    // The first load; it only sets state after the answer comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load])

  const turn = async (game: GameId, off: boolean) => {
    setBusy(game)
    setError('')
    try {
      const games = await adminApi.setGameOff(game, off)
      forgetOffGames()
      setState({ status: 'ready', games })
      setAsking(null)
      switchRefs.current.get(game)?.focus()
    } catch (err) {
      if (err instanceof ApiError && err.code === 'LOGIN_NEEDED') return
      setError(errorMessage(err))
      if (!off) setAsking(null)
    } finally {
      setBusy(null)
    }
  }

  const games = state.status === 'ready' ? state.games : []
  const onCount = games.filter((g) => !g.off).length

  return (
    <div className={styles.wrap}>
      <p className={styles.intro}>
        Turn a game off to hide it from every Teacher and Student. Packs keep working without it, and you can turn it back on anytime.
      </p>
      {state.status === 'error' && (
        <p className={admin.countError} role="alert">
          Couldn’t load the games. {state.message}
          <button type="button" className={`${admin.secondaryButton} ${admin.smallButton}`} onClick={() => void load()}>
            Try again
          </button>
        </p>
      )}
      {state.status === 'loading' && (
        <p className={styles.message} role="status">
          Loading the games…
        </p>
      )}
      {error && !asking && (
        <p className={admin.pageError} role="alert">
          {error}
        </p>
      )}
      {state.status === 'ready' && (
        <>
          <p className={styles.summary}>
            {onCount} of {games.length} games on
          </p>
          <ul className={styles.grid}>
            {games.map((g) => {
              const info = GAME_INFO[g.id]
              const last = !g.off && onCount === 1
              return (
                <li key={g.id} className={g.off ? `${styles.card} ${styles.cardOff}` : styles.card}>
                  <img className={styles.thumb} src={gameThumbs[g.id]} alt="" width={480} height={300} />
                  <div className={styles.body}>
                    <div className={styles.head}>
                      <strong className={styles.name}>{info.name}</strong>
                      {g.off && <span className={styles.offBadge}>Off</span>}
                    </div>
                    <span className={styles.how}>{info.how}</span>
                    <span className={styles.packs}>{packsText(g.packs)}</span>
                  </div>
                  <button
                    ref={(el) => {
                      if (el) switchRefs.current.set(g.id, el)
                      else switchRefs.current.delete(g.id)
                    }}
                    type="button"
                    role="switch"
                    aria-checked={!g.off}
                    aria-label={`${info.name}: ${g.off ? 'off' : 'on'}`}
                    className={styles.switch}
                    disabled={busy !== null || last}
                    title={last ? 'Keep at least one game on' : undefined}
                    onClick={() => (g.off ? void turn(g.id, false) : setAsking(g))}
                  >
                    <span className={styles.track} aria-hidden="true">
                      <span className={styles.knob} />
                    </span>
                    <span className={styles.switchWord}>{busy === g.id ? '…' : g.off ? 'Off' : 'On'}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {asking && (
        <AdminDialog title={`Turn off ${GAME_INFO[asking.id].name}?`} onClose={busy ? undefined : () => setAsking(null)}>
          <p className={admin.dialogText}>
            Teachers won’t see it in their game list, and Students won’t see it in their packs.{' '}
            {asking.packs === 0
              ? 'It isn’t in any pack yet.'
              : asking.packs === 1
                ? 'The 1 pack that has it keeps working with its other games.'
                : `The ${asking.packs} packs that have it keep working with their other games.`}{' '}
            Rounds already played are kept. You can turn it back on anytime.
          </p>
          {error && (
            <p className={admin.formError} role="alert">
              {error}
            </p>
          )}
          <div className={admin.dialogButtons}>
            <button type="button" className={admin.secondaryButton} onClick={() => setAsking(null)} disabled={busy !== null}>
              Cancel
            </button>
            <button type="button" className={admin.dangerSolidButton} onClick={() => void turn(asking.id, true)} disabled={busy !== null}>
              <Power size={18} aria-hidden="true" /> {busy ? 'Turning off…' : 'Turn off'}
            </button>
          </div>
        </AdminDialog>
      )}
    </div>
  )
}
