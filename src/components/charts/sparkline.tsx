import { useId } from 'react'
import { cn } from '@/lib/utils'

interface SparklineProps {
  data: number[]
  height?: number
  /** CSS color variable name, e.g. '--chart-1'. */
  colorVar?: string
  strokeWidth?: number
  className?: string
  fill?: boolean
}

/** Minimal dependency-free SVG sparkline — cheap enough for many KPI cards. */
export function Sparkline({
  data,
  height = 38,
  colorVar = '--primary',
  strokeWidth = 1.5,
  className,
  fill = true,
}: SparklineProps) {
  const id = useId()
  if (!data || data.length < 2) return null
  const W = 100
  const H = height
  const min = Math.min(...data)
  const max = Math.max(...data)
  const span = max - min || 1
  const stepX = W / (data.length - 1)
  const pts = data.map((v, i) => [i * stepX, H - ((v - min) / span) * (H - 4) - 2] as const)
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join(' ')
  const area = `${line} L ${W} ${H} L 0 ${H} Z`
  const color = `var(${colorVar})`
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      height={H}
      preserveAspectRatio="none"
      className={cn('block', className)}
      aria-hidden
    >
      {fill && (
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.22} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
      )}
      {fill && <path d={area} fill={`url(#${id})`} />}
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
