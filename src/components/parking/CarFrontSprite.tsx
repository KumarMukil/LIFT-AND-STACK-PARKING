import { useId } from 'react'
import type { VehicleType } from '../../engine/parkingEngine'

interface RearShape {
  cabin: string
  glass: string
  bodyY: number
  bodyH: number
  wheelW: number
  wheelH: number
  lightY: number
}

/* Front/rear view silhouettes in a 100×64 box, matching vertical rotary parking towers. */
const SHAPES: Record<VehicleType, RearShape> = {
  hatchback: {
    cabin: 'M24 28 L31 12 Q33 9 38 9 H62 Q67 9 69 12 L76 28 Z',
    glass: 'M29 27 L34 14 Q35 12 39 12 H61 Q65 12 66 14 L71 27 Z',
    bodyY: 27,
    bodyH: 22,
    wheelW: 11,
    wheelH: 13,
    lightY: 32,
  },
  sedan: {
    cabin: 'M22 29 L30 14 Q32 11 37 11 H63 Q68 11 70 14 L78 29 Z',
    glass: 'M27 28 L33 16 Q34 14 38 14 H62 Q66 14 67 16 L73 28 Z',
    bodyY: 28,
    bodyH: 21,
    wheelW: 11,
    wheelH: 12,
    lightY: 33,
  },
  suv: {
    cabin: 'M19 27 L25 7 Q27 4 32 4 H68 Q73 4 75 7 L81 27 Z',
    glass: 'M24 25 L28 10 Q29 8 33 8 H67 Q71 8 72 10 L76 25 Z',
    bodyY: 26,
    bodyH: 23,
    wheelW: 13,
    wheelH: 14,
    lightY: 31,
  },
  ev: {
    cabin: 'M22 28 L31 12 Q34 9 39 9 H61 Q66 9 69 12 L78 28 Z',
    glass: 'M27 27 L34 14 Q36 12 40 12 H60 Q64 12 66 14 L73 27 Z',
    bodyY: 27,
    bodyH: 22,
    wheelW: 11,
    wheelH: 12,
    lightY: 31,
  },
  van: {
    cabin: 'M17 26 L21 5 Q23 2 28 2 H72 Q77 2 79 5 L83 26 Z',
    glass: 'M22 24 L25 8 Q26 6 30 6 H70 Q74 6 75 8 L78 24 Z',
    bodyY: 25,
    bodyH: 24,
    wheelW: 13,
    wheelH: 14,
    lightY: 31,
  },
}

export function CarRearSprite({
  type,
  color,
  className,
  lightsOn = false,
}: {
  type: VehicleType
  color: string
  className?: string
  lightsOn?: boolean
}) {
  const id = useId().replace(/:/g, '')
  const s = SHAPES[type]
  const bodyTop = s.bodyY
  const bodyBottom = s.bodyY + s.bodyH
  return (
    <svg
      viewBox="0 0 100 60"
      className={className}
      aria-hidden="true"
      style={lightsOn ? { filter: 'drop-shadow(0 0 6px rgb(76 201 255 / 0.7))' } : undefined}
    >
      <defs>
        <linearGradient id={`cr${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.38" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.04" />
          <stop offset="1" stopColor="#000" stopOpacity="0.35" />
        </linearGradient>
      </defs>

      {/* Contact shadow on steel pallet */}
      <ellipse cx="50" cy="55" rx="38" ry="2.6" fill="#000" opacity="0.55" />

      {/* Rear tires */}
      <rect x="14" y={bodyBottom - 4} width={s.wheelW} height={s.wheelH} rx="3" fill="#070c18" stroke="#475987" strokeWidth="1.2" />
      <rect x={86 - s.wheelW} y={bodyBottom - 4} width={s.wheelW} height={s.wheelH} rx="3" fill="#070c18" stroke="#475987" strokeWidth="1.2" />

      {/* Side mirrors */}
      <rect x="13" y={bodyTop - 5} width="8" height="4.5" rx="2" fill={color} />
      <rect x="79" y={bodyTop - 5} width="8" height="4.5" rx="2" fill={color} />

      {/* Cabin / roof */}
      <path d={s.cabin} fill={color} />
      <path d={s.cabin} fill={`url(#cr${id})`} />
      {/* Rear windshield */}
      <path d={s.glass} fill="#0a1430" opacity="0.88" />
      {/* Subtle windshield glare */}
      <path d="M35 16 L46 16 L40 25 L31 25 Z" fill="#8fdcff" opacity="0.16" />

      {/* Main lower body */}
      <rect x="14" y={bodyTop} width="72" height={s.bodyH} rx="7" fill={color} />
      <rect x="14" y={bodyTop} width="72" height={s.bodyH} rx="7" fill={`url(#cr${id})`} />

      {/* Taillights (or continuous EV light bar) */}
      {type === 'ev' ? (
        <rect x="18" y={s.lightY} width="64" height="3.8" rx="1.9" fill="#ff5d6c" opacity={lightsOn ? 1 : 0.9} />
      ) : (
        <>
          <rect x="17" y={s.lightY} width="15" height="5" rx="2" fill="#ff4d5e" />
          <rect x="68" y={s.lightY} width="15" height="5" rx="2" fill="#ff4d5e" />
        </>
      )}

      {/* License plate recess */}
      <rect x="39" y={s.lightY + 4} width="22" height="6" rx="1.2" fill="#f4f1e4" opacity="0.95" />
      <rect x="42" y={s.lightY + 6.2} width="16" height="1.6" rx="0.5" fill="#1c2745" opacity="0.65" />

      {/* Lower bumper line */}
      <rect x="18" y={bodyBottom - 4.5} width="64" height="3" rx="1.5" fill="#050b1a" opacity="0.55" />

      {/* Roof rack highlight for SUV */}
      {type === 'suv' && (
        <>
          <rect x="29" y="2.5" width="4" height="2" rx="1" fill="#8fa3cf" />
          <rect x="67" y="2.5" width="4" height="2" rx="1" fill="#8fa3cf" />
        </>
      )}
    </svg>
  )
}
