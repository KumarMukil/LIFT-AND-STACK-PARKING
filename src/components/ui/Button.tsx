import { motion, type HTMLMotionProps } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn, haptic } from '../../lib/utils'
import { useSettings } from '../../store/settingsStore'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'warning'
type Size = 'sm' | 'md' | 'lg' | 'xl'

const variants: Record<Variant, string> = {
  primary:
    'bg-gradient-to-br from-volt-500 to-volt-600 text-white shadow-[0_10px_28px_-10px_rgb(46_123_255/0.8)] hover:brightness-110',
  secondary:
    'bg-ink-800 text-fog border border-[var(--line-strong)] hover:bg-ink-700',
  ghost: 'text-mist hover:bg-white/8 hover:text-fog',
  danger:
    'bg-gradient-to-br from-coral-500 to-coral-600 text-white shadow-[0_10px_28px_-10px_rgb(244_63_94/0.8)] hover:brightness-110',
  success: 'bg-gradient-to-br from-mint-400 to-mint-500 text-ink-950 hover:brightness-105',
  warning: 'bg-gradient-to-br from-amber-400 to-amber-500 text-ink-950 hover:brightness-105',
}

const sizes: Record<Size, string> = {
  sm: 'min-h-10 px-3.5 text-sm gap-1.5 rounded-xl',
  md: 'min-h-12 px-5 text-[0.95rem] gap-2 rounded-2xl',
  lg: 'min-h-14 px-6 text-base gap-2.5 rounded-2xl',
  xl: 'min-h-[4.5rem] px-6 text-lg gap-3 rounded-3xl',
}

interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant
  size?: Size
  loading?: boolean
  icon?: ReactNode
  block?: boolean
  children?: ReactNode
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  icon,
  block,
  className,
  children,
  disabled,
  onClick,
  type = 'button',
  ...rest
}: ButtonProps) {
  const haptics = useSettings((s) => s.haptics)
  return (
    <motion.button
      type={type}
      whileTap={disabled || loading ? undefined : { scale: 0.96 }}
      whileHover={disabled || loading ? undefined : { y: -1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onClick={(e) => {
        if (haptics) haptic()
        onClick?.(e)
      }}
      className={cn(
        'inline-flex select-none items-center justify-center font-semibold tracking-tight transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-45',
        variants[variant],
        sizes[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : icon}
      {children}
    </motion.button>
  )
}
