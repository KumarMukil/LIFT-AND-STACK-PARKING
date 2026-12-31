import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type SimSpeed = 1 | 2 | 4

interface SettingsState {
  userName: string
  largeMode: boolean
  highContrast: boolean
  reducedMotion: boolean
  voice: boolean
  haptics: boolean
  speed: SimSpeed
  toggle: (key: 'largeMode' | 'highContrast' | 'reducedMotion' | 'voice' | 'haptics') => void
  setSpeed: (s: SimSpeed) => void
  setUserName: (name: string) => void
  reset: () => void
}

const defaults = {
  userName: 'Aarav',
  largeMode: false,
  highContrast: false,
  reducedMotion: false,
  voice: false,
  haptics: true,
  speed: 1 as SimSpeed,
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...defaults,
      toggle: (key) => set((s) => ({ [key]: !s[key] }) as Partial<SettingsState>),
      setSpeed: (speed) => set({ speed }),
      setUserName: (userName) => set({ userName }),
      reset: () => set({ ...defaults }),
    }),
    { name: 'vertix-settings' },
  ),
)

/** Reflect settings on <html> so CSS can react to them. */
export function applySettingsToDocument(s: SettingsState): void {
  const root = document.documentElement
  root.dataset.size = s.largeMode ? 'large' : 'normal'
  root.dataset.contrast = s.highContrast ? 'high' : 'normal'
  root.dataset.motion = s.reducedMotion ? 'reduced' : 'full'
}
