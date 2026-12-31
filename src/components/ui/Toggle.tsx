import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'

export function Toggle({
  checked,
  onChange,
  label,
  description,
  icon,
  disabled,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  description?: string
  icon?: ReactNode
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'flex w-full min-h-[4.25rem] items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'border-volt-500/50 bg-volt-500/10' : 'border-[var(--line)] bg-ink-900/50 hover:bg-ink-800/70',
      )}
    >
      {icon && (
        <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', checked ? 'bg-volt-500/20 text-volt-300' : 'bg-white/5 text-mist')}>
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[0.95rem] font-semibold">{label}</span>
        {description && <span className="block text-[0.8rem] leading-snug text-mist">{description}</span>}
      </span>
      <span
        className={cn('relative inline-flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors', checked ? 'bg-volt-500' : 'bg-ink-600')}
        aria-hidden="true"
      >
        <motion.span
          className="size-6 rounded-full bg-white shadow-md"
          animate={{ x: checked ? 24 : 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 32 }}
        />
      </span>
    </button>
  )
}
