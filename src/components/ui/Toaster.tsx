import { AnimatePresence, motion } from 'framer-motion'
import { AlertOctagon, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { useEffect } from 'react'
import { useNotifications, type Level, type Toast } from '../../store/notificationStore'
import { cn } from '../../lib/utils'

const icons: Record<Level, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertOctagon,
}
const colors: Record<Level, string> = {
  info: 'text-volt-400 bg-volt-500/15',
  success: 'text-mint-400 bg-mint-400/15',
  warning: 'text-amber-400 bg-amber-400/15',
  danger: 'text-coral-400 bg-coral-500/20',
}
const bars: Record<Level, string> = {
  info: 'bg-volt-400',
  success: 'bg-mint-400',
  warning: 'bg-amber-400',
  danger: 'bg-coral-400',
}

function ToastCard({ toast }: { toast: Toast }) {
  const dismiss = useNotifications((s) => s.dismissToast)
  const life = toast.level === 'danger' ? 6500 : 4200
  useEffect(() => {
    const id = window.setTimeout(() => dismiss(toast.id), life)
    return () => window.clearTimeout(id)
  }, [dismiss, toast.id, life])
  const Icon = icons[toast.level]
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 40, scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      className="glass-solid pointer-events-auto relative overflow-hidden rounded-2xl p-3.5 pr-10 shadow-2xl"
      role={toast.level === 'danger' ? 'alert' : 'status'}
    >
      <div className="flex gap-3">
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', colors[toast.level])}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-sm leading-snug font-semibold">{toast.title}</p>
          {toast.body && <p className="mt-0.5 text-[0.8rem] leading-snug text-mist">{toast.body}</p>}
        </div>
      </div>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => dismiss(toast.id)}
        className="absolute top-2 right-2 grid size-8 place-items-center rounded-lg text-slate hover:bg-white/10 hover:text-fog"
      >
        <X className="size-4" />
      </button>
      <motion.span
        className={cn('absolute bottom-0 left-0 h-0.5', bars[toast.level])}
        initial={{ width: '100%' }}
        animate={{ width: '0%' }}
        transition={{ duration: life / 1000, ease: 'linear' }}
      />
    </motion.div>
  )
}

export function Toaster() {
  const toasts = useNotifications((s) => s.toasts)
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 top-3 z-[70] flex flex-col gap-2 md:inset-x-auto md:top-auto md:right-6 md:bottom-6 md:w-[22rem] md:flex-col-reverse"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <ToastCard key={t.id} toast={t} />
        ))}
      </AnimatePresence>
    </div>
  )
}
