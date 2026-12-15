/** Talon's icon: a bamboo stalk with a leaf and a little jump arc, in currentColor. */
export function TalonIcon({ size = 24, className }: { size?: number; strokeWidth?: number; className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round">
      <path d="M7 22V4" strokeWidth="3.2" />
      <path d="M5.4 9.5h3.2M5.4 15.5h3.2" strokeWidth="1.6" stroke="currentColor" opacity="0.55" />
      <path d="M8.2 7.5c2.6-2.8 6-3.4 8.6-2.4-1 2.6-4.4 4.4-8.6 2.4z" fill="currentColor" strokeWidth="1" />
      <path d="M11 20c1.4-5 4.6-7.6 9-7.4" strokeWidth="1.8" strokeDasharray="0.1 3.2" />
      <circle cx="20.4" cy="12.6" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  )
}
