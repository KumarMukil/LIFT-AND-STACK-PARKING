import type { ReactNode } from 'react'

export function PageHeader({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: ReactNode
  title: string
  subtitle: string
  children?: ReactNode
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="flex items-center gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-3xl border border-volt-500/40 bg-gradient-to-br from-volt-500/25 to-mint-400/10 text-volt-300 shadow-glow">
          {icon}
        </span>
        <div>
          <h1 className="font-display text-2xl leading-tight font-bold tracking-tight sm:text-3xl">{title}</h1>
          <p className="text-sm text-mist sm:text-base">{subtitle}</p>
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}
