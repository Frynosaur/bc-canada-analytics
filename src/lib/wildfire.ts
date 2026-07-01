import type { FeatureCollection, WildfireProps } from './data'

/** BC Wildfire status "Out" means extinguished; everything else is active. */
export const isActiveFire = (status: string) => status.trim().toLowerCase() !== 'out'

export function fireStatusColor(status: string): string {
  switch (status.trim().toLowerCase()) {
    case 'out of control':
      return '--chart-4'
    case 'being held':
      return '--chart-3'
    case 'under control':
      return '--chart-2'
    case 'out':
      return '--muted-foreground'
    default:
      return '--chart-6'
  }
}

export function causeColor(cause: string): string {
  const c = cause.trim().toLowerCase()
  if (c.startsWith('person') || c.startsWith('human')) return '--chart-4'
  if (c.startsWith('lightning')) return '--chart-3'
  return '--muted-foreground'
}

type FireFeatures = FeatureCollection<WildfireProps>['features']

export function summarizeFires(features: FireFeatures) {
  const byStatus = new Map<string, number>()
  const byCause = new Map<string, number>()
  let active = 0
  let outOfControl = 0
  for (const f of features) {
    const s = f.properties.status || 'Unknown'
    const c = f.properties.cause || 'Unknown'
    byStatus.set(s, (byStatus.get(s) ?? 0) + 1)
    byCause.set(c, (byCause.get(c) ?? 0) + 1)
    if (isActiveFire(s)) active++
    if (s.trim().toLowerCase() === 'out of control') outOfControl++
  }
  return {
    total: features.length,
    active,
    outOfControl,
    byStatus: [...byStatus.entries()].map(([name, value]) => ({
      name,
      value,
      colorVar: fireStatusColor(name),
    })),
    byCause: [...byCause.entries()]
      .map(([name, value]) => ({ name, value, colorVar: causeColor(name) }))
      .sort((a, b) => b.value - a.value),
  }
}
