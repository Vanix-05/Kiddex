import type { WheelPrize } from './lobbyData'

/**
 * The Prize Wheel's 8 slices, clockwise from the top. The server picks the slice
 * (POST /api/student/wheel) and keeps the same list (backend/src/games/wheel.ts
 * WHEEL_STARS): keep the stars the same in both. 0 to 3 stars, one 0 slice.
 */
export const WHEEL_PRIZES: WheelPrize[] = [
  { icon: '⭐', stars: 1 },
  { icon: '⭐', stars: 2 },
  { icon: '🌟', stars: 3 },
  { icon: '⭐', stars: 1 },
  { icon: '⭐', stars: 2 },
  { icon: '🍃', stars: 0 },
  { icon: '⭐', stars: 1 },
  { icon: '🌟', stars: 3 },
]

/** "1 star", "3 stars". */
export const starsText = (n: number) => (n === 1 ? '1 star' : `${n} stars`)
