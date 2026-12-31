import { estimateEta, pendingStops } from '../../engine/liftEngine'
import { useLift } from '../../store/liftStore'
import type { Tone } from '../ui/tones'

/** Live ETA (seconds) of the car to a floor, or null when halted. */
export function useLiftEta(target: number): number | null {
  const s = useLift()
  if (s.emergency) return null
  return estimateEta(
    {
      floor: s.floor,
      moveTo: s.moveTo,
      direction: s.direction,
      phase: s.phase,
      carCalls: s.carCalls,
      hallCalls: s.hallCalls,
      wheelchair: s.wheelchair,
    },
    target,
  )
}

export function nextStopOf(s: ReturnType<typeof useLift.getState>): number | null {
  const stops = pendingStops(s.carCalls, s.hallCalls)
  const here = s.moveTo ?? s.floor
  if (!stops.length) return s.moveTo
  const dir = s.direction ?? 'up'
  const ahead = stops.filter((f) => (dir === 'up' ? f >= here : f <= here))
  const pool = ahead.length ? ahead : stops
  return pool.sort((a, b) => Math.abs(a - here) - Math.abs(b - here))[0]
}

export function useDoorState() {
  const phase = useLift((s) => s.phase)
  switch (phase) {
    case 'doorsOpen':
      return { label: 'Open', tone: 'green' as Tone, open: true }
    case 'doorsOpening':
      return { label: 'Opening', tone: 'blue' as Tone, open: true }
    case 'doorsClosing':
      return { label: 'Closing', tone: 'amber' as Tone, open: false }
    default:
      return { label: 'Closed', tone: 'slate' as Tone, open: false }
  }
}
