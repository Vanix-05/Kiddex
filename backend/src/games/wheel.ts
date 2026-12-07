// The Lobby's Prize Wheel (rule-based, not AI). Pure: no database.
// One spin per Philippine day, and only once that day's mission is complete
// (src/games/mission.ts). The server picks the slice, never the browser.
// The 8 slices, clockwise from the top. The frontend draws the same list
// (frontend/src/screens/Lobby/prizeWheel.ts): keep them the same.
export const WHEEL_STARS = [1, 2, 3, 1, 2, 0, 1, 3] as const;

/** Today's spin, if the Student already spun on this Philippine day. */
export function spinToday(
  s: { wheelDay: string | null; wheelSlice: number | null },
  today: string,
): number | null {
  return s.wheelDay === today && s.wheelSlice != null && s.wheelSlice >= 0 && s.wheelSlice < WHEEL_STARS.length
    ? s.wheelSlice
    : null;
}

/** Why a spin isn't allowed now, or null when it is. */
export function wheelLock(missionState: "open" | "complete" | null, spun: number | null): "WHEEL_LOCKED" | null {
  if (spun != null) return null; // already spun today: the same spin is answered again
  return missionState === "complete" ? null : "WHEEL_LOCKED";
}
