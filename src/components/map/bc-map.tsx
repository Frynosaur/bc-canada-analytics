import { useMemo, useState } from 'react'
import {
  Map,
  Source,
  Layer,
  Popup,
  NavigationControl,
  type MapLayerMouseEvent,
  type LayerProps,
} from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useTheme } from '@/lib/theme'
import type { AirStation, FeatureCollection, WildfireProps } from '@/lib/data'
import { Sparkline } from '@/components/charts/sparkline'

const STYLE = {
  light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
  dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
}

// Fixed, basemap-agnostic colours (WebGL paint can't read CSS variables).
export const FIRE_COLORS: Record<string, string> = {
  'Out of Control': '#ef4444',
  'Being Held': '#f59e0b',
  'Under Control': '#10b981',
  Out: '#94a3b8',
}
export const AQHI_STOPS: [number, string][] = [
  [1, '#22c55e'],
  [4, '#f59e0b'],
  [7, '#ef4444'],
  [11, '#7c3aed'],
]
export const aqhiColorHex = (v: number) =>
  v >= 11 ? '#7c3aed' : v >= 7 ? '#ef4444' : v >= 4 ? '#f59e0b' : '#22c55e'

type Layers = 'fires' | 'air'

interface BcMapProps {
  wildfires: FeatureCollection<WildfireProps>
  stations: AirStation[]
  outline?: FeatureCollection
  layer: Layers
  activeOnly: boolean
  height?: number
}

type PopupState =
  | { kind: 'fire'; lng: number; lat: number; props: WildfireProps }
  | { kind: 'air'; lng: number; lat: number; station: AirStation }
  | null

export function BcMap({
  wildfires,
  stations,
  outline,
  layer,
  activeOnly,
  height = 560,
}: BcMapProps) {
  const { theme } = useTheme()
  const [popup, setPopup] = useState<PopupState>(null)
  const [cursor, setCursor] = useState<'grab' | 'pointer'>('grab')

  const fireData = useMemo<FeatureCollection<WildfireProps>>(() => {
    if (!activeOnly) return wildfires
    return {
      ...wildfires,
      features: wildfires.features.filter(
        (f) => f.properties.status.trim().toLowerCase() !== 'out',
      ),
    }
  }, [wildfires, activeOnly])

  const airData = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: stations.map((s) => ({
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [s.lng, s.lat] },
        properties: { id: s.id, name: s.name, aqhi: s.aqhi },
      })),
    }),
    [stations],
  )

  const interactiveLayerIds = layer === 'fires' ? ['fire-points'] : ['aqhi-points']

  const onClick = (e: MapLayerMouseEvent) => {
    const f = e.features?.[0]
    if (!f) {
      setPopup(null)
      return
    }
    const [lng, lat] = (f.geometry as { coordinates: [number, number] }).coordinates
    if (layer === 'fires') {
      setPopup({ kind: 'fire', lng, lat, props: f.properties as unknown as WildfireProps })
    } else {
      const st = stations.find((s) => s.id === (f.properties as { id: number }).id)
      if (st) setPopup({ kind: 'air', lng, lat, station: st })
    }
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-border" style={{ height }}>
      <Map
        initialViewState={{ longitude: -124.5, latitude: 54.3, zoom: 4.1 }}
        mapStyle={STYLE[theme]}
        interactiveLayerIds={interactiveLayerIds}
        cursor={cursor}
        onMouseEnter={() => setCursor('pointer')}
        onMouseLeave={() => setCursor('grab')}
        onClick={onClick}
        attributionControl={{ compact: true }}
        style={{ width: '100%', height: '100%' }}
      >
        <NavigationControl position="top-right" showCompass={false} />

        {outline && (
          <Source id="bc-outline" type="geojson" data={outline}>
            <Layer {...outlineLayer} />
          </Source>
        )}

        {layer === 'fires' && (
          <Source id="fires" type="geojson" data={fireData}>
            <Layer {...fireLayer} />
          </Source>
        )}

        {layer === 'air' && (
          <Source id="aqhi" type="geojson" data={airData}>
            <Layer {...aqhiHaloLayer} />
            <Layer {...aqhiLayer} />
          </Source>
        )}

        {popup && (
          <Popup
            longitude={popup.lng}
            latitude={popup.lat}
            anchor="bottom"
            offset={14}
            closeButton={false}
            onClose={() => setPopup(null)}
            maxWidth="260px"
          >
            {popup.kind === 'fire' ? <FirePopup props={popup.props} /> : <AirPopup station={popup.station} />}
          </Popup>
        )}
      </Map>

      <MapLegend layer={layer} />
    </div>
  )
}

// ─────────────────────────────────────────────────── layer defs ──────

const outlineLayer: LayerProps = {
  id: 'bc-outline-line',
  type: 'line',
  paint: { 'line-color': '#0e7c86', 'line-width': 1.2, 'line-opacity': 0.5 },
}

const fireLayer: LayerProps = {
  id: 'fire-points',
  type: 'circle',
  paint: {
    'circle-radius': [
      'interpolate',
      ['linear'],
      ['get', 'size'],
      0, 3,
      50, 5,
      500, 9,
      5000, 15,
      50000, 24,
    ],
    'circle-color': [
      'match',
      ['get', 'status'],
      'Out of Control', FIRE_COLORS['Out of Control'],
      'Being Held', FIRE_COLORS['Being Held'],
      'Under Control', FIRE_COLORS['Under Control'],
      'Out', FIRE_COLORS.Out,
      '#94a3b8',
    ],
    'circle-opacity': 0.82,
    'circle-stroke-width': 1,
    'circle-stroke-color': '#ffffff',
    'circle-stroke-opacity': 0.4,
  },
}

const aqhiHaloLayer: LayerProps = {
  id: 'aqhi-halo',
  type: 'circle',
  paint: {
    'circle-radius': ['interpolate', ['linear'], ['get', 'aqhi'], 1, 10, 10, 26],
    'circle-color': ['step', ['get', 'aqhi'], AQHI_STOPS[0][1], 4, AQHI_STOPS[1][1], 7, AQHI_STOPS[2][1], 11, AQHI_STOPS[3][1]],
    'circle-opacity': 0.18,
    'circle-blur': 0.4,
  },
}

const aqhiLayer: LayerProps = {
  id: 'aqhi-points',
  type: 'circle',
  paint: {
    'circle-radius': 7,
    'circle-color': ['step', ['get', 'aqhi'], AQHI_STOPS[0][1], 4, AQHI_STOPS[1][1], 7, AQHI_STOPS[2][1], 11, AQHI_STOPS[3][1]],
    'circle-stroke-width': 2,
    'circle-stroke-color': '#ffffff',
    'circle-stroke-opacity': 0.85,
  },
}

// ─────────────────────────────────────────────────── overlays ──────

function MapLegend({ layer }: { layer: Layers }) {
  const items =
    layer === 'fires'
      ? Object.entries(FIRE_COLORS).map(([label, color]) => ({ label, color }))
      : [
          { label: 'Low (1–3)', color: AQHI_STOPS[0][1] },
          { label: 'Moderate (4–6)', color: AQHI_STOPS[1][1] },
          { label: 'High (7–10)', color: AQHI_STOPS[2][1] },
          { label: 'Very high (10+)', color: AQHI_STOPS[3][1] },
        ]
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-border bg-card/90 p-2.5 text-xs shadow-sm backdrop-blur">
      <div className="mb-1.5 font-medium text-muted-foreground">
        {layer === 'fires' ? 'Fire status' : 'Air Quality Health Index'}
      </div>
      <ul className="space-y-1">
        {items.map((it) => (
          <li key={it.label} className="flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: it.color }} />
            <span className="text-foreground/80">{it.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function FirePopup({ props }: { props: WildfireProps }) {
  return (
    <div className="p-3 font-sans">
      <div className="flex items-center gap-2">
        <span
          className="size-2.5 rounded-full"
          style={{ backgroundColor: FIRE_COLORS[props.status] ?? '#94a3b8' }}
        />
        <span className="text-sm font-semibold">{props.status}</span>
      </div>
      {props.place && <p className="mt-1 text-xs text-muted-foreground">{props.place}</p>}
      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        <dt className="text-muted-foreground">Size</dt>
        <dd className="text-right tnum">{props.size.toLocaleString('en-CA')} ha</dd>
        <dt className="text-muted-foreground">Cause</dt>
        <dd className="text-right">{props.cause}</dd>
        {props.id && (
          <>
            <dt className="text-muted-foreground">Fire #</dt>
            <dd className="text-right">{props.id}</dd>
          </>
        )}
      </dl>
    </div>
  )
}

function AirPopup({ station }: { station: AirStation }) {
  return (
    <div className="p-3 font-sans">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold">{station.name}</span>
        <span
          className="grid size-7 place-items-center rounded-md text-sm font-bold text-white"
          style={{ backgroundColor: aqhiColorHex(station.aqhi) }}
        >
          {station.aqhi}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">AQHI · last 48 hours</p>
      <div className="mt-1">
        <Sparkline data={station.series.map((s) => s.value)} height={32} colorVar="--chart-3" />
      </div>
    </div>
  )
}
