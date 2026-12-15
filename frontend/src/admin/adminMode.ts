/**
 * Admin mode (revision step 7, Admin as "game master"): the Admin inside one
 * Teacher's classes for 30 minutes, opened with "Open as Teacher" on the Admin page.
 *
 * The Admin page opens a NEW tab and hands it the 30-minute token through
 * localStorage for a moment only (handOff -> takeHandOff, which deletes it at once
 * and refuses anything older than a minute). The new tab keeps the token like a
 * Teacher login (sessionStorage, session/authToken.ts) plus this small note of
 * whose classes and until when, so the maroon Admin mode bar can show it.
 * Never logged. Closing the tab ends Admin mode on this computer.
 */
const HANDOFF_KEY = 'kiddex.adminModeHandoff'
const MODE_KEY = 'kiddex.adminMode'
const HANDOFF_MAX_AGE_MS = 60_000

export interface AdminModeTeacher {
  id: string
  name: string
  email: string
}

/** What the Admin mode tab knows: whose classes, and when it ends. */
export interface AdminModeState {
  teacher: AdminModeTeacher
  /** ISO time. */
  endsAt: string
  /** Opened from the School overview: this section's tab opens first. */
  sectionId?: string
}

interface HandOff extends AdminModeState {
  token: string
  at: number
}

/** The Admin page: leave the token for the new tab (it takes it within a second). */
export function handOff(token: string, state: AdminModeState): void {
  try {
    localStorage.setItem(HANDOFF_KEY, JSON.stringify({ ...state, token, at: Date.now() } satisfies HandOff))
  } catch {
    // Blocked storage: the new tab shows "Open it again from the Admin page".
  }
}

/** The new tab: takes the token once (and deletes it). null = nothing there, or too old. */
export function takeHandOff(): (AdminModeState & { token: string }) | null {
  try {
    const raw = localStorage.getItem(HANDOFF_KEY)
    localStorage.removeItem(HANDOFF_KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as Partial<HandOff>
    if (typeof data.token !== 'string' || typeof data.endsAt !== 'string' || !data.teacher?.name) return null
    if (typeof data.at !== 'number' || Date.now() - data.at > HANDOFF_MAX_AGE_MS) return null
    const sectionId = typeof data.sectionId === 'string' && data.sectionId ? data.sectionId : undefined
    return { token: data.token, endsAt: data.endsAt, teacher: data.teacher, ...(sectionId ? { sectionId } : {}) }
  } catch {
    return null
  }
}

/** This tab's Admin mode, or null (a normal Teacher login, or no login). */
export function getAdminMode(): AdminModeState | null {
  try {
    const raw = sessionStorage.getItem(MODE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as Partial<AdminModeState>
    return typeof data.endsAt === 'string' && data.teacher?.name ? (data as AdminModeState) : null
  } catch {
    return null
  }
}

export const isAdminMode = () => getAdminMode() !== null

export function setAdminMode(state: AdminModeState): void {
  try {
    sessionStorage.setItem(MODE_KEY, JSON.stringify(state))
  } catch {
    // Ignore: the bar won't survive a reload, and the server still knows it is the Admin.
  }
}

export function clearAdminMode(): void {
  try {
    sessionStorage.removeItem(MODE_KEY)
  } catch {
    // Ignore.
  }
}

/** Whole minutes left (rounded up), never below 0. */
export function minutesLeft(endsAt: string, now = Date.now()): number {
  const ms = Date.parse(endsAt) - now
  return Number.isFinite(ms) && ms > 0 ? Math.ceil(ms / 60_000) : 0
}
