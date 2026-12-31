import { motion } from 'framer-motion'
import {
  AlertOctagon,
  Check,
  DoorClosed,
  DoorOpen,
  Lock,
  Scale,
  ScanLine,
  ShieldCheck,
  Siren,
  Wrench,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { WEIGHT_LIMIT } from '../../engine/parkingEngine'
import { cn } from '../../lib/utils'
import { useParking } from '../../store/parkingStore'
import { confirmAction } from '../../store/uiStore'
import { Button } from '../ui/Button'
import { Card, Gauge, SectionTitle, StatusPill } from '../ui/primitives'
import { toneText, type Tone } from '../ui/tones'

function Tile({ icon, label, value, tone, sub }: { icon: ReactNode; label: string; value: string; tone: Tone; sub?: string }) {
  return (
    <div className="rounded-3xl border border-[var(--line)] bg-ink-900/60 p-4">
      <div className="flex items-center gap-2 text-[0.72rem] font-semibold tracking-wide text-mist uppercase">
        <span className={toneText[tone]}>{icon}</span>
        {label}
      </div>
      <p className={cn('mt-2 font-display text-xl leading-tight font-bold', toneText[tone])}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-mist">{sub}</p>}
    </div>
  )
}

export function SafetyPanel() {
  const safety = useParking((s) => s.safety)
  const wheel = useParking((s) => s.wheel)
  const activeCabin = useParking((s) => s.slots.find((x) => x.index === s.wheel.activeIndex)?.id ?? 'C-01')
  const ops = useParking((s) => s.ops)
  const alerts = useParking((s) => s.alerts)
  const setObstacle = useParking((s) => s.setObstacle)
  const emergencyStop = useParking((s) => s.emergencyStop)
  const release = useParking((s) => s.releaseEmergencyStop)
  const ack = useParking((s) => s.ackAlert)

  const weightPct = wheel.weight / WEIGHT_LIMIT
  const weightTone: Tone = weightPct > 0.92 ? 'red' : weightPct > 0.75 ? 'amber' : 'green'
  const moving = ops.length > 0 && !safety.eStop && !safety.obstacle
  const openAlerts = alerts.filter((a) => !a.ack)

  const askStop = async () => {
    const ok = await confirmAction({
      title: 'Engage emergency stop?',
      body: 'The giant wheel brake locks immediately and halts all rotation. All gondolas remain upright and secured until released.',
      tone: 'danger',
      confirmLabel: 'STOP WHEEL',
    })
    if (ok) emergencyStop()
  }
  const askRelease = async () => {
    const ok = await confirmAction({
      title: 'Release emergency stop?',
      body: 'Confirm the boarding bay around the giant wheel is clear. Queued Round Robin operations will resume automatically.',
      tone: 'warning',
      confirmLabel: 'Release & resume',
    })
    if (ok) release()
  }

  return (
    <Card aria-labelledby="safety-title">
      <SectionTitle
        id="safety-title"
        icon={<ShieldCheck className="size-5" />}
        title="Safety systems"
        subtitle="Live interlocks and sensors"
        action={
          <StatusPill tone={safety.eStop ? 'red' : safety.obstacle ? 'amber' : 'green'} pulse>
            {safety.eStop ? 'Stopped' : safety.obstacle ? 'Attention' : 'All clear'}
          </StatusPill>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Tile
          icon={<ScanLine className="size-4" />}
          label="Obstacle detection"
          value={safety.obstacle ? 'Blocked' : 'Clear'}
          tone={safety.obstacle ? 'amber' : 'green'}
          sub={safety.obstacle ? 'Motion paused' : '12 sensors active'}
        />
        <Tile
          icon={<Lock className="size-4" />}
          label="Wheel brake"
          value={safety.eStop ? 'E-STOP lock' : moving ? 'Rotating' : 'Locked & level'}
          tone={safety.eStop ? 'red' : moving ? 'blue' : 'green'}
          sub={`Active bay: ${activeCabin}`}
        />
        <div className="col-span-2 flex items-center gap-4 rounded-3xl border border-[var(--line)] bg-ink-900/60 p-4 lg:col-span-1">
          <Gauge
            value={wheel.weight}
            max={WEIGHT_LIMIT}
            tone={weightTone}
            size={84}
            stroke={8}
            label={`Cabin load ${wheel.weight} of ${WEIGHT_LIMIT} kilograms`}
          >
            <span className="font-display text-sm leading-none font-bold tabular">{Math.round(weightPct * 100)}%</span>
          </Gauge>
          <div>
            <div className="flex items-center gap-2 text-[0.72rem] font-semibold tracking-wide text-mist uppercase">
              <Scale className={cn('size-4', toneText[weightTone])} /> Weight limit
            </div>
            <p className={cn('mt-1 font-display text-xl font-bold tabular', toneText[weightTone])}>{wheel.weight} kg</p>
            <p className="text-xs text-mist">of {WEIGHT_LIMIT.toLocaleString()} kg max</p>
          </div>
        </div>
        <Tile
          icon={safety.entryDoor === 'open' ? <DoorOpen className="size-4" /> : <DoorClosed className="size-4" />}
          label="Entry door"
          value={safety.entryDoor === 'open' ? 'Open' : 'Closed'}
          tone={safety.entryDoor === 'open' ? 'blue' : 'green'}
          sub="Auto roller shutter"
        />
        <Tile
          icon={<span className="block h-1 w-4 rounded bg-current" />}
          label="Barrier"
          value={safety.barrier === 'up' ? 'Raised' : 'Lowered'}
          tone={safety.barrier === 'up' ? 'blue' : 'green'}
          sub="Vehicle stop arm"
        />
        <Tile
          icon={<Wrench className="size-4" />}
          label="Maintenance"
          value={openAlerts.length ? `${openAlerts.length} alert${openAlerts.length > 1 ? 's' : ''}` : 'No alerts'}
          tone={openAlerts.some((a) => a.level === 'warning') ? 'amber' : openAlerts.length ? 'blue' : 'green'}
          sub="See list below"
        />
      </div>

      {/* controls */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {safety.eStop ? (
          <Button size="xl" variant="warning" onClick={askRelease} icon={<AlertOctagon className="size-7" />}>
            Release E-stop
          </Button>
        ) : (
          <Button size="xl" variant="danger" onClick={askStop} icon={<Siren className="size-7" />}>
            Emergency stop
          </Button>
        )}
        <Button
          size="xl"
          variant="secondary"
          onClick={() => setObstacle(!safety.obstacle)}
          icon={<ScanLine className="size-6" />}
          aria-pressed={safety.obstacle}
        >
          {safety.obstacle ? 'Clear obstacle' : 'Simulate obstacle'}
        </Button>
      </div>

      {/* maintenance alerts */}
      <h3 className="mt-6 mb-2 text-sm font-semibold text-mist">Maintenance alerts</h3>
      <ul className="space-y-2">
        {alerts.map((a) => (
          <motion.li
            key={a.id}
            layout
            className={cn(
              'flex items-start gap-3 rounded-2xl border px-4 py-3',
              a.ack ? 'border-[var(--line)] bg-ink-900/30 opacity-60' : a.level === 'warning' ? 'border-amber-400/40 bg-amber-400/8' : 'border-[var(--line)] bg-ink-900/60',
            )}
          >
            <Wrench className={cn('mt-0.5 size-5 shrink-0', a.level === 'warning' && !a.ack ? 'text-amber-400' : 'text-volt-400')} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{a.title}</p>
              <p className="text-[0.8rem] text-mist">{a.detail}</p>
            </div>
            {a.ack ? (
              <span className="flex items-center gap-1 text-xs font-semibold text-mint-400"><Check className="size-4" /> Noted</span>
            ) : (
              <Button size="sm" variant="secondary" onClick={() => ack(a.id)}>Acknowledge</Button>
            )}
          </motion.li>
        ))}
      </ul>
    </Card>
  )
}
