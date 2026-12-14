import { SPACE_STATIONS, type SpaceStationId } from './spaceData'

export interface StationAttemptRecord {
  completed: boolean
  correctAnswers: number
  incorrectAttempts: number
  /** Percentage 0..100 based on first-try accuracy or correct/total attempts. */
  scorePct: number
  completedAt?: string
  /** The server has this station's badge (seen once). If the server loses it later, the station was reset. */
  synced?: boolean
}

export interface SpaceCenterProgressState {
  /** Whether Part A cutscene has been completed or skipped on this student's profile. */
  cutsceneSeen: boolean
  /** Detailed stats per station id. */
  stations: Partial<Record<SpaceStationId, StationAttemptRecord>>
  /** ISO date string when Station 6 + Space Explorer Certificate were first earned. */
  certificateEarnedAt?: string
}

// v2 (Sparky reward): progress saved before it had no `synced`, so a reset account would send it back.
const KEY_PREFIX = 'kiddex.spaceCenter.progress.v2.'
const OLD_KEY_PREFIX = 'kiddex.spaceCenter.progress.'

export type SpaceProgressStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const deviceStore = (): SpaceProgressStore => localStorage

const emptyState = (): SpaceCenterProgressState => ({
  cutsceneSeen: false,
  stations: {},
})

export function loadSpaceProgress(who: string | undefined, store: () => SpaceProgressStore = deviceStore): SpaceCenterProgressState {
  const key = `${KEY_PREFIX}${who || 'guest'}`
  try {
    store().removeItem(`${OLD_KEY_PREFIX}${who || 'guest'}`)
    const raw = store().getItem(key)
    if (!raw) return emptyState()
    const parsed = JSON.parse(raw) as Partial<SpaceCenterProgressState>
    return {
      cutsceneSeen: parsed.cutsceneSeen === true,
      stations: parsed.stations && typeof parsed.stations === 'object' ? parsed.stations : {},
      certificateEarnedAt: typeof parsed.certificateEarnedAt === 'string' ? parsed.certificateEarnedAt : undefined,
    }
  } catch {
    return emptyState()
  }
}

export function saveSpaceProgress(
  who: string | undefined,
  state: SpaceCenterProgressState,
  store: () => SpaceProgressStore = deviceStore,
) {
  const key = `${KEY_PREFIX}${who || 'guest'}`
  try {
    store().setItem(key, JSON.stringify(state))
  } catch {
    // Ignore storage quota / private mode failures gracefully.
  }
}

/**
 * Reconciles local per-station attempt history with authoritative backend `badges`
 * (`'space:origins'`, ..., `'space:challenge'`, and `'space'`), so progress never
 * disappears across devices/logins and duplicate claims are impossible.
 * - A badge on the server = that station is done (and `synced`).
 * - A `synced` station whose badge is gone from the server was reset
 *   (npm run reset-space-center): it is removed here, so it is played again.
 * - A station done offline (not `synced` yet) stays: SpaceCenter sends it again.
 */
export function reconcileWithBadges(
  local: SpaceCenterProgressState,
  badges: readonly string[] = [],
): SpaceCenterProgressState {
  const nextStations: Partial<Record<SpaceStationId, StationAttemptRecord>> = { ...local.stations }
  let changed = false
  const hasFullSpaceBadge = badges.includes('space')

  for (const spec of SPACE_STATIONS) {
    const onServer = badges.includes(spec.reward.badgeKey) || (hasFullSpaceBadge && spec.id === 'challenge')
    const rec = nextStations[spec.id]
    if (onServer && (!rec?.completed || !rec.synced)) {
      changed = true
      nextStations[spec.id] = {
        completed: true,
        correctAnswers: rec?.correctAnswers ?? 0,
        incorrectAttempts: rec?.incorrectAttempts ?? 0,
        scorePct: rec?.scorePct ?? 100,
        completedAt: rec?.completedAt ?? new Date().toISOString(),
        synced: true,
      }
    } else if (!onServer && rec?.synced) {
      changed = true
      delete nextStations[spec.id]
    }
  }

  const certificateOnServer = hasFullSpaceBadge || badges.includes('space:challenge')
  const certificateEarnedAt = nextStations.challenge?.completed
    ? (local.certificateEarnedAt ?? (certificateOnServer ? new Date().toISOString() : undefined))
    : undefined

  if (!changed && certificateEarnedAt === local.certificateEarnedAt) return local
  return {
    ...local,
    stations: nextStations,
    certificateEarnedAt,
  }
}

export function getCompletedStationIds(state: SpaceCenterProgressState): SpaceStationId[] {
  return SPACE_STATIONS.filter((s) => state.stations[s.id]?.completed).map((s) => s.id)
}

export function computeAccuracyPct(correct: number, incorrect: number): number {
  const total = correct + incorrect
  if (total <= 0) return 100
  return Math.max(0, Math.min(100, Math.round((correct / total) * 100)))
}

export function sumSpaceTotals(state: SpaceCenterProgressState) {
  let completedCount = 0
  let totalCorrect = 0
  let totalIncorrect = 0
  for (const s of SPACE_STATIONS) {
    const rec = state.stations[s.id]
    if (!rec) continue
    if (rec.completed) completedCount += 1
    totalCorrect += rec.correctAnswers
    totalIncorrect += rec.incorrectAttempts
  }
  return {
    completedCount,
    totalStations: SPACE_STATIONS.length,
    progressPct: Math.round((completedCount / SPACE_STATIONS.length) * 100),
    totalCorrect,
    totalIncorrect,
  }
}
