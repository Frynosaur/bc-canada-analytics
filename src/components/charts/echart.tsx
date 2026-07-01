import * as React from 'react'
import echarts, {
  baseOption,
  getThemeTokens,
  mergeOption,
  type ECOption,
  type Tokens,
} from '@/lib/echarts'
import { useTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'

type OptionInput = ECOption | ((tokens: Tokens) => ECOption)

interface EChartProps {
  option: OptionInput
  /** Height in px (or any CSS length). */
  height?: number | string
  className?: string
  /** Disable the common base styling (rare; for fully custom charts). */
  bare?: boolean
  onReady?: (chart: ReturnType<typeof echarts.init>) => void
}

/**
 * Thin, theme-aware React wrapper around a tree-shaken ECharts instance.
 * Re-applies options on theme change and resizes with its container.
 */
export function EChart({ option, height = 300, className, bare, onReady }: EChartProps) {
  const ref = React.useRef<HTMLDivElement>(null)
  const chartRef = React.useRef<ReturnType<typeof echarts.init> | null>(null)
  const { theme } = useTheme()

  React.useEffect(() => {
    if (!ref.current) return
    const chart = echarts.init(ref.current, undefined, { renderer: 'canvas' })
    chartRef.current = chart
    const ro = new ResizeObserver(() => chart.resize())
    ro.observe(ref.current)
    onReady?.(chart)
    return () => {
      ro.disconnect()
      chart.dispose()
      chartRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  React.useEffect(() => {
    const chart = chartRef.current
    if (!chart) return
    const tokens = getThemeTokens()
    const resolved = typeof option === 'function' ? option(tokens) : option
    const merged = bare ? resolved : mergeOption(baseOption(tokens), resolved)
    chart.setOption(merged, { notMerge: true })
  }, [option, theme, bare])

  return (
    <div
      ref={ref}
      className={cn('w-full', className)}
      style={{ height: typeof height === 'number' ? `${height}px` : height }}
    />
  )
}
