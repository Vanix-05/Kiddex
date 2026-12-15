/**
 * Revision step 1b: the words of the Teacher's Terms and Privacy Notice and the
 * Student's privacy note. When a change must be read again, raise the version in
 * backend/src/content/privacyVersions.ts (TERMS_VERSION / PRIVACY_NOTE_VERSION):
 * Teachers then see "Before you start" again, Students the note again.
 * Basis: RA 10173 (Data Privacy Act of 2012) Sec. 3(b), 13(a), 16; NPC Circular 2023-04
 * (consent on record, plain words, layered notice); NPC Advisory 2024-03 (a child's own
 * notice, short, when it applies; no trusted character pushing a child to share more).
 * Keep every line true: Groq Zero Data Retention is NOT on (brief section 10).
 */
import { ClipboardCheck, Database, DoorOpen, Eye, FileX2, Sparkles, type LucideIcon } from 'lucide-react'

export type Tone = 'peach' | 'mint' | 'blue' | 'lavender' | 'pink' | 'yellow'

/** "Before you start": the short first layer (6 points). */
export const TERMS_POINTS: readonly { icon: LucideIcon; tone: Tone; title: string; text: string }[] = [
  {
    icon: Database,
    tone: 'peach',
    title: 'What KIDDEX keeps',
    text: 'Your name, email and lessons. For Students: School ID, PIN code (locked, nobody can read it), the name they type, their look, buddy and scores.',
  },
  {
    icon: Eye,
    tone: 'mint',
    title: 'Who sees Student data',
    text: 'You, for your own sections. Classmates see a name only if the Student shows it, and the Star Students board (you can hide it).',
  },
  {
    icon: DoorOpen,
    tone: 'blue',
    title: 'The Admin can open your classes',
    text: 'For up to 30 minutes, to help you. Every visit is logged, and you get a note the next time you log in.',
  },
  {
    icon: Sparkles,
    tone: 'lavender',
    title: 'Groq is the only AI',
    text: 'It reads your lesson file to draft questions. No Student data is sent to it. You check every question.',
  },
  {
    icon: ClipboardCheck,
    tone: 'pink',
    title: 'Your part',
    text: 'Collect each parent’s signed consent form before giving the login card. Keep login cards safe.',
  },
  {
    icon: FileX2,
    tone: 'yellow',
    title: 'Keep lesson files clean',
    text: 'No Student names, photos or grades in files you upload. Lesson files are sent to Groq.',
  },
]

/** "Read the full terms and privacy notice": the second layer. */
export const TERMS_FULL: readonly { heading: string; paragraphs: readonly string[] }[] = [
  {
    heading: '1. Who is responsible',
    paragraphs: [
      'KIDDEX is run by the KIDDEX research team with your school. The school’s KIDDEX Admin is your first contact for privacy questions.',
    ],
  },
  {
    heading: '2. What we collect',
    paragraphs: [
      'Teachers: name, email, password (hashed), lessons and the questions you approve.',
      'Students: School ID, PIN code (hashed), the character name they type, avatar look, buddy, game answers, scores, XP, stars and days played. No photos, no email, no address.',
    ],
  },
  {
    heading: '3. Why we use it',
    paragraphs: [
      'To run the games, adjust difficulty, show progress to you, and study whether KIDDEX helps learning (thesis research). Nothing is sold or used for ads.',
    ],
  },
  {
    heading: '4. Who can see it',
    paragraphs: [
      'You see your own sections. Classmates see a Student’s name only if the Student turns it on. The Star Students board shows the class’s top 10 by XP, and you can hide it.',
      'The Admin can open your classes in Admin mode for up to 30 minutes. Every visit and action is logged, and you are told at your next login.',
    ],
  },
  {
    heading: '5. The AI',
    paragraphs: [
      'Groq is the only AI service. It gets only the lesson file you upload (text and pictures) to draft questions. It never gets Student names, School IDs, answers or scores. Groq may keep requests for up to 30 days for abuse checks.',
    ],
  },
  {
    heading: '6. How long we keep it',
    paragraphs: ['Until the study ends, then it is deleted. You can delete a Student forever at any time from My Students.'],
  },
  {
    heading: '7. Rights (RA 10173, Sec. 16)',
    paragraphs: [
      'You, each Student and their parents can ask to see, correct or delete data, and can withdraw consent at any time, as easily as it was given.',
    ],
  },
  {
    heading: '8. Your part',
    paragraphs: [
      'Give each parent the consent form, and mark it as signed in My Students when it comes back. Keep login cards safe. Check every AI question before Students see it. Do not upload files with Student names, photos or grades.',
    ],
  },
]

/** The Student's note: 5 short rows (Grades 3 to 6). */
export const PRIVACY_ROWS: readonly { emoji: string; tone: Tone; lead: string; bold: string; rest: string }[] = [
  { emoji: '🔒', tone: 'peach', lead: 'Your ', bold: 'PIN code', rest: ' is a secret. Even your Teacher can’t see it.' },
  { emoji: '🍎', tone: 'mint', lead: 'Your ', bold: 'Teacher', rest: ' sees your name and scores, to help you learn.' },
  {
    emoji: '👀',
    tone: 'pink',
    lead: '',
    bold: 'Classmates',
    rest: ' see your name only if you turn it on. The Star Students board shows the top 10.',
  },
  {
    emoji: '🤖',
    tone: 'lavender',
    lead: 'You never talk to an ',
    bold: 'AI',
    rest: '. It only helps your Teacher make questions.',
  },
  { emoji: '🛡️', tone: 'blue', lead: 'A ', bold: 'school helper', rest: ' (the Admin) may look, to help your Teacher.' },
]
