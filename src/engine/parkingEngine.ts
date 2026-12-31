/* Pure data + logic for the Giant Wheel Rotary Automated Parking System (Round Robin) */

export type VehicleType = 'hatchback' | 'sedan' | 'suv' | 'ev' | 'van'
export type SlotStatus = 'vacant' | 'occupied' | 'reserved' | 'maintenance'
export type OpKind = 'park' | 'retrieve'
export type RotationDir = 'cw' | 'ccw'
export type OpPhase =
  | 'queued'
  | 'verify'
  | 'rotate'
  | 'enter'
  | 'scan'
  | 'release'
  | 'grab'
  | 'deliver'

export const TOTAL_CABINS = 12
export const STEP_DEG = 360 / TOTAL_CABINS
export const WEIGHT_LIMIT = 2500
export const HEAVY_THRESHOLD = 2000

/** Kept for compatibility in summary components */
export const LEVELS = 4
export const BAYS = 3

export const VEHICLE_SPECS: Record<VehicleType, { label: string; weight: number; hint: string }> = {
  hatchback: { label: 'Hatchback', weight: 1100, hint: 'Compact' },
  sedan: { label: 'Sedan', weight: 1450, hint: 'Standard' },
  suv: { label: 'SUV', weight: 2100, hint: 'Heavy' },
  ev: { label: 'Electric', weight: 2300, hint: 'Heavy · charging' },
  van: { label: 'Van / Pickup', weight: 2750, hint: 'Over limit' },
}

export const VEHICLE_COLORS = ['#e8eeff', '#2e7bff', '#2ee6a6', '#ffb547', '#ff6b7a', '#9b8cff', '#c7d2ea', '#5b6b94']

export interface Vehicle {
  reg: string
  type: VehicleType
  color: string
  weight: number
  entryTime: number
  mine?: boolean
}

export interface Reservation {
  reg: string
  holder: string
  createdAt: number
  expiresAt: number
}

export interface Slot {
  /** e.g. "C-01" .. "C-12" */
  id: string
  /** 0-based index around the wheel (0 = C-01) */
  index: number
  /** 1-based cabin number (1 .. 12) */
  cabinNumber: number
  /** height tier 1 (ground) .. 4 (top) for informational display */
  level: number
  status: SlotStatus
  vehicle?: Vehicle
  reservation?: Reservation
  pendingOp?: string
  /** how many times this cabin has been used (tracks Round Robin wear balance) */
  useCount: number
}

export interface Operation {
  id: string
  kind: OpKind
  slotId: string
  targetIndex: number
  vehicle: Vehicle
  phase: OpPhase
  startedAt: number
  /** shortest-path rotary direction decided when operation begins */
  rotDir: RotationDir | null
  /** total steps needed for this operation */
  totalSteps: number
  /** Round Robin ticket number shown in queue */
  rrTicket: number
}

export const cabinId = (index: number): string => `C-${String(((index % TOTAL_CABINS) + TOTAL_CABINS) % TOTAL_CABINS + 1).padStart(2, '0')}`

/** Visual elevation tier of a cabin given the active bottom cabin */
export function cabinElevation(index: number, activeIndex = 0): number {
  const rel = ((index - activeIndex) % TOTAL_CABINS + TOTAL_CABINS) % TOTAL_CABINS
  const distFromBottom = Math.min(rel, TOTAL_CABINS - rel) // 0..6
  if (distFromBottom === 0) return 1
  if (distFromBottom <= 2) return 2
  if (distFromBottom <= 4) return 3
  return 4
}

export function normalizeReg(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function formatReg(reg: string): string {
  const m = reg.match(/^([A-Z]{2})(\d{1,2})([A-Z]{1,3})(\d{4})$/)
  return m ? `${m[1]} ${m[2]} ${m[3]} ${m[4]}` : reg
}

export function isValidReg(reg: string): boolean {
  return /^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{4}$/.test(reg)
}

export const isFree = (s: Slot): boolean => s.status === 'vacant' && !s.pendingOp

/** Shortest rotary path from `currentIndex` to bring `targetIndex` to the bottom boarding station (6 o'clock). */
export function shortestRotation(
  currentIndex: number,
  targetIndex: number,
): { dir: RotationDir | null; steps: number; deltaDeg: number } {
  const cur = ((currentIndex % TOTAL_CABINS) + TOTAL_CABINS) % TOTAL_CABINS
  const tgt = ((targetIndex % TOTAL_CABINS) + TOTAL_CABINS) % TOTAL_CABINS
  const ccwSteps = (tgt - cur + TOTAL_CABINS) % TOTAL_CABINS
  if (ccwSteps === 0) return { dir: null, steps: 0, deltaDeg: 0 }
  if (ccwSteps <= TOTAL_CABINS / 2) {
    return { dir: 'ccw', steps: ccwSteps, deltaDeg: -ccwSteps * STEP_DEG }
  }
  const cwSteps = TOTAL_CABINS - ccwSteps
  return { dir: 'cw', steps: cwSteps, deltaDeg: cwSteps * STEP_DEG }
}

export function retrievalSeconds(currentIndex: number, targetIndex: number): number {
  const { steps } = shortestRotation(currentIndex, targetIndex)
  return 18 + steps * 9
}

export function parkingFee(ms: number): number {
  const hours = Math.max(1, Math.ceil(ms / 3_600_000))
  return 40 + (hours - 1) * 30
}

/** Round Robin slot allocator: scans circularly starting at `rrPointer`. */
export function allocateRoundRobin(
  slots: Slot[],
  rrPointer: number,
): { slot: Slot; nextPointer: number; skipped: number } | null {
  for (let offset = 0; offset < TOTAL_CABINS; offset++) {
    const idx = (rrPointer + offset) % TOTAL_CABINS
    const candidate = slots.find((s) => s.index === idx)
    if (candidate && isFree(candidate)) {
      return {
        slot: candidate,
        nextPointer: (idx + 1) % TOTAL_CABINS,
        skipped: offset,
      }
    }
  }
  return null
}

/** Returns up to `limit` available cabins strictly in Round Robin circular order from `rrPointer`. */
export function suggestSlots(slots: Slot[], rrPointer: number, limit = 3): Slot[] {
  const result: Slot[] = []
  for (let offset = 0; offset < TOTAL_CABINS && result.length < limit; offset++) {
    const idx = (rrPointer + offset) % TOTAL_CABINS
    const candidate = slots.find((s) => s.index === idx)
    if (candidate && isFree(candidate)) result.push(candidate)
  }
  return result
}

export function validateSlotFor(slot: Slot, reg: string): string | null {
  if (slot.pendingOp) return `${slot.id} is busy with another operation.`
  if (slot.status === 'maintenance') return `${slot.id} is under maintenance.`
  if (slot.status === 'occupied') return `${slot.id} is already occupied.`
  if (slot.status === 'reserved' && slot.reservation?.reg !== reg)
    return `${slot.id} is reserved for another vehicle.`
  return null
}

/* ───────────── Operation steps (for progress UI) ───────────── */
export interface StepDef {
  key: string
  label: string
  phases: OpPhase[]
}

export const PARK_STEPS: StepDef[] = [
  { key: 'verify', label: 'Verify', phases: ['queued', 'verify'] },
  { key: 'rotate', label: 'Rotate', phases: ['rotate'] },
  { key: 'enter', label: 'Board', phases: ['enter'] },
  { key: 'scan', label: 'Weigh', phases: ['scan'] },
  { key: 'lock', label: 'Lock', phases: ['release'] },
]

export const RETRIEVE_STEPS: StepDef[] = [
  { key: 'verify', label: 'Verify', phases: ['queued', 'verify'] },
  { key: 'rotate', label: 'Rotate', phases: ['rotate'] },
  { key: 'grab', label: 'Unlock', phases: ['grab'] },
  { key: 'deliver', label: 'Exit', phases: ['deliver'] },
]

export function stepIndex(kind: OpKind, phase: OpPhase): number {
  const steps = kind === 'park' ? PARK_STEPS : RETRIEVE_STEPS
  const i = steps.findIndex((s) => s.phases.includes(phase))
  return i < 0 ? 0 : i
}

export function phaseLabel(kind: OpKind, phase: OpPhase, dir?: RotationDir | null): string {
  const dirTxt = dir === 'cw' ? 'clockwise' : dir === 'ccw' ? 'counter-clockwise' : ''
  const park: Record<OpPhase, string> = {
    queued: 'Queued in Round Robin scheduler',
    verify: 'Verifying vehicle & RR slot allocation',
    rotate: `Rotating wheel ${dirTxt} to ground bay`,
    enter: 'Vehicle driving into cabin gondola',
    scan: 'Weighing & checking cabin balance',
    release: 'Locking cabin & closing safety door',
    grab: '',
    deliver: '',
  }
  const retrieve: Record<OpPhase, string> = {
    queued: 'Queued in Round Robin scheduler',
    verify: 'Verifying request in RR cycle',
    rotate: `Rotating wheel ${dirTxt} to ground bay`,
    enter: '',
    scan: '',
    release: '',
    grab: 'Unlocking cabin clamps & opening shutter',
    deliver: 'Barrier raised — vehicle exiting',
  }
  return (kind === 'park' ? park : retrieve)[phase]
}

export function phaseDelay(phase: OpPhase, speed: number): number {
  const base: Record<OpPhase, number> = {
    queued: 350,
    verify: 950,
    rotate: 720,
    enter: 1500,
    scan: 1300,
    release: 900,
    grab: 1000,
    deliver: 2100,
  }
  return base[phase] / speed
}

/* ───────────── Seed data (12 rotary gondolas) ───────────── */
const h = 3_600_000
const m = 60_000

export function seedSlots(): Slot[] {
  const now = Date.now()
  const v = (reg: string, type: VehicleType, color: string, ago: number, mine = false): Vehicle => ({
    reg,
    type,
    color,
    weight: VEHICLE_SPECS[type].weight,
    entryTime: now - ago,
    mine,
  })
  const r = (reg: string, holder: string, inMs: number): Reservation => ({
    reg,
    holder,
    createdAt: now - 20 * m,
    expiresAt: now + inMs,
  })

  const occupied: Record<number, Vehicle> = {
    0: v('MH12KP4821', 'sedan', '#2e7bff', 42 * m, true),
    2: v('MH14GH7788', 'suv', '#5b6b94', 2 * h + 15 * m),
    4: v('MH02EV2024', 'ev', '#2ee6a6', 3 * h + 40 * m),
    6: v('KA05MN1290', 'hatchback', '#ffb547', 1 * h + 22 * m),
    8: v('MH12ZX5566', 'sedan', '#ff6b7a', 6 * h + 10 * m),
    10: v('GJ01AB9012', 'hatchback', '#9b8cff', 14 * h + 5 * m),
  }
  const reserved: Record<number, Reservation> = {
    3: r('MH14XY0099', 'R. Mehta', 2 * h + 10 * m),
    9: r('DL08QW6543', 'S. Kapoor', 55 * m),
  }
  const maintenance = new Set([7]) // C-08
  const useCounts = [5, 4, 4, 4, 4, 4, 5, 2, 4, 3, 4, 3]

  return Array.from({ length: TOTAL_CABINS }, (_, index) => {
    const id = cabinId(index)
    const base: Slot = {
      id,
      index,
      cabinNumber: index + 1,
      level: cabinElevation(index, 0),
      status: 'vacant',
      useCount: useCounts[index] ?? 3,
    }
    if (occupied[index]) return { ...base, status: 'occupied', vehicle: occupied[index] }
    if (reserved[index]) return { ...base, status: 'reserved', reservation: reserved[index] }
    if (maintenance.has(index)) return { ...base, status: 'maintenance' }
    return base
  })
}
