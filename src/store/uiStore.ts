import { create } from 'zustand'

export type SheetKey =
  | 'park'
  | 'retrieve'
  | 'reserve'
  | 'find'
  | 'locate'
  | 'cancel'
  | 'quick'
  | 'notifications'

interface UiState {
  sheet: SheetKey | null
  args: { slotId?: string; reg?: string }
  open: (sheet: SheetKey, args?: { slotId?: string; reg?: string }) => void
  close: () => void
}

export const useUi = create<UiState>((set) => ({
  sheet: null,
  args: {},
  open: (sheet, args = {}) => set({ sheet, args }),
  close: () => set({ sheet: null, args: {} }),
}))

/* ───────── Promise based confirmation dialogs ───────── */
export interface ConfirmOptions {
  title: string
  body: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'primary' | 'warning'
}

interface ConfirmState {
  options: ConfirmOptions | null
  resolver: ((v: boolean) => void) | null
  ask: (o: ConfirmOptions) => Promise<boolean>
  answer: (v: boolean) => void
}

export const useConfirmStore = create<ConfirmState>((set, get) => ({
  options: null,
  resolver: null,
  ask: (options) =>
    new Promise<boolean>((resolve) => {
      get().resolver?.(false)
      set({ options, resolver: resolve })
    }),
  answer: (v) => {
    get().resolver?.(v)
    set({ options: null, resolver: null })
  },
}))

export const confirmAction = (o: ConfirmOptions): Promise<boolean> => useConfirmStore.getState().ask(o)
