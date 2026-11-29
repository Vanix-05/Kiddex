import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { Minus, Plus } from 'lucide-react'
import { ZOOM_MAX, ZOOM_MIN, zoomIn, zoomOut } from './lessonFile'
import styles from './LessonFileWindow.module.css'

/** At 100%, a page is this wide (or the box's width, if that is less). */
const PAGE_WIDTH = 620
/** Room around the pages inside the grey box. */
const SIDE_ROOM = 40
/** Pages this close to view are drawn; farther ones are cleared to save memory. */
const NEAR = '600px 0px'
/** Phones refuse very big canvases (iPhone: about 16.7 million pixels). */
const MAX_CANVAS_PIXELS = 16_000_000

/**
 * pdf.js is big: it loads only when a PDF is opened, in its own chunk, with its worker.
 * The legacy build: the modern one needs very new browsers (Uint8Array.toHex), which
 * many school phones don't have yet.
 */
async function loadPdfjs() {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  return pdfjs
}

interface LoadedPdf {
  pdf: PDFDocumentProxy
  /** Each page's size at 100% scale (PDF points). */
  sizes: { width: number; height: number }[]
}

/**
 * The PDF viewer: a bar ("Page 1 of 3", zoom − 100% +, then `download`) over the
 * pages, stacked as white sheets on a warm grey background that scrolls inside the
 * box. Each page is drawn to a canvas only when it comes near view, sharp on phones
 * (devicePixelRatio). No iframe (iPhones show only the first page in one).
 */
export function PdfViewer({ data, download, onBroken }: { data: ArrayBuffer; download: ReactNode; onBroken: ReactNode }) {
  const [loaded, setLoaded] = useState<LoadedPdf | null>(null)
  const [broken, setBroken] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [current, setCurrent] = useState(1)
  const [boxWidth, setBoxWidth] = useState(0)
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const pageEls = useRef<(HTMLDivElement | null)[]>([])
  /** Where the reader was (0 to 1) when the zoom changed, to stay on the same spot. */
  const keepAt = useRef<number | null>(null)

  // Open the document (a copy of the bytes: pdf.js takes over the array it is given).
  useEffect(() => {
    let stopped = false
    let task: PDFDocumentLoadingTask | null = null
    void (async () => {
      try {
        const pdfjs = await loadPdfjs()
        if (stopped) return
        task = pdfjs.getDocument({ data: new Uint8Array(data.slice(0)) })
        const pdf = await task.promise
        if (stopped) return
        const sizes: LoadedPdf['sizes'] = []
        for (let n = 1; n <= pdf.numPages; n++) {
          const { width, height } = (await pdf.getPage(n)).getViewport({ scale: 1 })
          sizes.push({ width, height })
        }
        if (!stopped) setLoaded({ pdf, sizes })
      } catch {
        if (!stopped) setBroken(true)
      }
    })()
    return () => {
      stopped = true
      void task?.destroy()
    }
  }, [data])

  // The box's width decides the 100% page width.
  useEffect(() => {
    if (!scroller) return
    const observer = new ResizeObserver(([entry]) => setBoxWidth(entry.contentRect.width))
    observer.observe(scroller)
    return () => observer.disconnect()
  }, [scroller])

  // After a zoom, scroll back to the same place in the document.
  useLayoutEffect(() => {
    const box = scrollRef.current
    if (!box || keepAt.current === null) return
    box.scrollTop = keepAt.current * box.scrollHeight
    keepAt.current = null
  }, [zoom])

  const fit = Math.max(200, Math.min(PAGE_WIDTH, boxWidth - SIDE_ROOM))
  const pageCount = loaded?.sizes.length ?? 0

  const changeZoom = (next: number) => {
    if (scroller) keepAt.current = scroller.scrollTop / Math.max(1, scroller.scrollHeight)
    setZoom(next)
  }

  // "Page X of N" follows the scroll: the last page whose top is above a third of the box.
  const onScroll = () => {
    if (!scroller) return
    const line = scroller.scrollTop + scroller.clientHeight / 3
    let page = 1
    pageEls.current.forEach((el, i) => {
      if (el && el.offsetTop <= line) page = i + 1
    })
    setCurrent(page)
  }

  return (
    <div className={styles.viewer}>
      <div className={styles.bar}>
        <span className={styles.barText} aria-live="polite">
          {pageCount ? (
            <>
              Page <strong>{Math.min(current, pageCount)}</strong> of {pageCount}
            </>
          ) : broken ? (
            'PDF'
          ) : (
            'Opening the PDF…'
          )}
        </span>
        <span className={styles.zoom} role="group" aria-label="Zoom">
          <button type="button" className={styles.zoomButton} disabled={!loaded || zoom <= ZOOM_MIN} onClick={() => changeZoom(zoomOut(zoom))}>
            <Minus size={18} strokeWidth={2.6} aria-hidden="true" />
            <span className="visually-hidden">Zoom out</span>
          </button>
          <span className={styles.zoomValue}>{Math.round(zoom * 100)}%</span>
          <button type="button" className={styles.zoomButton} disabled={!loaded || zoom >= ZOOM_MAX} onClick={() => changeZoom(zoomIn(zoom))}>
            <Plus size={18} strokeWidth={2.6} aria-hidden="true" />
            <span className="visually-hidden">Zoom in</span>
          </button>
        </span>
        {download}
      </div>
      <div
        ref={(el) => {
          scrollRef.current = el
          setScroller(el)
        }}
        className={styles.sheets} tabIndex={0} aria-label="PDF pages" onScroll={onScroll}>
        {broken ? (
          onBroken
        ) : !loaded ? (
          <p className={styles.status}>Opening the PDF…</p>
        ) : (
          <div className={styles.pageColumn}>
            {loaded.sizes.map((size, i) => {
              const width = Math.round(fit * zoom * (size.width / loaded.sizes[0].width))
              return (
                <PdfPage
                  key={i}
                  ref={(el) => {
                    pageEls.current[i] = el
                  }}
                  pdf={loaded.pdf}
                  number={i + 1}
                  width={width}
                  height={Math.round((width * size.height) / size.width)}
                  root={scroller}
                />
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

/** One white page sheet. Its canvas is drawn while it is near view, and cleared when far. */
function PdfPage({
  pdf,
  number,
  width,
  height,
  root,
  ref,
}: {
  pdf: PDFDocumentProxy
  number: number
  width: number
  height: number
  root: HTMLElement | null
  ref: (el: HTMLDivElement | null) => void
}) {
  const holder = useRef<HTMLDivElement | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [near, setNear] = useState(false)

  useEffect(() => {
    const el = holder.current
    if (!el || !root) return
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { root, rootMargin: NEAR })
    observer.observe(el)
    return () => observer.disconnect()
  }, [root])

  useEffect(() => {
    const el = canvas.current
    if (!el) return
    if (!near) {
      // Far away: free the memory (the sheet stays, white, at its size).
      el.width = 0
      el.height = 0
      return
    }
    let task: RenderTask | null = null
    let stopped = false
    void (async () => {
      try {
        const page = await pdf.getPage(number)
        if (stopped) return
        const base = page.getViewport({ scale: 1 })
        let scale = (width / base.width) * (window.devicePixelRatio || 1)
        const pixels = base.width * base.height * scale * scale
        if (pixels > MAX_CANVAS_PIXELS) scale *= Math.sqrt(MAX_CANVAS_PIXELS / pixels)
        const viewport = page.getViewport({ scale })
        // Draw on a spare canvas first, so the page never flashes white while zooming.
        const spare = document.createElement('canvas')
        spare.width = Math.floor(viewport.width)
        spare.height = Math.floor(viewport.height)
        task = page.render({ canvas: spare, viewport })
        await task.promise
        if (stopped) return
        el.width = spare.width
        el.height = spare.height
        el.getContext('2d')?.drawImage(spare, 0, 0)
        spare.width = 0
      } catch {
        // Cancelled (zoom or scroll changed): the next draw takes over.
      }
    })()
    return () => {
      stopped = true
      task?.cancel()
    }
  }, [near, pdf, number, width])

  return (
    <div
      ref={(el) => {
        holder.current = el
        ref(el)
      }}
      className={styles.pdfSheet}
      style={{ width, height }}
    >
      <canvas ref={canvas} className={styles.pdfCanvas} aria-label={`Page ${number}`} role="img" />
    </div>
  )
}
