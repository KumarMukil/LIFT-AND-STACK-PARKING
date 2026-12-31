import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDown, ArrowUp, Clock, DoorClosed, DoorOpen, Minus, ShieldCheck, Siren, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import {
  CAPACITY_KG,
  CAPACITY_PERSONS,
  KG_PER_PERSON,
} from '../../engine/liftEngine'
import { cn, floorLabel, floorName, mmss } from '../../lib/utils'
import { liftCaption, useLift } from '../../store/liftStore'
import { Card, Gauge, StatusPill } from '../ui/primitives'
import { toneText, type Tone } from '../ui/tones'
import { WheelchairIcon } from '../ui/icons'
import { nextStopOf, useDoorState, useLiftEta } from './liftHooks'

/* ───────── Big digital floor indicator ───────── */
export function LiftDisplay() {
  const s = useLift()
  const eta = useLiftEta(s.userFloor)
  const caption = liftCaption(s)
  const moving = s.phase === 'moving'
  const next = nextStopOf(s)

  return (
    <Card aria-label="Lift status display" className="relative overflow-hidden">
      <div className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-volt-500/20 blur-3xl" aria-hidden="true" />
      <div className="relative flex items-stretch gap-4">
        {/* seven-segment style display */}
        <div
          className={cn(
            'relative flex w-32 shrink-0 flex-col items-center justify-center overflow-hidden rounded-3xl border bg-black py-3 sm:w-40',
            s.emergency ? 'border-coral-400 shadow-glow-coral' : 'border-mint-400/40 shadow-glow-mint',
          )}
          role="img"
          aria-label={`Current floor ${floorName(s.floor)}`}
        >
          <div className="absolute inset-0 opacity-30 [background:repeating-linear-gradient(0deg,transparent_0_3px,rgb(255_255_255/0.06)_3px_4px)]" aria-hidden="true" />
          <span className="text-[0.65rem] font-semibold tracking-[0.25em] text-slate uppercase">Floor</span>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={s.floor}
              initial={{ y: s.direction === 'down' ? -30 : 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: s.direction === 'down' ? 30 : -30, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              className={cn(
                'font-display text-7xl leading-none font-bold tabular sm:text-8xl',
                s.emergency ? 'text-coral-400 drop-shadow-[0_0_14px_rgb(255_107_122/0.8)]' : 'text-mint-400 drop-shadow-[0_0_14px_rgb(46_230_166/0.8)]',
              )}
            >
              {floorLabel(s.floor)}
            </motion.span>
          </AnimatePresence>
          <div className="mt-1 flex h-6 items-center gap-1 text-mint-400" aria-hidden="true">
            {moving && s.direction === 'up' && <ArrowUp className="size-5 animate-chevron-up" strokeWidth={3} />}
            {moving && s.direction === 'down' && <ArrowDown className="size-5 animate-chevron-down" strokeWidth={3} />}
            {!moving && <Minus className="size-5 text-slate" />}
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
          <div>
            <div className="mb-2 flex flex-wrap gap-2">
              {s.emergency ? (
                <StatusPill tone="red" pulse>Emergency</StatusPill>
              ) : moving ? (
                <StatusPill tone="blue" pulse>Moving {s.direction}</StatusPill>
              ) : (
                <StatusPill tone="green" pulse>{s.phase === 'idle' ? 'Idle · ready' : 'At floor'}</StatusPill>
              )}
              {s.wheelchair && (
                <StatusPill tone="blue" icon={<WheelchairIcon className="size-3.5" />}>Assist</StatusPill>
              )}
            </div>
            <p className="font-display text-xl leading-tight font-semibold sm:text-2xl" aria-live="polite">
              {caption}
            </p>
            <p className="mt-1 text-sm text-mist">{floorName(s.floor)}</p>
          </div>

          <dl className="grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-2xl bg-ink-900/70 px-3 py-2">
              <dt className="text-[0.7rem] font-medium tracking-wide text-slate uppercase">Next stop</dt>
              <dd className="font-display text-lg font-semibold">{next === null ? '—' : floorLabel(next)}</dd>
            </div>
            <div className="rounded-2xl bg-ink-900/70 px-3 py-2">
              <dt className="text-[0.7rem] font-medium tracking-wide text-slate uppercase">Arrives at you</dt>
              <dd className="font-display text-lg font-semibold tabular">
                {eta === null ? '—' : eta === 0 ? 'Here' : mmss(eta)}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </Card>
  )
}

/* ───────── 6 status tiles ───────── */
function Tile({
  icon,
  label,
  value,
  sub,
  tone,
  children,
}: {
  icon: ReactNode
  label: string
  value: string
  sub?: string
  tone: Tone
  children?: ReactNode
}) {
  return (
    <div className="glass flex min-h-[7.5rem] flex-col justify-between rounded-3xl p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[0.72rem] font-semibold tracking-wide text-mist uppercase">
          <span className={toneText[tone]}>{icon}</span>
          {label}
        </span>
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p className={cn('font-display text-2xl leading-none font-bold', toneText[tone])}>{value}</p>
          {sub && <p className="mt-1.5 text-[0.8rem] leading-snug text-mist">{sub}</p>}
        </div>
        {children}
      </div>
    </div>
  )
}

export function LiftStatusGrid() {
  const s = useLift()
  const door = useDoorState()
  const eta = useLiftEta(s.userFloor)
  const busy = s.phase !== 'idle' || s.carCalls.length + s.hallCalls.length > 0
  const kg = s.passengers * KG_PER_PERSON
  const loadTone: Tone = s.passengers >= CAPACITY_PERSONS ? 'red' : s.passengers >= 6 ? 'amber' : 'green'

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      <Tile
        icon={<ShieldCheck className="size-4" />}
        label="Availability"
        value={s.emergency ? 'Offline' : busy ? 'In service' : 'Available'}
        sub={s.emergency ? 'Halted for safety' : busy ? `${s.carCalls.length + s.hallCalls.length} call(s) queued` : 'No waiting calls'}
        tone={s.emergency ? 'red' : busy ? 'blue' : 'green'}
      />
      <Tile
        icon={door.open ? <DoorOpen className="size-4" /> : <DoorClosed className="size-4" />}
        label="Doors"
        value={door.label}
        sub={door.open ? 'Safe to enter / exit' : 'Stand clear of doors'}
        tone={door.tone}
      />
      <Tile
        icon={<Users className="size-4" />}
        label="Occupancy"
        value={`${s.passengers} / ${CAPACITY_PERSONS}`}
        sub={`${kg} of ${CAPACITY_KG} kg`}
        tone={loadTone}
      >
        <Gauge value={s.passengers} max={CAPACITY_PERSONS} tone={loadTone} size={54} stroke={6} label={`Occupancy ${s.passengers} of ${CAPACITY_PERSONS}`} />
      </Tile>
      <Tile
        icon={<Siren className="size-4" />}
        label="Emergency"
        value={s.emergency ? 'ACTIVE' : 'Normal'}
        sub={s.emergency ? 'Operator engaged' : 'No alarms raised'}
        tone={s.emergency ? 'red' : 'green'}
      />
      <Tile
        icon={<Clock className="size-4" />}
        label="Wait time"
        value={eta === null ? '—' : eta === 0 ? 'Here now' : mmss(eta)}
        sub={`To ${floorName(s.userFloor)}`}
        tone={eta !== null && eta > 25 ? 'amber' : 'blue'}
      />
      <Tile
        icon={<WheelchairIcon className="size-4" />}
        label="Accessibility"
        value={s.wheelchair ? 'Assist on' : 'Accessible'}
        sub={s.wheelchair ? 'Extended door time' : 'Wheelchair ready · braille keypad'}
        tone="green"
      />
    </div>
  )
}
