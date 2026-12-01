import { useEffect, useState } from 'react'
import { useRouteError } from 'react-router-dom'
import ollieUrl from '../../assets/characters/web/ollie-large.webp'
import foxUrl from '../../assets/companions/web/pet_fox.webp'
import cloudUrl from '../../assets/scene/cloud.svg'
import sunUrl from '../../assets/scene/sun.svg'
import { paths } from '../../routes/paths'
import { isLoadError, reloadNow, reloadOnce } from './reloadOnce'
import styles from './LoadErrorScreen.module.css'

/**
 * Shown instead of React Router's developer error page, on every page.
 *
 * A piece of the app that didn't download (slow internet, or a new version
 * just went live): the page quietly reloads once first. If that already
 * happened, or it's another kind of error, the kid sees Ollie and Mochi
 * dizzy, with Try again (reload) and Back to start (the Welcome page).
 */
export function LoadErrorScreen() {
  const error = useRouteError()
  const slowInternet = isLoadError(error)
  // Decided once: reload quietly the first time a piece fails to download.
  const [reloading] = useState(() => slowInternet && reloadOnce())

  useEffect(() => {
    if (import.meta.env.DEV) console.error(error)
  }, [error])

  if (reloading) {
    return (
      <p className={styles.reloading} role="status">
        Loading…
      </p>
    )
  }

  return (
    <main className={styles.page}>
      <img className={styles.sun} src={sunUrl} alt="" />
      <img className={`${styles.cloud} ${styles.cloudA}`} src={cloudUrl} alt="" />
      <img className={`${styles.cloud} ${styles.cloudB}`} src={cloudUrl} alt="" />
      <div className={styles.sea} />

      <section className={styles.card} aria-labelledby="load-error-title">
        <DizzyFriends />
        <div className={styles.text}>
          <span className={styles.pill}>{slowInternet ? 'Mabagal ang internet' : 'May nagkaproblema'}</span>
          <h1 id="load-error-title" className={styles.title}>
            Whoa… we got dizzy!
          </h1>
          <p className={styles.body}>
            {slowInternet
              ? 'Part of KIDDEX got stuck on the way. Mochi and Ollie are ready to try again!'
              : 'Something got mixed up. Mochi and Ollie are ready to try again!'}
          </p>
          <div className={styles.actions}>
            <button type="button" className={styles.tryAgain} onClick={reloadNow}>
              <span aria-hidden="true">↻</span> Try again
            </button>
            {/* A plain link (not the router): a full fresh load of the Welcome page. */}
            <a className={styles.back} href={paths.welcome}>
              Back to start
            </a>
          </div>
          <p className={styles.hint}>Still stuck? Move closer to the Wi‑Fi, or ask your Teacher.</p>
          {import.meta.env.DEV && <pre className={styles.dev}>{String((error as Error)?.message ?? error)}</pre>}
        </div>
      </section>
    </main>
  )
}

/**
 * Ollie and Mochi with swirly dizzy eyes, stars around Ollie's head, and a
 * slow snail with a one-bar Wi-Fi antenna. Drawn over the normal pictures:
 * the eyes are covered and swirls drawn on top. Mochi is the fox picture
 * turned pink with a filter. Stars turn and the snail inches along (CSS).
 */
function DizzyFriends() {
  return (
    <svg className={styles.art} viewBox="0 0 1000 1070" aria-hidden="true" focusable="false">
      <defs>
        <path
          id="le-spiral"
          d="M0 0 m-4 0 a4 4 0 1 1 8 0 a10 10 0 1 1 -18 2 a18 18 0 1 1 30 -6 a28 28 0 1 1 -38 22 a38 38 0 1 1 52 -28"
          className={styles.spiral}
        />
        <path id="le-star" d="M0-22 L6-7 L22-7 L9 3 L14 19 L0 9 L-14 19 L-9 3 L-22-7 L-6-7Z" className={styles.star} />
      </defs>
      <ellipse cx="500" cy="1010" rx="440" ry="36" className={styles.shadow} />

      {/* Ollie, leaning, dizzy */}
      <g className={styles.ollie}>
        <g transform="translate(40 140) rotate(-7 250 450)">
          <image href={ollieUrl} width="507" height="710" />
          <circle cx="180" cy="236" r="44" className={styles.ollieEye} />
          <circle cx="355" cy="236" r="44" className={styles.ollieEye} />
          <use href="#le-spiral" transform="translate(180 236) scale(.8)" />
          <use href="#le-spiral" transform="translate(355 236) scale(.8) rotate(160)" />
          <path d="M253 290 q14 22 28 0" className={styles.tongue} />
        </g>
      </g>

      {/* Stars around Ollie's head */}
      <ellipse cx="300" cy="150" rx="230" ry="46" className={styles.orbit} />
      <g className={styles.stars}>
        <use href="#le-star" transform="translate(92 160) rotate(-12)" />
        <use href="#le-star" transform="translate(300 106) scale(.8)" />
        <use href="#le-star" transform="translate(512 166) scale(1.1) rotate(10)" />
      </g>

      {/* Mochi, leaning the other way, tongue out, a sweat drop */}
      <g className={styles.mochi}>
        <g transform="translate(560 330) rotate(9 180 400)">
          <image href={foxUrl} x="-189" y="-16" width="760" height="760" className={styles.pink} />
          <ellipse cx="115" cy="250" rx="30" ry="50" className={styles.mochiEye} />
          <ellipse cx="266" cy="250" rx="30" ry="50" className={styles.mochiEye} />
          <circle cx="115" cy="290" r="16" className={styles.mochiEye} />
          <circle cx="266" cy="290" r="16" className={styles.mochiEye} />
          <use href="#le-spiral" transform="translate(115 255) scale(.72) rotate(30)" />
          <use href="#le-spiral" transform="translate(266 255) scale(.72) rotate(200)" />
          <path d="M180 326 q10 26 22 0z" className={styles.tongue} />
          <path d="M330 150 q-14 24 0 32 q14 -8 0 -32z" className={styles.sweat} />
        </g>
      </g>

      {/* The slow internet snail */}
      <g transform="translate(70 905) scale(.55)">
        <g className={styles.snail}>
          <path d="M0 150 q0 -40 50 -40 l230 0 q40 0 40 40 z" className={styles.snailBody} />
          <path d="M250 115 q10 -60 40 -80 M268 112 q20 -40 60 -55" className={styles.line} />
          <circle cx="290" cy="35" r="11" className={styles.dot} />
          <circle cx="328" cy="57" r="11" className={styles.dot} />
          <path d="M268 132 q14 10 26 0" className={styles.smile} />
          <circle cx="130" cy="70" r="82" className={styles.shell} />
          <path
            d="M130 70 m0 -10 a12 12 0 1 1 -2 24 a26 26 0 1 1 30 -30 a42 42 0 1 1 -52 46"
            className={styles.shellSwirl}
          />
          <line x1="130" y1="-12" x2="130" y2="-70" className={styles.line} />
          <circle cx="130" cy="-78" r="11" className={styles.wifiOn} />
          <path d="M104 -96 q26 -24 52 0" className={styles.wifiBar} />
          <path d="M86 -116 q44 -40 88 0" className={styles.wifiOff} />
          <path d="M68 -136 q62 -56 124 0" className={styles.wifiOff} />
        </g>
      </g>
    </svg>
  )
}
