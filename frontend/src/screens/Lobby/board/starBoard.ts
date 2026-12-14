/**
 * The Star Students board for Students: GET /api/student/board
 * (backend/src/store/starBoardStore.ts). Worked out fresh from the saved rounds each
 * time the board opens, and again live while it is open (the server's "board" event).
 */
import { useQuery } from '@tanstack/react-query'
import { WAKE_TIMEOUT_MS } from '../../../games/studentGames'
import { studentQueryClient } from '../../../games/studentQueryClient'
import { useOwner } from '../../../games/useStudentGames'
import type { Avatar } from '../../../setup/avatar'
import type { Look } from '../../../setup/customizeData'
import { api } from '../../../teacher/api/client'

/** A classmate as the board draws them. No id, no School ID. */
export interface BoardKid {
  /** The shown character name; "" when the Student hides it (the board says "Classmate"). */
  name: string
  avatar: Avatar
  look: Look
  /** The Student looking at the board. */
  me: boolean
}

export type StarBoard =
  | { hidden: true }
  | {
      hidden: false
      /** Monday and Sunday of this Philippine week, "2026-12-14". */
      week: { from: string; to: string }
      /** Ranks 1 to 10 (ties share a rank), most XP first. */
      top: (BoardKid & { rank: number; xp: number })[]
      /** Everyone else who played this week, A to Z, no rank or XP. */
      others: BoardKid[]
      /** 0 XP this week. */
      notPlayed: BoardKid[]
      /** Only the Student sees their own rank. rank null = not played this week. */
      me: { rank: number | null; xp: number; lastWeekXp: number; xpToTop: number | null }
      lastWeek: { top: (BoardKid & { place: number })[]; improved: BoardKid[] }
      /**
       * Last week's final board, only while nobody has played yet this week (Monday).
       * Top 10 with XP, the rest A to Z, the Student's own last-week rank only to them.
       */
      lastWeekBoard: { top: (BoardKid & { rank: number; xp: number })[]; others: BoardKid[]; myRank: number | null } | null
    }

export const BOARD_KEY = ['student', 'board'] as const

export const getBoard = () => api<StarBoard>('/api/student/board', { timeoutMs: WAKE_TIMEOUT_MS })

/** The classroom's board for the logged-in Student. Never kept after the card closes. */
export function useStarBoard(enabled: boolean) {
  const owner = useOwner()
  return useQuery({ queryKey: BOARD_KEY, queryFn: getBoard, enabled: enabled && !!owner, gcTime: 0, staleTime: 0 }, studentQueryClient)
}

/** "Dec 14–20", or "Dec 28 – Jan 3" across months. */
export function weekText(week: { from: string; to: string }) {
  const day = (iso: string) => new Date(`${iso}T00:00:00Z`)
  const from = day(week.from)
  const to = day(week.to)
  const month = (d: Date) => d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })
  return month(from) === month(to)
    ? `${month(from)} ${from.getUTCDate()}–${to.getUTCDate()}`
    : `${month(from)} ${from.getUTCDate()} – ${month(to)} ${to.getUTCDate()}`
}

/** How far along the bar to the top 10 is (0 to 1). */
export const goalShare = (xp: number, xpToTop: number) => (xp + xpToTop > 0 ? Math.min(1, xp / (xp + xpToTop)) : 0)

/** What the board's own row says about this week next to last week. */
export function versusLastWeek(xp: number, lastWeekXp: number): { text: string; up: boolean } | null {
  if (xp > lastWeekXp) return { text: `+${xp - lastWeekXp} more than last week`, up: true }
  if (lastWeekXp > 0) return { text: `Last week: ${lastWeekXp} XP`, up: false }
  return null
}
