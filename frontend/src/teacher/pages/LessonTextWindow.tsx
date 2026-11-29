import { useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { errorMessage } from '../api/client'
import { lessonKeys, lessonsApi } from '../api/lessonsApi'
import { unitsText } from '../data/lessonMapping'
import { LessonTextBody } from './LessonTextBody'
import { useWindowFocus } from './useWindowFocus'
import styles from './LessonTextWindow.module.css'

/** Above this, the backend may send the AI only the first part of the lesson (Groq gets 2,500 words). */
const LONG_LESSON_WORDS = 2500

/**
 * "The text we read": a floating window over the blurred page with the lesson
 * text the backend read (GET /api/lessons/:id?withText=1), page by page or
 * slide by slide. ✕, "Looks good", Esc or a click on the blur closes it. Focus
 * stays inside while it is open and goes back to the link that opened it.
 */
export function LessonTextWindow({ lessonId, onClose }: { lessonId: string; onClose: () => void }) {
  const titleId = useId()
  const cardRef = useRef<HTMLDivElement>(null)
  const query = useQuery({ queryKey: lessonKeys.text(lessonId), queryFn: () => lessonsApi.get(lessonId, true) })
  const lesson = query.data
  useWindowFocus(cardRef, onClose)

  const facts = lesson
    ? `${lesson.fileName} · ${unitsText(lesson.unitCount, lesson.unitLabel, lesson.unitCountIsEstimate)} · ${lesson.wordCount.toLocaleString()} word${lesson.wordCount === 1 ? '' : 's'}. This is the text the AI makes questions from.`
    : ' '

  return createPortal(
    <div
      className={styles.veil}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div ref={cardRef} className={styles.card} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className={styles.head}>
          <div>
            <h2 id={titleId} className={styles.title}>
              The text we read
            </h2>
            <p className={styles.facts}>{facts}</p>
            {lesson && lesson.wordCount > LONG_LESSON_WORDS && (
              <p className={styles.longNote}>Long lesson: the AI may use only the first part (about 2,500 words).</p>
            )}
          </div>
          <button type="button" className={styles.close} onClick={onClose}>
            <X size={24} strokeWidth={2.6} aria-hidden="true" />
            <span className="visually-hidden">Close</span>
          </button>
        </div>

        <div className={styles.paper} tabIndex={0} aria-label="Lesson text">
          {query.isPending && <p className={styles.status}>Loading the text…</p>}
          {query.isError && (
            <p className={`${styles.status} ${styles.statusError}`} role="alert">
              {errorMessage(query.error)}
            </p>
          )}
          {lesson?.units && <LessonTextBody units={lesson.units} label={lesson.unitLabel} />}
        </div>

        <div className={styles.foot}>
          <p className={styles.footText}>
            Something missing? Words inside pictures and scanned pages can’t be read yet. Type them into your file and upload again.
          </p>
          <button type="button" className={styles.good} onClick={onClose}>
            Looks good
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
