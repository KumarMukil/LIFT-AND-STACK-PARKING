import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { useEffect, type ReactNode } from 'react'
import { cn } from '../../lib/utils'
import { toneBg, toneDot, toneText, type Tone } from './tones'

/* ───────── Card ───────── */
export function Card({
  children,
  className,
  as: Tag = 'section',
  ...rest
}: {
  children: ReactNode
  className?: string
  as?: 'section' | 'div' | 'article'
  'aria-label'?: string
  'aria-labelledby'?: string
  id?: string
}) {
  return (
    <Tag className={cn('glass rounded-[28px] p-4 sm:p-5', className)} {...rest}>
      {children}
    </Tag>
  )
}

export function SectionTitle({
  icon,
  title,
  subtitle,
  action,
  id,
}: {
  icon?: ReactNode
  title: string
  subtitle?: string
  action?: ReactNode
  id?: string
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        {icon && (
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl border border-volt-500/30 bg-volt-500/12 text-volt-400">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h2 id={id} className="font-display text-lg leading-tight font-semibold tracking-tight">
            {title}
          </h2>
          {subtitle && <p className="text-sm text-mist">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}

/* ───────── Live dot + pill ───────── */
export function LiveDot({ tone = 'green', pulse = true }: { tone?: Tone; pulse?: boolean }) {
  return (
    <span className={cn('relative inline-flex size-2.5 rounded-full', toneDot[tone], toneText[tone])} aria-hidden="true">
      {pulse && <span className={cn('absolute inset-0 rounded-full animate-pulse-ring', toneDot[tone])} />}
    </span>
  )
}

export function StatusPill({
  tone = 'slate',
  children,
  pulse,
  icon,
  className,
}: {
  tone?: Tone
  children: ReactNode
  pulse?: boolean
  icon?: ReactNode
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap',
        toneBg[tone],
        toneText[tone],
        className,
      )}
    >
      {icon ?? <LiveDot tone={tone} pulse={!!pulse} />}
      {children}
    </span>
  )
}

/* ───────── Animated number ───────── */
export function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  const mv = useMotionValue(value)
  const text = useTransform(mv, (v) => String(Math.round(v)))
  useEffect(() => {
    const controls = animate(mv, value, { duration: 0.7, ease: 'easeOut' })
    return () => controls.stop()
  }, [mv, value])
  return <motion.span className={cn('tabular', className)}>{text}</motion.span>
}

/* ───────── Radial gauge ───────── */
export function Gauge({
  value,
  max,
  tone = 'blue',
  size = 96,
  stroke = 9,
  children,
  label,
}: {
  value: number
  max: number
  tone?: Tone
  size?: number
  stroke?: number
  children?: ReactNode
  label: string
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.min(1, Math.max(0, value / max))
  const color: Record<Tone, string> = {
    blue: 'var(--color-volt-400)',
    green: 'var(--color-mint-400)',
    amber: 'var(--color-amber-400)',
    red: 'var(--color-coral-400)',
    slate: 'var(--color-mist)',
  }
  return (
    <div
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={label}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-ink-600)" strokeWidth={stroke} opacity={0.6} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color[tone]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ type: 'spring', stiffness: 80, damping: 18 }}
          style={{ filter: `drop-shadow(0 0 6px ${color[tone]})` }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  )
}

/* ───────── Segmented control ───────── */
export function Segmented<T extends string | number>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode }[]
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-2xl border border-[var(--line)] bg-ink-900/70 p-1">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative min-h-10 min-w-12 rounded-xl px-3 text-sm font-semibold transition-colors',
              active ? 'text-white' : 'text-mist hover:text-fog',
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${label}`}
                className="absolute inset-0 rounded-xl bg-volt-600"
                transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/* ───────── Progress steps ───────── */
export function ProgressSteps({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-center" aria-label="Operation progress">
      {steps.map((label, i) => {
        const done = i < current
        const active = i === current
        return (
          <li key={label} className="flex min-w-0 flex-1 items-center last:flex-none" aria-current={active ? 'step' : undefined}>
            <div className="flex flex-col items-center gap-1">
              <span
                className={cn(
                  'grid size-6 place-items-center rounded-full border text-[0.65rem] font-bold transition-all',
                  done && 'border-mint-400 bg-mint-400 text-ink-950',
                  active && 'border-volt-400 bg-volt-500/25 text-volt-300 shadow-glow',
                  !done && !active && 'border-[var(--line-strong)] text-slate',
                )}
              >
                {done ? '✓' : i + 1}
              </span>
              <span className={cn('text-[0.65rem] leading-none font-medium', active ? 'text-fog' : 'text-slate')}>{label}</span>
            </div>
            {i < steps.length - 1 && (
              <span className="mx-1 mb-4 h-0.5 flex-1 overflow-hidden rounded bg-ink-600">
                <motion.span
                  className="block h-full bg-mint-400"
                  initial={false}
                  animate={{ width: done ? '100%' : '0%' }}
                  transition={{ duration: 0.5 }}
                />
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
