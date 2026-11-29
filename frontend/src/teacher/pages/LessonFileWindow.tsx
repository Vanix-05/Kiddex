import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import DOMPurify from 'dompurify'
import { AlignLeft, Download, FileText, FileX, Lock, RotateCcw, X } from 'lucide-react'
import { errorMessage } from '../api/client'
import { lessonKeys, lessonsApi, type ServerLesson } from '../api/lessonsApi'
import { lessonTitle } from '../data/lessonMapping'
import { Btn, FileBadge } from '../planner/ui'
import { fileFacts, originalView, startTab, type FileTab, type OriginalView } from './lessonFile'
import { LessonTextBody } from './LessonTextBody'
import { PdfViewer } from './PdfViewer'
import { useWindowFocus } from './useWindowFocus'
import text from './LessonTextWindow.module.css'
import styles from './LessonFileWindow.module.css'

// A Word file's links open in a new tab, never in place of KIDDEX.
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A' && node.hasAttribute('href')) {
    node.setAttribute('target', '_blank')
    node.setAttribute('rel', 'noopener noreferrer')
  }
})

/** The file's bytes and the Word page live only in memory, and only while the window is open. */
const MEMORY_ONLY = { gcTime: 0, staleTime: Infinity, retry: false, refetchOnWindowFocus: false } as const

const FOOT: Record<FileTab, string> = {
  file: 'Only you can see this file. Students never see it.',
  text: 'This is the text the AI made questions from. Pictures can’t be read yet.',
}

/**
 * "Open lesson file": the lesson's original file (PDF viewer, Word page, or a
 * PowerPoint download) and the Text we read, in two tabs. Opens on Original file
 * when the file was kept, else on Text we read. Works like the other windows: focus
 * starts on the active tab, Esc and ✕ close it, Tab stays inside, and focus goes
 * back to the button that opened it. Only the owner Teacher can get the file.
 */
export function LessonFileWindow({ lessonId, title, onClose }: { lessonId: string; title?: string; onClose: () => void }) {
  const ids = useId()
  const cardRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<Record<FileTab, HTMLButtonElement | null>>({ file: null, text: null })
  const query = useQuery({ queryKey: lessonKeys.text(lessonId), queryFn: () => lessonsApi.get(lessonId, true) })
  const lesson = query.data
  const state = lesson?.file?.state ?? 'old'

  const [chosen, setChosen] = useState<FileTab | null>(null)
  const tab: FileTab = chosen ?? (lesson ? startTab(state) : 'file')
  useWindowFocus(cardRef, onClose, () => tabRefs.current[tab])

  // When the lesson arrives and it opens on Text we read, focus follows the active tab.
  const opensOn = lesson ? startTab(state) : null
  useEffect(() => {
    if (!opensOn) return
    const active = document.activeElement
    if (active === tabRefs.current.file || active === tabRefs.current.text || active === cardRef.current) {
      tabRefs.current[opensOn]?.focus({ preventScroll: true })
    }
  }, [opensOn])

  const pick = (next: FileTab, focus = false) => {
    setChosen(next)
    if (focus) tabRefs.current[next]?.focus()
  }

  // Arrow keys, Home and End move between the two tabs.
  const onTabKey = (e: KeyboardEvent) => {
    const next: FileTab | null =
      e.key === 'ArrowLeft' || e.key === 'ArrowRight' ? (tab === 'file' ? 'text' : 'file') : e.key === 'Home' ? 'file' : e.key === 'End' ? 'text' : null
    if (!next) return
    e.preventDefault()
    pick(next, true)
  }

  const shownTitle = lesson ? lessonTitle(lesson.topic, lesson.fileName) : (title ?? 'Lesson file')
  const tabId = (t: FileTab) => `${ids}-tab-${t}`

  return createPortal(
    <div
      className={`${text.veil} ${styles.veil}`}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={cardRef}
        className={`${text.card} ${styles.card}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${ids}-title`}
        tabIndex={-1}
      >
        <div className={`${text.head} ${styles.head}`}>
          <div className={styles.headText}>
            <h2 id={`${ids}-title`} className={`${text.title} ${styles.title}`}>
              {shownTitle}
            </h2>
            <p className={`${text.facts} ${styles.facts}`}>{lesson ? fileFacts(lesson) : ' '}</p>
          </div>
          <div className={styles.tabs} role="tablist" aria-label="Show" onKeyDown={onTabKey}>
            {(['file', 'text'] as const).map((t) => (
              <button
                key={t}
                ref={(el) => {
                  tabRefs.current[t] = el
                }}
                type="button"
                role="tab"
                id={tabId(t)}
                aria-selected={tab === t}
                aria-controls={`${ids}-panel`}
                tabIndex={tab === t ? 0 : -1}
                className={tab === t ? `${styles.tab} ${styles.tabOn}` : styles.tab}
                onClick={() => pick(t)}
              >
                {t === 'file' ? <FileText size={20} aria-hidden="true" /> : <AlignLeft size={20} aria-hidden="true" />}
                {t === 'file' ? 'Original file' : 'Text we read'}
              </button>
            ))}
          </div>
          <button type="button" className={`${text.close} ${styles.close}`} onClick={onClose}>
            <X size={24} strokeWidth={2.6} aria-hidden="true" />
            <span className="visually-hidden">Close</span>
          </button>
        </div>

        <div id={`${ids}-panel`} role="tabpanel" aria-labelledby={tabId(tab)} className={styles.panel}>
          {!lesson ? (
            <div className={styles.empty}>
              {query.isError ? (
                <Problem message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
              ) : (
                <p className={styles.status}>Loading the lesson…</p>
              )}
            </div>
          ) : tab === 'text' ? (
            <div className={`${text.paper} ${styles.textPaper}`} tabIndex={0} aria-label="Lesson text">
              {lesson.units ? <LessonTextBody units={lesson.units} label={lesson.unitLabel} /> : <p className={text.status}>No text was read.</p>}
            </div>
          ) : (
            <OriginalFile lesson={lesson} view={originalView(lesson.fileType, state)} onShowText={() => pick('text', true)} />
          )}
        </div>

        <div className={`${text.foot} ${styles.foot}`}>
          <p className={`${text.footText} ${styles.footText}`}>
            <Lock size={18} aria-hidden="true" />
            {FOOT[tab]}
          </p>
          <button type="button" className={text.good} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** The server's message and Try again. */
function Problem({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className={styles.problem} role="alert">
      <p className={styles.problemText}>{message}</p>
      <Btn className={styles.emptyButton} icon={<RotateCcw size={18} aria-hidden="true" />} onClick={onRetry}>
        Try again
      </Btn>
    </div>
  )
}

/** The "Original file" tab, by file type and whether the file was kept. */
function OriginalFile({ lesson, view, onShowText }: { lesson: ServerLesson; view: OriginalView; onShowText: () => void }) {
  const download = useDownload(lesson.id, lesson.fileName)
  const downloadPill = (
    <button type="button" className={styles.download} disabled={download.busy} onClick={download.start}>
      <Download size={18} strokeWidth={2.4} aria-hidden="true" />
      {download.busy ? 'Downloading…' : 'Download'}
    </button>
  )
  const downloadProblem = download.error && <Problem message={download.error} onRetry={download.start} />

  if (view === 'pdf') return <PdfFile lessonId={lesson.id} download={downloadPill} downloadProblem={downloadProblem} />
  if (view === 'word') return <WordFile lessonId={lesson.id} download={downloadPill} downloadProblem={downloadProblem} />

  if (view === 'ppt') {
    return (
      <div className={styles.empty}>
        <FileBadge type="PPT" className={styles.bigBadge} />
        <h3 className={styles.emptyTitle}>PowerPoint can’t be shown inside KIDDEX</h3>
        <p className={styles.emptyText}>
          Download it to open it in PowerPoint or Google Slides. The Text we read shows every slide’s words.
        </p>
        <div className={styles.emptyButtons}>
          <Btn
            variant="primary"
            className={styles.emptyButton}
            icon={<Download size={20} aria-hidden="true" />}
            disabled={download.busy}
            onClick={download.start}
          >
            {download.busy ? 'Downloading…' : 'Download'}
          </Btn>
          <Btn className={styles.emptyButton} icon={<AlignLeft size={20} aria-hidden="true" />} onClick={onShowText}>
            Text we read
          </Btn>
        </div>
        {downloadProblem}
      </div>
    )
  }

  return (
    <div className={styles.empty}>
      <span className={styles.noFileIcon} aria-hidden="true">
        <FileX size={34} strokeWidth={2.2} />
      </span>
      <h3 className={styles.emptyTitle}>The original file wasn’t saved</h3>
      <p className={styles.emptyText}>
        {view === 'old'
          ? 'This lesson was uploaded before KIDDEX kept lesson files. You can still see the Text we read, or upload the file again to keep it here.'
          : 'KIDDEX couldn’t keep this file when you uploaded it, because its file space was full or busy. You can still see the Text we read, or upload the file again later.'}
      </p>
      <div className={styles.emptyButtons}>
        <Btn className={styles.emptyButton} icon={<AlignLeft size={20} aria-hidden="true" />} onClick={onShowText}>
          See the Text we read
        </Btn>
      </div>
    </div>
  )
}

/** A kept PDF: its bytes (with the login token, memory only), shown by the PDF viewer. */
function PdfFile({ lessonId, download, downloadProblem }: { lessonId: string; download: ReactNode; downloadProblem: ReactNode }) {
  const bytes = useQuery({
    queryKey: lessonKeys.file(lessonId),
    queryFn: ({ signal }) => lessonsApi.file(lessonId, signal).then((blob) => blob.arrayBuffer()),
    ...MEMORY_ONLY,
  })

  if (!bytes.data) {
    return (
      <div className={styles.viewer}>
        <div className={styles.bar}>
          <span className={styles.barText}>{bytes.isError ? 'PDF' : 'Opening the PDF…'}</span>
          {download}
        </div>
        <div className={styles.sheets}>
          {bytes.isError ? (
            <Problem message={errorMessage(bytes.error)} onRetry={() => void bytes.refetch()} />
          ) : (
            <p className={styles.status}>Opening the PDF…</p>
          )}
          {downloadProblem}
        </div>
      </div>
    )
  }
  return (
    <>
      <PdfViewer
        key={bytes.dataUpdatedAt}
        data={bytes.data}
        download={download}
        onBroken={<Problem message="We couldn’t show this PDF here. Use Download to open it." onRetry={() => void bytes.refetch()} />}
      />
      {downloadProblem && <div className={styles.under}>{downloadProblem}</div>}
    </>
  )
}

/** A kept Word file, shown as one page (the server's HTML, cleaned again here). */
function WordFile({ lessonId, download, downloadProblem }: { lessonId: string; download: ReactNode; downloadProblem: ReactNode }) {
  const page = useQuery({ queryKey: lessonKeys.filePage(lessonId), queryFn: () => lessonsApi.filePage(lessonId), ...MEMORY_ONLY })
  const html = useMemo(
    () => (page.data ? DOMPurify.sanitize(page.data.html, { USE_PROFILES: { html: true }, FORBID_TAGS: ['style', 'form'] }) : ''),
    [page.data],
  )

  return (
    <div className={styles.viewer}>
      <div className={styles.bar}>
        <span className={styles.barText}>Word file · shown as a page</span>
        {download}
      </div>
      <div className={styles.sheets} tabIndex={0} aria-label="Word file">
        {downloadProblem}
        {page.isPending ? (
          <p className={styles.status}>Opening the Word file…</p>
        ) : page.isError ? (
          <Problem message={errorMessage(page.error)} onRetry={() => void page.refetch()} />
        ) : (
          <div className={styles.wordSheet} dangerouslySetInnerHTML={{ __html: html }} />
        )}
      </div>
    </div>
  )
}

/**
 * Download: gets the file with the login token, then saves it under the lesson's
 * file name through an object URL, which is revoked right after.
 */
function useDownload(lessonId: string, fileName: string) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const start = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const blob = await lessonsApi.file(lessonId)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = fileName
      link.rel = 'noopener'
      document.body.append(link)
      link.click()
      link.remove()
      // Give the browser a moment to start the save before the URL goes away.
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      setError(errorMessage(err))
    }
    setBusy(false)
  }, [lessonId, fileName])
  return { busy, error, start: () => void start() }
}

export default LessonFileWindow
