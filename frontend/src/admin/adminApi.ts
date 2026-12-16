/**
 * The Admin page's calls (backend/README.md, "Admin page"). They go through the
 * shared api() in teacher/api/client.ts, with the ADMIN token instead of the
 * Teacher's. When the backend ends the admin login (401 LOGIN_NEEDED), the admin
 * token is forgotten and the handler (set by the Teachers page) opens Admin
 * Login with a notice, once per token, so it can't loop.
 */
import type { GameId } from '../games/types'
import { api, ApiError } from '../teacher/api/client'
import { clearAdminToken, getAdminToken } from './adminToken'

export interface AdminTeacher {
  id: string
  name: string
  email: string
  active: boolean
  /** ISO time, or null if the Teacher never logged in. */
  lastLoginAt: string | null
  createdAt: string
  lessonCount: number
}

/** After Add Teacher or Reset password. The password is only ever sent this once. */
export interface TeacherWithPassword {
  teacher: AdminTeacher
  temporaryPassword: string
}

/** The totals at the top of the Admin page. Numbers only (GET /api/admin/stats). */
export interface AdminStats {
  teachers: number
  activeTeachers: number
  sections: number
  students: number
  /** Students who finished making their PIN code. */
  registeredStudents: number
  lessons: number
  approvedLessons: number
}

/** DepEd bands: how many Students in each (Just started = no mastery % yet). */
export type OverviewBands = Record<'emerging' | 'developing' | 'connecting' | 'benchmarking' | 'advancing' | 'justStarted', number>

/** One section on the School overview. Numbers only: no Student names or School IDs. */
export interface OverviewSection {
  id: string
  grade: number
  name: string
  teacherId: string
  teacherName: string
  teacherActive: boolean
  students: number
  activeThisWeek: number
  /** Students with a mastery %. */
  measured: number
  /** null = fewer than minMeasured Students with a mastery % ("Not enough data yet"). */
  mastery: number | null
  needHelp: number | null
  away: number
}

/** The School overview (GET /api/admin/overview). */
export interface SchoolOverviewData {
  /** Monday and Sunday of this week ("2026-12-14"). */
  week: { from: string; to: string }
  minMeasured: number
  students: number
  activeThisWeek: number
  roundsThisWeek: number
  roundsLastWeek: number
  mastery: number | null
  away: number
  sections: OverviewSection[]
  grades: { grade: number; bands: OverviewBands }[]
}

/** One row of the Activity log (GET /api/admin/log), newest first. */
export interface AdminLogRow {
  id: string
  /** ISO time. */
  createdAt: string
  /** mode = done in Admin mode (inside a Teacher's classes); account = Teacher accounts; games = games turned off or on. */
  kind: 'mode' | 'account' | 'games'
  /** A short code, e.g. mode_open, mode_exit, preview, new_code, account_reset. */
  action: string
  teacherName: string | null
  text: string
  detail: string | null
}

/** One game on the Admin's Games tab (GET /api/admin/games). */
export interface AdminGame {
  id: GameId
  /** Turned off for the whole school. */
  off: boolean
  /** Packs (of lessons not archived) that have it. */
  packs: number
}

/** "Open as Teacher": a 30-minute token for the new tab (never shown or logged). */
export interface AdminModeStart {
  token: string
  teacher: { id: string; name: string; email: string }
  /** ISO time. */
  endsAt: string
}

/** The free backend can take about 50 seconds to wake up: the login waits up to 75. */
const LOGIN_TIMEOUT_MS = 75_000

let loginEndedHandler: (() => void) | null = null

/** The Teachers page sets this: go to Admin Login with "Your login ended…". */
export function setAdminLoginEndedHandler(handler: (() => void) | null) {
  loginEndedHandler = handler
}

type CallOptions = { method?: 'GET' | 'POST' | 'PATCH'; body?: unknown }

async function adminCall<T>(path: string, options: CallOptions = {}): Promise<T> {
  const sentToken = getAdminToken()
  try {
    return await api<T>(path, { ...options, authToken: sentToken })
  } catch (err) {
    // Only for the token we sent, and only once: later answers find it gone.
    if (err instanceof ApiError && err.status === 401 && err.code === 'LOGIN_NEEDED' && sentToken && getAdminToken() === sentToken) {
      clearAdminToken()
      loginEndedHandler?.()
    }
    throw err
  }
}

const enc = encodeURIComponent

export const adminApi = {
  logIn: (email: string, password: string) =>
    api<{ token: string; admin: { id: string; name: string; email: string } }>('/api/admin/login', {
      method: 'POST',
      body: { email, password },
      timeoutMs: LOGIN_TIMEOUT_MS,
      authToken: null,
    }),
  stats: () => adminCall<AdminStats>('/api/admin/stats'),
  teachers: () => adminCall<AdminTeacher[]>('/api/admin/teachers'),
  addTeacher: (name: string, email: string) =>
    adminCall<TeacherWithPassword>('/api/admin/teachers', { method: 'POST', body: { name, email } }),
  resetPassword: (id: string) =>
    adminCall<TeacherWithPassword>(`/api/admin/teachers/${enc(id)}/reset-password`, { method: 'POST' }),
  setActive: (id: string, active: boolean) =>
    adminCall<{ teacher: AdminTeacher }>(`/api/admin/teachers/${enc(id)}`, { method: 'PATCH', body: { active } }),
  openAdminMode: (id: string) => adminCall<AdminModeStart>(`/api/admin/teachers/${enc(id)}/admin-mode`, { method: 'POST' }),
  log: () => adminCall<AdminLogRow[]>('/api/admin/log'),
  overview: () => adminCall<SchoolOverviewData>('/api/admin/overview'),
  games: () => adminCall<AdminGame[]>('/api/admin/games'),
  setGameOff: (id: GameId, off: boolean) => adminCall<AdminGame[]>(`/api/admin/games/${enc(id)}`, { method: 'PATCH', body: { off } }),
}
