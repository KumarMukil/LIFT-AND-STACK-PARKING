/* Pure logic for the elevator controller – SCAN ("elevator") dispatch algorithm */

export type Dir = 'up' | 'down'
export type LiftPhase = 'idle' | 'moving' | 'doorsOpening' | 'doorsOpen' | 'doorsClosing'

export interface HallCall {
  floor: number
  dir: Dir
}

export const MIN_FLOOR = -1
export const MAX_FLOOR = 9
/** Floors listed top → bottom for rendering */
export const FLOORS_DESC: number[] = Array.from({ length: MAX_FLOOR - MIN_FLOOR + 1 }, (_, i) => MAX_FLOOR - i)
export const CAPACITY_PERSONS = 8
export const CAPACITY_KG = 630
export const KG_PER_PERSON = 72

export const SEC_PER_FLOOR = 1.2
const DOOR_SEC = 0.9

export function pendingStops(car: number[], hall: HallCall[]): number[] {
  return Array.from(new Set([...car, ...hall.map((h) => h.floor)]))
}

export function nextDirection(floor: number, current: Dir | null, car: number[], hall: HallCall[]): Dir | null {
  const stops = pendingStops(car, hall)
  const above = stops.filter((s) => s > floor)
  const below = stops.filter((s) => s < floor)
  if (!above.length && !below.length) return null
  if (current === 'up' && above.length) return 'up'
  if (current === 'down' && below.length) return 'down'
  if (above.length && !below.length) return 'up'
  if (below.length && !above.length) return 'down'
  const up = Math.min(...above) - floor
  const down = floor - Math.max(...below)
  return up <= down ? 'up' : 'down'
}

export function shouldStop(floor: number, dir: Dir, car: number[], hall: HallCall[]): boolean {
  if (car.includes(floor)) return true
  const here = hall.filter((h) => h.floor === floor)
  if (here.some((h) => h.dir === dir)) return true
  const further = pendingStops(car, hall).some((s) => (dir === 'up' ? s > floor : s < floor))
  return here.length > 0 && !further
}

export function clearServed(
  floor: number,
  dir: Dir | null,
  car: number[],
  hall: HallCall[],
): { car: number[]; hall: HallCall[] } {
  const further = dir
    ? pendingStops(car, hall).some((s) => s !== floor && (dir === 'up' ? s > floor : s < floor))
    : false
  return {
    car: car.filter((f) => f !== floor),
    hall: hall.filter((h) => !(h.floor === floor && (dir === null || h.dir === dir || !further))),
  }
}

export interface LiftSnapshot {
  floor: number
  moveTo: number | null
  direction: Dir | null
  phase: LiftPhase
  carCalls: number[]
  hallCalls: HallCall[]
  wheelchair: boolean
}

/** Estimated seconds until the car reaches `target` (simulates the dispatcher forward). */
export function estimateEta(snap: LiftSnapshot, target: number): number {
  const dwell = snap.wheelchair ? 6.5 : 3.2
  let f = snap.moveTo ?? snap.floor
  let d = snap.direction
  let car = Array.from(new Set([...snap.carCalls, target]))
  let hall = [...snap.hallCalls]
  let t = 0

  if (snap.moveTo === null) {
    if (f === target) return 0
    if (snap.phase === 'doorsOpening') t += DOOR_SEC + dwell + DOOR_SEC
    else if (snap.phase === 'doorsOpen') t += dwell / 2 + DOOR_SEC
    else if (snap.phase === 'doorsClosing') t += DOOR_SEC / 2
  } else {
    t += SEC_PER_FLOOR
    if (f === target) return t
    d = d ?? (f > snap.floor ? 'up' : 'down')
    if (shouldStop(f, d, car, hall)) {
      const c = clearServed(f, d, car, hall)
      car = c.car
      hall = c.hall
      t += dwell + DOOR_SEC * 2
    }
  }

  for (let i = 0; i < 120; i++) {
    const nd = nextDirection(f, d, car, hall)
    if (!nd) break
    d = nd
    f += nd === 'up' ? 1 : -1
    t += SEC_PER_FLOOR
    if (f === target) return t
    if (shouldStop(f, d, car, hall)) {
      const c = clearServed(f, d, car, hall)
      car = c.car
      hall = c.hall
      t += dwell + DOOR_SEC * 2
    }
  }
  return t
}

export function phaseDelay(phase: LiftPhase, wheelchair: boolean, speed: number): number {
  const base: Record<LiftPhase, number> = {
    idle: 250,
    moving: SEC_PER_FLOOR * 1000,
    doorsOpening: DOOR_SEC * 1000,
    doorsOpen: wheelchair ? 6500 : 3200,
    doorsClosing: DOOR_SEC * 1000,
  }
  return base[phase] / speed
}
