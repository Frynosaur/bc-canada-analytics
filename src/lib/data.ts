import { useQuery, type UseQueryResult } from '@tanstack/react-query'

// ───────────────────────────────────────────────────────────── types ──────

export interface Meta {
  title: string
  source: string
  live: boolean
  unit?: string
  updated?: string
  [k: string]: unknown
}

export interface Point {
  date: string
  value: number
}

export interface Candle {
  date: string
  open: number
  high: number
  low: number
  close: number
}

export interface FxData {
  meta: Meta
  latest: { usdPerCad: number; cadPerUsd: number; date: string }
  daily: Point[]
  weekly: Candle[]
}

export interface RatesData {
  meta: Meta
  policyLatest: number
  policy: Point[]
  yields: { '2Y': Point[]; '5Y': Point[]; '10Y': Point[] }
  curve: { maturity: string; yield: number }[]
}

export interface InflationData {
  meta: Meta & { target: number; band: [number, number] }
  series: { headline: Point[]; trim: Point[]; median: Point[]; common: Point[] }
}

export interface LabourPoint {
  date: string
  ca_unemp: number
  bc_unemp: number
  bc_emp: number
}
export interface LabourData {
  meta: Meta
  series: LabourPoint[]
}

export interface PopulationData {
  meta: Meta
  quarterly: { date: string; ca: number; bc: number }[]
  components: { label: string; value: number }[]
  bcLatest: number
  bcGrowthPct: number
}

export interface HousingData {
  meta: Meta
  metros: string[]
  series: Record<string, { date: string; starts: number; price: number }[]>
}

export interface SectorsData {
  meta: Meta
  sectors: { name: string; value: number }[]
}

export interface ProvinceMetricsData {
  meta: Meta
  rows: { code: string; name: string; unemployment: number; popGrowth: number }[]
}

export interface WildfireProps {
  id: string
  status: string
  cause: string
  size: number
  place: string
}

export interface AirStation {
  id: number
  name: string
  lat: number
  lng: number
  aqhi: number
  series: { t: string; value: number }[]
}
export interface AirQualityData {
  meta: Meta
  stations: AirStation[]
}

export interface ClimateData {
  meta: Meta
  monthly: { date: string; anomaly: number; precip: number }[]
}

export interface FeatureCollection<P = Record<string, unknown>> {
  type: 'FeatureCollection'
  meta?: Meta
  features: {
    type: 'Feature'
    geometry: { type: string; coordinates: unknown }
    properties: P
  }[]
}

// ─────────────────────────────────────────────────────────── loaders ──────

const BASE = import.meta.env.BASE_URL

async function loadJSON<T>(name: string): Promise<T> {
  const res = await fetch(`${BASE}data/${name}`)
  if (!res.ok) throw new Error(`Failed to load ${name}: ${res.status}`)
  return (await res.json()) as T
}

function useData<T>(name: string): UseQueryResult<T> {
  return useQuery({ queryKey: ['data', name], queryFn: () => loadJSON<T>(name) })
}

export const useFx = () => useData<FxData>('fx.json')
export const useRates = () => useData<RatesData>('rates.json')
export const useInflation = () => useData<InflationData>('inflation.json')
export const useLabour = () => useData<LabourData>('labour.json')
export const usePopulation = () => useData<PopulationData>('population.json')
export const useHousing = () => useData<HousingData>('housing.json')
export const useSectors = () => useData<SectorsData>('sectors.json')
export const useProvinceMetrics = () => useData<ProvinceMetricsData>('province-metrics.json')
export const useProvincesGeo = () => useData<FeatureCollection<{ name: string; code: string }>>('provinces.geojson')
export const useBcOutline = () => useData<FeatureCollection>('bc-outline.geojson')
export const useWildfires = () => useData<FeatureCollection<WildfireProps>>('wildfires.geojson')
export const useAirQuality = () => useData<AirQualityData>('air-quality.json')
export const useClimate = () => useData<ClimateData>('climate.json')

// ─────────────────────────────────────────────────── small helpers ──────

/** Keep only points on/after a cutoff date (ISO or `YYYY-MM`). */
export function sinceMonths<T extends { date: string }>(rows: T[], months: number): T[] {
  if (months <= 0) return rows
  const cut = new Date()
  cut.setMonth(cut.getMonth() - months)
  const cutKey = cut.toISOString().slice(0, 7)
  return rows.filter((r) => r.date.slice(0, 7) >= cutKey)
}

/** Percentage change between the first and last value of a series. */
export function pctChange(first: number, last: number): number {
  if (!first) return 0
  return ((last - first) / Math.abs(first)) * 100
}

/** Keep one (last) point per calendar month — thins dense daily series. */
export function monthlyDownsample<T extends { date: string }>(rows: T[]): T[] {
  const byMonth = new Map<string, T>()
  for (const r of rows) byMonth.set(r.date.slice(0, 7), r)
  return [...byMonth.values()]
}

/** Last value on or before an ISO date (assumes ascending order). */
export function valueAt(points: Point[], isoDate: string): number | undefined {
  let v: number | undefined
  for (const p of points) {
    if (p.date <= isoDate) v = p.value
    else break
  }
  return v
}

export const lastOf = <T,>(a: T[]): T | undefined => a[a.length - 1]
