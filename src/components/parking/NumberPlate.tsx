import { cn } from '../../lib/utils'
import { formatReg } from '../../engine/parkingEngine'

export function NumberPlate({ reg, className, size = 'md' }: { reg: string; className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const text = formatReg(reg) || '— — — —'
  return (
    <span
      className={cn(
        'inline-flex items-stretch overflow-hidden rounded-md border-2 border-black/80 bg-[#f4f1e4] font-display font-bold tracking-wider text-black shadow-md',
        size === 'sm' && 'text-xs',
        size === 'md' && 'text-sm',
        size === 'lg' && 'text-lg',
        className,
      )}
      aria-label={`Registration ${text}`}
    >
      <span className="flex flex-col items-center justify-center bg-[#1c3f94] px-1 text-[0.5rem] leading-none text-white">
        <span aria-hidden="true">★</span>
        IND
      </span>
      <span className={cn('px-2 whitespace-nowrap', size === 'lg' ? 'py-1' : 'py-0.5')}>{text}</span>
    </span>
  )
}
