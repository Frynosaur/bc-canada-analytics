import { useMemo } from 'react'
import echarts, { cssVar, type ECOption, type Tokens } from '@/lib/echarts'
import type { FeatureCollection } from '@/lib/data'
import { EChart } from './echart'

let registeredKey = ''

// Hex stops — ECharts' visualMap interpolates colours with zrender's parser,
// which does NOT understand oklch(), so fixed hex is required here.
const SCHEME = ['#2ba8a1', '#e8b04b', '#e5484d'] // low → high

interface ChoroplethProps {
  geojson: FeatureCollection<{ name: string; code: string }>
  mapName?: string
  data: { name: string; value: number }[]
  label: string
  suffix?: string
  height?: number
  /** When true, high values use the "warm" colour (e.g. high unemployment = bad). */
  highIsBad?: boolean
}

/** Lightweight (non-WebGL) ECharts choropleth for the national comparison. */
export function ChoroplethMap({
  geojson,
  mapName = 'canada',
  data,
  label,
  suffix = '',
  height = 440,
  highIsBad = true,
}: ChoroplethProps) {
  if (geojson && registeredKey !== mapName) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    echarts.registerMap(mapName, geojson as any)
    registeredKey = mapName
  }
  const values = data.map((d) => d.value)
  const min = Math.floor(Math.min(...values))
  const max = Math.ceil(Math.max(...values))

  const option = useMemo(
    () =>
      (t: Tokens): ECOption => {
        const colorRange = highIsBad ? SCHEME : [...SCHEME].reverse()
        return {
          tooltip: {
            trigger: 'item',
            backgroundColor: t.popover,
            borderColor: t.border,
            textStyle: { color: t.text, fontFamily: t.fontFamily, fontSize: 12 },
            formatter: (p: { name: string; value: number }) =>
              p.value != null && !Number.isNaN(p.value)
                ? `<b>${p.name}</b><br/>${label}: ${Number(p.value).toFixed(1)}${suffix}`
                : `${p.name}<br/><span style="opacity:.6">no data</span>`,
          },
          visualMap: {
            min,
            max,
            calculable: true,
            orient: 'horizontal',
            left: 'center',
            bottom: 6,
            itemWidth: 14,
            itemHeight: 130,
            inRange: { color: colorRange },
            textStyle: { color: t.muted, fontSize: 11 },
            formatter: (v: number) => `${Number(v).toFixed(0)}${suffix}`,
          },
          series: [
            {
              type: 'map',
              map: mapName,
              roam: false,
              aspectScale: 0.8,
              data: data.map((d) => ({ name: d.name, value: d.value })),
              itemStyle: { areaColor: t.muted, borderColor: t.card, borderWidth: 0.8 },
              emphasis: {
                focus: 'none',
                label: { show: false },
                itemStyle: { areaColor: cssVar('--primary') },
              },
              select: { disabled: true },
              label: { show: false },
            },
          ],
        }
      },
    [data, min, max, label, suffix, highIsBad, mapName],
  )

  return <EChart option={option} height={height} bare />
}
