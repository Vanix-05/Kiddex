/**
 * Student login and the Student's own data (backend/README.md, "Student login").
 * School ID + PIN code are two credentials, like a username and a password.
 * Screens don't call these directly: they use the session (SessionProvider).
 */
import { api } from '../teacher/api/client'

/** What the backend sends about the logged-in Student (never a code or a hash). */
export interface StudentProfile {
  /** "2026-0144" */
  schoolId: string
  /** islandName: the island the Student sails to, e.g. "Sampaguita Island". Older servers may not send it. */
  section: { grade: number; name: string; islandName?: string }
  avatar: string | null
  buddy: string | null
  buddyName: string | null
  /** The character's name (null until typed on the boat ticket, or after the Teacher's Reset name). */
  name: string | null
  /** Classmates see the name in the Lobby (off at first). */
  nameShown: boolean
  look: unknown
  seenIntroClip: boolean
  seenBridgeCutscene: boolean
  /** Step 1b: tapped "I understand" on the current privacy note. Older servers don't send it. */
  privacyNoteSeen?: boolean
  /** Island buildings finished ("health", ...). Older servers may not send it. */
  badges?: string[]
  /** Star Shop items bought. Older servers may not send it. */
  owned?: string[]
  /** My Room furniture layout (null = the starting layout). */
  room?: unknown
}

/** One placed piece of furniture, as PUT /api/student/room takes it. */
export interface PlacedPiece {
  id: string
  x: number
  y: number
  turn: 0 | 1
}

/** What PATCH /api/student/me takes (any of them). */
export interface StudentPatch {
  look?: Record<string, string>
  buddyName?: string | null
  /** 400 BAD_NAME or NAME_NOT_KIND when it can't be used. */
  name?: string
  nameShown?: boolean
  seenIntroClip?: boolean
  seenBridgeCutscene?: boolean
  /** Step 1b: "I understand" on the privacy note (only true). */
  seenPrivacyNote?: true
}

/** The free server can take about 50 seconds to wake up, so the login waits up to 75 (like Teacher Login). */
const LOGIN_TIMEOUT_MS = 75_000

/** The login addresses send no token (an old one on this tab must not matter). */
const loginCall = <T>(path: string, body: unknown) =>
  api<T>(path, { method: 'POST', body, timeoutMs: LOGIN_TIMEOUT_MS, authToken: null })

type LoggedIn = { token: string; student: StudentProfile }

export const studentApi = {
  /** New Student book: right School ID + one-time code? Does not log in. */
  checkCode: (schoolId: string, code: string) => loginCall<{ ok: true }>('/api/auth/student/check-code', { schoolId, code }),
  /** New Student: saves the new PIN code; the one-time code stops working. */
  firstLogin: (schoolId: string, code: string, pin: string) =>
    loginCall<LoggedIn>('/api/auth/student/first-login', { schoolId, code, pin }),
  /** Returning Student. */
  logIn: (schoolId: string, pin: string) => loginCall<LoggedIn>('/api/auth/student/login', { schoolId, pin }),
  /** Checks the saved login after a page reload. */
  me: () => api<{ student: StudentProfile }>('/api/student/me'),
  /** The end of the first-time setup. */
  setup: (body: { avatar: string; buddy: string; buddyName: string | null }) =>
    api<{ student: StudentProfile }>('/api/student/setup', { method: 'PUT', body }),
  /** The look, the name (boat ticket), Show my name and the two "seen" flags. */
  patch: (body: StudentPatch) => api<{ student: StudentProfile }>('/api/student/me', { method: 'PATCH', body }),
  /** An island building finished: saves its badge (once), which unlocks its Dress Up items. */
  finishBuilding: (building: string) =>
    api<{ student: StudentProfile }>(`/api/student/buildings/${encodeURIComponent(building)}/finish`, { method: 'POST' }),
  /** Completes one Space Center station (safe to repeat): saves its badge once. No stars or XP. */
  completeSpaceStation: (stationId: string) =>
    api<{ student: StudentProfile; rewarded: boolean }>('/api/student/space-center/complete', { method: 'POST', body: { stationId } }),
  /** Star Shop: buys one item with stars. 409 NOT_ENOUGH_STARS / OWNED / NOT_FOR_SALE. */
  buy: (id: string) => api<{ student: StudentProfile; starsLeft: number }>('/api/student/shop/buy', { method: 'POST', body: { id } }),
  /** My Room Decorate: the furniture layout. 403 FURNITURE_LOCKED for a piece that isn't theirs. */
  saveRoom: (placed: readonly PlacedPiece[]) => api<{ student: StudentProfile }>('/api/student/room', { method: 'PUT', body: { placed } }),
}
