/**
 * The launch screen (Ollie, logo and bar in index.html) shows right away,
 * before the app's code has downloaded. Once the app has drawn its first
 * screen, this fills the bar, then fades the launch screen out.
 */

/** Keep it up at least this long after the tap, so it doesn't just flash. */
const MIN_MS = 1000
/** Don't wait for the fonts longer than this. */
const FONT_WAIT_MS = 2500
const FILL_MS = 250
const FADE_MS = 400

export function hideLaunchScreen() {
  const el = document.getElementById('launch')
  if (!el) return

  const fontsReady = Promise.race([
    document.fonts?.ready ?? Promise.resolve(),
    new Promise((resolve) => window.setTimeout(resolve, FONT_WAIT_MS)),
  ])
  const minTime = new Promise((resolve) => window.setTimeout(resolve, Math.max(0, MIN_MS - performance.now())))

  void Promise.all([fontsReady, minTime]).then(() => {
    el.classList.add('launch-done')
    window.setTimeout(() => {
      el.classList.add('launch-hide')
      window.setTimeout(() => el.remove(), FADE_MS + 50)
    }, FILL_MS)
  })
}
