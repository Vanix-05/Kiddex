/** Flappy Buddy's icon: a round buddy with two paper wings, in currentColor. */
export function FlappyIcon({ size = 24, className }: { size?: number; strokeWidth?: number; className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.5 12 L2 5.5 L2.8 13.5 Z M13.5 12 L22 5.5 L21.2 13.5 Z" fill="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="15" r="5" fill="currentColor" strokeWidth="1" />
    </svg>
  )
}
