/**
 * My Room's Stats from the backend: GET /api/student/stats (backend/src/store/statsStore.ts).
 * Worked out fresh from the Student's saved rounds each time Stats opens.
 */
import { useQuery } from '@tanstack/react-query'
import { WAKE_TIMEOUT_MS, type Progress } from '../../../games/studentGames'
import { studentQueryClient } from '../../../games/studentQueryClient'
import { useOwner } from '../../../games/useStudentGames'
import { api } from '../../../teacher/api/client'
import type { StickerId } from './stickers'

export interface StudentStats {
  progress: Progress
  /** The longest run of days in a row the Student ever played. */
  bestStreak: number
  /** This week, Monday to Sunday (Philippine days). `today` is 0 (Monday) to 6 (Sunday). */
  week: { days: { day: string; played: boolean }[]; today: number }
  totals: { rightAnswers: number; rounds: number; topics: number }
  /** All 15 stickers in page order. */
  stickers: { id: StickerId; got: boolean }[]
}

export const getStats = () => api<StudentStats>('/api/student/stats', { timeoutMs: WAKE_TIMEOUT_MS })

/**
 * The logged-in Student's Stats. Never kept after Stats closes (gcTime 0), so each
 * time it opens it shows the numbers as they are now. Only for Students.
 */
export function useStudentStats() {
  const owner = useOwner()
  return useQuery({ queryKey: ['student', 'stats'], queryFn: getStats, enabled: !!owner, gcTime: 0, staleTime: 0 }, studentQueryClient)
}
