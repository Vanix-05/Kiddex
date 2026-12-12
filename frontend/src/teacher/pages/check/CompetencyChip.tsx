import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronRight, Search, Target, TriangleAlert, X } from 'lucide-react'
import type { ServerCompetency } from '../../api/lessonsApi'
import styles from './Competency.module.css'

/** "Q2 · #11", or the guide's own code for English ("EN4LR-I-1"). */
const competencyLabel = (c: Pick<ServerCompetency, 'code' | 'quarter' | 'number'>) => c.code ?? `Q${c.quarter} · #${c.number}`

/** The guide writes competencies in lower case ("identify…"): show them as a sentence. */
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const QUARTERS = [1, 2, 3, 4]

interface ChipProps {
  /** The question's competency id, "none", or undefined. */
  id: string | undefined
  list: readonly ServerCompetency[] | undefined
  open: boolean
  questionNumber: number
  onToggle: () => void
}

/** The DepEd competency of one question, under its card: tap it to pick another (or "None of these"). */
export function CompetencyChip({ id, list, open, questionNumber, onToggle }: ChipProps) {
  const c = id && id !== 'none' ? list?.find((x) => x.id === id) : undefined
  const common = { type: 'button' as const, 'aria-expanded': open, onClick: onToggle }

  if (c) {
    return (
      <button {...common} className={styles.chip} aria-label={`DepEd competency of question ${questionNumber}: ${competencyLabel(c)}, ${c.text}. Tap to change.`}>
        <Target size={15} aria-hidden="true" className={styles.chipIcon} />
        <span className={styles.code}>{competencyLabel(c)}</span>
        <span className={styles.chipText}>{sentence(c.text)}</span>
        <ChevronDown size={16} aria-hidden="true" className={styles.chev} />
      </button>
    )
  }
  if (id === 'none') {
    return (
      <button {...common} className={`${styles.chip} ${styles.chipNone}`}>
        <Target size={15} aria-hidden="true" className={styles.chipIcon} />
        <span className={styles.chipText}>No DepEd competency fits</span>
        <ChevronDown size={16} aria-hidden="true" className={styles.chev} />
      </button>
    )
  }
  return (
    <button {...common} className={`${styles.chip} ${styles.chipMissing}`}>
      <TriangleAlert size={15} aria-hidden="true" />
      <span className={styles.chipText}>Pick a DepEd competency</span>
      <ChevronDown size={16} aria-hidden="true" className={styles.chev} />
    </button>
  )
}

interface PickerProps {
  subject: string
  grade: number
  list: readonly ServerCompetency[] | undefined
  loading: boolean
  failed: boolean
  selected: string | undefined
  /** The selected one is the AI's suggestion (not picked by the Teacher yet). */
  byAi: boolean
  onPick: (id: string) => void
  onClose: () => void
}

/** Opens under the card: search, the guide's quarters (folded), and "None of these". */
export function CompetencyPicker({ subject, grade, list, loading, failed, selected, byAi, onPick, onClose }: PickerProps) {
  const current = list?.find((c) => c.id === selected)
  const [search, setSearch] = useState('')
  const [openQuarters, setOpenQuarters] = useState<number[]>(() => [current?.quarter ?? 1])
  const words = search.trim().toLowerCase()

  const shown = useMemo(() => {
    if (!list) return []
    if (!words) return list
    return list.filter((c) => `${c.text} ${c.details} ${c.code ?? ''} #${c.number}`.toLowerCase().includes(words))
  }, [list, words])

  // Opening: the picked one shows in the middle of the list (not hidden below the fold).
  const listRef = useRef<HTMLDivElement>(null)
  const pickedRef = useRef<HTMLButtonElement>(null)
  const loaded = !!list
  useEffect(() => {
    // After the picker is laid out (the phone's smaller sizes too).
    const frame = requestAnimationFrame(() => {
      const box = listRef.current
      const item = pickedRef.current
      if (!box || !item) return
      // offsetTop (the list is position: relative), not screen positions: the phone book is scaled.
      box.scrollTop = item.offsetTop - box.clientHeight / 2 + item.offsetHeight / 2
    })
    return () => cancelAnimationFrame(frame)
  }, [loaded])

  const toggle = (q: number) => setOpenQuarters((qs) => (qs.includes(q) ? qs.filter((x) => x !== q) : [...qs, q]))

  return (
    <div className={styles.picker} role="group" aria-label="Pick a DepEd competency">
      <div className={styles.pHead}>
        <div>
          <p className={styles.pTitle}>DepEd competency</p>
          <p className={styles.pSub}>
            {subject} · Grade {grade} · from the MATATAG curriculum guide
          </p>
        </div>
        <button type="button" className={styles.pClose} aria-label="Close" onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <label className={styles.search}>
        <Search size={16} aria-hidden="true" />
        <input
          value={search}
          placeholder="Search, e.g. fractions"
          aria-label="Search the competencies"
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>

      <div ref={listRef} className={styles.list}>
        {loading && <p className={styles.note}>Loading the list…</p>}
        {failed && <p className={styles.note}>We could not load the list. Check your internet and try again.</p>}
        {list && words && shown.length === 0 && <p className={styles.note}>No competency has “{search.trim()}”.</p>}
        {list &&
          QUARTERS.map((quarter) => {
            const items = shown.filter((c) => c.quarter === quarter)
            if (!items.length) return null
            const open = !!words || openQuarters.includes(quarter)
            const aiHere = byAi && current?.quarter === quarter
            return (
              <div key={quarter}>
                <button type="button" className={open ? `${styles.qRow} ${styles.qRowOpen}` : styles.qRow} aria-expanded={open} onClick={() => toggle(quarter)}>
                  {open ? <ChevronDown size={17} aria-hidden="true" /> : <ChevronRight size={17} aria-hidden="true" />}
                  Quarter {quarter} <span className={styles.qCount}>{items.length}</span>
                  {aiHere && <span className={styles.qHint}>AI picked from here</span>}
                </button>
                {open && (
                  <ul className={styles.items}>
                    {items.map((c) => {
                      const on = c.id === selected
                      return (
                        <li key={c.id}>
                          <button
                            ref={on ? pickedRef : undefined}
                            type="button"
                            className={on ? `${styles.item} ${styles.itemOn}` : styles.item} aria-pressed={on} onClick={() => onPick(c.id)}>
                            <span className={styles.radio} aria-hidden="true">
                              {on && <Check size={13} strokeWidth={3.4} />}
                            </span>
                            <span className={c.code ? `${styles.num} ${styles.numCode}` : styles.num}>{c.code ?? `#${c.number}`}</span>
                            <span className={styles.itemText}>{sentence(c.text)}</span>
                            {on && byAi && <span className={styles.aiTag}>AI’s pick</span>}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            )
          })}
      </div>

      <div className={styles.pFoot}>
        <button type="button" className={selected === 'none' ? `${styles.none} ${styles.noneOn}` : styles.none} aria-pressed={selected === 'none'} onClick={() => onPick('none')}>
          None of these
        </button>
      </div>
    </div>
  )
}
