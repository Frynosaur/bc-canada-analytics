# Adam Fryer — Canada & BC Analytics

A small portfolio of polished, interactive dashboards built on open Canadian and British
Columbian data. Time-series, financial, socio-economic and environmental views with interactive
filters, light/dark mode, and live maps.

**Three dashboards**

- **Overview** — headline KPIs and charts pulled from every dataset.
- **Economy & Society** — live Bank of Canada policy rate, bond-yield curve and a CAD/USD
  candlestick, plus inflation, jobs, population and housing across BC and Canada. Filters
  (region, time range, metric, metro) are stored in the URL, so any view is shareable.
- **Environment & Climate** — a MapLibre map of live BC wildfires and community air quality,
  a warming-trend chart, and fire breakdowns.

## Tech stack

| Concern    | Choice |
|------------|--------|
| Build/dev  | Vite 8 |
| UI         | React 19 + TypeScript |
| Styling    | Tailwind CSS v4 (OKLCH tokens, CSS-first `@theme`) + shadcn-style components |
| Charts     | Apache ECharts 6 (tree-shaken core) |
| Maps       | MapLibre GL JS + react-map-gl, free CARTO Positron / Dark-Matter basemaps |
| Routing    | TanStack Router (type-safe URL search params) |
| Data cache | TanStack Query |

The chart and map libraries are code-split into their own chunks; the map bundle only loads on
the Environment route.

## Data

Snapshots are **pre-baked** at build time into `public/data/` so the site is fast and works
without runtime API calls. The mix is honest and labelled in the UI (a green "Live data" chip vs
a muted "Sample data" chip):

- **Live** — Bank of Canada Valet API (CAD/USD, policy rate, 2/5/10-year bond yields, core CPI;
  Statistics Canada headline CPI), the BC Wildfire Service active-fires feed, and a Canada
  provinces GeoJSON (simplified with mapshaper).
- **Illustrative synthetic** — labour, population, housing, sector employment, air quality and
  climate series, anchored to realistic recent values.

Regenerate the snapshots at any time:

```bash
npm run data:refresh
```

If a source is unreachable, the script falls back to synthetic data with the same schema so the
build always succeeds.

## Develop

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # production build → dist/
npm run preview      # preview the production build
npm run typecheck    # tsc --noEmit
```

## Deploy

Static output, deploys anywhere. Configured for **Vercel** (`vercel.json`): framework `vite`,
output `dist`, with an SPA rewrite so deep links to `/economy` and `/environment` resolve.

## Data sources

- [Bank of Canada — Valet API](https://www.bankofcanada.ca/valet/docs)
- [Statistics Canada — Web Data Service](https://www.statcan.gc.ca/en/developers/wds)
- [BC Wildfire Service / BC Data Catalogue](https://catalogue.data.gov.bc.ca/)
- [CARTO basemaps](https://carto.com/basemaps/)

Figures are point-in-time snapshots for demonstration and are not affiliated with any government
agency.
