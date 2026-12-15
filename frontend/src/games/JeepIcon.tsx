/** Jeepney's icon: a small jeepney side view in currentColor. */
export function JeepIcon({ size = 24, className }: { size?: number; strokeWidth?: number; className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M2 6.2h14.6V5h-5V3.6h6.2v2.6h.6l1.4 3.6 2.2.6c.6.2 1 .7 1 1.3v4.1h-1.7a2.6 2.6 0 0 0-5.1 0H8.6a2.6 2.6 0 0 0-5.1 0H1.4V7.8c0-.9.3-1.6.6-1.6zM3.4 8v2.6h2.6V8H3.4zm3.8 0v2.6h2.6V8H7.2zm3.8 0v2.6h2.6V8H11zm3.8 0v2.6h3.4L17.2 8h-2.4zM6.05 15.3a1.7 1.7 0 1 1 0 3.4 1.7 1.7 0 0 1 0-3.4zm11.4 0a1.7 1.7 0 1 1 0 3.4 1.7 1.7 0 0 1 0-3.4z"
      />
    </svg>
  )
}
