import type { Student } from '../data/types'

/** The most a Teacher types in My Students' search box. */
export const SEARCH_MAX = 20

/** Keeps what the search box can match: letters, digits, spaces and - . ' */
export const cleanSearch = (text: string) => text.replace(/[^\p{L}\d .'-]/gu, '').slice(0, SEARCH_MAX)

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

/**
 * My Students' search: digits match any part of the School ID (dash or not);
 * letters match any part of the Student's name (any case, ñ = n). Empty: everyone.
 */
export function searchMatches(s: Pick<Student, 'schoolId' | 'name'>, search: string): boolean {
  const typed = plain(search)
  if (!typed) return true
  if (/\p{L}/u.test(typed)) return !!s.name && plain(s.name).includes(typed)
  const digits = typed.replace(/\D/g, '')
  return !digits || s.schoolId.replace(/\D/g, '').includes(digits)
}
