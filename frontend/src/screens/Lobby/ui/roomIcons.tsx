import type { ReactNode } from 'react'

export type RoomIconName =
  | 'swim'
  | 'outdoor'
  | 'school'
  | 'party'
  | 'magic'
  | 'sports'
  | 'stats'
  | 'shirt'
  | 'store'
  | 'camera'
  | 'heart'
  | 'users'
  | 'coin'
  | 'sparkle'

const INK = 'var(--color-card-border)'
const line = { fill: 'none', stroke: INK, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

const ROOM_ICONS: Record<RoomIconName, ReactNode> = {
  swim: (
    <g {...line}>
      <rect x="3" y="8" width="7.5" height="6" rx="2.5" fill="var(--color-sky-light)" />
      <rect x="13.5" y="8" width="7.5" height="6" rx="2.5" fill="var(--color-sky-light)" />
      <path d="M10.5 11h3M3 11H1.5M22.5 11H21" />
    </g>
  ),
  outdoor: (
    <g {...line}>
      <path d="M12 3l5.5 7H14l4.5 6H5.5L10 10H6.5z" fill="var(--color-game-blank)" />
      <path d="M12 16v5M9.5 21h5" />
    </g>
  ),
  school: (
    <g {...line}>
      <path d="M3 6c3-1.5 6-1 9 1 3-2 6-2.5 9-1v12c-3-1.5-6-1-9 1-3-2-6-2.5-9-1z" fill="var(--color-card-bg)" />
      <path d="M12 7v12M6 10h3M6 13.5h3M15 10h3M15 13.5h3" />
    </g>
  ),
  party: (
    <g {...line}>
      <path d="M12 12L4.5 7.5v9L12 12zm0 0l7.5-4.5v9L12 12z" fill="var(--color-story-girl)" />
      <circle cx="12" cy="12" r="2.2" fill="var(--color-pair-pink)" />
    </g>
  ),
  magic: (
    <g {...line}>
      <path d="M5 19l9-9" strokeWidth="2.6" />
      <path d="M16 4l1 2.4 2.5.4-1.8 1.7.4 2.5L16 9.8 13.9 11l.4-2.5L12.5 6.8l2.5-.4z" fill="var(--color-story-gold)" />
      <path d="M7 6v2M6 7h2M19 15v2M18 16h2" />
    </g>
  ),
  sports: (
    <g {...line}>
      <circle cx="12" cy="12" r="8.5" fill="var(--color-button-bg)" />
      <path d="M3.5 12h17M12 3.5v17M6 6.2c3 3.2 3 8.4 0 11.6M18 6.2c-3 3.2-3 8.4 0 11.6" />
    </g>
  ),
  stats: (
    <g {...line}>
      <rect x="4" y="12" width="4" height="8" rx="1" fill="var(--color-game-letter-d)" />
      <rect x="10" y="7" width="4" height="13" rx="1" fill="var(--color-game-quiz)" />
      <rect x="16" y="4" width="4" height="16" rx="1" fill="var(--color-game-match)" />
    </g>
  ),
  shirt: (
    <path
      d="M8.5 4.5l-4.5 3 2 4 2.5-1.2V19.5h7V10.3l2.5 1.2 2-4-4.5-3a3.5 3.5 0 01-7 0z"
      {...line}
      fill="var(--color-tint-pink)"
    />
  ),
  store: (
    <g {...line}>
      <path d="M4 10v9.5h16V10" fill="var(--color-card-bg)" />
      <path d="M3 9.5l1.8-5h14.4l1.8 5a2.2 2.2 0 01-4.4 0 2.2 2.2 0 01-4.6 0 2.2 2.2 0 01-4.6 0 2.2 2.2 0 01-4.4 0z" fill="var(--color-stage-curtain-light)" />
      <rect x="9.5" y="13.5" width="5" height="6" rx="0.8" fill="var(--color-tint-peach)" />
    </g>
  ),
  camera: (
    <g {...line}>
      <path d="M4 8.5h3l1.5-2.5h7L17 8.5h3a1.5 1.5 0 011.5 1.5v8.5A1.5 1.5 0 0120 20H4a1.5 1.5 0 01-1.5-1.5V10A1.5 1.5 0 014 8.5z" fill="var(--color-sky-light)" />
      <circle cx="12" cy="14" r="3.5" fill="var(--color-card-bg)" />
    </g>
  ),
  heart: (
    <path
      d="M12 20s-7-4.5-8.5-9.2C2.4 7.4 5 4.5 8.2 4.5c1.8 0 3.2.9 3.8 2.2.6-1.3 2-2.2 3.8-2.2 3.2 0 5.8 2.9 4.7 6.3C19 15.5 12 20 12 20z"
      {...line}
      fill="var(--color-story-girl)"
    />
  ),
  users: (
    <g {...line}>
      <circle cx="9.5" cy="8.5" r="3" fill="var(--color-tint-lavender)" />
      <circle cx="16" cy="9.5" r="2.3" fill="var(--color-tint-periwinkle)" />
      <path d="M4 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5z" fill="var(--color-tint-lavender)" />
      <path d="M15 19c0-2.1 1.5-3.8 3.5-4.2 1 .3 1.5 1.7 1.5 4.2z" fill="var(--color-tint-periwinkle)" />
    </g>
  ),
  coin: (
    <g {...line}>
      <circle cx="12" cy="12" r="8.5" fill="var(--color-story-gold)" />
      <circle cx="12" cy="12" r="5" fill="var(--color-game-xp-new)" />
      <path d="M12 9v6" />
    </g>
  ),
  sparkle: (
    <path
      d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"
      {...line}
      fill="var(--color-story-gold)"
    />
  ),
}

export function RoomIcon({ name, size = 22, className }: { name: RoomIconName; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true" focusable="false">
      {ROOM_ICONS[name]}
    </svg>
  )
}
