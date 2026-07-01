import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Sparkline } from './sparkline'
import { DeltaBadge } from './delta-badge'
import { cn } from '@/lib/utils'

interface KpiCardProps {
  label: string
  value: React.ReactNode
  unit?: string
  delta?: number
  invertDelta?: boolean
  spark?: number[]
  colorVar?: string
  icon?: React.ReactNode
  footnote?: string
  className?: string
}

export function KpiCard({
  label,
  value,
  unit,
  delta,
  invertDelta,
  spark,
  colorVar = '--chart-1',
  icon,
  footnote,
  className,
}: KpiCardProps) {
  return (
    <Card className={cn('relative overflow-hidden p-4', className)}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        {icon && (
          <span className="grid size-7 place-items-center rounded-md bg-secondary text-muted-foreground [&_svg]:size-4">
            {icon}
          </span>
        )}
      </div>
      <div className="mt-2 flex items-end gap-1.5">
        <span className="font-display text-2xl font-semibold leading-none tnum">{value}</span>
        {unit && <span className="pb-0.5 text-xs text-muted-foreground">{unit}</span>}
      </div>
      <div className="mt-1.5 flex h-5 items-center gap-2">
        {delta !== undefined && <DeltaBadge value={delta} invert={invertDelta} />}
        {footnote && <span className="truncate text-xs text-muted-foreground">{footnote}</span>}
      </div>
      {spark && spark.length > 1 && (
        <div className="mt-2 -mb-1">
          <Sparkline data={spark} colorVar={colorVar} height={34} />
        </div>
      )}
    </Card>
  )
}

export function KpiCardSkeleton() {
  return (
    <Card className="p-4">
      <div className="h-3 w-20 animate-pulse rounded bg-muted" />
      <div className="mt-3 h-7 w-24 animate-pulse rounded bg-muted" />
      <div className="mt-3 h-8 w-full animate-pulse rounded bg-muted" />
    </Card>
  )
}
