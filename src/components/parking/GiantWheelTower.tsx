import { animate, motion, useMotionValue, useTransform, type MotionValue } from 'framer-motion'
import {
  AlertOctagon,
  Clock,
  RotateCcw,
  RotateCw,
  ScanLine,
  ShieldAlert,
  Wrench,
} from 'lucide-react'
import { useEffect } from 'react'
import {
  TOTAL_CABINS,
  VEHICLE_SPECS,
  allocateRoundRobin,
  formatReg,
  type Slot,
} from '../../engine/parkingEngine'
import { cn } from '../../lib/utils'
import { useParking } from '../../store/parkingStore'
import { useSettings } from '../../store/settingsStore'
import { Button } from '../ui/Button'
import { CarRearSprite } from './CarFrontSprite'

/* ── Coordinate space: 100 × 128 (tall vertical rotary paternoster tower) ── */
const W = 100
const H = 128

/**
 * 12 discrete stations arranged as a vertical rotary carousel (paternoster loop):
 * - 0: Ground Boarding Station (center bottom, behind the yellow safety mesh gate)
 * - 1..5: Left steel column (rising straight up)
 * - 6: Upper turnaround under the blue corrugated roof canopy
 * - 7..11: Right steel column (descending straight down)
 */
const STATIONS: ReadonlyArray<readonly [number, number]> = [
  [50, 114.5], // 0 — Ground Entry/Exit Gate (center)
  [22.5, 95],  // 1 — Left L1
  [22.5, 77],  // 2 — Left L2
  [22.5, 59],  // 3 — Left L3
  [22.5, 41],  // 4 — Left L4
  [22.5, 23],  // 5 — Left L5
  [50, 15.8],  // 6 — Top turnaround
  [77.5, 23],  // 7 — Right L5
  [77.5, 41],  // 8 — Right L4
  [77.5, 59],  // 9 — Right L3
  [77.5, 77],  // 10 — Right L2
  [77.5, 95],  // 11 — Right L1
]

const LOOP_PATH =
  STATIONS.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ') + ' Z'

function sampleStation(pos: number): [number, number] {
  const n = STATIONS.length
  const wrapped = ((pos % n) + n) % n
  const i0 = Math.floor(wrapped) % n
  const i1 = (i0 + 1) % n
  const frac = wrapped - Math.floor(wrapped)
  const [x0, y0] = STATIONS[i0]
  const [x1, y1] = STATIONS[i1]
  return [x0 + (x1 - x0) * frac, y0 + (y1 - y0) * frac]
}

function describe(slot: Slot, isNextRR: boolean, isAtGround: boolean): string {
  const flags = [
    isAtGround ? 'at ground boarding bay' : null,
    isNextRR ? 'next Round Robin target' : null,
  ]
    .filter(Boolean)
    .join(', ')
  const status = slot.pendingOp
    ? 'operation in progress'
    : slot.status === 'occupied' && slot.vehicle
      ? `occupied by ${formatReg(slot.vehicle.reg)}, ${VEHICLE_SPECS[slot.vehicle.type].label}`
      : slot.status === 'reserved'
        ? `reserved for ${slot.reservation ? formatReg(slot.reservation.reg) : 'a vehicle'}`
        : slot.status === 'maintenance'
          ? 'under maintenance'
          : 'vacant'
  return `Cabin ${slot.id}, ${status}${flags ? `, ${flags}` : ''}`
}

function PalletCabin({
  slot,
  angleDeg,
  isSelected,
  isHighlighted,
  isNextRR,
  isAtGround,
  moving,
  compact,
  onSelect,
}: {
  slot: Slot
  angleDeg: MotionValue<number>
  isSelected: boolean
  isHighlighted: boolean
  isNextRR: boolean
  isAtGround: boolean
  moving: boolean
  compact: boolean
  onSelect: () => void
}) {
  const left = useTransform(angleDeg, (deg) => {
    const [x] = sampleStation(slot.index + deg / 30)
    return `${x}%`
  })
  const top = useTransform(angleDeg, (deg) => {
    const [, y] = sampleStation(slot.index + deg / 30)
    return `${(y / H) * 100}%`
  })

  const isBusy = !!slot.pendingOp
  const v = slot.vehicle

  return (
    <motion.div
      className="absolute -translate-x-1/2 -translate-y-1/2"
      style={{
        left,
        top,
        width: compact ? '25%' : '23.8%',
        zIndex: isSelected ? 30 : isAtGround ? 25 : isNextRR ? 22 : 12,
      }}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-label={describe(slot, isNextRR, isAtGround)}
        aria-pressed={isSelected}
        className={cn(
          'group relative flex w-full flex-col items-center justify-end overflow-visible rounded-lg border-2 bg-ink-950/92 px-1 pt-2 pb-1 shadow-lg transition-shadow',
          compact ? 'h-9' : 'h-[2.65rem] sm:h-[3.35rem]',
          isBusy && 'animate-pulse border-volt-300 bg-volt-500/20 shadow-glow',
          !isBusy && slot.status === 'vacant' && 'border-dashed border-mint-400/65 bg-ink-900/85 hover:border-mint-400 hover:bg-mint-400/12',
          !isBusy && slot.status === 'occupied' && 'border-slate/45 bg-ink-900/95 hover:border-volt-300',
          !isBusy && slot.status === 'reserved' && 'hatch border-amber-400/75 bg-ink-900/92 hover:border-amber-400',
          !isBusy && slot.status === 'maintenance' && 'hatch-coral border-coral-400/75 bg-ink-900/92',
          isSelected && 'ring-2 ring-volt-300 ring-offset-1 ring-offset-ink-950 shadow-glow',
          isHighlighted && 'ring-2 ring-mint-400 shadow-glow-mint',
          isAtGround && !isSelected && 'border-mint-400 shadow-glow-mint',
        )}
      >
        {/* Side chain hangers */}
        <span className="pointer-events-none absolute top-1/2 -left-1 h-2 w-1 -translate-y-1/2 rounded-sm bg-slate/70" aria-hidden="true" />
        <span className="pointer-events-none absolute top-1/2 -right-1 h-2 w-1 -translate-y-1/2 rounded-sm bg-slate/70" aria-hidden="true" />

        {/* RR next badge */}
        {isNextRR && !compact && (
          <span
            className="pointer-events-none absolute -top-2.5 right-0.5 rounded-full border border-mint-400/80 bg-mint-400 px-1.5 py-px text-[0.44rem] leading-none font-extrabold tracking-wider text-ink-950 shadow-glow-mint sm:text-[0.5rem]"
            aria-hidden="true"
          >
            RR
          </span>
        )}

        {/* Cabin ID */}
        <span
          className={cn(
            'absolute top-0.5 left-1 font-display leading-none font-bold tracking-tight tabular',
            compact ? 'text-[0.4rem]' : 'text-[0.48rem] sm:text-[0.56rem]',
            slot.status === 'vacant'
              ? 'text-mint-400'
              : slot.status === 'reserved'
                ? 'text-amber-400'
                : slot.status === 'maintenance'
                  ? 'text-coral-400'
                  : 'text-mist',
          )}
        >
          {slot.id}
        </span>

        {/* Front/rear car silhouette or state badge */}
        {v ? (
          <CarRearSprite
            type={v.type}
            color={v.color}
            className={cn('w-[86%]', compact ? 'mt-0.5' : 'mt-0.5')}
            lightsOn={isAtGround || moving}
          />
        ) : slot.status === 'reserved' ? (
          <Clock className={cn('mb-0.5 text-amber-400', compact ? 'size-3' : 'size-4 sm:size-5')} aria-hidden="true" />
        ) : slot.status === 'maintenance' ? (
          <Wrench className={cn('mb-0.5 text-coral-400', compact ? 'size-3' : 'size-4 sm:size-5')} aria-hidden="true" />
        ) : (
          <span
            className={cn(
              'mb-0.5 font-bold tracking-wider text-mint-400/85 uppercase',
              compact ? 'text-[0.42rem]' : 'text-[0.48rem] sm:text-[0.58rem]',
            )}
          >
            Free
          </span>
        )}

        {/* Galvanized steel pallet tray base */}
        <span
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] rounded-b-[5px] bg-gradient-to-r from-[#5a6b8e] via-[#a3b4d4] to-[#5a6b8e]"
          aria-hidden="true"
        />
      </button>
    </motion.div>
  )
}

export function GiantWheelTower({ compact = false }: { compact?: boolean }) {
  const slots = useParking((s) => s.slots)
  const wheel = useParking((s) => s.wheel)
  const rrPointer = useParking((s) => s.rrPointer)
  const safety = useParking((s) => s.safety)
  const ops = useParking((s) => s.ops)
  const selectedId = useParking((s) => s.selectedSlotId)
  const highlight = useParking((s) => s.highlight)
  const selectSlot = useParking((s) => s.selectSlot)
  const nudgeWheel = useParking((s) => s.nudgeWheel)
  const speed = useSettings((s) => s.speed)

  const angleMV = useMotionValue(wheel.angleDeg)
  const stepDur = 0.72 / speed

  useEffect(() => {
    const controls = animate(angleMV, wheel.angleDeg, {
      duration: stepDur,
      ease: 'linear',
    })
    return () => controls.stop()
  }, [angleMV, wheel.angleDeg, stepDur])

  const rrAlloc = allocateRoundRobin(slots, rrPointer)
  const nextRrId = rrAlloc?.slot.id ?? null
  const activeSlot = slots.find((s) => s.index === wheel.activeIndex)
  const busy = ops.length > 0
  const moving = busy && ops[0].phase === 'rotate' && !safety.eStop && !safety.obstacle
  const doorOpen = safety.entryDoor === 'open'

  return (
    <div className="flex flex-col gap-3">
      <div
        className={cn(
          'blueprint relative mx-auto w-full overflow-hidden rounded-[28px] border border-[var(--line-strong)] bg-ink-950/85',
          compact ? 'max-w-[19rem] p-2' : 'p-2.5 sm:p-4',
        )}
      >
        {/* Top ambient glow */}
        <div
          className={cn(
            'pointer-events-none absolute -top-10 left-1/2 h-32 w-3/4 -translate-x-1/2 rounded-full blur-3xl transition-colors',
            safety.eStop ? 'bg-coral-500/25' : moving ? 'bg-volt-500/30' : 'bg-mint-400/12',
          )}
          aria-hidden="true"
        />

        {/* Top telemetry strip */}
        {!compact && (
          <div className="relative z-20 mb-2 flex items-center justify-between gap-2 text-[0.62rem] font-semibold tracking-wider text-slate uppercase sm:text-[0.68rem]">
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <span
                className={cn(
                  'size-2 rounded-full',
                  safety.eStop
                    ? 'bg-coral-400'
                    : moving
                      ? 'animate-pulse bg-volt-400'
                      : 'bg-mint-400',
                )}
              />
              Vertical Rotary Tower · {TOTAL_CABINS} Pallets
            </span>
            <span className="flex items-center gap-1 font-display text-mist tabular">
              {wheel.direction === 'cw' && <RotateCw className="size-3 text-volt-300" />}
              {wheel.direction === 'ccw' && <RotateCcw className="size-3 text-volt-300" />}
              {wheel.direction ? wheel.direction.toUpperCase() : 'IDLE'} · {activeSlot?.id}
            </span>
          </div>
        )}

        {/* Tall Vertical Steel-Truss Tower Stage (100 × 128) */}
        <div
          className="relative mx-auto w-full max-w-[27rem] select-none"
          style={{ aspectRatio: `${W} / ${H}` }}
        >
          {/* Steel truss frame, blue corrugated roof, central X-bracing & drive chain loop */}
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="pointer-events-none absolute inset-0 size-full"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="roofBlue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3b82f6" />
                <stop offset="100%" stopColor="#1d4ed8" />
              </linearGradient>
              <pattern id="corrugated" width="3" height="10" patternUnits="userSpaceOnUse">
                <rect width="1.4" height="10" fill="#fff" opacity="0.14" />
              </pattern>
              <pattern id="yellowMesh" width="4" height="4" patternUnits="userSpaceOnUse">
                <path d="M0 4 L4 0 M0 0 L4 4" stroke="#facc15" strokeWidth="0.45" opacity="0.55" />
              </pattern>
              <linearGradient id="steel" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#465880" />
                <stop offset="50%" stopColor="#94a8d1" />
                <stop offset="100%" stopColor="#3e4f73" />
              </linearGradient>
            </defs>

            {/* Dark bay interior backdrop behind steel truss */}
            <rect x="8.5" y="7" width="83" height="119.5" rx="2" fill="#060d1f" opacity="0.9" />

            {/* Side bay floor guide lines (5 vertical rack rows) */}
            {[23, 41, 59, 77, 95, 113].map((y) => (
              <g key={y}>
                <line x1="9" y1={y + 8} x2="37" y2={y + 8} stroke="#2a3b68" strokeWidth="0.6" opacity="0.7" />
                <line x1="63" y1={y + 8} x2="91" y2={y + 8} stroke="#2a3b68" strokeWidth="0.6" opacity="0.7" />
              </g>
            ))}

            {/* 4 Vertical Steel Truss Columns (matching uploaded photo) */}
            <rect x="7.8" y="6.5" width="2.2" height="120" fill="url(#steel)" />
            <rect x="36.2" y="6.5" width="1.8" height="120" fill="url(#steel)" />
            <rect x="62.0" y="6.5" width="1.8" height="120" fill="url(#steel)" />
            <rect x="90.0" y="6.5" width="2.2" height="120" fill="url(#steel)" />

            {/* Outer horizontal cross beams & diagonal struts */}
            {[23, 41, 59, 77, 95].map((y) => (
              <g key={`x${y}`}>
                <line x1="9" y1={y - 9} x2="37" y2={y + 9} stroke="#334775" strokeWidth="0.55" opacity="0.6" />
                <line x1="63" y1={y - 9} x2="91" y2={y + 9} stroke="#334775" strokeWidth="0.55" opacity="0.6" />
                {/* Center shaft X-bracing (signature industrial look) */}
                <line x1="38" y1={y - 9} x2="62" y2={y + 9} stroke="#5d72a1" strokeWidth="0.7" opacity="0.75" />
                <line x1="62" y1={y - 9} x2="38" y2={y + 9} stroke="#5d72a1" strokeWidth="0.7" opacity="0.75" />
                <line x1="37" y1={y + 9} x2="63" y2={y + 9} stroke="#4f6491" strokeWidth="0.9" />
              </g>
            ))}

            {/* Animated continuous drive-chain loop connecting all 12 stations */}
            <path
              d={LOOP_PATH}
              fill="none"
              stroke={safety.eStop ? '#ff6b7a' : moving ? '#4cc9ff' : '#2e7bff'}
              strokeWidth="0.75"
              strokeDasharray="2.2 2.2"
              opacity={moving ? 0.9 : 0.45}
            />

            {/* Top & bottom drive sprockets */}
            <circle cx="50" cy="15.8" r="2.6" fill="#0d1836" stroke="#4cc9ff" strokeWidth="0.8" />
            <circle cx="50" cy="114.5" r="2.6" fill="#0d1836" stroke="#2ee6a6" strokeWidth="0.8" />

            {/* Side dark garage cavities at ground level (left & right of yellow gate) */}
            <rect x="10" y="104.5" width="26.2" height="21.5" fill="#030712" opacity="0.88" />
            <rect x="63.8" y="104.5" width="26.2" height="21.5" fill="#030712" opacity="0.88" />

            {/* Blue corrugated roof canopy at top (signature detail from photo) */}
            <rect x="4" y="1.5" width="92" height="5.8" rx="1.2" fill="url(#roofBlue)" />
            <rect x="4" y="1.5" width="92" height="5.8" rx="1.2" fill="url(#corrugated)" />
            <rect x="4" y="6.8" width="92" height="1" fill="#8fdcff" opacity="0.5" />

            {/* Ground concrete floor line */}
            <line x1="2" y1="126.5" x2="98" y2="126.5" stroke="#4c608f" strokeWidth="1.4" />
          </svg>

          {/* 12 Smoothly Looping Upright Car Pallets */}
          {slots.map((slot) => (
            <PalletCabin
              key={slot.id}
              slot={slot}
              angleDeg={angleMV}
              isSelected={selectedId === slot.id}
              isHighlighted={highlight.includes(slot.id)}
              isNextRR={nextRrId === slot.id}
              isAtGround={wheel.activeIndex === slot.index}
              moving={moving}
              compact={compact}
              onSelect={() => selectSlot(selectedId === slot.id ? null : slot.id)}
            />
          ))}

          {/* Signature Yellow Safety Mesh Boarding Gate at Ground Center */}
          <div
            className="pointer-events-none absolute z-[28] overflow-hidden rounded-t-md border-x-2 border-t-2 border-amber-400/90"
            style={{
              left: '36.6%',
              width: '26.8%',
              top: `${(104.2 / H) * 100}%`,
              height: `${(22.2 / H) * 100}%`,
            }}
            aria-hidden="true"
          >
            {/* Left sliding yellow diamond-mesh door */}
            <motion.div
              className="absolute inset-y-0 left-0 w-1/2 border-r border-amber-400/80"
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.34)',
                backgroundImage:
                  'repeating-linear-gradient(45deg, rgba(250, 204, 21, 0.35) 0 1px, transparent 1px 6px), repeating-linear-gradient(-45deg, rgba(250, 204, 21, 0.35) 0 1px, transparent 1px 6px)',
              }}
              initial={false}
              animate={{ x: doorOpen ? '-95%' : '0%' }}
              transition={{ duration: 0.65, ease: 'easeInOut' }}
            />
            {/* Right sliding yellow diamond-mesh door */}
            <motion.div
              className="absolute inset-y-0 right-0 w-1/2 border-l border-amber-400/80"
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.34)',
                backgroundImage:
                  'repeating-linear-gradient(45deg, rgba(250, 204, 21, 0.35) 0 1px, transparent 1px 6px), repeating-linear-gradient(-45deg, rgba(250, 204, 21, 0.35) 0 1px, transparent 1px 6px)',
              }}
              initial={false}
              animate={{ x: doorOpen ? '95%' : '0%' }}
              transition={{ duration: 0.65, ease: 'easeInOut' }}
            />
          </div>

          {/* Left-side Green Beacon + Keycard Reader (from photo) */}
          <div
            className="pointer-events-none absolute z-[29] flex flex-col items-center gap-1"
            style={{ left: '33.3%', top: `${(105.5 / H) * 100}%` }}
            aria-hidden="true"
          >
            <span
              className={cn(
                'size-2 rounded-sm shadow-sm sm:size-2.5',
                safety.eStop
                  ? 'bg-coral-400 shadow-glow-coral'
                  : safety.obstacle
                    ? 'animate-pulse bg-amber-400'
                    : 'bg-mint-400 shadow-glow-mint',
              )}
            />
            <span className="h-3.5 w-2 rounded-[2px] border border-amber-400/70 bg-ink-900 sm:h-4 sm:w-2.5" />
          </div>

          {/* Safety Overlays */}
          {safety.eStop && (
            <div className="absolute inset-0 z-40 grid place-items-center rounded-2xl bg-coral-600/20 backdrop-blur-[1.5px]" role="alert">
              <span className="flex items-center gap-2 rounded-2xl border border-coral-400 bg-ink-950/95 px-4 py-2 font-display text-xs font-bold tracking-wider text-coral-400 shadow-glow-coral sm:text-sm">
                <AlertOctagon className="size-4 sm:size-5" /> BRAKE LOCKED
              </span>
            </div>
          )}
          {!safety.eStop && safety.obstacle && (
            <div className="absolute inset-x-0 top-10 z-40 flex justify-center" role="alert">
              <span className="flex items-center gap-2 rounded-2xl border border-amber-400 bg-ink-950/95 px-3 py-1.5 text-[0.68rem] font-bold text-amber-400">
                <ShieldAlert className="size-4" /> OBSTACLE — PAUSED
              </span>
            </div>
          )}
        </div>

        {/* Bottom Gate Status Bar */}
        {!compact && (
          <div className="relative z-20 mt-2.5 grid grid-cols-[1.35fr_1fr] items-center gap-2 rounded-2xl border border-amber-400/25 bg-ink-900/90 p-2.5">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-ink-950/90 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-[0.62rem] font-bold tracking-wider text-amber-400 uppercase">
                  Mesh Gate · {activeSlot?.id}
                </p>
                <p className="text-[0.62rem] text-mist">
                  Barrier:{' '}
                  <strong className={safety.barrier === 'up' ? 'text-mint-400' : 'text-fog'}>
                    {safety.barrier === 'up' ? 'Raised' : 'Lowered'}
                  </strong>
                </p>
              </div>
              <span
                className={cn(
                  'shrink-0 rounded px-2 py-0.5 text-[0.6rem] font-bold uppercase',
                  doorOpen ? 'bg-mint-400 text-ink-950' : 'border border-coral-400/40 bg-ink-950 text-coral-400',
                )}
              >
                {doorOpen ? 'Open' : 'Closed'}
              </span>
            </div>

            <div className="flex flex-col justify-center gap-0.5 rounded-xl border border-white/10 bg-ink-950/80 px-3 py-2">
              <div className="flex items-center gap-1.5 text-[0.64rem] font-semibold">
                <ScanLine className={cn('size-3.5 shrink-0', safety.obstacle ? 'text-amber-400' : 'text-mint-400')} />
                <span className={safety.obstacle ? 'text-amber-400' : 'text-mint-400'}>
                  {safety.obstacle ? 'Blocked' : 'Curtain clear'}
                </span>
              </div>
              <p className="text-[0.62rem] text-mist tabular">
                Scale: <strong className="text-fog">{wheel.weight} kg</strong>
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Manual Step Controls */}
      {!compact && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--line)] bg-ink-900/60 p-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={busy || safety.eStop || safety.obstacle}
            onClick={() => nudgeWheel('ccw')}
            icon={<RotateCcw className="size-4" />}
          >
            Step CCW
          </Button>
          <div className="text-center text-xs">
            <p className="font-semibold text-fog tabular">
              Bay <span className="text-volt-300">{activeSlot?.id}</span> · RR next{' '}
              <span className="text-mint-400">{nextRrId ?? 'Full'}</span>
            </p>
            <p className="text-[0.68rem] text-slate">Shortest-path rotary loop</p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            disabled={busy || safety.eStop || safety.obstacle}
            onClick={() => nudgeWheel('cw')}
            icon={<RotateCw className="size-4" />}
          >
            Step CW
          </Button>
        </div>
      )}
    </div>
  )
}
