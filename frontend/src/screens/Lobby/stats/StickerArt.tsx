import type { ReactNode } from 'react'
import type { StickerId } from './stickers'

/**
 * The 15 Stats stickers, each its own die-cut shape and picture, drawn in code
 * (like the room icons). Keyed by sticker id (stickers.ts).
 */

const L = '#6B4A33' // outline
const W = 3

const scallop = (() => {
  const n = 12
  let d = ''
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2
    const a1 = ((i + 1) / n) * Math.PI * 2
    const x0 = 50 + 38 * Math.cos(a0)
    const y0 = 50 + 38 * Math.sin(a0)
    const x1 = 50 + 38 * Math.cos(a1)
    const y1 = 50 + 38 * Math.sin(a1)
    d += `${i === 0 ? `M${x0.toFixed(1)} ${y0.toFixed(1)}` : ''} A9 9 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)} `
  }
  return d + 'Z'
})()

const burst = (() => {
  const pts: string[] = []
  for (let i = 0; i < 20; i++) {
    const r = i % 2 ? 36 : 45
    const a = (i / 20) * Math.PI * 2 - Math.PI / 2
    pts.push(`${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`)
  }
  return 'M' + pts.join(' L') + ' Z'
})()

const SHAPES = {
  circle: 'M50 6 a44 44 0 1 1 0 88 a44 44 0 1 1 0 -88 Z',
  scallop,
  burst,
  square: 'M28 8 H72 Q92 8 92 28 V72 Q92 92 72 92 H28 Q8 92 8 72 V28 Q8 8 28 8 Z',
  shield: 'M50 6 L88 18 V46 C88 70 72 86 50 95 C28 86 12 70 12 46 V18 Z',
  hex: 'M50 5 L89 27 V73 L50 95 L11 73 V27 Z',
  cloud: 'M26 82 C10 82 6 62 18 55 C12 38 30 26 42 34 C46 16 74 14 78 34 C94 34 98 56 86 62 C96 72 86 86 74 82 Z',
  heart: 'M50 92 C20 70 6 54 8 34 C10 16 34 8 50 28 C66 8 90 16 92 34 C94 54 80 70 50 92 Z',
  ticket: 'M10 24 H90 V40 A10 10 0 0 0 90 60 V76 H10 V60 A10 10 0 0 0 10 40 Z',
  oval: 'M50 10 C80 10 94 28 94 50 C94 72 80 90 50 90 C20 90 6 72 6 50 C6 28 20 10 50 10 Z',
} as const

function Base({ shape, fill, children, tilt = 0 }: { shape: keyof typeof SHAPES; fill: string; children: ReactNode; tilt?: number }) {
  const d = SHAPES[shape]
  return (
    <svg viewBox="-4 -4 108 108" aria-hidden="true" style={{ transform: `rotate(${tilt}deg)` }}>
      <path d={d} fill={L} stroke={L} strokeWidth="13" strokeLinejoin="round" />
      <path d={d} fill="#fff" stroke="#fff" strokeWidth="8" strokeLinejoin="round" />
      <path d={d} fill={fill} />
      {children}
    </svg>
  )
}

const num = (x: number, y: number, t: string, size = 18, fill = '#fff') => (
  <text x={x} y={y} textAnchor="middle" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize={size} fill={fill} stroke={L} strokeWidth="4" paintOrder="stroke" strokeLinejoin="round">
    {t}
  </text>
)

const star = (cx: number, cy: number, r: number, fill = '#FFD34D') => {
  const p: string[] = []
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2
    p.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`)
  }
  return <path d={'M' + p.join(' L') + 'Z'} fill={fill} stroke={L} strokeWidth={W} strokeLinejoin="round" />
}

const flame = (x: number, y: number, s: number, fill = '#FF8A3D', inner = '#FFD34D') => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M0 22 C-12 22 -18 13 -16 4 C-14 -4 -8 -8 -6 -18 C-2 -12 0 -8 2 -6 C4 -12 6 -18 4 -24 C14 -16 18 -6 16 6 C14 16 8 22 0 22 Z" fill={fill} stroke={L} strokeWidth={W / s} strokeLinejoin="round" />
    <path d="M0 18 C-6 18 -8 13 -7 9 C-6 5 -3 3 -2 -2 C2 2 6 6 6 11 C6 15 3 18 0 18 Z" fill={inner} />
  </g>
)

const STICKER_ART: Record<StickerId, ReactNode> = {
  // Playing
  'first-game': (
    <Base shape="scallop" fill="#F9C9D0" tilt={-6}>
      <rect x="22" y="38" width="56" height="30" rx="15" fill="#7FB0E8" stroke={L} strokeWidth={W} />
      <path d="M34 47 V59 M28 53 H40" stroke={L} strokeWidth="4" strokeLinecap="round" />
      <circle cx="62" cy="49" r="3.5" fill="#F08AA6" stroke={L} strokeWidth="2" />
      <circle cx="69" cy="56" r="3.5" fill="#FFD34D" stroke={L} strokeWidth="2" />
      {num(50, 32, '1st', 15)}
    </Base>
  ),
  'tried-them-all': (
    <Base shape="square" fill="#E3DBF7" tilt={4}>
      <rect x="18" y="30" width="26" height="36" rx="5" fill="#F08AA6" stroke={L} strokeWidth={W} transform="rotate(-16 31 48)" />
      <rect x="37" y="24" width="26" height="36" rx="5" fill="#FFD34D" stroke={L} strokeWidth={W} />
      <rect x="56" y="30" width="26" height="36" rx="5" fill="#7FCF95" stroke={L} strokeWidth={W} transform="rotate(16 69 48)" />
      <path d="M44 42 L49 47 L57 37" fill="none" stroke={L} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M30 78 Q50 86 70 78" fill="none" stroke={L} strokeWidth={W} strokeLinecap="round" />
    </Base>
  ),
  'games-25': (
    <Base shape="burst" fill="#FFE29A" tilt={-3}>
      <path d="M34 26 H66 V44 C66 56 58 62 50 62 C42 62 34 56 34 44 Z" fill="#F6C453" stroke={L} strokeWidth={W} strokeLinejoin="round" />
      <path d="M34 32 C24 32 24 46 36 48 M66 32 C76 32 76 46 64 48" fill="none" stroke={L} strokeWidth={W} />
      <path d="M46 62 H54 V70 H62 V77 H38 V70 H46 Z" fill="#C98A3A" stroke={L} strokeWidth={W} strokeLinejoin="round" />
      {num(50, 50, '25', 16)}
    </Base>
  ),
  // Streaks
  'streak-3': (
    <Base shape="circle" fill="#FFDCC2" tilt={5}>
      {flame(50, 48, 1.25)}
      {num(50, 82, '3 days', 14)}
    </Base>
  ),
  'streak-7': (
    <Base shape="square" fill="#FFF3D6" tilt={-4}>
      <rect x="20" y="24" width="60" height="56" rx="8" fill="#fff" stroke={L} strokeWidth={W} />
      <path d="M20 32 Q20 24 28 24 H72 Q80 24 80 32 V38 H20 Z" fill="#F08A5D" stroke={L} strokeWidth={W} />
      <path d="M34 18 V30 M66 18 V30" stroke={L} strokeWidth="4" strokeLinecap="round" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => flame(28 + (i % 4) * 15, 50 + Math.floor(i / 4) * 17, 0.38))}
      {num(73, 76, '7', 18)}
    </Base>
  ),
  'streak-14': (
    <Base shape="shield" fill="#CFE6F7" tilt={3}>
      <path d="M50 16 C62 26 66 42 62 58 H38 C34 42 38 26 50 16 Z" fill="#fff" stroke={L} strokeWidth={W} strokeLinejoin="round" />
      <circle cx="50" cy="38" r="6" fill="#7FB0E8" stroke={L} strokeWidth="2.5" />
      <path d="M38 50 L28 62 L38 60 Z M62 50 L72 62 L62 60 Z" fill="#F08AA6" stroke={L} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M42 60 Q50 84 58 60 Z" fill="#FF8A3D" stroke={L} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M46 60 Q50 74 54 60 Z" fill="#FFD34D" />
      {num(50, 90, '14', 14)}
    </Base>
  ),
  // Right answers
  'right-50': (
    <Base shape="cloud" fill="#CDEBD5" tilt={-5}>
      <path d="M30 54 L44 66 L70 36" fill="none" stroke={L} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M30 54 L44 66 L70 36" fill="none" stroke="#4FB36B" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      {num(70, 76, '50', 15)}
    </Base>
  ),
  'right-250': (
    <Base shape="hex" fill="#FFF0B8" tilt={4}>
      <path d="M50 20 C64 20 72 30 72 42 C72 52 64 56 62 64 H38 C36 56 28 52 28 42 C28 30 36 20 50 20 Z" fill="#FFE066" stroke={L} strokeWidth={W} strokeLinejoin="round" />
      <path d="M40 64 H60 V72 Q50 78 40 72 Z" fill="#B9C3D6" stroke={L} strokeWidth={W} strokeLinejoin="round" />
      <path d="M44 46 L50 38 L56 46" fill="none" stroke={L} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M18 30 L24 33 M82 30 L76 33 M50 10 V14" stroke="#F0A050" strokeWidth="4" strokeLinecap="round" />
      {num(50, 90, '250', 14)}
    </Base>
  ),
  'right-1000': (
    <Base shape="ticket" fill="#D9D2F5" tilt={-3}>
      <path d="M22 44 L50 32 L78 44 L50 56 Z" fill="#4A3F7A" stroke={L} strokeWidth={W} strokeLinejoin="round" />
      <path d="M34 50 V60 Q50 70 66 60 V50" fill="#5B4F92" stroke={L} strokeWidth={W} strokeLinejoin="round" />
      <path d="M74 46 V60" stroke="#FFD34D" strokeWidth="3" strokeLinecap="round" />
      <circle cx="74" cy="62" r="4" fill="#FFD34D" stroke={L} strokeWidth="2" />
      {num(50, 30, '1,000', 13)}
    </Base>
  ),
  // Stars
  'first-3-stars': (
    <Base shape="oval" fill="#FFF4C7" tilt={5}>
      {star(28, 54, 13)}
      {star(50, 40, 17)}
      {star(72, 54, 13)}
      <path d="M30 74 Q50 84 70 74" fill="none" stroke={L} strokeWidth={W} strokeLinecap="round" />
    </Base>
  ),
  'stars-250': (
    <Base shape="circle" fill="#D7EEF8" tilt={-4}>
      <path d="M32 34 H68 V40 Q74 46 74 58 V72 Q74 82 64 82 H36 Q26 82 26 72 V58 Q26 46 32 40 Z" fill="#fff" fillOpacity="0.85" stroke={L} strokeWidth={W} strokeLinejoin="round" />
      <rect x="30" y="24" width="40" height="11" rx="4" fill="#C98A3A" stroke={L} strokeWidth={W} />
      {star(40, 66, 7)}
      {star(56, 70, 6, '#F6B83C')}
      {star(50, 54, 7, '#FFE066')}
      {star(62, 56, 5)}
      {star(36, 52, 5, '#F6B83C')}
      {num(50, 20, '250', 13)}
    </Base>
  ),
  'stars-everywhere': (
    <Base shape="burst" fill="#2F3A6B" tilt={3}>
      <circle cx="50" cy="52" r="16" fill="#B9A6F0" stroke={L} strokeWidth={W} />
      <ellipse cx="50" cy="54" rx="30" ry="8" fill="none" stroke="#FFD34D" strokeWidth="4" transform="rotate(-14 50 54)" />
      {star(26, 30, 7)}
      {star(76, 34, 6)}
      {star(70, 74, 7)}
      <circle cx="30" cy="70" r="2" fill="#fff" />
      <circle cx="58" cy="24" r="2" fill="#fff" />
    </Base>
  ),
  // Smart moves
  'perfect-round': (
    <Base shape="circle" fill="#fff" tilt={-5}>
      <circle cx="50" cy="50" r="36" fill="#F08A8A" stroke={L} strokeWidth={W} />
      <circle cx="50" cy="50" r="25" fill="#fff" stroke={L} strokeWidth={W} />
      <circle cx="50" cy="50" r="14" fill="#F08A8A" stroke={L} strokeWidth={W} />
      <path d="M50 50 L80 20" stroke={L} strokeWidth="4" strokeLinecap="round" />
      <path d="M76 14 L86 14 L86 24 Z M80 20 L88 12" fill="#7FB0E8" stroke={L} strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="50" cy="50" r="4" fill={L} />
    </Base>
  ),
  'on-my-own': (
    <Base shape="heart" fill="#D6EEDC" tilt={4}>
      <path d="M18 74 L40 38 L52 54 L60 44 L82 74 Z" fill="#9BCB8E" stroke={L} strokeWidth={W} strokeLinejoin="round" />
      <path d="M34 48 L40 38 L46 46 Z" fill="#fff" />
      <path d="M40 38 V18" stroke={L} strokeWidth="3" strokeLinecap="round" />
      <path d="M40 19 L56 24 L40 30 Z" fill="#F0A050" stroke={L} strokeWidth="2.5" strokeLinejoin="round" />
    </Base>
  ),
  'topic-master': (
    <Base shape="shield" fill="#F9D9D3" tilt={-3}>
      <path d="M22 60 Q36 54 50 60 Q64 54 78 60 V80 Q64 74 50 80 Q36 74 22 80 Z" fill="#7FB0E8" stroke={L} strokeWidth={W} strokeLinejoin="round" />
      <path d="M50 60 V80" stroke={L} strokeWidth={W} />
      <path d="M30 50 L30 28 L40 38 L50 22 L60 38 L70 28 L70 50 Z" fill="#FFD34D" stroke={L} strokeWidth={W} strokeLinejoin="round" />
      <circle cx="50" cy="40" r="3.5" fill="#F08AA6" stroke={L} strokeWidth="2" />
    </Base>
  ),
}

/** One sticker's picture (decorative: the name is shown beside it). */
export function StickerArt({ id }: { id: StickerId }) {
  return <>{STICKER_ART[id]}</>
}
