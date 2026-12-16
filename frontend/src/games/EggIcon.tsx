/** Habulan's icon: an egg with a little crack, and speed lines (the chase), in currentColor. */
export function EggIcon({ size = 24, className }: { size?: number; strokeWidth?: number; className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2.5c4 0 6.2 6.4 5.6 10.6C19 17.4 16.6 21 13.6 21S8.2 17.4 8.4 13.1C8.6 8.9 10.2 2.5 14 2.5z" fill="currentColor" strokeWidth="1.2" />
      <path d="M2.5 10h3.4M1.5 14h4.2M3 18h3" strokeWidth="1.8" />
    </svg>
  )
}
