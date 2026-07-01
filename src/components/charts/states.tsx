import { cn } from '@/lib/utils'

export function ChartSkeleton({ height = 300, className }: { height?: number; className?: string }) {
  return (
    <div
      className={cn('w-full animate-pulse rounded-lg bg-muted/60', className)}
      style={{ height }}
    />
  )
}

export function ChartMessage({
  height = 300,
  children,
}: {
  height?: number
  children: React.ReactNode
}) {
  return (
    <div
      className="grid w-full place-items-center rounded-lg border border-dashed border-border text-sm text-muted-foreground"
      style={{ height }}
    >
      {children}
    </div>
  )
}
