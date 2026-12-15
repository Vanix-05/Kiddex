import { startTransition, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { LOGIN_ENDED_NOTICE, SessionContext, isRole, type SessionState, type SetupResult, type User } from './session'
import { clearToken, getToken, setToken } from './authToken'
import type { Look } from '../setup/customizeData'
import { isAvatar } from '../setup/avatar'
import { cleanLook } from '../setup/customizeData'
import { isBuddyId } from '../setup/quizData'
import { buddyKindName } from '../setup/petData'
import { authApi } from '../teacher/api/authApi'
import { ApiError, setLoginEndedHandler } from '../teacher/api/client'
import { studentApi, type PlacedPiece, type StudentPatch, type StudentProfile } from './studentApi'
import { teacherQueryClient } from '../teacher/api/queryClient'
import { studentQueryClient } from '../games/studentQueryClient'
import { STUDENT_GAMES_KEY } from '../games/useStudentGames'
import type { StudentGames } from '../games/studentGames'
import { router } from '../routes/router'
import { clearAdminMode, isAdminMode } from '../admin/adminMode'
import { paths } from '../routes/paths'

const STORAGE_KEY = 'kiddex.session'

/** Shown on the Admin login when Admin mode ended by itself. */
const ADMIN_MODE_ENDED_NOTICE = 'Admin mode ended. Log in and open the Teacher again if you need more time.'

const EMPTY: SessionState = {
  user: null,
  companionId: null,
  avatar: null,
  buddyName: null,
  name: null,
  nameShown: false,
  look: {},
  seenBridgeCutscene: false,
  seenIntroClip: false,
  privacyNoteSeen: false,
  seenLoadingVideo: false,
  section: null,
  island: null,
  badges: [],
  owned: [],
  room: null,
}

/** A saved user we still understand (roles from older versions are not). */
const isUser = (u: unknown): u is User =>
  !!u && typeof (u as User).username === 'string' && isRole((u as User).role)

// Keeps the session across page reloads (sessionStorage: closing the tab logs out).
function loadSession(): SessionState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (raw) {
      // Older saved sessions may have other fields; only keep what we use.
      const saved = JSON.parse(raw) as Partial<SessionState>
      // A user with an old or unknown role: start fresh (logged out).
      if (saved.user && !isUser(saved.user)) return EMPTY
      // Anyone without a login token (an old fake login, or blocked storage): logged out.
      if (saved.user && !getToken()) return EMPTY
      return {
        user: saved.user ?? null,
        companionId: saved.companionId ?? null,
        avatar: isAvatar(saved.avatar) ? saved.avatar : null,
        buddyName: isBuddyId(saved.companionId) ? buddyKindName(saved.companionId) : null,
        name: typeof saved.name === 'string' ? saved.name : null,
        nameShown: saved.nameShown === true,
        look: cleanLook(saved.look),
        seenBridgeCutscene: saved.seenBridgeCutscene === true,
        seenIntroClip: saved.seenIntroClip === true,
        privacyNoteSeen: saved.privacyNoteSeen === true,
        seenLoadingVideo: saved.seenLoadingVideo === true,
        section: typeof saved.section === 'string' ? saved.section : null,
        island: typeof saved.island === 'string' ? saved.island : null,
        badges: cleanBadges(saved.badges),
        owned: cleanBadges(saved.owned),
        room: saved.room ?? null,
      }
    }
  } catch {
    // Storage unavailable or corrupted: start fresh.
  }
  return EMPTY
}

function saveSession(state: SessionState) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore: the session just won't survive a reload.
  }
}

/** Badge ids from the server or storage: only strings. */
const cleanBadges = (b: unknown): string[] => (Array.isArray(b) ? b.filter((x): x is string => typeof x === 'string') : [])

/** The session fields that come from the Student's profile (the backend keeps them). */
function fromProfile(p: StudentProfile): Partial<SessionState> {
  return {
    user: { username: p.schoolId, role: 'student' },
    companionId: isBuddyId(p.buddy) ? p.buddy : null,
    avatar: isAvatar(p.avatar) ? p.avatar : null,
    // Buddies are called by their kind (Fox, Kitty, ...): an old typed buddy name is not used.
    buddyName: isBuddyId(p.buddy) ? buddyKindName(p.buddy) : null,
    name: p.name,
    nameShown: p.nameShown,
    look: cleanLook(p.look),
    seenIntroClip: p.seenIntroClip,
    seenBridgeCutscene: p.seenBridgeCutscene,
    // Older servers don't send it: no note then (nothing to save it to).
    privacyNoteSeen: p.privacyNoteSeen !== false,
    section: `Grade ${p.section.grade} – ${p.section.name}`,
    // Older servers don't send it: the island is then "<section name> Island".
    island: p.section.islandName || `${p.section.name} Island`,
    badges: cleanBadges(p.badges),
    owned: cleanBadges(p.owned),
    room: p.room ?? null,
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Who is logged in.
 *
 * Teacher login is REAL: email + password go to the backend, which answers with
 * a login token (8 hours, kept in sessionStorage by authToken.ts). After a page
 * reload the token is checked once with GET /api/auth/me.
 *
 * Student login is REAL too: School ID + one-time code + a new PIN code (New
 * Student) or School ID + PIN code (Returning Student) go to the backend, which
 * answers with a login token (8 hours, the same token store) and the Student's
 * profile: kid, buddy, name, look and the two "seen" flags. The setup and
 * later changes are saved there too. After a page reload the token is checked
 * once (GET /api/auth/me or GET /api/student/me).
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>(loadSession)

  const update = useCallback((patch: Partial<SessionState>) => {
    setState((prev) => {
      const next = { ...prev, ...patch }
      saveSession(next)
      return next
    })
  }, [])

  // Who is logged in right now, for the background saves and the login-ended handler.
  const roleRef = useRef(state.user?.role)
  useEffect(() => {
    roleRef.current = state.user?.role
  }, [state.user?.role])

  /**
   * A Student change saved in the background (the screen already shows it): one
   * quick retry, then a console warning. No popup: it is kept on this tab anyway.
   */
  const saveInBackground = useCallback((patch: StudentPatch) => {
    if (roleRef.current !== 'student' || !getToken()) return
    const loginEnded = (err: unknown) => err instanceof ApiError && err.status === 401
    void studentApi
      .patch(patch)
      .catch(async (err: unknown) => {
        if (loginEnded(err)) return
        await wait(1500)
        await studentApi.patch(patch)
      })
      .catch((err: unknown) => {
        if (!loginEnded(err)) console.warn('[student] a change could not be saved; it is kept on this tab only')
      })
  }, [])

  const logInTeacher = useCallback(
    async (email: string, password: string): Promise<User> => {
      if (!email.trim() || !password) throw new Error('Please enter your email and password.')
      // Throws an ApiError with the backend's friendly message (wrong login,
      // too many tries, can't reach KIDDEX).
      const { token, teacher } = await authApi.logIn(email.trim(), password)
      setToken(token)
      // A fresh cache: never show lessons from an earlier login on this computer.
      teacherQueryClient.clear()
      studentQueryClient.clear()
      const user: User = { username: teacher.email, role: 'teacher', name: teacher.name }
      update({ ...EMPTY, user })
      return user
    },
    [update],
  )

  /**
   * Admin mode (the Admin page's "Open as Teacher", in its own new tab): this tab
   * acts as that Teacher with the Admin's 30-minute token. admin/adminMode.ts keeps
   * whose classes and until when, for the maroon Admin mode bar.
   */
  const startAdminMode = useCallback(
    (token: string, teacher: { name: string; email: string }) => {
      setToken(token)
      teacherQueryClient.clear()
      studentQueryClient.clear()
      update({ ...EMPTY, user: { username: teacher.email, role: 'teacher', name: teacher.name } })
    },
    [update],
  )

  /** A Student logged in: keep the token and fill the session from their profile. */
  const startStudent = useCallback(
    ({ token, student }: { token: string; student: StudentProfile }) => {
      setToken(token)
      // Never keep a Teacher's cached lessons on a Student's tab.
      teacherQueryClient.clear()
      studentQueryClient.clear()
      roleRef.current = 'student'
      update({ ...EMPTY, ...fromProfile(student) })
      return { hasBuddy: isBuddyId(student.buddy) }
    },
    [update],
  )

  const checkStudentCode = useCallback(async (schoolId: string, code: string) => {
    await studentApi.checkCode(schoolId, code)
  }, [])

  const logInNewStudent = useCallback(
    async (schoolId: string, code: string, pin: string) => startStudent(await studentApi.firstLogin(schoolId, code, pin)),
    [startStudent],
  )

  const logInReturningStudent = useCallback(
    async (schoolId: string, pin: string) => startStudent(await studentApi.logIn(schoolId, pin)),
    [startStudent],
  )

  // Waits for the server: the picks reach the session only once they are saved.
  const finishSetup = useCallback(
    async ({ avatar, buddy }: SetupResult) => {
      await studentApi.setup({ avatar, buddy, buddyName: null })
      update({ companionId: buddy, avatar, buddyName: buddyKindName(buddy) })
    },
    [update],
  )

  const saveLook = useCallback(
    (look: Look) => {
      update({ look })
      saveInBackground({ look: { ...look } as Record<string, string> })
    },
    [update, saveInBackground],
  )
  // The boat ticket waits for the server: an unkind word must come back as an error.
  const saveName = useCallback(
    async (name: string, shown: boolean) => {
      const { student } = await studentApi.patch({ name, nameShown: shown })
      update({ name: student.name, nameShown: student.nameShown })
    },
    [update],
  )
  const setNameShown = useCallback(
    (nameShown: boolean) => {
      update({ nameShown })
      saveInBackground({ nameShown })
    },
    [update, saveInBackground],
  )

  // The Health Center's Finish screen waits for the server, so it can say "Saved!" or offer Try again.
  const finishBuilding = useCallback(
    async (building: string) => {
      const { student } = await studentApi.finishBuilding(building)
      update({ badges: cleanBadges(student.badges) })
    },
    [update],
  )

  // A Space Center station saves its badge on the server (once; no stars or XP, like every island building).
  const completeSpaceStation = useCallback(
    async (stationId: string) => {
      const res = await studentApi.completeSpaceStation(stationId)
      update({ badges: cleanBadges(res.student.badges) })
      return { rewarded: res.rewarded }
    },
    [update],
  )

  // The Star Shop waits for the server (it says how many stars are left), then the Lobby's numbers refresh.
  const buyItem = useCallback(
    async (id: string) => {
      const { student, starsLeft } = await studentApi.buy(id)
      update({ owned: cleanBadges(student.owned) })
      // The shop's star count drops right away; the refresh below checks it with the server.
      studentQueryClient.setQueryData<StudentGames>(STUDENT_GAMES_KEY, (old) => old && { ...old, progress: { ...old.progress, stars: starsLeft } })
      void studentQueryClient.invalidateQueries({ queryKey: STUDENT_GAMES_KEY })
    },
    [update],
  )

  // Decorate: on screen now, saved in the background (like the look). A failed save keeps it on this tab.
  const saveRoom = useCallback(
    (placed: readonly PlacedPiece[]) => {
      update({ room: placed })
      if (roleRef.current !== 'student' || !getToken()) return
      void studentApi.saveRoom(placed).catch(() => console.warn('[student] the room layout could not be saved; it is kept on this tab only'))
    },
    [update],
  )

  const markBridgeCutsceneSeen = useCallback(() => {
    update({ seenBridgeCutscene: true })
    saveInBackground({ seenBridgeCutscene: true })
  }, [update, saveInBackground])
  const markIntroClipSeen = useCallback(() => {
    update({ seenIntroClip: true })
    saveInBackground({ seenIntroClip: true })
  }, [update, saveInBackground])
  const markPrivacyNoteSeen = useCallback(() => {
    update({ privacyNoteSeen: true })
    saveInBackground({ seenPrivacyNote: true })
  }, [update, saveInBackground])
  const markLoadingVideoSeen = useCallback(() => update({ seenLoadingVideo: true }), [update])

  // There is no logout address: the browser forgets the token. The Teacher and Student
  // caches are cleared too, so the next person on this computer never sees these lessons or numbers.
  const logOut = useCallback(() => {
    clearToken()
    clearAdminMode()
    teacherQueryClient.clear()
    studentQueryClient.clear()
    update(EMPTY)
  }, [update])

  // The backend said the login ended (8 hours passed; a Teacher's password was
  // reset; a Student got a New code): log out and open the right login screen
  // (Teacher Login with a notice, or the Student welcome card). client.ts calls
  // this at most once per token, so it can't loop.
  useEffect(() => {
    setLoginEndedHandler(() => {
      const student = roleRef.current === 'student'
      // Admin mode ran out (30 minutes) or the Admin's password changed: back to the Admin login.
      const adminMode = isAdminMode()
      // One transition, like the planner's Log out: a separate log-out would
      // render first and the guard would send us to the Welcome card instead.
      startTransition(() => {
        if (student) void router.navigate(paths.welcome)
        else if (adminMode) void router.navigate(paths.admin.login, { state: { notice: ADMIN_MODE_ENDED_NOTICE } })
        else void router.navigate(paths.teacher.login, { state: { notice: LOGIN_ENDED_NOTICE } })
        logOut()
      })
    })
    return () => setLoginEndedHandler(null)
  }, [logOut])

  // After a page reload: check the saved login once and refresh the session (a
  // Teacher's name, or a Student's profile). 401: the login-ended handler above
  // logs out. Network error (the backend may be waking up): keep the session; the
  // next call tries again. Only a session loaded at start is checked (not one
  // from a fresh login).
  const checkedSavedLogin = useRef(!state.user)
  useEffect(() => {
    if (checkedSavedLogin.current) return
    checkedSavedLogin.current = true
    if (state.user?.role === 'student') {
      studentApi
        .me()
        .then(({ student }) =>
          setState((prev) => {
            if (prev.user?.role !== 'student') return prev
            const next = { ...prev, ...fromProfile(student) }
            saveSession(next)
            return next
          }),
        )
        .catch(() => {})
      return
    }
    authApi
      .me()
      .then(({ teacher }) =>
        setState((prev) => {
          if (prev.user?.role !== 'teacher') return prev
          const next = { ...prev, user: { ...prev.user, username: teacher.email, name: teacher.name } }
          saveSession(next)
          return next
        }),
      )
      .catch(() => {})
  }, [state.user?.role])

  const value = useMemo(
    () => ({
      ...state,
      logInTeacher,
      startAdminMode,
      checkStudentCode,
      logInNewStudent,
      logInReturningStudent,
      finishSetup,
      saveLook,
      saveName,
      setNameShown,
      finishBuilding,
      completeSpaceStation,
      buyItem,
      saveRoom,
      markBridgeCutsceneSeen,
      markIntroClipSeen,
      markPrivacyNoteSeen,
      markLoadingVideoSeen,
      logOut,
    }),
    [
      state,
      logInTeacher,
      startAdminMode,
      checkStudentCode,
      logInNewStudent,
      logInReturningStudent,
      finishSetup,
      saveLook,
      saveName,
      setNameShown,
      finishBuilding,
      completeSpaceStation,
      buyItem,
      saveRoom,
      markBridgeCutsceneSeen,
      markIntroClipSeen,
      markPrivacyNoteSeen,
      markLoadingVideoSeen,
      logOut,
    ],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
