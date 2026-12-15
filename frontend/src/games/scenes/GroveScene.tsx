/**
 * Talon's bamboo grove at dusk, drawn at 1440x900 and filling the window
 * (cropped, never stretched): a soft dusk sky, a pale moon, two rows of far
 * bamboo, low hills where the buddy and the kid stand, and a few fireflies.
 * The platforms are the play area's own drawing (talon/TalonBoard.tsx).
 */
const c = (name: string) => `var(--color-${name})`

const FLIES: readonly [number, number][] = [
  [160, 300], [420, 210], [620, 380], [980, 260], [1300, 360], [860, 140], [260, 470], [1100, 470],
]

function Stalks({ seed, n, color, w, top }: { seed: number; n: number; color: string; w: number; top: number }) {
  return (
    <g fill={color}>
      {Array.from({ length: n }, (_, i) => {
        const x = ((i * 1440) / n + seed * 37) % 1440
        const y = top + ((i * 53) % 90)
        return (
          <g key={i}>
            <rect x={x} y={y} width={w} height={900} rx={w / 2} />
            {[0, 1, 2, 3, 4, 5].map((k) => (
              <rect key={k} x={x - 1} y={y + 80 + k * 120} width={w + 2} height="4" rx="2" opacity="0.6" />
            ))}
          </g>
        )
      })}
    </g>
  )
}

export function GroveScene() {
  return (
    <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="grove-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c('grove-sky-top')} />
          <stop offset="0.55" stopColor={c('grove-sky-mid')} />
          <stop offset="1" stopColor={c('grove-sky-low')} />
        </linearGradient>
        <radialGradient id="grove-fly">
          <stop offset="0" stopColor={c('grove-fly')} />
          <stop offset="1" stopColor={c('grove-fly')} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1440" height="900" fill="url(#grove-sky)" />
      <circle cx="1180" cy="170" r="62" fill={c('grove-moon')} opacity="0.95" />
      <circle cx="1180" cy="170" r="96" fill={c('grove-moon')} opacity="0.18" />
      <Stalks seed={1} n={14} color={c('grove-stalk-far')} w={22} top={260} />
      <Stalks seed={2} n={11} color={c('grove-stalk-near')} w={30} top={330} />
      <path d="M0 640 Q360 600 720 630 T1440 620 V900 H0 Z" fill={c('grove-hill-far')} />
      <path d="M0 700 Q400 670 760 700 T1440 690 V900 H0 Z" fill={c('grove-hill-near')} />
      {FLIES.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="16" fill="url(#grove-fly)" />
          <circle cx={x} cy={y} r="3" fill={c('grove-fly')} />
        </g>
      ))}
    </svg>
  )
}
