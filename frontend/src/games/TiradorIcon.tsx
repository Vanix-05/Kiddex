/**
 * Tirador's icon (game id 'tumbang-lata'): a bamboo slingshot with a stone in
 * its band, in currentColor. Its own tiny file, so the Teacher pages can use it
 * without loading the games.
 */
export function TiradorIcon({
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
      <path d="M12 22v-8M12 14 6 4M12 14l6-10" />
      <path d="M6 4q6 9 12 0" strokeWidth={strokeWidth * 0.7} />
      <circle cx="12" cy="8.6" r="2" fill="currentColor" />
    </svg>
  )
}
