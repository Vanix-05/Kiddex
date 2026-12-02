/**
 * The Student's character name, typed on the boat ticket at the end of the setup.
 * A nickname or their full name. Same rules as the backend
 * (backend/src/content/studentName.ts): change both sides together.
 * The unkind-word check lives on the server only (it answers NAME_NOT_KIND).
 */
export const MAX_NAME = 20
export const MIN_NAME = 2

/** While typing: only letters, spaces and . - ' get in; no space at the start, never two spaces; at most MAX_NAME. */
export const cleanTypedName = (text: string) =>
  text
    .replace(/[^\p{L} .'-]/gu, '')
    .replace(/^[ .'-]+/u, '')
    .replace(/ {2,}/g, ' ')
    .slice(0, MAX_NAME)

/** What gets saved: trimmed, single spaces. */
export const tidyName = (text: string) => text.normalize('NFC').trim().replace(/\s+/g, ' ')

const NAME_SHAPE = /^\p{L}(?:[\p{L} .'-]*[\p{L}.])?$/u

/** Ready to stamp: 2..MAX_NAME characters, starts with a letter, ends with a letter (or the "." of "Ma."). */
export const nameReady = (text: string) => {
  const name = tidyName(text)
  return name.length >= MIN_NAME && name.length <= MAX_NAME && NAME_SHAPE.test(name)
}
