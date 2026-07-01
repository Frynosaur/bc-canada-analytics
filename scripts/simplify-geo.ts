import mapshaper from 'mapshaper'

type GeoJSON = Record<string, unknown>

/**
 * Simplify a GeoJSON FeatureCollection with mapshaper (Douglas–Peucker, shape-preserving)
 * and round coordinates to keep the payload small for the browser.
 */
export async function simplifyGeoJSON(
  geojson: string | GeoJSON,
  percent = 12,
  precision = 0.001,
): Promise<GeoJSON> {
  const input = typeof geojson === 'string' ? geojson : JSON.stringify(geojson)
  const cmd = `-i in.geojson -simplify ${percent}% keep-shapes -clean -o format=geojson precision=${precision} out.geojson`
  const out = await mapshaper.applyCommands(cmd, { 'in.geojson': input })
  return JSON.parse(out['out.geojson'].toString()) as GeoJSON
}

// Allow running standalone: `tsx scripts/simplify-geo.ts <in> <out> [percent]`
const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'))
if (isMain) {
  const [, , inPath, outPath, pct] = process.argv
  if (!inPath || !outPath) {
    console.error('usage: tsx scripts/simplify-geo.ts <input.geojson> <output.geojson> [percent]')
    process.exit(1)
  }
  const fs = await import('node:fs/promises')
  const raw = await fs.readFile(inPath, 'utf8')
  const simplified = await simplifyGeoJSON(raw, pct ? Number(pct) : 12)
  await fs.writeFile(outPath, JSON.stringify(simplified))
  console.log(`Simplified ${inPath} → ${outPath}`)
}
