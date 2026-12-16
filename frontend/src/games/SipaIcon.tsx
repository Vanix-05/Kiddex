/** Sipa's icon: a sipa (a washer with paper tassels), in currentColor. */
export function SipaIcon({ size = 24, className }: { size?: number; strokeWidth?: number; className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 13.5C10.5 9 8 6 5.5 4.5M12 13.5C12 9 13 5.5 15 3M12 13.5C14.5 10 17.5 8 20 8" strokeWidth="2.2" />
      <circle cx="12" cy="17" r="5" fill="currentColor" strokeWidth="1" />
    </svg>
  )
}
