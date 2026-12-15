/**
 * Pamingwit's lagoon, drawn at 1440x900 and filling the window (cropped, never
 * stretched). Kept minimal like Tumbang Lata's street: a soft sky, a pale sun,
 * two soft hills, calm water with a few light waves, reeds and lily pads at the
 * edges, and a bamboo dock along the bottom where the buddy and the kid stand.
 */
const c = (name: string) => `var(--color-${name})`

function Reeds({ x, flip = 1 }: { x: number; flip?: 1 | -1 }) {
  return (
    <g transform={`translate(${x} 0) scale(${flip} 1)`}>
      <g stroke={c('pond-reed')} strokeWidth="7" strokeLinecap="round" fill="none">
        <path d="M0 760 Q-6 640 10 560" />
        <path d="M22 760 Q26 660 48 600" />
        <path d="M-20 760 Q-34 680 -40 620" />
      </g>
      <ellipse cx="10" cy="560" rx="7" ry="22" fill={c('pond-cattail')} />
      <ellipse cx="48" cy="600" rx="6" ry="18" fill={c('pond-cattail')} />
    </g>
  )
}

export function PondScene() {
  return (
    <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="pond-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c('pond-sky-top')} />
          <stop offset="1" stopColor={c('pond-sky-low')} />
        </linearGradient>
        <linearGradient id="pond-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c('pond-water-top')} />
          <stop offset="1" stopColor={c('pond-water-low')} />
        </linearGradient>
      </defs>
      <rect width="1440" height="900" fill="url(#pond-sky)" />
      <circle cx="1170" cy="250" r="64" fill={c('pond-sun')} />
      <path d="M0 330 Q280 250 620 310 T1440 300 V380 H0 Z" fill={c('pond-hill-far')} />
      <path d="M0 360 Q460 320 860 350 T1440 345 V380 H0 Z" fill={c('pond-hill-near')} />
      {/* Calm water */}
      <rect y="370" width="1440" height="530" fill="url(#pond-water)" />
      <path d="M0 371 H1440" stroke={c('pond-water-line')} strokeWidth="5" />
      <g stroke={c('pond-wave')} strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.8">
        <path d="M120 430 q30 -10 60 0 t60 0" />
        <path d="M1180 450 q30 -10 60 0 t60 0" />
        <path d="M300 690 q30 -10 60 0 t60 0" />
        <path d="M1040 700 q30 -10 60 0 t60 0" />
        <path d="M620 410 q24 -8 48 0" />
      </g>
      {/* Lily pads */}
      <g fill={c('pond-lily')}>
        <ellipse cx="110" cy="640" rx="46" ry="17" />
        <ellipse cx="1340" cy="560" rx="40" ry="15" />
        <ellipse cx="1300" cy="590" rx="26" ry="10" />
      </g>
      <circle cx="1350" cy="552" r="9" fill={c('pond-lily-flower')} />
      <Reeds x={40} />
      <Reeds x={1405} flip={-1} />
      {/* The bamboo dock */}
      <rect y="742" width="1440" height="18" fill={c('pond-dock-beam')} />
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={70 + i * 170} y="752" width="16" height="70" rx="6" fill={c('pond-dock-post')} />
      ))}
      <rect y="760" width="1440" height="140" fill={c('pond-dock')} />
      {Array.from({ length: 6 }, (_, i) => (
        <path key={i} d={`M0 ${782 + i * 22} H1440`} stroke={c('pond-dock-line')} strokeWidth="3" />
      ))}
      <path d="M0 760 H1440" stroke={c('pond-dock-edge')} strokeWidth="5" />
    </svg>
  )
}
