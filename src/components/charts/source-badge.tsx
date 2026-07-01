import { cn } from '@/lib/utils'

/** Honest provenance chip: green pulse for live open data, muted for synthetic. */
export function SourceBadge({
  live,
  label,
  className,
}: {
  live: boolean
  label?: string
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground',
        className,
      )}
      title={label}
    >
      <span className="relative flex size-1.5">
        {live && (
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-70" />
        )}
        <span
          className={cn(
            'relative inline-flex size-1.5 rounded-full',
            live ? 'bg-success' : 'bg-muted-foreground/50',
          )}
        />
      </span>
      {live ? 'Live data' : 'Sample data'}
    </span>
  )
}
