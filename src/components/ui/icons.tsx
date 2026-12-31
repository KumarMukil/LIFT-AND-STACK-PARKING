import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>

/** ◀|▶ — open doors */
export function DoorOpenIcon(props: P) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M12 5v14" />
      <path d="M9 8l-4 4 4 4" />
      <path d="M15 8l4 4-4 4" />
    </svg>
  )
}

/** ▶|◀ — close doors */
export function DoorCloseIcon(props: P) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M12 5v14" />
      <path d="M4 8l4 4-4 4" />
      <path d="M20 8l-4 4 4 4" />
    </svg>
  )
}

export function WheelchairIcon(props: P) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="12" cy="4.5" r="1.8" />
      <path d="M12 7.5v6h5l2.5 5" />
      <path d="M12 10.5h4" />
      <path d="M8.5 11.5a5.5 5.5 0 1 0 7 7.5" />
    </svg>
  )
}

export function BrandMark(props: P) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="bm" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4CC9FF" />
          <stop offset="1" stopColor="#2E7BFF" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="#0A1430" />
      <rect x="14" y="12" width="36" height="40" rx="7" fill="none" stroke="url(#bm)" strokeWidth="3.5" />
      <path d="M32 19v26M24 27l8-8 8 8" fill="none" stroke="#2EE6A6" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
