/**
 * The live Lobby's messages (Socket.IO, backend/src/lobby/lobbySocket.ts) and
 * how they become Classmates. Pure, so it can be tested without a server.
 */
import { isAvatar } from '../../../setup/avatar'
import { cleanLook, followerOf } from '../../../setup/customizeData'
import { buddyKindName } from '../../../setup/petData'
import { MAX_NAME } from '../../../setup/studentName'
import { isBuddyId } from '../../../setup/quizData'
import type { BallKick, FloorSpot } from '../game/LobbyGame'
import { MAX_SPEED } from '../game/ball'
import { RD, RW } from '../game/room'
import { SEATS } from '../game/room'
import type { Classmate } from '../lobbyData'

/** One classmate as the server sends them. No School ID and no database id: `pid` is made when they come in. */
export interface LivePlayer {
  pid: string
  avatar: string
  buddy: string
  /** An old buddy nickname: no longer shown (buddies keep their kind's name). */
  buddyName?: string
  /** Their character's name, only when they show it in the Lobby; '' = hidden. */
  name?: string
  look: unknown
  level: number
  /** Island building badges and My Room stickers they earned (ids). */
  badges?: unknown
  stickers?: unknown
  x: number
  y: number
  seat: number | null
}

/** The Teacher, as the Students see them: Ollie with the Teacher's name tag. */
export interface LiveTeacher {
  /** e.g. "Ms. Cruz" */
  name: string
  x: number
  y: number
  /** Sitting on the Teacher's Desk. */
  desk: boolean
}

/** The Teacher from the server, or null if anything in it is unknown here. */
export function teacherOf(t: unknown): LiveTeacher | null {
  if (typeof t !== 'object' || t === null) return null
  const { name, x, y, desk } = t as Record<string, unknown>
  if (typeof name !== 'string' || typeof x !== 'number' || typeof y !== 'number' || typeof desk !== 'boolean') return null
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null
  return { name: name.trim().slice(0, 60) || 'Teacher', x, y, desk }
}

/** Who connects: a Student (into their own section's Lobby), or a Teacher looking at one of their sections. */
export type LiveWho = { role: 'student' } | { role: 'teacher'; sectionId: string }

/** connecting: not yet (or Render's free server is waking up). live: classmates come and go. offline: the
 * login ended, or no internet. elsewhere: the same Student opened the Lobby in another tab. */
export type LiveStatus = 'connecting' | 'live' | 'offline' | 'elsewhere'

/** Refusals that will not get better by trying again (backend LobbyRefusal). */
export const FINAL_REFUSALS: readonly string[] = ['LOGIN_NEEDED', 'SETUP_NEEDED', 'NO_SECTION']

/** A player from the server as a Classmate, or null if anything in it is unknown here. */
export function classmateOf(p: LivePlayer): Classmate | null {
  if (!p || typeof p.pid !== 'string' || !isAvatar(p.avatar) || !isBuddyId(p.buddy)) return null
  const look = cleanLook(p.look)
  return {
    id: p.pid,
    name: shownName(p.name),
    avatar: p.avatar,
    look,
    buddy: p.buddy,
    // Sparky, when he is the one following them (the server only saves him once earned).
    buddyName: followerOf(p.buddy, buddyKindName(p.buddy), look).name,
    level: Number.isInteger(p.level) && p.level > 0 ? p.level : 1,
    badges: textList(p.badges),
    stickers: textList(p.stickers),
  }
}

/** A list of short ids from the server (badges, stickers); anything else is dropped. */
const textList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length <= 40).slice(0, 40) : [])

/** A classmate's shown name from the server ("name" event or player): '' = hidden. */
export const shownName = (name: unknown) => (typeof name === 'string' ? name.trim().slice(0, MAX_NAME) : '')

/** Where a player is, as the game needs it (an unknown chair = standing). */
export function spotOf(p: { x: number; y: number; seat: number | null }): FloorSpot {
  const seat = Number.isInteger(p.seat) && (p.seat as number) >= 0 && (p.seat as number) < SEATS.length ? p.seat : null
  return { x: p.x, y: p.y, seat }
}

// ---------- The Teacher's messages: Ollie's speech bubble and the pinned note ----------

/** At most this many characters (backend lobbyRooms.ts MESSAGE_MAX). */
export const MESSAGE_MAX = 80
/** How long Ollie's speech bubble stays (its timer bar runs down in this time). */
export const SAY_MS = 15000

/** A message as the server will keep it (backend readMessage): one line, single spaces, trimmed. */
export function cleanMessage(text: string): string {
  // eslint-disable-next-line no-control-regex
  return text.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim()
}

/** How many characters a message counts as (an emoji is one, like on the server). */
export const messageLength = (text: string) => Array.from(cleanMessage(text)).length

/** A message the Teacher can send: 1 to MESSAGE_MAX characters after cleaning. */
export const messageOk = (text: string) => {
  const n = messageLength(text)
  return n >= 1 && n <= MESSAGE_MAX
}

/** The pinned note, or Ollie's words: who wrote it (the Teacher's name) and the text. */
export interface LiveNote {
  name: string
  text: string
}

/** A note or speech bubble from the server, or null (none, or anything unknown in it). */
export function noteOf(raw: unknown): LiveNote | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { name, text } = raw as Record<string, unknown>
  if (typeof name !== 'string' || typeof text !== 'string') return null
  const clean = cleanMessage(text)
  if (!clean || Array.from(clean).length > MESSAGE_MAX) return null
  return { name: name.trim().slice(0, 60) || 'Teacher', text: clean }
}

/** The answer to the Teacher's say / pin / remove. */
export type SendResult = { ok: true } | { ok: false; reason: 'BAD_TEXT' | 'NOT_HERE' | 'TOO_SOON' | 'DB_UNAVAILABLE' | 'OFFLINE' }

/** What the Teacher sees when a message wasn't sent. */
export function sendProblem(reason: Exclude<SendResult, { ok: true }>['reason']): string {
  switch (reason) {
    case 'BAD_TEXT':
      return `Type a message (up to ${MESSAGE_MAX} characters).`
    case 'TOO_SOON':
      return 'Wait a few seconds before the next message.'
    case 'DB_UNAVAILABLE':
      return "Couldn't save it. Try again."
    default:
      return "You're not connected to the live classroom. Try again in a moment."
  }
}

// ---------- The sipa ball (the Play Corner) ----------

/** A classmate's kick as the server sends it: where the ball is, how it moves, and how long ago (ms). */
export interface LiveBall {
  ball: BallKick
  ageMs: number
}

/** A kick from the server, or null when anything in it is unknown here (same limits as backend readBall). */
export function ballOf(raw: unknown): LiveBall | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { ball, ageMs } = raw as { ball?: unknown; ageMs?: unknown }
  if (typeof ball !== 'object' || ball === null) return null
  const b = ball as Record<string, unknown>
  const keys = ['x', 'y', 'z', 'vx', 'vy', 'vz'] as const
  if (!keys.every((k) => typeof b[k] === 'number' && Number.isFinite(b[k]))) return null
  const [x, y, z, vx, vy, vz] = keys.map((k) => b[k] as number)
  if (x <= 0 || y <= 0 || x >= RW || y >= RD || z < 0 || z > 200 || Math.abs(vz) > 600) return null
  if (Math.hypot(vx, vy) > MAX_SPEED + 0.01) return null
  const age = typeof ageMs === 'number' && Number.isFinite(ageMs) ? Math.max(0, ageMs) : 0
  return { ball: { x, y, z, vx, vy, vz }, ageMs: age }
}

/** What the Teacher sees when the Sipa ball switch didn't change. */
export function ballSwitchProblem(reason: Exclude<SendResult, { ok: true }>['reason']): string {
  if (reason === 'TOO_SOON') return 'Wait a second before you flip the switch again.'
  if (reason === 'DB_UNAVAILABLE') return "Couldn't save the switch. Try again."
  return "You're not connected to the live classroom. Try again in a moment."
}
