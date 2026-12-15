/**
 * Jeepney's town street, drawn at 1440x900 and filling the window (cropped,
 * never stretched). Kept minimal like the other games: a soft sky, a pale sun,
 * a pale row of low houses with no outlines, one pale line of power posts, and
 * the sidewalk where the buddy and the kid stand. The road (seen from above) is
 * the play area's own drawing (jeepney/RunnerBoard.tsx).
 */
const c = (name: string) => `var(--color-${name})`

const HOUSES: readonly [x: number, w: number, h: number][] = [
  [40, 150, 120], [180, 120, 150], [300, 170, 104], [470, 130, 140], [600, 180, 112],
  [780, 140, 132], [920, 160, 120], [1080, 120, 150], [1200, 170, 108], [1330, 140, 136],
]

export function StreetScene() {
  return (
    <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="street-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c('street-sky-top')} />
          <stop offset="1" stopColor={c('street-sky-low')} />
        </linearGradient>
      </defs>
      <rect width="1440" height="900" fill="url(#street-sky)" />
      <circle cx="1210" cy="200" r="60" fill={c('street-sun')} />
      {/* Pale low houses, no outlines */}
      {HOUSES.map(([x, w, h], i) => (
        <g key={x}>
          <rect x={x} y={560 - h} width={w} height={h + 40} fill={c(i % 2 ? 'street-house' : 'street-house-alt')} />
          <path d={`M${x - 10} ${560 - h} L${x + w / 2} ${520 - h} L${x + w + 10} ${560 - h} Z`} fill={c(i % 3 ? 'street-roof' : 'street-roof-alt')} />
          <rect x={x + w * 0.2} y={580 - h} width={w * 0.22} height={26} rx="4" fill={c('street-window')} />
          <rect x={x + w * 0.58} y={580 - h} width={w * 0.22} height={26} rx="4" fill={c('street-window')} />
        </g>
      ))}
      {/* One pale line of power posts */}
      <g stroke={c('street-post')} strokeWidth="5" strokeLinecap="round">
        {[160, 620, 1080].map((x) => (
          <g key={x}>
            <path d={`M${x} 600 V300`} />
            <path d={`M${x - 26} 318 H${x + 26}`} />
          </g>
        ))}
      </g>
      <path d="M-20 322 Q160 300 160 318 Q390 352 620 318 Q850 352 1080 318 Q1260 352 1460 322" stroke={c('street-post')} strokeWidth="2" fill="none" />
      {/* The sidewalk where the buddy and the kid stand */}
      <rect y="600" width="1440" height="300" fill={c('street-walk')} />
      <path d="M0 600 H1440" stroke={c('street-walk-edge')} strokeWidth="4" />
    </svg>
  )
}
