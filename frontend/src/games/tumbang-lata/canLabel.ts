// The answer on a can's label: one text size for every can of the question,
// wrapped by whole words, never cut off. Pure functions: the text width comes
// from `measure` (the board measures with the real font; the default is a safe
// estimate for tests and before the font has loaded).

/** Measures `text` at `size` px: its width in px. */
export type Measure = (text: string, size: number) => number

/** A safe estimate: a letter of the display font is about this wide per px of size. */
export const estimate: Measure = (text, size) => [...text].length * size * 0.56

/** Line height, per px of text size. */
export const LINE_H = 1.05
export const MAX_LINES = 3

export interface LabelFit {
  size: number
  /** Each answer's lines, in the order given. */
  lines: string[][]
}

/** Splits a word that is wider than the label on its own into pieces that fit. */
function splitWord(word: string, width: number, size: number, measure: Measure): string[] {
  const pieces: string[] = []
  let piece = ''
  for (const ch of word) {
    if (piece && measure(piece + ch, size) > width) {
      pieces.push(piece)
      piece = ch
    } else piece += ch
  }
  if (piece) pieces.push(piece)
  return pieces
}

/** Words wrapped into lines at most `width` wide (a word too wide on its own is split). */
export function wrap(text: string, width: number, size: number, measure: Measure = estimate): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.trim().split(/\s+/)) {
    const parts = measure(word, size) > width ? splitWord(word, width, size, measure) : [word]
    for (const part of parts) {
      const joined = line ? `${line} ${part}` : part
      if (!line || measure(joined, size) <= width) line = joined
      else {
        lines.push(line)
        line = part
      }
    }
  }
  if (line) lines.push(line)
  return lines
}

/** Does every word fit on a line by itself (no word has to be split)? */
const wordsFit = (texts: readonly string[], width: number, size: number, measure: Measure) =>
  texts.every((t) => t.trim().split(/\s+/).every((w) => measure(w, size) <= width))

/**
 * The biggest size from `maxSize` down to `minSize` at which every answer fits a
 * label `width` wide and `height` tall in up to 3 lines, with no word split. If
 * none does, the biggest size (still at least `minSize`) with no word split, at
 * the fewest lines: the can grows taller (see labelHeight). The text is never
 * smaller than `minSize`.
 */
export function fitLabels(
  texts: readonly string[],
  width: number,
  height: number,
  maxSize: number,
  minSize: number,
  measure: Measure = estimate,
): LabelFit {
  const top = Math.max(Math.floor(maxSize), Math.ceil(minSize))
  const at = (size: number) => texts.map((t) => wrap(t, width, size, measure))
  const most = (lines: string[][]) => Math.max(...lines.map((l) => l.length))
  for (let size = top; size >= Math.ceil(minSize); size--) {
    const lines = at(size)
    if (most(lines) <= MAX_LINES && most(lines) * size * LINE_H <= height && wordsFit(texts, width, size, measure)) return { size, lines }
  }
  // Too long for 3 lines at the smallest size: whole words first, then the fewest lines.
  let best: LabelFit | null = null
  for (let size = top; size >= Math.ceil(minSize); size--) {
    if (!wordsFit(texts, width, size, measure)) continue
    const lines = at(size)
    if (!best || most(lines) < most(best.lines)) best = { size, lines }
    if (most(lines) <= MAX_LINES) break
  }
  const size = Math.ceil(minSize)
  return best ?? { size, lines: at(size) }
}

/** Does the fit keep every answer's words whole, in at most 3 lines and the given height? */
export const fitsWell = (fit: LabelFit, texts: readonly string[], height: number) =>
  fit.lines.every((lines, i) => lines.length <= MAX_LINES && lines.join(' ') === texts[i].trim().split(/\s+/).join(' ')) &&
  labelHeight(fit) <= height

/** The height the label's text needs. */
export const labelHeight = (fit: LabelFit) => Math.max(1, ...fit.lines.map((l) => l.length)) * fit.size * LINE_H
