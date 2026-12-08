/**
 * Tumbang Lata's street, drawn at 1440x900 and filling the window (cropped,
 * never stretched). Kept minimal on purpose: a soft sky, a pale sun, two soft
 * hills with no outlines, one pale string of flags and plain ground. No
 * houses, trees or other props, so the cans and answers stand out.
 */
const c = (name: string) => `var(--color-${name})`

const FLAGS = ['lata-flag1', 'lata-flag2', 'lata-flag3', 'lata-flag4', 'lata-flag5']

export function LataScene() {
  return (
    <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="lata-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c('lata-sky-top')} />
          <stop offset="1" stopColor={c('lata-sky-low')} />
        </linearGradient>
      </defs>
      <rect width="1440" height="900" fill="url(#lata-sky)" />
      <circle cx="1170" cy="330" r="64" fill={c('lata-sun')} />
      {/* Two soft hills, no outlines */}
      <path d="M0 560 Q300 470 640 540 T1440 520 V680 H0 Z" fill={c('lata-hill-far')} />
      <path d="M0 610 Q420 560 820 600 T1440 590 V680 H0 Z" fill={c('lata-hill-near')} />
      {/* One pale string of flags */}
      <path d="M-20 110 Q720 190 1460 110" stroke={c('lata-string')} strokeWidth="2.5" fill="none" />
      {Array.from({ length: 13 }, (_, i) => {
        const t = (i + 0.5) / 13
        const x = -20 + t * 1480
        const y = 110 + Math.sin(t * Math.PI) * 40
        return <path key={i} d={`M${x - 22} ${y} L${x + 22} ${y + 1} L${x} ${y + 38} Z`} fill={c(FLAGS[i % FLAGS.length])} />
      })}
      {/* The ground */}
      <rect y="660" width="1440" height="240" fill={c('lata-ground')} />
      <path d="M0 660 H1440" stroke={c('lata-ground-edge')} strokeWidth="4" />
    </svg>
  )
}
