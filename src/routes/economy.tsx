import { useMemo } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import {
  useFx,
  useHousing,
  useInflation,
  useLabour,
  usePopulation,
  useProvinceMetrics,
  useProvincesGeo,
  useRates,
  useSectors,
  sinceMonths,
  monthlyDownsample,
  type Point,
} from '@/lib/data'
import { cssVar, type ECOption, type Tokens } from '@/lib/echarts'
import { EChart } from '@/components/charts/echart'
import { ChartCard } from '@/components/charts/chart-card'
import {
  BarFigure,
  CandlestickFigure,
  DonutFigure,
  TimeSeriesFigure,
  type BarDatum,
} from '@/components/charts/figures'
import { ChoroplethMap } from '@/components/charts/choropleth'
import { ChartSkeleton } from '@/components/charts/states'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

type Region = 'bc' | 'ca' | 'compare'
type ChoroMetric = 'unemployment' | 'popGrowth'

interface EconomySearch {
  region: Region
  range: number
  metric: ChoroMetric
  metro: string
}

const RANGES: { label: string; months: number }[] = [
  { label: '3Y', months: 36 },
  { label: '5Y', months: 60 },
  { label: '10Y', months: 120 },
  { label: 'Max', months: 0 },
]

export const Route = createFileRoute('/economy')({
  validateSearch: (search: Record<string, unknown>): EconomySearch => ({
    region: (['bc', 'ca', 'compare'].includes(search.region as string)
      ? (search.region as Region)
      : 'compare'),
    range: Number(search.range) || 60,
    metric: search.metric === 'popGrowth' ? 'popGrowth' : 'unemployment',
    metro: typeof search.metro === 'string' ? search.metro : 'Vancouver',
  }),
  component: EconomyPage,
})

function EconomyPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const set = (patch: Partial<EconomySearch>) =>
    navigate({ search: (p) => ({ ...p, ...patch }) })

  const rates = useRates()
  const fx = useFx()
  const inflation = useInflation()
  const labour = useLabour()
  const sectors = useSectors()
  const population = usePopulation()
  const housing = useHousing()
  const provinceMetrics = useProvinceMetrics()
  const provincesGeo = useProvincesGeo()

  const { region, range } = search
  const prep = (pts: Point[]) => sinceMonths(monthlyDownsample(pts), range)

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Economy &amp; Society</h1>
          <p className="mt-1.5 max-w-2xl text-muted-foreground">
            Live Bank of Canada rates and currency, alongside inflation, jobs, population and
            housing across British Columbia and Canada.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Range
          </span>
          <ToggleGroup
            type="single"
            value={String(range)}
            onValueChange={(v) => v && set({ range: Number(v) })}
          >
            {RANGES.map((r) => (
              <ToggleGroupItem key={r.months} value={String(r.months)}>
                {r.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      </header>

      {/* Rates & currency */}
      <SectionTitle>Rates &amp; currency</SectionTitle>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ChartCard
          title="Policy rate & GoC bond yields"
          description="Overnight target with 2-, 5- and 10-year benchmark yields"
          source={rates.data ? { live: rates.data.meta.live } : undefined}
          className="lg:col-span-2"
        >
          {rates.data ? (
            <TimeSeriesFigure
              height={300}
              valueSuffix="%"
              smooth={false}
              series={[
                { name: 'Policy', points: prep(rates.data.policy), colorVar: '--chart-1', step: 'end', width: 2 },
                { name: '2Y', points: prep(rates.data.yields['2Y']), colorVar: '--chart-6', width: 1.5 },
                { name: '5Y', points: prep(rates.data.yields['5Y']), colorVar: '--chart-5', width: 1.5 },
                { name: '10Y', points: prep(rates.data.yields['10Y']), colorVar: '--chart-3', width: 1.5 },
              ]}
            />
          ) : (
            <ChartSkeleton height={300} />
          )}
        </ChartCard>

        <ChartCard
          title="Yield curve, today"
          description="Government of Canada benchmark"
          source={rates.data ? { live: rates.data.meta.live } : undefined}
        >
          {rates.data ? (
            <YieldCurveChart curve={rates.data.curve} policy={rates.data.policyLatest} />
          ) : (
            <ChartSkeleton height={300} />
          )}
        </ChartCard>
      </div>

      <div className="mt-4">
        <ChartCard
          title="The loonie against the US dollar"
          description="Weekly open–high–low–close, value of one Canadian dollar in US dollars"
          source={fx.data ? { live: fx.data.meta.live } : undefined}
        >
          {fx.data ? (
            <CandlestickFigure candles={fx.data.weekly} height={340} decimals={4} zoomStart={70} />
          ) : (
            <ChartSkeleton height={340} />
          )}
        </ChartCard>
      </div>

      {/* Prices & inflation */}
      <SectionTitle>Prices &amp; inflation</SectionTitle>
      <ChartCard
        title="Inflation, headline vs core"
        description="Year-over-year CPI with the Bank of Canada's preferred core measures and 1–3% band"
        source={inflation.data ? { live: inflation.data.meta.live } : undefined}
      >
        {inflation.data ? (
          <TimeSeriesFigure
            height={320}
            valueSuffix="%"
            band={inflation.data.meta.band}
            markLines={[{ y: inflation.data.meta.target, label: 'Target 2%' }]}
            series={[
              { name: 'Headline', points: sinceMonths(inflation.data.series.headline, range), colorVar: '--chart-3', area: true, width: 2.5 },
              { name: 'Trim', points: sinceMonths(inflation.data.series.trim, range), colorVar: '--chart-1', width: 1.5 },
              { name: 'Median', points: sinceMonths(inflation.data.series.median, range), colorVar: '--chart-5', width: 1.5 },
              { name: 'Common', points: sinceMonths(inflation.data.series.common, range), colorVar: '--chart-6', width: 1.5 },
            ]}
          />
        ) : (
          <ChartSkeleton height={320} />
        )}
      </ChartCard>

      {/* Jobs & people */}
      <SectionTitle
        right={
          <ToggleGroup
            type="single"
            value={region}
            onValueChange={(v) => v && set({ region: v as Region })}
          >
            <ToggleGroupItem value="bc">BC</ToggleGroupItem>
            <ToggleGroupItem value="ca">Canada</ToggleGroupItem>
            <ToggleGroupItem value="compare">Compare</ToggleGroupItem>
          </ToggleGroup>
        }
      >
        Jobs &amp; people
      </SectionTitle>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ChartCard
          title="Unemployment rate"
          description={regionLabel(region)}
          source={labour.data ? { live: labour.data.meta.live } : undefined}
          className="lg:col-span-2"
        >
          {labour.data ? (
            <TimeSeriesFigure
              height={300}
              valueSuffix="%"
              series={unemploymentSeries(labour.data.series, region, range)}
            />
          ) : (
            <ChartSkeleton height={300} />
          )}
        </ChartCard>

        <ChartCard
          title="BC employment by industry"
          description="Thousands employed"
          source={sectors.data ? { live: sectors.data.meta.live } : undefined}
        >
          {sectors.data ? (
            <BarFigure height={300} horizontal data={sectors.data.sectors} maxLabel={20} colorVar="--chart-1" />
          ) : (
            <ChartSkeleton height={300} />
          )}
        </ChartCard>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ChartCard
          title="Population growth, indexed"
          description="Indexed to 100 at series start"
          source={population.data ? { live: population.data.meta.live } : undefined}
          className="lg:col-span-2"
        >
          {population.data ? (
            <TimeSeriesFigure
              height={280}
              valueSuffix=""
              decimals={1}
              series={populationSeries(population.data.quarterly, region)}
            />
          ) : (
            <ChartSkeleton height={280} />
          )}
        </ChartCard>

        <ChartCard
          title="BC growth, by source"
          description="Latest-year components, thousands"
          source={population.data ? { live: population.data.meta.live } : undefined}
        >
          {population.data ? (
            <DonutFigure
              height={280}
              centerTitle="growth %"
              centerValue={`${population.data.bcGrowthPct}%`}
              data={population.data.components.map((c, i) => ({
                name: c.label.replace('Net non-permanent residents', 'Non-perm. residents'),
                value: Math.abs(c.value),
                colorVar: `--chart-${(i % 6) + 1}`,
              }))}
            />
          ) : (
            <ChartSkeleton height={280} />
          )}
        </ChartCard>
      </div>

      {/* Housing */}
      <SectionTitle
        right={
          housing.data && (
            <Select value={search.metro} onValueChange={(v) => set({ metro: v })}>
              <SelectTrigger className="h-8 w-40 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {housing.data.metros.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )
        }
      >
        Housing
      </SectionTitle>
      <ChartCard
        title={`Housing starts & benchmark price — ${search.metro}`}
        description="Monthly starts (bars) and benchmark price in $000s (line)"
        source={housing.data ? { live: housing.data.meta.live } : undefined}
      >
        {housing.data ? (
          <HousingChart
            rows={sinceMonths(housing.data.series[search.metro] ?? [], range)}
          />
        ) : (
          <ChartSkeleton height={320} />
        )}
      </ChartCard>

      {/* Across Canada */}
      <SectionTitle
        right={
          <ToggleGroup
            type="single"
            value={search.metric}
            onValueChange={(v) => v && set({ metric: v as ChoroMetric })}
          >
            <ToggleGroupItem value="unemployment">Unemployment</ToggleGroupItem>
            <ToggleGroupItem value="popGrowth">Pop. growth</ToggleGroupItem>
          </ToggleGroup>
        }
      >
        Across Canada
      </SectionTitle>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ChartCard
          title={metricLabel(search.metric)}
          description="By province & territory"
          source={provinceMetrics.data ? { live: false } : undefined}
          className="lg:col-span-2"
          contentClassName="px-2"
        >
          {provincesGeo.data && provinceMetrics.data ? (
            <ChoroplethMap
              geojson={provincesGeo.data}
              height={440}
              label={metricLabel(search.metric)}
              suffix="%"
              highIsBad={search.metric === 'unemployment'}
              data={provinceMetrics.data.rows.map((r) => ({
                name: r.name,
                value: search.metric === 'unemployment' ? r.unemployment : r.popGrowth,
              }))}
            />
          ) : (
            <ChartSkeleton height={440} />
          )}
        </ChartCard>

        <ChartCard title="Ranked" description="Highest to lowest">
          {provinceMetrics.data ? (
            <BarFigure
              height={440}
              horizontal
              valueSuffix="%"
              decimals={1}
              data={rankedProvinces(provinceMetrics.data.rows, search.metric)}
            />
          ) : (
            <ChartSkeleton height={440} />
          )}
        </ChartCard>
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────── derived series ──────

function regionLabel(r: Region) {
  return r === 'bc' ? 'British Columbia' : r === 'ca' ? 'Canada' : 'British Columbia vs Canada'
}

function unemploymentSeries(
  rows: { date: string; bc_unemp: number; ca_unemp: number }[],
  region: Region,
  range: number,
) {
  const sliced = sinceMonths(rows, range)
  const bc = { name: 'British Columbia', points: sliced.map((r) => ({ date: r.date, value: r.bc_unemp })), colorVar: '--chart-1', area: region === 'bc', width: 2 }
  const ca = { name: 'Canada', points: sliced.map((r) => ({ date: r.date, value: r.ca_unemp })), colorVar: '--chart-4', area: region === 'ca', width: 2 }
  if (region === 'bc') return [bc]
  if (region === 'ca') return [ca]
  return [bc, ca]
}

function populationSeries(
  rows: { date: string; bc: number; ca: number }[],
  region: Region,
) {
  const index = (vals: number[]) => vals.map((v) => (v / vals[0]) * 100)
  const bcIdx = index(rows.map((r) => r.bc))
  const caIdx = index(rows.map((r) => r.ca))
  const bc = { name: 'British Columbia', points: rows.map((r, i) => ({ date: quarterToDate(r.date), value: Number(bcIdx[i].toFixed(2)) })), colorVar: '--chart-1', area: region === 'bc', width: 2 }
  const ca = { name: 'Canada', points: rows.map((r, i) => ({ date: quarterToDate(r.date), value: Number(caIdx[i].toFixed(2)) })), colorVar: '--chart-4', area: region === 'ca', width: 2 }
  if (region === 'bc') return [bc]
  if (region === 'ca') return [ca]
  return [bc, ca]
}

function quarterToDate(q: string) {
  const [y, qq] = q.split('-Q')
  const month = (Number(qq) - 1) * 3
  return `${y}-${String(month + 1).padStart(2, '0')}-01`
}

function metricLabel(m: ChoroMetric) {
  return m === 'unemployment' ? 'Unemployment rate' : 'Population growth'
}

function rankedProvinces(
  rows: { code: string; name: string; unemployment: number; popGrowth: number }[],
  metric: ChoroMetric,
): BarDatum[] {
  return rows
    .map((r) => ({
      name: r.code,
      value: metric === 'unemployment' ? r.unemployment : r.popGrowth,
      colorVar: r.code === 'BC' ? '--chart-1' : '--muted-foreground',
    }))
    .sort((a, b) => b.value - a.value)
}

// ─────────────────────────────────────────────── inline charts ──────

function YieldCurveChart({
  curve,
  policy,
}: {
  curve: { maturity: string; yield: number }[]
  policy: number
}) {
  const option = useMemo(
    () =>
      (t: Tokens): ECOption => ({
        grid: { left: 6, right: 16, top: 16, bottom: 24, containLabel: true },
        tooltip: { trigger: 'axis', valueFormatter: (v: number) => `${Number(v).toFixed(2)}%` },
        xAxis: {
          type: 'category',
          data: ['O/N', ...curve.map((c) => c.maturity)],
          boundaryGap: false,
          axisLabel: { color: t.muted, fontSize: 11 },
          axisLine: { lineStyle: { color: t.border } },
        },
        yAxis: {
          type: 'value',
          scale: true,
          axisLabel: { color: t.muted, fontSize: 11, formatter: '{value}%' },
          splitLine: { lineStyle: { color: t.grid, opacity: 0.5 } },
        },
        series: [
          {
            type: 'line',
            smooth: true,
            symbol: 'circle',
            symbolSize: 7,
            data: [policy, ...curve.map((c) => c.yield)],
            lineStyle: { width: 2.5, color: cssVar('--chart-1') },
            itemStyle: { color: cssVar('--chart-1') },
            areaStyle: { color: cssVar('--chart-1'), opacity: 0.12 },
            label: { show: true, position: 'top', color: t.muted, fontSize: 10, formatter: (p: { value: number }) => `${Number(p.value).toFixed(2)}` },
          },
        ],
      }),
    [curve, policy],
  )
  return <EChart option={option} height={300} bare />
}

function HousingChart({
  rows,
}: {
  rows: { date: string; starts: number; price: number }[]
}) {
  const option = useMemo(
    () =>
      (t: Tokens): ECOption => ({
        legend: {
          top: 0,
          right: 0,
          icon: 'roundRect',
          itemWidth: 10,
          itemHeight: 10,
          textStyle: { color: t.muted, fontSize: 11 },
        },
        grid: { left: 6, right: 8, top: 28, bottom: 6, containLabel: true },
        tooltip: { trigger: 'axis', axisPointer: { type: 'cross', lineStyle: { color: t.muted, type: 'dashed' } } },
        xAxis: { type: 'time', axisLabel: { color: t.muted, fontSize: 11, hideOverlap: true }, axisLine: { lineStyle: { color: t.border } } },
        yAxis: [
          {
            type: 'value',
            name: 'Starts',
            nameTextStyle: { color: t.muted, fontSize: 10 },
            axisLabel: { color: t.muted, fontSize: 11 },
            splitLine: { lineStyle: { color: t.grid, opacity: 0.5 } },
          },
          {
            type: 'value',
            name: '$000s',
            nameTextStyle: { color: t.muted, fontSize: 10 },
            position: 'right',
            axisLabel: { color: t.muted, fontSize: 11, formatter: (v: number) => `$${v}` },
            splitLine: { show: false },
          },
        ],
        series: [
          {
            name: 'Starts',
            type: 'bar',
            yAxisIndex: 0,
            data: rows.map((r) => [new Date(r.date).getTime(), r.starts]),
            itemStyle: { color: cssVar('--chart-1'), borderRadius: [3, 3, 0, 0], opacity: 0.85 },
            barWidth: '55%',
          },
          {
            name: 'Benchmark price',
            type: 'line',
            yAxisIndex: 1,
            smooth: true,
            showSymbol: false,
            data: rows.map((r) => [new Date(r.date).getTime(), r.price]),
            lineStyle: { width: 2.5, color: cssVar('--chart-4') },
            itemStyle: { color: cssVar('--chart-4') },
          },
        ],
      }),
    [rows],
  )
  return <EChart option={option} height={320} bare />
}

// ───────────────────────────────────────────────────── layout ──────

function SectionTitle({
  children,
  right,
}: {
  children: React.ReactNode
  right?: React.ReactNode
}) {
  return (
    <div className="mb-3 mt-9 flex items-center justify-between gap-3">
      <h2 className="font-display text-lg font-semibold tracking-tight">{children}</h2>
      {right}
    </div>
  )
}
