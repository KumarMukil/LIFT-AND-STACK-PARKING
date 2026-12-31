import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, CalendarClock, Car, CheckCircle2, Loader2, ScanSearch, Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  HEAVY_THRESHOLD,
  TOTAL_CABINS,
  VEHICLE_SPECS,
  WEIGHT_LIMIT,
  allocateRoundRobin,
  formatReg,
  isFree,
  isValidReg,
  normalizeReg,
  parkingFee,
  retrievalSeconds,
  shortestRotation,
  type Slot,
  type VehicleType,
} from '../../engine/parkingEngine'
import { useNow } from '../../hooks/useSimulation'
import { clock, cn, duration, mmss } from '../../lib/utils'
import { useParking } from '../../store/parkingStore'
import { useSettings } from '../../store/settingsStore'
import { confirmAction, useUi } from '../../store/uiStore'
import { Button } from '../ui/Button'
import { Gauge, StatusPill } from '../ui/primitives'
import { NumberPlate } from '../parking/NumberPlate'
import { VehicleSprite } from '../parking/VehicleSprite'

const inputCls =
  'min-h-14 w-full rounded-2xl border-2 border-[var(--line-strong)] bg-ink-900 px-4 text-lg font-semibold tracking-wide text-fog placeholder:font-normal placeholder:text-slate focus:border-volt-400 focus:outline-none'

function Field({ label, htmlFor, error, hint, children }: { label: string; htmlFor?: string; error?: string | null; hint?: string; children: ReactNode }) {
  return (
    <div className="mb-4">
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-mist">
        {label}
      </label>
      {children}
      {error ? (
        <p id={htmlFor ? `${htmlFor}-err` : undefined} role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm text-coral-400">
          <AlertCircle className="size-4 shrink-0" /> {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-slate">{hint}</p>
      )}
    </div>
  )
}

function Busy({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="grid place-items-center gap-3 py-12 text-center" role="status" aria-live="polite">
      <span className="relative grid size-16 place-items-center rounded-full bg-volt-500/15 text-volt-400">
        <span className="absolute inset-0 animate-pulse-ring rounded-full text-volt-400" />
        <Loader2 className="size-8 animate-spin" />
      </span>
      <p className="font-display text-lg font-semibold">{title}</p>
      <p className="text-sm text-mist">{detail}</p>
    </div>
  )
}

function Success({ title, detail, children }: { title: string; detail: ReactNode; children: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="py-4 text-center" role="status" aria-live="polite">
      <motion.span
        initial={{ scale: 0, rotate: -40 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 14 }}
        className="mx-auto grid size-20 place-items-center rounded-full bg-mint-400 text-ink-950 shadow-glow-mint"
      >
        <CheckCircle2 className="size-11" />
      </motion.span>
      <h3 className="mt-4 font-display text-2xl font-bold">{title}</h3>
      <div className="mt-1.5 text-mist">{detail}</div>
      <div className="mt-6 grid gap-3">{children}</div>
    </motion.div>
  )
}

/* ───────── 12-Cabin Rotary Picker ───────── */
function SlotPicker({
  value,
  onChange,
  canPick,
}: {
  value: string | null
  onChange: (id: string) => void
  canPick: (s: Slot) => boolean
}) {
  const slots = useParking((s) => s.slots)
  const rrPointer = useParking((s) => s.rrPointer)
  const rrNextId = allocateRoundRobin(slots, rrPointer)?.slot.id ?? null

  return (
    <div className="rounded-3xl border border-[var(--line)] bg-ink-950/60 p-3" role="group" aria-label="Choose a rotary cabin">
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
        {slots.map((s) => {
          const ok = canPick(s)
          const sel = value === s.id
          const isNext = s.id === rrNextId
          return (
            <button
              key={s.id}
              type="button"
              disabled={!ok}
              onClick={() => onChange(s.id)}
              aria-pressed={sel}
              aria-label={`Cabin ${s.id} ${ok ? 'available' : s.status}${isNext ? ', next Round Robin' : ''}`}
              className={cn(
                'relative flex min-h-12 flex-col items-center justify-center rounded-xl border text-xs font-bold transition-all',
                sel
                  ? 'border-volt-400 bg-volt-500 text-white shadow-glow'
                  : ok
                    ? 'border-dashed border-mint-400/60 bg-mint-400/8 text-mint-400 hover:bg-mint-400/20'
                    : s.status === 'reserved'
                      ? 'hatch border-amber-400/30 text-amber-400/50'
                      : s.status === 'maintenance'
                        ? 'hatch-coral border-coral-400/30 text-coral-400/50'
                        : 'border-white/8 bg-ink-800/60 text-slate/60',
                !ok && 'cursor-not-allowed',
              )}
            >
              <span>{s.id}</span>
              {isNext && ok && !sel && (
                <span className="text-[0.52rem] leading-none font-extrabold text-mint-400">RR NEXT</span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function TypePicker({ value, onChange }: { value: VehicleType; onChange: (t: VehicleType) => void }) {
  const types = Object.keys(VEHICLE_SPECS) as VehicleType[]
  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Vehicle type">
      {types.map((t) => {
        const active = t === value
        const over = VEHICLE_SPECS[t].weight > WEIGHT_LIMIT
        return (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(t)}
            className={cn(
              'flex min-h-[5.5rem] flex-col items-center justify-center gap-1 rounded-2xl border-2 px-1 py-2 transition-all',
              active ? 'border-volt-400 bg-volt-500/15 shadow-glow' : 'border-[var(--line)] bg-ink-900/60 hover:border-volt-400/50',
            )}
          >
            <VehicleSprite type={t} color={active ? '#4cc9ff' : '#7385b3'} className="w-12" />
            <span className="text-xs leading-none font-semibold">{VEHICLE_SPECS[t].label}</span>
            <span className={cn('text-[0.65rem] leading-none', over ? 'text-coral-400' : 'text-slate')}>{VEHICLE_SPECS[t].weight} kg</span>
          </button>
        )
      })}
    </div>
  )
}

function useDelayed() {
  const ref = useRef<number | null>(null)
  useEffect(() => () => { if (ref.current) window.clearTimeout(ref.current) }, [])
  return (fn: () => void, ms: number) => {
    ref.current = window.setTimeout(fn, ms)
  }
}

/* ═════════════════ PARK ═════════════════ */
export function ParkForm({ slotId, reg: initialReg }: { slotId?: string; reg?: string }) {
  const slots = useParking((s) => s.slots)
  const rrPointer = useParking((s) => s.rrPointer)
  const activeIndex = useParking((s) => s.wheel.activeIndex)
  const park = useParking((s) => s.parkVehicle)
  const speed = useSettings((s) => s.speed)
  const close = useUi((s) => s.close)
  const navigate = useNavigate()
  const later = useDelayed()

  const [reg, setReg] = useState(initialReg ? formatReg(initialReg) : '')
  const [type, setType] = useState<VehicleType>('sedan')
  const [manual, setManual] = useState(!!slotId)
  const [chosen, setChosen] = useState<string | null>(slotId ?? null)
  const [touched, setTouched] = useState(false)
  const [phase, setPhase] = useState<'form' | 'loading' | 'done'>('form')
  const [error, setError] = useState<string | null>(null)
  const [assigned, setAssigned] = useState<string | null>(null)

  const norm = normalizeReg(reg)
  const regError = touched && !isValidReg(norm) ? 'Enter a valid number, e.g. MH12AB1234' : null
  const weight = VEHICLE_SPECS[type].weight
  const overLimit = weight > WEIGHT_LIMIT
  const rrPick = useMemo(() => allocateRoundRobin(slots, rrPointer), [slots, rrPointer])
  const canSubmit = isValidReg(norm) && !overLimit && (manual ? !!chosen : !!rrPick)

  const submit = () => {
    setTouched(true)
    if (!canSubmit) return
    setError(null)
    setPhase('loading')
    later(() => {
      const r = park({ reg: norm, type, slotId: manual ? (chosen ?? undefined) : undefined })
      if (r.ok) {
        setAssigned(r.slotId)
        setPhase('done')
      } else {
        setError(r.error)
        setPhase('form')
      }
    }, 950 / speed)
  }

  if (phase === 'loading') return <Busy title="Allocating via Round Robin…" detail="Checking balance weight, pointer ring & wheel path" />
  if (phase === 'done' && assigned) {
    const slot = slots.find((x) => x.id === assigned)
    const rot = slot ? shortestRotation(activeIndex, slot.index) : { steps: 0, dir: null }
    return (
      <Success
        title="Queued for rotary tower"
        detail={
          <>
            <strong className="text-fog">{formatReg(norm)}</strong> assigned to pallet{' '}
            <strong className="text-mint-400">{assigned}</strong>
            {rot.steps > 0 ? ` · rotating ${rot.steps} step(s) ${rot.dir?.toUpperCase()}` : ' · already at mesh gate'}
          </>
        }
      >
        <Button size="lg" onClick={() => { close(); navigate('/parking') }}>Watch tower rotate</Button>
        <Button size="lg" variant="secondary" onClick={close}>Done</Button>
      </Success>
    )
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit() }} noValidate>
      <Field label="Registration number" htmlFor="park-reg" error={regError} hint="Indian format · letters & digits only">
        <input
          id="park-reg"
          data-autofocus
          value={reg}
          onChange={(e) => setReg(e.target.value.toUpperCase())}
          onBlur={() => setTouched(true)}
          placeholder="MH12AB1234"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={14}
          aria-invalid={!!regError}
          aria-describedby={regError ? 'park-reg-err' : undefined}
          className={cn(inputCls, regError && 'border-coral-400')}
        />
        <div className="mt-2.5"><NumberPlate reg={norm} size="md" /></div>
      </Field>

      <Field label="Vehicle type">
        <TypePicker value={type} onChange={setType} />
      </Field>

      <div className="mb-4 flex items-center gap-4 rounded-3xl bg-ink-900/70 p-4">
        <Gauge value={Math.min(weight, WEIGHT_LIMIT)} max={WEIGHT_LIMIT} tone={overLimit ? 'red' : weight > HEAVY_THRESHOLD ? 'amber' : 'green'} size={70} stroke={7} label={`Vehicle weight ${weight} kg`}>
          <span className="font-display text-xs font-bold">{weight}</span>
        </Gauge>
        <div className="text-sm">
          <p className="font-semibold">{overLimit ? 'Exceeds gondola limit' : 'Weight check passed'}</p>
          <p className={cn(overLimit ? 'text-coral-400' : 'text-mist')}>
            {overLimit
              ? `${weight} kg > ${WEIGHT_LIMIT} kg limit. Cannot board the wheel.`
              : weight > HEAVY_THRESHOLD
                ? `Heavy vehicle — counter-balance verified (${weight} kg).`
                : `${weight} kg of ${WEIGHT_LIMIT} kg per cabin.`}
          </p>
        </div>
      </div>

      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-mist">Rotary cabin</p>
          <p className="text-sm">
            {manual ? (
              chosen ? <>Chosen <strong className="text-volt-300">{chosen}</strong></> : 'Pick a cabin below'
            ) : rrPick ? (
              <>Round Robin pick <strong className="text-mint-400">{rrPick.slot.id}</strong> · next in ring</>
            ) : (
              <span className="text-coral-400">All 12 cabins full</span>
            )}
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => setManual(!manual)} aria-pressed={manual}>
          {manual ? 'Use Round Robin' : 'Choose cabin'}
        </Button>
      </div>

      {manual && (
        <div className="mb-4">
          <SlotPicker
            value={chosen}
            onChange={setChosen}
            canPick={(s) => isFree(s) || (s.status === 'reserved' && !s.pendingOp && s.reservation?.reg === norm)}
          />
        </div>
      )}

      <AnimatePresence>
        {error && (
          <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} role="alert" className="mb-4 flex items-start gap-2 overflow-hidden rounded-2xl bg-coral-500/12 px-4 py-3 text-sm text-coral-400">
            <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
          </motion.p>
        )}
      </AnimatePresence>

      <Button type="submit" size="lg" block disabled={!canSubmit} icon={<Car className="size-5" />}>
        Park in rotary tower
      </Button>
    </form>
  )
}

/* ═════════════════ RETRIEVE ═════════════════ */
export function RetrieveForm() {
  const slots = useParking((s) => s.slots)
  const activeIndex = useParking((s) => s.wheel.activeIndex)
  const retrieve = useParking((s) => s.retrieveVehicle)
  const speed = useSettings((s) => s.speed)
  const close = useUi((s) => s.close)
  const navigate = useNavigate()
  const later = useDelayed()
  const now = useNow(1000)
  const [q, setQ] = useState('')
  const [phase, setPhase] = useState<'list' | 'loading' | 'done'>('list')
  const [picked, setPicked] = useState<Slot | null>(null)

  const list = slots
    .filter((s) => s.vehicle && !s.pendingOp)
    .filter((s) => !q || s.vehicle!.reg.includes(normalizeReg(q)))
    .sort((a, b) => Number(!!b.vehicle?.mine) - Number(!!a.vehicle?.mine))

  const choose = async (s: Slot) => {
    const v = s.vehicle!
    const rot = shortestRotation(activeIndex, s.index)
    const ok = await confirmAction({
      title: 'Retrieve this vehicle?',
      body: `Rotate wheel ${rot.steps === 0 ? '0 steps' : `${rot.steps} step(s) ${rot.dir?.toUpperCase()}`} to bring ${formatReg(v.reg)} (${s.id}) down in ≈ ${mmss(retrievalSeconds(activeIndex, s.index))}. Fee so far: ₹${parkingFee(now - v.entryTime)}.`,
      confirmLabel: 'Retrieve now',
    })
    if (!ok) return
    setPicked(s)
    setPhase('loading')
    later(() => {
      const r = retrieve(v.reg)
      setPhase(r.ok ? 'done' : 'list')
    }, 850 / speed)
  }

  if (phase === 'loading') return <Busy title="Scheduling in Round Robin…" detail="Calculating shortest CW/CCW rotation path" />
  if (phase === 'done' && picked?.vehicle)
    return (
      <Success title="Retrieval started" detail={<>{formatReg(picked.vehicle.reg)} in <strong className="text-mint-400">{picked.id}</strong> is rotating to the ground bay.</>}>
        <Button size="lg" onClick={() => { close(); navigate('/parking') }}>Watch wheel rotate</Button>
        <Button size="lg" variant="secondary" onClick={close}>Done</Button>
      </Success>
    )

  return (
    <div>
      <div className="relative mb-4">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate" />
        <input data-autofocus aria-label="Search by registration" value={q} onChange={(e) => setQ(e.target.value.toUpperCase())} placeholder="Search registration…" className={cn(inputCls, 'pl-12')} autoComplete="off" />
      </div>
      <ul className="space-y-2">
        {list.map((s) => {
          const rot = shortestRotation(activeIndex, s.index)
          return (
            <li key={s.id}>
              <button type="button" onClick={() => choose(s)} className="flex w-full items-center gap-3 rounded-2xl border border-[var(--line)] bg-ink-900/60 p-3 text-left transition-colors hover:border-volt-400/60 hover:bg-ink-800">
                <VehicleSprite type={s.vehicle!.type} color={s.vehicle!.color} className="w-16 shrink-0" />
                <span className="min-w-0 flex-1">
                  <NumberPlate reg={s.vehicle!.reg} size="sm" />
                  <span className="mt-1 block text-xs text-mist">
                    {s.id} · {rot.steps === 0 ? 'at bay' : `${rot.steps} ${rot.dir?.toUpperCase()}`} · {duration(now - s.vehicle!.entryTime)}
                  </span>
                </span>
                {s.vehicle!.mine && <StatusPill tone="green" icon={<span />}>Mine</StatusPill>}
              </button>
            </li>
          )
        })}
        {!list.length && <li className="rounded-2xl border border-dashed border-[var(--line-strong)] p-8 text-center text-mist">No matching vehicles available for retrieval.</li>}
      </ul>
    </div>
  )
}

/* ═════════════════ RESERVE ═════════════════ */
export function ReserveForm({ slotId }: { slotId?: string }) {
  const reserve = useParking((s) => s.reserveSlot)
  const speed = useSettings((s) => s.speed)
  const userName = useSettings((s) => s.userName)
  const close = useUi((s) => s.close)
  const navigate = useNavigate()
  const later = useDelayed()
  const [chosen, setChosen] = useState<string | null>(slotId ?? null)
  const [holder, setHolder] = useState(userName)
  const [reg, setReg] = useState('')
  const [minutes, setMinutes] = useState(60)
  const [touched, setTouched] = useState(false)
  const [phase, setPhase] = useState<'form' | 'loading' | 'done'>('form')
  const [error, setError] = useState<string | null>(null)

  const norm = normalizeReg(reg)
  const regError = touched && !isValidReg(norm) ? 'Enter a valid number, e.g. MH12AB1234' : null
  const ok = !!chosen && isValidReg(norm) && holder.trim().length > 0

  const submit = () => {
    setTouched(true)
    if (!ok || !chosen) return
    setError(null)
    setPhase('loading')
    later(() => {
      const r = reserve({ slotId: chosen, holder, reg: norm, minutes })
      if (r.ok) setPhase('done')
      else {
        setError(r.error)
        setPhase('form')
      }
    }, 850 / speed)
  }

  if (phase === 'loading') return <Busy title="Reserving cabin…" detail="Locking gondola from Round Robin rotation" />
  if (phase === 'done')
    return (
      <Success title="Cabin reserved" detail={<><strong className="text-amber-400">{chosen}</strong> is held for {formatReg(norm)} for {duration(minutes * 60_000)}.</>}>
        <Button size="lg" onClick={() => { close(); navigate('/parking') }}>View on wheel</Button>
        <Button size="lg" variant="secondary" onClick={close}>Done</Button>
      </Success>
    )

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit() }} noValidate>
      <p className="mb-2 text-sm font-semibold text-mist">1 · Choose a vacant cabin {chosen && <span className="text-volt-300">— {chosen}</span>}</p>
      <div className="mb-5"><SlotPicker value={chosen} onChange={setChosen} canPick={isFree} /></div>

      <Field label="Reserved for (name)" htmlFor="res-name">
        <input id="res-name" value={holder} onChange={(e) => setHolder(e.target.value)} className={inputCls} autoComplete="name" />
      </Field>
      <Field label="Vehicle registration" htmlFor="res-reg" error={regError}>
        <input id="res-reg" data-autofocus={slotId ? true : undefined} value={reg} onChange={(e) => setReg(e.target.value.toUpperCase())} onBlur={() => setTouched(true)} placeholder="MH12AB1234" className={cn(inputCls, regError && 'border-coral-400')} autoCapitalize="characters" autoComplete="off" maxLength={14} aria-invalid={!!regError} />
      </Field>

      <p className="mb-2 text-sm font-semibold text-mist">Hold for</p>
      <div className="mb-5 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Reservation duration">
        {[30, 60, 120, 240].map((m) => (
          <button key={m} type="button" role="radio" aria-checked={minutes === m} onClick={() => setMinutes(m)} className={cn('min-h-12 rounded-2xl border-2 text-sm font-bold transition-colors', minutes === m ? 'border-volt-400 bg-volt-500/20 text-volt-300' : 'border-[var(--line)] bg-ink-900/60 text-mist hover:border-volt-400/50')}>
            {m < 60 ? `${m} min` : `${m / 60} hr`}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mb-4 rounded-2xl bg-coral-500/12 px-4 py-3 text-sm text-coral-400">{error}</p>}
      <Button type="submit" size="lg" block disabled={!ok} icon={<CalendarClock className="size-5" />}>Confirm reservation</Button>
    </form>
  )
}

/* ═════════════════ FIND (Round Robin order) ═════════════════ */
export function FindForm() {
  const find = useParking((s) => s.findAvailable)
  const activeIndex = useParking((s) => s.wheel.activeIndex)
  const speed = useSettings((s) => s.speed)
  const close = useUi((s) => s.close)
  const open = useUi((s) => s.open)
  const navigate = useNavigate()
  const later = useDelayed()
  const [type, setType] = useState<VehicleType>('sedan')
  const [phase, setPhase] = useState<'form' | 'loading' | 'done'>('form')
  const [results, setResults] = useState<Slot[]>([])

  const run = () => {
    setPhase('loading')
    later(() => {
      setResults(find(type))
      setPhase('done')
    }, 850 / speed)
  }

  if (phase === 'loading') return <Busy title={`Scanning ${TOTAL_CABINS} rotary cabins…`} detail="Checking circular Round Robin order from active pointer" />
  if (phase === 'done')
    return (
      <div>
        {results.length ? (
          <>
            <p className="mb-3 text-sm text-mist">Next vacant cabins in <strong className="text-fog">Round Robin order</strong>:</p>
            <ul className="space-y-2">
              {results.map((s, i) => {
                const rot = shortestRotation(activeIndex, s.index)
                return (
                  <li key={s.id} className={cn('flex items-center gap-3 rounded-2xl border p-3.5', i === 0 ? 'border-mint-400/60 bg-mint-400/10' : 'border-[var(--line)] bg-ink-900/60')}>
                    <span className="grid size-12 place-items-center rounded-2xl bg-ink-700 font-display text-sm font-bold">{s.id}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{i === 0 ? 'RR next pick' : `RR #${i + 1}`} · {s.useCount} cycles</p>
                      <p className="text-sm text-mist">
                        {rot.steps === 0 ? 'Already at ground bay' : `${rot.steps} step(s) ${rot.dir?.toUpperCase()} (${Math.abs(rot.deltaDeg)}°)`}
                      </p>
                    </div>
                    <Button size="sm" onClick={() => open('park', { slotId: s.id })}>Park</Button>
                  </li>
                )
              })}
            </ul>
            <div className="mt-5 grid gap-3">
              <Button size="lg" onClick={() => { close(); navigate('/parking') }}>Show on wheel</Button>
              <Button size="lg" variant="secondary" onClick={() => setPhase('form')}>Search again</Button>
            </div>
          </>
        ) : (
          <div className="py-8 text-center">
            <p className="font-semibold">All cabins occupied</p>
            <p className="mt-1 text-sm text-mist">The giant wheel is full right now. Try again shortly.</p>
            <Button size="lg" variant="secondary" className="mt-5" onClick={() => setPhase('form')}>Back</Button>
          </div>
        )}
      </div>
    )

  return (
    <div>
      <p className="mb-3 text-sm font-semibold text-mist">What are you parking?</p>
      <TypePicker value={type} onChange={setType} />
      <Button size="lg" block className="mt-5" onClick={run} icon={<ScanSearch className="size-5" />} data-autofocus>
        Find next Round Robin cabin
      </Button>
    </div>
  )
}

/* ═════════════════ LOCATE ═════════════════ */
export function LocateForm({ reg: initial }: { reg?: string }) {
  const slots = useParking((s) => s.slots)
  const activeIndex = useParking((s) => s.wheel.activeIndex)
  const locate = useParking((s) => s.locateVehicle)
  const close = useUi((s) => s.close)
  const navigate = useNavigate()
  const [q, setQ] = useState(initial ?? '')

  const go = (reg: string) => {
    if (locate(reg)) {
      close()
      navigate('/parking')
    }
  }
  const list = slots.filter((s) => s.vehicle && (!q || s.vehicle.reg.includes(normalizeReg(q))))

  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); go(q) }} className="relative mb-4">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate" />
        <input data-autofocus aria-label="Registration number" value={q} onChange={(e) => setQ(e.target.value.toUpperCase())} placeholder="Type registration & press Enter" className={cn(inputCls, 'pl-12')} autoComplete="off" />
      </form>
      <ul className="space-y-2">
        {list.map((s) => {
          const rot = shortestRotation(activeIndex, s.index)
          return (
            <li key={s.id}>
              <button type="button" onClick={() => go(s.vehicle!.reg)} className="flex w-full items-center gap-3 rounded-2xl border border-[var(--line)] bg-ink-900/60 p-3 text-left transition-colors hover:border-volt-400/60 hover:bg-ink-800">
                <VehicleSprite type={s.vehicle!.type} color={s.vehicle!.color} className="w-14 shrink-0" />
                <span className="min-w-0 flex-1">
                  <NumberPlate reg={s.vehicle!.reg} size="sm" />
                  <span className="mt-1 block text-xs text-mist">
                    {rot.steps === 0 ? 'At ground bay' : `${rot.steps} ${rot.dir?.toUpperCase()} from ground`} · since {clock(s.vehicle!.entryTime)}
                  </span>
                </span>
                <span className="font-display font-bold text-volt-300">{s.id}</span>
              </button>
            </li>
          )
        })}
        {!list.length && <li className="rounded-2xl border border-dashed border-[var(--line-strong)] p-8 text-center text-mist">No vehicle matches “{q}”.</li>}
      </ul>
    </div>
  )
}

/* ═════════════════ CANCEL ═════════════════ */
export function CancelForm() {
  const slots = useParking((s) => s.slots)
  const cancel = useParking((s) => s.cancelReservation)
  const now = useNow(1000)
  const list = slots.filter((s) => s.status === 'reserved' && s.reservation && !s.pendingOp)

  const ask = async (s: Slot) => {
    const ok = await confirmAction({
      title: 'Cancel this reservation?',
      body: `Cabin ${s.id} held for ${formatReg(s.reservation!.reg)} (${s.reservation!.holder}) will return to the Round Robin pool.`,
      tone: 'warning',
      confirmLabel: 'Cancel reservation',
      cancelLabel: 'Keep it',
    })
    if (ok) cancel(s.id)
  }

  return (
    <ul className="space-y-2">
      <AnimatePresence initial={false}>
        {list.map((s) => (
          <motion.li key={s.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: 40 }} className="flex items-center gap-3 rounded-2xl border border-amber-400/35 bg-amber-400/8 p-3.5">
            <span className="grid size-12 place-items-center rounded-2xl bg-ink-700 font-display text-sm font-bold text-amber-400">{s.id}</span>
            <div className="min-w-0 flex-1">
              <NumberPlate reg={s.reservation!.reg} size="sm" />
              <p className="mt-1 text-xs text-mist">{s.reservation!.holder} · expires in {duration(s.reservation!.expiresAt - now)}</p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => ask(s)}>Cancel</Button>
          </motion.li>
        ))}
      </AnimatePresence>
      {!list.length && <li className="rounded-2xl border border-dashed border-[var(--line-strong)] p-8 text-center text-mist">There are no active reservations.</li>}
    </ul>
  )
}
