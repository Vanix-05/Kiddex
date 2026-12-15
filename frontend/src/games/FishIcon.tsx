/**
 * Pamingwit's icon: a small fish in currentColor (filled, with a cut-out eye).
 * Its own tiny file, so the Teacher pages can use it without loading the games.
 */
export function FishIcon({
  size = 24,
  className,
}: {
  size?: number
  /** Unused (the fish is filled); here so it fits where Lucide icons go. */
  strokeWidth?: number
  className?: string
  /** Always hidden from screen readers (the game's name is next to it). */
  'aria-hidden'?: boolean | 'true' | 'false'
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M2.5 12c2.6-4 6.6-5.6 10.6-4.6 2.3.6 4.1 2.2 5.1 3.4l3.3-2.6v7.6l-3.3-2.6c-1 1.2-2.8 2.8-5.1 3.4C9.1 17.6 5.1 16 2.5 12zM8.6 10.1a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z"
      />
    </svg>
  )
}
