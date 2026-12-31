import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowDown,
  ArrowUp,
  Eye,
  Headphones,
  Mic,
  MicOff,
  Minus,
  PhoneCall,
  Plus,
  Radio,
  ScrollText,
  Siren,
  Type,
  Volume2,
  Workflow,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { MAX_FLOOR, MIN_FLOOR } from '../../engine/liftEngine'
import { cn, floorLabel, floorName, haptic, mmss, timeAgo } from '../../lib/utils'
import { parseVoiceCommand, recognitionSupported, speak, startListening } from '../../lib/speech'
import { liftCaption, useLift } from '../../store/liftStore'
import { notify, useNotifications } from '../../store/notificationStore'
import { useSettings } from '../../store/settingsStore'
import { confirmAction } from '../../store/uiStore'
import { useNow } from '../../hooks/useSimulation'
import { Button } from '../ui/Button'
import { DoorCloseIcon, DoorOpenIcon, WheelchairIcon } from '../ui/icons'
import { Card, Segmented, SectionTitle, StatusPill } from '../ui/primitives'
import { Toggle } from '../ui/Toggle'
import { useDoorState, useLiftEta } from './liftHooks'

/* ───────── Floor keypad (car operating panel) ───────── */
export function FloorKeypad() {
  const { floor, carCalls, emergency } = useLift()
  const selectFloor = useLift((s) => s.selectFloor)
  const haptics = useSettings((s) => s.haptics)
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState<string | null>(null)
  const stopRef = useRef<(() => void) | null>(null)
  const supported = recognitionSupported()

  useEffect(() => () => stopRef.current?.(), [])

  const startVoice = () => {
    if (listening) {
      stopRef.current?.()
      return
    }
    setHeard(null)
    setListening(true)
    speak('Which floor?')
    window.setTimeout(() => {
      stopRef.current = startListening({
        onResult: (text) => {
          setHeard(text)
          const cmd = parseVoiceCommand(text)
          const lift = useLift.getState()
          if (cmd.kind === 'floor') lift.selectFloor(cmd.floor)
          else if (cmd.kind === 'open') lift.openDoors()
          else if (cmd.kind === 'close') lift.closeDoors()
          else if (cmd.kind === 'emergency') {
            void confirmAction({
              title: 'Request emergency help?',
              body: 'I heard "emergency". This will stop the lift and alert building security.',
              tone: 'danger',
              confirmLabel: 'Yes, call help',
            }).then((ok) => ok && lift.triggerEmergency())
          } else {
            notify({ system: 'lift', level: 'warning', title: `Sorry, I didn't understand "${text}"`, body: 'Try "floor five", "ground floor" or "open door".' })
          }
        },
        onError: (m) => notify({ system: 'lift', level: 'warning', title: 'Voice control', body: m }),
        onEnd: () => setListening(false),
      })
    }, 900)
  }

  const order = [9, 8, 7, 6, 5, 4, 3, 2, 1, -1, 0]
  return (
    <Card aria-labelledby="keypad-title">
      <SectionTitle
        id="keypad-title"
        icon={<Workflow className="size-5" />}
        title="Select destination"
        subtitle="Tap a floor — tap again to cancel"
      />
      <div className="grid grid-cols-3 gap-3" role="group" aria-label="Floor buttons">
        {order.map((f) => {
          const here = f === floor
          const queued = carCalls.includes(f)
          return (
            <motion.button
              key={f}
              type="button"
              whileTap={{ scale: 0.93 }}
              onClick={() => {
                if (haptics) haptic()
                selectFloor(f)
              }}
              disabled={!!emergency}
              aria-pressed={queued}
              aria-label={`${floorName(f)}${here ? ', current floor' : ''}${queued ? ', selected' : ''}`}
              className={cn(
                'relative grid min-h-[4.5rem] place-items-center rounded-3xl border-2 font-display text-3xl font-bold tabular transition-all',
                'disabled:cursor-not-allowed disabled:opacity-40',
                queued
                  ? 'border-volt-400 bg-volt-500 text-white shadow-glow'
                  : here
                    ? 'border-mint-400 bg-mint-400/12 text-mint-400'
                    : 'border-[var(--line-strong)] bg-ink-800 text-fog hover:border-volt-400 hover:bg-ink-700',
              )}
            >
              {floorLabel(f)}
              {here && <span className="absolute top-2 right-2.5 size-2 rounded-full bg-mint-400 shadow-glow-mint" aria-hidden="true" />}
              {queued && <span className="absolute top-2 right-2.5 size-2 animate-pulse rounded-full bg-white" aria-hidden="true" />}
              <span className="sr-only">{f === 0 ? ' (ground)' : ''}</span>
            </motion.button>
          )
        })}
        {/* 12th key = voice */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.93 }}
          onClick={startVoice}
          disabled={!!emergency || !supported}
          aria-pressed={listening}
          aria-label={supported ? (listening ? 'Stop listening' : 'Voice floor selection') : 'Voice selection not supported in this browser'}
          title={supported ? 'Voice floor selection' : 'Voice recognition works in Chrome and Edge'}
          className={cn(
            'relative grid min-h-[4.5rem] place-items-center rounded-3xl border-2 transition-all disabled:cursor-not-allowed disabled:opacity-40',
            listening ? 'border-mint-400 bg-mint-400 text-ink-950 shadow-glow-mint' : 'border-amber-400/70 bg-amber-400/10 text-amber-400 hover:bg-amber-400/20',
          )}
        >
          {listening && <span className="absolute inset-0 animate-pulse-ring rounded-3xl text-mint-400" aria-hidden="true" />}
          {supported ? <Mic className="size-8" /> : <MicOff className="size-8" />}
          <span className="absolute bottom-1.5 text-[0.62rem] font-bold tracking-wider uppercase">{listening ? 'Listening' : 'Voice'}</span>
        </motion.button>
      </div>

      <AnimatePresence>
        {(listening || heard) && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-3 flex items-center gap-2 overflow-hidden rounded-2xl bg-ink-900/80 px-4 py-3 text-sm"
            aria-live="polite"
          >
            <Radio className="size-4 shrink-0 text-mint-400" />
            {listening ? 'Listening… say "floor five" or "ground floor"' : <>Heard: <q className="font-semibold">{heard}</q></>}
          </motion.p>
        )}
      </AnimatePresence>
      {!supported && (
        <p className="mt-3 text-xs text-slate">Voice input needs Chrome or Edge. Spoken announcements still work in this browser.</p>
      )}
    </Card>
  )
}

/* ───────── Hall call (Up / Down) ───────── */
export function HallCallPanel() {
  const { userFloor, hallCalls, emergency } = useLift()
  const setUserFloor = useLift((s) => s.setUserFloor)
  const hallCall = useLift((s) => s.hallCall)
  const eta = useLiftEta(userFloor)
  const up = hallCalls.some((h) => h.floor === userFloor && h.dir === 'up')
  const down = hallCalls.some((h) => h.floor === userFloor && h.dir === 'down')

  return (
    <Card aria-labelledby="hall-title">
      <SectionTitle
        id="hall-title"
        icon={<PhoneCall className="size-5" />}
        title="Call the lift"
        subtitle="Choose where you are, then pick a direction"
      />
      <div className="mb-4 flex items-center justify-between gap-3 rounded-3xl bg-ink-900/70 p-2">
        <Button variant="secondary" size="lg" className="size-14 !px-0" aria-label="Move my floor down" disabled={userFloor <= MIN_FLOOR} onClick={() => setUserFloor(userFloor - 1)}>
          <Minus className="size-6" />
        </Button>
        <div className="text-center" aria-live="polite">
          <p className="text-[0.7rem] font-semibold tracking-wide text-slate uppercase">I am on</p>
          <p className="font-display text-xl font-bold">{floorName(userFloor)}</p>
        </div>
        <Button variant="secondary" size="lg" className="size-14 !px-0" aria-label="Move my floor up" disabled={userFloor >= MAX_FLOOR} onClick={() => setUserFloor(userFloor + 1)}>
          <Plus className="size-6" />
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button
          variant={up ? 'warning' : 'primary'}
          size="xl"
          disabled={userFloor >= MAX_FLOOR || !!emergency}
          onClick={() => hallCall(userFloor, 'up')}
          aria-pressed={up}
          icon={<ArrowUp className="size-8" strokeWidth={2.8} />}
        >
          {up ? 'Called' : 'Up'}
        </Button>
        <Button
          variant={down ? 'warning' : 'primary'}
          size="xl"
          disabled={userFloor <= MIN_FLOOR || !!emergency}
          onClick={() => hallCall(userFloor, 'down')}
          aria-pressed={down}
          icon={<ArrowDown className="size-8" strokeWidth={2.8} />}
        >
          {down ? 'Called' : 'Down'}
        </Button>
      </div>
      <p className="mt-3 text-center text-sm text-mist" aria-live="polite">
        {eta === null ? 'Lift is halted' : eta === 0 ? 'The lift is here — doors will open.' : `Estimated arrival ${mmss(eta)}`}
      </p>
    </Card>
  )
}

/* ───────── Doors ───────── */
export function DoorControls() {
  const door = useDoorState()
  const openDoors = useLift((s) => s.openDoors)
  const closeDoors = useLift((s) => s.closeDoors)
  return (
    <Card aria-labelledby="doors-title">
      <SectionTitle
        id="doors-title"
        icon={<DoorOpenIcon className="size-5" />}
        title="Door controls"
        action={<StatusPill tone={door.tone} pulse={door.label !== 'Closed'}>{door.label}</StatusPill>}
      />
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" size="xl" onClick={openDoors} icon={<DoorOpenIcon className="size-8" />} className="flex-col !gap-1 !py-3 text-base">
          Open
        </Button>
        <Button variant="secondary" size="xl" onClick={closeDoors} icon={<DoorCloseIcon className="size-8" />} className="flex-col !gap-1 !py-3 text-base">
          Close
        </Button>
      </div>
      <p className="mt-3 text-xs text-slate">Pressing Open while closing reopens the doors. Doors stay locked while the lift is moving.</p>
    </Card>
  )
}

/* ───────── Emergency ───────── */
export function EmergencyPanel() {
  const emergency = useLift((s) => s.emergency)
  const trigger = useLift((s) => s.triggerEmergency)
  const reset = useLift((s) => s.resetEmergency)
  const now = useNow(1000)

  const ask = async () => {
    const ok = await confirmAction({
      title: 'Call for emergency help?',
      body: 'The lift will stop at the nearest floor, doors will open and building security will be alerted immediately.',
      tone: 'danger',
      confirmLabel: 'Yes, get help',
    })
    if (ok) trigger()
  }
  const askReset = async () => {
    const ok = await confirmAction({
      title: 'Clear the emergency?',
      body: 'Only clear this if everyone is safe. The lift will return to normal service.',
      tone: 'warning',
      confirmLabel: 'Clear & resume',
    })
    if (ok) reset()
  }

  const stages = ['Alert sent to security', 'Connecting to operator', 'Operator connected · audio live']

  return (
    <Card aria-labelledby="emg-title" className={cn(emergency && 'border-coral-400/60 shadow-glow-coral')}>
      <SectionTitle
        id="emg-title"
        icon={<Siren className="size-5" />}
        title="Emergency assistance"
        subtitle={emergency ? 'Help is on the way — stay calm' : 'One tap connects you to security 24×7'}
      />
      {!emergency ? (
        <Button variant="danger" size="xl" block onClick={ask} icon={<Siren className="size-7" />}>
          Emergency help
        </Button>
      ) : (
        <div>
          <ol className="mb-4 space-y-2">
            {stages.map((label, i) => {
              const done = i <= emergency.stage
              return (
                <motion.li
                  key={label}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: done ? 1 : 0.35, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="flex items-center gap-3 rounded-2xl bg-ink-900/70 px-4 py-3 text-sm font-medium"
                >
                  <span className={cn('size-2.5 rounded-full', done ? (i === emergency.stage && i < 2 ? 'animate-pulse bg-amber-400' : 'bg-mint-400') : 'bg-ink-500')} />
                  {label}
                  {i === 2 && done && <Headphones className="ml-auto size-4 text-mint-400" />}
                </motion.li>
              )
            })}
          </ol>
          <p className="mb-3 text-center font-display text-3xl font-bold tabular text-coral-400" aria-label="Time since alert">
            {mmss((now - emergency.since) / 1000)}
          </p>
          <Button variant="secondary" size="lg" block onClick={askReset}>
            Clear emergency (resolved)
          </Button>
        </div>
      )}
    </Card>
  )
}

/* ───────── Accessibility & simulation ───────── */
export function LiftAccessibility() {
  const settings = useSettings()
  const wheelchair = useLift((s) => s.wheelchair)
  const setWheelchair = useLift((s) => s.setWheelchair)
  const traffic = useLift((s) => s.traffic)
  const setTraffic = useLift((s) => s.setTraffic)

  const readAloud = () => {
    const s = useLift.getState()
    speak(`${floorName(s.floor)}. ${liftCaption(s)}.`)
    notify({ system: 'lift', level: 'info', title: 'Reading status aloud', toast: true })
  }

  return (
    <Card aria-labelledby="a11y-title">
      <SectionTitle id="a11y-title" icon={<WheelchairIcon className="size-5" />} title="Accessibility" subtitle="Comfort & assistance options" />
      <div className="space-y-2.5">
        <Toggle checked={settings.voice} onChange={() => settings.toggle('voice')} icon={<Volume2 className="size-5" />} label="Voice announcements" description="Speaks floors, door status and alerts" />
        <Toggle checked={wheelchair} onChange={setWheelchair} icon={<WheelchairIcon className="size-5" />} label="Wheelchair assist" description="Doors stay open longer · priority call" />
        <Toggle checked={settings.largeMode} onChange={() => settings.toggle('largeMode')} icon={<Type className="size-5" />} label="Large buttons & text" description="Bigger controls across the app" />
        <Toggle checked={settings.highContrast} onChange={() => settings.toggle('highContrast')} icon={<Eye className="size-5" />} label="High contrast" description="Maximum legibility, pure black surfaces" />
      </div>
      <Button variant="secondary" size="lg" block className="mt-3" onClick={readAloud} icon={<Volume2 className="size-5" />}>
        Read status aloud
      </Button>

      <div className="mt-5 border-t border-[var(--line)] pt-4">
        <p className="mb-3 text-xs font-semibold tracking-wide text-slate uppercase">Demo simulation</p>
        <Toggle checked={traffic} onChange={setTraffic} icon={<Radio className="size-5" />} label="Live building traffic" description="Random calls from other floors" />
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-mist">Simulation speed</span>
          <Segmented
            label="Simulation speed"
            value={settings.speed}
            onChange={settings.setSpeed}
            options={[
              { value: 1, label: '1×' },
              { value: 2, label: '2×' },
              { value: 4, label: '4×' },
            ]}
          />
        </div>
      </div>
    </Card>
  )
}

/* ───────── Live log ───────── */
export function LiftLog() {
  const activity = useNotifications((s) => s.activity)
  const now = useNow(15000)
  const items = activity.filter((a) => a.system === 'lift').slice(0, 6)
  return (
    <Card aria-labelledby="liftlog-title">
      <SectionTitle id="liftlog-title" icon={<ScrollText className="size-5" />} title="Live lift log" />
      <ul className="space-y-2">
        {items.map((a) => (
          <li key={a.id} className="flex items-start gap-3 text-sm">
            <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', a.level === 'danger' ? 'bg-coral-400' : a.level === 'success' ? 'bg-mint-400' : a.level === 'warning' ? 'bg-amber-400' : 'bg-volt-400')} />
            <span className="flex-1 text-fog">{a.text}</span>
            <span className="shrink-0 text-xs text-slate">{timeAgo(a.ts, now)}</span>
          </li>
        ))}
        {!items.length && <li className="text-sm text-mist">No lift activity yet.</li>}
      </ul>
    </Card>
  )
}
