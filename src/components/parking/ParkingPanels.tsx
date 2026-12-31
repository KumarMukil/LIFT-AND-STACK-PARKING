import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity,
  CalendarClock,
  CalendarX2,
  Car,
  CheckCircle2,
  Crosshair,
  LogOut,
  Pause,
  Repeat,
  RotateCcw,
  RotateCw,
  ScanSearch,
  Users,
  X,
} from 'lucide-react'
import {
  PARK_STEPS,
  RETRIEVE_STEPS,
  TOTAL_CABINS,
  VEHICLE_SPECS,
  formatReg,
  parkingFee,
  phaseLabel,
  retrievalSeconds,
  shortestRotation,
  stepIndex,
} from '../../engine/parkingEngine'
import { useNow } from '../../hooks/useSimulation'
import { clock, cn, duration, mmss } from '../../lib/utils'
import { useParking } from '../../store/parkingStore'
import { confirmAction, useUi } from '../../store/uiStore'
import { Button } from '../ui/Button'
import { AnimatedNumber, Card, ProgressSteps, SectionTitle, StatusPill } from '../ui/primitives'
import { toneText, type Tone } from '../ui/tones'
import { NumberPlate } from './NumberPlate'
import { slotStatusLabel, slotTone, useParkingCounts, useSystemState } from './parkingHelpers'
import { VehicleSprite } from './VehicleSprite'

/* ───────── Dashboard counters ───────── */
export function ParkingStats() {
  const c = useParkingCounts()
  const sys = useSystemState()
  const pct = (n: number) => `${(n / c.total) * 100}%`
  const tiles: { label: string; value: number; tone: Tone; icon: typeof Car; sub: string }[] = [
    { label: 'Total pallets', value: c.total, tone: 'slate', icon: Repeat, sub: `${TOTAL_CABINS} rotary slots (2×5 + 2)` },
    { label: 'Available', value: c.available, tone: 'green', icon: CheckCircle2, sub: `${Math.round((c.available / c.total) * 100)}% free` },
    { label: 'Occupied', value: c.occupied, tone: 'blue', icon: Car, sub: `${Math.round((c.occupied / c.total) * 100)}% full` },
    { label: 'Reserved', value: c.reserved, tone: 'amber', icon: CalendarClock, sub: `${c.maintenance} under maintenance` },
  ]
  return (
    <Card aria-label="Parking summary">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm text-mist">
          <Activity className="size-4 text-volt-400" /> Rotary tower availability · Round Robin
        </div>
        <StatusPill tone={sys.tone} pulse={sys.pulse}>{sys.label}</StatusPill>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-3xl border border-[var(--line)] bg-ink-900/60 p-4">
            <div className="flex items-center justify-between">
              <span className="text-[0.72rem] font-semibold tracking-wide text-mist uppercase">{t.label}</span>
              <t.icon className={cn('size-4', toneText[t.tone])} />
            </div>
            <AnimatedNumber value={t.value} className={cn('mt-2 block font-display text-4xl leading-none font-bold', toneText[t.tone])} />
            <p className="mt-1.5 text-xs text-mist">{t.sub}</p>
          </div>
        ))}
      </div>
      {/* stacked capacity bar */}
      <div className="mt-4" role="img" aria-label={`${c.available} available, ${c.occupied} occupied, ${c.reserved} reserved`}>
        <div className="flex h-3 overflow-hidden rounded-full bg-ink-700">
          {[
            { v: c.occupied, cls: 'bg-volt-500' },
            { v: c.inOp, cls: 'bg-volt-300 animate-pulse' },
            { v: c.reserved, cls: 'bg-amber-400' },
            { v: c.maintenance, cls: 'bg-coral-400' },
            { v: c.available, cls: 'bg-mint-400' },
          ].map((b, i) => (
            <motion.div key={i} className={b.cls} initial={false} animate={{ width: pct(b.v) }} transition={{ type: 'spring', stiffness: 90, damping: 18 }} />
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-mist">
          <Legend cls="bg-mint-400" label="Available" />
          <Legend cls="bg-volt-500" label="Occupied" />
          <Legend cls="bg-amber-400" label="Reserved" />
          <Legend cls="bg-coral-400" label="Maintenance" />
          {c.inOp > 0 && <Legend cls="bg-volt-300" label="In operation" />}
        </div>
      </div>
    </Card>
  )
}

function Legend({ cls, label }: { cls: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn('size-2.5 rounded-full', cls)} />
      {label}
    </span>
  )
}

/* ───────── The six operations ───────── */
export function OperationsPanel() {
  const open = useUi((s) => s.open)
  const items = [
    { key: 'park', label: 'Park vehicle', hint: 'Round Robin assign', icon: Car, tone: 'primary' },
    { key: 'retrieve', label: 'Retrieve vehicle', hint: 'Bring to mesh gate', icon: LogOut, tone: 'secondary' },
    { key: 'reserve', label: 'Reserve pallet', hint: 'Hold a slot', icon: CalendarClock, tone: 'secondary' },
    { key: 'find', label: 'Find RR slot', hint: 'Next in loop', icon: ScanSearch, tone: 'secondary' },
    { key: 'locate', label: 'Locate vehicle', hint: 'Find pallet on tower', icon: Crosshair, tone: 'secondary' },
    { key: 'cancel', label: 'Cancel reservation', hint: 'Release back to RR', icon: CalendarX2, tone: 'secondary' },
  ] as const
  return (
    <Card aria-labelledby="ops-title">
      <SectionTitle id="ops-title" icon={<Repeat className="size-5" />} title="Operations" subtitle="Rotary carousel & Round Robin actions" />
      <div className="grid grid-cols-2 gap-3">
        {items.map((it) => {
          const primary = it.tone === 'primary'
          return (
            <motion.button
              key={it.key}
              type="button"
              whileTap={{ scale: 0.96 }}
              whileHover={{ y: -2 }}
              onClick={() => open(it.key)}
              className={cn(
                'flex min-h-[6rem] flex-col items-start justify-between rounded-3xl border p-4 text-left transition-colors',
                primary
                  ? 'col-span-2 min-h-[5rem] flex-row items-center border-volt-400/50 bg-gradient-to-br from-volt-500 to-volt-600 text-white shadow-glow sm:col-span-1 sm:min-h-[6rem] sm:flex-col sm:items-start'
                  : 'border-[var(--line-strong)] bg-ink-800/70 hover:border-volt-400/60 hover:bg-ink-700/80',
              )}
            >
              <span className={cn('grid size-10 place-items-center rounded-2xl', primary ? 'bg-white/20' : 'bg-volt-500/15 text-volt-300')}>
                <it.icon className="size-5" />
              </span>
              <span className={primary ? 'ml-3 mr-auto sm:ml-0' : ''}>
                <span className="block text-[0.95rem] leading-tight font-semibold">{it.label}</span>
                <span className={cn('block text-xs', primary ? 'text-white/80' : 'text-mist')}>{it.hint}</span>
              </span>
            </motion.button>
          )
        })}
      </div>
    </Card>
  )
}

/* ───────── Live operation tracker + success states ───────── */
export function LiveOperation() {
  const ops = useParking((s) => s.ops)
  const completed = useParking((s) => s.completed)
  const dismiss = useParking((s) => s.dismissCompleted)
  const eStop = useParking((s) => s.safety.eStop)
  const obstacle = useParking((s) => s.safety.obstacle)
  const activeCabin = useParking((s) => s.slots.find((x) => x.index === s.wheel.activeIndex)?.id ?? 'C-01')
  const op = ops[0]
  const steps = op ? (op.kind === 'park' ? PARK_STEPS : RETRIEVE_STEPS) : []
  const paused = eStop || obstacle

  return (
    <Card aria-labelledby="live-title" className={cn(op && !paused && 'border-volt-500/50', paused && 'border-amber-400/60')}>
      <SectionTitle
        id="live-title"
        icon={<Activity className="size-5" />}
        title="Current operation"
        action={ops.length > 1 ? <StatusPill tone="slate">+{ops.length - 1} in RR queue</StatusPill> : undefined}
      />

      <AnimatePresence mode="popLayout" initial={false}>
        {op ? (
          <motion.div key={op.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <div className="mb-4 flex items-center gap-3">
              <VehicleSprite type={op.vehicle.type} color={op.vehicle.color} className="w-16 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold tracking-wide text-mist uppercase">
                  RR #{op.rrTicket} · {op.kind === 'park' ? 'Parking' : 'Retrieving'} → {op.slotId}
                </p>
                <NumberPlate reg={op.vehicle.reg} size="sm" className="mt-1" />
              </div>
              <div className="text-right">
                <p className="text-[0.68rem] text-slate uppercase">At bay</p>
                <p className="font-display text-lg font-bold text-volt-300 tabular">{activeCabin}</p>
              </div>
            </div>
            <ProgressSteps steps={steps.map((s) => s.label)} current={stepIndex(op.kind, op.phase)} />
            <p
              className={cn('mt-4 flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-medium', paused ? 'bg-amber-400/12 text-amber-400' : 'bg-ink-900/70 text-fog')}
              aria-live="polite"
            >
              {paused ? (
                <Pause className="size-4 shrink-0" />
              ) : op.phase === 'rotate' ? (
                op.rotDir === 'cw' ? (
                  <RotateCw className="size-4 shrink-0 animate-spin text-volt-400" />
                ) : (
                  <RotateCcw className="size-4 shrink-0 animate-spin text-volt-400" />
                )
              ) : (
                <span className="size-2 shrink-0 animate-pulse rounded-full bg-volt-400" />
              )}
              {paused
                ? eStop
                  ? 'Paused — giant wheel brake locked'
                  : 'Paused — obstacle in boarding bay'
                : phaseLabel(op.kind, op.phase, op.rotDir)}
            </p>
          </motion.div>
        ) : (
          <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-3 rounded-2xl bg-ink-900/60 px-4 py-4">
            <span className="relative grid size-10 place-items-center rounded-full bg-mint-400/15 text-mint-400">
              <span className="absolute inset-0 animate-pulse-ring rounded-full" />
              <CheckCircle2 className="size-5" />
            </span>
            <div>
              <p className="font-semibold">Wheel idle &amp; balanced</p>
              <p className="text-sm text-mist">Cabin {activeCabin} aligned at ground boarding gate</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {ops.length > 1 && (
        <ul className="mt-3 space-y-1.5" aria-label="Round Robin operation queue">
          {ops.slice(1).map((q) => (
            <li key={q.id} className="flex items-center gap-2 rounded-xl bg-ink-900/50 px-3 py-2 text-sm text-mist">
              <span className="rounded-md bg-ink-600 px-1.5 py-0.5 text-[0.62rem] font-bold text-fog tabular">#{q.rrTicket}</span>
              {q.kind === 'park' ? 'Park' : 'Retrieve'} {formatReg(q.vehicle.reg)} · {q.slotId}
            </li>
          ))}
        </ul>
      )}

      <AnimatePresence initial={false}>
        {completed.slice(0, 2).map((c) => (
          <motion.div
            key={c.id}
            layout
            initial={{ opacity: 0, scale: 0.94, height: 0 }}
            animate={{ opacity: 1, scale: 1, height: 'auto' }}
            exit={{ opacity: 0, scale: 0.94, height: 0 }}
            className="mt-3 overflow-hidden"
          >
            <div className="flex items-start gap-3 rounded-2xl border border-mint-400/40 bg-mint-400/10 p-3.5">
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 400, damping: 14, delay: 0.1 }}
                className="grid size-9 shrink-0 place-items-center rounded-full bg-mint-400 text-ink-950"
              >
                <CheckCircle2 className="size-5" />
              </motion.span>
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold text-mint-400">
                  {c.kind === 'park' ? `RR #${c.rrTicket} parked in ${c.slotId}` : `RR #${c.rrTicket} delivered from ${c.slotId}`}
                </p>
                <p className="text-mist">
                  {formatReg(c.reg)} · {c.steps} step{c.steps === 1 ? '' : 's'}
                  {c.dir ? ` ${c.dir.toUpperCase()}` : ''} · {duration(c.durationMs)}
                  {c.fee !== undefined && <> · Fee <strong className="text-fog">₹{c.fee}</strong></>}
                </p>
              </div>
              <button type="button" onClick={() => dismiss(c.id)} aria-label="Dismiss" className="grid size-8 place-items-center rounded-lg text-mist hover:bg-white/10">
                <X className="size-4" />
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </Card>
  )
}

/* ───────── Selected cabin / vehicle info ───────── */
function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-ink-900/70 px-3.5 py-2.5">
      <dt className="text-[0.68rem] font-semibold tracking-wide text-slate uppercase">{label}</dt>
      <dd className="mt-0.5 font-semibold">{children}</dd>
    </div>
  )
}

export function SlotInfoPanel() {
  const selectedId = useParking((s) => s.selectedSlotId)
  const slot = useParking((s) => s.slots.find((x) => x.id === s.selectedSlotId))
  const activeIndex = useParking((s) => s.wheel.activeIndex)
  const retrieve = useParking((s) => s.retrieveVehicle)
  const toggleMaintenance = useParking((s) => s.toggleMaintenance)
  const cancelReservation = useParking((s) => s.cancelReservation)
  const eStop = useParking((s) => s.safety.eStop)
  const open = useUi((s) => s.open)
  const now = useNow(1000)

  if (!slot || !selectedId) {
    return (
      <Card aria-labelledby="slot-title">
        <SectionTitle id="slot-title" icon={<Car className="size-5" />} title="Cabin & vehicle details" />
        <div className="grid place-items-center gap-2 rounded-2xl border border-dashed border-[var(--line-strong)] px-4 py-8 text-center">
          <Crosshair className="size-8 text-slate" />
          <p className="font-medium">Select a gondola on the wheel</p>
          <p className="max-w-xs text-sm text-mist">Tap any cabin (`C-01`–`C-12`) to inspect its vehicle, rotation steps, and actions.</p>
        </div>
      </Card>
    )
  }

  const v = slot.vehicle
  const tone = slotTone(slot)
  const busy = !!slot.pendingOp
  const rot = shortestRotation(activeIndex, slot.index)
  const rotDesc = rot.steps === 0 ? 'At ground bay' : `${rot.steps} step${rot.steps > 1 ? 's' : ''} ${rot.dir?.toUpperCase()} (${Math.abs(rot.deltaDeg)}°)`

  const doRetrieve = async () => {
    if (!v) return
    const fee = parkingFee(now - v.entryTime)
    const ok = await confirmAction({
      title: 'Retrieve this vehicle?',
      body: `The giant wheel will rotate ${rot.steps === 0 ? '0 steps (already at ground)' : `${rot.steps} step(s) ${rot.dir?.toUpperCase()}`} to bring ${formatReg(v.reg)} (${slot.id}) down in ≈ ${mmss(retrievalSeconds(activeIndex, slot.index))}. Fee so far: ₹${fee}.`,
      confirmLabel: 'Retrieve now',
    })
    if (ok) retrieve(v.reg)
  }
  const doMaintenance = async () => {
    const ok = await confirmAction({
      title: slot.status === 'maintenance' ? 'Return cabin to rotation?' : 'Take cabin offline?',
      body: slot.status === 'maintenance' ? `${slot.id} will rejoin the Round Robin rotation pool.` : `${slot.id} will be skipped by Round Robin until restored.`,
      tone: 'warning',
      confirmLabel: slot.status === 'maintenance' ? 'Restore' : 'Take offline',
    })
    if (ok) toggleMaintenance(slot.id)
  }
  const doCancel = async () => {
    const ok = await confirmAction({
      title: 'Cancel this reservation?',
      body: `Cabin ${slot.id} reserved for ${slot.reservation ? formatReg(slot.reservation.reg) : 'a vehicle'} will return to Round Robin.`,
      tone: 'warning',
      confirmLabel: 'Cancel reservation',
      cancelLabel: 'Keep it',
    })
    if (ok) cancelReservation(slot.id)
  }

  return (
    <Card aria-labelledby="slot-title">
      <SectionTitle
        id="slot-title"
        icon={<Car className="size-5" />}
        title={`Cabin ${slot.id}`}
        subtitle={`${rotDesc} · ${slot.useCount} RR cycles`}
        action={<StatusPill tone={tone} pulse={busy}>{slotStatusLabel(slot)}</StatusPill>}
      />

      {v ? (
        <>
          <div className="mb-4 flex items-center gap-4 rounded-3xl bg-gradient-to-br from-ink-700/70 to-ink-800/70 p-4">
            <VehicleSprite type={v.type} color={v.color} className="w-24 shrink-0 sm:w-28" />
            <div>
              <NumberPlate reg={v.reg} size="lg" />
              <p className="mt-2 text-sm text-mist">{VEHICLE_SPECS[v.type].label} · {v.weight} kg</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-2.5">
            <Info label="Rotary cabin">{slot.id} (#{slot.cabinNumber}/12)</Info>
            <Info label="Distance">{rotDesc}</Info>
            <Info label="Entry time">{clock(v.entryTime)}</Info>
            <Info label="Parked for">{duration(now - v.entryTime)}</Info>
            <Info label="Status">{busy ? 'Rotating to gate…' : 'Secured upright'}</Info>
            <Info label="Fee so far">₹{parkingFee(now - v.entryTime)}</Info>
          </dl>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Button size="lg" onClick={doRetrieve} disabled={busy || eStop} icon={<LogOut className="size-5" />}>Retrieve</Button>
            <Button size="lg" variant="secondary" onClick={() => open('locate', { reg: v.reg })} icon={<Crosshair className="size-5" />}>Locate</Button>
          </div>
        </>
      ) : slot.status === 'reserved' && slot.reservation ? (
        <>
          <dl className="grid grid-cols-2 gap-2.5">
            <Info label="Reserved for"><NumberPlate reg={slot.reservation.reg} size="sm" /></Info>
            <Info label="Holder">{slot.reservation.holder}</Info>
            <Info label="Booked at">{clock(slot.reservation.createdAt)}</Info>
            <Info label="Expires in">{duration(slot.reservation.expiresAt - now)}</Info>
          </dl>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Button size="lg" onClick={() => open('park', { slotId: slot.id, reg: slot.reservation?.reg })} disabled={busy || eStop} icon={<Car className="size-5" />}>Park here</Button>
            <Button size="lg" variant="secondary" onClick={doCancel} disabled={busy} icon={<CalendarX2 className="size-5" />}>Cancel</Button>
          </div>
        </>
      ) : slot.status === 'maintenance' ? (
        <>
          <p className="rounded-2xl bg-coral-500/10 px-4 py-3 text-sm text-coral-400">
            This gondola is offline for maintenance and is automatically skipped by the Round Robin pointer.
          </p>
          <Button size="lg" variant="secondary" block className="mt-4" onClick={doMaintenance}>Return to rotation</Button>
        </>
      ) : (
        <>
          <p className="rounded-2xl bg-mint-400/10 px-4 py-3 text-sm text-mint-400">
            {busy ? 'The wheel is rotating this cabin to the ground bay.' : `Vacant · ${rotDesc} · est. boarding ≈ ${mmss(retrievalSeconds(activeIndex, slot.index))}`}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Button size="lg" onClick={() => open('park', { slotId: slot.id })} disabled={busy || eStop} icon={<Car className="size-5" />}>Park here</Button>
            <Button size="lg" variant="secondary" onClick={() => open('reserve', { slotId: slot.id })} disabled={busy} icon={<CalendarClock className="size-5" />}>Reserve</Button>
          </div>
          {!busy && (
            <Button size="sm" variant="ghost" block className="mt-2" onClick={doMaintenance}>
              Mark as under maintenance
            </Button>
          )}
        </>
      )}
    </Card>
  )
}

/* ───────── Parked vehicles list ───────── */
export function VehicleList() {
  const slots = useParking((s) => s.slots)
  const activeIndex = useParking((s) => s.wheel.activeIndex)
  const selectSlot = useParking((s) => s.selectSlot)
  const selectedId = useParking((s) => s.selectedSlotId)
  const now = useNow(1000)
  const vehicles = slots.filter((s) => s.vehicle).sort((a, b) => (b.vehicle?.entryTime ?? 0) - (a.vehicle?.entryTime ?? 0))

  return (
    <Card aria-labelledby="veh-title">
      <SectionTitle id="veh-title" icon={<Users className="size-5" />} title="Vehicles in tower" subtitle={`${vehicles.length} parked across ${TOTAL_CABINS} pallets`} />
      <div className="hidden grid-cols-[1.5fr_0.9fr_0.9fr_0.9fr_0.9fr] gap-3 px-3 pb-2 text-[0.68rem] font-semibold tracking-wide text-slate uppercase md:grid">
        <span>Registration</span><span>Type</span><span>Cabin</span><span>Shortest path</span><span>Status</span>
      </div>
      <ul className="space-y-2">
        {vehicles.map((s) => {
          const v = s.vehicle!
          const busy = !!s.pendingOp
          const rot = shortestRotation(activeIndex, s.index)
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => selectSlot(s.id)}
                aria-pressed={selectedId === s.id}
                className={cn(
                  'grid w-full grid-cols-2 items-center gap-x-3 gap-y-2 rounded-2xl border px-3 py-3 text-left transition-colors md:grid-cols-[1.5fr_0.9fr_0.9fr_0.9fr_0.9fr]',
                  selectedId === s.id ? 'border-volt-400 bg-volt-500/12' : 'border-[var(--line)] bg-ink-900/50 hover:bg-ink-800/80',
                )}
              >
                <span className="flex items-center gap-2">
                  <NumberPlate reg={v.reg} size="sm" />
                  {v.mine && <span className="rounded-md bg-mint-400/15 px-1.5 py-0.5 text-[0.62rem] font-bold text-mint-400">MINE</span>}
                </span>
                <span className="justify-self-end text-sm text-mist md:justify-self-start">{VEHICLE_SPECS[v.type].label}</span>
                <span className="text-sm font-semibold">{s.id}</span>
                <span className="justify-self-end text-xs text-mist md:justify-self-start tabular">
                  {rot.steps === 0 ? 'At bay' : `${rot.steps} ${rot.dir?.toUpperCase()} · ${duration(now - v.entryTime)}`}
                </span>
                <span className="col-span-2 md:col-span-1">
                  <StatusPill tone={busy ? 'blue' : 'green'} pulse={busy}>{busy ? 'In queue' : 'Parked'}</StatusPill>
                </span>
              </button>
            </li>
          )
        })}
        {!vehicles.length && <li className="rounded-2xl border border-dashed border-[var(--line-strong)] p-6 text-center text-mist">All cabins are vacant.</li>}
      </ul>
    </Card>
  )
}
