import { createContext, useContext } from 'react'
import type { Avatar } from '../setup/avatar'
import type { Look } from '../setup/customizeData'
import type { BuddyId } from '../setup/quizData'

export type Role = 'student' | 'teacher'

/** Shown above the Teacher Login form when the backend ended the login. */
export const LOGIN_ENDED_NOTICE = 'Your login ended. Please log in again.'

/** What Teacher Login may get in its location state. */
export interface TeacherLoginState {
  notice?: string
}

export const isRole =(r: unknown): r is Role => r === 'student' || r === 'teacher'

export interface User {
  /** A Teacher's email, or a Student's School ID. */
  username: string
  role: Role
  /** A Teacher's name from the backend, e.g. "Mr. Gucci". */
  name?: string
}

export interface SessionState {
  user: User | null
  /** The logged-in student's companion (null = not picked yet). */
  companionId: string | null
  /** The logged-in student's own character (null = not picked yet). */
  avatar: Avatar | null
  /** The buddy's name: always the name of its kind (Fox, Kitty, ...). null = no buddy yet. */
  buddyName: string | null
  /** The Student's character name (typed on the boat ticket). null = not typed yet (or reset by the Teacher). */
  name: string | null
  /** Classmates see the name in the Lobby (off at first). */
  nameShown: boolean
  /** The Customize Bridge picks (skin, hair, shirt, extras, buddy color). Empty = the art as drawn. */
  look: Look
  /** The Customize Bridge -> island cutscene has played (it plays once). */
  seenBridgeCutscene: boolean
  /** The bedroom intro clip before the setup storybook has played (it plays once). */
  seenIntroClip: boolean
  /** Step 1b: the Student tapped "I understand" on the current privacy note. */
  privacyNoteSeen: boolean
  /** The loading video has played while the Lobby loaded (the first time the Lobby opens in a session). Screen only. */
  seenLoadingVideo: boolean
  /** A Student's class section, e.g. "Grade 4 – Sampaguita" (null for a Teacher). */
  section: string | null
  /** The island a Student's section sails to, e.g. "Sampaguita Island" (null for a Teacher). */
  island: string | null
  /** Island buildings the Student finished ("health", ...): their Dress Up items are unlocked. */
  badges: string[]
  /** Star Shop items bought (shop/shopItems.ts ids). */
  owned: string[]
  /** My Room's furniture layout as the server keeps it (null = the starting layout). Checked by My Room. */
  room: unknown
}

/** What the student picked during first-time setup. */
export interface SetupResult {
  avatar: Avatar
  buddy: BuddyId
}

/** After a Student login: has the Student picked their buddy (setup done)? */
export interface StudentLoggedIn {
  hasBuddy: boolean
}

export interface SessionContextValue extends SessionState {
  /** Real login (backend). Throws an Error with a friendly message on failure. */
  logInTeacher: (email: string, password: string) => Promise<User>
  /** Admin mode's new tab (admin/AdminModeStart.tsx): act as this Teacher with the Admin's 30-minute token. */
  startAdminMode: (token: string, teacher: { name: string; email: string }) => void
  /** New Student book, before the PIN code page: right School ID + one-time code?
      Throws an ApiError (401 WRONG_LOGIN, 429 TOO_MANY_TRIES, NETWORK…). Does not log in. */
  checkStudentCode: (schoolId: string, code: string) => Promise<void>
  /** New Student (School ID + one-time code + new PIN code): saves the PIN code and logs
      them in, usually with no buddy yet, so the first-time setup comes next. Throws an ApiError. */
  logInNewStudent: (schoolId: string, code: string, pin: string) => Promise<StudentLoggedIn>
  /** Returning Student (School ID + PIN code): logs them in with their kid, buddy and look.
      Throws an ApiError. */
  logInReturningStudent: (schoolId: string, pin: string) => Promise<StudentLoggedIn>
  /** Saves the setup picks (PUT /api/student/setup), then puts them in the session.
      Throws an ApiError if it can't be saved (nothing changes then). */
  finishSetup: (result: SetupResult) => Promise<void>
  /** Customize Bridge: saves the look (on screen now, on the server in the background). */
  saveLook: (look: Look) => void
  /** The boat ticket: saves the Student's name (waits for the server). Throws an ApiError:
      400 NAME_NOT_KIND (an unkind word) or BAD_NAME, or a network error. */
  saveName: (name: string, shown: boolean) => Promise<void>
  /** My Room: Show my name in the Lobby on/off (on screen now, on the server in the background). */
  setNameShown: (shown: boolean) => void
  /** An island building finished: saves its badge (waits for the server; throws an ApiError). */
  finishBuilding: (building: string) => Promise<void>
  /** Space Center station completion: awards station badge, XP, and Star Coins once on the server. */
  completeSpaceStation: (stationId: string) => Promise<{ rewarded: boolean }>
  /** Star Shop: buys one item (waits for the server; throws an ApiError, e.g. 409 NOT_ENOUGH_STARS). */
  buyItem: (id: string) => Promise<void>
  /** My Room Decorate: saves the furniture layout (on screen now, on the server in the background). */
  saveRoom: (placed: readonly { id: string; x: number; y: number; turn: 0 | 1 }[]) => void
  /** Go to Lobby: the cutscene played (or was skipped), so next time it opens /lobby straight away. */
  markBridgeCutsceneSeen: () => void
  /** The bedroom intro clip started (or was skipped): a reload of /setup won't play it again. */
  markIntroClipSeen: () => void
  /** Step 1b: "I understand" on the privacy note (on screen now, on the server in the background). */
  markPrivacyNoteSeen: () => void
  /** The Lobby's loading video started: later Lobby entries show "Opening your classroom…" instead. */
  markLoadingVideoSeen: () => void
  logOut: () => void
}

export const SessionContext = createContext<SessionContextValue | null>(null)

export function useSession() {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>')
  return ctx
}
