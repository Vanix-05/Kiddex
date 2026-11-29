import type { LessonUnit, ServerUnitLabel } from '../api/lessonsApi'
import styles from './LessonTextWindow.module.css'

/**
 * The lesson text the backend read, page by page or slide by slide, with a
 * "PAGE 1 ———" divider before each. Shared by "The text we read" (upload) and
 * the lesson file window's "Text we read" tab. A Word file is one unit.
 */
export function LessonTextBody({ units, label }: { units: LessonUnit[]; label: ServerUnitLabel }) {
  return (
    <>
      {units.map((unit) => (
        <UnitText key={unit.number} unit={unit} label={label} />
      ))}
    </>
  )
}

/** One page or slide: a "PAGE 1" divider, then its text (or a "No text" tag). */
function UnitText({ unit, label }: { unit: LessonUnit; label: ServerUnitLabel }) {
  return (
    <section className={styles.unit}>
      <h3 className={styles.divider}>
        <span>
          {label} {unit.number}
        </span>
      </h3>
      {unit.text.trim() === '' ? (
        <span className={styles.noText}>No text on this {label}</span>
      ) : (
        unit.text.split(/\n{2,}/).map((block, i) => <TextBlock key={i} text={block} />)
      )}
    </section>
  )
}

/**
 * A paragraph as it was read. Table rows ("cell | cell") show in a small grey
 * box; a short single line without an end mark looks like a heading.
 */
function TextBlock({ text }: { text: string }) {
  const lines = text.split('\n').filter((l) => l.trim() !== '')
  if (lines.length === 0) return null
  if (lines.every((l) => l.includes(' | '))) return <pre className={styles.table}>{lines.join('\n')}</pre>
  if (lines.length === 1 && lines[0].length <= 70 && !/[.?!:;,]$/.test(lines[0])) {
    return <p className={styles.heading}>{lines[0]}</p>
  }
  return <p className={styles.para}>{lines.join('\n')}</p>
}
