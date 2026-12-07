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
  | 'sparkle'
  | 'plant'
  | 'frame'
  | 'plush'
  | 'books'
  | 'vase'
  | 'book'
  | 'goggles'
  | 'swimsuit'
  | 'backpack'
  | 'compass'
  | 'pencil'
  | 'dress'
  | 'bow'
  | 'wand'
  | 'sneaker'
  | 'ball'
  | 'hanger'
  | 'lock'
  | 'hair'
  | 'pants'
  | 'cap'
  | 'crown'
  | 'headphones'
  | 'flower'
  | 'shades'
  | 'palette'
  | 'scarf'
  | 'stethoscope'
  | 'sofa'
  | 'lamp'
  | 'beanbag'
  | 'fishbowl'
  | 'lights'
  | 'rug'
  | 'stool'
  | 'bambooBench'
  | 'bookcase'
  | 'storageChest'
  | 'deskLamp'
  | 'hangingPlant'
  | 'banigMat'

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
  plant: (
    <g {...line}>
      <path d="M12 13c-1-4-4.5-5.5-7-5 0 3 2.5 5.5 7 5zM12 13c1-4 4.5-5.5 7-5 0 3-2.5 5.5-7 5zM12 13V7.5c0-2 1.2-3.5 2.6-4" fill="var(--color-game-match)" />
      <path d="M7 13h10l-1.3 7.5H8.3z" fill="var(--color-tint-peach)" />
    </g>
  ),
  frame: (
    <g {...line}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" fill="var(--color-story-gold)" />
      <rect x="6.5" y="7.5" width="11" height="9" rx="0.5" fill="var(--color-sky-light)" />
      <path d="M6.5 16.5l3.5-4 2.5 2.5 2-2 3 3.5" fill="var(--color-game-match)" />
    </g>
  ),
  plush: (
    <g {...line}>
      <path d="M5 9.5L4.5 4l4.5 3.2a8 8 0 016 0L19.5 4 19 9.5c.8 1.2 1 2.4 1 3.5 0 4-3.6 6.5-8 6.5s-8-2.5-8-6.5c0-1.1.2-2.3 1-3.5z" fill="var(--color-tint-peach)" />
      <circle cx="9" cy="12.5" r=".6" fill={INK} />
      <circle cx="15" cy="12.5" r=".6" fill={INK} />
      <path d="M11 15c.6.6 1.4.6 2 0" />
    </g>
  ),
  books: (
    <g {...line}>
      <rect x="4" y="6" width="4" height="14" rx=".8" fill="var(--color-game-letter-d)" />
      <rect x="8" y="4" width="4" height="16" rx=".8" fill="var(--color-game-quiz)" />
      <path d="M13 7.5l3.8-1 3.4 12.6-3.8 1z" fill="var(--color-game-match)" />
    </g>
  ),
  vase: (
    <g {...line}>
      <path d="M9 4h6M9.5 4c0 2-3 3.5-3 8 0 4 2.5 8 5.5 8s5.5-4 5.5-8c0-4.5-3-6-3-8" fill="var(--color-tint-peach)" />
      <path d="M7 12.5h10" />
    </g>
  ),
  book: (
    <g {...line}>
      <path d="M3 6.5c3-1.5 6-1 9 1 3-2 6-2.5 9-1v11c-3-1.5-6-1-9 1-3-2-6-2.5-9-1z" fill="var(--color-card-bg)" />
      <path d="M12 7.5v11" />
    </g>
  ),
  goggles: (
    <g {...line}>
      <rect x="3" y="8.5" width="7.5" height="6.5" rx="3" fill="var(--color-sky-light)" />
      <rect x="13.5" y="8.5" width="7.5" height="6.5" rx="3" fill="var(--color-sky-light)" />
      <path d="M10.5 11.5h3" />
    </g>
  ),
  swimsuit: (
    <path d="M7.5 3.5v4c0 1.5 2 2.5 4.5 2.5s4.5-1 4.5-2.5v-4M7.5 7.5L6 20.5h4l2-4 2 4h4l-1.5-13" {...line} fill="var(--color-game-quiz)" />
  ),
  backpack: (
    <g {...line}>
      <path d="M9 5.5V4.5a3 3 0 016 0v1" />
      <rect x="5" y="5.5" width="14" height="15" rx="4" fill="var(--color-game-match)" />
      <rect x="8" y="13" width="8" height="5" rx="1.5" fill="var(--color-card-bg)" />
    </g>
  ),
  compass: (
    <g {...line}>
      <circle cx="12" cy="12" r="8.5" fill="var(--color-card-bg)" />
      <path d="M14.8 9.2L13 13l-3.8 1.8L11 11z" fill="var(--color-story-girl)" />
    </g>
  ),
  pencil: (
    <g {...line}>
      <path d="M5 19l1-4.5L16 4.5l3.5 3.5-10 10z" fill="var(--color-story-gold)" />
      <path d="M14 6.5l3.5 3.5M5 19l3.5-1" />
    </g>
  ),
  dress: (
    <path d="M9 3.5l-1 4 1.5 2L5.5 20h13L14.5 9.5l1.5-2-1-4M9 3.5c1 1 5 1 6 0" {...line} fill="var(--color-story-girl)" />
  ),
  palette: (
    <g {...line}>
      <path d="M12 3.5c-5 0-8.5 3.6-8.5 8 0 4.6 3.7 8 8 8 1.6 0 2.2-1 2-2-.3-1.3.4-2.3 1.8-2.3h2c1.9 0 3.2-1.4 3.2-3.6C20.5 7 17 3.5 12 3.5z" fill="var(--color-card-bg)" />
      <circle cx="8" cy="10" r="1.6" fill="var(--color-pair-pink)" />
      <circle cx="12" cy="7.5" r="1.6" fill="var(--color-story-gold)" />
      <circle cx="16" cy="9.5" r="1.6" fill="var(--color-sky-light)" />
      <circle cx="8.5" cy="14.5" r="1.6" fill="#b9ead2" />
    </g>
  ),
  scarf: (
    <g {...line}>
      <path d="M5 8c3 2 11 2 14 0v3c-3 2-11 2-14 0z" fill="var(--color-pair-pink)" />
      <path d="M14 11.5l1 8.5h3.5l-1.5-9" fill="var(--color-pair-pink)" />
      <path d="M15.2 17.5h3" />
    </g>
  ),
  stethoscope: (
    <g {...line}>
      <path d="M6 4v5a6 6 0 0012 0V4" stroke="var(--color-card-border)" />
      <path d="M12 15v2a3 3 0 003 3" />
      <circle cx="17.5" cy="19" r="2.5" fill="var(--color-story-girl)" />
      <circle cx="6" cy="4" r="1.2" fill="var(--color-story-girl)" />
      <circle cx="18" cy="4" r="1.2" fill="var(--color-story-girl)" />
    </g>
  ),
  bow: (
    <g {...line}>
      <path d="M12 12L4 7v10zm0 0l8-5v10z" fill="var(--color-pair-pink)" />
      <circle cx="12" cy="12" r="2" fill="var(--color-story-girl)" />
    </g>
  ),
  wand: (
    <g {...line}>
      <path d="M5 19.5l9-9" strokeWidth="2.6" />
      <path d="M16.5 3.5l1 2.4 2.5.4-1.8 1.7.4 2.5-2.1-1.2-2.1 1.2.4-2.5-1.8-1.7 2.5-.4z" fill="var(--color-story-gold)" />
    </g>
  ),
  sneaker: (
    <g {...line}>
      <path d="M3 17.5V10l4-2 2 2.5 4-.5 3 3 4 1.5c1 .4 1.5 1.3 1.5 2.5v.5z" fill="var(--color-sky-light)" />
      <path d="M3 17.5h18.5v2H3z" fill="var(--color-card-bg)" />
      <path d="M9.5 12l1.5-.5M11.5 14l1.5-.5" />
    </g>
  ),
  ball: (
    <g {...line}>
      <circle cx="12" cy="12" r="8.5" fill="var(--color-card-bg)" />
      <path d="M12 8l3 2.2-1.1 3.6h-3.8L9 10.2z" fill={INK} />
      <path d="M12 8V3.5M15 10.2l4.5-1.5M13.9 13.8l2.7 3.7M10.1 13.8l-2.7 3.7M9 10.2L4.5 8.7" />
    </g>
  ),
  hanger: (
    <g {...line}>
      <path d="M12 9.5V8a2 2 0 10-2-2" />
      <path d="M12 9.5l-8.5 6c-.8.6-.4 1.5.5 1.5h16c.9 0 1.3-.9.5-1.5z" fill="var(--color-card-bg)" />
    </g>
  ),
  lock: (
    <g {...line}>
      <path d="M8 11V8a4 4 0 018 0v3" />
      <rect x="5.5" y="11" width="13" height="9.5" rx="2" fill="var(--color-story-gold)" />
      <path d="M12 14.5v2.5" />
    </g>
  ),
  hair: (
    <g {...line}>
      <path d="M4.5 14c-1-6 3-10 7.5-10s8.5 4 7.5 10c-.5-2-2-3.5-3.5-4-2.5 1.5-6.5 2-9 1-1.5.5-2.2 1.5-2.5 3z" fill="var(--color-tint-peach)" />
      <path d="M6.5 13.5c0 4 2.4 6.5 5.5 6.5s5.5-2.5 5.5-6.5" />
    </g>
  ),
  pants: (
    <path d="M6 3.5h12l1 17h-4.5L12 10l-2.5 10.5H5zM6 7h12" {...line} fill="var(--color-tint-periwinkle)" />
  ),
  cap: (
    <g {...line}>
      <path d="M4 15a8 8 0 0116 0z" fill="var(--color-game-letter-d)" />
      <path d="M12 15h9.5c0 1.5-1 2-2.5 2H12z" fill="var(--color-game-letter-d)" />
      <circle cx="12" cy="6.5" r="1" fill={INK} />
    </g>
  ),
  crown: (
    <path d="M4 18l-1-10 5 4 4-7 4 7 5-4-1 10z" {...line} fill="var(--color-story-gold)" />
  ),
  headphones: (
    <g {...line}>
      <path d="M4.5 15v-3a7.5 7.5 0 0115 0v3" />
      <rect x="3" y="13.5" width="4.5" height="6.5" rx="2" fill="var(--color-story-girl)" />
      <rect x="16.5" y="13.5" width="4.5" height="6.5" rx="2" fill="var(--color-story-girl)" />
    </g>
  ),
  flower: (
    <g {...line}>
      <circle cx="12" cy="6.5" r="3" fill="#fff" />
      <circle cx="17.2" cy="10.3" r="3" fill="#fff" />
      <circle cx="15.2" cy="16.5" r="3" fill="#fff" />
      <circle cx="8.8" cy="16.5" r="3" fill="#fff" />
      <circle cx="6.8" cy="10.3" r="3" fill="#fff" />
      <circle cx="12" cy="12" r="2.6" fill="var(--color-story-gold)" />
    </g>
  ),
  shades: (
    <g {...line}>
      <path d="M2.5 9.5h19M4 9.5l.8 4.5a2.5 2.5 0 002.5 2h1.4a2.5 2.5 0 002.4-2l.4-2.5h1l.4 2.5a2.5 2.5 0 002.4 2h1.4a2.5 2.5 0 002.5-2l.8-4.5" fill={INK} />
    </g>
  ),
  sparkle: (
    <path
      d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"
      {...line}
      fill="var(--color-story-gold)"
    />
  ),
  sofa: (
    <g {...line}>
      <path d="M5 11V8.5A2.5 2.5 0 017.5 6h9A2.5 2.5 0 0119 8.5V11" fill="var(--color-tint-pink)" />
      <path d="M3.5 11a1.8 1.8 0 013.5 0v2h10v-2a1.8 1.8 0 013.5 0v5.5h-17z" fill="var(--color-story-girl)" />
      <path d="M5 16.5V19M19 16.5V19" />
    </g>
  ),
  lamp: (
    <g {...line}>
      <path d="M8.5 4h7l2.5 6.5H6z" fill="var(--color-story-gold)" />
      <path d="M12 10.5V18" />
      <path d="M8 20h8l-1-2H9z" fill="var(--color-tint-peach)" />
    </g>
  ),
  beanbag: (
    <g {...line}>
      <path d="M6 19.5c-2.5 0-3-2-2-4.5 1.5-4 4-9 8-9 3.5 0 6.5 4.5 8 9 .8 2.5 0 4.5-2.5 4.5z" fill="var(--color-tint-lavender)" />
      <path d="M8 15.5c2.5-1.2 5.5-1.2 8 0" />
    </g>
  ),
  fishbowl: (
    <g {...line}>
      <path d="M8 5h8M8.5 5C5.5 6.5 4 9 4 12a8 8 0 0016 0c0-3-1.5-5.5-4.5-7" fill="var(--color-sky-light)" />
      <path d="M9 13c1.5-1.8 4-1.8 5.5 0-1.5 1.8-4 1.8-5.5 0zM14.5 13l2-1.5v3z" fill="var(--color-tint-peach)" />
    </g>
  ),
  lights: (
    <g {...line}>
      <path d="M2.5 6c3 3 6 4 9.5 4s6.5-1 9.5-4" />
      <path d="M6 8.3l-.8 2.5a1.4 1.4 0 102.7.4z" fill="var(--color-story-gold)" />
      <path d="M12 10l-.6 2.6a1.4 1.4 0 102.7.1z" fill="var(--color-tint-pink)" />
      <path d="M18 8.3l-.4 2.7a1.4 1.4 0 102.7-.4z" fill="var(--color-sky-light)" />
    </g>
  ),
  rug: (
    <g {...line}>
      <path d="M5 7h14l2 10H3z" fill="var(--color-card-bg)" />
      <path d="M7 9.5h10l1 5H6z" fill="var(--color-tint-peach)" />
      <path d="M12 10.5l2 1.5-2 1.5-2-1.5z" fill="var(--color-story-gold)" />
    </g>
  ),
  stool: (
    <g {...line}>
      <ellipse cx="12" cy="8" rx="7" ry="3" fill="var(--color-tint-peach)" />
      <path d="M7.5 10.5L6 20M16.5 10.5L18 20M7 15h10" />
    </g>
  ),
  bambooBench: (
    <g {...line}>
      <rect x="3.5" y="10" width="17" height="3.5" rx="1.5" fill="var(--color-tint-peach)" />
      <path d="M6 13.5v6M18 13.5v6M6 16.5h12M9 10v3.5M15 10v3.5" />
    </g>
  ),
  bookcase: (
    <g {...line}>
      <rect x="4.5" y="4" width="15" height="16" rx="1.5" fill="var(--color-tint-peach)" />
      <path d="M4.5 9.5h15M4.5 14.5h15" />
      <rect x="7" y="5.5" width="2.5" height="4" fill="var(--color-sky-light)" />
      <rect x="10" y="6" width="2.5" height="3.5" fill="var(--color-story-gold)" />
      <rect x="13" y="11" width="3.5" height="3.5" fill="var(--color-game-match)" />
    </g>
  ),
  storageChest: (
    <g {...line}>
      <path d="M4 9.5A2.5 2.5 0 016.5 7h11A2.5 2.5 0 0120 9.5V19H4z" fill="var(--color-tint-peach)" />
      <path d="M4 11h16M10.5 11h3v2.5h-3z" fill="var(--color-story-gold)" />
    </g>
  ),
  deskLamp: (
    <g {...line}>
      <path d="M12 5.5l4.5 4.5-3 2.5L9 8z" fill="var(--color-story-gold)" />
      <path d="M10.5 9.5L7.5 14l2.5 4.5M6.5 19h8" />
    </g>
  ),
  hangingPlant: (
    <g {...line}>
      <path d="M12 3v3M8 10l4-4 4 4" />
      <path d="M7.5 10.5h9l-1.5 6h-6z" fill="var(--color-tint-peach)" />
      <path d="M9 10.5c-2.5 1-3.5 3-3 5M15 10.5c2.5 1 3.5 3 3 5M12 10.5V7.5" stroke="var(--color-game-match)" />
    </g>
  ),
  banigMat: (
    <g {...line}>
      <rect x="3" y="6.5" width="18" height="11" rx="2" fill="var(--color-story-gold)" />
      <path d="M6.5 6.5v11M12 6.5v11M17.5 6.5v11M3 10.2h18M3 13.8h18" />
    </g>
  ),
}

export function RoomIcon({ name, size = 22, className }: { name: RoomIconName; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true" focusable="false">
      {ROOM_ICONS[name]}
    </svg>
  )
}
