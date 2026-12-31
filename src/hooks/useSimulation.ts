import { useEffect, useState } from 'react'
import { MAX_FLOOR, MIN_FLOOR, phaseDelay as liftDelay } from '../engine/liftEngine'
import { phaseDelay as parkDelay } from '../engine/parkingEngine'
import { useLift } from '../store/liftStore'
import { useParking } from '../store/parkingStore'
import { useSettings } from '../store/settingsStore'

/** Re-render every `ms` – for live clocks / countdowns. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms)
    return () => window.clearInterval(id)
  }, [ms])
  return now
}

/**
 * Drives both simulations for the lifetime of the app so that lift
 * movements and parking operations continue while the user navigates.
 */
export function useSimulation(): void {
  const speed = useSettings((s) => s.speed)

  /* ───── Lift clock ───── */
  const liftTick = useLift((s) => s.tick)
  const liftEmergency = useLift((s) => s.emergency !== null)
  useEffect(() => {
    const s = useLift.getState()
    if (s.emergency) return
    const hasCalls = s.carCalls.length + s.hallCalls.length > 0
    if (s.phase === 'idle' && !hasCalls) return
    const id = window.setTimeout(() => useLift.getState().advance(), liftDelay(s.phase, s.wheelchair, speed))
    return () => window.clearTimeout(id)
  }, [liftTick, liftEmergency, speed])

  /* ───── Emergency intercom progress ───── */
  const emergencySince = useLift((s) => s.emergency?.since ?? null)
  useEffect(() => {
    if (emergencySince === null) return
    const a = window.setTimeout(() => useLift.getState().progressEmergency(), 2200)
    const b = window.setTimeout(() => useLift.getState().progressEmergency(), 5200)
    return () => {
      window.clearTimeout(a)
      window.clearTimeout(b)
    }
  }, [emergencySince])

  /* ───── Simulated building traffic ───── */
  const traffic = useLift((s) => s.traffic)
  useEffect(() => {
    if (!traffic) return
    const id = window.setInterval(() => {
      const s = useLift.getState()
      if (s.emergency) return
      const floor = Math.floor(Math.random() * (MAX_FLOOR - MIN_FLOOR + 1)) + MIN_FLOOR
      const dir = floor === MAX_FLOOR ? 'down' : floor === MIN_FLOOR ? 'up' : Math.random() > 0.5 ? 'up' : 'down'
      if (floor === s.floor && s.moveTo === null) return
      s.hallCall(floor, dir)
    }, 7000 / speed)
    return () => window.clearInterval(id)
  }, [traffic, speed])

  /* ───── Parking clock ───── */
  const parkTick = useParking((s) => s.tick)
  const eStop = useParking((s) => s.safety.eStop)
  const obstacle = useParking((s) => s.safety.obstacle)
  useEffect(() => {
    const s = useParking.getState()
    const op = s.ops[0]
    if (!op || s.safety.eStop || s.safety.obstacle) return
    const id = window.setTimeout(() => useParking.getState().advance(), parkDelay(op.phase, speed))
    return () => window.clearTimeout(id)
  }, [parkTick, eStop, obstacle, speed])

  /* ───── Reservation expiry ───── */
  useEffect(() => {
    const id = window.setInterval(() => useParking.getState().expireReservations(), 5000)
    return () => window.clearInterval(id)
  }, [])
}
