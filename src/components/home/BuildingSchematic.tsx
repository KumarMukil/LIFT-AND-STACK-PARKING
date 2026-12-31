import { animate, motion, useMotionValue, useTransform, type MotionValue } from 'framer-motion'
import { ArrowUpDown, ChevronDown, ChevronUp, Orbit, ShieldAlert } from 'lucide-react'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { MAX_FLOOR, MIN_FLOOR } from '../../engine/liftEngine'
import { allocateRoundRobin, type Slot } from '../../engine/parkingEngine'
import { cn, floorLabel } from '../../lib/utils'
import { useLift } from '../../store/liftStore'
import { useParking } from '../../store/parkingStore'
import { useSettings } from '../../store/settingsStore'

const LIFT_ROWS = MAX_FLOOR - MIN_FLOOR + 1

const MINI_STATIONS: ReadonlyArray<readonly [number, number]> = [
  [50, 86], // 0 Ground gate
  [25, 73], [25, 59], [25, 45], [25, 31], [25, 17],
  [50, 12],
  [75, 17], [75, 31], [75, 45], [75, 59], [75, 73],
]

function sampleMini(pos: number): [number, number] {
  const n = MINI_STATIONS.length
  const w = ((pos % n) + n) % n
  const i0 = Math.floor(w) % n
  const i1 = (i0 + 1) % n
  const f = w - Math.floor(w)
  return [
    MINI_STATIONS[i0][0] + (MINI_STATIONS[i1][0] - MINI_STATIONS[i0][0]) * f,
    MINI_STATIONS[i0][1] + (MINI_STATIONS[i1][1] - MINI_STATIONS[i0][1]) * f,
  ]
}

function MiniPallet({ slot, angleMV, isNext }: { slot: Slot; angleMV: MotionValue<number>; isNext: boolean }) {
  const cx = useTransform(angleMV, (d) => sampleMini(slot.index + d / 30)[0])
  const cy = useTransform(angleMV, (d) => sampleMini(slot.index + d / 30)[1])
  const fill = slot.pendingOp
    ? '#8fdcff'
    : slot.status === 'occupied'
      ? '#2e7bff'
      : slot.status === 'reserved'
        ? '#ffb547'
        : slot.status === 'maintenance'
          ? '#ff6b7a'
          : '#2ee6a6'
  return (
    <motion.rect
      x={useTransform(cx, (v) => v - 9)}
      y={useTransform(cy, (v) => v - 4.2)}
      width="18"
      height="8.4"
      rx="2"
      fill={fill}
      fillOpacity={slot.status === 'vacant' ? 0.35 : 0.9}
      stroke={isNext ? '#fff' : fill}
      strokeWidth={isNext ? 1.5 : 0.8}
    />
  )
}

/**
 * Interactive live architectural cutaway of Skyline Residences showing
 * the Smart Lift shaft and the Vertical Rotary Car Parking Tower in sync.
 */
export function BuildingSchematic() {
  const navigate = useNavigate()
  const floor = useLift((s) => s.floor)
  const moveTo = useLift((s) => s.moveTo)
  const direction = useLift((s) => s.direction)
  const liftEmergency = useLift((s) => s.emergency)
  const liftPhase = useLift((s) => s.phase)

  const slots = useParking((s) => s.slots)
  const wheel = useParking((s) => s.wheel)
  const rrPointer = useParking((s) => s.rrPointer)
  const safety = useParking((s) => s.safety)
  const opsCount = useParking((s) => s.ops.length)
  const speed = useSettings((s) => s.speed)

  const angleMV = useMotionValue(wheel.angleDeg)
  useEffect(() => {
    const c = animate(angleMV, wheel.angleDeg, { duration: 0.72 / speed, ease: 'linear' })
    return () => c.stop()
  }, [angleMV, wheel.angleDeg, speed])

  const liftTarget = moveTo ?? floor
  const liftBottomPct = ((liftTarget - MIN_FLOOR) / LIFT_ROWS) * 100
  const nextRrId = allocateRoundRobin(slots, rrPointer)?.slot.id ?? null

  return (
    <div
      className="blueprint relative flex h-full min-h-[17.5rem] flex-col justify-end overflow-hidden rounded-[26px] border border-[var(--line-strong)] bg-ink-950/75 p-4 pt-10"
      aria-label="Live building cross-section showing lift shaft and vertical rotary parking tower"
    >
      <div className="pointer-events-none absolute inset-x-4 top-3 flex items-center justify-between gap-2 text-[0.58rem] font-semibold tracking-[0.12em] whitespace-nowrap text-slate uppercase sm:text-[0.62rem] sm:tracking-[0.18em]">
        <span>SEC-A1 · Live twin</span>
        <span className="flex shrink-0 items-center gap-1.5 text-mint-400">
          <span className="size-1.5 animate-pulse rounded-full bg-mint-400" />
          Telemetry synced
        </span>
      </div>

      <div
        className="pointer-events-none absolute -top-10 left-1/2 h-32 w-3/4 -translate-x-1/2 rounded-full bg-volt-500/18 blur-2xl"
        aria-hidden="true"
      />

      <div className="relative z-10 grid grid-cols-[1fr_1.15fr] items-end gap-3">
        {/* ─── LEFT: Smart Lift Tower (B1–9) ─── */}
        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.985 }}
          onClick={() => navigate('/lift')}
          className={cn(
            'group relative flex flex-col overflow-hidden rounded-t-2xl rounded-b-lg border bg-gradient-to-b from-ink-800/95 to-ink-950/95 p-2 text-left transition-colors',
            liftEmergency ? 'border-coral-400 shadow-glow-coral' : 'border-volt-500/45 hover:border-volt-400',
          )}
          aria-label={`Open Smart Lift. Currently at floor ${floorLabel(floor)}`}
        >
          <div className="mb-1.5 flex items-center justify-between px-0.5">
            <span className="flex items-center gap-1 text-[0.62rem] font-bold tracking-wider text-volt-300 uppercase">
              <ArrowUpDown className="size-3" /> Tower A
            </span>
            <span className={cn('font-display text-xs font-bold tabular', liftEmergency ? 'text-coral-400' : 'text-mint-400')}>
              {floorLabel(floor)}
            </span>
          </div>

          <div className="relative h-44 w-full overflow-hidden rounded-xl border border-white/10 bg-black/50">
            {Array.from({ length: LIFT_ROWS }).map((_, i) => (
              <div
                key={i}
                className="absolute inset-x-0 border-t border-white/7"
                style={{ bottom: `${(i / LIFT_ROWS) * 100}%` }}
              />
            ))}
            <div className="absolute inset-y-0 left-[28%] w-px bg-volt-500/25" />
            <div className="absolute inset-y-0 right-[28%] w-px bg-volt-500/25" />

            <motion.div
              className="absolute inset-x-[20%] z-10"
              style={{ height: `${100 / LIFT_ROWS}%` }}
              initial={false}
              animate={{ bottom: `${liftBottomPct}%` }}
              transition={{ duration: 1.15 / speed, ease: 'linear' }}
            >
              <div className="absolute bottom-full left-1/2 h-48 w-px -translate-x-1/2 bg-gradient-to-t from-volt-300/80 to-transparent" />
              <div
                className={cn(
                  'relative flex size-full items-center justify-center rounded-sm border transition-colors',
                  liftEmergency
                    ? 'border-coral-400 bg-coral-500/40 shadow-glow-coral'
                    : liftPhase === 'doorsOpen' || liftPhase === 'doorsOpening'
                      ? 'border-mint-400 bg-mint-400/35 shadow-glow-mint'
                      : 'border-volt-300 bg-volt-500/50 shadow-glow',
                )}
              >
                {liftPhase === 'moving' && direction === 'up' && <ChevronUp className="size-3 text-white" />}
                {liftPhase === 'moving' && direction === 'down' && <ChevronDown className="size-3 text-white" />}
                {liftEmergency && <ShieldAlert className="size-3 text-coral-400" />}
              </div>
            </motion.div>

            <div className="absolute inset-y-1 left-1 flex flex-col justify-between">
              {[9, 7, 5, 3, 1, -1].map((f) => (
                <span key={f} className="text-[0.48rem] leading-none text-slate/80 tabular">
                  {floorLabel(f)}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-1.5 flex items-center justify-between px-0.5 text-[0.62rem] text-mist">
            <span className="group-hover:text-fog">Smart Lift</span>
            <span className={cn('font-semibold', liftEmergency ? 'text-coral-400' : liftPhase === 'moving' ? 'text-volt-300' : 'text-mint-400')}>
              {liftEmergency ? 'Alert' : liftPhase === 'moving' ? direction : 'Ready'}
            </span>
          </div>
        </motion.button>

        {/* ─── RIGHT: Mini Vertical Rotary Parking Tower (matching photo) ─── */}
        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.985 }}
          onClick={() => navigate('/parking')}
          className={cn(
            'group relative flex flex-col overflow-hidden rounded-t-2xl rounded-b-lg border bg-gradient-to-b from-ink-800/95 to-ink-950/95 p-2 text-left transition-colors',
            safety.eStop ? 'border-coral-400 shadow-glow-coral' : 'border-mint-400/35 hover:border-mint-400',
          )}
          aria-label="Open Vertical Rotary Parking Tower"
        >
          <div className="mb-1.5 flex items-center justify-between px-0.5">
            <span className="flex items-center gap-1 text-[0.62rem] font-bold tracking-wider text-mint-400 uppercase">
              <Orbit className="size-3" /> Rotary
            </span>
            <span className="font-display text-xs font-bold text-fog tabular">
              {slots.filter((s) => s.status === 'vacant' && !s.pendingOp).length} free
            </span>
          </div>

          <div className="relative h-44 w-full overflow-hidden rounded-xl border border-white/10 bg-black/55 p-1">
            <svg viewBox="0 0 100 96" className="size-full" aria-hidden="true">
              {/* Blue corrugated canopy */}
              <rect x="8" y="2" width="84" height="5" rx="1" fill="#2563eb" />
              {/* Vertical steel columns */}
              <line x1="12" y1="7" x2="12" y2="94" stroke="#6478a8" strokeWidth="1.5" />
              <line x1="38" y1="7" x2="38" y2="94" stroke="#4a5f8f" strokeWidth="1.2" />
              <line x1="62" y1="7" x2="62" y2="94" stroke="#4a5f8f" strokeWidth="1.2" />
              <line x1="88" y1="7" x2="88" y2="94" stroke="#6478a8" strokeWidth="1.5" />
              {/* Central X-bracing */}
              {[18, 34, 50, 66].map((y) => (
                <g key={y}>
                  <line x1="38" y1={y} x2="62" y2={y + 14} stroke="#3c4f7c" strokeWidth="0.8" />
                  <line x1="62" y1={y} x2="38" y2={y + 14} stroke="#3c4f7c" strokeWidth="0.8" />
                </g>
              ))}
              {/* 12 Smoothly looping pallets */}
              {slots.map((s) => (
                <MiniPallet key={s.id} slot={s} angleMV={angleMV} isNext={s.id === nextRrId} />
              ))}
              {/* Yellow safety mesh boarding gate */}
              <rect
                x="38.5"
                y="79"
                width="23"
                height="15"
                fill="rgba(250, 204, 21, 0.12)"
                stroke="#facc15"
                strokeWidth="1.4"
              />
              <line x1="6" y1="94" x2="94" y2="94" stroke="#6478a8" strokeWidth="1.4" />
            </svg>
          </div>

          <div className="mt-1.5 flex items-center justify-between px-0.5 text-[0.62rem] text-mist">
            <span className="group-hover:text-fog">Stack Tower · RR</span>
            <span className={cn('font-semibold', safety.eStop ? 'text-coral-400' : opsCount ? 'text-volt-300' : 'text-mint-400')}>
              {safety.eStop ? 'Locked' : opsCount ? 'Rotating' : nextRrId ? `→ ${nextRrId}` : 'Full'}
            </span>
          </div>
        </motion.button>
      </div>

      <div className="relative z-10 mt-1 h-1.5 w-full rounded-full bg-gradient-to-r from-volt-500/20 via-volt-400/60 to-mint-400/40" aria-hidden="true" />
      <div className="mt-1.5 flex items-center justify-between text-[0.6rem] font-medium text-slate">
        <span>Click either structure to operate</span>
        <span className="tabular">G ± 0.0m</span>
      </div>
    </div>
  )
}
