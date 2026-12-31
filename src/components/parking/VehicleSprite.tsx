import { useId } from 'react'
import type { VehicleType } from '../../engine/parkingEngine'

interface Shape {
  body: string
  windows: string
  wheelY: number
  wheelR: number
}

/* Side-profile silhouettes in a 100×48 box, front of the vehicle faces right. */
const SHAPES: Record<VehicleType, Shape> = {
  sedan: {
    body: 'M4 35 V28 Q4 24 9 23 L27 20 L37 10 Q39 8 43 8 H63 Q67 8 69 10 L79 20 L92 23 Q96 24 96 28 V35 Z',
    windows: 'M32 20 L39.5 12 H50 V20 Z M54 20 V12 H63 Q65 12 66.5 13.5 L74 20 Z',
    wheelY: 35,
    wheelR: 7,
  },
  hatchback: {
    body: 'M4 35 V28 Q4 24 9 23 L24 21 L33 10 Q35 8 39 8 H66 Q71 8 73 12 L79 23 L92 25 Q96 26 96 29 V35 Z',
    windows: 'M29 21 L36 12 H48 V21 Z M52 21 V12 H65 Q67 12 68 14 L72 21 Z',
    wheelY: 35,
    wheelR: 7,
  },
  suv: {
    body: 'M4 36 V27 Q4 23 9 22 L22 20 L29 8 Q31 6 35 6 H72 Q76 6 78 9 L84 21 L92 23 Q96 24 96 28 V36 Z',
    windows: 'M25 20 L31 10 H46 V20 Z M50 20 V10 H71 Q73 10 74 12 L79 20 Z',
    wheelY: 36,
    wheelR: 8,
  },
  ev: {
    body: 'M4 35 V29 Q4 25 10 24 L30 21 Q42 8 57 8 Q70 8 77 20 L91 23 Q96 24 96 29 V35 Z',
    windows: 'M35 21 Q43 12 52 12 V21 Z M56 21 V12 Q65 12 71 21 Z',
    wheelY: 35,
    wheelR: 7,
  },
  van: {
    body: 'M4 37 V12 Q4 8 8 8 H68 Q72 8 74 11 L85 23 L93 25 Q96 26 96 30 V37 Z',
    windows: 'M10 13 H30 V23 H10 Z M36 13 H58 V23 H36 Z M62 13 H69 L79 23 H62 Z',
    wheelY: 37,
    wheelR: 8,
  },
}

export function VehicleSprite({
  type,
  color,
  className,
  glow,
}: {
  type: VehicleType
  color: string
  className?: string
  glow?: boolean
}) {
  const id = useId().replace(/:/g, '')
  const s = SHAPES[type]
  return (
    <svg viewBox="0 0 100 48" className={className} aria-hidden="true" style={glow ? { filter: 'drop-shadow(0 0 8px rgb(76 201 255 / 0.8))' } : undefined}>
      <defs>
        <linearGradient id={`b${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.35" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="44" rx="42" ry="2.5" fill="#000" opacity="0.35" />
      <path d={s.body} fill={color} />
      <path d={s.body} fill={`url(#b${id})`} />
      <path d={s.windows} fill="#0a1430" opacity="0.82" />
      <rect x="92" y={s.wheelY - 12} width="4" height="3" rx="1" fill="#ffe9a8" />
      <rect x="4" y={s.wheelY - 12} width="3" height="3" rx="1" fill="#ff5d6c" />
      {type === 'ev' && <path d="M52 27 l-4 6 h4 l-2 5 l6 -7 h-4 l2 -4 Z" fill="#0a1430" opacity="0.6" />}
      {[24, 76].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy={s.wheelY} r={s.wheelR} fill="#0b1226" stroke="#7d8db5" strokeWidth="1.2" />
          <circle cx={cx} cy={s.wheelY} r={s.wheelR * 0.42} fill="#9fb0d6" />
        </g>
      ))}
    </svg>
  )
}
