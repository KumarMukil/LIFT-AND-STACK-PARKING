import { motion } from 'framer-motion'
import {
  Activity,
  ArrowRight,
  ArrowUpDown,
  Bell,
  Car,
  CheckCircle2,
  ChevronRight,
  Clock,
  Layers,
  LogOut,
  PhoneCall,
  ScanSearch,
  ScrollText,
  Siren,
  Sparkles,
  Users,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { BuildingSchematic } from '../components/home/BuildingSchematic'
import { LiftShaft } from '../components/lift/LiftShaft'
import { useDoorState, useLiftEta } from '../components/lift/liftHooks'
import { useParkingCounts, useSystemState } from '../components/parking/parkingHelpers'
import { Button } from '../components/ui/Button'
import { AnimatedNumber, Card, Gauge, SectionTitle, StatusPill } from '../components/ui/primitives'
import { toneText, type Tone } from '../components/ui/tones'
import { CAPACITY_PERSONS } from '../engine/liftEngine'
import { allocateRoundRobin, TOTAL_CABINS } from '../engine/parkingEngine'
import { useNow } from '../hooks/useSimulation'
import { cn, floorLabel, floorName, greeting, mmss, timeAgo } from '../lib/utils'
import { liftCaption, useLift } from '../store/liftStore'
import { useNotifications } from '../store/notificationStore'
import { useParking } from '../store/parkingStore'
import { useSettings } from '../store/settingsStore'
import { confirmAction, useUi } from '../store/uiStore'

export default function HomePage() {
  const navigate = useNavigate()
  const now = useNow(15_000)
  const userName = useSettings((s) => s.userName)
  const open = useUi((s) => s.open)

  const lift = useLift()
  const door = useDoorState()
  const eta = useLiftEta(lift.userFloor)

  const slots = useParking((s) => s.slots)
  const parkOps = useParking((s) => s.ops)
  const safety = useParking((s) => s.safety)
  const rrPointer = useParking((s) => s.rrPointer)
  const activeCabin = useParking((s) => s.slots.find((x) => x.index === s.wheel.activeIndex)?.id ?? 'C-01')
  const parkCounts = useParkingCounts()
  const parkSys = useSystemState()
  const nextRrId = allocateRoundRobin(slots, rrPointer)?.slot.id ?? null

  const notices = useNotifications((s) => s.notices)
  const activity = useNotifications((s) => s.activity)
  const unread = notices.filter((n) => !n.read).length

  const liftCalls = lift.carCalls.length + lift.hallCalls.length
  const totalActiveOps = parkOps.length + (lift.phase !== 'idle' || liftCalls > 0 ? 1 : 0)

  // Real-time composite system health score
  let health = 100
  if (lift.emergency) health -= 45
  if (safety.eStop) health -= 45
  if (safety.obstacle) health -= 15
  health -= Math.min(20, parkCounts.maintenance * 5)
  health = Math.max(0, health)
  const healthTone: Tone = health < 60 ? 'red' : health < 90 ? 'amber' : 'green'

  const callLiftNow = () => {
    lift.hallCall(lift.userFloor, lift.userFloor === 9 ? 'down' : 'up')
  }

  const emergencyPrompt = async () => {
    const ok = await confirmAction({
      title: 'Request emergency assistance?',
      body: 'This will halt the lift at the nearest floor, open its doors and alert building security immediately.',
      tone: 'danger',
      confirmLabel: 'Call security',
    })
    if (ok) {
      lift.triggerEmergency()
      navigate('/lift')
    }
  }

  return (
    <div className="space-y-5">
      {/* ───────── Hero Welcome + Live Building Cutaway ───────── */}
      <section className="glass relative overflow-hidden rounded-[32px] p-5 sm:p-7" aria-label="Welcome and system overview">
        <div className="pointer-events-none absolute -top-28 -left-20 size-72 rounded-full bg-volt-500/20 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-16 -bottom-24 size-72 rounded-full bg-mint-400/12 blur-3xl" aria-hidden="true" />

        <div className="relative grid gap-6 lg:grid-cols-[1.15fr_1fr] lg:items-center">
          <div className="flex flex-col justify-between gap-5">
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <StatusPill tone={healthTone} pulse icon={<Sparkles className="size-3.5" />}>
                  {health >= 90 ? 'All subsystems optimal' : health >= 60 ? 'Attention recommended' : 'Critical alert active'}
                </StatusPill>
                <span className="rounded-full border border-[var(--line)] bg-ink-900/60 px-3 py-1 text-xs font-medium text-mist">
                  Tower A · Live control
                </span>
              </div>

              <h1 className="font-display text-3xl leading-[1.1] font-bold tracking-tight sm:text-4xl lg:text-[2.75rem]">
                {greeting(new Date(now))},{' '}
                <span className="text-gradient">{userName}</span>
              </h1>
              <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-mist sm:text-base">
                Monitor and operate Skyline Residences’ smart lift and automated stack parking tower in real time. Every control is accessible and synced live.
              </p>
            </div>

            {/* Health gauge + quick actions */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4 rounded-3xl border border-[var(--line)] bg-ink-900/60 p-3 pr-5">
                <Gauge
                  value={health}
                  max={100}
                  tone={healthTone}
                  size={74}
                  stroke={7}
                  label={`Overall system health ${health}%`}
                >
                  <span className={cn('font-display text-base font-bold tabular', toneText[healthTone])}>
                    {health}%
                  </span>
                </Gauge>
                <div>
                  <p className="text-[0.7rem] font-semibold tracking-wider text-slate uppercase">System health</p>
                  <p className="font-display text-lg font-semibold">
                    {health >= 90 ? 'Operational' : health >= 60 ? 'Degraded' : 'Halted'}
                  </p>
                  <p className="text-xs text-mist">
                    {parkCounts.available} bays free · Lift at {floorLabel(lift.floor)}
                  </p>
                </div>
              </div>

              <div className="flex flex-1 flex-wrap gap-2.5 sm:justify-end">
                <Button size="lg" onClick={callLiftNow} icon={<PhoneCall className="size-5" />}>
                  Call lift
                </Button>
                <Button size="lg" variant="secondary" onClick={() => open('park')} icon={<Car className="size-5" />}>
                  Park car
                </Button>
              </div>
            </div>
          </div>

          <BuildingSchematic />
        </div>
      </section>

      {/* ───────── 4 Live KPI Tiles ───────── */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Key live metrics">
        {[
          {
            label: 'Lift position',
            value: floorLabel(lift.floor),
            isNum: false,
            sub: lift.emergency ? 'Emergency active' : lift.phase === 'moving' ? `Moving ${lift.direction}` : `Doors ${door.label.toLowerCase()}`,
            tone: (lift.emergency ? 'red' : lift.phase === 'moving' ? 'blue' : 'green') as Tone,
            icon: ArrowUpDown,
            to: '/lift',
          },
          {
            label: 'Free parking bays',
            value: parkCounts.available,
            isNum: true,
            sub: `of ${parkCounts.total} total slots`,
            tone: (parkCounts.available <= 2 ? 'amber' : 'green') as Tone,
            icon: Car,
            to: '/parking',
          },
          {
            label: 'Active operations',
            value: totalActiveOps,
            isNum: true,
            sub: parkOps.length ? `Rotating to ${parkOps[0].slotId}` : liftCalls ? `${liftCalls} lift call(s)` : 'All idle · ready',
            tone: (totalActiveOps > 0 ? 'blue' : 'slate') as Tone,
            icon: Activity,
            to: parkOps.length ? '/parking' : '/lift',
          },
          {
            label: 'Unread alerts',
            value: unread,
            isNum: true,
            sub: unread ? 'Tap to review notices' : 'No pending alerts',
            tone: (unread > 0 ? 'amber' : 'green') as Tone,
            icon: Bell,
            action: () => open('notifications'),
          },
        ].map((kpi) => {
          const content = (
            <div className="glass group flex h-full min-h-[7.75rem] flex-col justify-between rounded-[26px] p-4 transition-colors hover:border-volt-400/50">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[0.72rem] font-semibold tracking-wide text-mist uppercase">{kpi.label}</span>
                <span className={cn('grid size-8 place-items-center rounded-xl bg-ink-800/90', toneText[kpi.tone])}>
                  <kpi.icon className="size-4" />
                </span>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div>
                  {kpi.isNum ? (
                    <AnimatedNumber value={kpi.value as number} className={cn('font-display text-3xl leading-none font-bold sm:text-4xl', toneText[kpi.tone])} />
                  ) : (
                    <p className={cn('font-display text-3xl leading-none font-bold tabular sm:text-4xl', toneText[kpi.tone])}>{kpi.value}</p>
                  )}
                  <p className="mt-1.5 text-xs text-mist">{kpi.sub}</p>
                </div>
                <ChevronRight className="size-4 shrink-0 text-slate transition-transform group-hover:translate-x-0.5 group-hover:text-fog" />
              </div>
            </div>
          )
          return kpi.to ? (
            <Link key={kpi.label} to={kpi.to} className="block rounded-[26px] outline-none">
              {content}
            </Link>
          ) : (
            <button key={kpi.label} type="button" onClick={kpi.action} className="block w-full rounded-[26px] text-left outline-none">
              {content}
            </button>
          )
        })}
      </section>

      {/* ───────── Quick-Access Controls Strip ───────── */}
      <Card aria-label="Quick access controls" className="p-3 sm:p-4">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { label: 'Call lift', sub: floorName(lift.userFloor), icon: PhoneCall, onClick: callLiftNow, cls: 'bg-volt-500/15 border-volt-500/40 text-volt-300 hover:bg-volt-500/25' },
            { label: 'Park vehicle', sub: 'Auto bay assign', icon: Car, onClick: () => open('park'), cls: 'bg-mint-400/12 border-mint-400/35 text-mint-400 hover:bg-mint-400/20' },
            { label: 'Retrieve car', sub: 'Exit delivery', icon: LogOut, onClick: () => open('retrieve'), cls: 'bg-ink-800/80 border-[var(--line-strong)] text-fog hover:border-volt-400/60' },
            { label: 'Find slot', sub: 'Best match', icon: ScanSearch, onClick: () => open('find'), cls: 'bg-ink-800/80 border-[var(--line-strong)] text-fog hover:border-volt-400/60' },
            { label: 'Emergency', sub: 'Lift SOS 24×7', icon: Siren, onClick: emergencyPrompt, cls: 'col-span-2 sm:col-span-2 lg:col-span-1 bg-coral-500/15 border-coral-400/45 text-coral-400 hover:bg-coral-500/25' },
          ].map((b) => (
            <motion.button
              key={b.label}
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={b.onClick}
              className={cn(
                'flex min-h-14 items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-colors',
                b.cls,
              )}
            >
              <b.icon className="size-5 shrink-0" />
              <span className="min-w-0">
                <span className="block truncate text-sm leading-tight font-semibold">{b.label}</span>
                <span className="block truncate text-[0.7rem] opacity-80">{b.sub}</span>
              </span>
            </motion.button>
          ))}
        </div>
      </Card>

      {/* ───────── Major Modules: Lift + Stack Parking ───────── */}
      <div className="grid gap-4 xl:grid-cols-2">
        {/* Smart Lift Module */}
        <Card aria-labelledby="mod-lift-title" className="flex flex-col">
          <SectionTitle
            id="mod-lift-title"
            icon={<ArrowUpDown className="size-5" />}
            title="Smart Lift Management"
            subtitle="Tower A · Lift 1 · B1 to Floor 9"
            action={
              <StatusPill tone={lift.emergency ? 'red' : lift.phase === 'idle' ? 'green' : 'blue'} pulse>
                {lift.emergency ? 'Emergency' : lift.phase === 'idle' ? 'Ready' : 'In service'}
              </StatusPill>
            }
          />

          <div className="grid flex-1 gap-4 sm:grid-cols-[12.5rem_1fr]">
            <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-ink-950/60 p-2">
              <LiftShaft compact />
            </div>

            <div className="flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="rounded-2xl bg-ink-900/70 p-3.5">
                  <p className="text-[0.68rem] font-semibold tracking-wider text-slate uppercase">Live status</p>
                  <p className="mt-1 font-display text-lg font-semibold leading-snug">{liftCaption(lift)}</p>
                  <p className="mt-0.5 text-xs text-mist">{floorName(lift.floor)}</p>
                </div>

                <dl className="grid grid-cols-2 gap-2.5 text-sm">
                  <div className="rounded-2xl bg-ink-900/60 p-3">
                    <dt className="flex items-center gap-1.5 text-[0.68rem] font-semibold text-slate uppercase">
                      <Clock className="size-3.5 text-volt-400" /> ETA to you
                    </dt>
                    <dd className="mt-1 font-display text-xl font-bold tabular">
                      {eta === null ? '—' : eta === 0 ? 'Here' : mmss(eta)}
                    </dd>
                  </div>
                  <div className="rounded-2xl bg-ink-900/60 p-3">
                    <dt className="flex items-center gap-1.5 text-[0.68rem] font-semibold text-slate uppercase">
                      <Users className="size-3.5 text-mint-400" /> Load
                    </dt>
                    <dd className="mt-1 font-display text-xl font-bold tabular">
                      {lift.passengers}/{CAPACITY_PERSONS}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <Button size="md" className="whitespace-nowrap px-3" onClick={callLiftNow} icon={<PhoneCall className="size-4.5 shrink-0" />}>
                  Call lift
                </Button>
                <Button
                  size="md"
                  variant="secondary"
                  className="whitespace-nowrap px-3"
                  onClick={() => navigate('/lift')}
                  icon={<ArrowRight className="size-4.5 shrink-0" />}
                >
                  Full panel
                </Button>
              </div>
            </div>
          </div>
        </Card>

        {/* Stack Parking Module (Giant Wheel + Round Robin) */}
        <Card aria-labelledby="mod-park-title" className="flex flex-col">
          <SectionTitle
            id="mod-park-title"
            icon={<Layers className="size-5" />}
            title="Rotary Stack Parking"
            subtitle={`Vertical rotary tower · ${TOTAL_CABINS} pallets · Round Robin`}
            action={<StatusPill tone={parkSys.tone} pulse={parkSys.pulse}>{parkSys.label}</StatusPill>}
          />

          <div className="flex flex-1 flex-col justify-between gap-4">
            {/* 12-Cabin Round Robin matrix */}
            <div className="rounded-2xl border border-[var(--line)] bg-ink-950/60 p-3.5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[0.68rem] font-semibold tracking-wider text-slate uppercase">
                <span>Cabin ring (C-01 → C-12)</span>
                <span className="text-mint-400 tabular">
                  {nextRrId ? `RR next: ${nextRrId}` : 'Wheel full'} · Bay: {activeCabin}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                {slots.map((s) => {
                  const isNext = s.id === nextRrId
                  const atBay = s.id === activeCabin
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        useParking.getState().selectSlot(s.id)
                        navigate('/parking')
                      }}
                      title={`${s.id} — ${s.status}${isNext ? ' (Next Round Robin)' : ''}`}
                      aria-label={`Inspect cabin ${s.id}, ${s.status}`}
                      className={cn(
                        'relative flex h-12 flex-col items-center justify-center rounded-xl border text-xs font-bold transition-transform hover:scale-[1.04]',
                        s.pendingOp && 'animate-pulse border-volt-300 bg-volt-400/40 text-white',
                        !s.pendingOp && s.status === 'vacant' && 'border-dashed border-mint-400/55 bg-mint-400/12 text-mint-400',
                        !s.pendingOp && s.status === 'occupied' && 'border-volt-500/50 bg-volt-500/30 text-volt-300',
                        !s.pendingOp && s.status === 'reserved' && 'border-amber-400/50 bg-amber-400/20 text-amber-400',
                        !s.pendingOp && s.status === 'maintenance' && 'border-coral-400/50 bg-coral-500/20 text-coral-400',
                        isNext && 'ring-2 ring-mint-400 shadow-glow-mint',
                        atBay && !isNext && 'ring-1 ring-volt-300',
                      )}
                    >
                      <span className="tabular">{s.id}</span>
                      <span className="text-[0.52rem] leading-none font-semibold opacity-80">
                        {isNext ? 'RR' : atBay ? 'BAY' : `${s.useCount}×`}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-white/6 pt-2.5 text-[0.7rem] text-mist">
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-mint-400" /> Available ({parkCounts.available})</span>
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-volt-500" /> Occupied ({parkCounts.occupied})</span>
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-amber-400" /> Reserved ({parkCounts.reserved})</span>
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-coral-400" /> Maint. ({parkCounts.maintenance})</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <Button size="md" onClick={() => open('park')} icon={<Car className="size-4.5" />}>
                Park
              </Button>
              <Button size="md" variant="secondary" onClick={() => open('retrieve')} icon={<LogOut className="size-4.5" />}>
                Retrieve
              </Button>
              <Button size="md" variant="secondary" onClick={() => navigate('/parking')} icon={<ArrowRight className="size-4.5" />}>
                Wheel
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* ───────── Recent Activity + Notifications Preview ───────── */}
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card aria-labelledby="recent-title">
          <SectionTitle
            id="recent-title"
            icon={<ScrollText className="size-5" />}
            title="Recent activities"
            subtitle="Live feed across lift and parking"
          />
          <ul className="space-y-2.5">
            {activity.slice(0, 6).map((item) => (
              <li key={item.id} className="flex items-start gap-3 rounded-2xl bg-ink-900/55 px-3.5 py-2.5">
                <span
                  className={cn(
                    'mt-1.5 size-2.5 shrink-0 rounded-full',
                    item.level === 'danger'
                      ? 'bg-coral-400'
                      : item.level === 'warning'
                        ? 'bg-amber-400'
                        : item.level === 'success'
                          ? 'bg-mint-400'
                          : 'bg-volt-400',
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-snug text-fog">{item.text}</p>
                  <p className="mt-0.5 text-[0.68rem] font-medium tracking-wider text-slate uppercase">
                    {item.system} · {timeAgo(item.ts, now)}
                  </p>
                </div>
              </li>
            ))}
            {!activity.length && <li className="py-6 text-center text-sm text-mist">No activity recorded yet.</li>}
          </ul>
        </Card>

        <Card aria-labelledby="notif-preview-title">
          <SectionTitle
            id="notif-preview-title"
            icon={<Bell className="size-5" />}
            title="Notifications"
            subtitle={unread ? `${unread} unread alert${unread > 1 ? 's' : ''}` : 'All caught up'}
            action={
              <Button size="sm" variant="secondary" onClick={() => open('notifications')}>
                View all
              </Button>
            }
          />
          <ul className="space-y-2.5">
            {notices.slice(0, 4).map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => open('notifications')}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition-colors hover:bg-ink-800/80',
                    n.read ? 'border-[var(--line)] bg-ink-900/40' : 'border-volt-500/35 bg-ink-900/75',
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl',
                      n.level === 'danger'
                        ? 'bg-coral-500/20 text-coral-400'
                        : n.level === 'warning'
                          ? 'bg-amber-400/15 text-amber-400'
                          : n.level === 'success'
                            ? 'bg-mint-400/15 text-mint-400'
                            : 'bg-volt-500/15 text-volt-400',
                    )}
                  >
                    <CheckCircle2 className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-fog">{n.title}</span>
                      {!n.read && <span className="size-2 shrink-0 rounded-full bg-volt-400" />}
                    </span>
                    {n.body && <span className="mt-0.5 block line-clamp-2 text-xs text-mist">{n.body}</span>}
                    <span className="mt-1 block text-[0.66rem] text-slate uppercase">{timeAgo(n.ts, now)}</span>
                  </span>
                </button>
              </li>
            ))}
            {!notices.length && <li className="py-6 text-center text-sm text-mist">No notifications right now.</li>}
          </ul>
        </Card>
      </div>
    </div>
  )
}
