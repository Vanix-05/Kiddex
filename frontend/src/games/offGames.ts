import { useEffect, useState } from 'react'
import { api } from '../teacher/api/client'
import type { GameId } from './types'

/**
 * The games the Admin turned off for the whole school (GET /api/games/off). The
 * Teacher's game lists and previews leave them out; the Students' packs already come
 * without them from the backend. Asked once per page load and shared; if it fails,
 * nothing is hidden here (the backend still won't add an off game to a pack).
 */
let asked: Promise<ReadonlySet<GameId>> | null = null
let known: ReadonlySet<GameId> = new Set()

export function loadOffGames(): Promise<ReadonlySet<GameId>> {
  asked ??= api<{ off: GameId[] }>('/api/games/off', { authToken: null, timeoutMs: 15_000 })
    .then(({ off }) => (known = new Set(off)))
    .catch(() => {
      asked = null
      return known
    })
  return asked
}

/** After the Admin turns a game off or on: ask again next time. */
export function forgetOffGames() {
  asked = null
}

/** The off games (empty until the answer comes). */
export function useOffGames(): ReadonlySet<GameId> {
  const [off, setOff] = useState<ReadonlySet<GameId>>(known)
  useEffect(() => {
    let live = true
    void loadOffGames().then((set) => {
      if (live) setOff(set)
    })
    return () => {
      live = false
    }
  }, [])
  return off
}
