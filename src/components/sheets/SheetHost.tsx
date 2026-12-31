import { motion } from 'framer-motion'
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpDown,
  BellOff,
  CalendarClock,
  Car,
  CheckCheck,
  CheckCircle2,
  Eye,
  Info,
  LogOut,
  PhoneCall,
  ScanSearch,
  Siren,
  Trash2,
  Type,
  Volume2,
} from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useNow } from '../../hooks/useSimulation'
import { cn, floorName, timeAgo } from '../../lib/utils'
import { useLift } from '../../store/liftStore'
import { useNotifications, type Level, type SystemKey } from '../../store/notificationStore'
import { useParking } from '../../store/parkingStore'
import { useSettings } from '../../store/settingsStore'
import { confirmAction, useUi } from '../../store/uiStore'
import { Button } from '../ui/Button'
import { Sheet } from '../ui/Sheet'
import { Segmented } from '../ui/primitives'
import { CancelForm, FindForm, LocateForm, ParkForm, ReserveForm, RetrieveForm } from './ParkingForms'

/* ───────── Quick action hub ───────── */
function QuickActions() {
  const close = useUi((s) => s.close)
  const open = useUi((s) => s.open)
  const navigate = useNavigate()
  const userFloor = useLift((s) => s.userFloor)
  const liftEmergency = useLift((s) => s.emergency)
  const eStop = useParking((s) => s.safety.eStop)
  const settings = useSettings()

  const callLift = () => {
    useLift.getState().hallCall(userFloor, userFloor === 9 ? 'down' : 'up')
    close()
    navigate('/lift')
  }

  const liftHelp = async () => {
    const ok = await confirmAction({
      title: 'Call lift emergency help?',
      body: 'The lift will stop at the nearest floor, open its doors and alert building security immediately.',
      tone: 'danger',
      confirmLabel: 'Call security',
    })
    if (ok) {
      useLift.getState().triggerEmergency()
      close()
      navigate('/lift')
    }
  }

  const parkingStop = async () => {
    if (eStop) {
      const ok = await confirmAction({
        title: 'Release parking E-stop?',
        body: 'Confirm the area around the parking tower is clear before resuming.',
        tone: 'warning',
        confirmLabel: 'Release & resume',
      })
      if (ok) useParking.getState().releaseEmergencyStop()
    } else {
      const ok = await confirmAction({
        title: 'Engage parking E-stop?',
        body: 'All platform movement in the parking tower halts immediately and locks.',
        tone: 'danger',
        confirmLabel: 'STOP TOWER',
      })
      if (ok) useParking.getState().emergencyStop()
    }
    close()
    navigate('/parking')
  }

  const actions = [
    { label: 'Call lift to me', sub: floorName(userFloor), icon: PhoneCall, onClick: callLift, tone: 'blue' },
    { label: 'Park vehicle', sub: 'Smart bay assign', icon: Car, onClick: () => open('park'), tone: 'green' },
    { label: 'Retrieve car', sub: 'Bring to exit bay', icon: LogOut, onClick: () => open('retrieve'), tone: 'blue' },
    { label: 'Find free slot', sub: 'Fastest retrieval', icon: ScanSearch, onClick: () => open('find'), tone: 'slate' },
    { label: 'Reserve a bay', sub: 'Hold for later', icon: CalendarClock, onClick: () => open('reserve'), tone: 'amber' },
    { label: 'Open lift panel', sub: 'Full shaft control', icon: ArrowUpDown, onClick: () => { close(); navigate('/lift') }, tone: 'slate' },
  ] as const

  const toneCls = {
    blue: 'border-volt-500/35 bg-volt-500/12 text-volt-300',
    green: 'border-mint-400/35 bg-mint-400/12 text-mint-400',
    amber: 'border-amber-400/35 bg-amber-400/12 text-amber-400',
    slate: 'border-[var(--line-strong)] bg-ink-800/80 text-mist',
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        {actions.map((a) => (
          <motion.button
            key={a.label}
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={a.onClick}
            className="flex min-h-[5.5rem] flex-col items-start justify-between rounded-3xl border border-[var(--line-strong)] bg-ink-900/70 p-3.5 text-left transition-colors hover:border-volt-400/60 hover:bg-ink-800"
          >
            <span className={cn('grid size-9 place-items-center rounded-xl border', toneCls[a.tone])}>
              <a.icon className="size-4.5" />
            </span>
            <span>
              <span className="block text-sm leading-tight font-semibold text-fog">{a.label}</span>
              <span className="block text-[0.72rem] text-mist">{a.sub}</span>
            </span>
          </motion.button>
        ))}
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold tracking-wide text-slate uppercase">Accessibility quick toggles</p>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => settings.toggle('largeMode')}
            aria-pressed={settings.largeMode}
            className={cn(
              'flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border p-2 text-xs font-semibold transition-colors',
              settings.largeMode ? 'border-volt-400 bg-volt-500/20 text-volt-300' : 'border-[var(--line)] bg-ink-900/60 text-mist hover:bg-ink-800',
            )}
          >
            <Type className="size-4.5" /> Large UI
          </button>
          <button
            type="button"
            onClick={() => settings.toggle('highContrast')}
            aria-pressed={settings.highContrast}
            className={cn(
              'flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border p-2 text-xs font-semibold transition-colors',
              settings.highContrast ? 'border-volt-400 bg-volt-500/20 text-volt-300' : 'border-[var(--line)] bg-ink-900/60 text-mist hover:bg-ink-800',
            )}
          >
            <Eye className="size-4.5" /> Contrast
          </button>
          <button
            type="button"
            onClick={() => settings.toggle('voice')}
            aria-pressed={settings.voice}
            className={cn(
              'flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border p-2 text-xs font-semibold transition-colors',
              settings.voice ? 'border-mint-400 bg-mint-400/15 text-mint-400' : 'border-[var(--line)] bg-ink-900/60 text-mist hover:bg-ink-800',
            )}
          >
            <Volume2 className="size-4.5" /> Voice
          </button>
        </div>
      </div>

      <div className="border-t border-[var(--line)] pt-4">
        <p className="mb-2 text-xs font-semibold tracking-wide text-slate uppercase">Safety &amp; emergency</p>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="danger" size="md" onClick={liftHelp} disabled={!!liftEmergency} icon={<Siren className="size-4.5" />}>
            {liftEmergency ? 'Lift alert active' : 'Lift SOS'}
          </Button>
          <Button variant={eStop ? 'warning' : 'danger'} size="md" onClick={parkingStop} icon={<AlertOctagon className="size-4.5" />}>
            {eStop ? 'Release E-stop' : 'Parking E-stop'}
          </Button>
        </div>
      </div>
    </div>
  )
}

/* ───────── Notifications center ───────── */
type Filter = 'all' | SystemKey | 'alerts'

const levelIcon: Record<Level, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertOctagon,
}
const levelCls: Record<Level, string> = {
  info: 'bg-volt-500/15 text-volt-400',
  success: 'bg-mint-400/15 text-mint-400',
  warning: 'bg-amber-400/15 text-amber-400',
  danger: 'bg-coral-500/20 text-coral-400',
}

function NotificationsCenter() {
  const notices = useNotifications((s) => s.notices)
  const markRead = useNotifications((s) => s.markRead)
  const markAllRead = useNotifications((s) => s.markAllRead)
  const clearNotices = useNotifications((s) => s.clearNotices)
  const now = useNow(15_000)
  const [filter, setFilter] = useState<Filter>('all')

  const filtered = notices.filter((n) => {
    if (filter === 'all') return true
    if (filter === 'alerts') return n.level === 'warning' || n.level === 'danger'
    return n.system === filter
  })

  const unread = notices.filter((n) => !n.read).length

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Segmented<Filter>
          label="Filter notifications"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All' },
            { value: 'lift', label: 'Lift' },
            { value: 'parking', label: 'Parking' },
            { value: 'alerts', label: 'Alerts' },
          ]}
        />
        <div className="flex items-center gap-1">
          {unread > 0 && (
            <Button size="sm" variant="ghost" onClick={markAllRead} icon={<CheckCheck className="size-4" />}>
              Read all
            </Button>
          )}
          {notices.length > 0 && (
            <Button size="sm" variant="ghost" onClick={clearNotices} aria-label="Clear notifications" icon={<Trash2 className="size-4" />} />
          )}
        </div>
      </div>

      <ul className="space-y-2">
        {filtered.map((n) => {
          const Icon = levelIcon[n.level]
          return (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => markRead(n.id)}
                className={cn(
                  'flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors',
                  n.read ? 'border-[var(--line)] bg-ink-900/40 opacity-75 hover:opacity-100' : 'border-volt-500/35 bg-ink-800/80 hover:bg-ink-700/80',
                )}
              >
                <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', levelCls[n.level])}>
                  <Icon className="size-4.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-fog">{n.title}</span>
                    {!n.read && <span className="size-2 shrink-0 rounded-full bg-volt-400 shadow-glow" aria-label="Unread" />}
                  </span>
                  {n.body && <span className="mt-0.5 block text-xs leading-relaxed text-mist">{n.body}</span>}
                  <span className="mt-1.5 flex items-center gap-2 text-[0.68rem] font-medium text-slate uppercase">
                    <span>{n.system}</span>
                    <span>·</span>
                    <span>{timeAgo(n.ts, now)}</span>
                  </span>
                </span>
              </button>
            </li>
          )
        })}
        {!filtered.length && (
          <li className="grid place-items-center gap-2 rounded-3xl border border-dashed border-[var(--line-strong)] py-12 text-center">
            <BellOff className="size-8 text-slate" />
            <p className="font-semibold">No notifications here</p>
            <p className="text-xs text-mist">You’re all caught up on {filter === 'all' ? 'all systems' : filter}.</p>
          </li>
        )}
      </ul>
    </div>
  )
}

/* ───────── Host ───────── */
const META: Record<NonNullable<ReturnType<typeof useUi.getState>['sheet']>, { title: string; description: string }> = {
  park: { title: 'Park in rotary tower', description: 'Register your vehicle for Round Robin pallet assignment.' },
  retrieve: { title: 'Retrieve vehicle', description: 'Rotate the vehicle’s pallet to the ground mesh gate.' },
  reserve: { title: 'Reserve pallet', description: 'Hold a vacant pallet out of the Round Robin loop.' },
  find: { title: 'Find Round Robin slot', description: 'Preview the next free pallets in circular Round Robin order.' },
  locate: { title: 'Locate vehicle', description: 'Search by registration to highlight its pallet on the tower.' },
  cancel: { title: 'Cancel reservation', description: 'Release a held pallet back into the Round Robin rotation.' },
  quick: { title: 'Quick actions', description: 'Instant controls for lift, rotary tower and accessibility.' },
  notifications: { title: 'Notifications', description: 'System alerts, service updates and operation receipts.' },
}

export function SheetHost() {
  const sheet = useUi((s) => s.sheet)
  const args = useUi((s) => s.args)
  const close = useUi((s) => s.close)

  const meta = sheet ? META[sheet] : { title: '', description: '' }

  return (
    <Sheet open={!!sheet} onClose={close} title={meta.title} description={meta.description}>
      {sheet === 'park' && <ParkForm slotId={args.slotId} reg={args.reg} />}
      {sheet === 'retrieve' && <RetrieveForm />}
      {sheet === 'reserve' && <ReserveForm slotId={args.slotId} />}
      {sheet === 'find' && <FindForm />}
      {sheet === 'locate' && <LocateForm reg={args.reg} />}
      {sheet === 'cancel' && <CancelForm />}
      {sheet === 'quick' && <QuickActions />}
      {sheet === 'notifications' && <NotificationsCenter />}
    </Sheet>
  )
}
