import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fmtSignedPercent } from '@/lib/format'

/**
 * Coloured change indicator. `invert` flips the good/bad colouring for metrics
 * where down is good (e.g. unemployment, inflation).
 */
export function DeltaBadge({
  value,
  invert = false,
  suffix,
  className,
}: {
  value: number
  invert?: boolean
  suffix?: string
  className?: string
}) {
  const up = value > 0
  const good = invert ? !up : up
  const neutral = Math.abs(value) < 0.05
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-semibold tnum',
        neutral
          ? 'bg-muted text-muted-foreground'
          : good
            ? 'bg-[color-mix(in_oklch,var(--success)_15%,transparent)] text-[var(--success)]'
            : 'bg-destructive/12 text-destructive',
        className,
      )}
    >
      {!neutral && <Icon className="size-3" />}
      {suffix ? `${fmtSignedPercent(value)} ${suffix}` : fmtSignedPercent(value)}
    </span>
  )
}
