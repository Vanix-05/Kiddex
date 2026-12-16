/**
 * Habulan's farm on a soft morning, drawn at 1440x900 and filling the window
 * (cropped, never stretched): a pale sky and sun, low green hills, a nipa hut
 * far away and a bamboo fence along the near hill. The farmyard itself is the
 * play area's own drawing (habulan/HabulanBoard.tsx).
 */
const c = (name: string) => `var(--color-${name})`

export function FarmScene() {
  return (
    <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="farm-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c('farm-sky-top')} />
          <stop offset="1" stopColor={c('farm-sky-low')} />
        </linearGradient>
      </defs>
      <rect width="1440" height="900" fill="url(#farm-sky)" />
      <circle cx="1190" cy="160" r="60" fill={c('farm-sun')} />
      <circle cx="1190" cy="160" r="96" fill={c('farm-sun')} opacity="0.3" />
      <path d="M0 560 Q300 470 640 540 T1440 510 V900 H0 Z" fill={c('farm-hill-far')} />
      {/* a nipa hut far away */}
      <g transform="translate(1180 486)">
        <path d="M-70 0 L0 -58 L70 0 Z" fill={c('farm-hut-roof')} />
        <rect x="-52" y="0" width="104" height="56" fill={c('farm-hut-wall')} />
        <rect x="-14" y="16" width="28" height="40" fill={c('farm-hut-door')} />
      </g>
      <path d="M0 640 Q400 600 760 630 T1440 620 V900 H0 Z" fill={c('farm-hill-near')} />
      {/* a low bamboo fence on the near hill */}
      <g fill={c('farm-post')} opacity="0.55">
        {Array.from({ length: 25 }, (_, k) => (
          <rect key={k} x={k * 60 + 8} y={626 + Math.sin(k / 3) * 8} width="9" height="40" rx="4" />
        ))}
        <rect x="0" y="640" width="1440" height="6" rx="3" />
      </g>
    </svg>
  )
}
