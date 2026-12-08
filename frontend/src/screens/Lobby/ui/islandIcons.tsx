import type { ReactNode } from 'react'
import type { IslandIconName } from '../game/islandMapData'

const INK = '#5b3a22'
const line = { fill: 'none', stroke: INK, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' } as const

const ICONS: Record<IslandIconName, ReactNode> = {
  palm: (
    <g {...line}>
      <path d="M12 21c0-5 .5-8 1.5-11" stroke="#9f6632" strokeWidth={2.4} />
      <path d="M13.5 10c-2-3-5.5-3.5-8-2 2.5 0 4.5 1 6 3M13.5 10c1-3 4.5-4.5 7.5-3.5-2.5.5-4.5 2-5.5 4M13.5 10c-.5-3 1-6 3.5-7" fill="#7dcf68" />
      <path d="M8 21h9" />
    </g>
  ),
  leaf: (
    <g {...line}>
      <path d="M5 19C5 10.5 10.5 5 19 5c0 8.5-5.5 14-14 14z" fill="#7dcf68" />
      <path d="M5 19l9-9" />
    </g>
  ),
  runner: (
    <g {...line}>
      <circle cx="14.5" cy="5.5" r="2.2" fill="#f0a050" />
      <path d="M9.5 11.5l3.5-2.5 3.5 2.5 2.5-1M13 9l-2 5.5-4 2.5M12.5 14l3.5 2 1 4.5" stroke="#d97a32" strokeWidth={2.3} />
    </g>
  ),
  helmet: (
    <g {...line}>
      <path d="M4.5 15.5a7.5 7.5 0 0115 0z" fill="#f4c24e" />
      <path d="M3 15.5h18v2.5H3z" fill="#e9a23b" />
      <path d="M12 8v5" />
    </g>
  ),
  cross: (
    <g {...line}>
      <circle cx="12" cy="12" r="9" fill="#f9d9d3" />
      <path d="M12 7.5v9M7.5 12h9" stroke="#d25c44" strokeWidth={3} />
    </g>
  ),
  civic: (
    <g {...line}>
      <path d="M4 10l8-5 8 5z" fill="#e9775e" />
      <rect x="5.5" y="10" width="13" height="9" fill="#f8ecd3" />
      <path d="M8.5 10v9M12 10v9M15.5 10v9M4 19h16" />
    </g>
  ),
  book: (
    <g {...line}>
      <path d="M3 6.5C5.5 5 8.5 5 12 7c3.5-2 6.5-2 9-.5V19c-2.5-1.5-5.5-1.5-9 .5-3.5-2-6.5-2-9-.5z" fill="#ffe8be" />
      <path d="M12 7v12.5" />
    </g>
  ),
  music: (
    <g {...line}>
      <path d="M10 17.5V6.5l9-2v11" />
      <circle cx="7.5" cy="17.5" r="2.5" fill="#9b8ce8" />
      <circle cx="16.5" cy="15.5" r="2.5" fill="#9b8ce8" />
    </g>
  ),
  basket: (
    <g {...line}>
      <path d="M5 10.5h14l-1.5 8.5h-11z" fill="#f4c24e" />
      <path d="M8 10.5l4-5 4 5" />
      <circle cx="9.5" cy="14.5" r="1.4" fill="#e9775e" stroke="none" />
      <circle cx="14.5" cy="14.5" r="1.4" fill="#7dcf68" stroke="none" />
    </g>
  ),
  hut: (
    <g {...line}>
      <path d="M3.5 12L12 4.5 20.5 12z" fill="#d9a85a" />
      <rect x="6" y="12" width="12" height="7" fill="#f8ecd3" />
      <path d="M7.5 19v2M16.5 19v2" />
      <rect x="10" y="14" width="4" height="5" fill="#9f6632" />
    </g>
  ),
  flask: (
    <g {...line}>
      <path d="M9.5 4h5M10.5 4v5.5L5.5 18a1.5 1.5 0 001.3 2.2h10.4A1.5 1.5 0 0018.5 18l-5-8.5V4" fill="#aee7eb" />
      <path d="M7.5 15.5h9" stroke="#4f9896" />
    </g>
  ),
  weather: (
    <g {...line}>
      <path d="M6 20V5" />
      <path d="M6 6.5l12 2v5l-12 2z" fill="#e9775e" />
      <path d="M11 7.3v6.8M14.5 7.9v5.6" stroke="#ffffff" strokeWidth={1.8} />
    </g>
  ),
  planet: (
    <g {...line}>
      <circle cx="12" cy="12" r="5.5" fill="#c9b6f0" />
      <ellipse cx="12" cy="12" rx="10" ry="3.2" transform="rotate(-22 12 12)" fill="none" stroke="#7a68b8" strokeWidth={2} />
    </g>
  ),
  sprout: (
    <g {...line}>
      <path d="M12 20V10" />
      <path d="M12 12c-1-3.8-4.4-4.8-7-4 .4 3.2 3 5 7 4z" fill="#7dcf68" />
      <path d="M12 10.5c1-3.8 4.4-4.8 7-4-.4 3.2-3 5-7 4z" fill="#9fdcc0" />
    </g>
  ),
  fish: (
    <g {...line}>
      <ellipse cx="10.5" cy="12" rx="6.5" ry="4.5" fill="#88d4ec" />
      <path d="M16.5 12l4-3.5v7z" fill="#6db9b6" />
      <circle cx="7.5" cy="11.2" r="1" fill={INK} stroke="none" />
    </g>
  ),
  school: (
    <g {...line}>
      <path d="M3.5 11.5L12 5l8.5 6.5z" fill="#e9775e" />
      <rect x="5.5" y="11.5" width="13" height="8" fill="#f8ecd3" />
      <rect x="10" y="14" width="4" height="5.5" fill="#6db9b6" />
    </g>
  ),
  lighthouse: (
    <g {...line}>
      <path d="M9 20l1.5-11h3L15 20z" fill="#ffffff" />
      <path d="M9.6 15.5h4.8" stroke="#e9775e" strokeWidth={2.5} />
      <rect x="9.5" y="6" width="5" height="3" fill="#ffe28a" />
      <path d="M9 6l3-3 3 3z" fill="#e9775e" />
    </g>
  ),
  flame: (
    <path
      d="M12 21c-4.2 0-6.5-2.7-6.5-6.2 0-3.3 2.4-5.4 3.8-8 .6 1.7 1.5 2.7 2.5 3.1C12 6.8 13 4.3 15 2.2c.3 3.6 3.5 6.1 3.5 10.6 0 4.8-2.4 8.2-6.5 8.2z"
      {...line}
      fill="#ff9a4d"
    />
  ),
  trophy: (
    <g {...line}>
      <path d="M7 5h10v5a5 5 0 01-10 0z" fill="#f4c24e" />
      <path d="M7 6.5H4.5a2 2 0 000 4H7M17 6.5h2.5a2 2 0 010 4H17M12 15v3.5M8.5 19.5h7" />
    </g>
  ),
  sailboat: (
    <g {...line}>
      <path d="M4.5 16h15l-2 3.5h-11z" fill="#f0a050" />
      <path d="M12 4.5v11.5M12 5l6.5 9.5H12z" fill="#ffffff" />
      <path d="M11.5 7.5L6.5 14.5h5z" fill="#fff3d6" />
    </g>
  ),
}

export function IslandIcon({ name, size = 18 }: { name: IslandIconName; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      {ICONS[name]}
    </svg>
  )
}

/** The bare icon drawing (24x24 units), to place inside another picture such as a badge medal. */
export function IslandIconArt({ name }: { name: IslandIconName }) {
  return <>{ICONS[name]}</>
}
