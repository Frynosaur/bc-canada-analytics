import { createFileRoute } from '@tanstack/react-router'
import { Flame, Gauge, Ruler, Thermometer, Wind } from 'lucide-react'
import {
  useAirQuality,
  useBcOutline,
  useClimate,
  useWildfires,
} from '@/lib/data'
import { summarizeFires } from '@/lib/wildfire'
import { fmtInt, fmtNum1 } from '@/lib/format'
import { BcMap, aqhiColorHex } from '@/components/map/bc-map'
import { KpiCard, KpiCardSkeleton } from '@/components/charts/kpi-card'
import { ChartCard } from '@/components/charts/chart-card'
import { BarFigure, DonutFigure, TimeSeriesFigure } from '@/components/charts/figures'
import { ChartSkeleton } from '@/components/charts/states'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

type EnvLayer = 'fires' | 'air'

interface EnvSearch {
  layer: EnvLayer
  fires: 'active' | 'all'
}

export const Route = createFileRoute('/environment')({
  validateSearch: (search: Record<string, unknown>): EnvSearch => ({
    layer: search.layer === 'air' ? 'air' : 'fires',
    fires: search.fires === 'all' ? 'all' : 'active',
  }),
  component: EnvironmentPage,
})

function EnvironmentPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const set = (patch: Partial<EnvSearch>) => navigate({ search: (p) => ({ ...p, ...patch }) })

  const wildfires = useWildfires()
  const air = useAirQuality()
  const climate = useClimate()
  const outline = useBcOutline()

  const fires = wildfires.data ? summarizeFires(wildfires.data.features) : null
  const largest = wildfires.data
    ? Math.max(...wildfires.data.features.map((f) => f.properties.size))
    : 0
  const worstAir = air.data ? [...air.data.stations].sort((a, b) => b.aqhi - a.aqhi)[0] : null
  const recentAnomaly = climate.data
    ? climate.data.monthly.slice(-12).reduce((s, m) => s + m.anomaly, 0) / 12
    : 0

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header>
        <h1 className="font-display text-3xl font-bold tracking-tight">Environment &amp; Climate</h1>
        <p className="mt-1.5 max-w-2xl text-muted-foreground">
          A live map of British Columbia&apos;s wildfires from the BC Wildfire Service, community
          air quality, and a multi-decade view of a warming province.
        </p>
      </header>

      {/* KPI strip */}
      <section className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {fires ? (
          <>
            <KpiCard label="Active fires" value={String(fires.active)} colorVar="--chart-4" icon={<Flame />} footnote={`${fires.total} this season`} />
            <KpiCard label="Out of control" value={String(fires.outOfControl)} colorVar="--chart-4" icon={<Gauge />} footnote="needs suppression" />
            <KpiCard label="Largest fire" value={fmtInt(largest)} unit="ha" colorVar="--chart-3" icon={<Ruler />} footnote="current extent" />
          </>
        ) : (
          <>
            <KpiCardSkeleton />
            <KpiCardSkeleton />
            <KpiCardSkeleton />
          </>
        )}
        {worstAir ? (
          <KpiCard label="Worst air (AQHI)" value={String(worstAir.aqhi)} colorVar="--chart-3" icon={<Wind />} footnote={worstAir.name} />
        ) : (
          <KpiCardSkeleton />
        )}
        {climate.data ? (
          <KpiCard
            label="Temp anomaly"
            value={`${recentAnomaly >= 0 ? '+' : ''}${fmtNum1(recentAnomaly)}°`}
            colorVar="--chart-4"
            icon={<Thermometer />}
            footnote="12-mo vs baseline"
          />
        ) : (
          <KpiCardSkeleton />
        )}
      </section>

      {/* Map */}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <ToggleGroup
          type="single"
          value={search.layer}
          onValueChange={(v) => v && set({ layer: v as EnvLayer })}
        >
          <ToggleGroupItem value="fires">
            <Flame className="mr-1 size-3.5" /> Wildfires
          </ToggleGroupItem>
          <ToggleGroupItem value="air">
            <Wind className="mr-1 size-3.5" /> Air quality
          </ToggleGroupItem>
        </ToggleGroup>

        {search.layer === 'fires' && (
          <ToggleGroup
            type="single"
            value={search.fires}
            onValueChange={(v) => v && set({ fires: v as 'active' | 'all' })}
          >
            <ToggleGroupItem value="active">Active only</ToggleGroupItem>
            <ToggleGroupItem value="all">Season to date</ToggleGroupItem>
          </ToggleGroup>
        )}
      </div>

      <div className="mt-3">
        {wildfires.data && air.data ? (
          <BcMap
            wildfires={wildfires.data}
            stations={air.data.stations}
            outline={outline.data}
            layer={search.layer}
            activeOnly={search.fires === 'active'}
            height={560}
          />
        ) : (
          <ChartSkeleton height={560} className="rounded-xl" />
        )}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {search.layer === 'fires'
          ? 'Circles sized by current fire extent, coloured by status. Click any fire for detail.'
          : 'Each community shows its current Air Quality Health Index. Click a marker for its 48-hour trend.'}{' '}
        {wildfires.data?.meta?.live ? 'Wildfire data is live from the BC Wildfire Service.' : ''}
      </p>

      {/* Trends */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ChartCard
          title="A warming province"
          description="Monthly temperature anomaly vs the 1971–2000 baseline, with a 12-month average"
          source={climate.data ? { live: climate.data.meta.live } : undefined}
          className="lg:col-span-2"
        >
          {climate.data ? (
            <TimeSeriesFigure
              height={300}
              valueSuffix="°"
              decimals={1}
              markLines={[{ y: 0, label: 'Baseline' }]}
              series={[
                { name: 'Monthly', points: climate.data.monthly.map((m) => ({ date: m.date, value: m.anomaly })), colorVar: '--chart-3', width: 1, area: true },
                { name: '12-mo average', points: rolling(climate.data.monthly.map((m) => ({ date: m.date, value: m.anomaly })), 12), colorVar: '--chart-4', width: 2.5 },
              ]}
            />
          ) : (
            <ChartSkeleton height={300} />
          )}
        </ChartCard>

        <ChartCard
          title="Fires by cause"
          description="Season to date"
          source={wildfires.data ? { live: wildfires.data.meta?.live ?? false } : undefined}
        >
          {fires ? (
            <DonutFigure
              height={300}
              centerTitle="fires"
              centerValue={String(fires.total)}
              data={fires.byCause}
            />
          ) : (
            <ChartSkeleton height={300} />
          )}
        </ChartCard>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ChartCard
          title="Air quality by community"
          description="Current Air Quality Health Index (1–10+)"
          source={air.data ? { live: air.data.meta.live } : undefined}
          className="lg:col-span-2"
        >
          {air.data ? (
            <BarFigure
              height={320}
              horizontal
              decimals={0}
              data={[...air.data.stations]
                .sort((a, b) => b.aqhi - a.aqhi)
                .map((s) => ({ name: s.name, value: s.aqhi, colorVar: aqhiColorHex(s.aqhi) }))}
              maxLabel={16}
            />
          ) : (
            <ChartSkeleton height={320} />
          )}
        </ChartCard>

        <ChartCard
          title="Active fires by status"
          description="Excludes extinguished"
          source={wildfires.data ? { live: wildfires.data.meta?.live ?? false } : undefined}
        >
          {fires ? (
            <DonutFigure
              height={320}
              centerTitle="active"
              centerValue={String(fires.active)}
              data={fires.byStatus.filter((s) => s.name.trim().toLowerCase() !== 'out')}
            />
          ) : (
            <ChartSkeleton height={320} />
          )}
        </ChartCard>
      </div>
    </div>
  )
}

/** Trailing simple moving average over `window` points. */
function rolling(points: { date: string; value: number }[], window: number) {
  const out: { date: string; value: number }[] = []
  for (let i = 0; i < points.length; i++) {
    const start = Math.max(0, i - window + 1)
    const slice = points.slice(start, i + 1)
    const avg = slice.reduce((s, p) => s + p.value, 0) / slice.length
    out.push({ date: points[i].date, value: Number(avg.toFixed(2)) })
  }
  return out
}
