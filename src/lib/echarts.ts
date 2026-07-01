import * as echarts from 'echarts/core'
import {
  LineChart,
  BarChart,
  CandlestickChart,
  ScatterChart,
  PieChart,
  MapChart,
} from 'echarts/charts'
import {
  GridComponent,
  TooltipComponent,
  DataZoomComponent,
  MarkLineComponent,
  MarkAreaComponent,
  LegendComponent,
  VisualMapComponent,
  GraphicComponent,
  GeoComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { EChartsCoreOption } from 'echarts/core'

echarts.use([
  LineChart,
  BarChart,
  CandlestickChart,
  ScatterChart,
  PieChart,
  MapChart,
  GridComponent,
  TooltipComponent,
  DataZoomComponent,
  MarkLineComponent,
  MarkAreaComponent,
  LegendComponent,
  VisualMapComponent,
  GraphicComponent,
  GeoComponent,
  CanvasRenderer,
])

export type ECOption = EChartsCoreOption
export default echarts

export interface Tokens {
  text: string
  muted: string
  border: string
  card: string
  popover: string
  primary: string
  success: string
  warning: string
  destructive: string
  palette: string[]
  up: string
  down: string
  grid: string
  fontFamily: string
}

/**
 * Resolve a CSS custom property to its computed colour value.
 * ECharts draws to canvas, where `var(--x)` is NOT valid — but the resolved
 * `oklch(...)` string is. Always resolve before passing colours to ECharts.
 */
export const cssVar = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || name

/** Read the live design tokens from CSS custom properties (theme-aware). */
export function getThemeTokens(): Tokens {
  const cs = getComputedStyle(document.documentElement)
  const v = (n: string) => cs.getPropertyValue(n).trim()
  return {
    text: v('--foreground'),
    muted: v('--muted-foreground'),
    border: v('--border'),
    card: v('--card'),
    popover: v('--popover'),
    primary: v('--primary'),
    success: v('--success'),
    warning: v('--warning'),
    destructive: v('--destructive'),
    palette: ['--chart-1', '--chart-2', '--chart-3', '--chart-4', '--chart-5', '--chart-6'].map(v),
    up: v('--success'),
    down: v('--destructive'),
    grid: v('--border'),
    fontFamily:
      getComputedStyle(document.body).fontFamily ||
      'Inter, ui-sans-serif, system-ui, sans-serif',
  }
}

/** Common chart styling derived from tokens; pages merge their series on top. */
export function baseOption(t: Tokens): ECOption {
  return {
    color: t.palette,
    animationDuration: 600,
    animationEasing: 'cubicOut',
    textStyle: { fontFamily: t.fontFamily, color: t.text },
    grid: { left: 8, right: 16, top: 22, bottom: 6, containLabel: true },
    tooltip: {
      trigger: 'axis',
      backgroundColor: t.popover,
      borderColor: t.border,
      borderWidth: 1,
      padding: [8, 10],
      textStyle: { color: t.text, fontFamily: t.fontFamily, fontSize: 12 },
      axisPointer: {
        lineStyle: { color: t.muted, width: 1, type: 'dashed' },
        crossStyle: { color: t.muted },
      },
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      axisLine: { lineStyle: { color: t.border } },
      axisTick: { show: false },
      axisLabel: { color: t.muted, fontSize: 11, hideOverlap: true },
      splitLine: { show: false },
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: t.muted, fontSize: 11 },
      splitLine: { lineStyle: { color: t.grid, opacity: 0.5 } },
    },
  }
}

const isPlainObject = (x: unknown): x is Record<string, unknown> =>
  !!x && typeof x === 'object' && !Array.isArray(x)

/** Deep-merge ECharts options (arrays from `over` replace those in `base`). */
export function mergeOption<T = ECOption>(base: unknown, over: unknown): T {
  if (!isPlainObject(base) || !isPlainObject(over)) return (over ?? base) as T
  const out: Record<string, unknown> = { ...base }
  for (const k of Object.keys(over)) {
    out[k] =
      isPlainObject(base[k]) && isPlainObject(over[k])
        ? mergeOption(base[k], over[k])
        : over[k]
  }
  return out as T
}
