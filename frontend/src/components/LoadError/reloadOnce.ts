/**
 * The app downloads some screens in pieces (the Lobby, the games, the Admin
 * page...). On a slow or dropped connection, or right after a new version was
 * deployed (the old pieces are gone), a piece can fail to download.
 *
 * Reloading the page fixes it almost every time, so we do that once, quietly.
 * If the reload was less than 20 seconds ago, we don't reload again (no
 * endless loop): the friendly "We got dizzy" screen shows instead.
 */
const KEY = 'kiddex-load-error-reload'
const WAIT_MS = 20_000

/** True for "a piece of the app didn't download" errors (each browser words it differently). */
export function isLoadError(error: unknown): boolean {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '')
  return /Importing a module script failed|Failed to fetch dynamically imported module|error loading dynamically imported module|Unable to preload CSS|Loading (CSS )?chunk|ChunkLoadError/i.test(
    text,
  )
}

/** Reloads the page, unless we already did in the last 20 seconds. Returns true if it is reloading. */
export function reloadOnce(): boolean {
  let last = 0
  try {
    last = Number(sessionStorage.getItem(KEY)) || 0
  } catch {
    // Private mode or blocked storage: just don't remember.
  }
  if (Date.now() - last < WAIT_MS) return false
  try {
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    // ignore
  }
  window.location.reload()
  return true
}

/** Try again: always reloads (the kid asked for it). */
export function reloadNow() {
  try {
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    // ignore
  }
  window.location.reload()
}
