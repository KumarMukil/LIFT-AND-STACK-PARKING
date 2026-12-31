import { motion } from 'framer-motion'
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, MapPin } from 'lucide-react'
import {
  CAPACITY_PERSONS,
  FLOORS_DESC,
  MAX_FLOOR,
  MIN_FLOOR,
  SEC_PER_FLOOR,
  type Dir,
} from '../../engine/liftEngine'
import { cn, floorLabel, floorName } from '../../lib/utils'
import { useLift } from '../../store/liftStore'
import { useSettings } from '../../store/settingsStore'
import { WheelchairIcon } from '../ui/icons'

const ROWS = MAX_FLOOR - MIN_FLOOR + 1
/** vertical % offset of a floor measured from the bottom of the shaft */
const pos = (floor: number) => ((floor - MIN_FLOOR) / ROWS) * 100

function Person({ i }: { i: number }) {
  return (
    <span className="flex flex-col items-center" style={{ opacity: 0.55 + (i % 3) * 0.15 }}>
      <span className="size-2 rounded-full bg-fog" />
      <span className="-mt-px h-3 w-3 rounded-t-lg bg-volt-300" />
    </span>
  )
}

export function LiftShaft({ compact = false }: { compact?: boolean }) {
  const { floor, moveTo, phase, direction, carCalls, hallCalls, passengers, emergency, wheelchair, userFloor } = useLift()
  const speed = useSettings((s) => s.speed)
  const hallCall = useLift((s) => s.hallCall)

  const target = moveTo ?? floor
  const doorsOpen = phase === 'doorsOpen' || phase === 'doorsOpening'
  const moving = phase === 'moving'
  const stepSec = SEC_PER_FLOOR / speed
  const rowH = compact ? 30 : 52

  return (
    <div className="flex" style={{ height: ROWS * rowH }}>
      {/* floor labels */}
      <div className="flex w-12 shrink-0 flex-col" aria-hidden={compact}>
        {FLOORS_DESC.map((f) => {
          const here = f === floor
          return (
            <div key={f} className="flex items-center justify-center" style={{ height: rowH }}>
              <span
                className={cn(
                  'grid place-items-center rounded-lg font-display text-sm font-semibold tabular transition-all',
                  compact ? 'size-6 text-[0.7rem]' : 'size-8',
                  here ? 'bg-volt-500 text-white shadow-glow' : carCalls.includes(f) ? 'bg-volt-500/25 text-volt-300 ring-1 ring-volt-400' : 'text-slate',
                )}
              >
                {floorLabel(f)}
              </span>
            </div>
          )
        })}
      </div>

      {/* shaft */}
      <div className="blueprint relative min-w-0 flex-1 overflow-hidden rounded-2xl border border-[var(--line-strong)] bg-ink-950/70">
        {/* floor lines */}
        {FLOORS_DESC.map((f) => (
          <div
            key={f}
            className={cn('absolute inset-x-0 border-t', f === userFloor ? 'border-mint-400/60 border-dashed' : 'border-white/8')}
            style={{ bottom: `${pos(f)}%` }}
          />
        ))}

        {/* guide rails */}
        <div className="absolute inset-y-0 left-[22%] w-px bg-gradient-to-b from-transparent via-volt-500/40 to-transparent" />
        <div className="absolute inset-y-0 right-[22%] w-px bg-gradient-to-b from-transparent via-volt-500/40 to-transparent" />

        {/* "you are here" tag */}
        {!compact && (
          <div className="absolute left-2 flex items-center gap-1 rounded-md bg-mint-400/15 px-1.5 py-0.5 text-[0.65rem] font-bold text-mint-400" style={{ bottom: `calc(${pos(userFloor)}% + 4px)` }}>
            <MapPin className="size-3" /> YOU
          </div>
        )}

        {/* counterweight */}
        <motion.div
          className="absolute right-[8%] w-[7%] rounded-sm bg-ink-500/70"
          style={{ height: `${100 / ROWS}%` }}
          initial={false}
          animate={{ bottom: `${100 - pos(target) - 100 / ROWS}%` }}
          transition={{ duration: stepSec, ease: 'linear' }}
        />

        {/* car + cable */}
        <motion.div
          className="absolute inset-x-[28%]"
          style={{ height: `${100 / ROWS}%` }}
          initial={false}
          animate={{ bottom: `${pos(target)}%` }}
          transition={{ duration: stepSec, ease: 'linear' }}
        >
          <div className="absolute bottom-full left-1/2 h-[100vh] w-px -translate-x-1/2 bg-gradient-to-t from-volt-300/70 to-volt-300/10" />
          <div
            className={cn(
              'relative size-full overflow-hidden rounded-xl border-2 bg-gradient-to-b from-ink-600 to-ink-800 shadow-[0_0_28px_-4px_rgb(46_123_255/0.8)]',
              emergency ? 'border-coral-400 shadow-glow-coral' : 'border-volt-400',
            )}
          >
            {/* interior */}
            <div className="absolute inset-0 flex items-end justify-center gap-0.5 bg-gradient-to-b from-amber-400/20 via-ink-700 to-ink-800 pb-0.5">
              {Array.from({ length: Math.min(passengers, compact ? 3 : 5) }).map((_, i) => (
                <Person key={i} i={i} />
              ))}
            </div>
            {/* doors */}
            <motion.div
              className="absolute inset-y-0 left-0 w-1/2 border-r border-black/40 bg-gradient-to-b from-slate/80 to-ink-500"
              initial={false}
              animate={{ x: doorsOpen ? '-92%' : '0%' }}
              transition={{ duration: 0.85 / speed, ease: 'easeInOut' }}
            />
            <motion.div
              className="absolute inset-y-0 right-0 w-1/2 border-l border-black/40 bg-gradient-to-b from-slate/80 to-ink-500"
              initial={false}
              animate={{ x: doorsOpen ? '92%' : '0%' }}
              transition={{ duration: 0.85 / speed, ease: 'easeInOut' }}
            />
            {/* header display */}
            <div className="absolute inset-x-0 top-0 flex items-center justify-center gap-1 bg-black/70 py-px">
              <span className="font-display text-[0.65rem] leading-none font-bold text-mint-400 tabular">{floorLabel(floor)}</span>
              {moving && direction === 'up' && <ChevronUp className="size-2.5 text-mint-400" />}
              {moving && direction === 'down' && <ChevronDown className="size-2.5 text-mint-400" />}
            </div>
            {wheelchair && !compact && (
              <span className="absolute right-0.5 bottom-0.5 grid size-4 place-items-center rounded bg-volt-500 text-white">
                <WheelchairIcon className="size-3" />
              </span>
            )}
          </div>

          {/* moving chevrons */}
          {moving && (
            <div className="pointer-events-none absolute -right-5 inset-y-0 hidden flex-col items-center justify-center sm:flex" aria-hidden="true">
              {direction === 'up' ? (
                <ArrowUp className="size-4 animate-chevron-up text-mint-400" />
              ) : (
                <ArrowDown className="size-4 animate-chevron-down text-mint-400" />
              )}
            </div>
          )}
        </motion.div>

        {/* queued stop markers */}
        {FLOORS_DESC.filter((f) => carCalls.includes(f) && f !== target).map((f) => (
          <span
            key={f}
            className="absolute left-[10%] size-2.5 rounded-full bg-volt-400 shadow-glow"
            style={{ bottom: `calc(${pos(f)}% + ${100 / ROWS / 2}% - 5px)` }}
            aria-hidden="true"
          />
        ))}
      </div>

      {/* hall call buttons */}
      <div className="flex w-[4.5rem] shrink-0 flex-col" role="group" aria-label="Call lift from any floor">
        {FLOORS_DESC.map((f) => {
          const up = hallCalls.some((h) => h.floor === f && h.dir === 'up')
          const down = hallCalls.some((h) => h.floor === f && h.dir === 'down')
          const callBtn = (dir: Dir, active: boolean) => {
            const Icon = dir === 'up' ? ChevronUp : ChevronDown
            return (
              <button
                type="button"
                onClick={() => hallCall(f, dir)}
                aria-label={`Call lift ${dir} from ${floorName(f)}`}
                aria-pressed={active}
                className={cn(
                  'grid place-items-center rounded-lg border transition-all',
                  compact ? 'size-5' : 'size-8',
                  active
                    ? 'border-amber-400 bg-amber-400 text-ink-950 shadow-[0_0_14px_rgb(255_181_71/0.7)]'
                    : 'border-[var(--line-strong)] bg-ink-800 text-mist hover:border-volt-400 hover:text-volt-300',
                )}
              >
                <Icon className={compact ? 'size-3' : 'size-4'} strokeWidth={3} />
              </button>
            )
          }
          const blank = <span className={compact ? 'size-5' : 'size-8'} />
          return (
            <div key={f} className="flex items-center justify-center gap-1" style={{ height: rowH }}>
              {f !== MAX_FLOOR ? callBtn('up', up) : blank}
              {f !== MIN_FLOOR ? callBtn('down', down) : blank}
            </div>
          )
        })}
      </div>
      <span className="sr-only">
        Lift is at {floorName(floor)}. Capacity {passengers} of {CAPACITY_PERSONS} persons.
      </span>
    </div>
  )
}
