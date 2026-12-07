/** W A S D and the arrow keys: a direction on the screen. Shared by the Classroom Lobby and My Room. */
export const WALK_KEYS: Record<string, readonly [number, number]> = {
  w: [0, -1],
  arrowup: [0, -1],
  s: [0, 1],
  arrowdown: [0, 1],
  a: [-1, 0],
  arrowleft: [-1, 0],
  d: [1, 0],
  arrowright: [1, 0],
}
export const isWalkKey = (key: string) => key.toLowerCase() in WALK_KEYS
