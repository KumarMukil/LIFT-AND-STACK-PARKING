import { isFree, type Slot } from '../../engine/parkingEngine'
import { useParking } from '../../store/parkingStore'
import type { Tone } from '../ui/tones'

export function slotStatusLabel(slot: Slot): string {
  if (slot.pendingOp) return slot.vehicle ? 'Retrieving' : slot.status === 'occupied' ? 'Parking' : 'In operation'
  return { vacant: 'Vacant', occupied: 'Occupied', reserved: 'Reserved', maintenance: 'Maintenance' }[slot.status]
}

export function slotTone(slot: Slot): Tone {
  if (slot.pendingOp) return 'blue'
  return { vacant: 'green', occupied: 'blue', reserved: 'amber', maintenance: 'red' }[slot.status] as Tone
}

export function useParkingCounts() {
  const slots = useParking((s) => s.slots)
  const total = slots.length
  const available = slots.filter(isFree).length
  const occupied = slots.filter((s) => s.status === 'occupied').length
  const reserved = slots.filter((s) => s.status === 'reserved').length
  const maintenance = slots.filter((s) => s.status === 'maintenance').length
  const inOp = total - available - occupied - reserved - maintenance
  return { total, available, occupied, reserved, maintenance, inOp }
}

export function useSystemState(): { label: string; tone: Tone; pulse: boolean } {
  const eStop = useParking((s) => s.safety.eStop)
  const obstacle = useParking((s) => s.safety.obstacle)
  const ops = useParking((s) => s.ops.length)
  if (eStop) return { label: 'E-STOP engaged', tone: 'red', pulse: true }
  if (obstacle) return { label: 'Paused · obstacle', tone: 'amber', pulse: true }
  if (ops) return { label: 'Operating', tone: 'blue', pulse: true }
  return { label: 'Online', tone: 'green', pulse: true }
}
