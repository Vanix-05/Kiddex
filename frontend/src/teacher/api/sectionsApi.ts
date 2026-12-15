/**
 * Typed calls for the section and Student addresses in backend/README.md.
 * Screens don't call these directly: they use the hooks in src/teacher/data/useTeacherData.ts.
 * Students have NO names in KIDDEX: only a School ID.
 */
import type { GameId } from '../../content/questionCard'
import { api } from './client'

// ---------- Shapes the backend sends ----------

/** One row of GET /api/sections. */
export interface ServerSection {
  id: string
  grade: number
  name: string
  /** The island its Students sail to: "Sampaguita Island". Older servers may not send it. */
  islandName?: string
  color: string
  icon: string
  /** Active Students (removed ones are not counted). */
  studentCount: number
  registeredCount: number
  /** Removed Students, for the "Removed (N)" link. */
  removedCount: number
}

/** One row of GET /api/sections/:id/removed (newest removed first). */
export interface ServerRemovedStudent {
  id: string
  /** Shown form, e.g. "2026-0177". */
  schoolId: string
  registered: boolean
  buddy: string | null
  buddyName: string | null
  /** The character's name, or null. */
  name: string | null
  /** When they were removed (ISO). */
  removedAt: string
}

export interface ServerStudent {
  id: string
  /** Shown form, e.g. "2026-0144". */
  schoolId: string
  /** Has made their PIN code. */
  registered: boolean
  /** Shown form, e.g. "482-915"; null once registered. */
  oneTimeCode: string | null
  buddy: string | null
  /** An old buddy nickname (no longer asked or shown). */
  buddyName: string | null
  /** The character's name the Student typed, or null (not yet, or the Teacher reset it). */
  name: string | null
  /** Classmates see the name in the Lobby. */
  nameShown: boolean
  lastLoginAt: string | null
  registeredAt: string | null
  /** When their newest round ended (ISO), or null (never played). */
  lastPlayedAt: string | null
  /** The play streak as shown: 0 once it stopped. */
  streakDays: number
  /** Overall mastery (rule-based), or null while there aren't enough answers yet. */
  mastery: number | null
  /** A topic or DepEd competency under 65%. */
  needsHelp: boolean
  /** 10 wrong tries in a row: can't log in until the Teacher gives a New code. */
  pinLocked?: boolean
  /** Step 1b: the parent's signed consent form came back. Older servers don't send it. */
  parentForm?: boolean
}

// ---------- A Student's levels (GET /api/students/:id/levels, step 8) ----------
// The difficulty engine is rule-based: the same answers always give the same levels.

export type LevelName = 'easy' | 'medium' | 'hard'
export type LevelChange = 'up' | 'down' | 'keep'

/** One answer: only right / helped, never the question. */
export interface LevelAnswer {
  right: boolean
  helped: boolean
}

/** One level move during a round (none for Match Up): 3 right / 2 wrong in a row, or (older rounds) every 4 answers. */
export interface LevelCheck {
  /** streak: the step 3 rule (3 right / 2 wrong in a row). four: the old every-4-answers rule. Missing on an older server: four. */
  kind?: 'streak' | 'four'
  from: number
  to: number
  answers: LevelAnswer[]
  /** Answers counted as right (Buddy Help answers don't count). */
  counted: number
  levelBefore: LevelName
  levelAfter: LevelName
  change: LevelChange
  /** false: the leftover answers at the end, no decision. */
  decided: boolean
  /** e.g. "3 right in a row", "3 of 4 right, already the hardest level" */
  reason: string
}

export interface LevelRound {
  id: string
  game: GameId
  startedAt: string
  endedAt: string
  startLevel: LevelName
  endLevel: LevelName
  change: LevelChange
  /** e.g. "7 of 8 right (88%)" */
  reason: string
  right: number
  total: number
  helpsUsed: number
  answers: LevelAnswer[]
  checks: LevelCheck[]
  /** The topic mastery after this round (step 3 rule), or null (fewer than 8 answers, or an older round). */
  masteryPercent?: number | null
  /** The answers that mastery counted (max 20); null or missing = a round saved before the step 3 rule. */
  masteryAnswers?: number | null
}

/** One DepEd competency of a lesson, with the Student's mastery in it. */
export interface LevelCompetency {
  id: string
  /** "Q2 · #11" or the English code. */
  label: string
  text: string
  mastery: { percent: number | null; answers: number }
}

export interface LevelTopic {
  topic: string
  /** Where the next round starts. */
  level: LevelName
  /** The review pack name, or the lesson title. */
  lesson: string
  /** The newest round's lesson subject ("Science"), or null when the Teacher left it blank. */
  subject: string | null
  roundCount: number
  /** Right answers and questions over ALL the topic's rounds (rounds only has the newest 6). */
  scores: { right: number; total: number }
  /** Rule-based: percent is null while there are fewer than 8 answers. */
  mastery: { percent: number | null; answers: number }
  ups: number
  downs: number
  /** The DepEd competencies this lesson's answers were about, weakest first. Missing on an older server: none. */
  competencies?: LevelCompetency[]
  /** The newest 6, oldest first. */
  rounds: LevelRound[]
}

export interface StudentLevelsAnswer {
  student: {
    id: string
    schoolId: string
    buddy: string | null
    buddyName: string | null
    /** The character's name, or null. */
    name: string | null
    /** "Grade 4 – Sampaguita" */
    sectionName: string
    lastPlayedAt: string | null
    streakDays: number
    level: number
    xp: number
    xpIntoLevel: number
    xpGoal: number
    stars: number
    /** Different days this week (Mon–Sun, Philippine time) with a round: 0 to 7. */
    studyDaysThisWeek: number
    /** Review packs of their section they finished / all with a playable game. */
    packsDone: number
    packsTotal: number
    /** How many of those they finished after the due day. */
    packsLate: number
    /** The same packs (not done first, then newest finish), each with this Student's status. */
    packs: StudentPack[]
    /** Overall mastery, or null while no topic has enough answers. */
    mastery: number | null
    needsHelp: boolean
    /** Their weakest DepEd competency (else topic) with 8+ answers, or null. */
    weakest: WeakestCompetency | null
  }
  /** Week by week: rounds in each of the last 6 weeks (Mon "from"), and overall mastery after each of the last 20 rounds. */
  trend: { weeks: { from: string; rounds: number }[]; mastery: { day: string; percent: number }[] }
  topics: LevelTopic[]
}

/** One review pack on the Teacher's Student page. Late is worked out on every read (same rule as Progress). */
export interface StudentPack {
  assignmentId: string
  name: string
  lessonTitle: string
  /** "2026-12-01", or null (no due date: never late). */
  dueDate: string | null
  status: 'onTime' | 'late' | 'notDone'
  /** The Philippine day it was finished ("2026-12-03"), or null. */
  doneAt: string | null
}

// ---------- A section's progress (GET /api/sections/:id/progress, step 9) ----------
// Mastery is rule-based. Only registered Students count. Days are Philippine days
// ("2026-11-23").

export interface ProgressPack {
  assignmentId: string
  name: string
  lessonTitle: string
  /** The playable games. */
  games: GameId[]
  /** "2026-11-27", or null. */
  dueDate: string | null
  done: number
  /** Of the done ones: finished on or before the due day (always, with no due date). */
  onTime: number
  /** Of the done ones: finished after the due day. */
  late: number
  /** School ID order. */
  notDone: { studentId: string; schoolId: string }[]
  /** Done after the due day, School ID order. */
  doneLate: { studentId: string; schoolId: string }[]
}

export interface SectionProgress {
  registered: number
  today: { played: number }
  week: {
    /** Monday and Sunday of this week. */
    from: string
    to: string
    played: number
    /** null when nobody is registered. */
    studyDaysAverage: number | null
    /** 0 to 5 days always, 6 and 7 only when someone has them. */
    studyDays: { days: number; count: number }[]
    /** Mon to Fri always, Sat and Sun only when someone played. Future days: count null. */
    days: { day: string; weekday: string; count: number | null }[]
    /** Rounds finished this week (Mon–Sun). */
    rounds: number
  }
  /** The "Each day" chart: Mon–Fri of the last 4 weeks (Sat/Sun only when someone played), oldest first. Days to come: null. */
  daily: { day: string; weekday: string; students: number | null; rounds: number | null }[]
  mastery: number | null
  needHelpCount: number
  /** Weakest first, topics without a percent last (A–Z). */
  /** Mastery per DepEd competency (label "Q2 · #11"), or per topic (label null), weakest first. */
  topics: { label?: string | null; topic: string; lesson: string; percent: number | null; needHelp: number; played: number; bands: BandCounts }[]
  /** Every registered Student with their weakest competency: lowest first, just started last. */
  students: ProgressStudent[]
  /** No round in the last 7 days (never played included), School ID order. */
  away: { studentId: string; schoolId: string }[]
  /** Lowest percent first. */
  needHelp: { studentId: string; schoolId: string; buddy: string | null; buddyName: string | null; name: string | null; topic: string; percent: number }[]
  /** Due soonest first, no due date last, then newest. */
  packs: ProgressPack[]
  neverPlayed: { studentId: string; schoolId: string; registeredAt: string | null }[]
}

/** How many Students who answered a competency are in each DepEd band (justStarted = fewer than 8 answers). */
export type BandCounts = Record<'emerging' | 'developing' | 'connecting' | 'benchmarking' | 'advancing' | 'justStarted', number>

/** A Student's weakest DepEd competency (label null = a topic) with 8+ answers. */
export interface WeakestCompetency {
  label: string | null
  text: string
  percent: number
}

export interface ProgressStudent {
  studentId: string
  schoolId: string
  buddy: string | null
  buddyName: string | null
  name: string | null
  /** Overall mastery (topic average), or null. */
  mastery: number | null
  needsHelp: boolean
  /** null = just started (no competency or topic with 8 answers yet). */
  weakest: WeakestCompetency | null
  answers: number
  rounds: number
  packsDone: number
  /** Days this week with a finished round. */
  studyDays: number
}

export type SkipReason =
  | 'BAD_FORMAT'
  | 'DUPLICATE_IN_LIST'
  | 'ALREADY_IN_SECTION'
  | 'IN_ANOTHER_SECTION'
  /** Removed from this same section: Restore them instead. */
  | 'REMOVED_IN_SECTION'

/** The answer of POST /api/sections/:id/students. */
export interface AddStudentsAnswer {
  added: ServerStudent[]
  skipped: { schoolId: string; reason: SkipReason }[]
}

/** A review pack given to a section (GET /api/sections/:id/assignments). */
export interface ServerAssignment {
  id: string
  lessonId: string
  name: string
  games: GameId[]
  /** "2026-11-27", or null. */
  dueDate: string | null
  createdAt: string
}

export interface AssignInput {
  name: string
  games: GameId[]
  /** "2026-11-27", or null. */
  dueDate: string | null
}

// ---------- Calls ----------

/** A Student on the Teacher's Star Students board (GET /api/sections/:id/board, step 6). */
export interface BoardStudent {
  studentId: string
  /** Shown form, e.g. "2026-0144". */
  schoolId: string
  name: string | null
  buddy: string | null
}

/** GET /api/sections/:id/board: this week (resets Monday), all time (never resets) and the ribbons. */
export interface SectionBoard {
  /** true = the Students see "Back soon!" instead of the board. */
  hidden: boolean
  /** "2026-12-14" to "2026-12-20" (Monday to Sunday, Philippine time). */
  week: { from: string; to: string }
  /** Everyone who played this week, most XP first (ties share a rank). */
  ranks: (BoardStudent & { rank: number; xp: number; rounds: number; lastWeekXp: number })[]
  notPlayed: BoardStudent[]
  /** Every Student, all XP ever, most first; rank null = never played. */
  allTime: (BoardStudent & { rank: number | null; xp: number; level: number; ribbons: number })[]
  leading: { top: (BoardStudent & { place: number; xp: number })[]; improved: (BoardStudent & { rise: number })[] }
  lastWeek: { from: string; to: string; top: (BoardStudent & { place: number })[]; improved: BoardStudent[] }
}

const enc = encodeURIComponent

export const sectionsApi = {
  list: () => api<ServerSection[]>('/api/sections'),
  create: (grade: number, name: string, islandName: string) =>
    api<{ section: ServerSection }>('/api/sections', { method: 'POST', body: { grade, name, islandName } }).then((a) => a.section),
  students: (sectionId: string) => api<ServerStudent[]>(`/api/sections/${enc(sectionId)}/students`),
  addStudents: (sectionId: string, schoolIds: string[]) =>
    api<AddStudentsAnswer>(`/api/sections/${enc(sectionId)}/students`, { method: 'POST', body: { schoolIds } }),
  assignments: (sectionId: string) => api<ServerAssignment[]>(`/api/sections/${enc(sectionId)}/assignments`),
  /** Gives the lesson to the section as a review pack, or updates the pack given before. */
  assign: (sectionId: string, lessonId: string, input: AssignInput) =>
    api<{ assignment: ServerAssignment }>(`/api/sections/${enc(sectionId)}/assignments/${enc(lessonId)}`, {
      method: 'PUT',
      body: input,
    }).then((a) => a.assignment),
  /** A new one-time code (lost card or forgotten PIN code). Their buddy and progress are kept. */
  newCode: (studentId: string) =>
    api<{ student: ServerStudent }>(`/api/students/${enc(studentId)}/new-code`, { method: 'POST' }).then((a) => a.student),
  /** Remove: they can't log in and leave every list; nothing is deleted. */
  /** Reset name: empty and hidden; the Student types a new one on their next visit. */
  resetName: (studentId: string) =>
    api<{ student: ServerStudent }>(`/api/students/${enc(studentId)}/reset-name`, { method: 'POST' }).then((a) => a.student),
  /** Step 1b: mark (or unmark) the parent's signed consent form as returned. */
  parentForm: (studentId: string, signed: boolean) =>
    api<{ student: ServerStudent }>(`/api/students/${enc(studentId)}/parent-form`, { method: 'PATCH', body: { signed } }).then(
      (a) => a.student,
    ),
  remove: (studentId: string) => api<{ ok: true }>(`/api/students/${enc(studentId)}/remove`, { method: 'POST' }),
  /** Restore a removed Student (409 SECTION_FULL when the section has 45). */
  restore: (studentId: string) =>
    api<{ student: ServerStudent }>(`/api/students/${enc(studentId)}/restore`, { method: 'POST' }).then((a) => a.student),
  /** Delete forever (removed Students only). The typed School ID must match theirs. */
  deleteForever: (studentId: string, schoolId: string) =>
    api<{ ok: true }>(`/api/students/${enc(studentId)}`, { method: 'DELETE', body: { schoolId } }),
  /** The section's removed Students, newest removed first. */
  removed: (sectionId: string) => api<ServerRemovedStudent[]>(`/api/sections/${enc(sectionId)}/removed`),
  /** A Student's level per topic and why (newest played topic first). */
  levels: (studentId: string) => api<StudentLevelsAnswer>(`/api/students/${enc(studentId)}/levels`),
  /** The section's mastery, study days and review packs (Home and Progress). */
  progress: (sectionId: string) => api<SectionProgress>(`/api/sections/${enc(sectionId)}/progress`),
  /** The Star Students board: this week, all time and the ribbons (step 6). */
  board: (sectionId: string) => api<SectionBoard>(`/api/sections/${enc(sectionId)}/board`),
  /** The Show to Students switch. */
  setBoardHidden: (sectionId: string, hidden: boolean) =>
    api<{ hidden: boolean }>(`/api/sections/${enc(sectionId)}/board`, { method: 'PATCH', body: { hidden } }),
}

/** React Query keys. */
export const sectionKeys = {
  list: ['sections'] as const,
  students: (sectionId: string) => ['sections', sectionId, 'students'] as const,
  assignments: (sectionId: string) => ['sections', sectionId, 'assignments'] as const,
  removed: (sectionId: string) => ['sections', sectionId, 'removed'] as const,
  studentLevels: (studentId: string) => ['teacher', 'student-levels', studentId] as const,
  progress: (sectionId: string) => ['teacher', 'section-progress', sectionId] as const,
  board: (sectionId: string) => ['teacher', 'section-board', sectionId] as const,
}
