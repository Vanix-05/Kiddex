/** Basaan's icon: a water drop with a shine and a splash, in currentColor. */
export function DropIcon({ size = 24, className }: { size?: number; strokeWidth?: number; className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2.5c3 4.2 6.5 8 6.5 11.6a6.5 6.5 0 0 1-13 0C5.5 10.5 9 6.7 12 2.5z" fill="currentColor" strokeWidth="1.2" />
      <path d="M2.5 6.5l1.6 1.4M21.5 6.5l-1.6 1.4M2 11.5h1.8M22 11.5h-1.8" strokeWidth="1.8" />
    </svg>
  )
}
