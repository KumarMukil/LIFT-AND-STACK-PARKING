import { motion } from 'framer-motion'
import { Repeat, RotateCcw, RotateCw } from 'lucide-react'
import { TOTAL_CABINS, allocateRoundRobin, cabinId } from '../../engine/parkingEngine'
import { cn } from '../../lib/utils'
import { useParking } from '../../store/parkingStore'
import { Card, SectionTitle, StatusPill } from '../ui/primitives'

/**
 * Displays the live Round Robin pointer ring, cabin wear-balance distribution,
 * and rotary step telemetry so users/evaluators clearly see how Round Robin works.
 */
export function RoundRobinPanel() {
  const slots = useParking((s) => s.slots)
  const rrPointer = useParking((s) => s.rrPointer)
  const rrCycles = useParking((s) => s.rrCycles)
  const wheel = useParking((s) => s.wheel)
  const ops = useParking((s) => s.ops)
  const selectedId = useParking((s) => s.selectedSlotId)
  const selectSlot = useParking((s) => s.selectSlot)

  const rrAlloc = allocateRoundRobin(slots, rrPointer)
  const nextTarget = rrAlloc?.slot.id ?? null
  const maxUses = Math.max(1, ...slots.map((s) => s.useCount))
  const totalUses = slots.reduce((sum, s) => sum + s.useCount, 0)
  const avgUses = (totalUses / TOTAL_CABINS).toFixed(1)

  return (
    <Card aria-labelledby="rr-title">
      <SectionTitle
        id="rr-title"
        icon={<Repeat className="size-5" />}
        title="Round Robin scheduler"
        subtitle="Circular cabin allocation for balanced wear"
        action={
          <StatusPill tone="green" pulse={ops.length > 0}>
            {nextTarget ? `Next: ${nextTarget}` : 'Wheel full'}
          </StatusPill>
        }
      />

      {/* Pointer summary row */}
      <dl className="mb-4 grid grid-cols-3 gap-2.5 text-sm">
        <div className="rounded-2xl bg-ink-900/70 px-3 py-2.5">
          <dt className="text-[0.65rem] font-semibold tracking-wider text-slate uppercase">Next RR</dt>
          <dd className="mt-0.5 font-display text-lg font-bold leading-tight text-mint-400 tabular">
            {nextTarget ?? 'Full'}
          </dd>
          <p className="text-[0.62rem] leading-tight text-slate tabular">
            {rrAlloc && rrAlloc.skipped > 0
              ? `cursor ${cabinId(rrPointer)} (+${rrAlloc.skipped})`
              : `cursor ${cabinId(rrPointer)}`}
          </p>
        </div>
        <div className="rounded-2xl bg-ink-900/70 px-3 py-2.5">
          <dt className="text-[0.65rem] font-semibold tracking-wider text-slate uppercase">Dispatched</dt>
          <dd className="mt-0.5 font-display text-lg font-bold leading-tight text-fog tabular">
            {rrCycles}
          </dd>
          <p className="text-[0.62rem] leading-tight text-slate">{rrCycles === 1 ? 'job done' : 'jobs done'}</p>
        </div>
        <div className="rounded-2xl bg-ink-900/70 px-3 py-2.5">
          <dt className="text-[0.65rem] font-semibold tracking-wider text-slate uppercase">Wheel steps</dt>
          <dd className="mt-0.5 flex items-center gap-1 font-display text-lg font-bold leading-tight text-volt-300 tabular">
            {wheel.direction === 'cw' && <RotateCw className="size-3.5" />}
            {wheel.direction === 'ccw' && <RotateCcw className="size-3.5" />}
            {wheel.totalSteps}
          </dd>
          <p className="text-[0.62rem] leading-tight text-slate">30° per step</p>
        </div>
      </dl>

      {/* Circular sequence strip (C-01 → C-12 → C-01) */}
      <div className="rounded-2xl border border-[var(--line)] bg-ink-950/60 p-3">
        <div className="mb-2 flex items-center justify-between text-[0.66rem] font-semibold tracking-wider text-slate uppercase">
          <span>Cabin rotation sequence (C-01 → C-12)</span>
          <span className="text-mist tabular">Avg {avgUses} uses</span>
        </div>

        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
          {slots.map((slot) => {
            const isPtr = slot.index === rrPointer
            const isNext = slot.id === nextTarget
            const isAtGround = slot.index === wheel.activeIndex
            const barH = `${Math.max(18, Math.round((slot.useCount / maxUses) * 100))}%`
            return (
              <button
                key={slot.id}
                type="button"
                onClick={() => selectSlot(slot.id)}
                title={`${slot.id} · ${slot.status} · ${slot.useCount} cycles${isNext ? ' · Next Round Robin' : ''}`}
                className={cn(
                  'relative flex flex-col items-center gap-1 rounded-xl border p-1.5 transition-colors',
                  isNext
                    ? 'border-mint-400 bg-mint-400/15 shadow-glow-mint'
                    : selectedId === slot.id
                      ? 'border-volt-400 bg-volt-500/15'
                      : isPtr
                        ? 'border-amber-400/60 bg-amber-400/8'
                        : 'border-[var(--line)] bg-ink-900/60 hover:border-volt-400/50',
                )}
              >
                {/* Usage mini-bar */}
                <div className="flex h-8 w-2.5 items-end overflow-hidden rounded-full bg-ink-700/80">
                  <motion.div
                    initial={false}
                    animate={{ height: barH }}
                    className={cn(
                      'w-full rounded-full',
                      slot.status === 'vacant'
                        ? 'bg-mint-400'
                        : slot.status === 'occupied'
                          ? 'bg-volt-500'
                          : slot.status === 'reserved'
                            ? 'bg-amber-400'
                            : 'bg-coral-400',
                    )}
                  />
                </div>
                <span className="font-display text-[0.58rem] leading-none font-bold text-fog tabular">
                  {String(slot.cabinNumber).padStart(2, '0')}
                </span>
                <span className="text-[0.52rem] leading-none text-slate tabular">{slot.useCount}×</span>
                {isAtGround && (
                  <span className="absolute -bottom-1 size-1.5 rounded-full bg-volt-300" aria-label="At ground bay" />
                )}
              </button>
            )
          })}
        </div>

        <p className="mt-3 text-[0.72rem] leading-snug text-mist">
          Pointer advances circularly (<strong className="text-fog">mod 12</strong>), skipping occupied, reserved, or maintenance cabins. Wheel always rotates via the <strong className="text-fog">shortest CW/CCW path</strong>.
        </p>
      </div>
    </Card>
  )
}
