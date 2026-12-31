import { create } from 'zustand'
import { uid } from '../lib/utils'

export type Level = 'info' | 'success' | 'warning' | 'danger'
export type SystemKey = 'lift' | 'parking' | 'system'

export interface Notice {
  id: string
  system: SystemKey
  level: Level
  title: string
  body?: string
  ts: number
  read: boolean
}

export interface Toast {
  id: string
  level: Level
  title: string
  body?: string
}

export interface Activity {
  id: string
  system: SystemKey
  level: Level
  text: string
  ts: number
}

interface EmitInput {
  system: SystemKey
  level?: Level
  title: string
  body?: string
  /** show a transient toast (default true) */
  toast?: boolean
  /** keep in the notification centre (default false) */
  notice?: boolean
}

interface NotificationState {
  notices: Notice[]
  toasts: Toast[]
  activity: Activity[]
  emit: (n: EmitInput) => void
  dismissToast: (id: string) => void
  markAllRead: () => void
  markRead: (id: string) => void
  clearNotices: () => void
}

const now = Date.now()
const min = 60_000

export const useNotifications = create<NotificationState>((set) => ({
  notices: [
    {
      id: 'n1', system: 'parking', level: 'warning', ts: now - 14 * min, read: false,
      title: 'Maintenance scheduled',
      body: 'Slot L4-C is out of service for hydraulic inspection.',
    },
    {
      id: 'n2', system: 'lift', level: 'info', ts: now - 52 * min, read: false,
      title: 'Lift serviced',
      body: 'Monthly safety inspection passed. Next due in 28 days.',
    },
    {
      id: 'n3', system: 'system', level: 'success', ts: now - 3 * 60 * min, read: true,
      title: 'All systems verified',
      body: 'Nightly diagnostics completed with no faults.',
    },
  ],
  toasts: [],
  activity: [
    { id: 'a1', system: 'parking', level: 'success', ts: now - 6 * min, text: 'MH12KP4821 stored at L2-B' },
    { id: 'a2', system: 'lift', level: 'info', ts: now - 11 * min, text: 'Lift served floor 6 → Ground' },
    { id: 'a3', system: 'parking', level: 'info', ts: now - 27 * min, text: 'Slot L1-D reserved for MH14XY0099' },
    { id: 'a4', system: 'system', level: 'success', ts: now - 58 * min, text: 'Diagnostics passed on all subsystems' },
  ],
  emit: ({ system, level = 'info', title, body, toast = true, notice = false }) =>
    set((s) => {
      const id = uid('evt')
      const ts = Date.now()
      return {
        toasts: toast ? [...s.toasts.slice(-3), { id, level, title, body }] : s.toasts,
        notices: notice ? [{ id, system, level, title, body, ts, read: false }, ...s.notices].slice(0, 40) : s.notices,
        activity: [{ id, system, level, text: body ? `${title} — ${body}` : title, ts }, ...s.activity].slice(0, 30),
      }
    }),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  markAllRead: () => set((s) => ({ notices: s.notices.map((n) => ({ ...n, read: true })) })),
  markRead: (id) => set((s) => ({ notices: s.notices.map((n) => (n.id === id ? { ...n, read: true } : n)) })),
  clearNotices: () => set({ notices: [] }),
}))

export const notify = (input: EmitInput): void => useNotifications.getState().emit(input)
