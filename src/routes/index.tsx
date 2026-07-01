import { useMemo } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  Activity,
  ArrowRight,
  DollarSign,
  Flame,
  LineChart,
  Map as MapIcon,
  Percent,
  Users,
  Wind,
} from 'lucide-react'
import {
  lastOf,
  monthlyDownsample,
  useAirQuality,
  useFx,
  useInflation,
  useLabour,
  useRates,
  useWildfires,
  valueAt,
} from '@/lib/data'
import { fmtNum2, fmtPercent } from '@/lib/format'
import { summarizeFires } from '@/lib/wildfire'
import { buttonVariants } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { KpiCard, KpiCardSkeleton } from '@/components/charts/kpi-card'
import { ChartCard } from '@/components/charts/chart-card'
import { BarFigure, TimeSeriesFigure } from '@/components/charts/figures'
import { ChartSkeleton } from '@/components/charts/states'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/')({
  component: OverviewPage,
})

const aqhiColor = (v: number) =>
  v <= 3 ? '--chart-2' : v <= 6 ? '--chart-3' : v <= 10 ? '--chart-4' : '--chart-5'

function OverviewPage() {
  const fx = useFx()
  const rates = useRates()
  const inflation = useInflation()
  const labour = useLabour()
  const wildfires = useWildfires()
  const air = useAirQuality()

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Hero />

      {/* KPI strip */}
      <section className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {inflation.data ? (
          (() => {
            const h = inflation.data.series.headline
            const last = lastOf(h)!
            const prev = h[h.length - 2]
            return (
              <KpiCard
                label="Inflation (YoY)"
                value={fmtPercent(last.value)}
                delta={Number((last.value - prev.value).toFixed(1))}
                invertDelta
                spark={h.slice(-24).map((p) => p.value)}
                colorVar="--chart-3"
                icon={<Percent />}
                footnote="2% target"
              />
            )
          })()
        ) : (
          <KpiCardSkeleton />
        )}

        {rates.data ? (
          (() => {
            const p = rates.data.policy
            const last = lastOf(p)!
            const yrAgo = valueAt(p, shiftYear(last.date, -1)) ?? p[0].value
            return (
              <KpiCard
                label="Policy rate"
                value={fmtPercent(rates.data.policyLatest)}
                delta={Number((last.value - yrAgo).toFixed(2))}
                spark={monthlyDownsample(p).slice(-24).map((x) => x.value)}
                colorVar="--chart-1"
                icon={<Activity />}
                footnote="Overnight target"
              />
            )
          })()
        ) : (
          <KpiCardSkeleton />
        )}

        {fx.data ? (
          (() => {
            const d = fx.data.daily
            const last = lastOf(d)!
            const prev = d[d.length - 65]?.value ?? d[0].value
            return (
              <KpiCard
                label="CAD → USD"
                value={fmtNum2(fx.data.latest.usdPerCad)}
                delta={Number((((last.value - prev) / prev) * 100).toFixed(1))}
                spark={d.slice(-60).map((p) => p.value)}
                colorVar="--chart-6"
                icon={<DollarSign />}
                footnote="US$ per CA$"
              />
            )
          })()
        ) : (
          <KpiCardSkeleton />
        )}

        {labour.data ? (
          (() => {
            const s = labour.data.series
            const last = lastOf(s)!
            const prev = s[s.length - 2]
            return (
              <KpiCard
                label="BC unemployment"
                value={fmtPercent(last.bc_unemp)}
                delta={Number((last.bc_unemp - prev.bc_unemp).toFixed(1))}
                invertDelta
                spark={s.slice(-24).map((p) => p.bc_unemp)}
                colorVar="--chart-2"
                icon={<Users />}
                footnote="Labour force"
              />
            )
          })()
        ) : (
          <KpiCardSkeleton />
        )}

        {wildfires.data ? (
          (() => {
            const s = summarizeFires(wildfires.data.features)
            return (
              <KpiCard
                label="Active wildfires"
                value={String(s.active)}
                colorVar="--chart-4"
                icon={<Flame />}
                footnote={`${s.outOfControl} out of control · ${s.total} this season`}
              />
            )
          })()
        ) : (
          <KpiCardSkeleton />
        )}

        {air.data ? (
          (() => {
            const worst = [...air.data.stations].sort((a, b) => b.aqhi - a.aqhi)[0]
            return (
              <KpiCard
                label="Worst air (AQHI)"
                value={String(worst.aqhi)}
                colorVar={aqhiColor(worst.aqhi)}
                icon={<Wind />}
                footnote={worst.name}
              />
            )
          })()
        ) : (
          <KpiCardSkeleton />
        )}
      </section>

      {/* Headline charts */}
      <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ChartCard
          title="Inflation is easing toward target"
          description="Headline CPI with the Bank of Canada's preferred core measures"
          source={inflation.data ? { live: inflation.data.meta.live } : undefined}
          className="lg:col-span-2"
        >
          {inflation.data ? (
            <TimeSeriesFigure
              height={300}
              valueSuffix="%"
              band={inflation.data.meta.band}
              markLines={[{ y: inflation.data.meta.target, label: 'Target 2%' }]}
              series={[
                { name: 'Headline', points: inflation.data.series.headline, colorVar: '--chart-3', area: true, width: 2.5 },
                { name: 'Trim core', points: inflation.data.series.trim, colorVar: '--chart-1', width: 1.5 },
                { name: 'Median core', points: inflation.data.series.median, colorVar: '--chart-5', width: 1.5 },
              ]}
            />
          ) : (
            <ChartSkeleton height={300} />
          )}
        </ChartCard>

        <ChartCard
          title="What's starting BC's fires"
          description="Season-to-date ignitions by cause"
          source={wildfires.data ? { live: wildfires.data.meta?.live ?? false } : undefined}
        >
          {wildfires.data ? (
            <BarFigure
              height={300}
              horizontal
              data={summarizeFires(wildfires.data.features).byCause}
              maxLabel={18}
            />
          ) : (
            <ChartSkeleton height={300} />
          )}
        </ChartCard>
      </section>

      <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard
          title="The rate-cut cycle"
          description="Bank of Canada overnight target rate"
          source={rates.data ? { live: rates.data.meta.live } : undefined}
        >
          {rates.data ? (
            <TimeSeriesFigure
              height={260}
              valueSuffix="%"
              legend={false}
              smooth={false}
              series={[
                { name: 'Policy rate', points: monthlyDownsample(rates.data.policy), colorVar: '--chart-1', area: true, step: 'end', width: 2 },
              ]}
            />
          ) : (
            <ChartSkeleton height={260} />
          )}
        </ChartCard>

        <ChartCard
          title="The loonie vs the US dollar"
          description="Value of one Canadian dollar in US cents"
          source={fx.data ? { live: fx.data.meta.live } : undefined}
        >
          {fx.data ? (
            <TimeSeriesFigure
              height={260}
              valueSuffix=""
              decimals={3}
              legend={false}
              series={[
                { name: 'CAD→USD', points: fx.data.weekly.map((w) => ({ date: w.date, value: w.close })), colorVar: '--chart-6', area: true, width: 2 },
              ]}
            />
          ) : (
            <ChartSkeleton height={260} />
          )}
        </ChartCard>
      </section>

      {/* Dashboard entries */}
      <section className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <DashboardLink
          to="/economy"
          icon={<LineChart className="size-5" />}
          title="Economy & Society"
          blurb="Inflation, rates, the loonie, jobs, population and housing across BC and Canada — with live Bank of Canada series."
        />
        <DashboardLink
          to="/environment"
          icon={<MapIcon className="size-5" />}
          title="Environment & Climate"
          blurb="A live map of BC wildfires, community air quality, and a multi-decade view of warming and precipitation."
        />
      </section>
    </div>
  )
}

function Hero() {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-border bg-card bg-aurora px-6 py-12 sm:px-10 sm:py-16">
      <Badge variant="outline" className="mb-4 bg-card/60">
        Canada · British Columbia
      </Badge>
      <h1 className="max-w-2xl text-balance font-display text-4xl font-bold tracking-tight sm:text-5xl">
        Dashboard Portfolio
      </h1>
      <p className="mt-4 max-w-2xl text-pretty text-base text-muted-foreground sm:text-lg">
        A demonstration analytics portfolio built on open Canadian &amp; British Columbian data.
        Figures are point-in-time snapshots for illustration.
      </p>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Link
          to="/economy"
          search={{ region: 'compare', range: 60, metric: 'unemployment', metro: 'Vancouver' }}
          className={cn(buttonVariants({ size: 'lg' }))}
        >
          Explore the economy <ArrowRight className="size-4" />
        </Link>
        <Link
          to="/environment"
          search={{ layer: 'fires', fires: 'active' }}
          className={cn(buttonVariants({ variant: 'outline', size: 'lg' }))}
        >
          Environment & climate
        </Link>
      </div>
    </section>
  )
}

function DashboardLink({
  to,
  icon,
  title,
  blurb,
}: {
  to: string
  icon: React.ReactNode
  title: string
  blurb: string
}) {
  return (
    <Link
      to={to}
      className="group flex items-start gap-4 rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/40 hover:bg-secondary/40"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary/12 text-primary">
        {icon}
      </span>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 font-display font-semibold">
          {title}
          <ArrowRight className="size-4 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{blurb}</p>
      </div>
    </Link>
  )
}

// ─────────────────────────────────────────────────────────── helpers ──────

function shiftYear(iso: string, years: number) {
  const d = new Date(iso)
  d.setFullYear(d.getFullYear() + years)
  return d.toISOString().slice(0, 10)
}
