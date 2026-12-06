import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

/** Where a dragged card is now (screen pixels), for the card that follows the finger. */
export interface Drag {
  id: string
  x: number
  y: number
}

/** A finger or mouse that moves less than this is a tap, not a drag. */
const TAP_SLOP = 8

/**
 * Pick up a card by dragging it (finger or mouse) OR by tapping it and then
 * tapping where it goes. Drop targets are any elements with `data-drop="<id>"`.
 * - onTap(id): the card was tapped (select it).
 * - onDrop(id, target): the card was dropped on a target (null: on nothing).
 */
export function useDragPick({ onTap, onDrop }: { onTap: (id: string) => void; onDrop: (id: string, target: string | null) => void }) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const start = useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null)

  const bind = (id: string) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return
      e.currentTarget.setPointerCapture(e.pointerId)
      start.current = { id, x: e.clientX, y: e.clientY, moved: false }
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const s = start.current
      if (!s || s.id !== id) return
      if (!s.moved && Math.hypot(e.clientX - s.x, e.clientY - s.y) < TAP_SLOP) return
      s.moved = true
      setDrag({ id, x: e.clientX, y: e.clientY })
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const s = start.current
      start.current = null
      if (!s || s.id !== id) return
      setDrag(null)
      if (!s.moved) {
        onTap(id)
        return
      }
      const target = document
        .elementsFromPoint(e.clientX, e.clientY)
        .map((el) => (el as HTMLElement).dataset?.drop)
        .find((d): d is string => !!d)
      onDrop(id, target ?? null)
    },
    onPointerCancel: () => {
      start.current = null
      setDrag(null)
    },
    // Keyboard: Enter or Space picks the card (then Enter on a target puts it there).
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      e.preventDefault()
      onTap(id)
    },
  })

  return { drag, bind }
}
