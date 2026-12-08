/**
 * Tumbang Lata's icon: a small tin can (lid, body, label bands) in currentColor.
 * Its own tiny file, so the Teacher pages can use it without loading the games.
 */
export function TinCanIcon({
  size = 24,
  strokeWidth = 2.4,
  className,
}: {
  size?: number
  strokeWidth?: number
  className?: string
  /** Always hidden from screen readers (the game's name is next to it). */
  'aria-hidden'?: boolean | 'true' | 'false'
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <ellipse cx="12" cy="5" rx="6" ry="2" />
      <path d="M6 5v14c0 1.1 2.7 2 6 2s6-.9 6-2V5" />
      <path d="M6 9.5c0 1.1 2.7 2 6 2s6-.9 6-2M6 14.5c0 1.1 2.7 2 6 2s6-.9 6-2" />
    </svg>
  )
}
