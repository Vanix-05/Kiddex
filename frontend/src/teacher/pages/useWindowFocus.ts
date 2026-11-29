import { useEffect, useRef, type RefObject } from 'react'

/** Everything in a window that can take keyboard focus (for the focus trap). */
const FOCUSABLE = 'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'

/**
 * How the floating lesson windows behave with the keyboard: focus moves into the
 * window (onto `first()` if given, else the window itself), Esc closes it, Tab stays
 * inside, and focus goes back to whatever opened it when it closes.
 */
export function useWindowFocus(cardRef: RefObject<HTMLElement | null>, onClose: () => void, first?: () => HTMLElement | null) {
  const firstRef = useRef(first)
  useEffect(() => {
    firstRef.current = first
  })

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const target = firstRef.current?.() ?? cardRef.current
    target?.focus({ preventScroll: true })
    return () => {
      if (before?.isConnected) before.focus({ preventScroll: true })
    }
  }, [cardRef])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
        return
      }
      const card = cardRef.current
      if (e.key !== 'Tab' || !card) return
      const items = [...card.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement)
      if (items.length === 0) return
      const firstItem = items[0]
      const last = items[items.length - 1]
      const inside = card.contains(document.activeElement)
      if (e.shiftKey && (document.activeElement === firstItem || !inside || document.activeElement === card)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault()
        firstItem.focus()
      }
    }
    // Capture: the window answers Esc before anything under it.
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [cardRef, onClose])
}
