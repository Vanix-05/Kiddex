import { SPACE_STATIONS, type SpaceStationId } from './spaceData'

export interface StationAttemptRecord {
  completed: boolean
  correctAnswers: number
  incorrectAttempts: number
  /** Percentage 0..100 based on first-try accuracy or correct/total attempts. */
  scorePct: number
  xpEarned: number
  coinsEarned: number
  completedAt?: string
}

export interface SpaceCenterProgressState {
  /** Whether Part A cutscene has been completed or skipped on this student's profile. */
  cutsceneSeen: boolean
  /** Detailed stats per station id. */
  stations: Partial<Record<SpaceStationId, StationAttemptRecord>>
  /** ISO date string when Station 6 + Space Explorer Certificate were first earned. */
  certificateEarnedAt?: string
}

const KEY_PREFIX = 'kiddex.spaceCenter.progress.'

export type SpaceProgressStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const deviceStore = (): SpaceProgressStore => localStorage

const emptyState = (): SpaceCenterProgressState => ({
  cutsceneSeen: false,
  stations: {},
})

export function loadSpaceProgress(who: string | undefined, store: () => SpaceProgressStore = deviceStore): SpaceCenterProgressState {
  const key = `${KEY_PREFIX}${who || 'guest'}`
  try {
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
 */
export function reconcileWithBadges(
  local: SpaceCenterProgressState,
  badges: readonly string[] = [],
): SpaceCenterProgressState {
  if (!badges.length) return local
  const nextStations: Partial<Record<SpaceStationId, StationAttemptRecord>> = { ...local.stations }
  let changed = false
  const hasFullSpaceBadge = badges.includes('space')

  for (const spec of SPACE_STATIONS) {
    const unlockedByBadge = badges.includes(spec.reward.badgeKey) || (hasFullSpaceBadge && spec.id === 'challenge')
    if (unlockedByBadge && !nextStations[spec.id]?.completed) {
      changed = true
      nextStations[spec.id] = {
        completed: true,
        correctAnswers: nextStations[spec.id]?.correctAnswers ?? 0,
        incorrectAttempts: nextStations[spec.id]?.incorrectAttempts ?? 0,
        scorePct: nextStations[spec.id]?.scorePct ?? 100,
        xpEarned: spec.reward.xp,
        coinsEarned: spec.reward.coins,
        completedAt: nextStations[spec.id]?.completedAt ?? new Date().toISOString(),
      }
    }
  }

  const certificateEarnedAt =
    local.certificateEarnedAt ?? (hasFullSpaceBadge || badges.includes('space:challenge') ? new Date().toISOString() : undefined)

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
  let totalXp = 0
  let totalCoins = 0
  for (const s of SPACE_STATIONS) {
    const rec = state.stations[s.id]
    if (!rec) continue
    if (rec.completed) completedCount += 1
    totalCorrect += rec.correctAnswers
    totalIncorrect += rec.incorrectAttempts
    totalXp += rec.xpEarned
    totalCoins += rec.coinsEarned
  }
  return {
    completedCount,
    totalStations: SPACE_STATIONS.length,
    progressPct: Math.round((completedCount / SPACE_STATIONS.length) * 100),
    totalCorrect,
    totalIncorrect,
    totalXp,
    totalCoins,
  }
}
