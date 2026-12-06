import type { ReactNode } from 'react'
import type { FoodId } from './healthCenterData'

/** Healthy Tray's foods, drawn in code like the room icons (64 x 64, brown outline). */
const INK = 'var(--color-card-border)'
const line = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' } as const

const FOOD_ART: Record<FoodId, ReactNode> = {
  rice: (
    <g {...line}>
      <path d="M14 30c0-9 8-15 18-15s18 6 18 15z" fill="#fffdf6" />
      <path d="M22 22l2 2M30 19l1 2M38 21l-1 2M27 26l1 1M35 26l1 1" />
      <path d="M8 30h48c0 14-11 22-24 22S8 44 8 30z" fill="#7ec4cf" />
      <path d="M16 38h32" stroke="#fffdf6" strokeWidth="3" />
    </g>
  ),
  pandesal: (
    <g {...line}>
      <ellipse cx="32" cy="36" rx="24" ry="16" fill="#e7a85e" />
      <path d="M14 30c5-6 31-6 36 0" fill="none" stroke="#f6d39a" strokeWidth="4" />
      <path d="M22 33l1 1M32 30l1 1M41 33l1 1M27 38l1 1M37 38l1 1" stroke="#fff3dc" />
    </g>
  ),
  kamote: (
    <g {...line}>
      <path d="M10 38c0-12 14-20 28-18s18 10 16 18-14 14-26 12S10 46 10 38z" fill="#b073c4" />
      <path d="M54 32l6-4M8 40l-4 2" />
      <path d="M24 32l2 1M36 28l2 1M38 40l2 1" stroke="#e3c3ec" />
    </g>
  ),
  fish: (
    <g {...line}>
      <path d="M8 32c8-12 30-16 42 0-12 16-34 12-42 0z" fill="#8fb6dd" />
      <path d="M50 32l8-8v16z" fill="#8fb6dd" />
      <circle cx="18" cy="30" r="2.5" fill={INK} stroke="none" />
      <path d="M28 25c3 4 3 10 0 14M36 25c3 4 3 10 0 14" fill="none" />
    </g>
  ),
  egg: (
    <g {...line}>
      <path d="M32 8c10 0 18 16 18 28s-8 20-18 20-18-8-18-20S22 8 32 8z" fill="#fffdf6" />
      <path d="M24 22c2-4 5-7 8-8" fill="none" stroke="#efe3cf" />
    </g>
  ),
  milk: (
    <g {...line}>
      <path d="M20 22l4-12h16l4 12v32H20z" fill="#fffdf6" />
      <path d="M20 22h24" />
      <rect x="24" y="30" width="16" height="14" rx="3" fill="#7ec4cf" />
      <path d="M28 37h8" stroke="#fffdf6" />
    </g>
  ),
  malunggay: (
    <g {...line}>
      <path d="M32 58V10" fill="none" />
      {[14, 24, 34, 44].map((y) => (
        <g key={y}>
          <ellipse cx="22" cy={y} rx="7" ry="4.5" fill="#79c27a" />
          <ellipse cx="42" cy={y} rx="7" ry="4.5" fill="#79c27a" />
        </g>
      ))}
      <ellipse cx="32" cy="8" rx="4.5" ry="6" fill="#79c27a" />
    </g>
  ),
  mango: (
    <g {...line}>
      <path d="M14 34c0-14 12-24 26-20s16 22 6 32-32 6-32-12z" fill="#f6c94d" />
      <path d="M40 14c2-4 6-6 10-5-2 4-6 6-10 5z" fill="#79c27a" />
      <path d="M22 30c2-6 6-9 11-10" fill="none" stroke="#fbe3a0" />
    </g>
  ),
  kangkong: (
    <g {...line}>
      <path d="M32 60V30M32 44l-12-8M32 38l12-10" fill="none" />
      <path d="M32 30c-6-6-6-18 0-24 6 6 6 18 0 24z" fill="#5fae7d" />
      <path d="M20 36c-8 0-14-6-14-12 8 0 14 6 14 12z" fill="#5fae7d" />
      <path d="M44 28c8-2 14 2 16 8-8 2-14-2-16-8z" fill="#5fae7d" />
    </g>
  ),
}

export function FoodIcon({ id, size = 56 }: { id: FoodId; size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false">
      {FOOD_ART[id]}
    </svg>
  )
}
