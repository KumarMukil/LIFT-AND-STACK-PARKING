import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, ShieldAlert, X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { useConfirmStore } from '../../store/uiStore'
import { cn } from '../../lib/utils'
import { Button } from './Button'

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

/** open dialogs, last = top-most */
const dialogStack: object[] = []

interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  role?: 'dialog' | 'alertdialog'
  width?: 'md' | 'lg' | 'xl'
  hideClose?: boolean
}

/** Bottom sheet on phones, centred modal from md up. Focus-trapped, Esc to close. */
export function Sheet({ open, onClose, title, description, children, role = 'dialog', width = 'md', hideClose }: SheetProps) {
  const panel = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  const titleId = useId()
  const descId = useId()

  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const me = {}
    dialogStack.push(me)
    const previous = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const t = window.setTimeout(() => {
      const el = panel.current?.querySelector<HTMLElement>('[data-autofocus]') ?? panel.current
      el?.focus()
    }, 60)
    const onKey = (e: KeyboardEvent) => {
      if (dialogStack[dialogStack.length - 1] !== me) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        closeRef.current()
      } else if (e.key === 'Tab' && panel.current) {
        const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE))
        if (!items.length) return
        const first = items[0]
        const last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(t)
      const i = dialogStack.indexOf(me)
      if (i >= 0) dialogStack.splice(i, 1)
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      previous?.focus?.()
    }
  }, [open])

  const maxW = { md: 'md:max-w-lg', lg: 'md:max-w-2xl', xl: 'md:max-w-4xl' }[width]

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6">
          <motion.div
            className="absolute inset-0 bg-ink-950/75 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            ref={panel}
            role={role}
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descId : undefined}
            tabIndex={-1}
            initial={{ y: 60, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 60, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            className={cn(
              'glass-solid relative flex max-h-[92dvh] w-full flex-col rounded-t-[32px] shadow-2xl outline-none md:rounded-[32px]',
              'shadow-[0_-20px_80px_-20px_rgb(46_123_255/0.35)]',
              maxW,
            )}
          >
            <div className="mx-auto mt-2.5 h-1.5 w-12 shrink-0 rounded-full bg-ink-500 md:hidden" aria-hidden="true" />
            <header className="flex items-start justify-between gap-4 px-5 pt-4 pb-3 sm:px-6">
              <div>
                <h2 id={titleId} className="font-display text-xl font-semibold tracking-tight">
                  {title}
                </h2>
                {description && (
                  <p id={descId} className="mt-1 text-sm text-mist">
                    {description}
                  </p>
                )}
              </div>
              {!hideClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close dialog"
                  className="grid size-11 shrink-0 place-items-center rounded-2xl text-mist transition-colors hover:bg-white/10 hover:text-fog"
                >
                  <X className="size-5" />
                </button>
              )}
            </header>
            <div className="safe-bottom flex-1 overflow-y-auto px-5 pb-6 sm:px-6">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

/** Mounted once – renders whichever confirmation is pending. */
export function ConfirmHost() {
  const options = useConfirmStore((s) => s.options)
  const answer = useConfirmStore((s) => s.answer)
  const tone = options?.tone ?? 'primary'
  const Icon = tone === 'danger' ? ShieldAlert : AlertTriangle
  return (
    <Sheet
      open={!!options}
      onClose={() => answer(false)}
      title={options?.title ?? ''}
      role="alertdialog"
      hideClose
    >
      <div className="flex gap-4">
        <span
          className={cn(
            'grid size-12 shrink-0 place-items-center rounded-2xl',
            tone === 'danger' && 'bg-coral-500/15 text-coral-400',
            tone === 'warning' && 'bg-amber-400/15 text-amber-400',
            tone === 'primary' && 'bg-volt-500/15 text-volt-400',
          )}
        >
          <Icon className="size-6" />
        </span>
        <p className="pt-1 text-[0.95rem] leading-relaxed text-mist">{options?.body}</p>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <Button variant="secondary" size="lg" onClick={() => answer(false)} data-autofocus>
          {options?.cancelLabel ?? 'Cancel'}
        </Button>
        <Button
          variant={tone === 'danger' ? 'danger' : tone === 'warning' ? 'warning' : 'primary'}
          size="lg"
          onClick={() => answer(true)}
        >
          {options?.confirmLabel ?? 'Confirm'}
        </Button>
      </div>
    </Sheet>
  )
}
