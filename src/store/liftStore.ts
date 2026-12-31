import { create } from 'zustand'
import {
  CAPACITY_PERSONS,
  MAX_FLOOR,
  MIN_FLOOR,
  clearServed,
  nextDirection,
  shouldStop,
  type Dir,
  type HallCall,
  type LiftPhase,
} from '../engine/liftEngine'
import { floorName, floorSpeech } from '../lib/utils'
import { speak } from '../lib/speech'
import { notify } from './notificationStore'
import { useSettings } from './settingsStore'

interface EmergencyState {
  since: number
  /** 0 = alert sent, 1 = operator connecting, 2 = operator connected */
  stage: 0 | 1 | 2
}

interface LiftState {
  /** last floor the car has reached */
  floor: number
  /** floor the car is currently travelling toward (one step ahead) */
  moveTo: number | null
  direction: Dir | null
  phase: LiftPhase
  carCalls: number[]
  hallCalls: HallCall[]
  passengers: number
  emergency: EmergencyState | null
  wheelchair: boolean
  userFloor: number
  traffic: boolean
  /** bumps whenever the simulation clock should be rescheduled */
  tick: number
  doorsOpenedAt: number | null

  selectFloor: (floor: number) => void
  hallCall: (floor: number, dir: Dir) => void
  openDoors: () => void
  closeDoors: () => void
  triggerEmergency: () => void
  resetEmergency: () => void
  progressEmergency: () => void
  setUserFloor: (floor: number) => void
  setWheelchair: (v: boolean) => void
  setTraffic: (v: boolean) => void
  advance: () => void
}

const say = (text: string) => {
  if (useSettings.getState().voice) speak(text)
}

export const useLift = create<LiftState>((set, get) => ({
  floor: 0,
  moveTo: null,
  direction: null,
  phase: 'idle',
  carCalls: [],
  hallCalls: [],
  passengers: 2,
  emergency: null,
  wheelchair: false,
  userFloor: 0,
  traffic: false,
  tick: 0,
  doorsOpenedAt: null,

  selectFloor: (target) => {
    const s = get()
    if (s.emergency) {
      notify({ system: 'lift', level: 'warning', title: 'Emergency mode active', body: 'Floor selection is disabled until reset.' })
      return
    }
    const atRest = s.moveTo === null
    if (target === s.floor && atRest) {
      if (s.phase === 'idle' || s.phase === 'doorsClosing') get().openDoors()
      else set({ tick: s.tick + 1 })
      return
    }
    if (s.carCalls.includes(target)) {
      set({ carCalls: s.carCalls.filter((f) => f !== target) })
      notify({ system: 'lift', level: 'info', title: `${floorName(target)} cancelled` })
      return
    }
    set({ carCalls: [...s.carCalls, target], tick: s.phase === 'idle' ? s.tick + 1 : s.tick })
    say(`${floorSpeech(target)} selected`)
    notify({ system: 'lift', level: 'info', title: `${floorName(target)} selected` })
  },

  hallCall: (floor, dir) => {
    const s = get()
    if (s.emergency) {
      notify({ system: 'lift', level: 'warning', title: 'Emergency mode active', body: 'Lift calls are disabled until reset.' })
      return
    }
    if (floor === s.floor && s.moveTo === null && s.phase !== 'moving') {
      get().openDoors()
      return
    }
    if (s.hallCalls.some((h) => h.floor === floor && h.dir === dir)) {
      set({ hallCalls: s.hallCalls.filter((h) => !(h.floor === floor && h.dir === dir)) })
      notify({ system: 'lift', level: 'info', title: 'Call cancelled' })
      return
    }
    set({ hallCalls: [...s.hallCalls, { floor, dir }], tick: s.phase === 'idle' ? s.tick + 1 : s.tick })
    say(`Lift called to ${floorSpeech(floor)}, going ${dir}`)
    notify({ system: 'lift', level: 'info', title: `Lift called to ${floorName(floor)}`, body: `Going ${dir}` })
  },

  openDoors: () => {
    const s = get()
    if (s.moveTo !== null || s.phase === 'moving') {
      notify({ system: 'lift', level: 'warning', title: 'Doors locked while moving', body: 'Doors can only open at a floor.' })
      return
    }
    if (s.phase === 'doorsOpen' || s.phase === 'doorsOpening') {
      set({ tick: s.tick + 1, phase: 'doorsOpen' })
      notify({ system: 'lift', level: 'info', title: 'Doors held open' })
      return
    }
    set({ phase: 'doorsOpening', tick: s.tick + 1 })
    say('Doors opening')
  },

  closeDoors: () => {
    const s = get()
    if (s.phase === 'doorsOpen' || s.phase === 'doorsOpening') {
      set({ phase: 'doorsClosing', tick: s.tick + 1 })
      say('Doors closing')
    } else {
      notify({ system: 'lift', level: 'info', title: 'Doors already closed' })
    }
  },

  triggerEmergency: () => {
    const s = get()
    if (s.emergency) return
    let patch: Partial<LiftState> = {}
    if (s.moveTo !== null) {
      // land on the nearest floor and release the doors
      patch = { floor: s.moveTo, moveTo: null, phase: 'doorsOpening' }
    } else if (s.phase === 'idle' || s.phase === 'doorsClosing') {
      patch = { phase: 'doorsOpening' }
    }
    set({ ...patch, emergency: { since: Date.now(), stage: 0 }, tick: s.tick + 1 })
    say('Emergency alert sent. Help is on the way. Please stay calm.')
    notify({
      system: 'lift',
      level: 'danger',
      title: 'Emergency assistance requested',
      body: 'Lift halted. Building security has been alerted.',
      notice: true,
    })
  },

  progressEmergency: () => {
    const e = get().emergency
    if (!e || e.stage >= 2) return
    const stage = (e.stage + 1) as 1 | 2
    set({ emergency: { ...e, stage } })
    if (stage === 2) {
      say('Security operator connected.')
      notify({ system: 'lift', level: 'success', title: 'Security operator connected', body: 'Two-way audio is live.' })
    }
  },

  resetEmergency: () => {
    const s = get()
    if (!s.emergency) return
    set({ emergency: null, tick: s.tick + 1 })
    say('Emergency cleared. Lift returning to service.')
    notify({ system: 'lift', level: 'success', title: 'Lift back in service', body: 'Emergency cleared by operator.', notice: true })
  },

  setUserFloor: (floor) => set({ userFloor: Math.min(MAX_FLOOR, Math.max(MIN_FLOOR, floor)) }),
  setWheelchair: (wheelchair) => {
    set({ wheelchair })
    notify({
      system: 'lift',
      level: 'info',
      title: wheelchair ? 'Wheelchair assist ON' : 'Wheelchair assist OFF',
      body: wheelchair ? 'Doors stay open longer and calls get priority.' : undefined,
    })
  },
  setTraffic: (traffic) => set({ traffic }),

  advance: () => {
    const s = get()
    if (s.emergency) return
    const bump = s.tick + 1

    switch (s.phase) {
      case 'idle': {
        const here = s.carCalls.includes(s.floor) || s.hallCalls.some((h) => h.floor === s.floor)
        if (here) {
          const cleared = clearServed(s.floor, null, s.carCalls, s.hallCalls)
          set({ carCalls: cleared.car, hallCalls: cleared.hall, phase: 'doorsOpening', tick: bump })
          say('Doors opening')
          return
        }
        const dir = nextDirection(s.floor, s.direction, s.carCalls, s.hallCalls)
        if (!dir) {
          set({ direction: null })
          return
        }
        set({ direction: dir, phase: 'moving', moveTo: s.floor + (dir === 'up' ? 1 : -1), tick: bump })
        return
      }

      case 'moving': {
        const floor = s.moveTo ?? s.floor
        const dir = s.direction ?? 'up'
        if (shouldStop(floor, dir, s.carCalls, s.hallCalls)) {
          const wasRequested = s.carCalls.includes(floor) || floor === s.userFloor
          const cleared = clearServed(floor, dir, s.carCalls, s.hallCalls)
          const leaving = Math.floor(Math.random() * (s.passengers + 1))
          const entering = Math.floor(Math.random() * 3)
          const passengers = Math.min(CAPACITY_PERSONS, Math.max(0, s.passengers - leaving + entering))
          set({
            floor,
            moveTo: null,
            carCalls: cleared.car,
            hallCalls: cleared.hall,
            phase: 'doorsOpening',
            passengers,
            tick: bump,
          })
          say(`${floorSpeech(floor)}. Doors opening.`)
          notify({
            system: 'lift',
            level: 'success',
            title: `Arrived at ${floorName(floor)}`,
            toast: wasRequested,
          })
          return
        }
        const nd = nextDirection(floor, dir, s.carCalls, s.hallCalls)
        if (!nd) {
          set({ floor, moveTo: null, phase: 'idle', direction: null, tick: bump })
          return
        }
        set({ floor, direction: nd, moveTo: floor + (nd === 'up' ? 1 : -1), tick: bump })
        return
      }

      case 'doorsOpening':
        set({ phase: 'doorsOpen', doorsOpenedAt: Date.now(), tick: bump })
        return

      case 'doorsOpen':
        set({ phase: 'doorsClosing', tick: bump })
        return

      case 'doorsClosing': {
        const dir = nextDirection(s.floor, s.direction, s.carCalls, s.hallCalls)
        set({ phase: 'idle', direction: dir, tick: bump })
        return
      }
    }
  },
}))

export function liftCaption(s: Pick<LiftState, 'phase' | 'floor' | 'moveTo' | 'direction' | 'emergency'>): string {
  if (s.emergency) return 'Emergency — lift halted, help requested'
  switch (s.phase) {
    case 'moving':
      return `Moving ${s.direction ?? 'up'} to ${floorName(s.moveTo ?? s.floor)}`
    case 'doorsOpening':
      return 'Doors opening'
    case 'doorsOpen':
      return 'Doors open — please enter or exit'
    case 'doorsClosing':
      return 'Doors closing — please stand clear'
    default:
      return 'Ready — select a floor'
  }
}
