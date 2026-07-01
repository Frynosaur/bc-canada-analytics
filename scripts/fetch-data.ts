/**
 * Build-time data pipeline for the Adam Fryer analytics dashboard.
 *
 * Pulls open Canadian / BC data (Bank of Canada Valet, BC Wildfire ArcGIS,
 * a Canada provinces GeoJSON) and generates realistic, clearly-labelled
 * synthetic series for socio-economic / air-quality / climate views.
 *
 * Output: static JSON + GeoJSON snapshots in /public/data, consumed by the app.
 * Run:    npm run data:refresh
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { simplifyGeoJSON } from './simplify-geo.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const OUT_DIR = path.resolve(__dirname, '../public/data')

// ─────────────────────────────────────────────────────────── helpers ──────

async function fetchJSON<T = any>(url: string, opts?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20000), ...opts })
    if (!res.ok) {
      console.warn(`  ! ${res.status} ${url.slice(0, 70)}`)
      return null
    }
    return (await res.json()) as T
  } catch (e) {
    console.warn(`  ! fetch failed ${url.slice(0, 70)} — ${(e as Error).message}`)
    return null
  }
}

async function writeData(name: string, obj: unknown) {
  const file = path.join(OUT_DIR, name)
  await writeFile(file, JSON.stringify(obj))
  const kb = (JSON.stringify(obj).length / 1024).toFixed(1)
  console.log(`  ✓ ${name.padEnd(22)} ${kb.padStart(8)} kB`)
}

/** Deterministic PRNG (mulberry32) so synthetic data is stable across builds. */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d
const iso = (d: Date) => d.toISOString().slice(0, 10)
const monthsAgo = (n: number) => {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - n)
  return d
}
const NOW = new Date()

// ───────────────────────────────────────────────── Bank of Canada (real) ──

const VALET = 'https://www.bankofcanada.ca/valet/observations/'

/** Fetch a single Valet series → [{ date, value }]. */
async function valetSeries(series: string, params: string): Promise<{ date: string; value: number }[] | null> {
  const data = await fetchJSON<{ observations: any[] }>(`${VALET}${series}/json?${params}`)
  if (!data?.observations) return null
  const out: { date: string; value: number }[] = []
  for (const o of data.observations) {
    const cell = o[series]
    const v = cell && cell.v !== undefined ? Number(cell.v) : NaN
    if (Number.isFinite(v)) out.push({ date: o.d, value: v })
  }
  return out.length ? out : null
}

async function buildFx() {
  // USD→CAD daily noon rate; we present it as the value of 1 CAD in USD too.
  const usdcad = await valetSeries('FXUSDCAD', 'start_date=2015-01-01')
  let live = true
  let daily = usdcad
  if (!daily) {
    live = false
    daily = synthFx()
  }
  // Weekly OHLC candlesticks (USD per 1 CAD), resampled from the daily series.
  const weekly = toWeeklyOHLC(daily.map((d) => ({ date: d.date, value: round(1 / d.value, 4) })))
  const last = daily[daily.length - 1]
  await writeData('fx.json', {
    meta: {
      title: 'CAD / USD exchange rate',
      source: live ? 'Bank of Canada — Valet (FXUSDCAD)' : 'Synthetic (illustrative)',
      live,
      unit: 'USD per 1 CAD',
      updated: last.date,
    },
    latest: { usdPerCad: round(1 / last.value, 4), cadPerUsd: round(last.value, 4), date: last.date },
    daily: daily.map((d) => ({ date: d.date, value: round(1 / d.value, 4) })),
    weekly,
  })
}

function toWeeklyOHLC(daily: { date: string; value: number }[]) {
  const byWeek = new Map<string, number[]>()
  for (const d of daily) {
    const dt = new Date(d.date)
    const day = dt.getUTCDay()
    const monday = new Date(dt)
    monday.setUTCDate(dt.getUTCDate() - ((day + 6) % 7))
    const key = iso(monday)
    if (!byWeek.has(key)) byWeek.set(key, [])
    byWeek.get(key)!.push(d.value)
  }
  return [...byWeek.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, vals]) => ({
      date,
      open: vals[0],
      high: Math.max(...vals),
      low: Math.min(...vals),
      close: vals[vals.length - 1],
    }))
}

function synthFx() {
  const r = rng(7)
  const out: { date: string; value: number }[] = []
  let v = 1.27
  const start = new Date('2015-01-01')
  for (let i = 0; i < 2600; i++) {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    if (d.getDay() === 0 || d.getDay() === 6) continue
    v += (r() - 0.5) * 0.012 + (1.35 - v) * 0.002
    out.push({ date: iso(d), value: round(v, 4) })
  }
  return out
}

async function buildRates() {
  const policy = (await valetSeries('V39079', 'start_date=2015-01-01')) ?? synthStep()
  const y2 = await valetSeries('BD.CDN.2YR.DQ.YLD', 'start_date=2015-01-01')
  const y5 = await valetSeries('BD.CDN.5YR.DQ.YLD', 'start_date=2015-01-01')
  const y10 = await valetSeries('BD.CDN.10YR.DQ.YLD', 'start_date=2015-01-01')
  const live = Boolean(y2 && y10)
  const yields = {
    '2Y': y2 ?? synthYield(2),
    '5Y': y5 ?? synthYield(5),
    '10Y': y10 ?? synthYield(10),
  }
  const lastOf = (a: { date: string; value: number }[]) => a[a.length - 1]
  const curve = [
    { maturity: '2Y', yield: lastOf(yields['2Y']).value },
    { maturity: '5Y', yield: lastOf(yields['5Y']).value },
    { maturity: '10Y', yield: lastOf(yields['10Y']).value },
  ]
  await writeData('rates.json', {
    meta: {
      title: 'Policy rate & Government of Canada benchmark bond yields',
      source: live ? 'Bank of Canada — Valet' : 'Synthetic (illustrative)',
      live,
      unit: '%',
      updated: lastOf(policy).date,
    },
    policyLatest: lastOf(policy).value,
    policy,
    yields,
    curve,
  })
}

function synthStep() {
  // Fallback policy-rate path resembling the 2015–2025 cycle.
  const pts: { date: string; value: number }[] = []
  const path: [string, number][] = [
    ['2015-01-01', 1.0], ['2020-03-27', 0.25], ['2022-03-02', 0.5],
    ['2022-12-07', 4.25], ['2023-07-12', 5.0], ['2024-06-05', 4.75],
    ['2025-01-29', 3.0], ['2025-06-04', 2.75],
  ]
  for (const [d, v] of path) pts.push({ date: d, value: v })
  return pts
}
function synthYield(tenor: number) {
  const r = rng(100 + tenor)
  const out: { date: string; value: number }[] = []
  let v = 1.5 + tenor * 0.1
  for (let i = 0; i < 130; i++) {
    const d = monthsAgo(130 - i)
    v += (r() - 0.5) * 0.18 + (3.2 - v) * 0.02
    out.push({ date: iso(d), value: round(Math.max(0.2, v), 2) })
  }
  return out
}

async function buildInflation() {
  const trim = await valetSeries('CPI_TRIM', 'start_date=2016-01-01')
  const median = await valetSeries('CPI_MEDIAN', 'start_date=2016-01-01')
  const common = await valetSeries('CPI_COMMON', 'start_date=2016-01-01')
  // Headline CPI YoY from StatsCan total CPI index (vector 41690973), if reachable.
  const headline = await statcanYoY(41690973, 170)
  const live = Boolean(trim && median)
  await writeData('inflation.json', {
    meta: {
      title: 'Consumer price inflation (year-over-year)',
      source: live ? 'Bank of Canada core measures; Statistics Canada headline' : 'Synthetic (illustrative)',
      live,
      unit: '%',
      target: 2,
      band: [1, 3],
    },
    series: {
      headline: headline ?? trim ?? synthInflation(8),
      trim: trim ?? synthInflation(5),
      median: median ?? synthInflation(6),
      common: common ?? synthInflation(7),
    },
  })
}

function synthInflation(seed: number) {
  const r = rng(seed)
  const out: { date: string; value: number }[] = []
  for (let i = 100; i >= 0; i--) {
    const d = monthsAgo(i)
    const t = (100 - i) / 100
    // Rises into the 2022 spike, then eases back toward target.
    const base = 1.8 + 5.0 * Math.exp(-((t - 0.72) ** 2) / 0.01)
    out.push({ date: iso(d), value: round(base + (r() - 0.5) * 0.4, 1) })
  }
  return out
}

/** StatsCan WDS: total index vector → year-over-year % change. */
async function statcanYoY(vectorId: number, latestN: number) {
  const res = await fetchJSON<any[]>(
    'https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorsAndLatestNPeriods',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([{ vectorId, latestN }]),
    },
  )
  const pts = res?.[0]?.object?.vectorDataPoint
  if (!Array.isArray(pts)) return null
  const idx = pts
    .map((p: any) => ({ date: String(p.refPer).slice(0, 10), value: Number(p.value) }))
    .filter((p) => Number.isFinite(p.value))
    .sort((a, b) => a.date.localeCompare(b.date))
  const out: { date: string; value: number }[] = []
  for (let i = 12; i < idx.length; i++) {
    const yoy = ((idx[i].value - idx[i - 12].value) / idx[i - 12].value) * 100
    out.push({ date: idx[i].date, value: round(yoy, 1) })
  }
  return out.length ? out : null
}

// ────────────────────────────────────── Socio-economic (synthetic / BC) ──

const PROVINCES: { code: string; name: string }[] = [
  { code: 'BC', name: 'British Columbia' }, { code: 'AB', name: 'Alberta' },
  { code: 'SK', name: 'Saskatchewan' }, { code: 'MB', name: 'Manitoba' },
  { code: 'ON', name: 'Ontario' }, { code: 'QC', name: 'Quebec' },
  { code: 'NB', name: 'New Brunswick' }, { code: 'NS', name: 'Nova Scotia' },
  { code: 'PE', name: 'Prince Edward Island' }, { code: 'NL', name: 'Newfoundland and Labrador' },
  { code: 'YT', name: 'Yukon' }, { code: 'NT', name: 'Northwest Territories' },
  { code: 'NU', name: 'Nunavut' },
]

async function buildLabour() {
  // Monthly unemployment (BC vs Canada) + BC employment, ~10 years, anchored to plausible values.
  const r = rng(42)
  const series: any[] = []
  for (let i = 120; i >= 0; i--) {
    const d = monthsAgo(i)
    const t = (120 - i) / 120
    const covid = Math.exp(-((t - 0.5) ** 2) / 0.0008) // 2020 spike
    const ca = 6.0 + covid * 7.5 + (1 - t) * 1.0 + Math.sin(i / 2) * 0.2 + (r() - 0.5) * 0.3
    const bc = ca - 0.7 + Math.sin(i / 3) * 0.2 + (r() - 0.5) * 0.3
    const emp = 2550 + t * 360 - covid * 380 + (r() - 0.5) * 14 // BC employed, thousands
    series.push({
      date: iso(d),
      ca_unemp: round(Math.max(3.8, ca), 1),
      bc_unemp: round(Math.max(3.5, bc), 1),
      bc_emp: round(emp, 0),
    })
  }
  await writeData('labour.json', {
    meta: {
      title: 'Labour market — unemployment & employment',
      source: 'Synthetic (illustrative, anchored to Labour Force Survey scale)',
      live: false,
      unit: '% / thousands',
    },
    series,
  })
}

async function buildPopulation() {
  // Quarterly population (millions) + annual growth components for BC.
  const r = rng(99)
  const quarterly: any[] = []
  let caPop = 35.8
  let bcPop = 4.68
  for (let i = 0; i < 44; i++) {
    const year = 2014 + Math.floor(i / 4)
    const q = (i % 4) + 1
    const surge = year >= 2022 ? 1.9 : 1.0
    caPop += (0.09 + 0.02 * surge) * (0.9 + r() * 0.2)
    bcPop += (0.012 + 0.004 * surge) * (0.9 + r() * 0.2)
    quarterly.push({ date: `${year}-Q${q}`, ca: round(caPop, 2), bc: round(bcPop, 3) })
  }
  // Latest-year BC growth components (thousands).
  const components = [
    { label: 'Immigration', value: 78 },
    { label: 'Net non-permanent residents', value: 71 },
    { label: 'Interprovincial', value: -8 },
    { label: 'Natural increase', value: 3 },
  ]
  await writeData('population.json', {
    meta: {
      title: 'Population estimates & growth components',
      source: 'Synthetic (illustrative, anchored to demographic estimates)',
      live: false,
      unit: 'millions / thousands',
    },
    quarterly,
    components,
    bcLatest: round(bcPop, 3),
    bcGrowthPct: 3.0,
  })
}

async function buildHousing() {
  // Monthly housing starts (units) + benchmark price ($000s) for BC metros.
  const metros = [
    { name: 'Vancouver', seed: 11, price0: 1080, startsBase: 1900 },
    { name: 'Victoria', seed: 12, price0: 760, startsBase: 420 },
    { name: 'Kelowna', seed: 13, price0: 720, startsBase: 360 },
  ]
  const series: Record<string, any[]> = {}
  for (const m of metros) {
    const r = rng(m.seed)
    const arr: any[] = []
    let price = m.price0
    for (let i = 72; i >= 0; i--) {
      const d = monthsAgo(i)
      const t = (72 - i) / 72
      price *= 1 + (0.004 - 0.002 * Math.sin(t * 6)) + (r() - 0.5) * 0.01
      const seasonal = 1 + 0.25 * Math.sin((d.getMonth() / 12) * Math.PI * 2 - 1)
      arr.push({
        date: iso(d),
        starts: Math.max(40, Math.round(m.startsBase * seasonal * (0.85 + r() * 0.3))),
        price: Math.round(price),
      })
    }
    series[m.name] = arr
  }
  await writeData('housing.json', {
    meta: {
      title: 'Housing starts & benchmark prices — BC metros',
      source: 'Synthetic (illustrative, anchored to CMHC / MLS scale)',
      live: false,
      unit: 'units / $000s',
    },
    metros: metros.map((m) => m.name),
    series,
  })
}

async function buildSectors() {
  // BC employment by industry (thousands) — synthetic but plausibly ranked.
  const sectors = [
    ['Health care & social assistance', 360], ['Retail & wholesale trade', 395],
    ['Professional, scientific & technical', 305], ['Construction', 250],
    ['Accommodation & food services', 195], ['Educational services', 205],
    ['Public administration', 165], ['Manufacturing', 175],
    ['Finance, insurance & real estate', 185], ['Transportation & warehousing', 150],
    ['Information, culture & recreation', 130], ['Agriculture, forestry & mining', 90],
  ] as const
  const r = rng(55)
  await writeData('sectors.json', {
    meta: {
      title: 'BC employment by industry',
      source: 'Synthetic (illustrative)',
      live: false,
      unit: 'thousands employed',
    },
    sectors: sectors
      .map(([name, v]) => ({ name, value: Math.round(v * (0.96 + r() * 0.08)) }))
      .sort((a, b) => b.value - a.value),
  })
}

async function buildProvinceMetrics() {
  // Per-province metrics for the national choropleth (synthetic, plausible 2025).
  const base: Record<string, [number, number]> = {
    // [unemployment %, population growth %]
    BC: [5.9, 2.9], AB: [7.0, 3.9], SK: [5.1, 2.6], MB: [5.6, 2.8],
    ON: [6.9, 3.0], QC: [5.4, 1.8], NB: [6.7, 3.1], NS: [6.5, 2.9],
    PE: [7.6, 3.6], NL: [9.8, 1.2], YT: [4.6, 2.0], NT: [5.6, 0.6], NU: [9.2, 1.4],
  }
  const r = rng(303)
  const rows = PROVINCES.map((p) => {
    const [u, g] = base[p.code]
    return {
      code: p.code,
      name: p.name,
      unemployment: round(u + (r() - 0.5) * 0.3, 1),
      popGrowth: round(g + (r() - 0.5) * 0.2, 1),
    }
  })
  await writeData('province-metrics.json', {
    meta: { title: 'Provincial metrics', source: 'Synthetic (illustrative)', live: false },
    rows,
  })
}

// ──────────────────────────────────────────────────── Geography (real) ──

async function buildGeo() {
  const raw = await fetchJSON<any>(
    'https://raw.githubusercontent.com/codeforgermany/click_that_hood/main/public/data/canada.geojson',
  )
  if (!raw?.features) {
    console.warn('  ! provinces GeoJSON unavailable — skipping choropleth geometry')
    return
  }
  const nameToCode = new Map(PROVINCES.map((p) => [p.name.toLowerCase(), p.code]))
  for (const f of raw.features) {
    const nm = String(f.properties?.name ?? '').toLowerCase()
    f.properties = { name: f.properties?.name ?? '', code: nameToCode.get(nm) ?? '' }
  }
  const simplified = await simplifyGeoJSON(raw, 9)
  await writeData('provinces.geojson', simplified)

  // BC-only outline for the environment map context.
  const bc = {
    type: 'FeatureCollection',
    features: (simplified as any).features.filter((f: any) => f.properties?.code === 'BC'),
  }
  await writeData('bc-outline.geojson', bc)
}

// ─────────────────────────────────────────── Environment (real + synth) ──

const BC_COMMUNITIES = [
  { name: 'Vancouver', lat: 49.28, lng: -123.12 },
  { name: 'Victoria', lat: 48.43, lng: -123.37 },
  { name: 'Kelowna', lat: 49.888, lng: -119.496 },
  { name: 'Kamloops', lat: 50.676, lng: -120.34 },
  { name: 'Prince George', lat: 53.917, lng: -122.75 },
  { name: 'Nanaimo', lat: 49.165, lng: -123.94 },
  { name: 'Cranbrook', lat: 49.512, lng: -115.769 },
  { name: 'Fort St. John', lat: 56.252, lng: -120.846 },
  { name: 'Terrace', lat: 54.516, lng: -128.603 },
  { name: 'Williams Lake', lat: 52.141, lng: -122.141 },
  { name: 'Penticton', lat: 49.49, lng: -119.59 },
  { name: 'Abbotsford', lat: 49.05, lng: -122.33 },
]

async function buildWildfires() {
  const url =
    'https://services6.arcgis.com/ubm4tcTYICKBpist/arcgis/rest/services/BCWS_ActiveFires_PublicView/FeatureServer/0/query' +
    '?where=1%3D1&outFields=FIRE_NUMBER,FIRE_STATUS,FIRE_CAUSE,CURRENT_SIZE,GEOGRAPHIC_DESCRIPTION&f=geojson&resultRecordCount=2000&outSR=4326'
  const geo = await fetchJSON<any>(url)
  let features: any[] = []
  let live = false
  if (geo?.features?.length) {
    live = true
    features = geo.features
      .filter((f: any) => f.geometry?.coordinates?.length === 2)
      .map((f: any) => ({
        type: 'Feature',
        geometry: f.geometry,
        properties: {
          id: f.properties?.FIRE_NUMBER ?? '',
          status: f.properties?.FIRE_STATUS ?? 'Unknown',
          cause: f.properties?.FIRE_CAUSE ?? 'Unknown',
          size: round(Number(f.properties?.CURRENT_SIZE) || 0, 1),
          place: f.properties?.GEOGRAPHIC_DESCRIPTION ?? '',
        },
      }))
  }
  if (!features.length) {
    features = synthWildfires()
  }
  await writeData('wildfires.geojson', {
    type: 'FeatureCollection',
    meta: {
      title: 'Active wildfires in British Columbia',
      source: live ? 'BC Wildfire Service — Active Fires (live)' : 'Synthetic (illustrative — off-season)',
      live,
      count: features.length,
      updated: iso(NOW),
    },
    features,
  })
}

function synthWildfires() {
  const r = rng(2024)
  const statuses = ['Out of Control', 'Being Held', 'Under Control', 'Out of Control', 'Being Held']
  const causes = ['Lightning', 'Lightning', 'Human', 'Under Investigation']
  const out: any[] = []
  for (let i = 0; i < 90; i++) {
    const lat = 49 + r() * 9.5
    const lng = -128 + r() * 14
    const size = round(Math.exp(r() * 7) * (r() > 0.85 ? 30 : 1), 1)
    out.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [round(lng, 3), round(lat, 3)] },
      properties: {
        id: `C${10000 + i}`,
        status: statuses[Math.floor(r() * statuses.length)],
        cause: causes[Math.floor(r() * causes.length)],
        size,
        place: '',
      },
    })
  }
  return out
}

async function buildAirQuality() {
  // AQHI (1–10+) per community with a 48-hour trail. Synthetic but realistic.
  const r = rng(770)
  const stations = BC_COMMUNITIES.map((c, idx) => {
    const baseline = 2 + (r() < 0.25 ? 4 + r() * 4 : r() * 2) // a few smoky communities
    const series: { t: string; value: number }[] = []
    let v = baseline
    for (let h = 47; h >= 0; h--) {
      const t = new Date(NOW.getTime() - h * 3600 * 1000)
      v = Math.max(1, Math.min(11, v + (r() - 0.5) * 1.2 + (baseline - v) * 0.15))
      series.push({ t: t.toISOString(), value: round(v, 1) })
    }
    const current = Math.round(series[series.length - 1].value)
    return { id: idx, ...c, aqhi: current, series }
  })
  await writeData('air-quality.json', {
    meta: {
      title: 'Air Quality Health Index — BC communities',
      source: 'Synthetic (illustrative, AQHI scale 1–10+)',
      live: false,
      unit: 'AQHI',
    },
    stations,
  })
}

async function buildClimate() {
  // Monthly BC temperature anomaly (°C vs 1971–2000) + precipitation index, long trend.
  const r = rng(1988)
  const monthly: any[] = []
  const startYear = 1995
  for (let y = startYear; y <= NOW.getFullYear(); y++) {
    for (let m = 0; m < 12; m++) {
      if (y === NOW.getFullYear() && m > NOW.getMonth()) break
      const t = y - startYear + m / 12
      const trend = 0.025 * t // gradual warming
      const anomaly = round(trend + Math.sin((m / 12) * Math.PI * 2) * 0.3 + (r() - 0.5) * 0.9 - 0.4, 2)
      const precip = round(100 + Math.cos((m / 12) * Math.PI * 2) * 28 + (r() - 0.5) * 22, 0)
      monthly.push({ date: `${y}-${String(m + 1).padStart(2, '0')}`, anomaly, precip })
    }
  }
  await writeData('climate.json', {
    meta: {
      title: 'BC temperature anomaly & precipitation',
      source: 'Synthetic (illustrative, anomaly vs 1971–2000 baseline)',
      live: false,
      unit: '°C / index',
    },
    monthly,
  })
}

// ─────────────────────────────────────────────────────────────── main ──────

async function main() {
  await mkdir(OUT_DIR, { recursive: true })
  console.log('Building data snapshots →', OUT_DIR)

  const steps: [string, () => Promise<void>][] = [
    ['exchange rate', buildFx],
    ['rates & yields', buildRates],
    ['inflation', buildInflation],
    ['labour', buildLabour],
    ['population', buildPopulation],
    ['housing', buildHousing],
    ['sectors', buildSectors],
    ['province metrics', buildProvinceMetrics],
    ['geography', buildGeo],
    ['wildfires', buildWildfires],
    ['air quality', buildAirQuality],
    ['climate', buildClimate],
  ]

  for (const [label, fn] of steps) {
    try {
      await fn()
    } catch (e) {
      console.error(`  ✗ ${label} failed:`, (e as Error).message)
    }
  }

  await writeData('meta.json', {
    generatedAt: NOW.toISOString(),
    note: 'Mixed open data (Bank of Canada, BC Wildfire Service, Canada geography) and clearly-labelled synthetic series for demonstration.',
  })
  console.log('Done.')
}

main()
