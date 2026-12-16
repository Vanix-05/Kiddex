import { useEffect, useState, useSyncExternalStore } from 'react'
import { PHONE_SIDEWAYS_QUERY } from '../hooks/usePhoneSideways'
import { useLobbySettings } from '../screens/Lobby/useLobbySettings'
import { onViewportChange } from '../hooks/viewportChange'

/**
 * The stage (top bar, board, strip, the buddy and the kid) is drawn at a fixed
 * design size and scaled as one group to fit the window, like the Teacher
 * planner. Short windows (under 600px tall, e.g. phones in landscape) use a
 * smaller design: no speech bubbles, the buddy and the kid small in the
 * corner, so the board can be bigger. The Buddy Help button stays.
 * Tap targets use max(N, 44px / --s) so they stay 44px or more on screen.
 */
export const DESIGN = {
  normal: { w: 1440, h: 900 },
  // Close to a phone held sideways (844x390 scales by ~0.93), so 48px
  // buttons and cards stay at least 44px on screen.
  short: { w: 900, h: 420 },
} as const

/**
 * Where the board and the strip sit, in design px. On short windows the board
 * takes most of the width; the strip is a card on its right, above the Buddy
 * Help button and the buddy and kid.
 */
export const SLOTS = {
  normal: {
    board: { x: 322, y: 118, w: 796, h: 544 },
    tall: { x: 322, y: 100, w: 796, h: 606 },
    strip: { x: 322, y: 692, w: 796, h: 130 },
  },
  short: {
    board: { x: 12, y: 62, w: 604, h: 350 },
    tall: { x: 12, y: 62, w: 604, h: 350 },
    strip: { x: 628, y: 62, w: 260, h: 178 },
  },
} as const

/** A place on the stage, in design px. */
export interface Slot {
  x: number
  y: number
  w: number
  h: number
}

/** The widest the normal design gets (wide laptop windows), so things never spread too far apart. */
export const MAX_DESIGN_W = 2100

export interface Slots {
  board: Slot
  tall: Slot
  strip: Slot
  /**
   * Fill: the game takes the whole stage right of the buddy column (the kid
   * leaves its spot), and the feedback card moves to the top of the buddy
   * column. On short windows it is the tall board (already most of the screen).
   */
  fill: Slot
  fillStrip: Slot
}

/**
 * The slots for this stage. A wide window makes the normal design wider (see
 * fit): the board and the strip stay centered, the fill slot takes the extra
 * width. A sideways phone narrower than the short design (e.g. 667x375) gets a
 * taller design: the board grows down by the extra height, so its cards can
 * stay 44px on screen.
 */
export function slotsFor(stage: StageFit): Slots {
  if (!stage.short) {
    const shift = Math.round((stage.w - DESIGN.normal.w) / 2)
    const move = (s: Slot) => ({ ...s, x: s.x + shift })
    const { board, tall, strip } = SLOTS.normal
    return {
      board: move(board),
      tall: move(tall),
      strip: move(strip),
      fill: { x: 322, y: 100, w: stage.w - 322 - 24, h: DESIGN.normal.h - 100 - 20 },
      fillStrip: { x: 18, y: 100, w: 290, h: 300 },
    }
  }
  const extra = Math.max(0, stage.h - DESIGN.short.h)
  const { board, tall, strip } = SLOTS.short
  const grown = { board: { ...board, h: board.h + extra }, tall: { ...tall, h: tall.h + extra }, strip }
  return { ...grown, fill: grown.tall, fillStrip: strip }
}

export interface StageFit {
  short: boolean
  scale: number
  left: number
  top: number
  w: number
  h: number
}

function fit(): StageFit {
  const w = window.innerWidth
  const h = window.innerHeight
  const short = h < 600
  const design = short ? DESIGN.short : DESIGN.normal
  // A sideways phone narrower than the short design's shape (e.g. 667x375)
  // would leave empty bands above and below: the design gets as tall as the
  // screen's shape instead, and the board takes the extra height (slotsFor).
  const tall = short && window.matchMedia(PHONE_SIDEWAYS_QUERY).matches
  const designH = tall ? Math.max(design.h, Math.round((design.w * h) / w)) : design.h
  // A laptop window wider than the design's shape (a browser with its toolbars) would leave empty
  // bands left and right: the design gets as wide as the window's shape instead (up to MAX_DESIGN_W).
  const designW = short ? design.w : Math.min(MAX_DESIGN_W, Math.max(design.w, Math.round((design.h * w) / h)))
  const scale = Math.min(w / designW, h / designH)
  return { short, scale, left: (w - designW * scale) / 2, top: (h - designH * scale) / 2, w: designW, h: designH }
}

export function useStageFit() {
  const [stage, setStage] = useState(fit)
  useEffect(() => {
    return onViewportChange(() => setStage(fit()))
  }, [])
  return stage
}

const query = '(prefers-reduced-motion: reduce)'
const subscribe = (onChange: () => void) => {
  const mq = window.matchMedia(query)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

/** Less motion: the OS setting, or the Lobby's Moving effects = Less. No confetti, jumps or shakes. */
export function useCalmMotion() {
  const [settings] = useLobbySettings()
  const os = useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
  return os || settings.motion === 'less'
}
