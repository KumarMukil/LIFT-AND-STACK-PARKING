export type Tone = 'blue' | 'green' | 'amber' | 'red' | 'slate'

export const toneText: Record<Tone, string> = {
  blue: 'text-volt-400',
  green: 'text-mint-400',
  amber: 'text-amber-400',
  red: 'text-coral-400',
  slate: 'text-mist',
}

export const toneBg: Record<Tone, string> = {
  blue: 'bg-volt-500/15 border-volt-500/40',
  green: 'bg-mint-400/12 border-mint-400/40',
  amber: 'bg-amber-400/12 border-amber-400/40',
  red: 'bg-coral-500/15 border-coral-400/45',
  slate: 'bg-white/5 border-white/15',
}

export const toneDot: Record<Tone, string> = {
  blue: 'bg-volt-400',
  green: 'bg-mint-400',
  amber: 'bg-amber-400',
  red: 'bg-coral-400',
  slate: 'bg-slate',
}
