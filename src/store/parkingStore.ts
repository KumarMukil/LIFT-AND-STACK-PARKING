import { create } from 'zustand'
import {
  STEP_DEG,
  TOTAL_CABINS,
  VEHICLE_COLORS,
  VEHICLE_SPECS,
  WEIGHT_LIMIT,
  allocateRoundRobin,
  cabinId,
  formatReg,
  isFree,
  isValidReg,
  normalizeReg,
  parkingFee,
  seedSlots,
  shortestRotation,
  suggestSlots,
  validateSlotFor,
  type OpKind,
  type OpPhase,
  type Operation,
  type RotationDir,
  type Slot,
  type Vehicle,
  type VehicleType,
} from '../engine/parkingEngine'
import { duration, uid } from '../lib/utils'
import { notify } from './notificationStore'

export interface WheelState {
  /** cabin index currently aligned at the bottom boarding station (6 o'clock) */
  activeIndex: number
  /** cumulative rotation angle in degrees (CSS clockwise) — never jumps backwards */
  angleDeg: number
  /** current rotation direction when turning */
  direction: RotationDir | null
  /** current load on the ground boarding scale (kg) */
  weight: number
  /** vehicle currently driving on/off the ground boarding platform */
  vehicle: Vehicle | null
  /** total cabin steps rotated during this session */
  totalSteps: number
  /** last operation rotation summary */
  lastMove: { dir: RotationDir | null; steps: number; targetId: string } | null
}

export interface SafetyState {
  obstacle: boolean
  eStop: boolean
  entryDoor: 'open' | 'closed'
  barrier: 'up' | 'down'
}

export interface SafetyAlert {
  id: string
  level: 'info' | 'warning'
  title: string
  detail: string
  ack: boolean
}

export interface CompletedOp {
  id: string
  kind: OpKind
  reg: string
  slotId: string
  ts: number
  durationMs: number
  fee?: number
  rrTicket: number
  steps: number
  dir: RotationDir | null
}

type Result = { ok: true; slotId: string } | { ok: false; error: string }

interface ParkingState {
  slots: Slot[]
  ops: Operation[]
  /** Round Robin allocation pointer (0..11) — points to next cabin to inspect */
  rrPointer: number
  /** Monotonic ticket counter for Round Robin job scheduling */
  rrTicketSeq: number
  /** Total operations dispatched by the Round Robin scheduler */
  rrCycles: number
  wheel: WheelState
  safety: SafetyState
  alerts: SafetyAlert[]
  completed: CompletedOp[]
  selectedSlotId: string | null
  highlight: string[]
  tick: number

  selectSlot: (id: string | null) => void
  /** Manual rotation button: step wheel CW or CCW by 1 cabin */
  nudgeWheel: (dir: RotationDir) => void
  parkVehicle: (input: { reg: string; type: VehicleType; slotId?: string }) => Result
  retrieveVehicle: (reg: string) => Result
  reserveSlot: (input: { slotId: string; holder: string; reg: string; minutes: number }) => Result
  cancelReservation: (slotId: string) => boolean
  findAvailable: (type: VehicleType) => Slot[]
  locateVehicle: (reg: string) => Slot | null
  toggleMaintenance: (slotId: string) => void
  setObstacle: (v: boolean) => void
  emergencyStop: () => void
  releaseEmergencyStop: () => void
  ackAlert: (id: string) => void
  dismissCompleted: (id: string) => void
  expireReservations: () => void
  advance: () => void
}

const initialWheel: WheelState = {
  activeIndex: 0,
  angleDeg: 0,
  direction: null,
  weight: 0,
  vehicle: null,
  totalSteps: 0,
  lastMove: null,
}

let highlightToken = 0

export const useParking = create<ParkingState>((set, get) => {
  const setHighlight = (ids: string[], ms = 7000) => {
    const token = ++highlightToken
    set({ highlight: ids })
    window.setTimeout(() => {
      if (token === highlightToken) set({ highlight: [] })
    }, ms)
  }

  const queueOp = (
    kind: OpKind,
    slot: Slot,
    vehicle: Vehicle,
    nextPointer?: number,
  ) => {
    const s = get()
    const ticket = s.rrTicketSeq
    const plan = shortestRotation(s.wheel.activeIndex, slot.index)
    const op: Operation = {
      id: uid('op'),
      kind,
      slotId: slot.id,
      targetIndex: slot.index,
      vehicle,
      phase: 'queued',
      startedAt: Date.now(),
      rotDir: plan.dir,
      totalSteps: plan.steps,
      rrTicket: ticket,
    }
    set({
      ops: [...s.ops, op],
      rrPointer: nextPointer ?? s.rrPointer,
      rrTicketSeq: ticket + 1,
      slots: s.slots.map((x) => (x.id === slot.id ? { ...x, pendingOp: op.id } : x)),
      selectedSlotId: slot.id,
      tick: s.ops.length === 0 ? s.tick + 1 : s.tick,
    })
    return op
  }

  return {
    slots: seedSlots(),
    ops: [],
    rrPointer: 1, // C-02 is next vacant in Round Robin sequence
    rrTicketSeq: 1,
    rrCycles: 0,
    wheel: initialWheel,
    safety: { obstacle: false, eStop: false, entryDoor: 'closed', barrier: 'down' },
    alerts: [
      {
        id: 'al1',
        level: 'warning',
        title: 'Cabin C-08 out of service',
        detail: 'Trunnion bearing & balance inspection in progress — skipped by Round Robin.',
        ack: false,
      },
      {
        id: 'al2',
        level: 'info',
        title: 'Drive chain lubrication due',
        detail: 'Scheduled in 12 days. Round Robin load balancing keeps wear even.',
        ack: false,
      },
      {
        id: 'al3',
        level: 'info',
        title: 'Optical curtain calibration',
        detail: 'Recommended within the next 30 days at the boarding bay.',
        ack: false,
      },
    ],
    completed: [],
    selectedSlotId: 'C-01',
    highlight: [],
    tick: 0,

    selectSlot: (id) => set({ selectedSlotId: id }),

    nudgeWheel: (dir) => {
      const s = get()
      if (s.safety.eStop) {
        notify({ system: 'parking', level: 'danger', title: 'E-Stop active', body: 'Release emergency stop to rotate the wheel.' })
        return
      }
      if (s.safety.obstacle) {
        notify({ system: 'parking', level: 'warning', title: 'Obstacle detected', body: 'Clear the ground bay before rotating.' })
        return
      }
      if (s.ops.length > 0) {
        notify({ system: 'parking', level: 'info', title: 'Wheel busy', body: 'Wait for the current Round Robin operation to finish.' })
        return
      }
      const nextIdx = dir === 'ccw'
        ? (s.wheel.activeIndex + 1) % TOTAL_CABINS
        : (s.wheel.activeIndex - 1 + TOTAL_CABINS) % TOTAL_CABINS
      const nextAngle = s.wheel.angleDeg + (dir === 'ccw' ? -STEP_DEG : STEP_DEG)
      set({
        wheel: {
          ...s.wheel,
          activeIndex: nextIdx,
          angleDeg: nextAngle,
          direction: dir,
          totalSteps: s.wheel.totalSteps + 1,
          lastMove: { dir, steps: 1, targetId: cabinId(nextIdx) },
        },
        selectedSlotId: cabinId(nextIdx),
      })
    },

    parkVehicle: ({ reg: rawReg, type, slotId }) => {
      const s = get()
      const reg = normalizeReg(rawReg)
      const fail = (error: string): Result => {
        notify({ system: 'parking', level: 'danger', title: 'Cannot park vehicle', body: error })
        return { ok: false, error }
      }
      if (!isValidReg(reg)) return fail('Enter a valid registration number, e.g. MH12AB1234.')
      if (s.safety.eStop) return fail('Emergency stop is engaged. Release it first.')
      const exists =
        s.slots.some((x) => x.vehicle?.reg === reg) || s.ops.some((o) => o.vehicle.reg === reg)
      if (exists) return fail(`${formatReg(reg)} is already in the rotary wheel.`)
      const weight = VEHICLE_SPECS[type].weight
      if (weight > WEIGHT_LIMIT)
        return fail(`Vehicle weight ${weight} kg exceeds the cabin limit of ${WEIGHT_LIMIT} kg.`)

      let target: Slot | undefined
      let nextPointer: number | undefined
      let rrSkipped = 0

      if (slotId) {
        target = s.slots.find((x) => x.id === slotId)
      } else {
        const reservedMatch = s.slots.find(
          (x) => x.status === 'reserved' && x.reservation?.reg === reg && !x.pendingOp,
        )
        if (reservedMatch) {
          target = reservedMatch
        } else {
          const picked = allocateRoundRobin(s.slots, s.rrPointer)
          if (picked) {
            target = picked.slot
            nextPointer = picked.nextPointer
            rrSkipped = picked.skipped
          }
        }
      }

      if (!target) return fail('All 12 rotary cabins are currently occupied or unavailable.')
      const problem = validateSlotFor(target, reg)
      if (problem) return fail(problem)

      const vehicle: Vehicle = {
        reg,
        type,
        weight,
        color: VEHICLE_COLORS[Math.floor(Math.random() * VEHICLE_COLORS.length)],
        entryTime: Date.now(),
        mine: true,
      }
      const op = queueOp('park', target, vehicle, nextPointer)
      notify({
        system: 'parking',
        level: 'info',
        title: `Round Robin #${op.rrTicket} · ${target.id}`,
        body: `${formatReg(reg)} assigned${nextPointer !== undefined ? ` (next RR: ${cabinId(nextPointer)}${rrSkipped ? `, skipped ${rrSkipped}` : ''})` : ''}`,
      })
      return { ok: true, slotId: target.id }
    },

    retrieveVehicle: (rawReg) => {
      const s = get()
      const reg = normalizeReg(rawReg)
      const fail = (error: string): Result => {
        notify({ system: 'parking', level: 'danger', title: 'Cannot retrieve vehicle', body: error })
        return { ok: false, error }
      }
      if (s.safety.eStop) return fail('Emergency stop is engaged. Release it first.')
      const slot = s.slots.find((x) => x.vehicle?.reg === reg)
      if (!slot || !slot.vehicle) return fail(`${formatReg(reg)} was not found in the wheel.`)
      if (slot.pendingOp) return fail(`${formatReg(reg)} is already queued in Round Robin.`)
      const op = queueOp('retrieve', slot, slot.vehicle)
      notify({
        system: 'parking',
        level: 'info',
        title: `RR #${op.rrTicket} retrieval queued`,
        body: `Rotating ${slot.id} (${formatReg(reg)}) to ground bay.`,
      })
      return { ok: true, slotId: slot.id }
    },

    reserveSlot: ({ slotId, holder, reg: rawReg, minutes }) => {
      const s = get()
      const reg = normalizeReg(rawReg)
      const fail = (error: string): Result => {
        notify({ system: 'parking', level: 'danger', title: 'Reservation failed', body: error })
        return { ok: false, error }
      }
      if (!isValidReg(reg)) return fail('Enter a valid registration number, e.g. MH12AB1234.')
      if (!holder.trim()) return fail('Please enter the name of the person reserving.')
      const slot = s.slots.find((x) => x.id === slotId)
      if (!slot || !isFree(slot)) return fail(`${slotId} is not available to reserve.`)
      const now = Date.now()
      set({
        slots: s.slots.map((x) =>
          x.id === slotId
            ? {
                ...x,
                status: 'reserved',
                reservation: { reg, holder: holder.trim(), createdAt: now, expiresAt: now + minutes * 60_000 },
              }
            : x,
        ),
        selectedSlotId: slotId,
      })
      notify({
        system: 'parking',
        level: 'success',
        title: `Cabin ${slotId} reserved`,
        body: `${formatReg(reg)} · held for ${duration(minutes * 60_000)}`,
        notice: true,
      })
      return { ok: true, slotId }
    },

    cancelReservation: (slotId) => {
      const s = get()
      const slot = s.slots.find((x) => x.id === slotId)
      if (!slot || slot.status !== 'reserved' || slot.pendingOp) return false
      set({
        slots: s.slots.map((x) => (x.id === slotId ? { ...x, status: 'vacant', reservation: undefined } : x)),
      })
      notify({ system: 'parking', level: 'success', title: 'Reservation cancelled', body: `Cabin ${slotId} is free again.` })
      return true
    },

    findAvailable: () => {
      const s = get()
      const found = suggestSlots(s.slots, s.rrPointer, 3)
      if (found.length) {
        setHighlight(found.map((f) => f.id))
        set({ selectedSlotId: found[0].id })
        notify({
          system: 'parking',
          level: 'success',
          title: `Next RR cabin: ${found[0].id}`,
          body: `Selected circularly from Round Robin pointer (${cabinId(s.rrPointer)}).`,
        })
      } else {
        notify({
          system: 'parking',
          level: 'warning',
          title: 'All cabins occupied',
          body: 'The giant wheel is full right now.',
        })
      }
      return found
    },

    locateVehicle: (rawReg) => {
      const s = get()
      const reg = normalizeReg(rawReg)
      const slot = s.slots.find((x) => x.vehicle?.reg === reg)
      if (!slot) {
        notify({ system: 'parking', level: 'warning', title: 'Vehicle not found', body: `${formatReg(reg)} is not on the wheel.` })
        return null
      }
      set({ selectedSlotId: slot.id })
      setHighlight([slot.id])
      const rot = shortestRotation(s.wheel.activeIndex, slot.index)
      notify({
        system: 'parking',
        level: 'info',
        title: `${formatReg(reg)} is in ${slot.id}`,
        body: rot.steps === 0 ? 'Currently at ground boarding bay.' : `${rot.steps} step(s) ${rot.dir?.toUpperCase()} from ground.`,
      })
      return slot
    },

    toggleMaintenance: (id) => {
      const s = get()
      const slot = s.slots.find((x) => x.id === id)
      if (!slot || slot.pendingOp) return
      if (slot.status === 'vacant') {
        set({ slots: s.slots.map((x) => (x.id === id ? { ...x, status: 'maintenance' } : x)) })
        notify({ system: 'parking', level: 'warning', title: `${id} set to maintenance`, body: 'Round Robin will skip this cabin.', notice: true })
      } else if (slot.status === 'maintenance') {
        set({ slots: s.slots.map((x) => (x.id === id ? { ...x, status: 'vacant' } : x)) })
        notify({ system: 'parking', level: 'success', title: `${id} back in rotation` })
      } else {
        notify({ system: 'parking', level: 'warning', title: 'Cabin in use', body: 'Only vacant cabins can be taken offline.' })
      }
    },

    setObstacle: (obstacle) => {
      const s = get()
      set({ safety: { ...s.safety, obstacle }, tick: s.tick + 1 })
      if (obstacle) {
        notify({
          system: 'parking',
          level: 'danger',
          title: 'Obstacle detected',
          body: s.ops.length ? 'Wheel rotation paused until clear.' : 'Boarding bay locked until clear.',
          notice: true,
        })
      } else {
        notify({ system: 'parking', level: 'success', title: 'Obstacle cleared', body: 'Optical curtains report clear bay.' })
      }
    },

    emergencyStop: () => {
      const s = get()
      set({ safety: { ...s.safety, eStop: true }, tick: s.tick + 1 })
      notify({
        system: 'parking',
        level: 'danger',
        title: 'EMERGENCY STOP engaged',
        body: 'Giant wheel brake locked. All rotation halted.',
        notice: true,
      })
    },

    releaseEmergencyStop: () => {
      const s = get()
      set({ safety: { ...s.safety, eStop: false }, tick: s.tick + 1 })
      notify({ system: 'parking', level: 'success', title: 'Emergency stop released', body: 'Resuming Round Robin queue.' })
    },

    ackAlert: (id) => set((s) => ({ alerts: s.alerts.map((a) => (a.id === id ? { ...a, ack: true } : a)) })),
    dismissCompleted: (id) => set((s) => ({ completed: s.completed.filter((c) => c.id !== id) })),

    expireReservations: () => {
      const s = get()
      const now = Date.now()
      const expired = s.slots.filter((x) => x.status === 'reserved' && !x.pendingOp && (x.reservation?.expiresAt ?? Infinity) < now)
      if (!expired.length) return
      set({
        slots: s.slots.map((x) =>
          expired.some((e) => e.id === x.id) ? { ...x, status: 'vacant', reservation: undefined } : x,
        ),
      })
      expired.forEach((e) =>
        notify({ system: 'parking', level: 'warning', title: 'Reservation expired', body: `Cabin ${e.id} released back to Round Robin.`, notice: true }),
      )
    },

    advance: () => {
      const s = get()
      const op = s.ops[0]
      if (!op || s.safety.eStop || s.safety.obstacle) return
      const slot = s.slots.find((x) => x.id === op.slotId)
      if (!slot) return
      const tick = s.tick + 1
      const goto = (phase: OpPhase, patch?: Partial<Operation>) => ({
        ops: [{ ...op, phase, ...patch }, ...s.ops.slice(1)] as Operation[],
      })
      const park = op.kind === 'park'

      const finish = () => {
        const now = Date.now()
        const durationMs = now - op.startedAt
        const parkedFor = now - op.vehicle.entryTime
        const done: CompletedOp = {
          id: op.id,
          kind: op.kind,
          reg: op.vehicle.reg,
          slotId: op.slotId,
          ts: now,
          durationMs,
          fee: park ? undefined : parkingFee(parkedFor),
          rrTicket: op.rrTicket,
          steps: op.totalSteps,
          dir: op.rotDir,
        }
        set({
          ops: s.ops.slice(1),
          rrCycles: s.rrCycles + 1,
          slots: s.slots.map((x) => (x.id === op.slotId ? { ...x, pendingOp: undefined } : x)),
          wheel: {
            ...s.wheel,
            direction: null,
            vehicle: null,
            weight: 0,
            lastMove: { dir: op.rotDir, steps: op.totalSteps, targetId: op.slotId },
          },
          safety: { ...s.safety, entryDoor: 'closed', barrier: 'down' },
          completed: [done, ...s.completed].slice(0, 5),
          tick,
        })
        notify({
          system: 'parking',
          level: 'success',
          title: park ? `Parked in cabin ${op.slotId}` : `Vehicle delivered from ${op.slotId}`,
          body: park
            ? `RR #${op.rrTicket} · ${formatReg(op.vehicle.reg)} secured`
            : `${formatReg(op.vehicle.reg)} ready · fee ₹${done.fee}`,
          notice: true,
        })
      }

      switch (op.phase) {
        case 'queued':
          set({ ...goto('verify'), tick })
          return

        case 'verify': {
          const plan = shortestRotation(s.wheel.activeIndex, slot.index)
          if (plan.steps === 0) {
            if (park) {
              set({
                ...goto('enter', { rotDir: null, totalSteps: 0 }),
                safety: { ...s.safety, entryDoor: 'open', barrier: 'up' },
                wheel: { ...s.wheel, direction: null, vehicle: op.vehicle, weight: 0 },
                tick,
              })
            } else {
              set({
                ...goto('grab', { rotDir: null, totalSteps: 0 }),
                safety: { ...s.safety, entryDoor: 'open', barrier: 'up' },
                wheel: { ...s.wheel, direction: null, vehicle: op.vehicle, weight: op.vehicle.weight },
                tick,
              })
            }
          } else {
            const nextIdx =
              plan.dir === 'ccw'
                ? (s.wheel.activeIndex + 1) % TOTAL_CABINS
                : (s.wheel.activeIndex - 1 + TOTAL_CABINS) % TOTAL_CABINS
            const nextAngle = s.wheel.angleDeg + (plan.dir === 'ccw' ? -STEP_DEG : STEP_DEG)
            set({
              ...goto('rotate', { rotDir: plan.dir, totalSteps: plan.steps }),
              wheel: {
                ...s.wheel,
                activeIndex: nextIdx,
                angleDeg: nextAngle,
                direction: plan.dir,
                totalSteps: s.wheel.totalSteps + 1,
              },
              tick,
            })
          }
          return
        }

        case 'rotate': {
          if (s.wheel.activeIndex !== slot.index) {
            const dir = op.rotDir ?? shortestRotation(s.wheel.activeIndex, slot.index).dir ?? 'ccw'
            const nextIdx =
              dir === 'ccw'
                ? (s.wheel.activeIndex + 1) % TOTAL_CABINS
                : (s.wheel.activeIndex - 1 + TOTAL_CABINS) % TOTAL_CABINS
            const nextAngle = s.wheel.angleDeg + (dir === 'ccw' ? -STEP_DEG : STEP_DEG)
            set({
              wheel: {
                ...s.wheel,
                activeIndex: nextIdx,
                angleDeg: nextAngle,
                direction: dir,
                totalSteps: s.wheel.totalSteps + 1,
              },
              tick,
            })
          } else if (park) {
            set({
              ...goto('enter'),
              safety: { ...s.safety, entryDoor: 'open', barrier: 'up' },
              wheel: { ...s.wheel, direction: null, vehicle: op.vehicle, weight: 0 },
              tick,
            })
          } else {
            set({
              ...goto('grab'),
              safety: { ...s.safety, entryDoor: 'open', barrier: 'up' },
              wheel: { ...s.wheel, direction: null, vehicle: op.vehicle, weight: op.vehicle.weight },
              tick,
            })
          }
          return
        }

        case 'enter':
          set({
            ...goto('scan'),
            safety: { ...s.safety, entryDoor: 'closed', barrier: 'down' },
            wheel: { ...s.wheel, weight: op.vehicle.weight },
            tick,
          })
          return

        case 'scan':
          set({
            ...goto('release'),
            slots: s.slots.map((x) =>
              x.id === slot.id
                ? {
                    ...x,
                    status: 'occupied',
                    vehicle: op.vehicle,
                    reservation: undefined,
                    useCount: x.useCount + 1,
                  }
                : x,
            ),
            wheel: { ...s.wheel, vehicle: null, weight: 0 },
            tick,
          })
          return

        case 'release':
          finish()
          return

        case 'grab':
          set({
            ...goto('deliver'),
            slots: s.slots.map((x) =>
              x.id === slot.id
                ? { ...x, status: 'vacant', vehicle: undefined, useCount: x.useCount + 1 }
                : x,
            ),
            tick,
          })
          return

        case 'deliver':
          finish()
          return
      }
    },
  }
})
