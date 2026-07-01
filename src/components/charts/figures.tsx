import { useMemo } from 'react'
import { EChart } from './echart'
import { cssVar, type ECOption, type Tokens } from '@/lib/echarts'

const colorFor = (t: Tokens, colorVar: string | undefined, i: number) =>
  colorVar ? cssVar(colorVar) : t.palette[i % t.palette.length]

// ───────────────────────────────────────────────────── time series ──────

export interface TSeries {
  name: string
  points: { date: string; value: number }[]
  colorVar?: string
  area?: boolean
  width?: number
  step?: 'end' | false
  dashed?: boolean
}

export function TimeSeriesFigure({
  series,
  height = 300,
  valueSuffix = '',
  decimals = 1,
  legend = true,
  smooth = true,
  band,
  markLines,
}: {
  series: TSeries[]
  height?: number
  valueSuffix?: string
  decimals?: number
  legend?: boolean
  smooth?: boolean
  band?: [number, number]
  markLines?: { y: number; label: string }[]
}) {
  const option = useMemo(
    () =>
      (t: Tokens): ECOption => {
        const showLegend = legend && series.length > 1
        return {
          legend: showLegend
            ? {
                top: 0,
                right: 0,
                icon: 'roundRect',
                itemWidth: 10,
                itemHeight: 10,
                itemGap: 14,
                textStyle: { color: t.muted, fontSize: 11 },
              }
            : undefined,
          grid: { left: 6, right: 16, top: showLegend ? 28 : 14, bottom: 6, containLabel: true },
          tooltip: {
            trigger: 'axis',
            valueFormatter: (v: number) =>
              v == null ? '–' : `${Number(v).toFixed(decimals)}${valueSuffix}`,
          },
          xAxis: { type: 'time', axisLabel: { hideOverlap: true } },
          yAxis: { type: 'value', scale: true, axisLabel: { formatter: `{value}${valueSuffix}` } },
          series: series.map((s, i) => {
            const c = colorFor(t, s.colorVar, i)
            return {
              name: s.name,
              type: 'line',
              smooth,
              showSymbol: false,
              step: s.step || false,
              data: s.points.map((p) => [new Date(p.date).getTime(), p.value]),
              lineStyle: { width: s.width ?? 2, color: c, type: s.dashed ? 'dashed' : 'solid' },
              itemStyle: { color: c },
              // Disable the hover emphasis state entirely: ECharts auto-derives an
              // emphasis colour by "lifting" the base colour, but zrender can't parse
              // oklch() → it renders transparent and the line/area vanishes on hover.
              emphasis: { disabled: true },
              areaStyle: s.area ? { color: c, opacity: 0.14 } : undefined,
              markLine:
                i === 0 && markLines
                  ? {
                      silent: true,
                      symbol: 'none',
                      lineStyle: { color: t.muted, type: 'dashed' },
                      label: { color: t.muted, fontSize: 10, position: 'insideEndTop' },
                      data: markLines.map((m) => ({ yAxis: m.y, label: { formatter: m.label } })),
                    }
                  : undefined,
              markArea:
                i === 0 && band
                  ? {
                      silent: true,
                      itemStyle: { color: t.primary, opacity: 0.06 },
                      data: [[{ yAxis: band[0] }, { yAxis: band[1] }]],
                    }
                  : undefined,
            }
          }),
        }
      },
    [series, height, valueSuffix, decimals, legend, smooth, band, markLines],
  )
  return <EChart option={option} height={height} />
}

// ───────────────────────────────────────────────────── candlestick ──────

export function CandlestickFigure({
  candles,
  height = 340,
  decimals = 4,
  zoomStart = 60,
}: {
  candles: { date: string; open: number; high: number; low: number; close: number }[]
  height?: number
  decimals?: number
  zoomStart?: number
}) {
  const option = useMemo(
    () =>
      (t: Tokens): ECOption => ({
        grid: { left: 6, right: 14, top: 14, bottom: 56, containLabel: true },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'cross', lineStyle: { color: t.muted, type: 'dashed' } },
        },
        xAxis: {
          type: 'category',
          data: candles.map((c) => c.date),
          boundaryGap: true,
          axisLabel: { hideOverlap: true, formatter: (v: string) => v.slice(0, 7) },
        },
        yAxis: { type: 'value', scale: true, axisLabel: { formatter: (v: number) => v.toFixed(2) } },
        dataZoom: [
          { type: 'inside', start: zoomStart, end: 100 },
          {
            type: 'slider',
            height: 20,
            bottom: 12,
            start: zoomStart,
            end: 100,
            borderColor: t.border,
            fillerColor: 'transparent',
            dataBackground: { lineStyle: { color: t.muted }, areaStyle: { color: t.border } },
            handleStyle: { color: t.card, borderColor: t.muted },
            moveHandleStyle: { color: t.muted },
            textStyle: { color: t.muted, fontSize: 10 },
          },
        ],
        series: [
          {
            type: 'candlestick',
            data: candles.map((c) => [c.open, c.close, c.low, c.high]),
            itemStyle: {
              color: t.up,
              color0: t.down,
              borderColor: t.up,
              borderColor0: t.down,
              borderWidth: 1,
            },
            tooltip: {
              formatter: (p: any) => {
                const [, o, c, l, h] = p.value
                const f = (x: number) => Number(x).toFixed(decimals)
                return `<b>${p.name}</b><br/>O ${f(o)} · H ${f(h)}<br/>L ${f(l)} · C ${f(c)}`
              },
            },
          },
        ],
      }),
    [candles, height, decimals, zoomStart],
  )
  return <EChart option={option} height={height} />
}

// ─────────────────────────────────────────────────────────── bars ──────

export interface BarDatum {
  name: string
  value: number
  colorVar?: string
}

export function BarFigure({
  data,
  height = 300,
  horizontal = false,
  valueSuffix = '',
  decimals = 0,
  colorVar = '--chart-1',
  maxLabel,
}: {
  data: BarDatum[]
  height?: number
  horizontal?: boolean
  valueSuffix?: string
  decimals?: number
  colorVar?: string
  maxLabel?: number
}) {
  const option = useMemo(
    () =>
      (t: Tokens): ECOption => {
        const cat = {
          type: 'category' as const,
          data: data.map((d) => d.name),
          axisLabel: {
            color: t.muted,
            fontSize: 11,
            hideOverlap: true,
            formatter: (v: string) =>
              maxLabel && v.length > maxLabel ? `${v.slice(0, maxLabel)}…` : v,
          },
          axisTick: { show: false },
        }
        const val = {
          type: 'value' as const,
          axisLabel: { color: t.muted, fontSize: 11, formatter: `{value}${valueSuffix}` },
          splitLine: { lineStyle: { color: t.grid, opacity: 0.5 } },
        }
        return {
          grid: { left: 6, right: 18, top: 10, bottom: 6, containLabel: true },
          tooltip: {
            trigger: 'axis',
            axisPointer: { type: 'shadow' },
            valueFormatter: (v: number) => `${Number(v).toFixed(decimals)}${valueSuffix}`,
          },
          xAxis: horizontal ? val : cat,
          yAxis: horizontal ? { ...cat, inverse: true } : val,
          series: [
            {
              type: 'bar',
              data: data.map((d) => ({
                value: d.value,
                itemStyle: { color: colorFor(t, d.colorVar ?? colorVar, 0) },
              })),
              barWidth: '58%',
              itemStyle: { borderRadius: horizontal ? [0, 5, 5, 0] : [5, 5, 0, 0] },
              emphasis: { disabled: true },
            },
          ],
        }
      },
    [data, height, horizontal, valueSuffix, decimals, colorVar, maxLabel],
  )
  return <EChart option={option} height={height} />
}

// ─────────────────────────────────────────────────────────── donut ──────

export function DonutFigure({
  data,
  height = 280,
  centerTitle,
  centerValue,
}: {
  data: BarDatum[]
  height?: number
  centerTitle?: string
  centerValue?: string
}) {
  // Donut sits in the upper portion; legend runs along the bottom. The centre
  // label is an HTML overlay so it's pixel-centred and never affected by hover.
  const CENTER_Y = '43%'
  const option = useMemo(
    () =>
      (t: Tokens): ECOption => ({
        tooltip: { trigger: 'item', valueFormatter: (v: number) => String(v) },
        legend: {
          bottom: 0,
          left: 'center',
          orient: 'horizontal',
          icon: 'circle',
          itemWidth: 9,
          itemHeight: 9,
          itemGap: 14,
          textStyle: { color: t.muted, fontSize: 11 },
        },
        series: [
          {
            type: 'pie',
            radius: ['56%', '76%'],
            center: ['50%', CENTER_Y],
            avoidLabelOverlap: true,
            label: { show: false },
            labelLine: { show: false },
            // Disable hover emphasis: zrender can't lift the oklch slice colour,
            // so the auto emphasis fill renders transparent (slice vanishes).
            emphasis: { disabled: true },
            data: data.map((d, i) => ({
              name: d.name,
              value: d.value,
              itemStyle: { color: colorFor(t, d.colorVar, i), borderColor: t.card, borderWidth: 2 },
            })),
          },
        ],
      }),
    [data, height, centerTitle, centerValue],
  )
  return (
    <div className="relative">
      <EChart option={option} height={height} />
      {centerValue && (
        <div
          className="pointer-events-none absolute inset-x-0 flex flex-col items-center"
          style={{ top: CENTER_Y, transform: 'translateY(-50%)' }}
        >
          <span className="font-display text-2xl font-bold leading-none tnum">{centerValue}</span>
          {centerTitle && (
            <span className="mt-1 text-xs text-muted-foreground">{centerTitle}</span>
          )}
        </div>
      )}
    </div>
  )
}
